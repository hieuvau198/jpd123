import { db } from '@/shared/services/firebase-config';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const COLLECTION_NAME = 'exam_attempts';
const LOCAL_STORAGE_PREFIX = 'exam_attempt_v1';
const MAX_HISTORY_ITEMS = 5;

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
  };

  const docPayload = {
    ...attemptRecord,
    history: [historyItem, ...prevHistory].slice(0, MAX_HISTORY_ITEMS),
    updatedAt: submittedAt,
  };

  memoryCache.set(cacheKey, docPayload);
  writeLocalAttempt(resolvedUserId, examId, normalizedMode, docPayload);

  if (resolvedUserId) {
    try {
      const ref = doc(db, COLLECTION_NAME, getDocId(resolvedUserId, examId, normalizedMode));
      await setDoc(ref, docPayload, { merge: true });
    } catch (err) {
      console.error('Failed to save exam attempt to Firestore:', err);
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
