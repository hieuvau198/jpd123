import { db } from '@/shared/services/firebase-config';
import { collection, doc, getDoc, getDocs, query, setDoc, where } from 'firebase/firestore';

const COLLECTION_NAME = 'exam_attempts';
const LOCAL_STORAGE_PREFIX = 'exam_attempt_v1';
const PENDING_SYNC_KEY = 'exam_attempt_pending_sync_v1';
const MAX_HISTORY_ITEMS = 5;
const FIRESTORE_WRITE_TIMEOUT_MS = 6000;

const memoryCache = new Map();

export const getCurrentStudentId = () => {
  try {
    const storageKey = localStorage.getItem('userSession') ? 'userSession' : 'user';
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.id ? String(parsed.id) : null;
  } catch {
    return null;
  }
};

const getDocId = (userId, examId, mode) =>
  `${String(userId)}__${String(examId)}__${String(mode)}`;

const getLocalKey = (userId, examId, mode) =>
  `${LOCAL_STORAGE_PREFIX}:${userId || 'guest'}:${examId}:${mode}`;

const readLocalAttempt = (userId, examId, mode) => {
  try {
    const raw = localStorage.getItem(getLocalKey(userId, examId, mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

const writeLocalAttempt = (userId, examId, mode, payload) => {
  try {
    localStorage.setItem(getLocalKey(userId, examId, mode), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
};

const readPendingSyncMap = () => {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writePendingSyncMap = (map) => {
  try {
    const keys = Object.keys(map || {});
    if (keys.length === 0) {
      localStorage.removeItem(PENDING_SYNC_KEY);
    } else {
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore
  }
};

const enqueuePendingSync = (docId, payload) => {
  const map = readPendingSyncMap();
  map[docId] = payload;
  writePendingSyncMap(map);
};

const removePendingSync = (docId) => {
  const map = readPendingSyncMap();
  if (docId in map) {
    delete map[docId];
    writePendingSyncMap(map);
  }
};

const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('FIRESTORE_WRITE_TIMEOUT')), ms);
    }),
  ]);

/**
 * Retry syncing any exam attempts saved locally while offline / on flaky 4G.
 */
export const flushPendingExamAttempts = async () => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;
  const map = readPendingSyncMap();
  const entries = Object.entries(map);
  if (entries.length === 0) return 0;

  let synced = 0;
  for (const [docId, payload] of entries) {
    try {
      await withTimeout(setDoc(doc(db, COLLECTION_NAME, docId), payload, { merge: true }), FIRESTORE_WRITE_TIMEOUT_MS);
      removePendingSync(docId);
      synced += 1;
    } catch {
      // Keep in queue for next online event
    }
  }
  return synced;
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushPendingExamAttempts();
  });
}

/**
 * Sanitize answers map so Firestore never receives `undefined` values.
 */
const sanitizeAnswers = (answers = {}) => {
  const clean = {};
  Object.entries(answers || {}).forEach(([qId, val]) => {
    if (val === undefined) return;
    if (Array.isArray(val)) {
      clean[qId] = val.map((item) => (item === undefined ? null : item));
    } else if (val && typeof val === 'object') {
      clean[qId] = JSON.parse(JSON.stringify(val));
    } else {
      clean[qId] = val;
    }
  });
  return clean;
};

/**
 * Save a completed exam attempt (mode: 'real' | 'practice') to localStorage and Firestore.
 */
export const saveExamAttempt = async ({
  userId,
  examId,
  examTitle = '',
  mode = 'real',
  answers = {},
  elapsedSeconds = 0,
  scorePercent = 0,
  scoreOutOf10 = 0,
  totalCorrect = 0,
  totalWrong = 0,
  totalQuestions = 0,
  hintUsageCount = null,
  hintUsedIds = null,
  selfReliantCorrect = null,
  sectionBreakdown = null,
}) => {
  if (!examId) return null;

  const resolvedUserId = userId || getCurrentStudentId();
  const normalizedMode = mode === 'practice' ? 'practice' : 'real';
  const submittedAt = new Date().toISOString();

  const attemptRecord = {
    examId: String(examId),
    examTitle: String(examTitle || ''),
    userId: resolvedUserId ? String(resolvedUserId) : 'guest',
    mode: normalizedMode,
    answers: sanitizeAnswers(answers),
    elapsedSeconds: Math.max(0, Math.round(Number(elapsedSeconds) || 0)),
    scorePercent: Math.max(0, Math.min(100, Math.round(Number(scorePercent) || 0))),
    scoreOutOf10: Number(scoreOutOf10) || 0,
    totalCorrect: Math.max(0, Math.round(Number(totalCorrect) || 0)),
    totalWrong: Math.max(0, Math.round(Number(totalWrong) || 0)),
    totalQuestions: Math.max(0, Math.round(Number(totalQuestions) || 0)),
    submittedAt,
  };

  if (typeof hintUsageCount === 'number') {
    attemptRecord.hintUsageCount = Math.max(0, Math.round(hintUsageCount));
  }
  if (Array.isArray(hintUsedIds)) {
    attemptRecord.hintUsedIds = hintUsedIds.filter(Boolean).map(String);
  }
  if (typeof selfReliantCorrect === 'number') {
    attemptRecord.selfReliantCorrect = Math.max(0, Math.round(selfReliantCorrect));
  }
  if (Array.isArray(sectionBreakdown) && sectionBreakdown.length > 0) {
    attemptRecord.sectionBreakdown = sectionBreakdown.map((s) => ({
      sectionIndex: Number(s.sectionIndex) || 0,
      title: String(s.title || ''),
      type: String(s.type || ''),
      correct: Number(s.correct) || 0,
      total: Number(s.total) || 0,
      percent: Number(s.percent) || 0,
    }));
  }

  const cacheKey = getLocalKey(resolvedUserId, examId, normalizedMode);
  const prevCached = memoryCache.get(cacheKey) || readLocalAttempt(resolvedUserId, examId, normalizedMode);
  const prevHistory = Array.isArray(prevCached?.history) ? prevCached.history : [];

  const historyItem = {
    submittedAt,
    elapsedSeconds: attemptRecord.elapsedSeconds,
    scorePercent: attemptRecord.scorePercent,
    scoreOutOf10: attemptRecord.scoreOutOf10,
    totalCorrect: attemptRecord.totalCorrect,
    totalWrong: attemptRecord.totalWrong,
    totalQuestions: attemptRecord.totalQuestions,
    answers: attemptRecord.answers,
    ...(typeof attemptRecord.hintUsageCount === 'number'
      ? { hintUsageCount: attemptRecord.hintUsageCount }
      : {}),
    ...(typeof attemptRecord.selfReliantCorrect === 'number'
      ? { selfReliantCorrect: attemptRecord.selfReliantCorrect }
      : {}),
  };

  const docPayload = {
    ...attemptRecord,
    history: [historyItem, ...prevHistory].slice(0, MAX_HISTORY_ITEMS),
    updatedAt: submittedAt,
  };

  memoryCache.set(cacheKey, docPayload);
  writeLocalAttempt(resolvedUserId, examId, normalizedMode, docPayload);

  if (resolvedUserId) {
    const docId = getDocId(resolvedUserId, examId, normalizedMode);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      enqueuePendingSync(docId, docPayload);
      return { ...docPayload, _pendingSync: true };
    }
    try {
      const ref = doc(db, COLLECTION_NAME, docId);
      await withTimeout(setDoc(ref, docPayload, { merge: true }), FIRESTORE_WRITE_TIMEOUT_MS);
      removePendingSync(docId);
    } catch (err) {
      console.warn('Queued exam attempt for retry sync:', err?.message || err);
      enqueuePendingSync(docId, docPayload);
      return { ...docPayload, _pendingSync: true };
    }
  }

  return docPayload;
};

/**
 * Fetch the latest saved attempt for a given user, exam, and mode ('real' | 'practice').
 */
export const getExamAttempt = async (userId, examId, mode = 'real', { forceRefresh = false } = {}) => {
  if (!examId) return null;

  const resolvedUserId = userId || getCurrentStudentId();
  const normalizedMode = mode === 'practice' ? 'practice' : 'real';
  const cacheKey = getLocalKey(resolvedUserId, examId, normalizedMode);

  const localData = readLocalAttempt(resolvedUserId, examId, normalizedMode);
  if (!forceRefresh && memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  if (!resolvedUserId) {
    if (localData) memoryCache.set(cacheKey, localData);
    return localData;
  }

  try {
    const ref = doc(db, COLLECTION_NAME, getDocId(resolvedUserId, examId, normalizedMode));
    const snap = await getDoc(ref);
    const remoteData = snap.exists() ? snap.data() : null;

    // Pick whichever record is newer between Firestore and localStorage
    let chosen = remoteData || localData || null;
    if (remoteData && localData) {
      const remoteTs = Date.parse(remoteData.submittedAt || remoteData.updatedAt || '') || 0;
      const localTs = Date.parse(localData.submittedAt || localData.updatedAt || '') || 0;
      chosen = localTs > remoteTs ? localData : remoteData;
    }

    if (chosen) {
      memoryCache.set(cacheKey, chosen);
      writeLocalAttempt(resolvedUserId, examId, normalizedMode, chosen);
    }
    return chosen;
  } catch (err) {
    console.error('Failed to load exam attempt from Firestore:', err);
    if (localData) memoryCache.set(cacheKey, localData);
    return localData;
  }
};

/**
 * Fetch latest saved attempts for both 'real' and 'practice' modes of an exam.
 */
export const getExamAttemptsForExam = async (userId, examId, options = {}) => {
  if (!examId) return { real: null, practice: null };
  const [real, practice] = await Promise.all([
    getExamAttempt(userId, examId, 'real', options),
    getExamAttempt(userId, examId, 'practice', options),
  ]);
  return { real, practice };
};

/**
 * Admin/Analytics helper: fetch all attempts for a specific examId across students.
 */
export const getExamAttemptsByExamId = async (examId) => {
  if (!examId) return [];
  try {
    const q = query(collection(db, COLLECTION_NAME), where('examId', '==', String(examId)));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.error('Failed to query exam attempts by examId:', err);
    return [];
  }
};

/**
 * Admin/Student helper: fetch all exam attempts for a specific userId.
 */
export const getExamAttemptsByUserId = async (userId) => {
  if (!userId) return [];
  try {
    const q = query(collection(db, COLLECTION_NAME), where('userId', '==', String(userId)));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => Date.parse(b.submittedAt || 0) - Date.parse(a.submittedAt || 0));
  } catch (err) {
    console.error('Failed to query exam attempts by userId:', err);
    return [];
  }
};

