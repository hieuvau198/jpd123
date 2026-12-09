import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'quizzes',
  type: 'quiz',
  label: 'quizzes',
});

export const clearQuizCache = service.clearCache;
export const getAllQuizzes = service.getAll;
export const getQuizzesByTag = service.getByTag;
export const getQuizById = service.getById;
export const saveQuizSet = service.save;
export const deleteQuizSet = service.remove;
