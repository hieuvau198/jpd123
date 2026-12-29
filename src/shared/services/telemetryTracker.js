/**
 * Ultra-low-overhead client-side Firestore & cache telemetry collector.
 *
 * Cost-efficiency guarantees:
 * - Aggregates ALL operations in RAM (0 extra network calls during usage).
 * - Flushes at most once every 5 minutes (if >= 5 events) or once on `pagehide` / tab hidden
 *   via `navigator.sendBeacon('/api/system-monitor', ...)` -> 1 single atomic merge write on server.
 * - Excludes telemetry's own collections (`system_telemetry_daily`, `system_telemetry_meta`).
 * - Never throws or blocks user interactions.
 */

import {
  IGNORED_TELEMETRY_COLLECTIONS,
  getVietnamDateKey,
  getVietnamHourKey,
} from './telemetryCatalog';

const TELEMETRY_ENDPOINT = '/api/system-monitor';
const FLUSH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const HIGH_WATER_MARK_OPS = 250; // debounce flush after large admin batch
const HIGH_WATER_DEBOUNCE_MS = 6000;
const MIN_PERIODIC_OPS = 5;
const MAX_RECENT_OPS = 60;
const MAX_HOT_DOCS_PER_FLUSH = 6;
const DISABLED_STORAGE_KEY = 'nedu_telemetry_disabled';

const normalizeRoutePath = (rawPath) => {
  const path = String(rawPath || '/').split('?')[0].split('#')[0] || '/';
  if (path === '/') return '/';
  if (path.startsWith('/admin')) {
    const parts = path.split('/').filter(Boolean);
    return parts.length >= 2 ? `/${parts[0]}/${parts[1]}` : '/admin';
  }
  if (path.startsWith('/profile')) {
    const parts = path.split('/').filter(Boolean);
    return parts.length >= 2 ? `/${parts[0]}/${parts[1]}` : '/profile';
  }
  if (path.startsWith('/review')) {
    const parts = path.split('/').filter(Boolean);
    return parts.length >= 2 ? `/${parts[0]}/${parts[1]}` : '/review';
  }
  if (path.startsWith('/exam')) return '/exams';
  if (path.startsWith('/flashcard')) return '/flashcards';
  if (path.startsWith('/learning') || path.startsWith('/practice') || path.startsWith('/chem-')) {
    return '/learning';
  }
  if (path.startsWith('/reading')) return '/reading';
  if (path.startsWith('/roadmap')) return '/roadmaps';
  if (path.startsWith('/login')) return '/login';
  const first = path.split('/').filter(Boolean)[0];
  return first ? `/${first}` : '/';
};

const getCurrentRoute = () => {
  if (typeof window === 'undefined') return '/';
  return normalizeRoutePath(window.location?.pathname || '/');
};

const readCurrentUserInfo = () => {
  if (typeof window === 'undefined') {
    return { id: 'guest', name: 'Khách', username: 'guest', role: 'Guest' };
  }
  try {
    const raw = window.localStorage?.getItem('userSession');
    if (!raw) return { id: 'guest', name: 'Khách', username: 'guest', role: 'Guest' };
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.isLoggedIn) {
      return { id: 'guest', name: 'Khách', username: 'guest', role: 'Guest' };
    }
    const id = String(parsed.id || parsed.username || 'guest').trim();
    const username = String(parsed.username || id).trim();
    const name = String(parsed.name || parsed.username || id).trim();
    const role = ['Admin', 'Teacher', 'Student'].includes(parsed.role) ? parsed.role : 'Student';
    return { id, name, username, role };
  } catch {
    return { id: 'guest', name: 'Khách', username: 'guest', role: 'Guest' };
  }
};

export const isTelemetryLocallyDisabled = () => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage?.getItem(DISABLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const setTelemetryLocallyDisabled = (disabled) => {
  if (typeof window === 'undefined') return;
  try {
    if (disabled) {
      window.localStorage?.setItem(DISABLED_STORAGE_KEY, '1');
    } else {
      window.localStorage?.removeItem(DISABLED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
};

const createEmptyBucket = () => ({
  date: getVietnamDateKey(),
  reads: 0,
  writes: 0,
  deletes: 0,
  calls: 0,
  cacheHits: 0,
  sdkCacheHits: 0,
  byCollection: {}, // { [col]: { r, w, d, q, c } }
  byHour: {}, // { [HH]: { r, w, d, c } }
  byRoute: {}, // { [route]: { r, w, d, c } }
  hotDocs: {}, // { "col/docId": { r, w, d } }
});

// Pending buffer waiting for next batched flush
let pending = createEmptyBucket();

// Cumulative live stats for the current browser tab (powers Admin Live Session Inspector)
const sessionStats = {
  startedAt: Date.now(),
  lastFlushedAt: null,
  flushesSent: 0,
  reads: 0,
  writes: 0,
  deletes: 0,
  calls: 0,
  cacheHits: 0,
  sdkCacheHits: 0,
  byCollection: {},
  byRoute: {},
  recentOps: [],
};

const listeners = new Set();
let notifyScheduled = false;
let flushTimer = null;
let highWaterTimer = null;
let lifecycleBound = false;
let flushInFlight = false;

const notifyListeners = () => {
  if (notifyScheduled || listeners.size === 0) return;
  notifyScheduled = true;
  Promise.resolve().then(() => {
    notifyScheduled = false;
    listeners.forEach((fn) => {
      try {
        fn(getSessionTelemetrySnapshot());
      } catch {
        // Ignore subscriber errors
      }
    });
  });
};

const ensureSubBucket = (map, key, template) => {
  if (!map[key]) {
    map[key] = { ...template };
  }
  return map[key];
};

const getPendingBilledOps = () => pending.reads + pending.writes + pending.deletes;
const getPendingTotalEvents = () =>
  pending.reads + pending.writes + pending.deletes + pending.cacheHits + pending.sdkCacheHits;

const bindLifecycle = () => {
  if (lifecycleBound || typeof window === 'undefined') return;
  lifecycleBound = true;

  if (!flushTimer) {
    flushTimer = window.setInterval(() => {
      if (getPendingTotalEvents() >= MIN_PERIODIC_OPS) {
        flushTelemetry({ useBeacon: false });
      }
    }, FLUSH_INTERVAL_MS);
  }

  const handleHiddenFlush = () => {
    if (getPendingTotalEvents() > 0) {
      flushTelemetry({ useBeacon: true });
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        handleHiddenFlush();
      }
    });
  }
  window.addEventListener('pagehide', handleHiddenFlush);
};

/**
 * Record a Firestore operation (read, write, delete, or SDK local cache hit).
 */
export const recordFirestoreOp = ({
  op = 'read', // 'read' | 'write' | 'delete' | 'sdk_cache'
  collection = 'unknown',
  count = 1,
  calls = 1,
  docId = null,
  method = '',
} = {}) => {
  try {
    const col = String(collection || 'unknown').trim() || 'unknown';
    if (IGNORED_TELEMETRY_COLLECTIONS.has(col)) return;

    const safeCount = Math.max(0, Math.floor(Number(count) || 0));
    const safeCalls = Math.max(0, Math.floor(Number(calls) || 0));
    if (safeCount === 0 && safeCalls === 0) return;

    bindLifecycle();

    const now = new Date();
    const todayKey = getVietnamDateKey(now);
    if (pending.date !== todayKey && getPendingTotalEvents() > 0) {
      // Flush yesterday's remaining counters before rolling over
      flushTelemetry({ useBeacon: false });
    }
    if (pending.date !== todayKey) {
      pending.date = todayKey;
    }

    const hourKey = getVietnamHourKey(now);
    const route = getCurrentRoute();

    const pCol = ensureSubBucket(pending.byCollection, col, { r: 0, w: 0, d: 0, q: 0, c: 0 });
    const sCol = ensureSubBucket(sessionStats.byCollection, col, { r: 0, w: 0, d: 0, q: 0, c: 0 });
    const pHour = ensureSubBucket(pending.byHour, hourKey, { r: 0, w: 0, d: 0, c: 0 });
    const pRoute = ensureSubBucket(pending.byRoute, route, { r: 0, w: 0, d: 0, c: 0 });
    const sRoute = ensureSubBucket(sessionStats.byRoute, route, { r: 0, w: 0, d: 0, c: 0 });

    if (op === 'read') {
      pending.reads += safeCount;
      pending.calls += safeCalls;
      sessionStats.reads += safeCount;
      sessionStats.calls += safeCalls;
      pCol.r += safeCount;
      pCol.q += safeCalls;
      sCol.r += safeCount;
      sCol.q += safeCalls;
      pHour.r += safeCount;
      pRoute.r += safeCount;
      sRoute.r += safeCount;
    } else if (op === 'write') {
      pending.writes += safeCount;
      pending.calls += safeCalls;
      sessionStats.writes += safeCount;
      sessionStats.calls += safeCalls;
      pCol.w += safeCount;
      pCol.q += safeCalls;
      sCol.w += safeCount;
      sCol.q += safeCalls;
      pHour.w += safeCount;
      pRoute.w += safeCount;
      sRoute.w += safeCount;
    } else if (op === 'delete') {
      pending.deletes += safeCount;
      pending.calls += safeCalls;
      sessionStats.deletes += safeCount;
      sessionStats.calls += safeCalls;
      pCol.d += safeCount;
      pCol.q += safeCalls;
      sCol.d += safeCount;
      sCol.q += safeCalls;
      pHour.d += safeCount;
      pRoute.d += safeCount;
      sRoute.d += safeCount;
    } else if (op === 'sdk_cache') {
      pending.sdkCacheHits += safeCount;
      sessionStats.sdkCacheHits += safeCount;
      pCol.c += safeCount;
      sCol.c += safeCount;
      pHour.c += safeCount;
      pRoute.c += safeCount;
      sRoute.c += safeCount;
    }

    if (docId && (op === 'read' || op === 'write' || op === 'delete')) {
      const cleanDocId = String(docId).trim();
      if (cleanDocId && Object.keys(pending.hotDocs).length < 40) {
        const docKey = `${col}/${cleanDocId}`;
        const dBucket = ensureSubBucket(pending.hotDocs, docKey, { r: 0, w: 0, d: 0 });
        if (op === 'read') dBucket.r += safeCount;
        else if (op === 'write') dBucket.w += safeCount;
        else if (op === 'delete') dBucket.d += safeCount;
      }
    }

    // Ring buffer for live inspector
    sessionStats.recentOps.unshift({
      ts: now.getTime(),
      op,
      collection: col,
      count: safeCount,
      docId: docId || null,
      method: method || op,
      route,
    });
    if (sessionStats.recentOps.length > MAX_RECENT_OPS) {
      sessionStats.recentOps.length = MAX_RECENT_OPS;
    }

    // Trigger debounced flush if high-water mark reached
    if (getPendingBilledOps() >= HIGH_WATER_MARK_OPS && !highWaterTimer && typeof window !== 'undefined') {
      highWaterTimer = window.setTimeout(() => {
        highWaterTimer = null;
        flushTelemetry({ useBeacon: false });
      }, HIGH_WATER_DEBOUNCE_MS);
    }

    notifyListeners();
  } catch {
    // Telemetry must never break app flow
  }
};

/**
 * Record an app-level cache hit (RAM / IndexedDB / CDN catalog) that avoided Firestore reads.
 */
export const recordCacheHit = (collection = 'unknown', savedReads = 1, source = 'cache') => {
  try {
    const col = String(collection || 'unknown').trim() || 'unknown';
    if (IGNORED_TELEMETRY_COLLECTIONS.has(col)) return;

    const safeSaved = Math.max(1, Math.min(500, Math.floor(Number(savedReads) || 1)));
    bindLifecycle();

    const now = new Date();
    const hourKey = getVietnamHourKey(now);
    const route = getCurrentRoute();

    pending.cacheHits += safeSaved;
    sessionStats.cacheHits += safeSaved;

    const pCol = ensureSubBucket(pending.byCollection, col, { r: 0, w: 0, d: 0, q: 0, c: 0 });
    const sCol = ensureSubBucket(sessionStats.byCollection, col, { r: 0, w: 0, d: 0, q: 0, c: 0 });
    pCol.c += safeSaved;
    sCol.c += safeSaved;

    const pHour = ensureSubBucket(pending.byHour, hourKey, { r: 0, w: 0, d: 0, c: 0 });
    pHour.c += safeSaved;

    const pRoute = ensureSubBucket(pending.byRoute, route, { r: 0, w: 0, d: 0, c: 0 });
    const sRoute = ensureSubBucket(sessionStats.byRoute, route, { r: 0, w: 0, d: 0, c: 0 });
    pRoute.c += safeSaved;
    sRoute.c += safeSaved;

    sessionStats.recentOps.unshift({
      ts: now.getTime(),
      op: 'cache',
      collection: col,
      count: safeSaved,
      docId: null,
      method: source,
      route,
    });
    if (sessionStats.recentOps.length > MAX_RECENT_OPS) {
      sessionStats.recentOps.length = MAX_RECENT_OPS;
    }

    notifyListeners();
  } catch {
    // Ignore errors
  }
};

const buildFlushPayload = (snapshot) => {
  const user = readCurrentUserInfo();

  // Keep only top N hot docs to keep payload & daily doc compact
  const topHotDocs = {};
  Object.entries(snapshot.hotDocs || {})
    .sort((a, b) => (b[1].r + b[1].w + b[1].d) - (a[1].r + a[1].w + a[1].d))
    .slice(0, MAX_HOT_DOCS_PER_FLUSH)
    .forEach(([k, v]) => {
      topHotDocs[k] = v;
    });

  return {
    action: 'ingest',
    date: snapshot.date || getVietnamDateKey(),
    user,
    totals: {
      reads: snapshot.reads,
      writes: snapshot.writes,
      deletes: snapshot.deletes,
      calls: snapshot.calls,
      cacheHits: snapshot.cacheHits,
      sdkCacheHits: snapshot.sdkCacheHits,
    },
    byCollection: snapshot.byCollection,
    byHour: snapshot.byHour,
    byRoute: snapshot.byRoute,
    hotDocs: topHotDocs,
  };
};

const mergeBackOnFailure = (snapshot) => {
  // Only merge back if buffer isn't already huge (prevent memory leak offline)
  if (getPendingTotalEvents() > 2000) return;
  pending.reads += snapshot.reads;
  pending.writes += snapshot.writes;
  pending.deletes += snapshot.deletes;
  pending.calls += snapshot.calls;
  pending.cacheHits += snapshot.cacheHits;
  pending.sdkCacheHits += snapshot.sdkCacheHits;

  Object.entries(snapshot.byCollection || {}).forEach(([col, v]) => {
    const target = ensureSubBucket(pending.byCollection, col, { r: 0, w: 0, d: 0, q: 0, c: 0 });
    target.r += v.r || 0;
    target.w += v.w || 0;
    target.d += v.d || 0;
    target.q += v.q || 0;
    target.c += v.c || 0;
  });
};

export const flushTelemetry = async ({ useBeacon = false, force = false } = {}) => {
  try {
    if (typeof window === 'undefined') return { flushed: false, reason: 'ssr' };
    if (isTelemetryLocallyDisabled() && !force) return { flushed: false, reason: 'disabled' };
    if (getPendingTotalEvents() === 0) return { flushed: false, reason: 'empty' };
    if (flushInFlight && !useBeacon) return { flushed: false, reason: 'in_flight' };

    // Atomically swap pending buffer so new ops aren't lost
    const snapshot = pending;
    pending = createEmptyBucket();

    const payload = buildFlushPayload(snapshot);
    const bodyText = JSON.stringify(payload);

    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([bodyText], { type: 'text/plain;charset=UTF-8' });
      const queued = navigator.sendBeacon(TELEMETRY_ENDPOINT, blob);
      if (queued) {
        sessionStats.lastFlushedAt = Date.now();
        sessionStats.flushesSent += 1;
        notifyListeners();
        return { flushed: true, via: 'beacon' };
      }
    }

    flushInFlight = true;
    try {
      const res = await fetch(TELEMETRY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyText,
        keepalive: true,
      });
      if (!res.ok) {
        if (res.status >= 500) {
          mergeBackOnFailure(snapshot);
        }
        return { flushed: false, status: res.status };
      }
      sessionStats.lastFlushedAt = Date.now();
      sessionStats.flushesSent += 1;
      notifyListeners();
      return { flushed: true, via: 'fetch' };
    } catch {
      mergeBackOnFailure(snapshot);
      return { flushed: false, reason: 'network' };
    } finally {
      flushInFlight = false;
    }
  } catch {
    return { flushed: false, reason: 'error' };
  }
};

export const getSessionTelemetrySnapshot = () => ({
  startedAt: sessionStats.startedAt,
  lastFlushedAt: sessionStats.lastFlushedAt,
  flushesSent: sessionStats.flushesSent,
  reads: sessionStats.reads,
  writes: sessionStats.writes,
  deletes: sessionStats.deletes,
  calls: sessionStats.calls,
  cacheHits: sessionStats.cacheHits,
  sdkCacheHits: sessionStats.sdkCacheHits,
  pendingTotal: getPendingTotalEvents(),
  pendingBilled: getPendingBilledOps(),
  byCollection: { ...sessionStats.byCollection },
  byRoute: { ...sessionStats.byRoute },
  recentOps: [...sessionStats.recentOps],
});

export const subscribeTelemetry = (listener) => {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
