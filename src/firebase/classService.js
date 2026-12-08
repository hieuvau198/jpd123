// src/firebase/classService.js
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

const CLASSES_COLLECTION = 'classes';

export const getAllClasses = async () => {
  try {
    const snapshot = await getDocs(collection(db, CLASSES_COLLECTION));
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }));
    return items;
  } catch (error) {
    console.error('Lỗi khi lấy danh sách lớp học:', error);
    return [];
  }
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

    if (data.tuitionRecords !== undefined) {
      payload.tuitionRecords = data.tuitionRecords;
    }

    if (data.id) {
      await updateDoc(doc(db, CLASSES_COLLECTION, data.id), payload);
      return { success: true, id: data.id };
    } else {
      payload.tuitionRecords = data.tuitionRecords || {};
      payload.createdAt = serverTimestamp();
      const docRef = await addDoc(collection(db, CLASSES_COLLECTION), payload);
      return { success: true, id: docRef.id };
    }
  } catch (error) {
    console.error('Lỗi khi lưu lớp học:', error);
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
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi lưu học phí lớp học:', error);
    throw error;
  }
};

export const deleteClass = async (id) => {
  try {
    await deleteDoc(doc(db, CLASSES_COLLECTION, id));
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa lớp học:', error);
    throw error;
  }
};
