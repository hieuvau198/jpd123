import { createCollectionService } from '@/shared/services/createCollectionService';
import readingTagsData from '@/shared/data/reading_tags.json';

const service = createCollectionService({
  collectionName: 'readings',
  type: 'reading',
  tagsConfig: readingTagsData,
  label: 'readings',
});

export const clearReadingCache = service.clearCache;
export const getAllReadings = service.getAll;
export const getReadingsByTag = service.getByTag;
export const getReadingCatalog = service.getCatalog;
export const getReadingCatalogByTag = service.getCatalogByTag;
export const getReadingById = service.getById;
export const saveReadingSet = service.save;
export const updateReadingSet = service.update;
export const deleteReadingSet = service.remove;
