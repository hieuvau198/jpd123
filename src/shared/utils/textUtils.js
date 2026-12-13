export const normalizeText = (text) => String(text || '').trim().toLowerCase();

export const normalizeVietnamese = (str) => {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
};

export const compareNatural = (valA, valB) =>
  String(valA || '').localeCompare(String(valB || ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });

/**
 * Sorts items naturally by title (falling back to id), with id as tie-breaker,
 * so numbered titles like "Đề 2" precede "Đề 15".
 */
export const sortItemsByTitle = (list) =>
  [...(list || [])].sort((a, b) => {
    const titleA = String(a?.title || a?.id || '').trim();
    const titleB = String(b?.title || b?.id || '').trim();
    const cmp = compareNatural(titleA, titleB);
    if (cmp !== 0) return cmp;
    return compareNatural(String(a?.id || '').trim(), String(b?.id || '').trim());
  });
