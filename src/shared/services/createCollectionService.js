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
  DEFAULT_CACHE_TTL_MS,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';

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
  };

  registerCacheClearer(clearCache);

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

  const getAll = async (forceRefresh = false) => {
    if (!forceRefresh && cache.all && isCacheFresh(cache.allAt, DEFAULT_CACHE_TTL_MS)) {
      return cache.all;
    }
    try {
      const querySnapshot = await getDocs(collection(db, collectionName));
      const now = Date.now();
      const items = [];
      querySnapshot.forEach((d) => {
        const data = mapDoc(d);
        items.push(data);
        cache.byId[d.id] = data;
        cache.byIdAt[d.id] = now;
      });
      cache.all = items;
      cache.allAt = now;
      return items;
    } catch (error) {
      console.error(`Error fetching ${label}:`, error);
      return [];
    }
  };

  const getByTag = async (tag, forceRefresh = false) => {
    if (allowAllTag && (!tag || tag === 'all')) {
      return await getAll(forceRefresh);
    }
    if (!tag) return [];
    if (
      !forceRefresh &&
      cache.byTag[tag] &&
      isCacheFresh(cache.byTagAt[tag], DEFAULT_CACHE_TTL_MS)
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
      return items;
    } catch (error) {
      console.error(`Error fetching ${label} for tag ${tag}:`, error);
      return [];
    }
  };

  const getById = async (id, forceRefresh = false) => {
    if (
      !forceRefresh &&
      cache.byId[id] &&
      isCacheFresh(cache.byIdAt[id], DEFAULT_CACHE_TTL_MS)
    ) {
      return cache.byId[id];
    }
    try {
      const docRef = doc(db, collectionName, id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = mapDoc(docSnap);
        cache.byId[id] = data;
        cache.byIdAt[id] = Date.now();
        return data;
      }
      return null;
    } catch (error) {
      console.error(`Error getting ${label}:`, error);
      return null;
    }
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
      return true;
    } catch (error) {
      console.error(`Error deleting ${label}:`, error);
      throw error;
    }
  };

  return {
    getAll,
    getByTag,
    getById,
    save,
    update,
    remove,
    clearCache,
  };
};
