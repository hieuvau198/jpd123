/**
 * Transparent instrumented wrapper for `firebase/firestore`.
 *
 * Resolved automatically for all `src/` modules via Vite plugin `firestoreTelemetryPlugin`
 * in `vite.config.js`. Keeps all native Firestore Reference / Query objects untouched
 * (using a WeakMap to associate collection metadata) so internal SDK type checks
 * remain 100% intact.
 */

import * as raw from 'firebase/firestore';
import { recordFirestoreOp } from './telemetryTracker';

export * from 'firebase/firestore';

const refMetaMap = new WeakMap();

const extractTopCollection = (path) => {
  if (!path || typeof path !== 'string') return 'unknown';
  const segments = path.split('/').filter(Boolean);
  return segments[0] || 'unknown';
};

const getMeta = (target) => {
  if (!target || typeof target !== 'object') {
    return { collection: 'unknown', docId: null };
  }
  const mapped = refMetaMap.get(target);
  if (mapped) return mapped;

  if (typeof target.path === 'string' && target.path) {
    const segments = target.path.split('/').filter(Boolean);
    const col = segments[0] || 'unknown';
    const docId = segments.length >= 2 ? segments[segments.length - 1] : null;
    return { collection: col, docId };
  }

  // Fallback for unwrapped Query objects
  const qSegments = target?._query?.path?.segments;
  if (Array.isArray(qSegments) && qSegments.length > 0) {
    return { collection: String(qSegments[0]), docId: null };
  }
  const groupId = target?._query?.collectionGroup;
  if (groupId) {
    return { collection: String(groupId), docId: null };
  }

  return { collection: 'unknown', docId: null };
};

export const collection = (...args) => {
  const ref = raw.collection(...args);
  try {
    refMetaMap.set(ref, {
      collection: extractTopCollection(ref?.path),
      docId: null,
    });
  } catch {
    // Ignore
  }
  return ref;
};

export const collectionGroup = (...args) => {
  const q = raw.collectionGroup(...args);
  try {
    const colId = typeof args[1] === 'string' ? args[1] : 'group';
    refMetaMap.set(q, { collection: colId, docId: null });
  } catch {
    // Ignore
  }
  return q;
};

export const doc = (...args) => {
  const ref = raw.doc(...args);
  try {
    refMetaMap.set(ref, {
      collection: extractTopCollection(ref?.path),
      docId: ref?.id || null,
    });
  } catch {
    // Ignore
  }
  return ref;
};

export const query = (target, ...constraints) => {
  const q = raw.query(target, ...constraints);
  try {
    const meta = getMeta(target);
    refMetaMap.set(q, { collection: meta.collection, docId: null });
  } catch {
    // Ignore
  }
  return q;
};

export const getDoc = async (reference) => {
  const snap = await raw.getDoc(reference);
  try {
    const meta = getMeta(reference);
    const fromCache = Boolean(snap?.metadata?.fromCache);
    recordFirestoreOp({
      op: fromCache ? 'sdk_cache' : 'read',
      collection: meta.collection,
      count: 1,
      calls: 1,
      docId: meta.docId || snap?.id || null,
      method: fromCache ? 'getDoc(cache)' : 'getDoc',
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const getDocFromServer = async (reference) => {
  const snap = await raw.getDocFromServer(reference);
  try {
    const meta = getMeta(reference);
    recordFirestoreOp({
      op: 'read',
      collection: meta.collection,
      count: 1,
      calls: 1,
      docId: meta.docId || snap?.id || null,
      method: 'getDocFromServer',
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const getDocFromCache = async (reference) => {
  const snap = await raw.getDocFromCache(reference);
  try {
    const meta = getMeta(reference);
    recordFirestoreOp({
      op: 'sdk_cache',
      collection: meta.collection,
      count: 1,
      calls: 0,
      docId: meta.docId || snap?.id || null,
      method: 'getDocFromCache',
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const getDocs = async (targetQuery) => {
  const snap = await raw.getDocs(targetQuery);
  try {
    const meta = getMeta(targetQuery);
    const size = typeof snap?.size === 'number' ? snap.size : 0;
    const fromCache = Boolean(snap?.metadata?.fromCache);
    // Firestore bills minimum 1 read even for empty query results when hitting server
    const billed = Math.max(1, size);
    recordFirestoreOp({
      op: fromCache ? 'sdk_cache' : 'read',
      collection: meta.collection,
      count: billed,
      calls: 1,
      docId: size === 1 ? snap.docs?.[0]?.id || null : null,
      method: fromCache ? `getDocs(cache:${size})` : `getDocs(${size})`,
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const getDocsFromServer = async (targetQuery) => {
  const snap = await raw.getDocsFromServer(targetQuery);
  try {
    const meta = getMeta(targetQuery);
    const size = typeof snap?.size === 'number' ? snap.size : 0;
    recordFirestoreOp({
      op: 'read',
      collection: meta.collection,
      count: Math.max(1, size),
      calls: 1,
      method: `getDocsFromServer(${size})`,
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const getDocsFromCache = async (targetQuery) => {
  const snap = await raw.getDocsFromCache(targetQuery);
  try {
    const meta = getMeta(targetQuery);
    const size = typeof snap?.size === 'number' ? snap.size : 0;
    recordFirestoreOp({
      op: 'sdk_cache',
      collection: meta.collection,
      count: Math.max(1, size),
      calls: 0,
      method: `getDocsFromCache(${size})`,
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const getCountFromServer = async (targetQuery) => {
  const snap = await raw.getCountFromServer(targetQuery);
  try {
    const meta = getMeta(targetQuery);
    const countVal = Number(snap?.data?.()?.count) || 0;
    // Firestore aggregation bills 1 read per 1,000 index entries matched (min 1)
    const billed = Math.max(1, Math.ceil(countVal / 1000));
    recordFirestoreOp({
      op: 'read',
      collection: meta.collection,
      count: billed,
      calls: 1,
      method: `count(${countVal})`,
    });
  } catch {
    // Ignore
  }
  return snap;
};

export const setDoc = async (reference, ...rest) => {
  const result = await raw.setDoc(reference, ...rest);
  try {
    const meta = getMeta(reference);
    recordFirestoreOp({
      op: 'write',
      collection: meta.collection,
      count: 1,
      calls: 1,
      docId: meta.docId,
      method: 'setDoc',
    });
  } catch {
    // Ignore
  }
  return result;
};

export const updateDoc = async (reference, ...rest) => {
  const result = await raw.updateDoc(reference, ...rest);
  try {
    const meta = getMeta(reference);
    recordFirestoreOp({
      op: 'write',
      collection: meta.collection,
      count: 1,
      calls: 1,
      docId: meta.docId,
      method: 'updateDoc',
    });
  } catch {
    // Ignore
  }
  return result;
};

export const addDoc = async (reference, data) => {
  const docRef = await raw.addDoc(reference, data);
  try {
    const meta = getMeta(reference);
    refMetaMap.set(docRef, {
      collection: meta.collection,
      docId: docRef?.id || null,
    });
    recordFirestoreOp({
      op: 'write',
      collection: meta.collection,
      count: 1,
      calls: 1,
      docId: docRef?.id || null,
      method: 'addDoc',
    });
  } catch {
    // Ignore
  }
  return docRef;
};

export const deleteDoc = async (reference) => {
  const result = await raw.deleteDoc(reference);
  try {
    const meta = getMeta(reference);
    recordFirestoreOp({
      op: 'delete',
      collection: meta.collection,
      count: 1,
      calls: 1,
      docId: meta.docId,
      method: 'deleteDoc',
    });
  } catch {
    // Ignore
  }
  return result;
};

export const writeBatch = (firestore) => {
  const realBatch = raw.writeBatch(firestore);
  const queuedOps = [];

  const wrappedBatch = {
    set(reference, ...rest) {
      realBatch.set(reference, ...rest);
      const meta = getMeta(reference);
      queuedOps.push({ op: 'write', collection: meta.collection, docId: meta.docId });
      return wrappedBatch;
    },
    update(reference, ...rest) {
      realBatch.update(reference, ...rest);
      const meta = getMeta(reference);
      queuedOps.push({ op: 'write', collection: meta.collection, docId: meta.docId });
      return wrappedBatch;
    },
    delete(reference) {
      realBatch.delete(reference);
      const meta = getMeta(reference);
      queuedOps.push({ op: 'delete', collection: meta.collection, docId: meta.docId });
      return wrappedBatch;
    },
    async commit() {
      const res = await realBatch.commit();
      try {
        // Aggregate by collection & op so a 100-item batch records cleanly
        const grouped = {};
        queuedOps.forEach((item) => {
          const key = `${item.op}:${item.collection}`;
          if (!grouped[key]) {
            grouped[key] = { op: item.op, collection: item.collection, count: 0 };
          }
          grouped[key].count += 1;
        });
        Object.values(grouped).forEach((entry) => {
          recordFirestoreOp({
            op: entry.op,
            collection: entry.collection,
            count: entry.count,
            calls: 1,
            method: `batch.${entry.op}(${entry.count})`,
          });
        });
      } catch {
        // Ignore
      }
      queuedOps.length = 0;
      return res;
    },
  };

  return wrappedBatch;
};

export const runTransaction = async (firestore, updateFunction, options) => {
  let finalWrites = [];

  const result = await raw.runTransaction(
    firestore,
    async (tx) => {
      const attemptWrites = [];
      const wrappedTx = {
        async get(reference) {
          const snap = await tx.get(reference);
          try {
            const meta = getMeta(reference);
            recordFirestoreOp({
              op: 'read',
              collection: meta.collection,
              count: 1,
              calls: 1,
              docId: meta.docId,
              method: 'tx.get',
            });
          } catch {
            // Ignore
          }
          return snap;
        },
        set(reference, ...rest) {
          tx.set(reference, ...rest);
          const meta = getMeta(reference);
          attemptWrites.push({ op: 'write', collection: meta.collection, docId: meta.docId });
          return wrappedTx;
        },
        update(reference, ...rest) {
          tx.update(reference, ...rest);
          const meta = getMeta(reference);
          attemptWrites.push({ op: 'write', collection: meta.collection, docId: meta.docId });
          return wrappedTx;
        },
        delete(reference) {
          tx.delete(reference);
          const meta = getMeta(reference);
          attemptWrites.push({ op: 'delete', collection: meta.collection, docId: meta.docId });
          return wrappedTx;
        },
      };

      const res = await updateFunction(wrappedTx);
      finalWrites = attemptWrites;
      return res;
    },
    options
  );

  try {
    finalWrites.forEach((item) => {
      recordFirestoreOp({
        op: item.op,
        collection: item.collection,
        count: 1,
        calls: 1,
        docId: item.docId,
        method: `tx.${item.op}`,
      });
    });
  } catch {
    // Ignore
  }

  return result;
};

export const onSnapshot = (reference, ...args) => {
  const meta = getMeta(reference);
  const wrappedArgs = args.map((arg) => {
    if (typeof arg === 'function') {
      return (snap) => {
        try {
          const fromCache = Boolean(snap?.metadata?.fromCache);
          const count =
            typeof snap?.docChanges === 'function'
              ? Math.max(1, snap.docChanges().length)
              : 1;
          recordFirestoreOp({
            op: fromCache ? 'sdk_cache' : 'read',
            collection: meta.collection,
            count,
            calls: 1,
            docId: meta.docId,
            method: fromCache ? 'onSnapshot(cache)' : 'onSnapshot',
          });
        } catch {
          // Ignore
        }
        return arg(snap);
      };
    }
    return arg;
  });
  return raw.onSnapshot(reference, ...wrappedArgs);
};
