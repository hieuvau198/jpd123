/**
 * Shared metadata for Firestore collections, routes, roles, and Firebase pricing/quota limits.
 * Used by both client telemetry UI and server `/api/system-monitor`.
 */

export const TELEMETRY_DAILY_COLLECTION = 'system_telemetry_daily';
export const TELEMETRY_META_COLLECTION = 'system_telemetry_meta';

export const IGNORED_TELEMETRY_COLLECTIONS = new Set([
  TELEMETRY_DAILY_COLLECTION,
  TELEMETRY_META_COLLECTION,
]);

// Firebase Spark Free Tier daily quotas & Blaze Pay-as-you-go pricing (USD per 100k ops)
export const FIREBASE_QUOTAS = {
  dailyReadsFree: 50000,
  dailyWritesFree: 20000,
  dailyDeletesFree: 20000,
  blazeReadPer100kUsd: 0.06,
  blazeWritePer100kUsd: 0.18,
  blazeDeletePer100kUsd: 0.02,
  usdToVnd: 25500,
};

export const COLLECTION_CATEGORIES = {
  content: { key: 'content', label: 'Nội dung học tập', color: '#1677ff', bg: '#e6f4ff' },
  activity: { key: 'activity', label: 'Hoạt động học sinh', color: '#722ed1', bg: '#f9f0ff' },
  operations: { key: 'operations', label: 'Vận hành & Lớp học', color: '#fa8c16', bg: '#fff7e6' },
  other: { key: 'other', label: 'Khác', color: '#64748b', bg: '#f1f5f9' },
};

export const COLLECTION_CATALOG = [
  // Content
  { id: 'exams', label: 'Đề thi', category: 'content', color: '#1677ff' },
  { id: 'flashcards', label: 'Từ vựng / Flashcards', category: 'content', color: '#0ea5e9' },
  { id: 'quizzes', label: 'Bài luyện tập (Quiz)', category: 'content', color: '#2563eb' },
  { id: 'readings', label: 'Bài đọc hiểu', category: 'content', color: '#0284c7' },
  { id: 'chem_quiz', label: 'Hóa học (Quiz)', category: 'content', color: '#06b6d4' },
  { id: 'chem_reaction', label: 'Phản ứng hóa học', category: 'content', color: '#0891b2' },
  { id: 'roadmaps', label: 'Lộ trình học', category: 'content', color: '#4f46e5' },
  { id: 'content_tags', label: 'Thẻ phân loại (Tags)', category: 'content', color: '#6366f1' },

  // Student Activity
  { id: 'history', label: 'Lịch sử luyện tập', category: 'activity', color: '#7c3aed' },
  { id: 'exam_attempts', label: 'Bài làm đề thi', category: 'activity', color: '#9333ea' },
  { id: 'learning_progress', label: 'Tiến độ bài học', category: 'activity', color: '#a855f7' },
  { id: 'roadmap_progress', label: 'Tiến độ lộ trình', category: 'activity', color: '#c026d3' },
  { id: 'roadmap_requests', label: 'Yêu cầu lộ trình', category: 'activity', color: '#db2777' },
  { id: 'vocab_srs', label: 'Ôn từ vựng SRS', category: 'activity', color: '#e11d48' },
  { id: 'user_mistakes', label: 'Ngân hàng câu sai', category: 'activity', color: '#f43f5e' },
  { id: 'user_streaks', label: 'Chuỗi ngày học', category: 'activity', color: '#ec4899' },
  { id: 'missions', label: 'Nhiệm vụ học sinh', category: 'activity', color: '#8b5cf6' },

  // Operations & Admin
  { id: 'users', label: 'Người dùng', category: 'operations', color: '#16a34a' },
  { id: 'groups', label: 'Nhóm học sinh', category: 'operations', color: '#22c55e' },
  { id: 'courses', label: 'Khóa học', category: 'operations', color: '#ea580c' },
  { id: 'classes', label: 'Lớp học', category: 'operations', color: '#f97316' },
  { id: 'class_homework', label: 'Bài tập về nhà', category: 'operations', color: '#d97706' },
  { id: 'subjects', label: 'Môn học', category: 'operations', color: '#ca8a04' },
  { id: 'slots', label: 'Lịch học (Slots)', category: 'operations', color: '#0d9488' },
  { id: 'default_slots', label: 'Khung giờ mặc định', category: 'operations', color: '#14b8a6' },
  { id: 'slot_requests', label: 'Yêu cầu đổi lịch', category: 'operations', color: '#059669' },
  { id: 'payment_methods', label: 'Hình thức thanh toán', category: 'operations', color: '#65a30d' },
  { id: 'system_cache', label: 'Cache tổng hợp (Server)', category: 'other', color: '#14b8a6' },
];

export const COLLECTION_MAP = COLLECTION_CATALOG.reduce((acc, item) => {
  acc[item.id] = item;
  return acc;
}, {});

export const getCollectionMeta = (collectionId) => {
  if (COLLECTION_MAP[collectionId]) return COLLECTION_MAP[collectionId];
  return {
    id: collectionId || 'unknown',
    label: collectionId || 'Không rõ',
    category: 'other',
    color: '#64748b',
  };
};

export const ROUTE_LABELS = {
  '/': 'Trang chủ',
  '/login': 'Đăng nhập',
  '/profile': 'Hồ sơ cá nhân',
  '/profile/schedule': 'Lịch học (HS)',
  '/profile/history': 'Lịch sử học (HS)',
  '/profile/missions': 'Nhiệm vụ (HS)',
  '/roadmaps': 'Lộ trình học',
  '/exams': 'Đề thi',
  '/flashcards': 'Từ vựng / Flashcards',
  '/learning': 'Luyện tập',
  '/reading': 'Đọc hiểu',
  '/review/srs': 'Ôn tập SRS',
  '/review/mistakes': 'Ôn câu sai',
  '/admin': 'Admin Dashboard',
  '/admin/data': 'Admin: Quản lý Data',
  '/admin/users': 'Admin: Người dùng',
  '/admin/schedule': 'Admin: Lịch học',
  '/admin/courses': 'Admin: Khóa & Lớp học',
  '/admin/classes': 'Admin: Lớp học',
  '/admin/roadmaps': 'Admin: Lộ trình',
  '/admin/revenue': 'Admin: Doanh thu',
  '/admin/groups': 'Admin: Nhóm',
  '/admin/user-history': 'Admin: Lịch sử HS',
  '/admin/system-monitor': 'Admin: Giám sát hệ thống',
  '/api/catalog': 'API: Catalog (CDN Miss)',
  '/api/home-feed': 'API: Home Feed (CDN Miss)',
  '/api/vocab-index': 'API: Vocab Index (CDN Miss)',
  '/api/admin-import': 'API: Admin Import',
};

export const ROLE_META = {
  Student: { label: 'Học sinh', color: '#1677ff', tagColor: 'blue' },
  Admin: { label: 'Admin', color: '#ef4444', tagColor: 'red' },
  Teacher: { label: 'Giáo viên', color: '#10b981', tagColor: 'green' },
  Guest: { label: 'Khách', color: '#94a3b8', tagColor: 'default' },
  Server: { label: 'Server API', color: '#8b5cf6', tagColor: 'purple' },
};

export const getVietnamDateKey = (date = new Date()) => {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const yyyy = vnTime.getUTCFullYear();
  const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const getVietnamHourKey = (date = new Date()) => {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return String(vnTime.getUTCHours()).padStart(2, '0');
};

export const sanitizeFirestoreKey = (raw, maxLen = 64) => {
  const cleaned = String(raw || 'unknown')
    .trim()
    .replace(/\//g, '|')
    .replace(/[.~*[\]$#]/g, '_')
    .replace(/\s+/g, '_');
  return (cleaned || 'unknown').slice(0, maxLen);
};

export const decodeRouteKey = (safeKey) => {
  if (!safeKey) return '/';
  return String(safeKey).replace(/\|/g, '/');
};

export const estimateBlazeCostUsd = ({ reads = 0, writes = 0, deletes = 0, days = 1 }) => {
  const billableReads = Math.max(0, reads - FIREBASE_QUOTAS.dailyReadsFree * days);
  const billableWrites = Math.max(0, writes - FIREBASE_QUOTAS.dailyWritesFree * days);
  const billableDeletes = Math.max(0, deletes - FIREBASE_QUOTAS.dailyDeletesFree * days);

  const readUsd = (billableReads / 100000) * FIREBASE_QUOTAS.blazeReadPer100kUsd;
  const writeUsd = (billableWrites / 100000) * FIREBASE_QUOTAS.blazeWritePer100kUsd;
  const deleteUsd = (billableDeletes / 100000) * FIREBASE_QUOTAS.blazeDeletePer100kUsd;
  return {
    totalUsd: readUsd + writeUsd + deleteUsd,
    totalVnd: Math.round((readUsd + writeUsd + deleteUsd) * FIREBASE_QUOTAS.usdToVnd),
    billableReads,
    billableWrites,
    billableDeletes,
  };
};
