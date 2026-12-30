import dayjs from 'dayjs';
import {
  COLLECTION_CATEGORIES,
  FIREBASE_QUOTAS,
  ROLE_META,
  ROUTE_LABELS,
  decodeRouteKey,
  estimateBlazeCostUsd,
  getCollectionMeta,
} from '@/shared/services/telemetryCatalog';

export const formatCompactNumber = (val) => {
  const num = Number(val || 0);
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(num >= 10_000_000 ? 0 : 1)}M`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(num >= 100_000 ? 0 : 1)}k`;
  }
  return num.toLocaleString('vi-VN');
};

export const formatFullNumber = (val) => Number(val || 0).toLocaleString('vi-VN');

export const formatRelativeTime = (iso) => {
  if (!iso) return 'Chưa có';
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return 'Chưa có';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s trước`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`;
  return dayjs(ts).format('DD/MM HH:mm');
};

/**
 * Domain-specific diagnostic playbook for collections in this platform.
 * Helps turn raw read/write numbers into root-cause clues & concrete actions.
 */
const COLLECTION_DIAGNOSTIC_PLAYBOOK = {
  exams: {
    causes: [
      'Nút "Làm mới" ở trang danh sách Đề thi (/exams) gửi ?refresh=1 lên /api/catalog làm bỏ qua cả RAM lẫn system_cache và quét lại toàn bộ bảng.',
      'Trang Admin Quản lý Data (ExamManager) và Tab Dọn dẹp đang tải full document (getAllExams) với TTL chỉ 60 giây trên /admin.',
      'Import nhiều file JSON trong ExamManager gọi refreshServerCatalogInBackground() trong vòng lặp cho từng file thay vì gom 1 lần sau khi import xong.',
    ],
    actions: [
      'Tách nút làm mới học sinh chỉ xóa cache máy (không gửi ?refresh=1 lên server); chỉ Admin mới có quyền ép tái tạo catalog.',
      'Chuyển ExamManager & TagAndCleanupTab sang đọc catalog nhẹ cho danh sách và chỉ gọi getExamById() khi mở xem/sửa 1 đề.',
      'Gom refresh catalog server đúng 1 lần sau vòng lặp batch import hoặc dùng patch cập nhật 1 mục vào system_cache/catalog_exams.',
    ],
  },
  flashcards: {
    causes: [
      'API /api/vocab-index chưa dùng tầng cache 1-doc system_cache nên mỗi lần Edge miss sẽ quét toàn bộ bộ từ vựng.',
      'Admin FlashcardManager / TagAndCleanupTab gọi getAllFlashcards() full document, hoặc học sinh bấm làm mới gửi ?refresh=1.',
      'Batch import nhiều bộ từ vựng trong FlashcardManager kích hoạt làm mới server catalog lặp lại theo từng file.',
    ],
    actions: [
      'Gắn tầng cache system_cache/vocab_index cho /api/vocab-index tương tự /api/catalog.',
      'Chuyển danh sách Admin sang getFlashcardCatalog() và chỉ tải full doc khi chỉnh sửa chi tiết.',
      'Gom thao tác làm mới catalog server 1 lần duy nhất sau khi import xong cả lô.',
    ],
  },
  quizzes: {
    causes: [
      'LearningManager hoặc TagAndCleanupTab đang tải toàn bộ bài học full document (getAllLearnings) mỗi khi quá 60s trên /admin.',
      'Nút làm mới của học sinh ở /learning gửi ?refresh=1 lên /api/catalog gây quét lại toàn bảng trên server.',
    ],
    actions: [
      'Dùng getLearningCatalog() cho bảng quản lý danh sách ở Admin và lazy-load getLearningById() khi sửa.',
      'Không cho client học sinh gửi ?refresh=1 ép server full-scan; chỉ tải lại từ CDN/system_cache.',
    ],
  },
  slots: {
    causes: [
      'Tab "Lịch học trung tâm" của học sinh (ProfileSchedule) đang gọi getAllSlots() quét toàn bộ lịch sử buổi học mọi thời đại.',
      'Trang Admin Quản lý Lịch (ScheduleManager) & Lớp học (ClassManager) đang gọi getAllSlots(true) ép đọc lại toàn bảng mỗi lần mở.',
    ],
    actions: [
      'Giới hạn truy vấn slots theo khoảng thời gian (ví dụ: tuần/tháng đang xem với where("date", ">=", ...) và where("date", "<=", ...)).',
      'Xuất lịch trung tâm công khai qua API/catalog 1-doc được cache CDN theo tuần thay vì để từng học sinh quét bảng slots.',
    ],
  },
  users: {
    causes: [
      'Hàm getAllUsers() chưa có cache RAM/IndexedDB nên mỗi lần Admin chuyển qua lại giữa Người dùng / Lớp học / Doanh thu / Lộ trình đều quét lại toàn bộ bảng.',
      'Tạo học sinh mới không nhập username hoặc đổi username đang quét cả bảng users để check trùng thay vì kiểm tra trực tiếp 1 doc.',
    ],
    actions: [
      'Thêm cache RAM + dedupeInFlight (TTL 2–5 phút) cho getAllUsers() và chỉ xóa cache khi tạo/sửa/xóa user.',
      'Kiểm tra trùng username bằng getDoc(doc(db, "users", candidate)) + query limit(1) (1–2 reads thay vì quét cả bảng).',
    ],
  },
  history: {
    causes: [
      'API /api/home-feed đang quét toàn bộ collection history mỗi chu kỳ rebuild 6 giờ để lấy 100 hoạt động gần nhất.',
      'Hàm getAllHistories() chưa có cache và được gọi lặp lại ở UserManager, ClassProgressHomeworkPanel và UserHistoryPage.',
    ],
    actions: [
      'Lưu thêm trường lastActivityAt ở cấp root của doc history/{uid} để /api/home-feed chỉ query orderBy("lastActivityAt", "desc").limit(30).',
      'Thêm cache RAM ngắn hạn (2 phút) cho getAllHistories() hoặc chỉ tải theo danh sách studentIds của lớp đang mở.',
    ],
  },
  classes: {
    causes: [
      'Tab "Lịch học trung tâm" ở trang học sinh gọi getAllClasses() quét toàn bộ các lớp thay vì lọc hoặc dùng catalog.',
      'Admin mở nhiều trang vận hành (Lớp học, Doanh thu, Lịch học) sau khi hết TTL 60s làm quét lại bảng classes.',
    ],
    actions: [
      'Tạo catalog nhẹ /api/catalog?type=classes_public cho lịch trung tâm công khai (0 client Firestore reads).',
      'Nâng TTL cache vận hành trên /admin lên 3–5 phút và chỉ clear cache khi thực sự có thao tác ghi.',
    ],
  },
  roadmaps: {
    causes: [
      'Trang Admin RoadmapManager tải toàn bộ lộ trình trực tiếp Firestore và gọi getCatalog với một số type chưa khai báo.',
      'Học sinh bấm nút làm mới trên trang Lộ trình gọi forceRefresh ép server quét lại.',
    ],
    actions: [
      'Đồng bộ danh sách catalog types hợp lệ trong RoadmapManager và dùng cache catalog_roadmaps_full ổn định trên server.',
    ],
  },
  courses: {
    causes: [
      'Nhiều trang Admin gọi getAllCourses() trực tiếp Firestore sau khi hết TTL 60s.',
    ],
    actions: [
      'Tận dụng cache dài hơn (3–5 phút) và chỉ clear khi Admin lưu/xóa khóa học.',
    ],
  },
  system_cache: {
    causes: [
      'Đây là bảng cache tổng hợp 1-doc trên server — mỗi 1 read ở đây đang thay thế cho 100–400 reads của bảng gốc.',
    ],
    actions: [
      'Mức read nhỏ trên system_cache là tín hiệu tốt; chỉ cần đảm bảo không gọi ?refresh=1 thừa để tránh write/rebuild liên tục.',
    ],
  },
};

const getVietnamHoursElapsedToday = () => {
  const now = new Date();
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const hours = vnTime.getUTCHours() + vnTime.getUTCMinutes() / 60;
  return Math.max(0.5, Math.min(24, hours));
};

/**
 * Aggregates N daily rollup documents (plus optional DB inventory snapshot)
 * into chart-ready structures, health metrics, and deep actionable diagnostics.
 */
export const aggregateTelemetryPeriod = (dailyDocs = [], inventory = null) => {
  const safeDaily = Array.isArray(dailyDocs) ? dailyDocs : [];
  const daysCount = Math.max(1, safeDaily.length);
  const lastDayIdx = safeDaily.length - 1;

  const inventoryMap = {};
  if (Array.isArray(inventory?.collections)) {
    inventory.collections.forEach((c) => {
      if (c?.id) inventoryMap[c.id] = Number(c.count) || 0;
    });
  }

  const totals = {
    reads: 0,
    writes: 0,
    deletes: 0,
    calls: 0,
    cacheHits: 0,
    sdkCacheHits: 0,
    flushes: 0,
    serverReads: 0,
    serverWrites: 0,
    serverDeletes: 0,
  };

  const dailySeries = [];
  const hourlyBuckets = Array.from({ length: 24 }, (_, h) => ({
    hour: String(h).padStart(2, '0'),
    label: `${h}h`,
    reads: 0,
    writes: 0,
    deletes: 0,
    cache: 0,
  }));

  const colMap = {};
  const routeMap = {};
  const roleMap = {};
  const userMap = {};
  const hotDocMap = {};
  const todayRoleReads = { Student: 0, Guest: 0, Admin: 0, Teacher: 0, Server: 0 };

  safeDaily.forEach((day, dayIdx) => {
    const isToday = dayIdx === lastDayIdx;
    const t = day.totals || {};
    const r = Number(t.reads) || 0;
    const w = Number(t.writes) || 0;
    const d = Number(t.deletes) || 0;
    const q = Number(t.calls) || 0;
    const c = Number(t.cacheHits) || 0;
    const sc = Number(t.sdkCacheHits) || 0;
    const fl = Number(t.flushes) || 0;
    const sr = Number(t.serverReads) || 0;
    const sw = Number(t.serverWrites) || 0;
    const sd = Number(t.serverDeletes) || 0;

    totals.reads += r;
    totals.writes += w;
    totals.deletes += d;
    totals.calls += q;
    totals.cacheHits += c;
    totals.sdkCacheHits += sc;
    totals.flushes += fl;
    totals.serverReads += sr;
    totals.serverWrites += sw;
    totals.serverDeletes += sd;

    const activeUsersCount = Object.keys(day.users || {}).length;
    const activeStudentsDay = Object.values(day.users || {}).filter(
      (u) => u && (u.role === 'Student' || u.role === 'Guest' || !u.role)
    ).length;

    const parsedDate = dayjs(day.date);
    dailySeries.push({
      date: day.date,
      label: parsedDate.isValid() ? parsedDate.format('DD/MM') : day.date,
      shortLabel: parsedDate.isValid() ? parsedDate.format('D/M') : day.date,
      reads: r,
      writes: w,
      deletes: d,
      cache: c + sc,
      totalOps: r + w + d,
      flushes: fl,
      serverReads: sr,
      activeUsers: activeUsersCount,
      activeStudents: activeStudentsDay,
    });

    // Hourly merge
    Object.entries(day.byHour || {}).forEach(([hourKey, hv]) => {
      const idx = parseInt(hourKey, 10);
      if (idx >= 0 && idx < 24 && hv) {
        hourlyBuckets[idx].reads += Number(hv.r) || 0;
        hourlyBuckets[idx].writes += Number(hv.w) || 0;
        hourlyBuckets[idx].deletes += Number(hv.d) || 0;
        hourlyBuckets[idx].cache += Number(hv.c) || 0;
      }
    });

    // Collection merge (tracking today vs previous days separately!)
    Object.entries(day.byCollection || {}).forEach(([colId, cv]) => {
      if (!cv) return;
      if (!colMap[colId]) {
        const meta = getCollectionMeta(colId);
        colMap[colId] = {
          id: colId,
          label: meta.label,
          category: meta.category,
          categoryLabel: COLLECTION_CATEGORIES[meta.category]?.label || 'Khác',
          color: meta.color,
          reads: 0,
          writes: 0,
          deletes: 0,
          calls: 0,
          cache: 0,
          todayReads: 0,
          todayWrites: 0,
          todayCalls: 0,
          todayCache: 0,
          prevReads: 0,
          prevCalls: 0,
          peakDayDate: null,
          peakDayReads: 0,
          activeDays: 0,
        };
      }
      const cr = Number(cv.r) || 0;
      const cw = Number(cv.w) || 0;
      const cd = Number(cv.d) || 0;
      const cq = Number(cv.q) || 0;
      const cc = Number(cv.c) || 0;

      colMap[colId].reads += cr;
      colMap[colId].writes += cw;
      colMap[colId].deletes += cd;
      colMap[colId].calls += cq;
      colMap[colId].cache += cc;

      if (cr > 0 || cw > 0 || cd > 0) {
        colMap[colId].activeDays += 1;
      }
      if (cr > colMap[colId].peakDayReads) {
        colMap[colId].peakDayReads = cr;
        colMap[colId].peakDayDate = day.date;
      }

      if (isToday) {
        colMap[colId].todayReads += cr;
        colMap[colId].todayWrites += cw;
        colMap[colId].todayCalls += cq;
        colMap[colId].todayCache += cc;
      } else {
        colMap[colId].prevReads += cr;
        colMap[colId].prevCalls += cq;
      }
    });

    // Route merge
    Object.entries(day.byRoute || {}).forEach(([safeKey, rv]) => {
      if (!rv) return;
      const route = decodeRouteKey(safeKey);
      if (!routeMap[route]) {
        routeMap[route] = {
          route,
          label: ROUTE_LABELS[route] || route,
          reads: 0,
          writes: 0,
          deletes: 0,
          cache: 0,
          todayReads: 0,
          todayWrites: 0,
        };
      }
      const rr = Number(rv.r) || 0;
      const rw = Number(rv.w) || 0;
      routeMap[route].reads += rr;
      routeMap[route].writes += rw;
      routeMap[route].deletes += Number(rv.d) || 0;
      routeMap[route].cache += Number(rv.c) || 0;
      if (isToday) {
        routeMap[route].todayReads += rr;
        routeMap[route].todayWrites += rw;
      }
    });

    // Role merge
    Object.entries(day.byRole || {}).forEach(([role, rv]) => {
      if (!rv) return;
      if (!roleMap[role]) {
        const meta = ROLE_META[role] || { label: role, color: '#64748b', tagColor: 'default' };
        roleMap[role] = {
          role,
          label: meta.label,
          color: meta.color,
          tagColor: meta.tagColor,
          reads: 0,
          writes: 0,
          deletes: 0,
          cache: 0,
          todayReads: 0,
        };
      }
      const rr = Number(rv.r) || 0;
      roleMap[role].reads += rr;
      roleMap[role].writes += Number(rv.w) || 0;
      roleMap[role].deletes += Number(rv.d) || 0;
      roleMap[role].cache += Number(rv.c) || 0;
      if (isToday) {
        roleMap[role].todayReads += rr;
        if (todayRoleReads[role] !== undefined) {
          todayRoleReads[role] += rr;
        }
      }
    });

    // User merge
    Object.entries(day.users || {}).forEach(([uid, uv]) => {
      if (!uv) return;
      if (!userMap[uid]) {
        userMap[uid] = {
          id: uid,
          name: uv.n || uv.u || uid,
          username: uv.u || uid,
          role: uv.role || 'Student',
          reads: 0,
          writes: 0,
          deletes: 0,
          calls: 0,
          cache: 0,
          sessions: 0,
          todayReads: 0,
          todayWrites: 0,
          lastAt: uv.lastAt || null,
          cols: {},
        };
      }
      const target = userMap[uid];
      if (uv.n && uv.n !== uid) target.name = uv.n;
      if (uv.u && uv.u !== uid) target.username = uv.u;
      if (uv.role) target.role = uv.role;
      const ur = Number(uv.r) || 0;
      const uw = Number(uv.w) || 0;
      target.reads += ur;
      target.writes += uw;
      target.deletes += Number(uv.d) || 0;
      target.calls += Number(uv.q) || 0;
      target.cache += Number(uv.c) || 0;
      target.sessions += Number(uv.s) || 0;
      if (isToday) {
        target.todayReads += ur;
        target.todayWrites += uw;
      }
      if (uv.lastAt && (!target.lastAt || uv.lastAt > target.lastAt)) {
        target.lastAt = uv.lastAt;
      }
      if (uv.cols && typeof uv.cols === 'object') {
        Object.entries(uv.cols).forEach(([cId, cnt]) => {
          target.cols[cId] = (target.cols[cId] || 0) + (Number(cnt) || 0);
        });
      }
    });

    // Hot docs merge
    Object.entries(day.hotDocs || {}).forEach(([safeDocKey, dv]) => {
      if (!dv) return;
      const decoded = decodeRouteKey(safeDocKey);
      if (!hotDocMap[decoded]) {
        const [colId, ...rest] = decoded.split('/');
        hotDocMap[decoded] = {
          path: decoded,
          collection: colId || 'unknown',
          collectionLabel: getCollectionMeta(colId).label,
          docId: rest.join('/') || decoded,
          reads: 0,
          writes: 0,
          deletes: 0,
          todayReads: 0,
          todayWrites: 0,
        };
      }
      const dr = Number(dv.r) || 0;
      const dw = Number(dv.w) || 0;
      hotDocMap[decoded].reads += dr;
      hotDocMap[decoded].writes += dw;
      hotDocMap[decoded].deletes += Number(dv.d) || 0;
      if (isToday) {
        hotDocMap[decoded].todayReads += dr;
        hotDocMap[decoded].todayWrites += dw;
      }
    });
  });

  const totalSavedReads = totals.cacheHits + totals.sdkCacheHits;
  const totalReadDemand = totals.reads + totalSavedReads;
  const cacheHitRate =
    totalReadDemand > 0 ? Math.round((totalSavedReads / totalReadDemand) * 100) : 0;
  const totalBilledOps = totals.reads + totals.writes + totals.deletes;

  const collections = Object.values(colMap)
    .map((item) => {
      const totalOps = item.reads + item.writes + item.deletes;
      const avgDocsPerCall = item.calls > 0 ? Number((item.reads / item.calls).toFixed(1)) : 0;
      const todayAvgDocsPerCall =
        item.todayCalls > 0 ? Number((item.todayReads / item.todayCalls).toFixed(1)) : 0;
      const prevAvgDocsPerCall =
        item.prevCalls > 0 ? Number((item.prevReads / item.prevCalls).toFixed(1)) : 0;
      const demand = item.reads + item.cache;
      const cacheRate = demand > 0 ? Math.round((item.cache / demand) * 100) : 0;
      const inventoryCount = inventoryMap[item.id] ?? null;
      const estimatedFullScans =
        inventoryCount && inventoryCount >= 15 && item.reads >= inventoryCount
          ? Math.round(item.reads / inventoryCount)
          : null;
      const isHeavyPeriod = item.reads >= 50 && avgDocsPerCall >= 25;
      const isHeavyToday = item.todayReads >= 30 && todayAvgDocsPerCall >= 25;
      const scanStatus = isHeavyToday
        ? 'active'
        : isHeavyPeriod
          ? daysCount > 1
            ? 'historical'
            : 'active'
          : 'normal';

      return {
        ...item,
        totalOps,
        avgDocsPerCall,
        todayAvgDocsPerCall,
        prevAvgDocsPerCall,
        cacheRate,
        inventoryCount,
        estimatedFullScans,
        scanStatus,
        sharePct: totalBilledOps > 0 ? Number(((totalOps / totalBilledOps) * 100).toFixed(1)) : 0,
        readSharePct: totals.reads > 0 ? Number(((item.reads / totals.reads) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.totalOps - a.totalOps);

  const routes = Object.values(routeMap)
    .map((item) => {
      const totalOps = item.reads + item.writes + item.deletes;
      const demand = item.reads + item.cache;
      const cacheRate = demand > 0 ? Math.round((item.cache / demand) * 100) : 0;
      return {
        ...item,
        totalOps,
        cacheRate,
        sharePct: totalBilledOps > 0 ? Number(((totalOps / totalBilledOps) * 100).toFixed(1)) : 0,
        readSharePct: totals.reads > 0 ? Number(((item.reads / totals.reads) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.totalOps - a.totalOps);

  const roles = Object.values(roleMap)
    .map((item) => {
      const totalOps = item.reads + item.writes + item.deletes;
      return {
        ...item,
        totalOps,
        sharePct: totalBilledOps > 0 ? Number(((totalOps / totalBilledOps) * 100).toFixed(1)) : 0,
        readSharePct: totals.reads > 0 ? Number(((item.reads / totals.reads) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.totalOps - a.totalOps);

  const users = Object.values(userMap)
    .map((u) => {
      const totalOps = u.reads + u.writes + u.deletes;
      const demand = u.reads + u.cache;
      const cacheRate = demand > 0 ? Math.round((u.cache / demand) * 100) : 0;
      const topCols = Object.entries(u.cols)
        .map(([colId, ops]) => ({
          id: colId,
          label: getCollectionMeta(colId).label,
          color: getCollectionMeta(colId).color,
          ops,
        }))
        .sort((a, b) => b.ops - a.ops);
      return {
        ...u,
        totalOps,
        cacheRate,
        sharePct: totalBilledOps > 0 ? Number(((totalOps / totalBilledOps) * 100).toFixed(1)) : 0,
        topCols,
        topCol: topCols[0] || null,
      };
    })
    .sort((a, b) => b.totalOps - a.totalOps);

  const hotDocs = Object.values(hotDocMap)
    .map((d) => ({ ...d, totalOps: d.reads + d.writes + d.deletes }))
    .sort((a, b) => b.totalOps - a.totalOps)
    .slice(0, 20);

  // Today's snapshot (latest day in array)
  const todayStats = dailySeries[dailySeries.length - 1] || {
    date: null,
    reads: 0,
    writes: 0,
    deletes: 0,
    cache: 0,
    flushes: 0,
    serverReads: 0,
    activeUsers: 0,
    activeStudents: 0,
  };

  // Quota utilization (based on latest day vs Spark daily limits)
  const todayQuota = {
    readsPct: Math.min(
      999,
      Number(((todayStats.reads / FIREBASE_QUOTAS.dailyReadsFree) * 100).toFixed(1))
    ),
    writesPct: Math.min(
      999,
      Number(((todayStats.writes / FIREBASE_QUOTAS.dailyWritesFree) * 100).toFixed(1))
    ),
    deletesPct: Math.min(
      999,
      Number(((todayStats.deletes / FIREBASE_QUOTAS.dailyDeletesFree) * 100).toFixed(1))
    ),
  };

  // End-of-day projection (GMT+7)
  const vnHoursElapsed = getVietnamHoursElapsedToday();
  const projectionScale = vnHoursElapsed >= 1 ? 24 / vnHoursElapsed : 1;
  const projectedReads = Math.round(todayStats.reads * projectionScale);
  const projectedWrites = Math.round(todayStats.writes * projectionScale);
  const eodProjection = {
    vnHoursElapsed: Number(vnHoursElapsed.toFixed(1)),
    projectedReads,
    projectedWrites,
    projectedReadsPct: Number(
      ((projectedReads / FIREBASE_QUOTAS.dailyReadsFree) * 100).toFixed(1)
    ),
    projectedWritesPct: Number(
      ((projectedWrites / FIREBASE_QUOTAS.dailyWritesFree) * 100).toFixed(1)
    ),
    dailyHeadroomReads: Math.max(0, FIREBASE_QUOTAS.dailyReadsFree - projectedReads),
  };

  // Traffic attribution (Student/Guest vs Admin/Teacher vs Server API)
  const studentReads =
    (roleMap.Student?.reads || 0) + (roleMap.Guest?.reads || 0);
  const adminReads =
    (roleMap.Admin?.reads || 0) + (roleMap.Teacher?.reads || 0);
  const serverReads = roleMap.Server?.reads || totals.serverReads || 0;
  const attributedTotal = Math.max(1, studentReads + adminReads + serverReads);

  const trafficAttribution = {
    studentReads,
    adminReads,
    serverReads,
    studentPct: totals.reads > 0 ? Math.round((studentReads / attributedTotal) * 100) : 0,
    adminPct: totals.reads > 0 ? Math.round((adminReads / attributedTotal) * 100) : 0,
    serverPct: totals.reads > 0 ? Math.round((serverReads / attributedTotal) * 100) : 0,
    todayStudentReads: (todayRoleReads.Student || 0) + (todayRoleReads.Guest || 0),
    todayAdminReads: (todayRoleReads.Admin || 0) + (todayRoleReads.Teacher || 0),
    todayServerReads: todayRoleReads.Server || todayStats.serverReads || 0,
  };

  // Efficiency per active user / student
  const activeStudentsList = users.filter(
    (u) => u.role === 'Student' || u.role === 'Guest'
  );
  const activeStudentsCount = activeStudentsList.length;
  const totalStudentUserReads = activeStudentsList.reduce((s, u) => s + u.reads, 0);
  const readsPerStudent =
    activeStudentsCount > 0
      ? Math.round(totalStudentUserReads / activeStudentsCount)
      : 0;
  const readsPerStudentPerDay =
    activeStudentsCount > 0
      ? Math.round(totalStudentUserReads / activeStudentsCount / daysCount)
      : 0;
  const todayActiveStudents = users.filter(
    (u) => (u.role === 'Student' || u.role === 'Guest') && u.todayReads > 0
  ).length;
  const todayReadsPerStudent =
    todayActiveStudents > 0
      ? Math.round(trafficAttribution.todayStudentReads / todayActiveStudents)
      : 0;

  // Daily spike detector (only meaningful for >= 3 days)
  let dailySpike = null;
  if (dailySeries.length >= 3) {
    const sortedDays = [...dailySeries].sort((a, b) => b.reads - a.reads);
    const topDay = sortedDays[0];
    const otherDays = sortedDays.slice(1);
    const avgOther =
      otherDays.reduce((sum, d) => sum + d.reads, 0) / Math.max(1, otherDays.length);
    if (topDay.reads >= 500 && topDay.reads >= Math.max(avgOther * 2.2, 400)) {
      const shareOfPeriodReads =
        totals.reads > 0 ? Math.round((topDay.reads / totals.reads) * 100) : 0;
      dailySpike = {
        date: topDay.date,
        label: topDay.label,
        reads: topDay.reads,
        avgOther: Math.round(avgOther),
        multiplier: avgOther > 0 ? Number((topDay.reads / avgOther).toFixed(1)) : null,
        sharePct: shareOfPeriodReads,
        isToday: topDay.date === todayStats.date,
      };
    }
  }

  const estimatedCost = estimateBlazeCostUsd({
    reads: totals.reads,
    writes: totals.writes,
    deletes: totals.deletes,
    days: daysCount,
  });

  // =========================================================================
  // Deep Smart Diagnostics & Optimization Advisor (0 extra Firestore reads!)
  // =========================================================================
  const insights = [];

  // 1. Quota & End-of-Day Projection
  if (todayQuota.readsPct >= 70) {
    insights.push({
      id: 'quota-reads-high',
      level: todayQuota.readsPct >= 95 ? 'error' : 'warning',
      category: 'active',
      statusTag: 'Hạn mức hôm nay',
      title: `Lượt Read hôm nay đạt ${todayQuota.readsPct}% hạn mức miễn phí`,
      summary: `Đã dùng ${formatFullNumber(todayStats.reads)} / 50.000 reads hôm nay; dự báo cuối ngày khoảng ${formatCompactNumber(eodProjection.projectedReads)} reads.`,
      evidence: [
        { label: 'Hôm nay', value: `${formatFullNumber(todayStats.reads)} reads (${todayQuota.readsPct}%)` },
        { label: 'Dự báo 24h', value: `${formatCompactNumber(eodProjection.projectedReads)} reads (${eodProjection.projectedReadsPct}%)` },
        { label: 'Server / Admin', value: `Server ${formatCompactNumber(trafficAttribution.todayServerReads)} · Admin ${formatCompactNumber(trafficAttribution.todayAdminReads)}` },
      ],
      causes: [
        'Có collection đang bị quét toàn bảng liên tục hoặc tỷ lệ cache miss cao trong ngày hôm nay.',
      ],
      actions: [
        'Kiểm tra ngay các mục có nhãn "Đang xảy ra hôm nay" bên dưới và tab Loại dữ liệu.',
        'Xác minh không có người dùng/tab nào gửi ?refresh=1 liên tục lên /api/catalog.',
      ],
      targetTab: 'collections',
    });
  } else if (
    vnHoursElapsed >= 3 &&
    todayStats.reads >= 5000 &&
    eodProjection.projectedReadsPct >= 85
  ) {
    insights.push({
      id: 'quota-reads-forecast',
      level: 'warning',
      category: 'active',
      statusTag: 'Dự báo cuối ngày',
      title: `Tốc độ hiện tại có thể chạm ${eodProjection.projectedReadsPct}% quota cuối ngày`,
      summary: `Sau ${eodProjection.vnHoursElapsed}h hôm nay đã đọc ${formatFullNumber(todayStats.reads)} reads (dự phóng ~${formatCompactNumber(eodProjection.projectedReads)} reads/24h).`,
      evidence: [
        { label: 'Đã đọc hôm nay', value: formatFullNumber(todayStats.reads) },
        { label: 'Dự báo cuối ngày', value: `~${formatCompactNumber(eodProjection.projectedReads)} reads` },
      ],
      causes: [
        'Lưu lượng tập trung cao điểm hoặc một tác vụ Admin/Import đang quét nhiều document.',
      ],
      actions: [
        'Bấm sang biểu đồ "Theo giờ" để xác định khung giờ tăng vọt và đối chiếu với tab Người dùng.',
      ],
      targetTab: 'users',
    });
  }

  if (todayQuota.writesPct >= 70) {
    insights.push({
      id: 'quota-writes-high',
      level: todayQuota.writesPct >= 95 ? 'error' : 'warning',
      category: 'active',
      statusTag: 'Hạn mức Write',
      title: `Lượt Write hôm nay đạt ${todayQuota.writesPct}% hạn mức miễn phí`,
      summary: `${formatFullNumber(todayStats.writes)} / 20.000 writes. Kiểm tra thao tác import hàng loạt hoặc tự động lưu quá dày.`,
      evidence: [
        { label: 'Hôm nay', value: `${formatFullNumber(todayStats.writes)} writes (${todayQuota.writesPct}%)` },
        { label: 'Dự báo 24h', value: `~${formatCompactNumber(eodProjection.projectedWrites)} writes` },
      ],
      causes: [
        'Tác vụ import dữ liệu lớn, cập nhật lịch học hàng loạt hoặc 1 tài liệu bị ghi lặp lại liên tục.',
      ],
      actions: [
        'Kiểm tra danh sách "Tài liệu nóng" ở tab Loại dữ liệu để phát hiện document bị ghi dày.',
      ],
      targetTab: 'collections',
    });
  }

  // 2. Heavy-Scan Collection Detector (ALL heavy collections, Active vs Historical!)
  const heavyScanCols = collections.filter(
    (c) => c.id !== 'system_cache' && c.reads >= 50 && c.avgDocsPerCall >= 25
  );

  heavyScanCols.slice(0, 4).forEach((col) => {
    const playbook = COLLECTION_DIAGNOSTIC_PLAYBOOK[col.id] || null;
    const isActiveToday = col.scanStatus === 'active';
    const isHistoricalOnly = col.scanStatus === 'historical';

    const evidence = [
      {
        label: `Kỳ ${daysCount} ngày`,
        value: `${formatFullNumber(col.reads)} R / ${col.calls} lần (${col.avgDocsPerCall}/lần)`,
      },
      {
        label: 'Hôm nay',
        value:
          col.todayReads > 0 || col.todayCalls > 0
            ? `${formatFullNumber(col.todayReads)} R / ${col.todayCalls} lần (${col.todayAvgDocsPerCall}/lần)`
            : '0 reads hôm nay',
      },
    ];
    if (col.inventoryCount !== null && col.inventoryCount > 0) {
      evidence.push({
        label: 'Quy mô bảng',
        value: col.estimatedFullScans
          ? `${formatFullNumber(col.inventoryCount)} docs (~${col.estimatedFullScans} lần full-scan)`
          : `${formatFullNumber(col.inventoryCount)} docs`,
      });
    }
    if (col.peakDayDate && daysCount > 1) {
      const peakLabel = dayjs(col.peakDayDate).isValid()
        ? dayjs(col.peakDayDate).format('DD/MM')
        : col.peakDayDate;
      evidence.push({
        label: 'Ngày cao nhất',
        value: `${peakLabel}: ${formatFullNumber(col.peakDayReads)} R`,
      });
    }

    const savableReads = Math.max(0, Math.round(col.reads * 0.85));

    insights.push({
      id: `heavy-scan-${col.id}`,
      level: isActiveToday ? 'warning' : 'info',
      category: isActiveToday ? 'active' : 'historical',
      statusTag: isActiveToday
        ? 'Đang xảy ra hôm nay'
        : 'Tồn đọng ngày cũ · Hôm nay đã ổn',
      title: isHistoricalOnly
        ? `"${col.label}": ${col.avgDocsPerCall} docs/lần chủ yếu từ ngày cũ`
        : `"${col.label}" đang đọc trung bình ${col.avgDocsPerCall} docs/lần gọi`,
      summary: isHistoricalOnly
        ? `Trong ${daysCount} ngày có ${formatFullNumber(col.reads)} reads (${col.avgDocsPerCall}/lần), nhưng hôm nay chỉ ${formatFullNumber(col.todayReads)} reads (${col.todayAvgDocsPerCall}/lần). Dấu hiệu đợt tối ưu gần đây đã phát huy tác dụng — vẫn nên khóa các điểm quét còn sót ở Admin/nút Refresh.`
        : `Đang phát sinh quét nhiều tài liệu mỗi truy vấn (${formatFullNumber(col.todayReads)} reads hôm nay, TB ${col.todayAvgDocsPerCall}/lần; cả kỳ ${formatFullNumber(col.reads)} reads / ${col.calls} lần).`,
      evidence,
      causes: playbook?.causes || [
        `Đang có truy vấn getDocs(collection(db, "${col.id}")) không giới hạn limit() hoặc thiếu lớp cache/catalog CDN.`,
      ],
      actions: playbook?.actions || [
        `Chuyển danh sách "${col.label}" sang catalog CDN + system_cache 1-doc, hoặc thêm điều kiện where()/limit().`,
      ],
      estimatedSavings:
        savableReads >= 100
          ? `Có thể giảm ~${formatCompactNumber(savableReads)} reads/${daysCount} ngày`
          : null,
      targetTab: 'collections',
    });
  });

  // 3. Historical Spike Anomaly Detector
  if (dailySpike && !dailySpike.isToday) {
    insights.push({
      id: 'historical-spike',
      level: 'info',
      category: 'historical',
      statusTag: 'Đột biến lịch sử',
      title: `Ngày ${dailySpike.label} chiếm ${dailySpike.sharePct}% tổng lượt đọc cả kỳ`,
      summary: `Ngày ${dailySpike.label} ghi nhận ${formatFullNumber(dailySpike.reads)} reads (cao gấp ${dailySpike.multiplier || 'nhiều'}× trung bình các ngày khác: ${formatFullNumber(dailySpike.avgOther)} reads/ngày). Hôm nay hiện ở mức ${formatFullNumber(todayStats.reads)} reads.`,
      evidence: [
        { label: `Đỉnh ${dailySpike.label}`, value: `${formatFullNumber(dailySpike.reads)} reads` },
        { label: 'TB ngày khác', value: `${formatFullNumber(dailySpike.avgOther)} reads/ngày` },
        { label: 'Hôm nay', value: `${formatFullNumber(todayStats.reads)} reads` },
      ],
      causes: [
        'Số liệu gộp 7–30 ngày đang bị kéo cao bởi một ngày đột biến trước đó (ví dụ đợt deploy/import hoặc trước khi vá cache).',
      ],
      actions: [
        'Chuyển bộ lọc thời gian sang "Hôm nay" ở đầu trang để đánh giá đúng trạng thái vận hành hiện tại.',
      ],
    });
  }

  // 4. Read-per-Student Efficiency (Core goal: low users shouldn't cause high reads!)
  if (activeStudentsCount >= 1 && readsPerStudentPerDay >= 80) {
    insights.push({
      id: 'student-read-intensity',
      level: readsPerStudentPerDay >= 200 ? 'warning' : 'info',
      category: todayReadsPerStudent >= 80 ? 'active' : 'historical',
      statusTag: todayReadsPerStudent >= 80 ? 'Hiệu suất Học sinh' : 'Tồn đọng ngày cũ',
      title: `Trung bình ${formatFullNumber(readsPerStudentPerDay)} reads / học sinh / ngày`,
      summary: `Với ${activeStudentsCount} học sinh hoạt động nhưng trung bình mỗi em tiêu tốn ${formatFullNumber(readsPerStudentPerDay)} reads/ngày (mục tiêu lý tưởng ≤ 20–30 reads/HS/ngày).`,
      evidence: [
        { label: 'HS hoạt động', value: `${activeStudentsCount} HS` },
        { label: 'TB kỳ này', value: `${formatFullNumber(readsPerStudentPerDay)} R/HS/ngày` },
        { label: 'Hôm nay', value: todayActiveStudents > 0 ? `${formatFullNumber(todayReadsPerStudent)} R/HS (${todayActiveStudents} HS)` : 'Chưa có HS đọc hôm nay' },
      ],
      causes: [
        'Học sinh mở trang danh mục bị fallback về Firestore, bấm nút Làm mới (?refresh=1), hoặc vào tab Lịch trung tâm quét toàn bộ slots/classes.',
      ],
      actions: [
        'Kiểm tra tab Người dùng (lọc vai trò "Học sinh") để xem học sinh nào đọc nhiều nhất và collection nào đứng đầu.',
        'Đảm bảo mọi luồng học sinh đều đi qua CDN Catalog + IndexedDB 6 giờ + truy vấn scoped theo studentId.',
      ],
      targetTab: 'users',
    });
  }

  // 5. Server API / CDN Miss Pressure
  if (trafficAttribution.serverReads >= 400 && trafficAttribution.serverPct >= 30) {
    const serverRoutes = routes
      .filter((r) => r.route.startsWith('/api/'))
      .sort((a, b) => b.reads - a.reads);
    const topServerRoute = serverRoutes[0];
    const isTodayServerHigh = trafficAttribution.todayServerReads >= 300;
    insights.push({
      id: 'server-cdn-miss',
      level: isTodayServerHigh ? 'warning' : 'info',
      category: isTodayServerHigh ? 'active' : 'historical',
      statusTag: isTodayServerHigh ? 'Server API hôm nay' : 'Server API (Kỳ này)',
      title: `Server API chiếm ${trafficAttribution.serverPct}% tổng lượt đọc (${formatCompactNumber(trafficAttribution.serverReads)} R)`,
      summary: topServerRoute
        ? `Đứng đầu là ${topServerRoute.label} với ${formatFullNumber(topServerRoute.reads)} reads (hôm nay: ${formatFullNumber(topServerRoute.todayReads)} reads).`
        : 'Server serverless đang phải quét Firestore nhiều hơn dự kiến do bỏ qua cache 1-doc hoặc Edge miss.',
      evidence: [
        { label: 'Server cả kỳ', value: `${formatFullNumber(trafficAttribution.serverReads)} R (${trafficAttribution.serverPct}%)` },
        { label: 'Server hôm nay', value: `${formatFullNumber(trafficAttribution.todayServerReads)} R` },
        ...(topServerRoute
          ? [{ label: 'Endpoint chính', value: `${topServerRoute.route} (${formatCompactNumber(topServerRoute.reads)} R)` }]
          : []),
      ],
      causes: [
        'Request có tham số ?refresh=1 (từ nút làm mới hoặc vòng lặp import) bỏ qua cả RAM lẫn system_cache và ép full-scan.',
        'API /api/vocab-index chưa dùng tầng system_cache 1-doc, hoặc /api/home-feed đang quét toàn bảng history mỗi 6 giờ.',
      ],
      actions: [
        'Chặn học sinh gửi ?refresh=1 lên /api/catalog; dùng incremental update (patch 1 item vào system_cache) khi Admin sửa 1 đề/bài.',
        'Bổ sung system_cache cho /api/vocab-index và dùng limit(30) theo lastActivityAt cho /api/home-feed.',
      ],
      targetTab: 'collections',
    });
  }

  // 6. Admin vs Student Traffic Attribution
  if (trafficAttribution.adminReads >= 300 && trafficAttribution.adminPct >= 45) {
    const adminRoutes = routes
      .filter((r) => r.route.startsWith('/admin'))
      .sort((a, b) => b.reads - a.reads);
    const topAdminRoute = adminRoutes[0];
    insights.push({
      id: 'admin-traffic-share',
      level: 'info',
      category: 'architecture',
      statusTag: 'Lưu lượng Quản trị',
      title: `Tác vụ Admin/GV chiếm ${trafficAttribution.adminPct}% tổng lượt đọc`,
      summary: `Học sinh chỉ tạo ${trafficAttribution.studentPct}% reads — phần lớn lượt đọc đến từ trang quản trị${topAdminRoute ? ` (nhiều nhất tại ${topAdminRoute.label}: ${formatCompactNumber(topAdminRoute.reads)} R)` : ''}.`,
      evidence: [
        { label: 'Admin / GV', value: `${formatFullNumber(trafficAttribution.adminReads)} R (${trafficAttribution.adminPct}%)` },
        { label: 'Học sinh / Khách', value: `${formatFullNumber(trafficAttribution.studentReads)} R (${trafficAttribution.studentPct}%)` },
        ...(topAdminRoute
          ? [{ label: 'Trang Admin chính', value: `${topAdminRoute.label} (${formatCompactNumber(topAdminRoute.reads)} R)` }]
          : []),
      ],
      causes: [
        'TTL cache trên route /admin đang đặt ngắn (60 giây) và các hàm getAllUsers(), getAllHistories() chưa có cache RAM.',
        'Trang Quản lý Data (ExamManager, FlashcardManager, LearningManager) tải full document thay vì đọc catalog nhẹ.',
      ],
      actions: [
        'Chuyển bảng danh sách Admin DataManager sang catalog + chỉ tải 1 doc khi bấm sửa.',
        'Bật cache RAM 3–5 phút cho getAllUsers(), getAllHistories(), getAllSlots() kèm tự xóa cache khi Admin ghi thay đổi.',
      ],
      targetTab: 'users',
    });
  }

  // 7. Route Bottleneck Detector
  const topRoute = routes[0];
  if (
    topRoute &&
    !topRoute.route.startsWith('/api/') &&
    topRoute.reads >= 250 &&
    topRoute.readSharePct >= 35
  ) {
    insights.push({
      id: `route-bottleneck-${topRoute.route}`,
      level: topRoute.todayReads >= 200 ? 'warning' : 'info',
      category: topRoute.todayReads >= 200 ? 'active' : 'architecture',
      statusTag: 'Điểm nghẽn trang',
      title: `Trang "${topRoute.label}" chiếm ${topRoute.readSharePct}% tổng lượt đọc`,
      summary: `Riêng ${topRoute.route} phát sinh ${formatFullNumber(topRoute.reads)} reads (${formatFullNumber(topRoute.todayReads)} reads hôm nay), tỉ lệ Cache Hit đạt ${topRoute.cacheRate}%.`,
      evidence: [
        { label: 'Route', value: topRoute.route },
        { label: 'Lượt đọc', value: `${formatFullNumber(topRoute.reads)} R (${topRoute.readSharePct}%)` },
        { label: 'Cache Hit tại trang', value: `${topRoute.cacheRate}%` },
      ],
      causes: [
        'Trang này có thể đang tải nhiều collection cùng lúc, thiếu cache hoặc gọi forceRefresh khi mount/chuyển tab.',
      ],
      actions: [
        'Kiểm tra tab "Kho & Trực tiếp" (Live Session Inspector) khi mở trang này để thấy chính xác từng lệnh getDocs/getDoc phát sinh.',
      ],
      targetTab: 'live',
    });
  }

  // 8. Cache Blind-Spot Detector (Content collections that SHOULD have high cache hit)
  const lowCacheContentCols = collections.filter(
    (c) =>
      c.category === 'content' &&
      c.reads >= 100 &&
      c.cacheRate < 45
  );
  if (lowCacheContentCols.length > 0) {
    const names = lowCacheContentCols.slice(0, 3).map((c) => c.label).join(', ');
    insights.push({
      id: 'cache-blindspot',
      level: 'info',
      category: 'architecture',
      statusTag: 'Điểm mù Cache',
      title: `Nội dung tĩnh có Cache Hit thấp: ${names}`,
      summary: `Các bảng nội dung học tập ít thay đổi nhưng đang có tỉ lệ Cache Hit dưới 45% (mục tiêu ≥ 80%).`,
      evidence: lowCacheContentCols.slice(0, 3).map((c) => ({
        label: c.label,
        value: `Cache ${c.cacheRate}% (${formatCompactNumber(c.reads)} R / ${formatCompactNumber(c.cache)} cứu)`,
      })),
      causes: [
        'Một số luồng vẫn gọi getAll*() trực tiếp Firestore thay vì getCatalog(), hoặc cache chi tiết (getById) chưa được tận dụng tối đa.',
      ],
      actions: [
        'Ưu tiên đọc từ Catalog CDN + IndexedDB (6h) cho mọi màn hình danh sách kể cả Admin.',
      ],
      targetTab: 'collections',
    });
  }

  // 9. Hot Document Contention / Repeated Access Detector
  const hottestWriteDoc = [...hotDocs].sort((a, b) => b.writes - a.writes)[0];
  if (hottestWriteDoc && hottestWriteDoc.writes >= 40) {
    insights.push({
      id: `hot-write-doc-${hottestWriteDoc.path}`,
      level: hottestWriteDoc.todayWrites >= 30 ? 'warning' : 'info',
      category: hottestWriteDoc.todayWrites >= 30 ? 'active' : 'architecture',
      statusTag: 'Tài liệu ghi dày',
      title: `Document "${hottestWriteDoc.collectionLabel}/${hottestWriteDoc.docId}" bị ghi ${formatFullNumber(hottestWriteDoc.writes)} lần`,
      summary: `Tần suất ghi tập trung cao vào 1 document (hôm nay: ${hottestWriteDoc.todayWrites} writes). Nên kiểm tra debounce hoặc gom lô (batch).`,
      evidence: [
        { label: 'Đường dẫn', value: hottestWriteDoc.path },
        { label: 'Tổng Write', value: `${formatFullNumber(hottestWriteDoc.writes)} W` },
        { label: 'Hôm nay', value: `${formatFullNumber(hottestWriteDoc.todayWrites)} W` },
      ],
      causes: [
        'Có thể lưu từng thao tác nhỏ lẻ lên Firestore thay vì lưu tạm trên máy và đồng bộ gom 1 lần khi hoàn tất/chuyển trang.',
      ],
      actions: [
        'Áp dụng mô hình local-first + debounced sync hoặc chỉ ghi khi nộp bài / rời phiên.',
      ],
      targetTab: 'collections',
    });
  }

  // 10. Overall Cache Efficiency Praise / Warning
  if (totalReadDemand >= 100 && cacheHitRate >= 55) {
    insights.push({
      id: 'cache-healthy',
      level: 'success',
      category: 'healthy',
      statusTag: 'Cache hiệu quả',
      title: `Hệ thống Cache & CDN đang tiết kiệm ${cacheHitRate}% lượt đọc`,
      summary: `Đã chặn được ${formatFullNumber(totalSavedReads)} lượt đọc khỏi Firestore nhờ RAM, IndexedDB, SDK Cache và Vercel Edge CDN.`,
      evidence: [
        { label: 'Lượt đọc chặn được', value: formatFullNumber(totalSavedReads) },
        { label: 'Đọc thật Firestore', value: formatFullNumber(totals.reads) },
        { label: 'Tỉ lệ tiết kiệm', value: `${cacheHitRate}%` },
      ],
      causes: [],
      actions: [],
    });
  } else if (totalReadDemand >= 200 && cacheHitRate < 35) {
    insights.push({
      id: 'cache-low',
      level: 'warning',
      category: 'architecture',
      statusTag: 'Cache Hit thấp',
      title: `Tỉ lệ Cache Hit toàn hệ thống mới đạt ${cacheHitRate}%`,
      summary: `Phần lớn nhu cầu đọc đang đi thẳng vào Firestore thay vì RAM/IndexedDB/CDN.`,
      evidence: [
        { label: 'Cache Hit', value: `${cacheHitRate}%` },
        { label: 'Đọc thật', value: formatFullNumber(totals.reads) },
        { label: 'Cứu được', value: formatFullNumber(totalSavedReads) },
      ],
      causes: [
        'Nhiều truy vấn Admin chưa có cache hoặc người dùng mới tải lần đầu / bị xóa cache thường xuyên.',
      ],
      actions: [
        'Bổ sung cache RAM cho các bảng vận hành (users, history, slots) và hạn chế forceRefresh không cần thiết.',
      ],
      targetTab: 'collections',
    });
  }

  // 11. Single-User Concentration
  if (users.length >= 3 && users[0].sharePct >= 40 && users[0].totalOps >= 100) {
    insights.push({
      id: 'top-user-share',
      level: 'info',
      category: users[0].role === 'Admin' ? 'architecture' : 'active',
      statusTag: users[0].role === 'Admin' ? 'Tài khoản Admin' : 'Tập trung 1 User',
      title: `${users[0].name} (${users[0].role}) chiếm ${users[0].sharePct}% lưu lượng kỳ này`,
      summary: `${formatFullNumber(users[0].reads)} reads, ${formatFullNumber(users[0].writes)} writes${users[0].topCol ? ` — chủ yếu tại "${users[0].topCol.label}"` : ''}.`,
      evidence: [
        { label: 'Người dùng', value: `${users[0].name} (${users[0].role})` },
        { label: 'Read / Write', value: `${formatCompactNumber(users[0].reads)} R · ${formatCompactNumber(users[0].writes)} W` },
        { label: 'Cache Hit', value: `${users[0].cacheRate}%` },
      ],
      causes:
        users[0].role === 'Admin'
          ? ['Lưu lượng lớn đến từ thao tác quản trị / import / kiểm thử của Admin.']
          : ['Một học sinh có lưu lượng bất thường (có thể bấm làm mới liên tục hoặc mở nhiều tab).'],
      actions:
        users[0].role === 'Admin'
          ? ['Có thể tắt công tắc "Ghi nhận từ trình duyệt này" trong Cài đặt khi Admin test thử nghiệm để số liệu học sinh sạch hơn.']
          : ['Bấm vào tab Người dùng để kiểm tra chi tiết các bảng người dùng này truy cập nhiều nhất.'],
      targetTab: 'users',
    });
  }

  // 12. Headroom & Feature Expansion Opportunity (when today is comfortably healthy!)
  const activeIssuesCount = insights.filter(
    (i) => i.category === 'active' && (i.level === 'error' || i.level === 'warning')
  ).length;
  if (todayQuota.readsPct < 25 && todayQuota.writesPct < 25 && totalBilledOps > 0) {
    insights.push({
      id: 'headroom-opportunity',
      level: 'success',
      category: 'healthy',
      statusTag: 'Dư địa mở rộng',
      title: `Dư địa an toàn còn ~${formatCompactNumber(eodProjection.dailyHeadroomReads)} reads/ngày`,
      summary: `Hôm nay mới dùng ${todayQuota.readsPct}% hạn mức Read và ${todayQuota.writesPct}% hạn mức Write — hệ thống rất thoáng để bổ sung đồng bộ cloud thông minh (1-doc/user) giúp học sinh dùng xuyên suốt đa thiết bị mà không lo vượt hạn mức.`,
      evidence: [
        { label: 'Hôm nay', value: `${todayQuota.readsPct}% R · ${todayQuota.writesPct}% W` },
        { label: 'Dư địa Read', value: `~${formatCompactNumber(eodProjection.dailyHeadroomReads)} / 50k` },
        { label: 'Vấn đề đang mở', value: `${activeIssuesCount} cảnh báo` },
      ],
      causes: [],
      actions: [
        'Có thể gom các dữ liệu trải nghiệm học sinh (Chuỗi ngày học, Ngân hàng câu sai, SRS, Tiến độ bài học) vào 1 document duy nhất user_learning_state/{uid}: chỉ 1 read khi mở app và 1 write gom nhóm khi nộp bài.',
      ],
    });
  }

  if (insights.length === 0 && totalBilledOps > 0) {
    insights.push({
      id: 'system-stable',
      level: 'success',
      category: 'healthy',
      statusTag: 'Vận hành tốt',
      title: 'Hệ thống đang vận hành ổn định & tiết kiệm',
      summary: `Tổng ${formatFullNumber(totalBilledOps)} thao tác trong ${daysCount} ngày, nằm hoàn toàn trong vùng an toàn của hạn mức miễn phí Firebase.`,
      evidence: [],
      causes: [],
      actions: [],
    });
  }

  // Sort insights by urgency: active errors -> active warnings -> architecture -> historical -> healthy
  const priorityScore = (ins) => {
    if (ins.category === 'active' && ins.level === 'error') return 0;
    if (ins.category === 'active' && ins.level === 'warning') return 1;
    if (ins.category === 'active') return 2;
    if (ins.category === 'architecture' && ins.level === 'warning') return 3;
    if (ins.category === 'historical') return 4;
    if (ins.category === 'architecture') return 5;
    return 6;
  };
  insights.sort((a, b) => priorityScore(a) - priorityScore(b));

  // Compute System Health Score (0 - 100)
  let healthScore = 100;
  // Quota penalty (today)
  if (todayQuota.readsPct >= 95) healthScore -= 35;
  else if (todayQuota.readsPct >= 70) healthScore -= 20;
  else if (todayQuota.readsPct >= 40) healthScore -= 8;

  if (todayQuota.writesPct >= 95) healthScore -= 25;
  else if (todayQuota.writesPct >= 70) healthScore -= 12;

  // Active full-scan penalty (today only — don't unfairly punish already-fixed historical scans!)
  const activeHeavyCount = heavyScanCols.filter((c) => c.scanStatus === 'active').length;
  const historicalHeavyCount = heavyScanCols.filter((c) => c.scanStatus === 'historical').length;
  healthScore -= Math.min(28, activeHeavyCount * 12);
  healthScore -= Math.min(8, historicalHeavyCount * 3);

  // Cache efficiency penalty
  if (totalReadDemand >= 200) {
    if (cacheHitRate < 25) healthScore -= 18;
    else if (cacheHitRate < 45) healthScore -= 10;
    else if (cacheHitRate < 60) healthScore -= 4;
  }

  // High read-per-student today penalty
  if (todayActiveStudents >= 1 && todayReadsPerStudent >= 120) {
    healthScore -= 10;
  }

  healthScore = Math.max(10, Math.min(100, Math.round(healthScore)));
  const healthStatus =
    healthScore >= 80
      ? { label: 'Khỏe mạnh', color: '#059669', bg: '#ecfdf5', border: '#a7f3d0' }
      : healthScore >= 60
        ? { label: 'Cần tối ưu', color: '#d97706', bg: '#fffbeb', border: '#fde68a' }
        : { label: 'Cần xử lý gấp', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' };

  return {
    daysCount,
    totals,
    totalSavedReads,
    totalReadDemand,
    cacheHitRate,
    totalBilledOps,
    dailySeries,
    hourlyBuckets,
    collections,
    routes,
    roles,
    users,
    hotDocs,
    todayStats,
    todayQuota,
    eodProjection,
    trafficAttribution,
    efficiency: {
      activeStudentsCount,
      readsPerStudent,
      readsPerStudentPerDay,
      todayActiveStudents,
      todayReadsPerStudent,
    },
    dailySpike,
    health: {
      score: healthScore,
      ...healthStatus,
      activeHeavyCount,
      historicalHeavyCount,
    },
    estimatedCost,
    insights,
  };
};
