import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'speaks',
  type: 'speak',
  label: 'speaks',
});

export const clearSpeakCache = service.clearCache;
export const getAllSpeaks = service.getAll;
export const getSpeakCatalog = service.getCatalog;
export const getSpeakById = service.getById;
export const saveSpeakSet = service.save;
export const deleteSpeakSet = service.remove;
