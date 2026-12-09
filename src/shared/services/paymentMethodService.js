// src/firebase/paymentMethodService.js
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

const PAYMENT_METHODS_COLLECTION = 'payment_methods';

export const getAllPaymentMethods = async () => {
  try {
    const snapshot = await getDocs(collection(db, PAYMENT_METHODS_COLLECTION));
    const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
    items.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }));
    return items;
  } catch (error) {
    console.error('Lỗi khi lấy danh sách hình thức thanh toán:', error);
    return [];
  }
};

export const savePaymentMethod = async (data) => {
  try {
    const payload = {
      name: (data.name || '').trim(),
      type: data.type || 'bank_transfer',
      bankName: (data.bankName || '').trim(),
      accountNumber: (data.accountNumber || '').trim(),
      accountHolder: (data.accountHolder || '').trim(),
      note: (data.note || '').trim(),
      isActive: data.isActive !== false,
      updatedAt: serverTimestamp(),
    };

    if (data.id) {
      await updateDoc(doc(db, PAYMENT_METHODS_COLLECTION, data.id), payload);
      return { success: true, id: data.id };
    } else {
      payload.createdAt = serverTimestamp();
      const docRef = await addDoc(collection(db, PAYMENT_METHODS_COLLECTION), payload);
      return { success: true, id: docRef.id };
    }
  } catch (error) {
    console.error('Lỗi khi lưu hình thức thanh toán:', error);
    throw error;
  }
};

export const deletePaymentMethod = async (id) => {
  try {
    await deleteDoc(doc(db, PAYMENT_METHODS_COLLECTION, id));
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa hình thức thanh toán:', error);
    throw error;
  }
};
