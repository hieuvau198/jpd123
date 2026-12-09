export const TUITION_STATUS_OPTIONS = [
  { value: 'unpaid', label: 'Chưa đóng' },
  { value: 'paid', label: 'Đã đóng' },
  { value: 'discounted', label: 'Miễn giảm' },
  { value: 'dropped', label: 'Đã ngưng học' },
];

export const STATUS_TAG_CONFIG = {
  paid: { label: 'Đã đóng', color: 'success' },
  discounted: { label: 'Miễn giảm', color: 'processing' },
  unpaid: { label: 'Chưa đóng', color: 'warning' },
  dropped: { label: 'Đã ngưng học', color: 'default' },
};
