import { normalizeText } from './textUtils';

export const buildValidTagSet = (tagsConfig = []) => {
  const set = new Set();
  tagsConfig.forEach((tag) => {
    if (tag.id) set.add(normalizeText(tag.id));
    if (tag.name) set.add(normalizeText(tag.name));
    (tag.values || []).forEach((v) => set.add(normalizeText(v)));
  });
  return set;
};

export const buildSelectedTagSet = (selectedTagIds = [], tagsConfig = []) => {
  const set = new Set();
  selectedTagIds.forEach((tagId) => {
    set.add(normalizeText(tagId));
    const cfg = tagsConfig.find((t) => normalizeText(t.id) === normalizeText(tagId));
    if (cfg) {
      if (cfg.name) set.add(normalizeText(cfg.name));
      (cfg.values || []).forEach((v) => set.add(normalizeText(v)));
    }
  });
  return set;
};

export const itemMatchesAnyTag = (item, tagValueSet) => {
  if (!Array.isArray(item?.tags) || item.tags.length === 0) return false;
  return item.tags.some((t) => tagValueSet.has(normalizeText(t)));
};

export const hasAllIncompatibleTags = (item, validTagSet) => {
  if (!Array.isArray(item?.tags) || item.tags.length === 0) return true;
  return item.tags.every((t) => !validTagSet.has(normalizeText(t)));
};
