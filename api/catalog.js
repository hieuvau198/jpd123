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

const RAM_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const DOC_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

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

const normalizeTimestamp = (value) => {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (typeof value?.toDate === 'function') {
    return value.toDate().toISOString();
  }
  if (typeof value?._seconds === 'number') {
    return new Date(value._seconds * 1000).toISOString();
  }
  return undefined;
};

const pickBaseMetadata = (id, data, extra = {}) => {
  const entry = { id, ...extra };
  if (data.title !== undefined) entry.title = data.title;
  if (data.grade !== undefined) entry.grade = data.grade;
  if (data.subject !== undefined) entry.subject = data.subject;
  if (Array.isArray(data.tags)) entry.tags = data.tags;

  const createdAt = normalizeTimestamp(data.createdAt || data.created_at);
  const updatedAt = normalizeTimestamp(data.updatedAt);
  if (createdAt) entry.createdAt = createdAt;
  if (updatedAt) entry.updatedAt = updatedAt;
  return entry;
};

const CATALOG_CONFIGS = {
  exams: {
    select: [
      'title',
      'grade',
      'subject',
      'tags',
      'groupId',
      'groupTitle',
      'duration_minutes',
      'createdAt',
      'created_at',
      'updatedAt',
      'sections',
    ],
    mapDoc: (id, data) => {
      const sections = Array.isArray(data.sections) ? data.sections : [];
      const questionCount = sections.reduce(
        (acc, sec) => acc + (Array.isArray(sec?.questions) ? sec.questions.length : 0),
        0
      );
      const entry = pickBaseMetadata(id, data, {
        type: 'exam',
        questionCount,
        sectionCount: sections.length,
      });
      if (data.groupId !== undefined) entry.groupId = data.groupId;
      if (data.groupTitle !== undefined) entry.groupTitle = data.groupTitle;
      if (data.duration_minutes !== undefined) entry.duration_minutes = data.duration_minutes;
      return entry;
    },
  },
  flashcards: {
    select: [
      'title',
      'description',
      'grade',
      'subject',
      'tags',
      'type',
      'wordCount',
      'groupCount',
      'createdAt',
      'created_at',
      'updatedAt',
    ],
    mapDoc: (id, data) => {
      const entry = pickBaseMetadata(id, data, {
        type: data.type || 'flashcard',
      });
      if (typeof data.description === 'string' && data.description.trim()) {
        entry.description = data.description.trim();
      }
      if (typeof data.wordCount === 'number') entry.wordCount = data.wordCount;
      if (typeof data.groupCount === 'number') entry.groupCount = data.groupCount;
      return entry;
    },
  },
  quizzes: {
    select: ['title', 'shortTitle', 'grade', 'subject', 'tags', 'availableModes', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) => {
      const entry = pickBaseMetadata(id, data, {
        type: 'quiz',
      });
      if (data.shortTitle !== undefined) entry.shortTitle = data.shortTitle;
      if (Array.isArray(data.availableModes) && data.availableModes.length > 0) {
        entry.availableModes = data.availableModes;
      }
      return entry;
    },
  },
  readings: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'reading',
      }),
  },
  chem_quiz: {
    select: ['title', 'shortTitle', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) => {
      const entry = pickBaseMetadata(id, data, {
        type: 'chemistry',
      });
      if (data.shortTitle !== undefined) entry.shortTitle = data.shortTitle;
      return entry;
    },
  },
  chem_reaction: {
    select: ['title', 'shortTitle', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) => {
      const entry = pickBaseMetadata(id, data, {
        type: 'chemReaction',
      });
      if (data.shortTitle !== undefined) entry.shortTitle = data.shortTitle;
      return entry;
    },
  },
  roadmaps: {
    select: [
      'code',
      'title',
      'shortTitle',
      'description',
      'subject',
      'grade',
      'targetScore',
      'estimatedDuration',
      'tags',
      'status',
      'order',
      'isPublic',
      'nodes',
      'createdAt',
      'created_at',
      'updatedAt',
    ],
    mapDoc: (id, data) => {
      const countTree = (nodes = [], depth = 1) => {
        let nodeCount = 0;
        let taskCount = 0;
        let maxDepth = 0;
        if (!Array.isArray(nodes)) return { nodeCount, taskCount, maxDepth };
        nodes.forEach((node) => {
          if (!node || typeof node !== 'object') return;
          nodeCount += 1;
          if (depth > maxDepth) maxDepth = depth;
          if (Array.isArray(node.tasks)) taskCount += node.tasks.length;
          if (Array.isArray(node.children) && node.children.length > 0) {
            const sub = countTree(node.children, depth + 1);
            nodeCount += sub.nodeCount;
            taskCount += sub.taskCount;
            if (sub.maxDepth > maxDepth) maxDepth = sub.maxDepth;
          }
        });
        return { nodeCount, taskCount, maxDepth };
      };

      const stats = countTree(data.nodes || []);
      const entry = pickBaseMetadata(id, data, {
        type: 'roadmap',
        nodeCount: stats.nodeCount,
        taskCount: stats.taskCount,
        maxDepth: stats.maxDepth,
        phaseCount: Array.isArray(data.nodes) ? data.nodes.length : 0,
      });
      if (data.code !== undefined) entry.code = data.code;
      if (data.shortTitle !== undefined) entry.shortTitle = data.shortTitle;
      if (data.description !== undefined) entry.description = data.description;
      if (data.targetScore !== undefined) entry.targetScore = data.targetScore;
      if (data.estimatedDuration !== undefined) entry.estimatedDuration = data.estimatedDuration;
      if (data.status !== undefined) entry.status = data.status;
      if (data.order !== undefined) entry.order = Number(data.order) || 0;
      if (data.isPublic !== undefined) entry.isPublic = Boolean(data.isPublic);
      return entry;
    },
    postProcess: (items) =>
      items.sort((a, b) => {
        const orderDiff = (Number(a?.order) || 0) - (Number(b?.order) || 0);
        if (orderDiff !== 0) return orderDiff;
        return String(a?.title || a?.id || '').localeCompare(
          String(b?.title || b?.id || ''),
          'vi',
          { numeric: true, sensitivity: 'base' }
        );
      }),
  },
  content_tags: {
    select: null,
    mapDoc: (id, data) => ({
      id,
      tagKey: data.tagKey,
      name: data.name,
      dataType: data.dataType,
      grade: data.grade || '',
      order: Number(data.order) || 0,
    }),
    postProcess: (items) =>
      items.sort((a, b) => {
        const orderDiff = (Number(a?.order) || 0) - (Number(b?.order) || 0);
        if (orderDiff !== 0) return orderDiff;
        return String(a?.name || a?.id || '').localeCompare(
          String(b?.name || b?.id || ''),
          'vi',
          { numeric: true, sensitivity: 'base' }
        );
      }),
  },
  roadmaps_full: {
    collection: 'roadmaps',
    select: null,
    mapDoc: (id, data) => ({
      ...data,
      id,
      type: 'roadmap',
      createdAt: normalizeTimestamp(data.createdAt || data.created_at),
      updatedAt: normalizeTimestamp(data.updatedAt),
    }),
    postProcess: (items) =>
      items.sort((a, b) => {
        const orderDiff = (Number(a?.order) || 0) - (Number(b?.order) || 0);
        if (orderDiff !== 0) return orderDiff;
        return String(a?.title || a?.id || '').localeCompare(
          String(b?.title || b?.id || ''),
          'vi',
          { numeric: true, sensitivity: 'base' }
        );
      }),
  },
  courses: {
    select: [
      'name',
      'description',
      'grade',
      'status',
      'defaultTuition',
      'subjectId',
      'teacherId',
      'startDate',
      'endDate',
      'isPublicSchedule',
      'roadmapIds',
    ],
    mapDoc: (id, data) => ({
      id,
      name: data.name || '',
      description: data.description || '',
      grade: data.grade || 'Tự do',
      status: data.status || 'teaching',
      defaultTuition: Number(data.defaultTuition) || 0,
      subjectId: data.subjectId || '',
      teacherId: data.teacherId || '',
      startDate: data.startDate || '',
      endDate: data.endDate || '',
      isPublicSchedule: data.isPublicSchedule !== false,
      roadmapIds: Array.isArray(data.roadmapIds) ? data.roadmapIds : [],
    }),
    postProcess: (items) =>
      items.sort((a, b) =>
        String(a?.name || '').localeCompare(String(b?.name || ''), 'vi', {
          numeric: true,
          sensitivity: 'base',
        })
      ),
  },
  class_homework: {
    select: [
      'classId',
      'className',
      'courseId',
      'title',
      'targetType',
      'targetId',
      'targetMode',
      'dueDate',
      'minScore',
      'note',
    ],
    mapDoc: (id, data) => ({
      id,
      classId: String(data.classId || ''),
      className: String(data.className || ''),
      courseId: String(data.courseId || ''),
      title: String(data.title || ''),
      targetType: String(data.targetType || 'exam'),
      targetId: String(data.targetId || ''),
      targetMode: String(data.targetMode || ''),
      dueDate: String(data.dueDate || ''),
      minScore: Number(data.minScore) || 70,
      note: String(data.note || ''),
    }),
    postProcess: (items) =>
      items.sort((a, b) =>
        String(a?.dueDate || '9999-12-31').localeCompare(String(b?.dueDate || '9999-12-31'))
      ),
  },
};

const getRequestedType = (req) => {
  if (typeof req.query?.type === 'string' && req.query.type.trim()) {
    return req.query.type.trim();
  }
  try {
    const parsed = new URL(req.url || '', 'http://localhost');
    return (parsed.searchParams.get('type') || '').trim();
  } catch {
    return '';
  }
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

  const collectionType = getRequestedType(req);
  const config = CATALOG_CONFIGS[collectionType];
  if (!config) {
    return res.status(400).json({
      ok: false,
      error: `Unsupported catalog type "${collectionType}"`,
      supportedTypes: Object.keys(CATALOG_CONFIGS),
    });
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

  const cacheDocId = `catalog_${collectionType}`;
  const setCacheHeader = () => {
    // Share across all visitors via Vercel Edge CDN (12h fresh, 24h SWR) unless force-refreshing
    res.setHeader(
      'Cache-Control',
      isForceRefresh
        ? 'no-store'
        : 'public, max-age=600, s-maxage=43200, stale-while-revalidate=86400'
    );
  };

  // Tier 1: Warm-instance RAM cache (0 Firestore reads)
  if (!isForceRefresh) {
    const ramHit = readRamCache(cacheDocId, RAM_CACHE_TTL_MS);
    if (ramHit) {
      setCacheHeader();
      return res.status(200).json(ramHit);
    }
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error(`Firebase Admin init failed in catalog (${collectionType}):`, err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  try {
    // Tier 2: Single-doc Firestore materialized cache (1 read instead of 200-400 reads!)
    if (!isForceRefresh) {
      const docCache = await readFirestoreDocCache(db, cacheDocId, DOC_CACHE_TTL_MS);
      if (docCache.hit && docCache.data) {
        writeRamCache(cacheDocId, docCache.data, docCache.cachedAt);
        await recordServerTelemetry(db, {
          route: '/api/catalog',
          ops: [{ collection: SYSTEM_CACHE_COLLECTION, reads: docCache.reads, calls: 1 }],
        });
        setCacheHeader();
        return res.status(200).json(docCache.data);
      }
    }

    // Tier 3: Full scan from source collection (runs at most once per 24h or on explicit refresh)
    const sourceCollection = config.collection || collectionType;
    const colRef = db.collection(sourceCollection);
    const snapshot = Array.isArray(config.select) && config.select.length > 0
      ? await colRef.select(...config.select).get()
      : await colRef.get();

    let items = [];
    snapshot.forEach((docSnap) => {
      items.push(config.mapDoc(docSnap.id, docSnap.data() || {}));
    });

    if (typeof config.postProcess === 'function') {
      items = config.postProcess(items);
    }

    const responsePayload = {
      ok: true,
      type: collectionType,
      generatedAt: new Date().toISOString(),
      total: items.length,
      items,
    };

    writeRamCache(cacheDocId, responsePayload);
    const cacheWritten = await writeFirestoreDocCache(db, cacheDocId, responsePayload);

    await recordServerTelemetry(db, {
      route: '/api/catalog',
      ops: [
        { collection: sourceCollection, reads: Math.max(1, snapshot.size), calls: 1 },
        ...(cacheWritten
          ? [{ collection: SYSTEM_CACHE_COLLECTION, writes: 1, calls: 1 }]
          : []),
      ],
    });

    setCacheHeader();
    return res.status(200).json(responsePayload);
  } catch (err) {
    console.error(`Failed to build catalog (${collectionType}):`, err);
    return res.status(500).json({ ok: false, error: 'Failed to load catalog' });
  }
}
