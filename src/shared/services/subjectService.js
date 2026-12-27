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
import { normalizeText } from '@/shared/utils/textUtils';

const SUBJECTS_COLLECTION = 'subjects';
const IDB_KEY = 'col:subjects:all';

const SUBJECT_ALIASES = {
  hoa: 'Hóa',
  'hoa hoc': 'Hóa',
  chemistry: 'Hóa',
  su: 'Sử',
  'lich su': 'Sử',
  history: 'Sử',
  ly: 'Lý',
  'vat ly': 'Lý',
  'vat li': 'Lý',
  physics: 'Lý',
  van: 'Văn',
  'ngu van': 'Văn',
  literature: 'Văn',
  toan: 'Toán',
  'toan hoc': 'Toán',
  math: 'Toán',
  mathematics: 'Toán',
  'tieng anh': 'Tiếng Anh',
  english: 'Tiếng Anh',
  anh: 'Tiếng Anh',
  'tieng viet': 'Tiếng Việt',
  'cong nghe': 'Công nghệ',
};

export const normalizeSubjectName = (rawSubject = '', fallbackSource = '') => {
  const trimmed = String(rawSubject || '').trim();
  if (!trimmed) {
    if (
      fallbackSource === 'chem_quiz' ||
      fallbackSource === 'chem_reaction' ||
      fallbackSource === 'chemReaction' ||
      fallbackSource === 'chemistry'
    ) {
      return 'Hóa';
    }
    return '';
  }
  const key = normalizeText(trimmed);
  return SUBJECT_ALIASES[key] || trimmed;
};

export const itemMatchesSubject = (item, selectedSubject) => {
  if (!selectedSubject || selectedSubject === 'all') return true;
  const itemSubj = normalizeSubjectName(
    item?.subject,
    item?._source || item?.type || ''
  );
  if (!itemSubj) return false;
  return normalizeText(itemSubj) === normalizeText(normalizeSubjectName(selectedSubject));
};

let subjectsCache = null;
let subjectsCacheAt = 0;

export const clearSubjectCache = () => {
  subjectsCache = null;
  subjectsCacheAt = 0;
  removePersistentCache(IDB_KEY);
};

registerCacheClearer(clearSubjectCache, { scope: 'content' });

export const getAllSubjects = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && subjectsCache && isCacheFresh(subjectsCacheAt, ttl)) {
    return subjectsCache;
  }

  return dedupeInFlight(`${IDB_KEY}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh) {
      if (subjectsCache && isCacheFresh(subjectsCacheAt, ttl)) {
        return subjectsCache;
      }
      const persisted = await readPersistentCache(IDB_KEY, CONTENT_CACHE_TTL_MS);
      if (persisted && Array.isArray(persisted.data)) {
        subjectsCache = persisted.data;
        subjectsCacheAt = persisted.cachedAt;
        return persisted.data;
      }
    }

    try {
      const snapshot = await getDocs(collection(db, SUBJECTS_COLLECTION));
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' }));
      subjectsCache = items;
      subjectsCacheAt = Date.now();
      writePersistentCache(IDB_KEY, items);
      return items;
    } catch (error) {
      console.error('Lỗi khi lấy danh sách môn học:', error);
      return [];
    }
  });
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
      clearSubjectCache();
      return { success: true, id: data.id };
    } else {
      payload.createdAt = serverTimestamp();
      const docRef = await addDoc(collection(db, SUBJECTS_COLLECTION), payload);
      clearSubjectCache();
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
    clearSubjectCache();
    return { success: true };
  } catch (error) {
    console.error('Lỗi khi xóa môn học:', error);
    throw error;
  }
};
