import { normalizeText } from '@/shared/utils/textUtils';
import { defaultSubjectModule } from './default';
import { chemistrySubjectModule } from './chemistry';
import TrueFalseGroupQuestion, {
  canSubmitTrueFalseGroup,
  gradeTrueFalseGroup,
} from '../core/questions/TrueFalseGroupQuestion';
import NumericCalcQuestion, {
  canSubmitNumericCalc,
  gradeNumericCalc,
} from '../core/questions/NumericCalcQuestion';

/**
 * Registered subject modules.
 * To add a new specialized subject (e.g. Physics, Math, History),
 * create `subjects/<subject>/index.js` and add it to this array.
 */
export const SUBJECT_MODULES = [chemistrySubjectModule];

/**
 * Core STEM question types available across all subjects (GDPT 2018 standard).
 */
export const CORE_EXTRA_QUESTION_TYPES = {
  true_false_group: {
    label: 'Đúng / Sai',
    Component: TrueFalseGroupQuestion,
    canSubmit: canSubmitTrueFalseGroup,
    grade: gradeTrueFalseGroup,
  },
  numeric_calc: {
    label: 'Trả lời ngắn',
    Component: NumericCalcQuestion,
    canSubmit: canSubmitNumericCalc,
    grade: gradeNumericCalc,
  },
};

export const getSubjectModuleById = (id) => {
  if (!id) return defaultSubjectModule;
  const key = normalizeText(id);
  return SUBJECT_MODULES.find((m) => normalizeText(m.id) === key) || defaultSubjectModule;
};

/**
 * Resolve the appropriate SubjectModule for a lesson document or subject string.
 */
export const resolveSubjectModule = (lessonOrSubject) => {
  if (!lessonOrSubject) return defaultSubjectModule;

  if (typeof lessonOrSubject === 'string') {
    const key = normalizeText(lessonOrSubject);
    return (
      SUBJECT_MODULES.find(
        (m) =>
          normalizeText(m.id) === key ||
          (m.aliases || []).some((a) => normalizeText(a) === key)
      ) || defaultSubjectModule
    );
  }

  const candidates = [
    lessonOrSubject.subjectKey,
    lessonOrSubject.subject,
    lessonOrSubject._source,
    lessonOrSubject.type,
  ].filter(Boolean);

  for (const cand of candidates) {
    const key = normalizeText(cand);
    const matched = SUBJECT_MODULES.find(
      (m) =>
        normalizeText(m.id) === key ||
        (m.aliases || []).some((a) => normalizeText(a) === key)
    );
    if (matched) return matched;
  }

  return defaultSubjectModule;
};

/**
 * Look up a custom question type handler (checks active subject first, then core STEM types, then all subjects).
 */
export const getCustomQuestionHandler = (questionType, subjectModule = null) => {
  if (!questionType) return null;
  if (subjectModule?.extraQuestionTypes?.[questionType]) {
    return subjectModule.extraQuestionTypes[questionType];
  }
  if (CORE_EXTRA_QUESTION_TYPES[questionType]) {
    return CORE_EXTRA_QUESTION_TYPES[questionType];
  }
  for (const mod of SUBJECT_MODULES) {
    if (mod.extraQuestionTypes?.[questionType]) {
      return mod.extraQuestionTypes[questionType];
    }
  }
  return null;
};

/**
 * Look up a custom theory block renderer (checks active subject first, then all subjects).
 */
export const getCustomTheoryBlock = (blockType, subjectModule = null) => {
  if (!blockType) return null;
  if (subjectModule?.extraTheoryBlocks?.[blockType]) {
    return subjectModule.extraTheoryBlocks[blockType];
  }
  for (const mod of SUBJECT_MODULES) {
    if (mod.extraTheoryBlocks?.[blockType]) {
      return mod.extraTheoryBlocks[blockType];
    }
  }
  return null;
};
