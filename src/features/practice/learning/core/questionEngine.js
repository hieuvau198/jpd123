import {
  canSubmitLearnQuestion,
  gradeLearnQuestion,
} from '@/features/practice/learning/utils/learnUtils';
import { getCustomQuestionHandler } from '@/features/practice/learning/subjects/registry';

/**
 * Subject-aware submit readiness check (Core + Subject-specific question types).
 */
export const canSubmitQuestion = (question, answer, subjectModule = null) => {
  if (!question) return false;
  const custom = getCustomQuestionHandler(question.type, subjectModule);
  if (custom && typeof custom.canSubmit === 'function') {
    return custom.canSubmit(question, answer);
  }
  return canSubmitLearnQuestion(question, answer);
};

/**
 * Subject-aware question grader (Core + Subject-specific question types + custom text normalizer).
 */
export const gradeQuestion = (question, answer, subjectModule = null) => {
  if (!question) return { isCorrect: false, detail: {} };
  const custom = getCustomQuestionHandler(question.type, subjectModule);
  if (custom && typeof custom.grade === 'function') {
    return custom.grade(question, answer);
  }
  return gradeLearnQuestion(question, answer, {
    customTextMatcher: subjectModule?.gradeTextAnswer || null,
  });
};
