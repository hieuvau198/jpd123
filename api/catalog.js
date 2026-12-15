import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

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
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'quiz',
      }),
  },
  readings: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'reading',
      }),
  },
  repairs: {
    select: ['title', 'grade', 'subject', 'tags', 'questions', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'repair',
        questionCount: Array.isArray(data.questions) ? data.questions.length : 0,
      }),
  },
  phonetics: {
    select: [
      'title',
      'description',
      'grade',
      'subject',
      'tags',
      'type',
      'questions',
      'createdAt',
      'created_at',
      'updatedAt',
    ],
    mapDoc: (id, data) => {
      const entry = pickBaseMetadata(id, data, {
        type: data.type || 'phonetic',
        questionCount: Array.isArray(data.questions) ? data.questions.length : 0,
      });
      if (data.description !== undefined) entry.description = data.description;
      return entry;
    },
  },
  speaks: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'speak',
      }),
  },
  defenses: {
    select: ['title', 'type', 'enemyCount', 'sourceId', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) => {
      const entry = pickBaseMetadata(id, data, {
        itemType: 'defense',
      });
      if (data.type !== undefined) entry.type = data.type;
      if (data.enemyCount !== undefined) entry.enemyCount = data.enemyCount;
      if (data.sourceId !== undefined) entry.sourceId = data.sourceId;
      return entry;
    },
  },
  chem_quiz: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'chemistry',
      }),
  },
  chem_reaction: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'chemReaction',
      }),
  },
  other_quizzes: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'other_quiz',
      }),
  },
  documents: {
    select: ['title', 'grade', 'subject', 'tags', 'createdAt', 'created_at', 'updatedAt'],
    mapDoc: (id, data) =>
      pickBaseMetadata(id, data, {
        type: 'document',
      }),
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

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error(`Firebase Admin init failed in catalog (${collectionType}):`, err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  try {
    const colRef = db.collection(collectionType);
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

    const parsedUrl = (() => {
      try {
        return new URL(req.url || '', 'http://localhost');
      } catch {
        return null;
      }
    })();
    const isForceRefresh =
      req.query?.refresh === '1' || parsedUrl?.searchParams.get('refresh') === '1';

    // Share one Firestore scan across all visitors via Vercel Edge CDN,
    // unless the client explicitly requested a manual refresh.
    res.setHeader(
      'Cache-Control',
      isForceRefresh
        ? 'no-store'
        : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=21600'
    );

    return res.status(200).json({
      ok: true,
      type: collectionType,
      generatedAt: new Date().toISOString(),
      total: items.length,
      items,
    });
  } catch (err) {
    console.error(`Failed to build catalog (${collectionType}):`, err);
    return res.status(500).json({ ok: false, error: 'Failed to load catalog' });
  }
}
