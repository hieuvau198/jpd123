import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'chem_reaction',
  type: 'chemReaction',
  label: 'chem reactions',
});

export const clearChemReactionCache = service.clearCache;
export const getAllChemReactions = service.getAll;
export const getChemReactionCatalog = service.getCatalog;
export const getChemReactionsByTag = service.getByTag;
export const getChemReactionCatalogByTag = service.getCatalogByTag;
export const getChemReactionById = service.getById;
export const saveChemReactionSet = service.save;
export const deleteChemReactionSet = service.remove;
