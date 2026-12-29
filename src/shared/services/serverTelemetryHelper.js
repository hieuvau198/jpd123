import { FieldValue } from 'firebase-admin/firestore';
import {
  IGNORED_TELEMETRY_COLLECTIONS,
  TELEMETRY_DAILY_COLLECTION,
  getVietnamDateKey,
  getVietnamHourKey,
  sanitizeFirestoreKey,
} from './telemetryCatalog.js';

const clamp = (val, max = 100000) => {
  const n = Math.floor(Number(val) || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(n, max);
};

/**
 * Records server-side Firestore operations (e.g. from /api/catalog, /api/home-feed,
 * /api/vocab-index, /api/admin-import) into the daily telemetry rollup document
 * using 1 single atomic merge write (0 reads).
 *
 * Fire-and-forget safe: never throws.
 */
export const recordServerTelemetry = async (
  db,
  {
    route = '/api/unknown',
    ops = [], // Array of { collection, reads, writes, deletes, calls }
  } = {}
) => {
  try {
    if (!db || !Array.isArray(ops) || ops.length === 0) return;

    let totalReads = 0;
    let totalWrites = 0;
    let totalDeletes = 0;
    let totalCalls = 0;
    const byCollection = {};

    for (const item of ops) {
      if (!item || !item.collection) continue;
      const col = sanitizeFirestoreKey(item.collection, 48);
      if (IGNORED_TELEMETRY_COLLECTIONS.has(col)) continue;

      const r = clamp(item.reads);
      const w = clamp(item.writes);
      const d = clamp(item.deletes);
      const q = clamp(item.calls || (r + w + d > 0 ? 1 : 0));
      if (r + w + d === 0) continue;

      totalReads += r;
      totalWrites += w;
      totalDeletes += d;
      totalCalls += q;

      if (!byCollection[col]) {
        byCollection[col] = { r: 0, w: 0, d: 0, q: 0 };
      }
      byCollection[col].r += r;
      byCollection[col].w += w;
      byCollection[col].d += d;
      byCollection[col].q += q;
    }

    if (totalReads + totalWrites + totalDeletes === 0) return;

    const now = new Date();
    const dateKey = getVietnamDateKey(now);
    const hourKey = getVietnamHourKey(now);
    const safeRoute = sanitizeFirestoreKey(route, 64);

    const byCollectionPatch = {};
    Object.entries(byCollection).forEach(([col, v]) => {
      byCollectionPatch[col] = {};
      if (v.r) byCollectionPatch[col].r = FieldValue.increment(v.r);
      if (v.w) byCollectionPatch[col].w = FieldValue.increment(v.w);
      if (v.d) byCollectionPatch[col].d = FieldValue.increment(v.d);
      if (v.q) byCollectionPatch[col].q = FieldValue.increment(v.q);
    });

    const totalsPatch = {
      flushes: FieldValue.increment(1),
    };
    if (totalReads) {
      totalsPatch.reads = FieldValue.increment(totalReads);
      totalsPatch.serverReads = FieldValue.increment(totalReads);
    }
    if (totalWrites) {
      totalsPatch.writes = FieldValue.increment(totalWrites);
      totalsPatch.serverWrites = FieldValue.increment(totalWrites);
    }
    if (totalDeletes) {
      totalsPatch.deletes = FieldValue.increment(totalDeletes);
      totalsPatch.serverDeletes = FieldValue.increment(totalDeletes);
    }
    if (totalCalls) {
      totalsPatch.calls = FieldValue.increment(totalCalls);
    }

    const hourPatch = {};
    if (totalReads) hourPatch.r = FieldValue.increment(totalReads);
    if (totalWrites) hourPatch.w = FieldValue.increment(totalWrites);
    if (totalDeletes) hourPatch.d = FieldValue.increment(totalDeletes);

    const routePatch = {};
    if (totalReads) routePatch.r = FieldValue.increment(totalReads);
    if (totalWrites) routePatch.w = FieldValue.increment(totalWrites);
    if (totalDeletes) routePatch.d = FieldValue.increment(totalDeletes);

    const rolePatch = {};
    if (totalReads) rolePatch.r = FieldValue.increment(totalReads);
    if (totalWrites) rolePatch.w = FieldValue.increment(totalWrites);
    if (totalDeletes) rolePatch.d = FieldValue.increment(totalDeletes);

    await db
      .collection(TELEMETRY_DAILY_COLLECTION)
      .doc(dateKey)
      .set(
        {
          date: dateKey,
          updatedAt: now.toISOString(),
          totals: totalsPatch,
          byHour: { [hourKey]: hourPatch },
          byCollection: byCollectionPatch,
          byRoute: { [safeRoute]: routePatch },
          byRole: { Server: rolePatch },
        },
        { merge: true }
      );
  } catch (err) {
    console.warn('Server telemetry write skipped:', err?.message || err);
  }
};
