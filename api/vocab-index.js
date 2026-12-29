import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {
  buildVocabSummary,
  getEffectiveVocabSummary,
} from '../src/shared/utils/vocabSummaryUtils.js';
import { recordServerTelemetry } from '../src/shared/services/serverTelemetryHelper.js';

const COLLECTION_NAME = 'flashcards';
const VALID_MODES = new Set(['overview', 'stats', 'words', 'groups', 'full']);
const MAX_FULL_IDS = 10;
const MAX_LOOKUP_IDS = 50;

const LIGHTWEIGHT_SELECT_FIELDS = [
  'title',
  'type',
  'grade',
  'subject',
  'tags',
  'description',
  'author',
  'createdAt',
  'created_at',
  'updatedAt',
  'wordCount',
  'groupCount',
  'vocabSummary',
];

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

const normalizeFold = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const parseQueryParams = (req) => {
  let searchParams = null;
  try {
    searchParams = new URL(req.url || '', 'http://localhost').searchParams;
  } catch {
    searchParams = new URLSearchParams();
  }

  const getParam = (key) => {
    if (typeof req.query?.[key] === 'string') return req.query[key].trim();
    const val = searchParams.get(key);
    return typeof val === 'string' ? val.trim() : '';
  };

  const idsRaw = getParam('ids');
  const singleId = getParam('id');
  const idList = [];
  if (singleId) idList.push(singleId);
  if (idsRaw) {
    idsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((s) => idList.push(s));
  }

  const parseNonNegativeInt = (raw, fallback) => {
    if (!raw) return fallback;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  return {
    help: getParam('help') === '1' || getParam('help') === 'true',
    mode: (getParam('mode') || 'overview').toLowerCase(),
    ids: Array.from(new Set(idList)),
    grade: getParam('grade'),
    subject: getParam('subject'),
    tag: getParam('tag'),
    type: getParam('type'),
    q: getParam('q'),
    word: getParam('word'),
    sort: (getParam('sort') || 'id_asc').toLowerCase(),
    limit: parseNonNegativeInt(getParam('limit'), 0),
    offset: parseNonNegativeInt(getParam('offset'), 0),
    sampleLimit: Math.min(20, parseNonNegativeInt(getParam('sampleLimit'), 6)),
    refresh: getParam('refresh') === '1' || getParam('refresh') === 'true',
  };
};

const hasValidPrecomputedSummary = (data) =>
  Boolean(
    data?.vocabSummary &&
      typeof data.vocabSummary === 'object' &&
      typeof data.vocabSummary.wordCount === 'number' &&
      Array.isArray(data.vocabSummary.words)
  );

const buildBaseMetadata = (id, data, summary) => {
  const entry = {
    id,
    title: data.title || id,
    type: data.type || 'flashcard',
  };
  if (data.grade !== undefined && data.grade !== '') entry.grade = data.grade;
  if (data.subject !== undefined && data.subject !== '') entry.subject = data.subject;
  if (Array.isArray(data.tags)) entry.tags = data.tags;
  if (typeof data.description === 'string' && data.description.trim()) {
    entry.description = data.description.trim();
  }
  if (typeof data.author === 'string' && data.author.trim()) {
    entry.author = data.author.trim();
  }

  const createdAt = normalizeTimestamp(data.createdAt || data.created_at);
  const updatedAt = normalizeTimestamp(data.updatedAt);
  if (createdAt) entry.createdAt = createdAt;
  if (updatedAt) entry.updatedAt = updatedAt;

  entry.wordCount = summary.wordCount;
  entry.groupCount = summary.groupCount;
  if (summary.groups.length > 0) {
    entry.groupTitles = summary.groups.map((g) => g.title);
  }
  return entry;
};

const buildDetailedGroups = (summary) => {
  if (!Array.isArray(summary.groups) || summary.groups.length === 0) {
    return [];
  }
  const byWord = new Map();
  summary.words.forEach((w) => {
    const key = normalizeFold(w.word);
    if (!byWord.has(key)) byWord.set(key, w);
  });

  return summary.groups.map((g) => ({
    title: g.title,
    count: g.count,
    words: (g.words || []).map((wordStr) => {
      const found = byWord.get(normalizeFold(wordStr));
      return found || { word: wordStr, def: '' };
    }),
  }));
};

const matchesGradeFilter = (itemGrade, filterGrade) => {
  if (!filterGrade) return true;
  const gItem = normalizeFold(itemGrade);
  const gFilter = normalizeFold(filterGrade);
  if (!gItem) return false;
  if (gItem === gFilter) return true;
  // Support matching "10" against "Lớp 10" / "lop 10"
  const itemNum = gItem.match(/\d+/)?.[0];
  const filterNum = gFilter.match(/^\d+$/)?.[0];
  if (itemNum && filterNum && itemNum === filterNum) return true;
  return gItem.includes(gFilter);
};

const matchesSubjectFilter = (itemSubject, filterSubject) => {
  if (!filterSubject) return true;
  const sItem = normalizeFold(itemSubject);
  const sFilter = normalizeFold(filterSubject);
  return Boolean(sItem && (sItem === sFilter || sItem.includes(sFilter)));
};

const matchesTagFilter = (itemTags, filterTag) => {
  if (!filterTag) return true;
  if (!Array.isArray(itemTags) || itemTags.length === 0) return false;
  const target = normalizeFold(filterTag);
  return itemTags.some((t) => {
    const nt = normalizeFold(t);
    return nt === target || nt.includes(target);
  });
};

const computeStats = (records) => {
  const byGrade = {};
  const bySubject = {};
  const byType = {};
  const byTag = {};
  let totalWords = 0;
  let totalGroups = 0;

  records.forEach(({ meta }) => {
    const wc = meta.wordCount || 0;
    const gc = meta.groupCount || 0;
    totalWords += wc;
    totalGroups += gc;

    const gradeKey = meta.grade || '(Chưa gắn lớp)';
    if (!byGrade[gradeKey]) byGrade[gradeKey] = { units: 0, words: 0 };
    byGrade[gradeKey].units += 1;
    byGrade[gradeKey].words += wc;

    const subjectKey = meta.subject || '(Chưa gắn môn)';
    if (!bySubject[subjectKey]) bySubject[subjectKey] = { units: 0, words: 0 };
    bySubject[subjectKey].units += 1;
    bySubject[subjectKey].words += wc;

    const typeKey = meta.type || 'flashcard';
    if (!byType[typeKey]) byType[typeKey] = { units: 0, words: 0 };
    byType[typeKey].units += 1;
    byType[typeKey].words += wc;

    if (Array.isArray(meta.tags)) {
      meta.tags.forEach((tag) => {
        if (!tag) return;
        if (!byTag[tag]) byTag[tag] = { units: 0, words: 0 };
        byTag[tag].units += 1;
        byTag[tag].words += wc;
      });
    }
  });

  return {
    totalUnits: records.length,
    totalWords,
    totalGroups,
    byGrade,
    bySubject,
    byType,
    byTag,
  };
};

const sortRecords = (records, sortKey) => {
  const copy = [...records];
  if (sortKey === 'title_asc' || sortKey === 'title') {
    return copy.sort((a, b) =>
      String(a.meta.title || '').localeCompare(String(b.meta.title || ''), 'vi', {
        numeric: true,
        sensitivity: 'base',
      })
    );
  }
  if (sortKey === 'wordcount_desc' || sortKey === 'words_desc') {
    return copy.sort((a, b) => (b.meta.wordCount || 0) - (a.meta.wordCount || 0));
  }
  if (sortKey === 'wordcount_asc' || sortKey === 'words_asc') {
    return copy.sort((a, b) => (a.meta.wordCount || 0) - (b.meta.wordCount || 0));
  }
  return copy.sort((a, b) =>
    String(a.meta.id || '').localeCompare(String(b.meta.id || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    })
  );
};

const buildHelpResponse = () => ({
  ok: true,
  endpoint: '/api/vocab-index',
  purpose:
    'Lightweight vocabulary index & search API for AI agents and tooling. Avoids loading heavy contexts/sentences when inspecting units and word lists.',
  modes: {
    overview:
      '(Default) Per-unit metadata (id, title, grade, subject, type, tags, description, wordCount, groupCount, groupTitles, sampleWords).',
    stats:
      'System-wide aggregates only (totalUnits, totalWords, totalGroups, breakdown by grade/subject/type/tag).',
    words:
      'Per-unit metadata + compact word list [{ word, def, pos }] with heavy fields stripped.',
    groups:
      'Per-unit metadata + grouped word list [{ title, count, words: [{ word, def, pos }] }].',
    full: `Full raw Firestore documents. Requires "id" or "ids" (max ${MAX_FULL_IDS} per request).`,
  },
  queryParams: {
    mode: 'overview | stats | words | groups | full',
    id: 'Single document ID to inspect',
    ids: `Comma-separated document IDs (max ${MAX_LOOKUP_IDS}; max ${MAX_FULL_IDS} for mode=full)`,
    grade: 'Filter by grade (e.g. "Lớp 10" or "10")',
    subject: 'Filter by subject (e.g. "Tiếng Anh")',
    tag: 'Filter by tag',
    type: 'Filter by type (e.g. "word-studying-mode", "flashcard", "flashcard-b")',
    q: 'Search across id, title, description, groupTitles, and vocabulary words/definitions',
    word: 'Find units containing a specific word or definition (returns matchedWords per unit)',
    sort: 'id_asc (default) | title_asc | wordcount_desc | wordcount_asc',
    limit: 'Max items to return (optional)',
    offset: 'Number of items to skip (optional)',
    sampleLimit: 'Number of sampleWords in overview mode (default 6, max 20)',
    refresh: 'Set to 1 to bypass CDN cache',
  },
  examples: [
    '/api/vocab-index?mode=stats',
    '/api/vocab-index?mode=overview&grade=10',
    '/api/vocab-index?mode=words&id=english-10-word-unit-1',
    '/api/vocab-index?mode=groups&ids=english-10-word-unit-1,english-10-word-unit-2',
    '/api/vocab-index?word=environment',
    '/api/vocab-index?q=family&grade=10',
  ],
});

const fetchVocabDocs = async (db, { ids, mode }) => {
  const colRef = db.collection(COLLECTION_NAME);

  // Targeted lookup by ID(s) — zero collection scan
  if (ids.length > 0) {
    const refs = ids.map((docId) => colRef.doc(docId));
    const snaps = await db.getAll(...refs);
    const docs = [];
    const missingIds = [];
    snaps.forEach((snap, idx) => {
      if (snap.exists) {
        docs.push({ id: snap.id, data: snap.data() || {} });
      } else {
        missingIds.push(ids[idx]);
      }
    });
    return { docs, missingIds, usedPrecomputedSummary: false };
  }

  // Full collection scan: project lightweight fields first to avoid transferring massive `words` arrays
  const lightSnap = await colRef.select(...LIGHTWEIGHT_SELECT_FIELDS).get();
  const docs = [];
  const docsNeedingFallback = [];

  lightSnap.forEach((docSnap) => {
    const data = docSnap.data() || {};
    const entry = { id: docSnap.id, data };
    docs.push(entry);
    if (!hasValidPrecomputedSummary(data)) {
      docsNeedingFallback.push(entry);
    }
  });

  if (docsNeedingFallback.length === 0) {
    return { docs, missingIds: [], usedPrecomputedSummary: true };
  }

  // Fallback for legacy documents that don't have pre-computed `vocabSummary` yet.
  // Fetch only the missing docs (or full collection if most are missing) to compute summaries on the fly.
  if (docsNeedingFallback.length <= Math.min(40, Math.floor(docs.length * 0.4))) {
    const refs = docsNeedingFallback.map((entry) => colRef.doc(entry.id));
    const fullSnaps = await db.getAll(...refs);
    const fallbackMap = new Map();
    fullSnaps.forEach((snap) => {
      if (snap.exists) fallbackMap.set(snap.id, snap.data() || {});
    });
    docsNeedingFallback.forEach((entry) => {
      const fullData = fallbackMap.get(entry.id);
      if (fullData) {
        entry.data = fullData;
      }
    });
  } else if (mode !== 'full') {
    const fullSnap = await colRef.select('words', 'questions', 'type').get();
    const contentMap = new Map();
    fullSnap.forEach((snap) => {
      contentMap.set(snap.id, snap.data() || {});
    });
    docsNeedingFallback.forEach((entry) => {
      const content = contentMap.get(entry.id);
      if (content) {
        entry.data = { ...entry.data, ...content };
      }
    });
  }

  return {
    docs,
    missingIds: [],
    usedPrecomputedSummary: docsNeedingFallback.length === 0,
  };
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

  const params = parseQueryParams(req);

  if (params.help) {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.status(200).json(buildHelpResponse());
  }

  if (!VALID_MODES.has(params.mode)) {
    return res.status(400).json({
      ok: false,
      error: `Unsupported mode "${params.mode}"`,
      supportedModes: Array.from(VALID_MODES),
    });
  }

  if (params.ids.length > MAX_LOOKUP_IDS) {
    return res.status(400).json({
      ok: false,
      error: `Maximum ${MAX_LOOKUP_IDS} ids per request`,
    });
  }

  if (params.mode === 'full') {
    if (params.ids.length === 0) {
      return res.status(400).json({
        ok: false,
        error: 'mode=full requires "id" or "ids" to avoid transferring the entire dataset',
      });
    }
    if (params.ids.length > MAX_FULL_IDS) {
      return res.status(400).json({
        ok: false,
        error: `mode=full allows at most ${MAX_FULL_IDS} ids per request`,
      });
    }
  }

  let db;
  try {
    db = getDb();
  } catch (err) {
    console.error('Firebase Admin init failed in vocab-index:', err);
    return res.status(500).json({ ok: false, error: 'Failed to initialize Firebase Admin' });
  }

  try {
    const { docs, missingIds, usedPrecomputedSummary } = await fetchVocabDocs(db, params);

    await recordServerTelemetry(db, {
      route: '/api/vocab-index',
      ops: [
        {
          collection: COLLECTION_NAME,
          reads: Math.max(1, docs.length + (missingIds?.length || 0)),
          calls: 1,
        },
      ],
    });

    if (params.mode === 'full') {
      res.setHeader('Cache-Control', params.refresh ? 'no-store' : 'public, max-age=300, s-maxage=1800');
      return res.status(200).json({
        ok: true,
        mode: 'full',
        generatedAt: new Date().toISOString(),
        total: docs.length,
        ...(missingIds.length > 0 ? { missingIds } : {}),
        items: docs.map(({ id, data }) => ({ ...data, id })),
      });
    }

    const records = docs.map(({ id, data }) => {
      const summary = hasValidPrecomputedSummary(data)
        ? getEffectiveVocabSummary(data)
        : buildVocabSummary(data);
      const meta = buildBaseMetadata(id, data, summary);
      return { id, meta, summary };
    });

    const qNorm = normalizeFold(params.q);
    const wordNorm = normalizeFold(params.word);
    const typeNorm = normalizeFold(params.type);

    const filtered = [];
    records.forEach((rec) => {
      if (!matchesGradeFilter(rec.meta.grade, params.grade)) return;
      if (!matchesSubjectFilter(rec.meta.subject, params.subject)) return;
      if (!matchesTagFilter(rec.meta.tags, params.tag)) return;
      if (typeNorm && normalizeFold(rec.meta.type) !== typeNorm) return;

      let matchedWords = null;

      if (wordNorm) {
        matchedWords = rec.summary.words.filter(
          (w) =>
            normalizeFold(w.word).includes(wordNorm) ||
            normalizeFold(w.def).includes(wordNorm)
        );
        if (matchedWords.length === 0) return;
      }

      if (qNorm) {
        const metaHaystack = normalizeFold(
          [
            rec.meta.id,
            rec.meta.title,
            rec.meta.description,
            ...(rec.meta.tags || []),
            ...(rec.meta.groupTitles || []),
          ]
            .filter(Boolean)
            .join(' ')
        );
        const metaHit = metaHaystack.includes(qNorm);
        const wordHits = rec.summary.words.filter(
          (w) =>
            normalizeFold(w.word).includes(qNorm) ||
            normalizeFold(w.def).includes(qNorm)
        );
        if (!metaHit && wordHits.length === 0) return;
        if (!matchedWords && wordHits.length > 0) {
          matchedWords = wordHits;
        }
      }

      filtered.push({ ...rec, matchedWords });
    });

    const sorted = sortRecords(filtered, params.sort);
    const stats = computeStats(sorted);

    res.setHeader(
      'Cache-Control',
      params.refresh
        ? 'no-store'
        : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=21600'
    );

    if (params.mode === 'stats') {
      return res.status(200).json({
        ok: true,
        mode: 'stats',
        generatedAt: new Date().toISOString(),
        usedPrecomputedSummary,
        ...(missingIds.length > 0 ? { missingIds } : {}),
        stats,
      });
    }

    const start = params.offset;
    const sliced =
      params.limit > 0 ? sorted.slice(start, start + params.limit) : sorted.slice(start);

    const items = sliced.map(({ meta, summary, matchedWords }) => {
      const out = { ...meta };
      if (params.mode === 'overview') {
        if (params.sampleLimit > 0 && summary.words.length > 0) {
          out.sampleWords = summary.words.slice(0, params.sampleLimit).map((w) => w.word);
        }
      } else if (params.mode === 'words') {
        out.words = summary.words;
      } else if (params.mode === 'groups') {
        out.groups = buildDetailedGroups(summary);
        if (out.groups.length === 0 && summary.words.length > 0) {
          out.words = summary.words;
        }
      }

      if (matchedWords && matchedWords.length > 0) {
        out.matchedWords = matchedWords;
      }
      return out;
    });

    return res.status(200).json({
      ok: true,
      mode: params.mode,
      generatedAt: new Date().toISOString(),
      usedPrecomputedSummary,
      total: sorted.length,
      returned: items.length,
      ...(params.offset > 0 ? { offset: params.offset } : {}),
      ...(params.limit > 0 ? { limit: params.limit } : {}),
      ...(missingIds.length > 0 ? { missingIds } : {}),
      stats: {
        totalUnits: stats.totalUnits,
        totalWords: stats.totalWords,
        totalGroups: stats.totalGroups,
      },
      items,
    });
  } catch (err) {
    console.error('Failed to build vocab-index:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load vocabulary index' });
  }
}
