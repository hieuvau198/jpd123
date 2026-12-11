import { lazy } from 'react';
import { safeSessionStorageGet, safeSessionStorageSet } from './storageUtils';

const RELOAD_GUARD_KEY = 'nedu_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15000;

export const isChunkLoadError = (error) => {
  const message = String(error?.message || error || '');
  return (
    /Importing a module script failed/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Loading chunk [\d]+ failed/i.test(message) ||
    /ChunkLoadError/i.test(error?.name || '')
  );
};

export const triggerSafeChunkReload = () => {
  if (typeof window === 'undefined') return false;
  const lastReloadAt = Number(safeSessionStorageGet(RELOAD_GUARD_KEY, '0')) || 0;
  const now = Date.now();
  if (now - lastReloadAt < RELOAD_COOLDOWN_MS) {
    return false;
  }
  safeSessionStorageSet(RELOAD_GUARD_KEY, String(now));
  window.location.reload();
  return true;
};

/**
 * Wraps React.lazy() to gracefully recover from Safari / mobile stale-chunk
 * module import failures after deployments or backgrounded tabs.
 */
export const lazyWithRetry = (importer) =>
  lazy(() =>
    importer().catch((err) => {
      if (isChunkLoadError(err) && triggerSafeChunkReload()) {
        // Keep Suspense fallback visible while the browser reloads
        return new Promise(() => {});
      }
      throw err;
    })
  );
