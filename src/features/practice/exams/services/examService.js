// src/firebase/examService.js
import { db } from '@/shared/services/firebase-config';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore';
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
import { itemMatchesDynamicTag } from '@/shared/services/tagService';
import {
  clearCatalogCache,
  getCatalog,
  refreshServerCatalogInBackground,
} from '@/shared/services/catalogService';
import { recordCacheHit } from '@/shared/services/telemetryTracker';

const COLLECTION_NAME = 'exams';
const IDB_PREFIX = 'col:exams:';

const cache = {
  all: null,
  allAt: 0,
  byTag: {},
  byTagAt: {},
  byId: {},
  byIdAt: {},
};

export const clearExamCache = () => {
  cache.all = null;
  cache.allAt = 0;
  cache.byTag = {};
  cache.byTagAt = {};
  cache.byId = {};
  cache.byIdAt = {};
  return Promise.all([
    clearPersistentCacheByPrefix(IDB_PREFIX),
    clearCatalogCache(COLLECTION_NAME),
  ]);
};

registerCacheClearer(clearExamCache, { scope: 'content', key: COLLECTION_NAME });

export const getExamCatalog = async (forceRefresh = false) => {
  if (forceRefresh) {
    await clearExamCache();
  }
  return getCatalog(COLLECTION_NAME, {
    fallbackFetch: (force) => getAllExams(force),
    forceRefresh,
  });
};

const normalizeText = (text) => String(text || '').trim().toLowerCase();

const hydrateExamsIntoMemory = (exams, cachedAt) => {
  cache.all = exams;
  cache.allAt = cachedAt;
  exams.forEach((data) => {
    if (data?.id) {
      cache.byId[data.id] = data;
      cache.byIdAt[data.id] = cachedAt;
    }
  });
};

export const getAllExams = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && cache.all && isCacheFresh(cache.allAt, ttl)) {
    recordCacheHit(COLLECTION_NAME, Math.max(1, cache.all.length), 'col:ram');
    return cache.all;
  }

  return dedupeInFlight(`${IDB_PREFIX}all:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (cache.all && isCacheFresh(cache.allAt, ttl)) {
        recordCacheHit(COLLECTION_NAME, Math.max(1, cache.all.length), 'col:ram');
        return cache.all;
      }
      const persisted = await readPersistentCache(`${IDB_PREFIX}all`, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        hydrateExamsIntoMemory(persisted.data, persisted.cachedAt);
        recordCacheHit(COLLECTION_NAME, Math.max(1, persisted.data.length), 'col:idb');
        return persisted.data;
      }
    }

    try {
      const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
      const exams = [];
      const nowIso = new Date().toISOString();
      const now = Date.now();

      querySnapshot.forEach((d) => {
        const rawData = d.data();
        const createdAt = rawData.createdAt || rawData.created_at || rawData.updatedAt || nowIso;
        exams.push({ ...rawData, id: d.id, type: 'exam', createdAt });
      });

      hydrateExamsIntoMemory(exams, now);
      writePersistentCache(`${IDB_PREFIX}all`, exams);
      return exams;
    } catch (error) {
      console.error('Error fetching exams:', error);
      return [];
    }
  });
};

export const getExamsByTag = async (tagOrId, forceRefresh = false) => {
  if (!tagOrId || tagOrId === 'all') {
    return await getAllExams(forceRefresh);
  }
  const cacheKey =
    typeof tagOrId === 'string'
      ? normalizeText(tagOrId)
      : normalizeText(tagOrId.id || tagOrId.tagKey || tagOrId.name);

  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.byTag[cacheKey] &&
    isCacheFresh(cache.byTagAt[cacheKey], ttl)
  ) {
    return cache.byTag[cacheKey];
  }

  try {
    const allExams = await getAllExams(forceRefresh);
    const matched = allExams.filter((exam) => itemMatchesDynamicTag(exam, tagOrId));

    cache.byTag[cacheKey] = matched;
    cache.byTagAt[cacheKey] = Date.now();
    return matched;
  } catch (error) {
    console.error(`Error fetching exams for tag ${cacheKey}:`, error);
    return [];
  }
};

export const getExamById = async (id, forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.byId[id] &&
    isCacheFresh(cache.byIdAt[id], ttl)
  ) {
    recordCacheHit(COLLECTION_NAME, 1, 'doc:ram');
    return cache.byId[id];
  }

  const idbKey = `${IDB_PREFIX}id:${id}`;
  return dedupeInFlight(`${idbKey}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (cache.byId[id] && isCacheFresh(cache.byIdAt[id], ttl)) {
        recordCacheHit(COLLECTION_NAME, 1, 'doc:ram');
        return cache.byId[id];
      }
      const persistedItem = await readPersistentCache(idbKey, CONTENT_CACHE_TTL_MS);
      if (persistedItem?.data) {
        cache.byId[id] = persistedItem.data;
        cache.byIdAt[id] = persistedItem.cachedAt;
        recordCacheHit(COLLECTION_NAME, 1, 'doc:idb');
        return persistedItem.data;
      }
      const persistedAll = await readPersistentCache(`${IDB_PREFIX}all`, CONTENT_CACHE_TTL_MS);
      if (persistedAll && Array.isArray(persistedAll.data)) {
        hydrateExamsIntoMemory(persistedAll.data, persistedAll.cachedAt);
        if (cache.byId[id]) {
          recordCacheHit(COLLECTION_NAME, 1, 'doc:idb');
          return cache.byId[id];
        }
      }
    }

    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = { ...docSnap.data(), id: docSnap.id, type: 'exam' };
        cache.byId[id] = data;
        cache.byIdAt[id] = Date.now();
        writePersistentCache(idbKey, data);
        return data;
      }
      return null;
    } catch (error) {
      console.error('Error getting exam:', error);
      return null;
    }
  });
};

export const saveExamSet = async (data, { overwrite = false } = {}) => {
  try {
    if (!data.id) throw new Error("Exam data must have an 'id' field.");
    const docRef = doc(db, COLLECTION_NAME, data.id);
    const docSnap = await getDoc(docRef);
    const exists = docSnap.exists();
    if (exists && !overwrite) {
      return { success: false, message: 'ID already exists' };
    }
    const existing = exists ? docSnap.data() : null;
    const now = new Date().toISOString();
    const payload = {
      ...data,
      type: 'exam',
      createdAt:
        data.createdAt ||
        data.created_at ||
        existing?.createdAt ||
        existing?.created_at ||
        now,
      ...(exists ? { updatedAt: now } : {}),
    };
    await setDoc(docRef, payload);
    clearExamCache();
    refreshServerCatalogInBackground(COLLECTION_NAME);
    return {
      success: true,
      action: exists ? 'overwritten' : 'created',
      message: exists ? 'Overwritten successfully' : 'Saved successfully',
    };
  } catch (error) {
    console.error('Error saving exam:', error);
    throw error;
  }
};

export const updateExamSet = async (id, data) => {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    const payload = {
      ...data,
      id,
      type: 'exam',
      createdAt: data.createdAt || data.created_at || new Date().toISOString(),
    };
    await setDoc(docRef, payload);
    clearExamCache();
    refreshServerCatalogInBackground(COLLECTION_NAME);
    return { success: true, message: 'Updated successfully' };
  } catch (error) {
    console.error('Error updating exam:', error);
    throw error;
  }
};

export const deleteExamSet = async (id) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    clearExamCache();
    refreshServerCatalogInBackground(COLLECTION_NAME);
    return true;
  } catch (error) {
    console.error('Error deleting exam:', error);
    throw error;
  }
};
