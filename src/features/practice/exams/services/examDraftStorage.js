// LocalStorage draft persistence for in-progress exams (real & practice modes)
// Prevents losing 40-50 minute exam progress on mobile Safari/Chrome tab eviction or accidental refresh.

const DRAFT_PREFIX = 'exam_draft_v1';
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const getStudentKey = () => {
  try {
    const raw = localStorage.getItem('userSession') || localStorage.getItem('user');
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed?.id ? String(parsed.id) : 'guest';
  } catch {
    return 'guest';
  }
};

const getDraftKey = (examId, mode) =>
  `${DRAFT_PREFIX}:${getStudentKey()}:${String(examId)}:${mode === 'practice' ? 'practice' : 'real'}`;

export const saveExamDraft = (examId, mode, payload) => {
  if (!examId) return;
  try {
    const record = {
      ...payload,
      updatedAt: Date.now(),
    };
    localStorage.setItem(getDraftKey(examId, mode), JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
};

export const loadExamDraft = (examId, mode) => {
  if (!examId) return null;
  try {
    const raw = localStorage.getItem(getDraftKey(examId, mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const updatedAt = Number(parsed.updatedAt) || 0;
    if (updatedAt > 0 && Date.now() - updatedAt > DRAFT_TTL_MS) {
      localStorage.removeItem(getDraftKey(examId, mode));
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const clearExamDraft = (examId, mode) => {
  if (!examId) return;
  try {
    localStorage.removeItem(getDraftKey(examId, mode));
  } catch {
    // Ignore
  }
};
