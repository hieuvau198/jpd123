const LOCAL_PREFIX = 'vocab_srs_v1';
const BOX_INTERVAL_DAYS = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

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

const readLocalCards = (userId) => {
  try {
    const raw = localStorage.getItem(getLocalKey(userId));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeLocalCards = (userId, cards) => {
  try {
    localStorage.setItem(getLocalKey(userId), JSON.stringify(cards || {}));
  } catch {
    // ignore quota errors
  }
};

export const makeVocabCardKey = (deckId, origin) =>
  `${String(deckId || 'deck')}::${String(origin || '').trim().toLowerCase()}`;

export const getUserVocabSrs = async (userId = null, forceRefresh = false) => {
  const uid = userId || getCurrentUserId();
  const cacheKey = uid || 'guest';

  if (!forceRefresh && memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey);
  }

  const localCards = readLocalCards(cacheKey);
  memoryCache.set(cacheKey, localCards);
  return localCards;
};

/**
 * Record SRS review outcomes locally on the device (0 Firestore reads/writes).
 * Each entry: { deckId, deckTitle, origin, def, pos, ipa, isCorrect }
 */
export const recordVocabSrsBatch = async (entries = [], userId = null) => {
  if (!Array.isArray(entries) || entries.length === 0) return {};
  const uid = userId || getCurrentUserId();
  const cacheKey = uid || 'guest';

  const existing = await getUserVocabSrs(uid, false);
  const nextCards = { ...existing };
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  entries.forEach((item) => {
    const origin = String(item?.origin || item?.word || '').trim();
    if (!origin) return;
    const key = item.key || makeVocabCardKey(item.deckId, origin);
    const prev = nextCards[key] || null;
    const prevBox = Math.max(1, Math.min(5, Number(prev?.box) || 1));

    const nextBox = item.isCorrect ? Math.min(5, prev ? prevBox + 1 : 2) : 1;
    const intervalDays = BOX_INTERVAL_DAYS[nextBox] || 1;
    const nextReviewAt = new Date(now + intervalDays * 24 * 60 * 60 * 1000).toISOString();

    nextCards[key] = {
      key,
      word: origin,
      def: String(item.def || prev?.def || '').trim(),
      pos: String(item.pos || prev?.pos || '').trim(),
      ipa: String(item.ipa || prev?.ipa || '').trim(),
      deckId: String(item.deckId || prev?.deckId || ''),
      deckTitle: String(item.deckTitle || prev?.deckTitle || ''),
      box: nextBox,
      wrongCount: (Number(prev?.wrongCount) || 0) + (item.isCorrect ? 0 : 1),
      correctCount: (Number(prev?.correctCount) || 0) + (item.isCorrect ? 1 : 0),
      lastReviewedAt: nowIso,
      nextReviewAt,
    };
  });

  memoryCache.set(cacheKey, nextCards);
  writeLocalCards(cacheKey, nextCards);
  return nextCards;
};

export const getDueVocabCards = (cardsMap = {}) => {
  const now = Date.now();
  return Object.values(cardsMap || {})
    .filter((c) => {
      if (!c?.word) return false;
      const dueTs = Date.parse(c.nextReviewAt || '') || 0;
      return dueTs <= now;
    })
    .sort((a, b) => {
      const boxDiff = (Number(a.box) || 1) - (Number(b.box) || 1);
      if (boxDiff !== 0) return boxDiff;
      return (Date.parse(a.nextReviewAt || 0) || 0) - (Date.parse(b.nextReviewAt || 0) || 0);
    });
};

export const getAllVocabSrsCards = (cardsMap = {}) =>
  Object.values(cardsMap || {})
    .filter((c) => Boolean(c?.word))
    .sort((a, b) => (Number(a.box) || 1) - (Number(b.box) || 1));
