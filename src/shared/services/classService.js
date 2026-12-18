// src/firebase/classService.js
import { db } from './firebase-config';
import {
  collection,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';

import {
  CONTENT_CACHE_TTL_MS,
  dedupeInFlight,
  getEffectiveContentTtl,
  isCacheFresh,
  readPersistentCache,
  registerCacheClearer,
  removePersistentCache,
  writePersistentCache,
} from '@/shared/utils/cacheManager';

const CLASSES_COLLECTION = 'classes';
const IDB_KEY = 'col:classes:all';

let classesCache = null;
let classesCacheAt = 0;

export const clearClassCache = () => {
  classesCache = null;
  classesCacheAt = 0;
  removePersistentCache(IDB_KEY);
};

registerCacheClearer(clearClassCache, { scope: 'content' });

const sortClassesByName = (list = []) =>
  [...list].sort((a, b) =>
    (a?.name || '').localeCompare(b?.name || '', 'vi', { numeric: true, sensitivity: 'base' })
  );

export const getAllClasses = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && classesCache && isCacheFresh(classesCacheAt, ttl)) {
    return classesCache;
  }

  return dedupeInFlight(`${IDB_KEY}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (classesCache && isCacheFresh(classesCacheAt, ttl)) {
        return classesCache;
      }
      const persisted = await readPersistentCache(IDB_KEY, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        const sortedPersisted = sortClassesByName(persisted.data);
        classesCache = sortedPersisted;
        classesCacheAt = persisted.cachedAt;
        return sortedPersisted;
      }
    }

    try {
      const snapshot = await getDocs(collection(db, CLASSES_COLLECTION));
      const items = sortClassesByName(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      classesCache = items;
      classesCacheAt = Date.now();
      writePersistentCache(IDB_KEY, items);
      return items;
    } catch (error) {
      console.error('Lỗi khi lấy danh sách lớp học:', error);
      return [];
    }
  });
};

export const saveClass = async (data) => {
  try {
    const payload = {
      name: (data.name || '').trim(),
      grade: data.grade || 'Tự do',
      status: data.status || 'upcoming',
      defaultTuition: Number(data.defaultTuition) || 0,
      subjectId: data.subjectId || '',
      teacherId: data.teacherId || '',
      studentIds: Array.isArray(data.studentIds) ? data.studentIds : [],
      startDate: data.startDate || '',
      endDate: data.endDate || '',
      fixedSchedules: Array.isArray(data.fixedSchedules) ? data.fixedSchedules : [],
      isPublicSchedule: data.isPublicSchedule !== false,
      updatedAt: serverTimestamp(),
    };

    if (data.courseId !== undefined) {
      payload.courseId = data.courseId || '';
    }

    if (data.tuitionRecords !== undefined) {
      payload.tuitionRecords = data.tuitionRecords;
    }

    if (data.id) {
      await updateDoc(doc(db, CLASSES_COLLECTION, data.id), payload);
      clearClassCache();
      return { success: true, id: data.id };
    } else {
      payload.courseId = data.courseId || '';
      payload.tuitionRecords = data.tuitionRecords || {};
      payload.createdAt = serverTimestamp();
      const docRef = await addDoc(collection(db, CLASSES_COLLECTION), payload);
      clearClassCache();
      return { success: true, id: docRef.id };
    }
  } catch (error) {
    console.error('Lỗi khi lưu lớp học:', error);
    throw error;
  }
};

export const assignClassesToCourse = async (classIds = [], courseId = '') => {
  const uniqueIds = [...new Set((classIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return { success: true, updatedCount: 0 };

  try {
    const chunkSize = 400;
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      uniqueIds.slice(i, i + chunkSize).forEach((classId) => {
        batch.update(doc(db, CLASSES_COLLECTION, classId), {
          courseId: courseId || '',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    clearClassCache();
    return { success: true, updatedCount: uniqueIds.length };
  } catch (error) {
    console.error('Lỗi khi gán lớp học vào khóa học:', error);
    throw error;
  }
};

export const saveClassTuition = async (classId, tuitionRecords) => {
  try {
    const nowIso = new Date().toISOString();
    const normalizedRecords = {};
    Object.entries(tuitionRecords || {}).forEach(([studentId, rec]) => {
      if (!rec) return;
      const isPaidStatus = rec.status === 'paid' || rec.status === 'discounted';
      normalizedRecords[studentId] = {
        ...rec,
        paidAt: isPaidStatus ? rec.paidAt || nowIso : null,
        receiverId: isPaidStatus ? rec.receiverId || '' : '',
        receiverName: isPaidStatus ? rec.receiverName || '' : '',
        paymentMethodId: isPaidStatus ? rec.paymentMethodId || '' : '',
        paymentMethodName: isPaidStatus ? rec.paymentMethodName || '' : '',
      };
    });

    await updateDoc(doc(db, CLASSES_COLLECTION, classId), {
      tuitionRecords: normalizedRecords,
      updatedAt: serverTimestamp(),
    });
    clearClassCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi lưu học phí lớp học:', error);
    throw error;
  }
};

export const deleteClass = async (id) => {
  try {
    await deleteDoc(doc(db, CLASSES_COLLECTION, id));
    clearClassCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa lớp học:', error);
    throw error;
  }
};

export const batchUpdateClasses = async (classIds = [], patch = {}) => {
  const uniqueIds = [...new Set((classIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return { success: true, updatedCount: 0 };

  try {
    const chunkSize = 400;
    for (let i = 0; i < uniqueIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      uniqueIds.slice(i, i + chunkSize).forEach((classId) => {
        batch.update(doc(db, CLASSES_COLLECTION, classId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    clearClassCache();
    return { success: true, updatedCount: uniqueIds.length };
  } catch (error) {
    console.error('Lỗi khi cập nhật hàng loạt lớp học:', error);
    throw error;
  }
};

export const batchCreateClasses = async (classPayloads = []) => {
  const validPayloads = (classPayloads || []).filter((p) => p && (p.name || '').trim());
  if (validPayloads.length === 0) return { success: true, createdCount: 0 };

  try {
    const chunkSize = 400;
    for (let i = 0; i < validPayloads.length; i += chunkSize) {
      const batch = writeBatch(db);
      validPayloads.slice(i, i + chunkSize).forEach((data) => {
        const docRef = doc(collection(db, CLASSES_COLLECTION));
        batch.set(docRef, {
          name: (data.name || '').trim(),
          courseId: data.courseId || '',
          grade: data.grade || 'Tự do',
          status: data.status || 'upcoming',
          defaultTuition: Number(data.defaultTuition) || 0,
          subjectId: data.subjectId || '',
          teacherId: data.teacherId || '',
          studentIds: Array.isArray(data.studentIds) ? data.studentIds : [],
          startDate: data.startDate || '',
          endDate: data.endDate || '',
          fixedSchedules: Array.isArray(data.fixedSchedules) ? data.fixedSchedules : [],
          isPublicSchedule: data.isPublicSchedule !== false,
          tuitionRecords: {},
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    clearClassCache();
    return { success: true, createdCount: validPayloads.length };
  } catch (error) {
    console.error('Lỗi khi tạo hàng loạt lớp học:', error);
    throw error;
  }
};

