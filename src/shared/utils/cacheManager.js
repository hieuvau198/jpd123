/**
 * Central cache helper for Firestore services.
 *
 * Strategy:
 * - Static/practice content (exams, flashcards, quizzes, tags, classes, subjects, etc.)
 *   uses a 6-hour TTL backed by both in-memory cache and IndexedDB persistent cache
 *   (shortened to 60s on /admin routes so admins see updates promptly).
 * - Volatile/user-specific data (missions, slots, user history, rank) uses a 5-minute TTL
 *   and is invalidated when returning to the tab after 5+ minutes away.
 * - Concurrent identical fetches share a single in-flight Promise via `dedupeInFlight`.
 */

export const CONTENT_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const HOME_FEED_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const DYNAMIC_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const ADMIN_CONTENT_CACHE_TTL_MS = 60 * 1000; // 60 seconds on /admin
export const DEFAULT_CACHE_TTL_MS = CONTENT_CACHE_TTL_MS;

const TAB_AWAY_INVALIDATE_MS = 5 * 60 * 1000; // 5 minutes, volatile caches only

const IDB_NAME = 'nedu_firestore_cache_v1';
const IDB_STORE = 'entries';
const IDB_VERSION = 1;

const contentCacheClearers = new Set();
const volatileCacheClearers = new Set();
const collectionCacheClearers = new Map();
const inFlightRequests = new Map();

let listenersAttached = false;
let hiddenAt = 0;
let dbPromise = null;

export const isAdminRoute = () =>
  typeof window !== 'undefined' &&
  typeof window.location?.pathname === 'string' &&
  window.location.pathname.startsWith('/admin');

export const getEffectiveContentTtl = (ttlMs = CONTENT_CACHE_TTL_MS) =>
  isAdminRoute() ? Math.min(ttlMs, ADMIN_CONTENT_CACHE_TTL_MS) : ttlMs;

export const isCacheFresh = (cachedAt, ttlMs = DEFAULT_CACHE_TTL_MS) =>
  typeof cachedAt === 'number' && Date.now() - cachedAt < ttlMs;

export const dedupeInFlight = (key, fetcher) => {
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }
  const promise = Promise.resolve()
    .then(fetcher)
    .finally(() => {
      if (inFlightRequests.get(key) === promise) {
        inFlightRequests.delete(key);
      }
    });
  inFlightRequests.set(key, promise);
  return promise;
};

const runClearers = (set) => {
  set.forEach((clearFn) => {
    try {
      clearFn();
    } catch {
      // Ignore individual cache clearer errors
    }
  });
};

export const invalidateVolatileCaches = () => {
  runClearers(volatileCacheClearers);
};

export const invalidateAllCaches = () => {
  runClearers(volatileCacheClearers);
  runClearers(contentCacheClearers);
};

/**
 * Invalidates in-memory and IndexedDB caches (both list/catalog and per-item details)
 * for one or more collection names (e.g. 'quizzes', 'flashcards', 'exams').
 * Works even if a collection's service module has not been lazy-loaded yet.
 */
export const invalidateCollectionCache = async (collectionNames) => {
  const names = (Array.isArray(collectionNames) ? collectionNames : [collectionNames])
    .map((n) => (typeof n === 'string' ? n.trim() : ''))
    .filter(Boolean);
  if (names.length === 0) return;

  const uniqueNames = [...new Set(names)];
  const tasks = [];

  uniqueNames.forEach((name) => {
    const keyedSet = collectionCacheClearers.get(name);
    if (keyedSet) {
      keyedSet.forEach((clearFn) => {
        try {
          tasks.push(Promise.resolve(clearFn()));
        } catch {
          // Ignore individual cache clearer errors
        }
      });
    }
    tasks.push(clearPersistentCacheByPrefix(`col:${name}:`));
    tasks.push(removePersistentCache(`catalog:${name}`));
  });

  await Promise.all(tasks);
};

const ensureLifecycleListeners = () => {
  if (listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  listenersAttached = true;

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
    } else if (document.visibilityState === 'visible') {
      if (hiddenAt > 0 && Date.now() - hiddenAt >= TAB_AWAY_INVALIDATE_MS) {
        invalidateVolatileCaches();
      }
      hiddenAt = 0;
    }
  });

  window.addEventListener('online', () => {
    invalidateVolatileCaches();
  });
};

export const registerCacheClearer = (clearFn, { scope = 'content', key = null } = {}) => {
  if (typeof clearFn !== 'function') return () => {};
  ensureLifecycleListeners();
  const targetSet = scope === 'volatile' ? volatileCacheClearers : contentCacheClearers;
  targetSet.add(clearFn);

  const normalizedKey = typeof key === 'string' && key.trim() ? key.trim() : null;
  if (normalizedKey) {
    if (!collectionCacheClearers.has(normalizedKey)) {
      collectionCacheClearers.set(normalizedKey, new Set());
    }
    collectionCacheClearers.get(normalizedKey).add(clearFn);
  }

  return () => {
    targetSet.delete(clearFn);
    if (normalizedKey && collectionCacheClearers.has(normalizedKey)) {
      collectionCacheClearers.get(normalizedKey).delete(clearFn);
    }
  };
};

/* =========================================================================
   IndexedDB Persistent Cache (safe fallback to no-op if unavailable)
   ========================================================================= */

const openCacheDb = () => {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(IDB_NAME, IDB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
};

export const readPersistentCache = async (key, ttlMs = CONTENT_CACHE_TTL_MS) => {
  const effectiveTtl = getEffectiveContentTtl(ttlMs);
  try {
    const db = await openCacheDb();
    if (!db) return null;
    const record = await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (!record || !isCacheFresh(record.cachedAt, effectiveTtl)) {
      return null;
    }
    return { data: record.data, cachedAt: record.cachedAt };
  } catch {
    return null;
  }
};

export const writePersistentCache = async (key, data) => {
  try {
    const db = await openCacheDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.put({ key, data, cachedAt: Date.now() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  } catch {
    return false;
  }
};

export const removePersistentCache = async (key) => {
  try {
    const db = await openCacheDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        store.delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  } catch {
    return false;
  }
};

export const clearPersistentCacheByPrefix = async (prefix) => {
  try {
    const db = await openCacheDb();
    if (!db) return false;
    return await new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.openCursor();
        req.onsuccess = (event) => {
          const cursor = event.target.result;
          if (cursor) {
            if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix)) {
              cursor.delete();
            }
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  } catch {
    return false;
  }
};
