import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { recordServerTelemetry } from '../src/shared/services/serverTelemetryHelper.js';

const LEADERBOARD_LIMIT = 15;
const RECENT_RECORDS_LIMIT = 100;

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

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error('Firebase Admin init failed in home-feed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  try {
    const [usersSnap, historySnap] = await Promise.all([
      db.collection('users').select('name', 'username', 'personal_coins', 'level', 'title', 'role').get(),
      db.collection('history').get(),
    ]);

    await recordServerTelemetry(db, {
      route: '/api/home-feed',
      ops: [
        { collection: 'users', reads: Math.max(1, usersSnap.size), calls: 1 },
        { collection: 'history', reads: Math.max(1, historySnap.size), calls: 1 },
      ],
    });

    const userMap = {};
    const users = [];

    usersSnap.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const displayName = data.name || data.username || docSnap.id;
      userMap[docSnap.id] = displayName;
      if (data.username) {
        userMap[data.username] = displayName;
      }
      users.push({
        id: docSnap.id,
        name: data.name || data.username || 'Unknown Scholar',
        personal_coins: Number(data.personal_coins) || 0,
        level: data.level,
        title: data.title,
        role: data.role,
      });
    });

    const leaderboard = users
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
      const studentName = userMap[userId] || userId || 'Học sinh';

      Object.values(practices).forEach((item) => {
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
    const recentRecords = allRecords.slice(0, RECENT_RECORDS_LIMIT);

    // Cache on Vercel Edge CDN (1h fresh, 6h stale-while-revalidate) so all users share 1 Firestore read cycle
    res.setHeader(
      'Cache-Control',
      'public, max-age=300, s-maxage=3600, stale-while-revalidate=21600'
    );

    return res.status(200).json({
      ok: true,
      generatedAt: new Date().toISOString(),
      leaderboard,
      recentRecords,
    });
  } catch (err) {
    console.error('Failed to build home-feed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load home feed' });
  }
}
