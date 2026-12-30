const LOCAL_PREFIX = 'user_streak_v1';
const memoryCache = new Map();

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
  if (memoryCache.has(userId)) return memoryCache.get(userId);
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}:${userId}`);
    const parsed = raw ? JSON.parse(raw) : null;
    memoryCache.set(userId, parsed);
    return parsed;
  } catch {
    return null;
  }
};

const writeLocalStreak = (userId, payload) => {
  memoryCache.set(userId, payload);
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

  const data = readLocalStreak(storageKey) || empty;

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
  return payload;
};
