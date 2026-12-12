// src/firebase/examService.js
import { db } from '@/shared/services/firebase-config';
import { collection, getDocs, doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore';
import tagsData from '@/shared/data/tags.json';
import {
  DEFAULT_CACHE_TTL_MS,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';

const COLLECTION_NAME = 'exams';

const cache = {
  all: null,
  allAt: 0,
  byTag: {},
  byTagAt: {},
  byId: {},
  byIdAt: {},
};

export const clearExamCache = () => {
  cache.all = null;
  cache.allAt = 0;
  cache.byTag = {};
  cache.byTagAt = {};
  cache.byId = {};
  cache.byIdAt = {};
};

registerCacheClearer(clearExamCache);

const normalizeText = (text) => String(text || '').trim().toLowerCase();

export const getAllExams = async (forceRefresh = false) => {
  if (!forceRefresh && cache.all && isCacheFresh(cache.allAt, DEFAULT_CACHE_TTL_MS)) {
    return cache.all;
  }
  try {
    const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
    const exams = [];
    const backfillPromises = [];
    const nowIso = new Date().toISOString();
    const now = Date.now();

    querySnapshot.forEach((d) => {
      const rawData = d.data();
      let createdAt = rawData.createdAt || rawData.created_at;
      if (!createdAt) {
        createdAt = rawData.updatedAt || nowIso;
        backfillPromises.push(
          setDoc(doc(db, COLLECTION_NAME, d.id), { createdAt }, { merge: true }).catch((err) => {
            console.error(`Failed to backfill createdAt for exam ${d.id}:`, err);
          })
        );
      }
      const data = { ...rawData, id: d.id, type: 'exam', createdAt };
      exams.push(data);
      cache.byId[d.id] = data;
      cache.byIdAt[d.id] = now;
    });

    if (backfillPromises.length > 0) {
      await Promise.all(backfillPromises);
    }

    cache.all = exams;
    cache.allAt = now;
    return exams;
  } catch (error) {
    console.error('Error fetching exams:', error);
    return [];
  }
};

export const getExamsByTag = async (tagId, forceRefresh = false) => {
  if (!tagId || tagId === 'all') {
    return await getAllExams(forceRefresh);
  }
  if (
    !forceRefresh &&
    cache.byTag[tagId] &&
    isCacheFresh(cache.byTagAt[tagId], DEFAULT_CACHE_TTL_MS)
  ) {
    return cache.byTag[tagId];
  }

  try {
    const allExams = await getAllExams(forceRefresh);
    const tagConfig = tagsData.find(
      (t) => normalizeText(t.id) === normalizeText(tagId)
    );
    const targetValues = new Set(
      [
        normalizeText(tagId),
        tagConfig ? normalizeText(tagConfig.name) : null,
        ...(tagConfig?.values || []).map(normalizeText),
      ].filter(Boolean)
    );

    const matched = allExams.filter((exam) => {
      if (!Array.isArray(exam.tags)) return false;
      return exam.tags.some((t) => targetValues.has(normalizeText(t)));
    });

    cache.byTag[tagId] = matched;
    cache.byTagAt[tagId] = Date.now();
    return matched;
  } catch (error) {
    console.error(`Error fetching exams for tag ${tagId}:`, error);
    return [];
  }
};

export const getExamById = async (id, forceRefresh = false) => {
  if (
    !forceRefresh &&
    cache.byId[id] &&
    isCacheFresh(cache.byIdAt[id], DEFAULT_CACHE_TTL_MS)
  ) {
    return cache.byId[id];
  }
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = { ...docSnap.data(), id: docSnap.id, type: 'exam' };
      cache.byId[id] = data;
      cache.byIdAt[id] = Date.now();
      return data;
    }
    return null;
  } catch (error) {
    console.error('Error getting exam:', error);
    return null;
  }
};

export const saveExamSet = async (data) => {
  try {
    if (!data.id) throw new Error("Exam data must have an 'id' field.");
    const docRef = doc(db, COLLECTION_NAME, data.id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { success: false, message: 'ID already exists' };
    }
    const payload = {
      ...data,
      type: 'exam',
      createdAt: data.createdAt || data.created_at || new Date().toISOString(),
    };
    await setDoc(docRef, payload);
    clearExamCache();
    return { success: true, message: 'Saved successfully' };
  } catch (error) {
    console.error('Error saving exam:', error);
    throw error;
  }
};

export const updateExamSet = async (id, data) => {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    const payload = {
      ...data,
      id,
      type: 'exam',
      createdAt: data.createdAt || data.created_at || new Date().toISOString(),
    };
    await setDoc(docRef, payload);
    clearExamCache();
    return { success: true, message: 'Updated successfully' };
  } catch (error) {
    console.error('Error updating exam:', error);
    throw error;
  }
};

export const deleteExamSet = async (id) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    clearExamCache();
    return true;
  } catch (error) {
    console.error('Error deleting exam:', error);
    throw error;
  }
};
