// src/firebase/slotService.js
import { db } from './firebase-config';
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  query,
  where,
  addDoc,
  updateDoc,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore';

import {
  CONTENT_CACHE_TTL_MS,
  DYNAMIC_CACHE_TTL_MS,
  dedupeInFlight,
  getEffectiveContentTtl,
  isCacheFresh,
  readPersistentCache,
  registerCacheClearer,
  removePersistentCache,
  writePersistentCache,
} from '@/shared/utils/cacheManager';

const DEFAULT_SLOTS_COLLECTION = 'default_slots';
const DEFAULT_SLOTS_IDB_KEY = 'col:default_slots:all';
const SLOTS_COLLECTION = 'slots';
const FIRESTORE_BATCH_LIMIT = 450;
const FIRESTORE_IN_LIMIT = 30;

// In-memory cache with TTL
const cache = {
  defaultSlots: null,
  defaultSlotsAt: 0,
  slotsByStudent: {},
  slotsByStudentAt: {},
  allSlots: null,
  allSlotsAt: 0,
};

const clearVolatileSlotCache = () => {
  cache.slotsByStudent = {};
  cache.slotsByStudentAt = {};
  cache.allSlots = null;
  cache.allSlotsAt = 0;
};

export const clearSlotCache = () => {
  cache.defaultSlots = null;
  cache.defaultSlotsAt = 0;
  removePersistentCache(DEFAULT_SLOTS_IDB_KEY);
  clearVolatileSlotCache();
};

registerCacheClearer(clearVolatileSlotCache, { scope: 'volatile' });
registerCacheClearer(() => {
  cache.defaultSlots = null;
  cache.defaultSlotsAt = 0;
  removePersistentCache(DEFAULT_SLOTS_IDB_KEY);
}, { scope: 'content' });

/* =========================================================================
   1. DEFAULT SLOTS (Khung giờ mặc định: dayOfWeek, startTime, endTime)
   ========================================================================= */

export const getAllDefaultSlots = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (
    !forceRefresh &&
    cache.defaultSlots &&
    isCacheFresh(cache.defaultSlotsAt, ttl)
  ) {
    return cache.defaultSlots;
  }

  return dedupeInFlight(`${DEFAULT_SLOTS_IDB_KEY}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (cache.defaultSlots && isCacheFresh(cache.defaultSlotsAt, ttl)) {
        return cache.defaultSlots;
      }
      const persisted = await readPersistentCache(DEFAULT_SLOTS_IDB_KEY, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        cache.defaultSlots = persisted.data;
        cache.defaultSlotsAt = persisted.cachedAt;
        return persisted.data;
      }
    }

    try {
      const snapshot = await getDocs(collection(db, DEFAULT_SLOTS_COLLECTION));
      const items = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() });
      });
      // Sắp xếp theo giờ bắt đầu trong ngày
      items.sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
      cache.defaultSlots = items;
      cache.defaultSlotsAt = Date.now();
      writePersistentCache(DEFAULT_SLOTS_IDB_KEY, items);
      return items;
    } catch (error) {
      console.error('Lỗi khi lấy default_slots:', error);
      return [];
    }
  });
};

export const saveDefaultSlot = async (data) => {
  try {
    const payload = {
      startTime: data.startTime, // e.g. "17:30"
      endTime: data.endTime,     // e.g. "19:00"
      title: data.title?.trim() || `${data.startTime} - ${data.endTime}`,
      updatedAt: serverTimestamp(),
    };

    if (data.id) {
      await updateDoc(doc(db, DEFAULT_SLOTS_COLLECTION, data.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, DEFAULT_SLOTS_COLLECTION), payload);
    }
    clearSlotCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi lưu default_slot:', error);
    throw error;
  }
};

export const deleteDefaultSlots = async (ids) => {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return { success: true, deletedCount: 0 };

  try {
    const operations = [];

    // 1. Xóa các default_slots được chọn
    uniqueIds.forEach((id) => {
      operations.push((batch) => batch.delete(doc(db, DEFAULT_SLOTS_COLLECTION, id)));
    });

    // 2. Xóa toàn bộ dữ liệu slots của học sinh gắn với các defaultSlotId này
    for (let i = 0; i < uniqueIds.length; i += FIRESTORE_IN_LIMIT) {
      const idChunk = uniqueIds.slice(i, i + FIRESTORE_IN_LIMIT);
      const q = query(collection(db, SLOTS_COLLECTION), where('defaultSlotId', 'in', idChunk));
      const slotsSnap = await getDocs(q);
      slotsSnap.forEach((slotDoc) => {
        operations.push((batch) => batch.delete(slotDoc.ref));
      });
    }

    for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      operations.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((op) => op(batch));
      await batch.commit();
    }

    clearSlotCache();
    return { success: true, deletedCount: uniqueIds.length };
  } catch (error) {
    console.error('Lỗi khi xóa default_slots:', error);
    throw error;
  }
};

export const deleteDefaultSlot = async (id) => {
  await deleteDefaultSlots([id]);
  return true;
};

/* =========================================================================
   2. SLOTS (Lịch học của học sinh: defaultSlotId, studentId, studentName, date, status)
   ========================================================================= */

export const getAllSlots = async (forceRefresh = false) => {
  if (!forceRefresh && cache.allSlots && isCacheFresh(cache.allSlotsAt, DYNAMIC_CACHE_TTL_MS)) {
    return cache.allSlots;
  }

  return dedupeInFlight(`slots:all:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh && cache.allSlots && isCacheFresh(cache.allSlotsAt, DYNAMIC_CACHE_TTL_MS)) {
      return cache.allSlots;
    }
    try {
      const snapshot = await getDocs(collection(db, SLOTS_COLLECTION));
      const items = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() });
      });
      cache.allSlots = items;
      cache.allSlotsAt = Date.now();
      return items;
    } catch (error) {
      console.error('Lỗi khi lấy tất cả slots:', error);
      return [];
    }
  });
};

export const getSlotsByDateAndDefaultSlotId = async (dateStr, defaultSlotId) => {
  if (!dateStr || !defaultSlotId) return [];
  try {
    const q = query(
      collection(db, SLOTS_COLLECTION),
      where('date', '==', dateStr)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((item) => item.defaultSlotId === defaultSlotId);
  } catch (error) {
    console.error('Lỗi khi lấy danh sách học sinh trong slot:', error);
    return [];
  }
};

export const getSlotsByStudentId = async (studentId, forceRefresh = false) => {
  if (
    !forceRefresh &&
    cache.slotsByStudent[studentId] &&
    isCacheFresh(cache.slotsByStudentAt[studentId], DYNAMIC_CACHE_TTL_MS)
  ) {
    return cache.slotsByStudent[studentId];
  }

  return dedupeInFlight(`slots:student:${studentId}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (
      !forceRefresh &&
      cache.slotsByStudent[studentId] &&
      isCacheFresh(cache.slotsByStudentAt[studentId], DYNAMIC_CACHE_TTL_MS)
    ) {
      return cache.slotsByStudent[studentId];
    }
    try {
      const q = query(
        collection(db, SLOTS_COLLECTION),
        where('studentId', '==', studentId)
      );
      const snapshot = await getDocs(q);
      const items = [];
      snapshot.forEach((d) => {
        items.push({ id: d.id, ...d.data() });
      });
      // Sắp xếp ngày học tăng dần
      items.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      cache.slotsByStudent[studentId] = items;
      cache.slotsByStudentAt[studentId] = Date.now();
      return items;
    } catch (error) {
      console.error(`Lỗi khi lấy slots của học sinh ${studentId}:`, error);
      return [];
    }
  });
};

export const saveStudentSlot = async (data) => {
  try {
    const payload = {
      defaultSlotId: data.defaultSlotId || '',
      studentId: data.studentId,
      studentName: data.studentName || '',
      date: data.date,                                     // Định dạng YYYY-MM-DD
      status: data.status || 'pending',                    // 'present' (có mặt) | 'absent' (vắng) | 'pending' (chưa diễn ra)
      note: data.note || '',
      updatedAt: serverTimestamp(),
    };

    if (data.id) {
      await updateDoc(doc(db, SLOTS_COLLECTION, data.id), payload);
    } else {
      payload.createdAt = serverTimestamp();
      await addDoc(collection(db, SLOTS_COLLECTION), payload);
    }
    clearSlotCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi lưu slot học sinh:', error);
    throw error;
  }
};

export const deleteStudentSlot = async (id) => {
  try {
    await deleteDoc(doc(db, SLOTS_COLLECTION, id));
    clearSlotCache();
    return true;
  } catch (error) {
    console.error('Lỗi khi xóa slot học sinh:', error);
    throw error;
  }
};

export const deleteAllStudentSlots = async () => {
  try {
    const snapshot = await getDocs(collection(db, SLOTS_COLLECTION));
    const docs = snapshot.docs;
    for (let i = 0; i < docs.length; i += FIRESTORE_BATCH_LIMIT) {
      const chunk = docs.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    clearSlotCache();
    return { success: true, deletedCount: docs.length };
  } catch (error) {
    console.error('Lỗi khi xóa tất cả buổi học:', error);
    throw error;
  }
};

export const saveSlotAttendanceBatch = async ({
  additions = [],
  updates = [],
  deleteIds = [],
}) => {
  const operations = [];

  deleteIds.forEach((id) => {
    if (id && !id.startsWith('temp_')) {
      operations.push((batch) => batch.delete(doc(db, SLOTS_COLLECTION, id)));
    }
  });

  updates.forEach(({ id, status, date, defaultSlotId }) => {
    if (id && !id.startsWith('temp_')) {
      const updatePayload = {
        updatedAt: serverTimestamp(),
      };
      if (status !== undefined) updatePayload.status = status;
      if (date !== undefined) updatePayload.date = date;
      if (defaultSlotId !== undefined) updatePayload.defaultSlotId = defaultSlotId;

      operations.push((batch) =>
        batch.update(doc(db, SLOTS_COLLECTION, id), updatePayload)
      );
    }
  });

  additions.forEach(({ studentId, studentName, defaultSlotId, classId = '', date, status = 'pending' }) => {
    if (!studentId || !defaultSlotId || !date) return;
    const docRef = doc(collection(db, SLOTS_COLLECTION));
    operations.push((batch) =>
      batch.set(docRef, {
        defaultSlotId,
        classId: classId || '',
        studentId,
        studentName: studentName || '',
        date,
        status,
        note: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  });

  if (operations.length === 0) return { success: true };

  try {
    for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      operations.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((op) => op(batch));
      await batch.commit();
    }
    clearSlotCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi lưu điểm danh slot:', error);
    throw error;
  }
};

export const updateStudentSlot = async (id, data) => {
  if (!id) throw new Error('Missing slot ID');
  try {
    const slotRef = doc(db, SLOTS_COLLECTION, id);
    await updateDoc(slotRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
    clearSlotCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi cập nhật slot học sinh:', error);
    throw error;
  }
};

export const addStudentsToSlotsBatch = async ({
  students = [],
  defaultSlotId,
  classId = '',
  dates = [],
  existingSlots = [],
}) => {
  const uniqueDates = [...new Set((dates || []).filter(Boolean))];
  if (!defaultSlotId || students.length === 0 || uniqueDates.length === 0) {
    return { success: true, addedCount: 0 };
  }

  const normalizedClassId = classId || '';
  const existingSet = new Set(
    existingSlots
      .filter((s) => s.defaultSlotId === defaultSlotId && (s.classId || '') === normalizedClassId)
      .map((s) => `${s.studentId}__${s.date}`)
  );

  const pairsToAdd = [];
  students.forEach((student) => {
    const studentId = student?.id;
    if (!studentId) return;
    const studentName = student?.name || student?.username || '';
    uniqueDates.forEach((dateStr) => {
      const key = `${studentId}__${dateStr}`;
      if (!existingSet.has(key)) {
        existingSet.add(key);
        pairsToAdd.push({ studentId, studentName, dateStr });
      }
    });
  });

  if (pairsToAdd.length === 0) {
    return { success: true, addedCount: 0 };
  }

  try {
    for (let i = 0; i < pairsToAdd.length; i += FIRESTORE_BATCH_LIMIT) {
      const chunk = pairsToAdd.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const batch = writeBatch(db);
      chunk.forEach(({ studentId, studentName, dateStr }) => {
        const docRef = doc(collection(db, SLOTS_COLLECTION));
        batch.set(docRef, {
          defaultSlotId,
          classId: normalizedClassId,
          studentId,
          studentName,
          date: dateStr,
          status: 'pending',
          note: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    clearSlotCache();
    return { success: true, addedCount: pairsToAdd.length };
  } catch (error) {
    console.error('Lỗi khi thêm hàng loạt slot học sinh:', error);
    throw error;
  }
};

export const addStudentSlotsBatch = async ({
  studentId,
  studentName,
  defaultSlotId,
  dates = [],
  existingSlots = [],
}) => {
  return addStudentsToSlotsBatch({
    students: studentId ? [{ id: studentId, name: studentName }] : [],
    defaultSlotId,
    dates,
    existingSlots,
  });
};


/**
 * Đồng bộ tất cả thay đổi của học sinh cùng lúc (Tạo mới, Cập nhật, Xóa)
 * @param {string} studentId
 * @param {Array} currentSlots Danh sách slot hiện tại trong bộ nhớ tạm
 * @param {Array} deletedIds Danh sách ID của các slot bị xóa
 */
export const syncStudentSlots = async (studentId, currentSlots, deletedIds = []) => {
  try {
    // 1. Xử lý các slot cần xóa & thêm mới/cập nhật (chỉ ghi những slot mới hoặc đã sửa)
    const operations = [];

    deletedIds.forEach((id) => {
      if (id && !id.startsWith('temp_')) {
        operations.push((batch) => batch.delete(doc(db, SLOTS_COLLECTION, id)));
      }
    });

    currentSlots.forEach((slot) => {
      const isNew = !slot.id || slot.id.startsWith('temp_');
      if (!isNew && !slot.isModified) return;

      const payload = {
        defaultSlotId: slot.defaultSlotId || '',
        classId: slot.classId || '',
        studentId: studentId,
        studentName: slot.studentName || '',
        date: slot.date,
        status: slot.status || 'pending',
        note: slot.note || '',
        updatedAt: serverTimestamp(),
      };

      if (!isNew) {
        const docRef = doc(db, SLOTS_COLLECTION, slot.id);
        operations.push((batch) => batch.update(docRef, payload));
      } else {
        const docRef = doc(collection(db, SLOTS_COLLECTION));
        payload.createdAt = serverTimestamp();
        operations.push((batch) => batch.set(docRef, payload));
      }
    });

    for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      operations.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((op) => op(batch));
      await batch.commit();
    }

    clearSlotCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi đồng bộ danh sách slot:', error);
    throw error;
  }
};