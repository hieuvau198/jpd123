import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'phonetics',
  type: 'phonetic',
  preserveExistingType: true,
  label: 'phonetics',
});

export const clearPhoneticCache = service.clearCache;
export const getAllPhonetics = service.getAll;
export const getPhoneticsByTag = service.getByTag;
export const getPhoneticCatalog = service.getCatalog;
export const getPhoneticById = service.getById;
export const savePhoneticSet = service.save;
export const updatePhoneticSet = service.update;
export const deletePhoneticSet = service.remove;
