import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'defenses',
  type: 'defense',
  typeField: 'itemType',
  label: 'defenses',
});

export const clearDefenseCache = service.clearCache;
export const getAllDefenses = service.getAll;
export const getDefenseCatalog = service.getCatalog;
export const getDefenseById = service.getById;
export const saveDefenseSet = service.save;
export const updateDefenseSet = service.update;
export const deleteDefenseSet = service.remove;
