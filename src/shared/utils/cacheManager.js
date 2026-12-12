/**
 * Central in-memory cache helper for Firestore services.
 * Prevents stale data from lingering forever until a manual page reload by:
 * 1. Enforcing a short TTL (default 60s) on cached reads.
 * 2. Clearing all registered service caches when the user returns to the tab
 *    after being away, or when the browser comes back online.
 */

export const DEFAULT_CACHE_TTL_MS = 60 * 1000; // 60 seconds
const TAB_AWAY_INVALIDATE_MS = 15 * 1000; // 15 seconds

const cacheClearers = new Set();
let listenersAttached = false;
let hiddenAt = 0;

export const isCacheFresh = (cachedAt, ttlMs = DEFAULT_CACHE_TTL_MS) =>
  typeof cachedAt === 'number' && Date.now() - cachedAt < ttlMs;

export const invalidateAllCaches = () => {
  cacheClearers.forEach((clearFn) => {
    try {
      clearFn();
    } catch {
      // Ignore individual cache clearer errors
    }
  });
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
        invalidateAllCaches();
      }
      hiddenAt = 0;
    }
  });

  window.addEventListener('online', () => {
    invalidateAllCaches();
  });
};

export const registerCacheClearer = (clearFn) => {
  if (typeof clearFn !== 'function') return () => {};
  ensureLifecycleListeners();
  cacheClearers.add(clearFn);
  return () => {
    cacheClearers.delete(clearFn);
  };
};
