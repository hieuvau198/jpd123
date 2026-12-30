import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { recordServerTelemetry } from '../src/shared/services/serverTelemetryHelper.js';
import {
  SYSTEM_CACHE_COLLECTION,
  readFirestoreDocCache,
  readRamCache,
  writeFirestoreDocCache,
  writeRamCache,
} from '../src/shared/services/serverCacheHelper.js';

const LEADERBOARD_LIMIT = 15;
const LEADERBOARD_FETCH_LIMIT = 35; // Buffer for Admin/Teacher accounts filtered out
const RECENT_RECORDS_LIMIT = 100;
const HOME_FEED_CACHE_KEY = 'home_feed';
const HOME_FEED_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const parseServiceAccount = () => {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) {
    throw new Error('Missing FIREBASE_SERVICE_ACCOUNT environment variable on server');
  }

  let text = raw.trim();
  if (!text.startsWith('{')) {
    try {
      text = Buffer.from(text, 'base64').toString('utf8');
    } catch {
      // Fall through to JSON.parse for clearer error message
    }
  }

  const parsed = JSON.parse(text);
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
};

const getDb = () => {
  const app = getApps().length
    ? getApp()
    : initializeApp({ credential: cert(parseServiceAccount()) });
  return getFirestore(app);
};

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const parsedUrl = (() => {
    try {
      return new URL(req.url || '', 'http://localhost');
    } catch {
      return null;
    }
  })();
  const isForceRefresh =
    req.query?.refresh === '1' || parsedUrl?.searchParams.get('refresh') === '1';

  const setCacheHeader = () => {
    res.setHeader(
      'Cache-Control',
      isForceRefresh
        ? 'no-store'
        : 'public, max-age=600, s-maxage=21600, stale-while-revalidate=43200'
    );
  };

  // Tier 1: Warm-instance RAM cache (0 Firestore reads)
  if (!isForceRefresh) {
    const ramHit = readRamCache(HOME_FEED_CACHE_KEY, HOME_FEED_CACHE_TTL_MS);
    if (ramHit) {
      setCacheHeader();
      return res.status(200).json(ramHit);
    }
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error('Firebase Admin init failed in home-feed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  try {
    // Tier 2: Single-doc Firestore materialized cache (1 read instead of 450+ reads!)
    if (!isForceRefresh) {
      const docCache = await readFirestoreDocCache(db, HOME_FEED_CACHE_KEY, HOME_FEED_CACHE_TTL_MS);
      if (docCache.hit && docCache.data) {
        writeRamCache(HOME_FEED_CACHE_KEY, docCache.data, docCache.cachedAt);
        await recordServerTelemetry(db, {
          route: '/api/home-feed',
          ops: [{ collection: SYSTEM_CACHE_COLLECTION, reads: docCache.reads, calls: 1 }],
        });
        setCacheHeader();
        return res.status(200).json(docCache.data);
      }
    }

    // Tier 3: Rebuild from source collections (runs at most once every 6 hours globally)
    // Fetch only top users by coins instead of scanning the entire users collection
    const [topUsersSnap, historySnap] = await Promise.all([
      db
        .collection('users')
        .orderBy('personal_coins', 'desc')
        .limit(LEADERBOARD_FETCH_LIMIT)
        .select('name', 'username', 'personal_coins', 'level', 'title', 'role')
        .get(),
      db.collection('history').get(),
    ]);

    const userMap = {};
    const topUsers = [];

    topUsersSnap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const displayName = data.name || data.username || docSnap.id;
      userMap[docSnap.id] = displayName;
      if (data.username) {
        userMap[data.username] = displayName;
      }
      topUsers.push({
        id: docSnap.id,
        name: data.name || data.username || 'Unknown Scholar',
        personal_coins: Number(data.personal_coins) || 0,
        level: data.level,
        title: data.title,
        role: data.role,
      });
    });

    const leaderboard = topUsers
      .filter((u) => u.role !== 'Admin' && u.role !== 'Teacher')
      .sort((a, b) => (b.personal_coins || 0) - (a.personal_coins || 0))
      .slice(0, LEADERBOARD_LIMIT)
      .map(({ id, name, personal_coins, level, title }) => ({
        id,
        name,
        personal_coins,
        level,
        title,
      }));

    const allRecords = [];
    historySnap.forEach((docSnap) => {
      const userId = docSnap.id;
      const practices = docSnap.data()?.practices || {};

      Object.values(practices).forEach((item) => {
        if (item && item.lastAccessed) {
          allRecords.push({
            key: `${userId}-${item.id}-${item.lastAccessed}`,
            userId,
            practiceId: item.id,
            practiceType: item.type,
            practiceName: item.name || item.id || 'Bài luyện tập',
            score: typeof item.completion === 'number' ? item.completion : 0,
            lastAccessed: item.lastAccessed,
          });
        }
      });
    });

    allRecords.sort((a, b) => new Date(b.lastAccessed) - new Date(a.lastAccessed));
    const topRecentRaw = allRecords.slice(0, RECENT_RECORDS_LIMIT);

    // Resolve names only for unique userIds appearing in the top 100 recent records that aren't in userMap yet
    const missingUserIds = [
      ...new Set(
        topRecentRaw
          .map((r) => String(r.userId || '').trim())
          .filter((uid) => uid && !uid.includes('/') && !userMap[uid])
      ),
    ];

    let extraUserReads = 0;
    if (missingUserIds.length > 0) {
      const refs = missingUserIds.map((uid) => db.collection('users').doc(uid));
      const extraSnaps = await db.getAll(...refs);
      extraUserReads = extraSnaps.length;
      extraSnaps.forEach((snap) => {
        if (snap.exists) {
          const data = snap.data() || {};
          const displayName = data.name || data.username || snap.id;
          userMap[snap.id] = displayName;
          if (data.username) userMap[data.username] = displayName;
        }
      });
    }

    const recentRecords = topRecentRaw.map((item) => ({
      ...item,
      studentName: userMap[item.userId] || item.userId || 'Học sinh',
    }));

    const responsePayload = {
      ok: true,
      generatedAt: new Date().toISOString(),
      leaderboard,
      recentRecords,
    };

    writeRamCache(HOME_FEED_CACHE_KEY, responsePayload);
    const cacheWritten = await writeFirestoreDocCache(db, HOME_FEED_CACHE_KEY, responsePayload);

    await recordServerTelemetry(db, {
      route: '/api/home-feed',
      ops: [
        {
          collection: 'users',
          reads: Math.max(1, topUsersSnap.size) + extraUserReads,
          calls: extraUserReads > 0 ? 2 : 1,
        },
        { collection: 'history', reads: Math.max(1, historySnap.size), calls: 1 },
        ...(cacheWritten
          ? [{ collection: SYSTEM_CACHE_COLLECTION, writes: 1, calls: 1 }]
          : []),
      ],
    });

    setCacheHeader();
    return res.status(200).json(responsePayload);
  } catch (err) {
    console.error('Failed to build home-feed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load home feed' });
  }
}
