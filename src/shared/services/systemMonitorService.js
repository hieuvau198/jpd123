import { collection, doc, getCountFromServer, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase-config';
import {
  COLLECTION_CATALOG,
  TELEMETRY_DAILY_COLLECTION,
  TELEMETRY_META_COLLECTION,
  getVietnamDateKey,
} from './telemetryCatalog';
import { readStoredUserSession } from '@/shared/hooks/useUserSession';

const CLIENT_CACHE_TTL_MS = 60 * 1000; // 60 seconds in RAM
const cacheByDays = new Map();

const getAdminUidHeader = () => {
  const session = readStoredUserSession();
  return String(session?.id || session?.username || '').trim();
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

const emptyDayDoc = (date) => ({
  date,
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
});

const fetchFallbackFromFirestore = async (days, { includeInventory = true, refreshInventory = false } = {}) => {
  const dateKeys = buildRecentDateKeys(days);
  const snaps = await Promise.all(
    dateKeys.map((k) =>
      getDoc(doc(db, TELEMETRY_DAILY_COLLECTION, k)).catch(() => null)
    )
  );

  const daily = snaps.map((snap, idx) => {
    const key = dateKeys[idx];
    if (!snap || !snap.exists()) return emptyDayDoc(key);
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

  let inventory = null;
  let readsUsed = dateKeys.length;

  if (includeInventory) {
    let cachedInv = null;
    if (!refreshInventory) {
      try {
        const invSnap = await getDoc(doc(db, TELEMETRY_META_COLLECTION, 'inventory'));
        readsUsed += 1;
        if (invSnap.exists()) {
          const d = invSnap.data() || {};
          if (Array.isArray(d.collections)) {
            cachedInv = {
              updatedAt: d.updatedAt || null,
              totalDocs: Number(d.totalDocs) || 0,
              collections: d.collections,
              cached: true,
            };
          }
        }
      } catch {
        // Ignore
      }
    }

    if (cachedInv) {
      inventory = cachedInv;
    } else {
      const counts = await Promise.all(
        COLLECTION_CATALOG.map(async (c) => {
          try {
            const agg = await getCountFromServer(collection(db, c.id));
            const count = Number(agg.data()?.count) || 0;
            readsUsed += Math.max(1, Math.ceil(count / 1000));
            return { id: c.id, count };
          } catch {
            return { id: c.id, count: 0 };
          }
        })
      );
      inventory = {
        updatedAt: new Date().toISOString(),
        totalDocs: counts.reduce((sum, x) => sum + x.count, 0),
        collections: counts,
        cached: false,
      };
    }
  }

  let config = { enabled: true, updatedAt: null };
  try {
    const cfgSnap = await getDoc(doc(db, TELEMETRY_META_COLLECTION, 'config'));
    if (cfgSnap.exists()) {
      const d = cfgSnap.data() || {};
      config = { enabled: d.enabled !== false, updatedAt: d.updatedAt || null };
    }
  } catch {
    // Ignore
  }

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    daysRequested: days,
    dateKeys,
    daily,
    inventory,
    config,
    monitorCost: { readsUsed, inventoryScanned: !inventory?.cached },
    source: 'firestore_fallback',
  };
};

export const fetchSystemMonitorData = async ({
  days = 7,
  includeInventory = true,
  refreshInventory = false,
  forceRefresh = false,
} = {}) => {
  const safeDays = Math.max(1, Math.min(30, Number(days) || 7));
  const cacheKey = `${safeDays}:${includeInventory ? 'inv' : 'noinv'}`;

  if (!forceRefresh && !refreshInventory) {
    const hit = cacheByDays.get(cacheKey);
    if (hit && Date.now() - hit.fetchedAt < CLIENT_CACHE_TTL_MS) {
      return hit.data;
    }
  }

  const adminUid = getAdminUidHeader();
  const qs = new URLSearchParams({
    days: String(safeDays),
    includeInventory: includeInventory ? '1' : '0',
    ...(refreshInventory ? { refreshInventory: '1' } : {}),
  });

  try {
    const res = await fetch(`/api/system-monitor?${qs.toString()}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-admin-uid': adminUid,
      },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`API HTTP ${res.status}`);
    }
    const json = await res.json();
    if (!json?.ok || !Array.isArray(json.daily)) {
      throw new Error(json?.error || 'Invalid monitor payload');
    }
    cacheByDays.set(cacheKey, { fetchedAt: Date.now(), data: json });
    return json;
  } catch {
    const fallback = await fetchFallbackFromFirestore(safeDays, {
      includeInventory,
      refreshInventory,
    });
    cacheByDays.set(cacheKey, { fetchedAt: Date.now(), data: fallback });
    return fallback;
  }
};

export const updateTelemetryConfig = async (enabled) => {
  const adminUid = getAdminUidHeader();
  try {
    const res = await fetch('/api/system-monitor', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-uid': adminUid,
      },
      body: JSON.stringify({ action: 'set_config', enabled: Boolean(enabled) }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`API HTTP ${res.status}`);
    }
    cacheByDays.clear();
    return await res.json();
  } catch {
    const updatedAt = new Date().toISOString();
    await setDoc(
      doc(db, TELEMETRY_META_COLLECTION, 'config'),
      { enabled: Boolean(enabled), updatedAt },
      { merge: true }
    );
    cacheByDays.clear();
    return { ok: true, config: { enabled: Boolean(enabled), updatedAt } };
  }
};

export const cleanupOldTelemetryDays = async (keepDays = 60) => {
  const adminUid = getAdminUidHeader();
  const res = await fetch('/api/system-monitor', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-uid': adminUid,
    },
    body: JSON.stringify({ action: 'cleanup_old', keepDays }),
  });
  const json = await res.json();
  if (!res.ok || !json?.ok) {
    throw new Error(json?.error || 'Không thể dọn dẹp dữ liệu cũ');
  }
  cacheByDays.clear();
  return json;
};

export const clearSystemMonitorCache = () => {
  cacheByDays.clear();
};
