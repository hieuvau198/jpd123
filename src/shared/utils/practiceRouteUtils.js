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
  'chem quiz': '/chem-quiz',
  'chem-quiz': '/chem-quiz',
  chem_quiz: '/chem-quiz',
  'chem reaction': '/chem-reaction',
  'chem swap': '/chem-reaction',
  'chem-reaction': '/chem-reaction',
  chem_reaction: '/chem-reaction',
};

/**
 * Resolves the practice detail route for a given practice type and ID.
 * Returns null if id is missing or type is unrecognized.
 */
export const getPracticeRoute = (type, id, queryString = '') => {
  if (!id || !type) return null;
  const normalizedType = String(type).trim().toLowerCase();
  const basePath = TYPE_TO_BASE_PATH[normalizedType];
  if (!basePath) return null;
  return `${basePath}/${encodeURIComponent(id)}${queryString}`;
};
