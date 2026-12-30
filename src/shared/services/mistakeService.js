const LOCAL_PREFIX = 'user_mistakes_v1';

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

const getLocalKey = (userId) => `${LOCAL_PREFIX}:${userId || 'guest'}`;

const readLocalMistakes = (userId) => {
  try {
    const raw = localStorage.getItem(getLocalKey(userId));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeLocalMistakes = (userId, items) => {
  try {
    localStorage.setItem(getLocalKey(userId), JSON.stringify(items || {}));
  } catch {
    // ignore quota
  }
};

export const makeMistakeKey = (sourceType, sourceId, questionId) =>
  `${String(sourceType || 'exam')}::${String(sourceId || '')}::${String(questionId || '')}`;

export const getUserMistakes = async (userId = null, forceRefresh = false) => {
  const uid = userId || getCurrentUserId();
  const cacheKey = uid || 'guest';

  if (!forceRefresh && memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  const localItems = readLocalMistakes(cacheKey);
  memoryCache.set(cacheKey, localItems);
  return localItems;
};

/**
 * Record wrong answers into the student's local Mistake Bank (0 Firestore reads/writes).
 */
export const recordUserMistakes = async (entries = [], userId = null) => {
  if (!Array.isArray(entries) || entries.length === 0) return {};
  const uid = userId || getCurrentUserId();
  const cacheKey = uid || 'guest';

  const existing = await getUserMistakes(uid, false);
  const nextItems = { ...existing };
  const nowIso = new Date().toISOString();

  entries.forEach((entry) => {
    if (!entry?.sourceId || !entry?.questionId) return;
    const key = entry.key || makeMistakeKey(entry.sourceType, entry.sourceId, entry.questionId);
    const prev = nextItems[key] || null;

    nextItems[key] = {
      key,
      sourceType: String(entry.sourceType || 'exam'),
      sourceId: String(entry.sourceId),
      sourceTitle: String(entry.sourceTitle || prev?.sourceTitle || ''),
      questionId: String(entry.questionId),
      questionNumber: entry.questionNumber ?? prev?.questionNumber ?? null,
      subject: String(entry.subject || prev?.subject || 'Tiếng Anh'),
      sectionType: String(entry.sectionType || prev?.sectionType || ''),
      sectionTitle: String(entry.sectionTitle || prev?.sectionTitle || ''),
      prompt: String(entry.prompt || prev?.prompt || '').slice(0, 320),
      userDisplay: String(entry.userDisplay || '').slice(0, 180),
      correctDisplay: String(entry.correctDisplay || prev?.correctDisplay || '').slice(0, 180),
      explanation: String(entry.explanation || prev?.explanation || '').slice(0, 500),
      wrongCount: (Number(prev?.wrongCount) || 0) + 1,
      streakCorrect: 0,
      resolved: false,
      lastWrongAt: nowIso,
      updatedAt: nowIso,
    };
  });

  memoryCache.set(cacheKey, nextItems);
  writeLocalMistakes(cacheKey, nextItems);
  return nextItems;
};

/**
 * Mark specific mistake keys as mastered/resolved (or increment streakCorrect).
 */
export const resolveUserMistakes = async (keys = [], { forceResolve = false } = {}, userId = null) => {
  if (!Array.isArray(keys) || keys.length === 0) return {};
  const uid = userId || getCurrentUserId();
  const cacheKey = uid || 'guest';

  const existing = await getUserMistakes(uid, false);
  const nextItems = { ...existing };
  const nowIso = new Date().toISOString();
  let changed = false;

  keys.forEach((key) => {
    const prev = nextItems[key];
    if (!prev) return;
    const nextStreak = (Number(prev.streakCorrect) || 0) + 1;
    const isNowResolved = forceResolve || nextStreak >= 2;
    nextItems[key] = {
      ...prev,
      streakCorrect: isNowResolved ? Math.max(2, nextStreak) : nextStreak,
      resolved: isNowResolved,
      updatedAt: nowIso,
    };
    changed = true;
  });

  if (!changed) return nextItems;

  memoryCache.set(cacheKey, nextItems);
  writeLocalMistakes(cacheKey, nextItems);
  return nextItems;
};

export const getActiveMistakesList = (itemsMap = {}) =>
  Object.values(itemsMap || {})
    .filter((item) => item && !item.resolved)
    .sort((a, b) => Date.parse(b.lastWrongAt || 0) - Date.parse(a.lastWrongAt || 0));
