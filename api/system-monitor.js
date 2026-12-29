import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  COLLECTION_CATALOG,
  IGNORED_TELEMETRY_COLLECTIONS,
  TELEMETRY_DAILY_COLLECTION,
  TELEMETRY_META_COLLECTION,
  getVietnamDateKey,
  sanitizeFirestoreKey,
} from '../src/shared/services/telemetryCatalog.js';

const MAX_BODY_BYTES = 36 * 1024;
const INVENTORY_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const CONFIG_RAM_TTL_MS = 5 * 60 * 1000; // 5 minutes
const ADMIN_AUTH_RAM_TTL_MS = 10 * 60 * 1000; // 10 minutes

// Warm-instance in-memory caches to minimize Firestore reads even further
const ramCache = {
  config: null,
  configAt: 0,
  verifiedAdmins: new Map(), // uid -> verifiedAt
};

const parseServiceAccount = () => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error('Missing FIREBASE_SERVICE_ACCOUNT environment variable on server');
  }

  let text = raw.trim();
  if (!text.startsWith('{')) {
    try {
      text = Buffer.from(text, 'base64').toString('utf8');
    } catch {
      // Fall through to JSON.parse
    }
  }

  const parsed = JSON.parse(text);
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
};

const getDb = () => {
  const app = getApps().length
    ? getApp()
    : initializeApp({ credential: cert(parseServiceAccount()) });
  return getFirestore(app);
};

const parseRequestBody = async (req) => {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    if (req.body.length > MAX_BODY_BYTES) throw new Error('Payload too large');
    return req.body.trim() ? JSON.parse(req.body) : {};
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    size += buf.length;
    if (size > MAX_BODY_BYTES) throw new Error('Payload too large');
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
};

const clampInt = (val, max = 50000) => {
  const n = Math.floor(Number(val) || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, max);
};

const isValidDateKey = (str) => typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str);

const getTelemetryConfig = async (db, force = false) => {
  if (!force && ramCache.config && Date.now() - ramCache.configAt < CONFIG_RAM_TTL_MS) {
    return { config: ramCache.config, reads: 0 };
  }
  try {
    const snap = await db.collection(TELEMETRY_META_COLLECTION).doc('config').get();
    const data = snap.exists ? snap.data() || {} : {};
    const config = {
      enabled: data.enabled !== false, // enabled by default
      updatedAt: data.updatedAt || null,
    };
    ramCache.config = config;
    ramCache.configAt = Date.now();
    return { config, reads: 1 };
  } catch {
    return { config: { enabled: true, updatedAt: null }, reads: 0 };
  }
};

const verifyAdminUid = async (db, uidRaw) => {
  const uid = String(uidRaw || '').trim();
  if (!uid || uid.includes('/')) return { ok: false, reads: 0 };

  const cachedAt = ramCache.verifiedAdmins.get(uid);
  if (cachedAt && Date.now() - cachedAt < ADMIN_AUTH_RAM_TTL_MS) {
    return { ok: true, reads: 0 };
  }

  let reads = 0;
  const directSnap = await db.collection('users').doc(uid).get();
  reads += 1;
  if (directSnap.exists && directSnap.data()?.role === 'Admin') {
    ramCache.verifiedAdmins.set(uid, Date.now());
    return { ok: true, reads };
  }

  // Fallback by username
  const qSnap = await db
    .collection('users')
    .where('username', '==', uid)
    .limit(1)
    .get();
  reads += Math.max(1, qSnap.size);
  if (!qSnap.empty && qSnap.docs[0].data()?.role === 'Admin') {
    ramCache.verifiedAdmins.set(uid, Date.now());
    return { ok: true, reads };
  }

  return { ok: false, reads };
};

const buildRecentDateKeys = (days) => {
  const keys = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    keys.push(getVietnamDateKey(d));
  }
  return keys;
};

const loadOrScanInventory = async (db, forceRefresh = false) => {
  const metaRef = db.collection(TELEMETRY_META_COLLECTION).doc('inventory');
  let readsUsed = 0;

  if (!forceRefresh) {
    try {
      const snap = await metaRef.get();
      readsUsed += 1;
      if (snap.exists) {
        const data = snap.data() || {};
        const updatedAtMs = data.updatedAt ? new Date(data.updatedAt).getTime() : 0;
        if (
          updatedAtMs > 0 &&
          Date.now() - updatedAtMs < INVENTORY_CACHE_TTL_MS &&
          Array.isArray(data.collections)
        ) {
          return {
            inventory: {
              updatedAt: data.updatedAt,
              totalDocs: Number(data.totalDocs) || 0,
              collections: data.collections,
              cached: true,
            },
            readsUsed,
            scanned: false,
          };
        }
      }
    } catch {
      // Proceed to scan
    }
  }

  // Use Firestore server-side count() aggregation: 1 read per 1,000 docs (super cheap!)
  const results = await Promise.all(
    COLLECTION_CATALOG.map(async (colMeta) => {
      try {
        const aggSnap = await db.collection(colMeta.id).count().get();
        const count = Number(aggSnap.data()?.count) || 0;
        readsUsed += Math.max(1, Math.ceil(count / 1000));
        return {
          id: colMeta.id,
          count,
        };
      } catch {
        return {
          id: colMeta.id,
          count: 0,
        };
      }
    })
  );

  const totalDocs = results.reduce((sum, item) => sum + item.count, 0);
  const updatedAt = new Date().toISOString();

  // Persist snapshot so subsequent dashboard views cost only 1 read total
  try {
    await metaRef.set({
      updatedAt,
      totalDocs,
      collections: results,
    });
  } catch (err) {
    console.warn('Failed to cache inventory snapshot:', err?.message || err);
  }

  return {
    inventory: {
      updatedAt,
      totalDocs,
      collections: results,
      cached: false,
    },
    readsUsed,
    scanned: true,
  };
};

const handleIngest = async (db, body) => {
  const { config } = await getTelemetryConfig(db, false);
  if (!config.enabled) {
    return { ok: true, skipped: 'disabled' };
  }

  const now = new Date();
  const dateKey = isValidDateKey(body?.date) ? body.date : getVietnamDateKey(now);

  // Reject dates far in the future/past (> 3 days drift)
  const dateDiffMs = Math.abs(new Date(`${dateKey}T12:00:00Z`).getTime() - now.getTime());
  if (dateDiffMs > 3 * 24 * 60 * 60 * 1000) {
    return { ok: false, status: 400, error: 'Date out of acceptable range' };
  }

  const totals = body?.totals || {};
  const reads = clampInt(totals.reads);
  const writes = clampInt(totals.writes);
  const deletes = clampInt(totals.deletes);
  const calls = clampInt(totals.calls);
  const cacheHits = clampInt(totals.cacheHits);
  const sdkCacheHits = clampInt(totals.sdkCacheHits);

  if (reads + writes + deletes + cacheHits + sdkCacheHits === 0) {
    return { ok: true, skipped: 'empty' };
  }

  const totalsPatch = {
    flushes: FieldValue.increment(1),
  };
  if (reads) totalsPatch.reads = FieldValue.increment(reads);
  if (writes) totalsPatch.writes = FieldValue.increment(writes);
  if (deletes) totalsPatch.deletes = FieldValue.increment(deletes);
  if (calls) totalsPatch.calls = FieldValue.increment(calls);
  if (cacheHits) totalsPatch.cacheHits = FieldValue.increment(cacheHits);
  if (sdkCacheHits) totalsPatch.sdkCacheHits = FieldValue.increment(sdkCacheHits);

  // Hour buckets (00..23)
  const byHourPatch = {};
  if (body?.byHour && typeof body.byHour === 'object') {
    Object.entries(body.byHour).forEach(([hourRaw, v]) => {
      if (!/^(0\d|1\d|2[0-3])$/.test(hourRaw) || !v || typeof v !== 'object') return;
      const r = clampInt(v.r);
      const w = clampInt(v.w);
      const d = clampInt(v.d);
      const c = clampInt(v.c);
      if (r + w + d + c === 0) return;
      byHourPatch[hourRaw] = {};
      if (r) byHourPatch[hourRaw].r = FieldValue.increment(r);
      if (w) byHourPatch[hourRaw].w = FieldValue.increment(w);
      if (d) byHourPatch[hourRaw].d = FieldValue.increment(d);
      if (c) byHourPatch[hourRaw].c = FieldValue.increment(c);
    });
  }

  // Collection breakdown
  const byCollectionPatch = {};
  const userColTotals = [];
  if (body?.byCollection && typeof body.byCollection === 'object') {
    Object.entries(body.byCollection)
      .slice(0, 40)
      .forEach(([colRaw, v]) => {
        if (!v || typeof v !== 'object') return;
        const col = sanitizeFirestoreKey(colRaw, 48);
        if (IGNORED_TELEMETRY_COLLECTIONS.has(col)) return;
        const r = clampInt(v.r);
        const w = clampInt(v.w);
        const d = clampInt(v.d);
        const q = clampInt(v.q);
        const c = clampInt(v.c);
        if (r + w + d + q + c === 0) return;

        byCollectionPatch[col] = {};
        if (r) byCollectionPatch[col].r = FieldValue.increment(r);
        if (w) byCollectionPatch[col].w = FieldValue.increment(w);
        if (d) byCollectionPatch[col].d = FieldValue.increment(d);
        if (q) byCollectionPatch[col].q = FieldValue.increment(q);
        if (c) byCollectionPatch[col].c = FieldValue.increment(c);

        if (r + w + d > 0) {
          userColTotals.push([col, r + w + d]);
        }
      });
  }

  // Route breakdown
  const byRoutePatch = {};
  if (body?.byRoute && typeof body.byRoute === 'object') {
    Object.entries(body.byRoute)
      .slice(0, 25)
      .forEach(([routeRaw, v]) => {
        if (!v || typeof v !== 'object') return;
        const routeKey = sanitizeFirestoreKey(routeRaw, 64);
        const r = clampInt(v.r);
        const w = clampInt(v.w);
        const d = clampInt(v.d);
        const c = clampInt(v.c);
        if (r + w + d + c === 0) return;
        byRoutePatch[routeKey] = {};
        if (r) byRoutePatch[routeKey].r = FieldValue.increment(r);
        if (w) byRoutePatch[routeKey].w = FieldValue.increment(w);
        if (d) byRoutePatch[routeKey].d = FieldValue.increment(d);
        if (c) byRoutePatch[routeKey].c = FieldValue.increment(c);
      });
  }

  // Role & User breakdown
  const rawUser = body?.user && typeof body.user === 'object' ? body.user : {};
  const role = ['Admin', 'Teacher', 'Student', 'Guest'].includes(rawUser.role)
    ? rawUser.role
    : 'Guest';
  const safeUid = sanitizeFirestoreKey(rawUser.id || rawUser.username || 'guest', 64);
  const displayName = String(rawUser.name || rawUser.username || safeUid).trim().slice(0, 64);
  const username = String(rawUser.username || safeUid).trim().slice(0, 48);

  const rolePatch = {};
  if (reads) rolePatch.r = FieldValue.increment(reads);
  if (writes) rolePatch.w = FieldValue.increment(writes);
  if (deletes) rolePatch.d = FieldValue.increment(deletes);
  if (cacheHits + sdkCacheHits) rolePatch.c = FieldValue.increment(cacheHits + sdkCacheHits);

  const userEntry = {
    n: displayName,
    u: username,
    role,
    lastAt: now.toISOString(),
    s: FieldValue.increment(1),
  };
  if (reads) userEntry.r = FieldValue.increment(reads);
  if (writes) userEntry.w = FieldValue.increment(writes);
  if (deletes) userEntry.d = FieldValue.increment(deletes);
  if (calls) userEntry.q = FieldValue.increment(calls);
  if (cacheHits + sdkCacheHits) userEntry.c = FieldValue.increment(cacheHits + sdkCacheHits);

  // Store top 3 collections touched by this user in this flush to keep doc size tiny
  const topUserCols = userColTotals.sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (topUserCols.length > 0) {
    userEntry.cols = {};
    topUserCols.forEach(([col, opsCount]) => {
      userEntry.cols[col] = FieldValue.increment(opsCount);
    });
  }

  // Hot docs (capped to 6 per flush)
  const hotDocsPatch = {};
  if (body?.hotDocs && typeof body.hotDocs === 'object') {
    Object.entries(body.hotDocs)
      .slice(0, 6)
      .forEach(([docKeyRaw, v]) => {
        if (!v || typeof v !== 'object') return;
        const r = clampInt(v.r);
        const w = clampInt(v.w);
        const d = clampInt(v.d);
        if (r + w + d === 0) return;
        const safeDocKey = sanitizeFirestoreKey(docKeyRaw, 80);
        hotDocsPatch[safeDocKey] = {};
        if (r) hotDocsPatch[safeDocKey].r = FieldValue.increment(r);
        if (w) hotDocsPatch[safeDocKey].w = FieldValue.increment(w);
        if (d) hotDocsPatch[safeDocKey].d = FieldValue.increment(d);
      });
  }

  const patch = {
    date: dateKey,
    updatedAt: now.toISOString(),
    totals: totalsPatch,
    byRole: { [role]: rolePatch },
    users: { [safeUid]: userEntry },
  };
  if (Object.keys(byHourPatch).length > 0) patch.byHour = byHourPatch;
  if (Object.keys(byCollectionPatch).length > 0) patch.byCollection = byCollectionPatch;
  if (Object.keys(byRoutePatch).length > 0) patch.byRoute = byRoutePatch;
  if (Object.keys(hotDocsPatch).length > 0) patch.hotDocs = hotDocsPatch;

  // 1 atomic write, 0 reads!
  await db.collection(TELEMETRY_DAILY_COLLECTION).doc(dateKey).set(patch, { merge: true });

  return { ok: true, date: dateKey };
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.status(204).end();
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error('Firebase Admin init failed in system-monitor:', err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await parseRequestBody(req);
    } catch (err) {
      return res.status(400).json({ ok: false, error: err?.message || 'Invalid JSON body' });
    }

    const action = typeof body?.action === 'string' ? body.action.trim() : 'ingest';

    if (action === 'ingest') {
      try {
        const result = await handleIngest(db, body);
        const status = result.status || 200;
        return res.status(status).json(result);
      } catch (err) {
        console.error('Telemetry ingest failed:', err);
        return res.status(500).json({ ok: false, error: 'Failed to ingest telemetry' });
      }
    }

    // Admin-only POST actions
    const adminUid = req.headers?.['x-admin-uid'] || body?.adminUid;
    const authCheck = await verifyAdminUid(db, adminUid);
    if (!authCheck.ok) {
      return res.status(403).json({ ok: false, error: 'Forbidden: Admin access required' });
    }

    if (action === 'set_config') {
      const enabled = Boolean(body?.enabled);
      const updatedAt = new Date().toISOString();
      await db
        .collection(TELEMETRY_META_COLLECTION)
        .doc('config')
        .set({ enabled, updatedAt }, { merge: true });
      ramCache.config = { enabled, updatedAt };
      ramCache.configAt = Date.now();
      return res.status(200).json({ ok: true, config: { enabled, updatedAt } });
    }

    if (action === 'cleanup_old') {
      const keepDays = Math.max(7, Math.min(365, Math.floor(Number(body?.keepDays) || 60)));
      const cutoffDate = new Date(Date.now() - keepDays * 24 * 60 * 60 * 1000);
      const cutoffKey = getVietnamDateKey(cutoffDate);

      const snap = await db
        .collection(TELEMETRY_DAILY_COLLECTION)
        .where('date', '<', cutoffKey)
        .select('date')
        .get();

      if (snap.empty) {
        return res.status(200).json({ ok: true, deleted: 0, cutoffKey });
      }

      const batch = db.batch();
      snap.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
      return res.status(200).json({ ok: true, deleted: snap.size, cutoffKey });
    }

    return res.status(400).json({ ok: false, error: `Unsupported action "${action}"` });
  }

  if (req.method === 'GET') {
    const parsedUrl = (() => {
      try {
        return new URL(req.url || '', 'http://localhost');
      } catch {
        return null;
      }
    })();

    const getParam = (k) =>
      typeof req.query?.[k] === 'string'
        ? req.query[k].trim()
        : (parsedUrl?.searchParams.get(k) || '').trim();

    const adminUid = req.headers?.['x-admin-uid'] || getParam('adminUid');
    const authCheck = await verifyAdminUid(db, adminUid);
    if (!authCheck.ok) {
      return res.status(403).json({ ok: false, error: 'Forbidden: Admin access required' });
    }

    try {
      const days = Math.max(1, Math.min(30, Math.floor(Number(getParam('days')) || 7)));
      const includeInventory = getParam('includeInventory') !== '0';
      const refreshInventory = getParam('refreshInventory') === '1';

      const dateKeys = buildRecentDateKeys(days);
      const dayRefs = dateKeys.map((k) => db.collection(TELEMETRY_DAILY_COLLECTION).doc(k));

      const [daySnaps, configRes, inventoryRes] = await Promise.all([
        db.getAll(...dayRefs),
        getTelemetryConfig(db, false),
        includeInventory
          ? loadOrScanInventory(db, refreshInventory)
          : Promise.resolve({ inventory: null, readsUsed: 0, scanned: false }),
      ]);

      let readsUsed = authCheck.reads + dateKeys.length + configRes.reads + inventoryRes.readsUsed;

      const daily = daySnaps.map((snap, idx) => {
        const key = dateKeys[idx];
        if (!snap.exists) {
          return {
            date: key,
            updatedAt: null,
            totals: {
              reads: 0,
              writes: 0,
              deletes: 0,
              calls: 0,
              cacheHits: 0,
              sdkCacheHits: 0,
              flushes: 0,
              serverReads: 0,
              serverWrites: 0,
              serverDeletes: 0,
            },
            byHour: {},
            byCollection: {},
            byRoute: {},
            byRole: {},
            users: {},
            hotDocs: {},
          };
        }
        const data = snap.data() || {};
        return {
          date: key,
          updatedAt: data.updatedAt || null,
          totals: {
            reads: Number(data.totals?.reads) || 0,
            writes: Number(data.totals?.writes) || 0,
            deletes: Number(data.totals?.deletes) || 0,
            calls: Number(data.totals?.calls) || 0,
            cacheHits: Number(data.totals?.cacheHits) || 0,
            sdkCacheHits: Number(data.totals?.sdkCacheHits) || 0,
            flushes: Number(data.totals?.flushes) || 0,
            serverReads: Number(data.totals?.serverReads) || 0,
            serverWrites: Number(data.totals?.serverWrites) || 0,
            serverDeletes: Number(data.totals?.serverDeletes) || 0,
          },
          byHour: data.byHour || {},
          byCollection: data.byCollection || {},
          byRoute: data.byRoute || {},
          byRole: data.byRole || {},
          users: data.users || {},
          hotDocs: data.hotDocs || {},
        };
      });

      return res.status(200).json({
        ok: true,
        generatedAt: new Date().toISOString(),
        daysRequested: days,
        dateKeys,
        daily,
        inventory: inventoryRes.inventory,
        config: configRes.config,
        monitorCost: {
          readsUsed,
          inventoryScanned: inventoryRes.scanned,
        },
      });
    } catch (err) {
      console.error('Failed to load system-monitor data:', err);
      return res.status(500).json({ ok: false, error: 'Failed to load system monitor data' });
    }
  }

  res.setHeader('Allow', 'GET, POST, OPTIONS');
  return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
}
