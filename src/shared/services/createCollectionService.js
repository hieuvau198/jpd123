import {
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  query,
  where,
} from 'firebase/firestore';
import { db } from './firebase-config';
import { normalizeText } from '@/shared/utils/textUtils';
import {
  CONTENT_CACHE_TTL_MS,
  clearPersistentCacheByPrefix,
  dedupeInFlight,
  getEffectiveContentTtl,
  isCacheFresh,
  readPersistentCache,
  registerCacheClearer,
  writePersistentCache,
} from '@/shared/utils/cacheManager';
import {
  clearCatalogCache,
  getCatalog as fetchCollectionCatalog,
  refreshServerCatalogInBackground,
} from '@/shared/services/catalogService';
import { recordCacheHit } from '@/shared/services/telemetryTracker';

/**
 * Factory creating a cached Firestore CRUD + tag-filter service for practice collections.
 * Eliminates repetitive boilerplate across content modules and simplifies adding new features.
 */
export const createCollectionService = ({
  collectionName,
  type,
  typeField = 'type',
  preserveExistingType = false,
  tagsConfig = null,
  allowAllTag = true,
  label = collectionName,
}) => {
  const IDB_PREFIX = `col:${collectionName}:`;

  const cache = {
    all: null,
    allAt: 0,
    byTag: {},
    byTagAt: {},
    byId: {},
    byIdAt: {},
  };

  const clearCache = () => {
    cache.all = null;
    cache.allAt = 0;
    cache.byTag = {};
    cache.byTagAt = {};
    cache.byId = {};
    cache.byIdAt = {};
    return Promise.all([
      clearPersistentCacheByPrefix(IDB_PREFIX),
      clearCatalogCache(collectionName),
    ]);
  };

  registerCacheClearer(clearCache, { scope: 'content', key: collectionName });

  const buildTypePatch = (data) => {
    if (!type) return {};
    if (preserveExistingType && data?.[typeField]) {
      return { [typeField]: data[typeField] };
    }
    return { [typeField]: type };
  };

  const mapDoc = (d) => {
    const raw = d.data();
    return {
      ...raw,
      id: d.id,
      ...buildTypePatch(raw),
    };
  };

  const hydrateAllIntoMemory = (items, cachedAt) => {
    cache.all = items;
    cache.allAt = cachedAt;
    items.forEach((data) => {
      if (data?.id) {
        cache.byId[data.id] = data;
        cache.byIdAt[data.id] = cachedAt;
      }
    });
  };

  const getAll = async (forceRefresh = false) => {
    const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
    if (!forceRefresh && cache.all && isCacheFresh(cache.allAt, ttl)) {
      recordCacheHit(collectionName, Math.max(1, cache.all.length), 'col:ram');
      return cache.all;
    }

    return dedupeInFlight(`${IDB_PREFIX}all:${forceRefresh ? 'force' : 'normal'}`, async () => {
      if (!forceRefresh) {
        if (cache.all && isCacheFresh(cache.allAt, ttl)) {
          recordCacheHit(collectionName, Math.max(1, cache.all.length), 'col:ram');
          return cache.all;
        }
        const persisted = await readPersistentCache(`${IDB_PREFIX}all`, CONTENT_CACHE_TTL_MS);
        if (persisted && Array.isArray(persisted.data)) {
          hydrateAllIntoMemory(persisted.data, persisted.cachedAt);
          recordCacheHit(collectionName, Math.max(1, persisted.data.length), 'col:idb');
          return persisted.data;
        }
      }

      try {
        const querySnapshot = await getDocs(collection(db, collectionName));
        const now = Date.now();
        const items = [];
        querySnapshot.forEach((d) => {
          items.push(mapDoc(d));
        });
        hydrateAllIntoMemory(items, now);
        writePersistentCache(`${IDB_PREFIX}all`, items);
        return items;
      } catch (error) {
        console.error(`Error fetching ${label}:`, error);
        return [];
      }
    });
  };

  const getByTag = async (tag, forceRefresh = false) => {
    if (allowAllTag && (!tag || tag === 'all')) {
      return await getAll(forceRefresh);
    }
    if (!tag) return [];
    const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
    if (
      !forceRefresh &&
      cache.byTag[tag] &&
      isCacheFresh(cache.byTagAt[tag], ttl)
    ) {
      return cache.byTag[tag];
    }

    try {
      if (Array.isArray(tagsConfig)) {
        const allItems = await getAll(forceRefresh);
        const tagConfig = tagsConfig.find(
          (t) => normalizeText(t.id) === normalizeText(tag)
        );
        const targetValues = new Set(
          [
            normalizeText(tag),
            tagConfig ? normalizeText(tagConfig.name) : null,
            ...(tagConfig?.values || []).map(normalizeText),
            ...(tagConfig?.aliases || []).map(normalizeText),
          ].filter(Boolean)
        );

        const matched = allItems.filter((item) => {
          if (!Array.isArray(item.tags)) return false;
          return item.tags.some((t) => targetValues.has(normalizeText(t)));
        });
        cache.byTag[tag] = matched;
        cache.byTagAt[tag] = Date.now();
        return matched;
      }

      const idbKey = `${IDB_PREFIX}tag:${tag}`;
      return await dedupeInFlight(`${idbKey}:${forceRefresh ? 'force' : 'normal'}`, async () => {
        if (!forceRefresh) {
          const persisted = await readPersistentCache(idbKey, CONTENT_CACHE_TTL_MS);
          if (persisted && Array.isArray(persisted.data)) {
            cache.byTag[tag] = persisted.data;
            cache.byTagAt[tag] = persisted.cachedAt;
            persisted.data.forEach((data) => {
              if (data?.id) {
                cache.byId[data.id] = data;
                cache.byIdAt[data.id] = persisted.cachedAt;
              }
            });
            return persisted.data;
          }
        }

        const q = query(collection(db, collectionName), where('tags', 'array-contains', tag));
        const querySnapshot = await getDocs(q);
        const now = Date.now();
        const items = [];
        querySnapshot.forEach((d) => {
          const data = mapDoc(d);
          items.push(data);
          cache.byId[d.id] = data;
          cache.byIdAt[d.id] = now;
        });
        cache.byTag[tag] = items;
        cache.byTagAt[tag] = now;
        writePersistentCache(idbKey, items);
        return items;
      });
    } catch (error) {
      console.error(`Error fetching ${label} for tag ${tag}:`, error);
      return [];
    }
  };

  const getById = async (id, forceRefresh = false) => {
    const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
    if (
      !forceRefresh &&
      cache.byId[id] &&
      isCacheFresh(cache.byIdAt[id], ttl)
    ) {
      recordCacheHit(collectionName, 1, 'doc:ram');
      return cache.byId[id];
    }

    const idbKey = `${IDB_PREFIX}id:${id}`;
    return dedupeInFlight(`${idbKey}:${forceRefresh ? 'force' : 'normal'}`, async () => {
      if (!forceRefresh) {
        if (cache.byId[id] && isCacheFresh(cache.byIdAt[id], ttl)) {
          recordCacheHit(collectionName, 1, 'doc:ram');
          return cache.byId[id];
        }
        const persistedItem = await readPersistentCache(idbKey, CONTENT_CACHE_TTL_MS);
        if (persistedItem?.data) {
          cache.byId[id] = persistedItem.data;
          cache.byIdAt[id] = persistedItem.cachedAt;
          recordCacheHit(collectionName, 1, 'doc:idb');
          return persistedItem.data;
        }
        const persistedAll = await readPersistentCache(`${IDB_PREFIX}all`, CONTENT_CACHE_TTL_MS);
        if (persistedAll && Array.isArray(persistedAll.data)) {
          hydrateAllIntoMemory(persistedAll.data, persistedAll.cachedAt);
          if (cache.byId[id]) {
            recordCacheHit(collectionName, 1, 'doc:idb');
            return cache.byId[id];
          }
        }
      }

      try {
        const docRef = doc(db, collectionName, id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = mapDoc(docSnap);
          cache.byId[id] = data;
          cache.byIdAt[id] = Date.now();
          writePersistentCache(idbKey, data);
          return data;
        }
        return null;
      } catch (error) {
        console.error(`Error getting ${label}:`, error);
        return null;
      }
    });
  };

  const save = async (data) => {
    try {
      if (!data?.id) throw new Error(`${label} data must have an 'id' field.`);
      const docRef = doc(db, collectionName, data.id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        return { success: false, message: 'ID already exists' };
      }
      const payload = { ...data, ...buildTypePatch(data) };
      await setDoc(docRef, payload);
      clearCache();
      refreshServerCatalogInBackground(collectionName);
      return { success: true, message: 'Saved successfully' };
    } catch (error) {
      console.error(`Error saving ${label}:`, error);
      throw error;
    }
  };

  const update = async (id, data) => {
    try {
      const docRef = doc(db, collectionName, id);
      const payload = { ...data, id, ...buildTypePatch(data) };
      await setDoc(docRef, payload);
      clearCache();
      refreshServerCatalogInBackground(collectionName);
      return { success: true, message: 'Updated successfully' };
    } catch (error) {
      console.error(`Error updating ${label}:`, error);
      throw error;
    }
  };

  const remove = async (id) => {
    try {
      await deleteDoc(doc(db, collectionName, id));
      clearCache();
      refreshServerCatalogInBackground(collectionName);
      return true;
    } catch (error) {
      console.error(`Error deleting ${label}:`, error);
      throw error;
    }
  };

  const getCatalog = async (forceRefresh = false) => {
    if (forceRefresh) {
      await clearCache();
    }
    return fetchCollectionCatalog(collectionName, {
      fallbackFetch: (force) => getAll(force),
      forceRefresh,
    });
  };

  const getCatalogByTag = async (tag, forceRefresh = false) => {
    if (allowAllTag && (!tag || tag === 'all')) {
      return await getCatalog(forceRefresh);
    }
    if (!tag) return [];

    const allItems = await getCatalog(forceRefresh);
    if (Array.isArray(tagsConfig)) {
      const tagConfig = tagsConfig.find(
        (t) => normalizeText(t.id) === normalizeText(tag)
      );
      const targetValues = new Set(
        [
          normalizeText(tag),
          tagConfig ? normalizeText(tagConfig.name) : null,
          ...(tagConfig?.values || []).map(normalizeText),
          ...(tagConfig?.aliases || []).map(normalizeText),
        ].filter(Boolean)
      );

      return allItems.filter((item) => {
        if (!Array.isArray(item.tags)) return false;
        return item.tags.some((t) => targetValues.has(normalizeText(t)));
      });
    }

    return allItems.filter(
      (item) => Array.isArray(item.tags) && item.tags.includes(tag)
    );
  };

  return {
    getAll,
    getByTag,
    getCatalog,
    getCatalogByTag,
    getById,
    save,
    update,
    remove,
    clearCache,
  };
};
