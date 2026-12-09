// src/firebase/slotRequestService.js
import { db } from './firebase-config';
import {
  collection,
  getDocs,
  doc,
  addDoc,
  deleteDoc,
  query,
  where,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { clearSlotCache } from './slotService';

const SLOT_REQUESTS_COLLECTION = 'slot_requests';
const SLOTS_COLLECTION = 'slots';
const FIRESTORE_BATCH_LIMIT = 450;

export const getAllSlotRequests = async () => {
  try {
    const snapshot = await getDocs(collection(db, SLOT_REQUESTS_COLLECTION));
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => {
      const tA = a.createdAt?.toMillis?.() || 0;
      const tB = b.createdAt?.toMillis?.() || 0;
      return tB - tA;
    });
    return items;
  } catch (error) {
    console.error('Lỗi khi lấy danh sách yêu cầu tham gia buổi học:', error);
    return [];
  }
};

export const getSlotRequestsByStudent = async (studentId) => {
  if (!studentId) return [];
  try {
    const q = query(
      collection(db, SLOT_REQUESTS_COLLECTION),
      where('studentId', '==', studentId)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error('Lỗi khi lấy yêu cầu đăng ký của học sinh:', error);
    return [];
  }
};

export const createSlotRequest = async ({
  studentId,
  studentName = '',
  classId = '',
  className = '',
  defaultSlotId,
  date,
  note = '',
}) => {
  if (!studentId || !defaultSlotId || !date) {
    throw new Error('Thiếu thông tin đăng ký buổi học');
  }

  try {
    // Kiểm tra trùng yêu cầu đang chờ duyệt
    const q = query(
      collection(db, SLOT_REQUESTS_COLLECTION),
      where('studentId', '==', studentId)
    );
    const existingSnap = await getDocs(q);
    const duplicate = existingSnap.docs.find((d) => {
      const data = d.data();
      return (
        data.status === 'pending' &&
        (data.classId || '') === (classId || '') &&
        data.defaultSlotId === defaultSlotId &&
        data.date === date
      );
    });

    if (duplicate) {
      return { success: true, id: duplicate.id, alreadyPending: true };
    }

    const docRef = await addDoc(collection(db, SLOT_REQUESTS_COLLECTION), {
      studentId,
      studentName,
      classId: classId || '',
      className: className || '',
      defaultSlotId,
      date,
      status: 'pending',
      note: (note || '').trim(),
      reviewedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return { success: true, id: docRef.id };
  } catch (error) {
    console.error('Lỗi khi tạo yêu cầu đăng ký buổi học:', error);
    throw error;
  }
};

export const deleteSlotRequest = async (id) => {
  if (!id) return { success: false };
  try {
    await deleteDoc(doc(db, SLOT_REQUESTS_COLLECTION, id));
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa yêu cầu đăng ký:', error);
    throw error;
  }
};

export const approveSlotRequests = async (requests = [], existingSlots = []) => {
  const validRequests = (requests || []).filter((r) => r && r.id && r.status === 'pending');
  if (validRequests.length === 0) return { success: true, approvedCount: 0 };

  const existingSet = new Set(
    (existingSlots || []).map(
      (s) => `${s.studentId}__${s.defaultSlotId}__${s.classId || ''}__${s.date}`
    )
  );

  const nowIso = new Date().toISOString();
  const operations = [];

  validRequests.forEach((req) => {
    operations.push((batch) =>
      batch.update(doc(db, SLOT_REQUESTS_COLLECTION, req.id), {
        status: 'approved',
        reviewedAt: nowIso,
        updatedAt: serverTimestamp(),
      })
    );

    const key = `${req.studentId}__${req.defaultSlotId}__${req.classId || ''}__${req.date}`;
    if (!existingSet.has(key)) {
      existingSet.add(key);
      const slotDocRef = doc(collection(db, SLOTS_COLLECTION));
      operations.push((batch) =>
        batch.set(slotDocRef, {
          defaultSlotId: req.defaultSlotId,
          classId: req.classId || '',
          studentId: req.studentId,
          studentName: req.studentName || '',
          date: req.date,
          status: 'pending',
          note: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  });

  try {
    for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
      const batch = writeBatch(db);
      operations.slice(i, i + FIRESTORE_BATCH_LIMIT).forEach((op) => op(batch));
      await batch.commit();
    }
    clearSlotCache();
    return { success: true, approvedCount: validRequests.length };
  } catch (error) {
    console.error('Lỗi khi duyệt yêu cầu tham gia buổi học:', error);
    throw error;
  }
};

export const rejectSlotRequests = async (requestIds = []) => {
  const uniqueIds = [...new Set((requestIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) return { success: true, rejectedCount: 0 };

  const nowIso = new Date().toISOString();
  try {
    for (let i = 0; i < uniqueIds.length; i += FIRESTORE_BATCH_LIMIT) {
      const chunk = uniqueIds.slice(i, i + FIRESTORE_BATCH_LIMIT);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        batch.update(doc(db, SLOT_REQUESTS_COLLECTION, id), {
          status: 'rejected',
          reviewedAt: nowIso,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
    return { success: true, rejectedCount: uniqueIds.length };
  } catch (error) {
    console.error('Lỗi khi từ chối yêu cầu tham gia buổi học:', error);
    throw error;
  }
};
