// src/components/admin/DataManager/dataSortUtils.js
export const DATA_SORT_OPTIONS = [
  { value: 'id_asc', label: 'ID: A → Z' },
  { value: 'id_desc', label: 'ID: Z → A' },
  { value: 'title_asc', label: 'Title: A → Z' },
  { value: 'title_desc', label: 'Title: Z → A' },
];

const compareNatural = (valA, valB) =>
  String(valA || '').localeCompare(String(valB || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });

export const sortDataItems = (items, sortBy = 'id_asc') => {
  const list = [...(items || [])];
  return list.sort((a, b) => {
    switch (sortBy) {
      case 'id_desc':
        return compareNatural(b?.id || b?.title, a?.id || a?.title);
      case 'title_asc':
        return compareNatural(a?.title || a?.id, b?.title || b?.id);
      case 'title_desc':
        return compareNatural(b?.title || b?.id, a?.title || a?.id);
      case 'id_asc':
      default:
        return compareNatural(a?.id || a?.title, b?.id || b?.title);
    }
  });
};
