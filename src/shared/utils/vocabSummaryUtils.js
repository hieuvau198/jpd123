/**
 * Shared pure-JS utilities for building lightweight vocabulary summaries
 * from all supported flashcard document formats:
 * - `word-studying-mode` (grouped `words: [{ groupTitle, items: [{ origin, def, pos, ... }] }]`)
 * - `flashcard-b` (flat `words: [{ word, defs: [{ pos, m }], ... }]`)
 * - `flashcard` (flat `questions: [{ question, answer, pos, ... }]`)
 *
 * Intentionally zero-dependency so it can be imported by both Vite client code
 * and Node.js Vercel Serverless Functions (`api/*.js`).
 */

const cleanStr = (val) => (typeof val === 'string' ? val.trim() : '');

const compactWordEntry = (word, def, pos) => {
  const entry = { word: cleanStr(word), def: cleanStr(def) };
  const cleanPos = cleanStr(pos);
  if (cleanPos) entry.pos = cleanPos;
  return entry;
};

const isGroupedWordEntry = (entry) =>
  Array.isArray(entry) ||
  (entry &&
    typeof entry === 'object' &&
    (Array.isArray(entry.items) || Array.isArray(entry.words)));

/**
 * Extract a lightweight, normalized summary from any flashcard/vocab document.
 * Strips heavy fields (contexts, sentences, hints, distractors, misspellings, etc.).
 *
 * @param {object} data
 * @returns {{ wordCount: number, groupCount: number, groups: Array<{title: string, count: number, words: string[]}>, words: Array<{word: string, def: string, pos?: string}> }}
 */
export const buildVocabSummary = (data) => {
  if (!data || typeof data !== 'object') {
    return { wordCount: 0, groupCount: 0, groups: [], words: [] };
  }

  // 1. word-studying-mode (grouped words)
  if (
    Array.isArray(data.words) &&
    data.words.length > 0 &&
    (data.type === 'word-studying-mode' || isGroupedWordEntry(data.words[0]))
  ) {
    const groups = [];
    const words = [];

    data.words.forEach((group, groupIndex) => {
      const rawItems = Array.isArray(group)
        ? group
        : Array.isArray(group?.items)
          ? group.items
          : Array.isArray(group?.words)
            ? group.words
            : [];

      const groupWordStrings = [];
      rawItems.forEach((item) => {
        if (!item || typeof item !== 'object') return;
        const origin = cleanStr(item.origin || item.word || item.question);
        const def = cleanStr(item.def || item.answer || item.meaning);
        if (!origin && !def) return;
        const pos = cleanStr(item.pos);
        words.push(compactWordEntry(origin, def, pos));
        if (origin) groupWordStrings.push(origin);
      });

      if (groupWordStrings.length > 0) {
        const title =
          (!Array.isArray(group) && cleanStr(group?.groupTitle || group?.title)) ||
          `Nhóm ${groupIndex + 1}`;
        groups.push({
          title,
          count: groupWordStrings.length,
          words: groupWordStrings,
        });
      }
    });

    return {
      wordCount: words.length,
      groupCount: groups.length,
      groups,
      words,
    };
  }

  // 2. flashcard-b (flat `words` array with `word` and `defs`)
  if (Array.isArray(data.words) && data.words.length > 0) {
    const words = [];
    data.words.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const word = cleanStr(item.word || item.origin || item.question);
      let def = cleanStr(item.def || item.meaning || item.answer);
      let pos = cleanStr(item.pos);

      if (Array.isArray(item.defs) && item.defs.length > 0) {
        const meanings = item.defs
          .map((d) => cleanStr(d?.m || d?.meaning || d?.def))
          .filter(Boolean);
        if (!def && meanings.length > 0) {
          def = meanings.join('; ');
        }
        const posList = item.defs.map((d) => cleanStr(d?.pos)).filter(Boolean);
        if (!pos && posList.length > 0) {
          pos = Array.from(new Set(posList)).join(', ');
        }
      }

      if (!word && !def) return;
      words.push(compactWordEntry(word, def, pos));
    });

    return {
      wordCount: words.length,
      groupCount: 0,
      groups: [],
      words,
    };
  }

  // 3. Standard flashcard (`questions` array)
  if (Array.isArray(data.questions) && data.questions.length > 0) {
    const words = [];
    data.questions.forEach((q) => {
      if (!q || typeof q !== 'object') return;
      const word = cleanStr(q.question || q.word || q.origin);
      const def = cleanStr(q.answer || q.def || q.meaning);
      const pos = cleanStr(q.pos);
      if (!word && !def) return;
      words.push(compactWordEntry(word, def, pos));
    });

    return {
      wordCount: words.length,
      groupCount: 0,
      groups: [],
      words,
    };
  }

  return { wordCount: 0, groupCount: 0, groups: [], words: [] };
};

/**
 * Returns pre-computed `data.vocabSummary` when valid, otherwise computes it on the fly.
 *
 * @param {object} data
 */
export const getEffectiveVocabSummary = (data) => {
  const existing = data?.vocabSummary;
  if (
    existing &&
    typeof existing === 'object' &&
    typeof existing.wordCount === 'number' &&
    Array.isArray(existing.words)
  ) {
    return {
      wordCount: existing.wordCount,
      groupCount: typeof existing.groupCount === 'number' ? existing.groupCount : 0,
      groups: Array.isArray(existing.groups) ? existing.groups : [],
      words: existing.words,
    };
  }
  return buildVocabSummary(data);
};

/**
 * Attach pre-computed `vocabSummary`, `wordCount`, and `groupCount` onto a flashcard payload
 * before persisting to Firestore so lightweight index/catalog queries never need to read
 * the full `words` / `questions` payload.
 *
 * @param {object} payload
 */
export const attachVocabSummary = (payload) => {
  if (!payload || typeof payload !== 'object') return payload;
  const vocabSummary = buildVocabSummary(payload);
  return {
    ...payload,
    wordCount: vocabSummary.wordCount,
    groupCount: vocabSummary.groupCount,
    vocabSummary,
  };
};
