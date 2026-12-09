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
