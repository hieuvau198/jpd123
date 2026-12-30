import {
  collection,
  getDocs,
  doc,
  setDoc,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import { db } from './firebase-config';
import {
  CONTENT_CACHE_TTL_MS,
  clearPersistentCacheByPrefix,
  dedupeInFlight,
  getEffectiveContentTtl,
  isAdminRoute,
  isCacheFresh,
  readPersistentCache,
  registerCacheClearer,
  writePersistentCache,
} from '@/shared/utils/cacheManager';
import {
  clearCatalogCache,
  getCatalog,
  refreshServerCatalogInBackground,
} from '@/shared/services/catalogService';
import { normalizeText } from '@/shared/utils/textUtils';

const COLLECTION_NAME = 'content_tags';
const IDB_PREFIX = 'col:content_tags:';

export const TAG_DATA_TYPES = [
  { value: 'flashcard', label: 'Từ vựng' },
  { value: 'quiz', label: 'Bài Học' },
  { value: 'exam', label: 'Đề thi' },
];

const cache = {
  all: null,
  allAt: 0,
  byType: {},
  byTypeAt: {},
};

export const clearTagCache = () => {
  cache.all = null;
  cache.allAt = 0;
  cache.byType = {};
  cache.byTypeAt = {};
  clearPersistentCacheByPrefix(IDB_PREFIX);
  clearCatalogCache(COLLECTION_NAME);
};

registerCacheClearer(clearTagCache, { scope: 'content' });

export const slugifyTagId = (name = '') =>
  String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const sortTags = (list) =>
  [...(list || [])].sort((a, b) => {
    const orderDiff = (Number(a?.order) || 0) - (Number(b?.order) || 0);
    if (orderDiff !== 0) return orderDiff;
    return String(a?.name || a?.id || '').localeCompare(
      String(b?.name || b?.id || ''),
      'vi',
      { numeric: true, sensitivity: 'base' }
    );
  });

const fetchAllTagsFromFirestore = async () => {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  const items = [];
  snapshot.forEach((d) => {
    items.push({ id: d.id, ...d.data() });
  });
  return sortTags(items);
};

export const getAllTags = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && cache.all && isCacheFresh(cache.allAt, ttl)) {
    return cache.all;
  }

  // On student pages, fetch lightweight tags from CDN catalog (0 Firestore reads)
  if (!forceRefresh && !isAdminRoute()) {
    const catalogTags = await getCatalog(COLLECTION_NAME, {
      fallbackFetch: fetchAllTagsFromFirestore,
    });
    const sorted = sortTags(catalogTags);
    cache.all = sorted;
    cache.allAt = Date.now();
    return sorted;
  }

  return dedupeInFlight(`${IDB_PREFIX}all:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (cache.all && isCacheFresh(cache.allAt, ttl)) {
        return cache.all;
      }
      const persisted = await readPersistentCache(`${IDB_PREFIX}all`, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        cache.all = persisted.data;
        cache.allAt = persisted.cachedAt;
        return persisted.data;
      }
    }

    try {
      const sorted = await fetchAllTagsFromFirestore();
      cache.all = sorted;
      cache.allAt = Date.now();
      writePersistentCache(`${IDB_PREFIX}all`, sorted);
      return sorted;
    } catch (error) {
      console.error('Error fetching content tags:', error);
      return [];
    }
  });
};

export const getTagsByType = async (dataType, forceRefresh = false) => {
  if (!dataType) return [];
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.byType[dataType] &&
    isCacheFresh(cache.byTypeAt[dataType], ttl)
  ) {
    return cache.byType[dataType];
  }

  // On student pages, derive from CDN-cached content_tags catalog (0 Firestore reads)
  if (!forceRefresh && !isAdminRoute()) {
    const allTags = await getAllTags(false);
    const filtered = sortTags(allTags.filter((t) => t.dataType === dataType));
    cache.byType[dataType] = filtered;
    cache.byTypeAt[dataType] = Date.now();
    return filtered;
  }

  const idbKey = `${IDB_PREFIX}type:${dataType}`;
  return dedupeInFlight(`${idbKey}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (cache.byType[dataType] && isCacheFresh(cache.byTypeAt[dataType], ttl)) {
        return cache.byType[dataType];
      }
      if (cache.all && isCacheFresh(cache.allAt, ttl)) {
        const filtered = sortTags(cache.all.filter((t) => t.dataType === dataType));
        cache.byType[dataType] = filtered;
        cache.byTypeAt[dataType] = cache.allAt;
        return filtered;
      }
      const persisted = await readPersistentCache(idbKey, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        cache.byType[dataType] = persisted.data;
        cache.byTypeAt[dataType] = persisted.cachedAt;
        return persisted.data;
      }
    }

    try {
      const q = query(collection(db, COLLECTION_NAME), where('dataType', '==', dataType));
      const snapshot = await getDocs(q);
      const items = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() });
      });
      const sorted = sortTags(items);
      cache.byType[dataType] = sorted;
      cache.byTypeAt[dataType] = Date.now();
      writePersistentCache(idbKey, sorted);
      return sorted;
    } catch (error) {
      console.error(`Error fetching tags for ${dataType}:`, error);
      return [];
    }
  });
};

export const saveTag = async ({ id, name, dataType, grade = '', order = 0 }) => {
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return { success: false, message: 'Tên tag không được để trống.' };
  }
  if (!dataType) {
    return { success: false, message: 'Thiếu loại dữ liệu cho tag.' };
  }

  const slug = slugifyTagId(id || cleanName);
  if (!slug) {
    return { success: false, message: 'Mã tag không hợp lệ.' };
  }

  // Namespace document ID by dataType so the same tag name can exist independently
  // in Từ vựng, Ngữ pháp, and Đề thi without colliding.
  const docId = slug.startsWith(`${dataType}__`) ? slug : `${dataType}__${slug}`;
  const tagKey = slug.startsWith(`${dataType}__`) ? slug.slice(`${dataType}__`.length) : slug;
  const now = new Date().toISOString();

  const existing = await getTagsByType(dataType, true);
  const duplicate = existing.find(
    (t) => t.id === docId || normalizeText(t.tagKey || t.id) === normalizeText(tagKey)
  );
  if (duplicate) {
    return { success: false, message: `Tag "${cleanName}" (${tagKey}) đã tồn tại trong mục này.` };
  }

  const payload = {
    id: docId,
    tagKey,
    name: cleanName,
    dataType,
    grade: grade ? String(grade).trim() : '',
    order: Number(order) || 0,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(doc(db, COLLECTION_NAME, docId), payload);
  clearTagCache();
  refreshServerCatalogInBackground(COLLECTION_NAME);
  return { success: true, data: payload, message: 'Đã tạo tag mới.' };
};

export const updateTag = async (docId, { name, grade = '', order = 0 }) => {
  if (!docId) {
    return { success: false, message: 'Thiếu mã tag cần cập nhật.' };
  }
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return { success: false, message: 'Tên tag không được để trống.' };
  }

  const now = new Date().toISOString();
  await setDoc(
    doc(db, COLLECTION_NAME, docId),
    {
      name: cleanName,
      grade: grade ? String(grade).trim() : '',
      order: Number(order) || 0,
      updatedAt: now,
    },
    { merge: true }
  );
  clearTagCache();
  refreshServerCatalogInBackground(COLLECTION_NAME);
  return { success: true, message: 'Đã cập nhật tag.' };
};

export const deleteTag = async (docId) => {
  if (!docId) return false;
  await deleteDoc(doc(db, COLLECTION_NAME, docId));
  clearTagCache();
  refreshServerCatalogInBackground(COLLECTION_NAME);
  return true;
};

/**
 * Check whether an item matches a dynamic tag object or raw tag string.
 */
export const itemMatchesDynamicTag = (item, tagOrId) => {
  if (!Array.isArray(item?.tags) || item.tags.length === 0) return false;
  if (!tagOrId) return false;

  const candidates = new Set();
  if (typeof tagOrId === 'string') {
    candidates.add(normalizeText(tagOrId));
  } else {
    if (tagOrId.id) candidates.add(normalizeText(tagOrId.id));
    if (tagOrId.tagKey) candidates.add(normalizeText(tagOrId.tagKey));
    if (tagOrId.name) candidates.add(normalizeText(tagOrId.name));
  }

  return item.tags.some((t) => candidates.has(normalizeText(t)));
};

/**
 * Check whether an item belongs to a grade (e.g. "Lớp 10").
 */
export const itemMatchesGrade = (item, grade) => {
  if (!grade || grade === 'all') return true;
  if (grade === '__unassigned__') {
    return !String(item?.grade || '').trim();
  }
  return normalizeText(item?.grade) === normalizeText(grade);
};
