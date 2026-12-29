import { db } from './firebase-config';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const COLLECTION_NAME = 'user_streaks';
const LOCAL_PREFIX = 'user_streak_v1';

const getCurrentUserId = () => {
  try {
    const raw = localStorage.getItem('userSession') || localStorage.getItem('user');
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.id ? String(parsed.id) : null;
  } catch {
    return null;
  }
};

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const getYesterdayDateKey = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
};

const readLocalStreak = (userId) => {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}:${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeLocalStreak = (userId, payload) => {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}:${userId}`, JSON.stringify(payload));
  } catch {
    // ignore
  }
};

export const getUserStreak = async (userId = null) => {
  const uid = userId || getCurrentUserId();
  const storageKey = uid || 'guest';
  const empty = { currentStreak: 0, bestStreak: 0, lastStudyDate: null, todayCount: 0 };

  const local = readLocalStreak(storageKey);
  let data = local || empty;

  if (uid) {
    try {
      const snap = await getDoc(doc(db, COLLECTION_NAME, String(uid)));
      if (snap.exists()) {
        const remote = snap.data() || {};
        const remDate = remote.lastStudyDate || '';
        const locDate = local?.lastStudyDate || '';
        if (remDate >= locDate) {
          data = {
            currentStreak: Number(remote.currentStreak) || 0,
            bestStreak: Number(remote.bestStreak) || 0,
            lastStudyDate: remote.lastStudyDate || null,
            todayCount: Number(remote.todayCount) || 0,
          };
          writeLocalStreak(storageKey, data);
        }
      }
    } catch {
      // fallback to local
    }
  }

  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();
  const isAlive = data.lastStudyDate === today || data.lastStudyDate === yesterday;
  return {
    currentStreak: isAlive ? data.currentStreak : 0,
    bestStreak: data.bestStreak || 0,
    lastStudyDate: data.lastStudyDate,
    todayCount: data.lastStudyDate === today ? data.todayCount || 0 : 0,
    studiedToday: data.lastStudyDate === today,
  };
};

export const recordStudyActivity = async (userId = null) => {
  const uid = userId || getCurrentUserId();
  const storageKey = uid || 'guest';

  const current = await getUserStreak(uid);
  const today = getLocalDateKey();
  const yesterday = getYesterdayDateKey();

  let nextStreak = 1;
  let nextTodayCount = 1;

  if (current.lastStudyDate === today) {
    nextStreak = Math.max(1, current.currentStreak);
    nextTodayCount = (current.todayCount || 0) + 1;
  } else if (current.lastStudyDate === yesterday) {
    nextStreak = (current.currentStreak || 0) + 1;
    nextTodayCount = 1;
  }

  const nextBest = Math.max(current.bestStreak || 0, nextStreak);
  const payload = {
    userId: String(storageKey),
    currentStreak: nextStreak,
    bestStreak: nextBest,
    lastStudyDate: today,
    todayCount: nextTodayCount,
    updatedAt: new Date().toISOString(),
  };

  writeLocalStreak(storageKey, payload);

  if (uid) {
    try {
      await setDoc(doc(db, COLLECTION_NAME, String(uid)), payload, { merge: true });
    } catch {
      // ignore offline error
    }
  }

  return payload;
};
