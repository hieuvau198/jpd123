import { db } from './firebase-config';
import {
  collection,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';

import {
  CONTENT_CACHE_TTL_MS,
  dedupeInFlight,
  getEffectiveContentTtl,
  isAdminRoute,
  isCacheFresh,
  readPersistentCache,
  registerCacheClearer,
  removePersistentCache,
  writePersistentCache,
} from '@/shared/utils/cacheManager';
import {
  clearCatalogCache,
  getCatalog,
  refreshServerCatalogInBackground,
} from '@/shared/services/catalogService';

const COURSES_COLLECTION = 'courses';
const IDB_KEY = 'col:courses:all';

let coursesCache = null;
let coursesCacheAt = 0;

export const clearCourseCache = () => {
  coursesCache = null;
  coursesCacheAt = 0;
  removePersistentCache(IDB_KEY);
  clearCatalogCache(COURSES_COLLECTION);
};

registerCacheClearer(clearCourseCache, { scope: 'content', key: COURSES_COLLECTION });

const sortCoursesByName = (list = []) =>
  [...list].sort((a, b) =>
    (a?.name || '').localeCompare(b?.name || '', 'vi', { numeric: true, sensitivity: 'base' })
  );

const fetchAllCoursesFromFirestore = async () => {
  const snapshot = await getDocs(collection(db, COURSES_COLLECTION));
  return sortCoursesByName(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
};

export const getAllCourses = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && coursesCache && isCacheFresh(coursesCacheAt, ttl)) {
    return coursesCache;
  }

  // On student pages, fetch courses via CDN-cached /api/catalog (0 Firestore reads on client!)
  if (!forceRefresh && !isAdminRoute()) {
    const items = await getCatalog(COURSES_COLLECTION, {
      fallbackFetch: fetchAllCoursesFromFirestore,
    });
    const sorted = sortCoursesByName(items || []);
    coursesCache = sorted;
    coursesCacheAt = Date.now();
    return sorted;
  }

  return dedupeInFlight(`${IDB_KEY}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (coursesCache && isCacheFresh(coursesCacheAt, ttl)) {
        return coursesCache;
      }
      const persisted = await readPersistentCache(IDB_KEY, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        const sortedPersisted = sortCoursesByName(persisted.data);
        coursesCache = sortedPersisted;
        coursesCacheAt = persisted.cachedAt;
        return sortedPersisted;
      }
    }

    try {
      const items = await fetchAllCoursesFromFirestore();
      coursesCache = items;
      coursesCacheAt = Date.now();
      writePersistentCache(IDB_KEY, items);
      return items;
    } catch (error) {
      console.error('Lỗi khi lấy danh sách khóa học:', error);
      return [];
    }
  });
};

export const saveCourse = async (data) => {
  try {
    const payload = {
      name: (data.name || '').trim(),
      description: (data.description || '').trim(),
      grade: data.grade || 'Tự do',
      status: data.status || 'teaching',
      defaultTuition: Number(data.defaultTuition) || 0,
      subjectId: data.subjectId || '',
      teacherId: data.teacherId || '',
      startDate: data.startDate || '',
      endDate: data.endDate || '',
      isPublicSchedule: data.isPublicSchedule !== false,
      updatedAt: serverTimestamp(),
    };

    if (data.roadmapIds !== undefined) {
      payload.roadmapIds = Array.isArray(data.roadmapIds)
        ? [...new Set(data.roadmapIds.filter(Boolean))]
        : [];
    }

    if (data.id) {
      await updateDoc(doc(db, COURSES_COLLECTION, data.id), payload);
      clearCourseCache();
      refreshServerCatalogInBackground(COURSES_COLLECTION);
      return { success: true, id: data.id };
    }

    if (payload.roadmapIds === undefined) {
      payload.roadmapIds = [];
    }
    payload.createdAt = serverTimestamp();
    const docRef = await addDoc(collection(db, COURSES_COLLECTION), payload);
    clearCourseCache();
    refreshServerCatalogInBackground(COURSES_COLLECTION);
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Lỗi khi lưu khóa học:', error);
    throw error;
  }
};

export const updateCourseRoadmaps = async (courseId, roadmapIds = []) => {
  if (!courseId) return { success: false };
  try {
    const uniqueIds = [...new Set((roadmapIds || []).filter(Boolean))];
    await updateDoc(doc(db, COURSES_COLLECTION, courseId), {
      roadmapIds: uniqueIds,
      updatedAt: serverTimestamp(),
    });
    clearCourseCache();
    refreshServerCatalogInBackground(COURSES_COLLECTION);
    return { success: true, id: courseId, roadmapIds: uniqueIds };
  } catch (error) {
    console.error('Lỗi khi cập nhật lộ trình cho khóa học:', error);
    throw error;
  }
};

export const deleteCourse = async (id) => {
  try {
    await deleteDoc(doc(db, COURSES_COLLECTION, id));
    clearCourseCache();
    refreshServerCatalogInBackground(COURSES_COLLECTION);
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa khóa học:', error);
    throw error;
  }
};
