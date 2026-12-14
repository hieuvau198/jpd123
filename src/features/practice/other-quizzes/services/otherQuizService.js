import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'other_quizzes',
  type: 'other_quiz',
  label: 'other quizzes',
});

export const clearOtherQuizCache = service.clearCache;
export const getAllOtherQuizzes = service.getAll;
export const getOtherQuizzesByTag = service.getByTag;
export const getOtherQuizCatalogByTag = service.getCatalogByTag;
export const getOtherQuizById = service.getById;
export const saveOtherQuizSet = service.save;
export const deleteOtherQuizSet = service.remove;
