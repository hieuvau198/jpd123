import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'repairs',
  type: 'repair',
  label: 'repairs',
});

export const clearRepairCache = service.clearCache;
export const getAllRepairs = service.getAll;
export const getRepairCatalog = service.getCatalog;
export const getRepairById = service.getById;
export const saveRepairSet = service.save;
export const deleteRepairSet = service.remove;
