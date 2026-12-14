import { createCollectionService } from '@/shared/services/createCollectionService';

const service = createCollectionService({
  collectionName: 'documents',
  type: 'document',
  label: 'documents',
});

export const clearDocumentCache = service.clearCache;
export const getAllDocuments = service.getAll;
export const getDocumentsByTag = service.getByTag;
export const getDocumentCatalog = service.getCatalog;
export const getDocumentById = service.getById;
export const saveDocumentSet = service.save;
export const deleteDocumentSet = service.remove;
