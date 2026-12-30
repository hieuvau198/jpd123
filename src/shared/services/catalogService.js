import {
  clearPersistentCacheByPrefix,
  dedupeInFlight,
  isCacheFresh,
  readPersistentCache,
  registerCacheClearer,
  removePersistentCache,
  writePersistentCache,
} from '@/shared/utils/cacheManager';
import { recordCacheHit } from '@/shared/services/telemetryTracker';

/**
 * Lightweight catalog client backed by CDN-cached `/api/catalog?type=<collection>`.
 *
 * Key invariants:
 * - Stored under its own `catalog:` namespace (completely separate from `col:` full-doc caches)
 *   so detail pages calling `get*ById(id)` NEVER receive stripped catalog entries.
 * - Client caches each catalog for 30 minutes in RAM + IndexedDB; when it refreshes from
 *   `/api/catalog`, Vercel Edge CDN serves it with 0 Firestore reads (`s-maxage=3600`, SWR 6h).
 * - If `/api/catalog` is unavailable (e.g. local Vite dev without serverless runtime),
 *   transparently falls back to the caller-provided Firestore loader.
 */

export const CATALOG_CLIENT_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours (matches CONTENT_CACHE_TTL_MS)
const IDB_PREFIX = 'catalog:';

const memoryCache = {};
const memoryCacheAt = {};

export const clearCatalogCache = (collectionName = null) => {
  if (collectionName) {
    delete memoryCache[collectionName];
    delete memoryCacheAt[collectionName];
    return removePersistentCache(`${IDB_PREFIX}${collectionName}`);
  }
  Object.keys(memoryCache).forEach((k) => delete memoryCache[k]);
  Object.keys(memoryCacheAt).forEach((k) => delete memoryCacheAt[k]);
  return clearPersistentCacheByPrefix(IDB_PREFIX);
};

/**
 * Triggers a background refresh of the server's materialized single-doc catalog cache
 * after an admin creates/updates/deletes items via the web UI.
 */
export const refreshServerCatalogInBackground = (collectionNames) => {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  const list = Array.isArray(collectionNames) ? collectionNames : [collectionNames];
  list
    .map((n) => String(n || '').trim())
    .filter(Boolean)
    .forEach((name) => {
      const qs = new URLSearchParams({ type: name, refresh: '1', t: String(Date.now()) });
      fetch(`/api/catalog?${qs.toString()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      }).catch(() => {});
    });
};

registerCacheClearer(() => clearCatalogCache(), { scope: 'content' });

const fetchCatalogFromApi = async (collectionName, forceRefresh = false) => {
  const qs = new URLSearchParams({ type: collectionName });
  if (forceRefresh) {
    qs.set('refresh', '1');
    qs.set('t', String(Date.now()));
  }
  const res = await fetch(`/api/catalog?${qs.toString()}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    ...(forceRefresh ? { cache: 'no-store' } : {}),
  });
  if (!res.ok) {
    throw new Error(`catalog API returned HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('catalog API returned non-JSON response');
  }
  const json = await res.json();
  if (!json?.ok || !Array.isArray(json.items)) {
    throw new Error('Invalid catalog payload');
  }
  return json.items;
};

export const getCatalog = async (
  collectionName,
  { fallbackFetch = null, forceRefresh = false } = {}
) => {
  if (!collectionName) return [];

  if (
    !forceRefresh &&
    memoryCache[collectionName] &&
    isCacheFresh(memoryCacheAt[collectionName], CATALOG_CLIENT_TTL_MS)
  ) {
    recordCacheHit(collectionName, Math.max(1, memoryCache[collectionName].length), 'catalog:ram');
    return memoryCache[collectionName];
  }

  const idbKey = `${IDB_PREFIX}${collectionName}`;

  return dedupeInFlight(`${idbKey}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (
        memoryCache[collectionName] &&
        isCacheFresh(memoryCacheAt[collectionName], CATALOG_CLIENT_TTL_MS)
      ) {
        recordCacheHit(collectionName, Math.max(1, memoryCache[collectionName].length), 'catalog:ram');
        return memoryCache[collectionName];
      }
      const persisted = await readPersistentCache(idbKey, CATALOG_CLIENT_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        memoryCache[collectionName] = persisted.data;
        memoryCacheAt[collectionName] = persisted.cachedAt;
        recordCacheHit(collectionName, Math.max(1, persisted.data.length), 'catalog:idb');
        return persisted.data;
      }
    }

    try {
      const items = await fetchCatalogFromApi(collectionName, forceRefresh);
      memoryCache[collectionName] = items;
      memoryCacheAt[collectionName] = Date.now();
      writePersistentCache(idbKey, items);
      if (!forceRefresh) {
        recordCacheHit(collectionName, Math.max(1, items.length), 'catalog:cdn');
      }
      return items;
    } catch (apiErr) {
      if (typeof fallbackFetch === 'function') {
        console.warn(
          `Catalog API unavailable for "${collectionName}", falling back to Firestore:`,
          apiErr.message
        );
        const fallbackItems = (await fallbackFetch(forceRefresh)) || [];
        memoryCache[collectionName] = fallbackItems;
        memoryCacheAt[collectionName] = Date.now();
        return fallbackItems;
      }
      console.error(`Failed to load catalog for "${collectionName}":`, apiErr);
      return [];
    }
  });
};
