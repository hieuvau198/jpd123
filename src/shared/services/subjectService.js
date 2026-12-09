// src/firebase/subjectService.js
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

const SUBJECTS_COLLECTION = 'subjects';

export const getAllSubjects = async () => {
  try {
    const snapshot = await getDocs(collection(db, SUBJECTS_COLLECTION));
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }));
    return items;
  } catch (error) {
    console.error('Lỗi khi lấy danh sách môn học:', error);
    return [];
  }
};

export const saveSubject = async (data) => {
  try {
    const payload = {
      name: (data.name || '').trim(),
      description: (data.description || '').trim(),
      updatedAt: serverTimestamp(),
    };

    if (data.id) {
      await updateDoc(doc(db, SUBJECTS_COLLECTION, data.id), payload);
      return { success: true, id: data.id };
    } else {
      payload.createdAt = serverTimestamp();
      const docRef = await addDoc(collection(db, SUBJECTS_COLLECTION), payload);
      return { success: true, id: docRef.id };
    }
  } catch (error) {
    console.error('Lỗi khi lưu môn học:', error);
    throw error;
  }
};

export const deleteSubject = async (id) => {
  try {
    await deleteDoc(doc(db, SUBJECTS_COLLECTION, id));
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa môn học:', error);
    throw error;
  }
};
