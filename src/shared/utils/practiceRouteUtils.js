// src/utils/practiceRouteUtils.js

const TYPE_TO_BASE_PATH = {
  flashcard: '/flashcard',
  'flashcard-b': '/flashcard',
  word: '/flashcard',
  quiz: '/learning',
  'quiz-b': '/learning',
  learning: '/learning',
  exam: '/exam',
  reading: '/reading',
  'chem quiz': '/learning',
  'chem-quiz': '/learning',
  chem_quiz: '/learning',
  'chem reaction': '/learning',
  'chem swap': '/learning',
  'chem-reaction': '/learning',
  chem_reaction: '/learning',
};

const CHEM_REACTION_TYPES = new Set([
  'chem reaction',
  'chem swap',
  'chem-reaction',
  'chem_reaction',
]);

/**
 * Resolves the practice detail route for a given practice type and ID.
 * Returns null if id is missing or type is unrecognized.
 */
export const getPracticeRoute = (type, id, queryString = '') => {
  if (!id || !type) return null;
  const normalizedType = String(type).trim().toLowerCase();
  const basePath = TYPE_TO_BASE_PATH[normalizedType];
  if (!basePath) return null;

  let finalQuery = queryString || '';
  if (CHEM_REACTION_TYPES.has(normalizedType)) {
    const qs = new URLSearchParams(finalQuery.startsWith('?') ? finalQuery.slice(1) : finalQuery);
    if (!qs.get('source')) qs.set('source', 'chem_reaction');
    const str = qs.toString();
    finalQuery = str ? `?${str}` : '';
  }

  return `${basePath}/${encodeURIComponent(id)}${finalQuery}`;
};
