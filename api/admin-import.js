import crypto from 'node:crypto';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  attachVocabSummary,
  buildVocabSummary,
} from '../src/shared/utils/vocabSummaryUtils.js';
import { recordServerTelemetry } from '../src/shared/services/serverTelemetryHelper.js';
import { invalidateFirestoreDocCaches } from '../src/shared/services/serverCacheHelper.js';

const getCatalogCacheDocIdsForCollection = (col) => {
  if (col === 'roadmaps') return ['catalog_roadmaps', 'catalog_roadmaps_full'];
  if (col === 'users') return ['home_feed'];
  return [`catalog_${col}`];
};

const ALLOWED_COLLECTIONS = new Set([
  'flashcards',
  'exams',
  'quizzes',
  'readings',
  'chem_quiz',
  'chem_reaction',
  'content_tags',
  'users',
  'courses',
  'classes',
  'subjects',
  'roadmaps',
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

  const action = typeof body?.action === 'string' && body.action.trim()
    ? body.action.trim().toLowerCase()
    : 'import';

  if (!['import', 'list', 'get', 'delete', 'rebuild_vocab_summary'].includes(action)) {
    return res.status(400).json({
      ok: false,
      error: `Unsupported action "${action}"`,
    });
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error('Firebase Admin init failed:', err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  if (action === 'list') {
    const allFields = Boolean(body?.allFields);
    const requestedFields = Array.isArray(body?.fields) && body.fields.length > 0
      ? body.fields.filter((f) => typeof f === 'string' && f.trim())
      : [
          'id',
          'title',
          'name',
          'grade',
          'subject',
          'groupId',
          'groupTitle',
          'tags',
          'type',
          'wordCount',
          'groupCount',
          'createdAt',
          'updatedAt',
        ];

    const colRef = db.collection(collectionName);
    const selectFields = requestedFields.filter((f) => f !== 'id');
    const snapshot = !allFields && selectFields.length > 0
      ? await colRef.select(...selectFields).get()
      : await colRef.get();
    const listItems = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() || {};
      if (allFields) {
        listItems.push({ ...data, id: docSnap.id });
        return;
      }
      const entry = { id: docSnap.id };
      for (const field of requestedFields) {
        if (field !== 'id' && data[field] !== undefined) {
          entry[field] = data[field];
        }
      }
      listItems.push(entry);
    });

    await recordServerTelemetry(db, {
      route: '/api/admin-import',
      ops: [{ collection: collectionName, reads: Math.max(1, listItems.length), calls: 1 }],
    });

    return res.status(200).json({
      ok: true,
      action: 'list',
      collection: collectionName,
      total: listItems.length,
      items: listItems,
    });
  }

  if (action === 'get') {
    const ids = Array.isArray(body?.ids)
      ? body.ids.map((id) => (typeof id === 'string' ? id.trim() : '')).filter((id) => id && !id.includes('/'))
      : [];
    if (ids.length === 0) {
      return res.status(400).json({ ok: false, error: '"ids" must be a non-empty array of valid document IDs' });
    }
    if (ids.length > 50) {
      return res.status(400).json({ ok: false, error: 'Maximum 50 ids per get request' });
    }

    const requestedFields = Array.isArray(body?.fields) && body.fields.length > 0
      ? body.fields.filter((f) => typeof f === 'string' && f.trim())
      : null;

    const refs = ids.map((id) => db.collection(collectionName).doc(id));
    const snaps = await db.getAll(...refs);
    const items = [];
    const missingIds = [];

    snaps.forEach((snap, idx) => {
      if (!snap.exists) {
        missingIds.push(ids[idx]);
        return;
      }
      const data = snap.data() || {};
      if (!requestedFields) {
        items.push({ ...data, id: snap.id });
        return;
      }
      const entry = { id: snap.id };
      for (const field of requestedFields) {
        if (field !== 'id' && data[field] !== undefined) {
          entry[field] = data[field];
        }
      }
      items.push(entry);
    });

    return res.status(200).json({
      ok: true,
      action: 'get',
      collection: collectionName,
      total: items.length,
      ...(missingIds.length > 0 ? { missingIds } : {}),
      items,
    });
  }

  if (action === 'rebuild_vocab_summary') {
    if (collectionName !== 'flashcards') {
      return res.status(400).json({
        ok: false,
        error: 'action "rebuild_vocab_summary" is only supported for collection "flashcards"',
      });
    }

    const force = Boolean(body?.force);
    const snapshot = await db.collection('flashcards').get();
    const pendingUpdates = [];
    let skipped = 0;

    snapshot.forEach((docSnap) => {
      const data = docSnap.data() || {};
      const hasValidSummary = Boolean(
        data.vocabSummary &&
          typeof data.vocabSummary.wordCount === 'number' &&
          Array.isArray(data.vocabSummary.words) &&
          typeof data.wordCount === 'number'
      );
      if (hasValidSummary && !force) {
        skipped += 1;
        return;
      }
      const vocabSummary = buildVocabSummary(data);
      pendingUpdates.push({
        ref: docSnap.ref,
        payload: {
          wordCount: vocabSummary.wordCount,
          groupCount: vocabSummary.groupCount,
          vocabSummary,
        },
      });
    });

    const BATCH_LIMIT = 400;
    for (let i = 0; i < pendingUpdates.length; i += BATCH_LIMIT) {
      const batch = db.batch();
      const slice = pendingUpdates.slice(i, i + BATCH_LIMIT);
      slice.forEach(({ ref, payload }) => {
        batch.set(ref, payload, { merge: true });
      });
      await batch.commit();
    }

    if (pendingUpdates.length > 0) {
      await invalidateFirestoreDocCaches(db, getCatalogCacheDocIdsForCollection('flashcards'));
    }

    return res.status(200).json({
      ok: true,
      action: 'rebuild_vocab_summary',
      collection: 'flashcards',
      totalScanned: snapshot.size,
      updated: pendingUpdates.length,
      skipped,
      force,
    });
  }

  if (action === 'delete') {
    const ids = Array.isArray(body?.ids) ? body.ids : null;
    if (!ids || ids.length === 0) {
      return res.status(400).json({
        ok: false,
        error: '"ids" must be a non-empty array',
      });
    }
    if (ids.length > MAX_ITEMS_PER_REQUEST) {
      return res.status(400).json({
        ok: false,
        error: `Maximum ${MAX_ITEMS_PER_REQUEST} ids per request`,
      });
    }

    const summary = {
      total: ids.length,
      deleted: 0,
      notFound: 0,
      errors: 0,
    };
    const results = [];

    for (let i = 0; i < ids.length; i += 1) {
      const rawId = ids[i];
      const docId = typeof rawId === 'string' ? rawId.trim() : '';
      if (!docId || docId.includes('/')) {
        summary.errors += 1;
        results.push({ index: i, id: rawId ?? null, status: 'error', message: 'Invalid or missing "id"' });
        continue;
      }

      try {
        const docRef = db.collection(collectionName).doc(docId);
        const existingSnap = await docRef.get();
        if (!existingSnap.exists) {
          summary.notFound += 1;
          results.push({ index: i, id: docId, status: 'not_found' });
          continue;
        }
        await docRef.delete();
        summary.deleted += 1;
        results.push({ index: i, id: docId, status: 'deleted' });
      } catch (err) {
        summary.errors += 1;
        results.push({ index: i, id: docId, status: 'error', message: err.message });
      }
    }

    if (summary.deleted > 0) {
      await invalidateFirestoreDocCaches(db, getCatalogCacheDocIdsForCollection(collectionName));
    }

    await recordServerTelemetry(db, {
      route: '/api/admin-import',
      ops: [
        {
          collection: collectionName,
          reads: summary.deleted + summary.notFound,
          deletes: summary.deleted,
          calls: Math.max(1, ids.length),
        },
      ],
    });

    return res.status(200).json({
      ok: true,
      action: 'delete',
      collection: collectionName,
      summary,
      results,
    });
  }

  const overwrite = Boolean(body?.overwrite);
  const merge = Boolean(body?.merge);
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

  const summary = {
    total: items.length,
    created: 0,
    overwritten: 0,
    skipped: 0,
    errors: 0,
  };
  const results = [];
  const nowIso = new Date().toISOString();

  // Validate items first and prepare batch existence check with db.getAll()
  const validEntries = [];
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

    validEntries.push({ index: i, docId, item, ref: db.collection(collectionName).doc(docId) });
  }

  if (validEntries.length > 0) {
    const existingSnaps = await db.getAll(...validEntries.map((e) => e.ref));
    const batch = db.batch();
    let pendingWrites = 0;

    validEntries.forEach((entry, idx) => {
      const { index, docId, item, ref } = entry;
      const existingSnap = existingSnaps[idx];

      if (existingSnap?.exists && !overwrite) {
        summary.skipped += 1;
        results.push({ index, id: docId, status: 'skipped', message: 'Already exists' });
        return;
      }

      const basePayload = {
        ...item,
        id: docId,
        updatedAt: nowIso,
        ...(existingSnap?.exists ? {} : { createdAt: item.createdAt || nowIso }),
      };

      // Precompute lightweight summary counts for exams to speed up catalog listing
      if (collectionName === 'exams' && Array.isArray(item.sections)) {
        basePayload.sectionCount = item.sections.length;
        basePayload.questionCount = item.sections.reduce(
          (acc, sec) => acc + (Array.isArray(sec?.questions) ? sec.questions.length : 0),
          0
        );
      }

      const shouldAttachSummary =
        collectionName === 'flashcards' &&
        (!(existingSnap?.exists && merge) ||
          Array.isArray(item.words) ||
          Array.isArray(item.questions));
      const payload = shouldAttachSummary ? attachVocabSummary(basePayload) : basePayload;

      if (existingSnap?.exists && merge) {
        batch.set(ref, payload, { merge: true });
      } else {
        batch.set(ref, payload);
      }
      pendingWrites += 1;

      if (existingSnap?.exists) {
        summary.overwritten += 1;
        results.push({ index, id: docId, status: 'overwritten' });
      } else {
        summary.created += 1;
        results.push({ index, id: docId, status: 'created' });
      }
    });

    if (pendingWrites > 0) {
      await batch.commit();
    }

    await recordServerTelemetry(db, {
      route: '/api/admin-import',
      ops: [
        {
          collection: collectionName,
          reads: validEntries.length,
          writes: pendingWrites,
          calls: pendingWrites > 0 ? 2 : 1,
        },
      ],
    });
  }

  results.sort((a, b) => a.index - b.index);

  return res.status(200).json({
    ok: true,
    collection: collectionName,
    overwrite,
    summary,
    results,
  });
}
