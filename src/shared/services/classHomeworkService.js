import { db } from './firebase-config';
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import {
  clearCatalogCache,
  getCatalog,
  refreshServerCatalogInBackground,
} from '@/shared/services/catalogService';

const COLLECTION_NAME = 'class_homework';

export const getHomeworkByClassId = async (classId) => {
  if (!classId) return [];
  try {
    const q = query(collection(db, COLLECTION_NAME), where('classId', '==', String(classId)));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const dueA = a.dueDate || '9999-12-31';
        const dueB = b.dueDate || '9999-12-31';
        return dueB.localeCompare(dueA);
      });
  } catch (err) {
    console.error('Error fetching class homework:', err);
    return [];
  }
};

const fetchHomeworkForStudentFromFirestore = async (uniqueIds = []) => {
  const results = [];
  for (let i = 0; i < uniqueIds.length; i += 30) {
    const chunk = uniqueIds.slice(i, i + 30);
    const q = query(collection(db, COLLECTION_NAME), where('classId', 'in', chunk));
    const snap = await getDocs(q);
    snap.forEach((d) => results.push({ id: d.id, ...d.data() }));
  }
  return results;
};

export const getHomeworkForStudentClasses = async (classIds = []) => {
  const uniqueIds = [...new Set((classIds || []).filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return [];
  try {
    const idSet = new Set(uniqueIds);
    // Read via CDN + single-doc cached `/api/catalog?type=class_homework` (0 client Firestore reads!)
    const allHomework = await getCatalog(COLLECTION_NAME, {
      fallbackFetch: () => fetchHomeworkForStudentFromFirestore(uniqueIds),
    });
    return (allHomework || [])
      .filter((hw) => hw && idSet.has(String(hw.classId || '')))
      .sort((a, b) => (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31'));
  } catch (err) {
    console.error('Error fetching student class homework:', err);
    return [];
  }
};

export const createClassHomework = async (data) => {
  const payload = {
    classId: String(data.classId || ''),
    className: String(data.className || ''),
    courseId: String(data.courseId || ''),
    title: String(data.title || '').trim(),
    targetType: String(data.targetType || 'exam'),
    targetId: String(data.targetId || ''),
    targetMode: String(data.targetMode || ''),
    dueDate: String(data.dueDate || ''),
    minScore: Math.max(0, Math.min(100, Number(data.minScore) || 70)),
    note: String(data.note || '').trim(),
    createdAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
  clearCatalogCache(COLLECTION_NAME);
  refreshServerCatalogInBackground(COLLECTION_NAME);
  return { id: docRef.id, ...payload };
};

export const deleteClassHomework = async (id) => {
  if (!id) return;
  await deleteDoc(doc(db, COLLECTION_NAME, String(id)));
  clearCatalogCache(COLLECTION_NAME);
  refreshServerCatalogInBackground(COLLECTION_NAME);
};
