import crypto from 'node:crypto';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const ALLOWED_COLLECTIONS = new Set([
  'flashcards',
  'exams',
  'quizzes',
  'readings',
  'repairs',
  'speaks',
  'phonetics',
  'defenses',
  'chem_quiz',
  'chem_reaction',
  'other_quizzes',
  'documents',
  'content_tags',
  'users',
]);

const MAX_ITEMS_PER_REQUEST = 200;

const sha256 = (val) => crypto.createHash('sha256').update(String(val)).digest();

const isAuthorized = (req) => {
  const expectedToken = process.env.ADMIN_IMPORT_TOKEN;
  if (!expectedToken) {
    throw new Error('Missing ADMIN_IMPORT_TOKEN environment variable on server');
  }

  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const match = String(authHeader).match(/^Bearer\s+(.+)$/i);
  if (!match) return false;

  const providedToken = match[1].trim();
  if (!providedToken) return false;

  return crypto.timingSafeEqual(sha256(providedToken), sha256(expectedToken));
};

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

const parseRequestBody = async (req) => {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body);
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  try {
    if (!isAuthorized(req)) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }

  let body;
  try {
    body = await parseRequestBody(req);
  } catch {
    return res.status(400).json({ ok: false, error: 'Invalid JSON request body' });
  }

  const collectionName = typeof body?.collection === 'string' && body.collection.trim()
    ? body.collection.trim()
    : 'flashcards';

  if (!ALLOWED_COLLECTIONS.has(collectionName)) {
    return res.status(400).json({
      ok: false,
      error: `Unsupported collection "${collectionName}"`,
    });
  }

  const overwrite = Boolean(body?.overwrite);
  const items = Array.isArray(body?.items) ? body.items : null;

  if (!items || items.length === 0) {
    return res.status(400).json({
      ok: false,
      error: '"items" must be a non-empty array',
    });
  }

  if (items.length > MAX_ITEMS_PER_REQUEST) {
    return res.status(400).json({
      ok: false,
      error: `Maximum ${MAX_ITEMS_PER_REQUEST} items per request`,
    });
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error('Firebase Admin init failed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  const summary = {
    total: items.length,
    created: 0,
    overwritten: 0,
    skipped: 0,
    errors: 0,
  };
  const results = [];
  const nowIso = new Date().toISOString();

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      summary.errors += 1;
      results.push({ index: i, status: 'error', message: 'Item must be an object' });
      continue;
    }

    const docId = typeof item.id === 'string' ? item.id.trim() : '';
    if (!docId || docId.includes('/')) {
      summary.errors += 1;
      results.push({ index: i, id: item.id ?? null, status: 'error', message: 'Invalid or missing "id"' });
      continue;
    }

    try {
      const docRef = db.collection(collectionName).doc(docId);
      const existingSnap = await docRef.get();

      if (existingSnap.exists && !overwrite) {
        summary.skipped += 1;
        results.push({ index: i, id: docId, status: 'skipped', message: 'Already exists' });
        continue;
      }

      const payload = {
        ...item,
        id: docId,
        updatedAt: nowIso,
        ...(existingSnap.exists ? {} : { createdAt: item.createdAt || nowIso }),
      };

      await docRef.set(payload);

      if (existingSnap.exists) {
        summary.overwritten += 1;
        results.push({ index: i, id: docId, status: 'overwritten' });
      } else {
        summary.created += 1;
        results.push({ index: i, id: docId, status: 'created' });
      }
    } catch (err) {
      summary.errors += 1;
      results.push({ index: i, id: docId, status: 'error', message: err.message });
    }
  }

  return res.status(200).json({
    ok: true,
    collection: collectionName,
    overwrite,
    summary,
    results,
  });
}
