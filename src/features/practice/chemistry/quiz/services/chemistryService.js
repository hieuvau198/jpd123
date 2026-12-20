import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'chem_quiz',
  type: 'chemistry',
  label: 'chemistry quizzes',
});

export const clearChemistryCache = service.clearCache;
export const getAllChemistry = service.getAll;
export const getChemistryCatalog = service.getCatalog;
export const getChemistryByTag = service.getByTag;
export const getChemistryCatalogByTag = service.getCatalogByTag;
export const getChemistryById = service.getById;
export const saveChemistrySet = service.save;
export const deleteChemistrySet = service.remove;
