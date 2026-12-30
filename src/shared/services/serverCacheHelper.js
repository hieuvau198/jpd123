/**
 * Lightweight 2-tier server cache (warm-instance RAM + single Firestore doc in `system_cache`)
 * for Vercel serverless endpoints (`/api/catalog`, `/api/home-feed`).
 *
 * Why:
 * - Vercel Edge CDN caches per-region and purges on every deploy.
 * - Without a single-doc Firestore cache, every Edge miss triggers a full collection scan
 *   (368 exams / 398 flashcards / 244 quizzes / 345 users + 102 history = 400-1000+ reads!).
 * - With `system_cache/<docId>`, a cold-start or Edge miss costs only 1 Firestore read
 *   instead of hundreds of reads.
 */

export const SYSTEM_CACHE_COLLECTION = 'system_cache';
const MAX_CACHE_DOC_BYTES = 850 * 1024; // Safety margin under Firestore's 1 MiB document limit

const ramStore = new Map();

export const readRamCache = (key, ttlMs) => {
  const entry = ramStore.get(key);
  if (!entry) return null;
  if (Date.now() - entry.cachedAt >= ttlMs) {
    ramStore.delete(key);
    return null;
  }
  return entry.data;
};

export const writeRamCache = (key, data, cachedAt = Date.now()) => {
  ramStore.set(key, { data, cachedAt });
};

export const deleteRamCache = (key) => {
  ramStore.delete(key);
};

/**
 * Reads a materialized cache document from `system_cache/<docId>` if it exists and is fresher than `ttlMs`.
 * Always costs at most 1 Firestore read.
 */
export const readFirestoreDocCache = async (db, docId, ttlMs) => {
  try {
    const snap = await db.collection(SYSTEM_CACHE_COLLECTION).doc(docId).get();
    if (!snap.exists) return { hit: false, reads: 1, data: null };
    const raw = snap.data() || {};
    const cachedAt = Number(raw.cachedAtMs) || (raw.generatedAt ? Date.parse(raw.generatedAt) : 0);
    if (!cachedAt || Date.now() - cachedAt >= ttlMs) {
      return { hit: false, reads: 1, data: null };
    }
    return { hit: true, reads: 1, data: raw.payload ?? null, cachedAt };
  } catch (err) {
    console.warn(`Failed to read system_cache/${docId}:`, err?.message || err);
    return { hit: false, reads: 0, data: null };
  }
};

/**
 * Writes a materialized cache document to `system_cache/<docId>` (1 Firestore write)
 * if the serialized payload fits safely within Firestore's 1 MiB limit.
 */
export const writeFirestoreDocCache = async (db, docId, payload) => {
  try {
    const now = Date.now();
    const record = {
      cachedAtMs: now,
      generatedAt: new Date(now).toISOString(),
      payload,
    };
    const byteSize = Buffer.byteLength(JSON.stringify(record), 'utf8');
    if (byteSize > MAX_CACHE_DOC_BYTES) {
      console.warn(
        `Skipping system_cache/${docId} write: payload size ${byteSize} bytes exceeds safe limit`
      );
      return false;
    }
    await db.collection(SYSTEM_CACHE_COLLECTION).doc(docId).set(record);
    return true;
  } catch (err) {
    console.warn(`Failed to write system_cache/${docId}:`, err?.message || err);
    return false;
  }
};

/**
 * Invalidates one or more materialized cache documents in both RAM and Firestore.
 */
export const invalidateFirestoreDocCaches = async (db, docIds = []) => {
  const uniqueIds = [...new Set((Array.isArray(docIds) ? docIds : [docIds]).filter(Boolean))];
  if (uniqueIds.length === 0) return;

  uniqueIds.forEach((id) => ramStore.delete(id));

  await Promise.all(
    uniqueIds.map((id) =>
      db
        .collection(SYSTEM_CACHE_COLLECTION)
        .doc(id)
        .delete()
        .catch(() => {})
    )
  );
};
