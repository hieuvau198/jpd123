// src/firebase/flashcardService.js
import { db } from '@/shared/services/firebase-config';
import {
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  getDoc,
  query,
  where,
  limit,
  startAfter
} from 'firebase/firestore';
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
import { attachVocabSummary } from '@/shared/utils/vocabSummaryUtils';
import { recordCacheHit } from '@/shared/services/telemetryTracker';

const COLLECTION_NAME = 'flashcards';
const IDB_PREFIX = 'col:flashcards:';

// --- IN-MEMORY CACHE ---
// This stores fetched data temporarily while the app is open
const cache = {
  all: null,
  allAt: 0,
  byTag: {},
  byTagAt: {},
  byTagPaginated: {},
  byTagPaginatedAt: {},
  byId: {},
  byIdAt: {},
};

// Helper function to clear cache when data is modified (saved/deleted)
export const clearFlashcardCache = () => {
  cache.all = null;
  cache.allAt = 0;
  cache.byTag = {};
  cache.byTagAt = {};
  cache.byTagPaginated = {};
  cache.byTagPaginatedAt = {};
  cache.byId = {};
  cache.byIdAt = {};
  return Promise.all([
    clearPersistentCacheByPrefix(IDB_PREFIX),
    clearCatalogCache(COLLECTION_NAME),
  ]);
};

registerCacheClearer(clearFlashcardCache, { scope: 'content', key: COLLECTION_NAME });

export const getFlashcardCatalog = async (forceRefresh = false) => {
  if (forceRefresh) {
    await clearFlashcardCache();
  }
  return getCatalog(COLLECTION_NAME, {
    fallbackFetch: (force) => getAllFlashcards(force),
    forceRefresh,
  });
};

const hydrateFlashcardsIntoMemory = (flashcards, cachedAt) => {
  cache.all = flashcards;
  cache.allAt = cachedAt;
  flashcards.forEach((data) => {
    if (data?.id) {
      cache.byId[data.id] = data;
      cache.byIdAt[data.id] = cachedAt;
    }
  });
};

/**
 * Resolves a tag ID or tag object into accepted tag values (without hardcoded JSON files).
 */
export const resolveWordTagValues = (tagOrId) => {
  if (!tagOrId) return [];
  if (typeof tagOrId === 'string') {
    const trimmed = tagOrId.trim();
    return trimmed ? [trimmed] : [];
  }
  const values = [tagOrId.id, tagOrId.tagKey, tagOrId.name].filter(
    (v) => typeof v === 'string' && v.trim() !== ''
  );
  return Array.from(new Set(values));
};

const getCanonicalTagKey = (tagOrId) => {
  if (!tagOrId) return '';
  if (typeof tagOrId === 'string') return tagOrId.trim().toLowerCase();
  return String(tagOrId.id || tagOrId.tagKey || tagOrId.name || '').trim().toLowerCase();
};

const buildTagWhereConstraint = (tagValues) => {
  if (tagValues.length === 1) {
    return where('tags', 'array-contains', tagValues[0]);
  }
  return where('tags', 'array-contains-any', tagValues.slice(0, 30));
};

export const getAllFlashcards = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && cache.all && isCacheFresh(cache.allAt, ttl)) {
    recordCacheHit(COLLECTION_NAME, Math.max(1, cache.all.length), 'col:ram');
    return cache.all; // Return cached data if still fresh
  }

  return dedupeInFlight(`${IDB_PREFIX}all:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (cache.all && isCacheFresh(cache.allAt, ttl)) {
        recordCacheHit(COLLECTION_NAME, Math.max(1, cache.all.length), 'col:ram');
        return cache.all;
      }
      const persisted = await readPersistentCache(`${IDB_PREFIX}all`, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        hydrateFlashcardsIntoMemory(persisted.data, persisted.cachedAt);
        recordCacheHit(COLLECTION_NAME, Math.max(1, persisted.data.length), 'col:idb');
        return persisted.data;
      }
    }

    try {
      const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
      const now = Date.now();
      const flashcards = [];
      querySnapshot.forEach((d) => {
        const data = { type: 'flashcard', ...d.data(), id: d.id };
        flashcards.push(data);
      });

      hydrateFlashcardsIntoMemory(flashcards, now);
      writePersistentCache(`${IDB_PREFIX}all`, flashcards);
      return flashcards;
    } catch (error) {
      console.error("Error fetching flashcards:", error);
      return [];
    }
  });
};

export const getFlashcardsByTag = async (tag, forceRefresh = false) => {
  if (!tag || tag === 'all') {
    return await getAllFlashcards(forceRefresh);
  }

  const cacheKey = getCanonicalTagKey(tag);
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.byTag[cacheKey] &&
    isCacheFresh(cache.byTagAt[cacheKey], ttl)
  ) {
    return cache.byTag[cacheKey];
  }

  try {
    const allFlashcards = await getAllFlashcards(forceRefresh);
    const matched = allFlashcards.filter((item) => itemMatchesDynamicTag(item, tag));
    cache.byTag[cacheKey] = matched;
    cache.byTagAt[cacheKey] = Date.now();
    return matched;
  } catch (error) {
    console.error(`Error fetching flashcards for tag ${cacheKey}:`, error);
    return [];
  }
};

/**
 * Fetches the initial batch (default max 10) of flashcards for a tag,
 * matching any value configured in tags.json, with in-memory caching.
 */
export const getFlashcardsByTagPaginated = async (tag, initialLimit = 10, forceRefresh = false) => {
  const tagValues = resolveWordTagValues(tag);
  if (tagValues.length === 0) return { items: [], hasMore: false };

  const cacheKey = getCanonicalTagKey(tag);
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.byTagPaginated[cacheKey] &&
    isCacheFresh(cache.byTagPaginatedAt[cacheKey], ttl)
  ) {
    const cached = cache.byTagPaginated[cacheKey];
    return { items: cached.items, hasMore: cached.hasMore };
  }

  try {
    // Peek 1 extra document to know accurately whether more data exists without an extra query
    const q = query(
      collection(db, COLLECTION_NAME),
      buildTagWhereConstraint(tagValues),
      limit(initialLimit + 1)
    );
    const querySnapshot = await getDocs(q);
    const now = Date.now();
    const docs = querySnapshot.docs;

    const hasMore = docs.length > initialLimit;
    const visibleDocs = hasMore ? docs.slice(0, initialLimit) : docs;
    const bufferedDoc = hasMore ? docs[initialLimit] : null;
    const lastDoc = docs.length > 0 ? docs[docs.length - 1] : null;

    const items = visibleDocs.map((d) => {
      const data = { type: 'flashcard', ...d.data(), id: d.id };
      cache.byId[d.id] = data;
      cache.byIdAt[d.id] = now;
      return data;
    });

    if (bufferedDoc) {
      const bufferedData = { type: 'flashcard', ...bufferedDoc.data(), id: bufferedDoc.id };
      cache.byId[bufferedDoc.id] = bufferedData;
      cache.byIdAt[bufferedDoc.id] = now;
    }

    cache.byTagPaginated[cacheKey] = {
      items,
      lastDoc,
      bufferedDoc,
      hasMore
    };
    cache.byTagPaginatedAt[cacheKey] = now;

    return { items, hasMore };
  } catch (error) {
    console.error(`Error fetching paginated flashcards for tag ${tag}:`, error);
    return { items: [], hasMore: false };
  }
};

/**
 * Loads the next batch (default max 20) of flashcards for a tag and appends to cache.
 */
export const loadMoreFlashcardsByTag = async (tag, batchSize = 20) => {
  const tagValues = resolveWordTagValues(tag);
  if (tagValues.length === 0) return { items: [], hasMore: false, newlyLoadedCount: 0 };

  const cacheKey = getCanonicalTagKey(tag);
  const entry = cache.byTagPaginated[cacheKey];

  if (!entry) {
    const initial = await getFlashcardsByTagPaginated(tag, batchSize);
    return { ...initial, newlyLoadedCount: initial.items.length };
  }

  if (!entry.hasMore) {
    return { items: entry.items, hasMore: false, newlyLoadedCount: 0 };
  }

  try {
    // If we already have 1 peeked document buffered, fetch batchSize docs so combined max is batchSize + 1 (1 extra peek)
    const queryLimit = entry.bufferedDoc ? batchSize : batchSize + 1;
    const constraints = [buildTagWhereConstraint(tagValues)];
    if (entry.lastDoc) {
      constraints.push(startAfter(entry.lastDoc));
    }
    constraints.push(limit(queryLimit));

    const q = query(collection(db, COLLECTION_NAME), ...constraints);
    const querySnapshot = await getDocs(q);
    const fetchedDocs = querySnapshot.docs;

    const combinedDocs = entry.bufferedDoc ? [entry.bufferedDoc, ...fetchedDocs] : fetchedDocs;
    const hasMore = combinedDocs.length > batchSize;
    const visibleNewDocs = hasMore ? combinedDocs.slice(0, batchSize) : combinedDocs;
    const nextBufferedDoc = hasMore ? combinedDocs[batchSize] : null;
    const nextLastDoc = fetchedDocs.length > 0 ? fetchedDocs[fetchedDocs.length - 1] : entry.lastDoc;

    const existingIds = new Set(entry.items.map((item) => item.id));
    const newItems = [];

    visibleNewDocs.forEach((d) => {
      const data = { type: 'flashcard', ...d.data(), id: d.id };
      cache.byId[d.id] = data;
      if (!existingIds.has(d.id)) {
        existingIds.add(d.id);
        newItems.push(data);
      }
    });

    if (nextBufferedDoc) {
      const bufferedData = { type: 'flashcard', ...nextBufferedDoc.data(), id: nextBufferedDoc.id };
      cache.byId[nextBufferedDoc.id] = bufferedData;
    }

    const updatedItems = [...entry.items, ...newItems];
    cache.byTagPaginated[cacheKey] = {
      items: updatedItems,
      lastDoc: nextLastDoc,
      bufferedDoc: nextBufferedDoc,
      hasMore
    };
    cache.byTagPaginatedAt[cacheKey] = Date.now();

    return { items: updatedItems, hasMore, newlyLoadedCount: newItems.length };
  } catch (error) {
    console.error(`Error loading more flashcards for tag ${tag}:`, error);
    return { items: entry.items, hasMore: entry.hasMore, newlyLoadedCount: 0 };
  }
};

export const getFlashcardById = async (id, forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.byId[id] &&
    isCacheFresh(cache.byIdAt[id], ttl)
  ) {
    recordCacheHit(COLLECTION_NAME, 1, 'doc:ram');
    return cache.byId[id]; // Instant load if we fetched this from the list view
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
        hydrateFlashcardsIntoMemory(persistedAll.data, persistedAll.cachedAt);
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
        const data = { type: 'flashcard', ...docSnap.data(), id: docSnap.id };
        cache.byId[id] = data; // Save to cache
        cache.byIdAt[id] = Date.now();
        writePersistentCache(idbKey, data);
        return data;
      }
      return null;
    } catch (error) {
      console.error("Error getting flashcard:", error);
      return null;
    }
  });
};

export const saveFlashcardSet = async (data, { overwrite = false } = {}) => {
  try {
    if (!data.id) throw new Error("Flashcard data must have an 'id' field.");
    const docRef = doc(db, COLLECTION_NAME, data.id);
    const docSnap = await getDoc(docRef);
    const exists = docSnap.exists();
    if (exists && !overwrite) {
      return { success: false, message: 'ID already exists' };
    }
    const existing = exists ? docSnap.data() : null;
    const now = new Date().toISOString();
    const payload = attachVocabSummary({
      ...data,
      type: data.type || 'flashcard',
      ...(existing?.createdAt && !data.createdAt ? { createdAt: existing.createdAt } : {}),
      ...(exists ? { updatedAt: now } : {}),
    });
    await setDoc(docRef, payload);
    
    // Data changed, invalidate the cache so fresh data is fetched next time
    clearFlashcardCache();
    refreshServerCatalogInBackground(COLLECTION_NAME);
    
    return {
      success: true,
      action: exists ? 'overwritten' : 'created',
      message: exists ? 'Overwritten successfully' : 'Saved successfully',
    };
  } catch (error) {
    console.error("Error saving flashcard:", error);
    throw error;
  }
};

export const updateFlashcardSet = async (id, data) => {
  try {
    const targetId = id || data?.id;
    if (!targetId) throw new Error("Flashcard data must have an 'id' field.");
    const docRef = doc(db, COLLECTION_NAME, targetId);
    const payload = attachVocabSummary({
      ...data,
      id: targetId,
      type: data.type || 'flashcard',
      updatedAt: new Date().toISOString(),
    });
    await setDoc(docRef, payload);
    clearFlashcardCache();
    refreshServerCatalogInBackground(COLLECTION_NAME);
    return { success: true, message: 'Updated successfully' };
  } catch (error) {
    console.error("Error updating flashcard:", error);
    throw error;
  }
};

export const deleteFlashcardSet = async (id) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    
    // Data changed, invalidate the cache
    clearFlashcardCache();
    refreshServerCatalogInBackground(COLLECTION_NAME);
    
    return true;
  } catch (error) {
    console.error("Error deleting flashcard:", error);
    throw error;
  }
};