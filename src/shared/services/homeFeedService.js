import { getTopUsersByCoins, getAllUsers } from '@/shared/services/userService';
import { getAllHistories } from '@/shared/services/historyService';
import {
  HOME_FEED_CACHE_TTL_MS,
  dedupeInFlight,
  isCacheFresh,
} from '@/shared/utils/cacheManager';
import {
  safeLocalStorageGet,
  safeLocalStorageRemove,
  safeLocalStorageSet,
} from '@/shared/utils/storageUtils';
import { recordCacheHit } from '@/shared/services/telemetryTracker';

const STORAGE_KEY = 'nedu_home_feed_v1';
const LEADERBOARD_LIMIT = 15;
const RECENT_RECORDS_LIMIT = 100;

let memoryCache = null;

const isValidFeedPayload = (data) =>
  Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray(data.leaderboard) &&
      Array.isArray(data.recentRecords)
  );

/**
 * Synchronously reads fresh cached home feed (within 6 hours) from memory or localStorage.
 * Lets Home components render immediately without a loading spinner.
 */
export const readCachedHomeFeed = () => {
  if (memoryCache && isCacheFresh(memoryCache.fetchedAt, HOME_FEED_CACHE_TTL_MS)) {
    return memoryCache;
  }

  const raw = safeLocalStorageGet(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (
      isValidFeedPayload(parsed) &&
      isCacheFresh(parsed.fetchedAt, HOME_FEED_CACHE_TTL_MS)
    ) {
      memoryCache = parsed;
      return parsed;
    }
  } catch {
    safeLocalStorageRemove(STORAGE_KEY);
  }

  return null;
};

const writeCachedHomeFeed = (feed) => {
  const payload = {
    fetchedAt: Date.now(),
    generatedAt: feed.generatedAt || new Date().toISOString(),
    leaderboard: feed.leaderboard || [],
    recentRecords: feed.recentRecords || [],
  };
  memoryCache = payload;
  safeLocalStorageSet(STORAGE_KEY, JSON.stringify(payload));
  return payload;
};

export const clearHomeFeedCache = () => {
  memoryCache = null;
  safeLocalStorageRemove(STORAGE_KEY);
};

const fetchFromApi = async () => {
  const res = await fetch('/api/home-feed', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`home-feed API returned HTTP ${res.status}`);
  }
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('home-feed API returned non-JSON response');
  }
  const json = await res.json();
  if (!json?.ok || !isValidFeedPayload(json)) {
    throw new Error('Invalid home-feed payload');
  }
  return {
    generatedAt: json.generatedAt,
    leaderboard: json.leaderboard,
    recentRecords: json.recentRecords,
  };
};

const fetchFromFirestoreFallback = async () => {
  const [topUsers, historiesMap, usersList] = await Promise.all([
    getTopUsersByCoins(LEADERBOARD_LIMIT),
    getAllHistories(),
    getAllUsers(),
  ]);

  const userMap = {};
  (usersList || []).forEach((u) => {
    const displayName = u.name || u.username;
    if (u.id) userMap[u.id] = displayName;
    if (u.username) userMap[u.username] = displayName;
  });

  const allRecords = [];
  Object.entries(historiesMap || {}).forEach(([userId, practices]) => {
    const studentName = userMap[userId] || userId || 'Học sinh';

    Object.values(practices || {}).forEach((item) => {
      if (item && item.lastAccessed) {
        allRecords.push({
          key: `${userId}-${item.id}-${item.lastAccessed}`,
          userId,
          practiceId: item.id,
          practiceType: item.type,
          studentName,
          practiceName: item.name || item.id || 'Bài luyện tập',
          score: typeof item.completion === 'number' ? item.completion : 0,
          lastAccessed: item.lastAccessed,
        });
      }
    });
  });

  allRecords.sort((a, b) => new Date(b.lastAccessed) - new Date(a.lastAccessed));

  return {
    generatedAt: new Date().toISOString(),
    leaderboard: (topUsers || []).map(({ id, name, personal_coins, level, title }) => ({
      id,
      name,
      personal_coins: Number(personal_coins) || 0,
      level,
      title,
    })),
    recentRecords: allRecords.slice(0, RECENT_RECORDS_LIMIT),
  };
};

/**
 * Fetches Home feed (Hall of Fame + Recent Practice Records).
 * - Uses a 6-hour localStorage cache on each device.
 * - When cache expires, fetches from CDN-cached `/api/home-feed` (falling back to Firestore in local dev).
 * - Deduplicates simultaneous calls from HallOfFame and RecentPracticeRecords.
 */
export const getHomeFeed = async (forceRefresh = false) => {
  if (!forceRefresh) {
    const cached = readCachedHomeFeed();
    if (cached) {
      recordCacheHit('history', 20, 'home_feed:local');
      return cached;
    }
  }

  return dedupeInFlight('home-feed', async () => {
    try {
      const apiData = await fetchFromApi();
      recordCacheHit('history', 20, 'home_feed:cdn');
      return writeCachedHomeFeed(apiData);
    } catch (apiErr) {
      console.warn('home-feed API unavailable, falling back to Firestore:', apiErr.message);
      const fallbackData = await fetchFromFirestoreFallback();
      return writeCachedHomeFeed(fallbackData);
    }
  });
};
