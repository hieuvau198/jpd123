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
 * Aggregates N daily rollup documents into chart-ready structures and smart insights.
 */
export const aggregateTelemetryPeriod = (dailyDocs = []) => {
  const safeDaily = Array.isArray(dailyDocs) ? dailyDocs : [];
  const daysCount = Math.max(1, safeDaily.length);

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

  safeDaily.forEach((day) => {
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

    // Collection merge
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
        };
      }
      colMap[colId].reads += Number(cv.r) || 0;
      colMap[colId].writes += Number(cv.w) || 0;
      colMap[colId].deletes += Number(cv.d) || 0;
      colMap[colId].calls += Number(cv.q) || 0;
      colMap[colId].cache += Number(cv.c) || 0;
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
        };
      }
      routeMap[route].reads += Number(rv.r) || 0;
      routeMap[route].writes += Number(rv.w) || 0;
      routeMap[route].deletes += Number(rv.d) || 0;
      routeMap[route].cache += Number(rv.c) || 0;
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
        };
      }
      roleMap[role].reads += Number(rv.r) || 0;
      roleMap[role].writes += Number(rv.w) || 0;
      roleMap[role].deletes += Number(rv.d) || 0;
      roleMap[role].cache += Number(rv.c) || 0;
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
          lastAt: uv.lastAt || null,
          cols: {},
        };
      }
      const target = userMap[uid];
      if (uv.n && uv.n !== uid) target.name = uv.n;
      if (uv.u && uv.u !== uid) target.username = uv.u;
      if (uv.role) target.role = uv.role;
      target.reads += Number(uv.r) || 0;
      target.writes += Number(uv.w) || 0;
      target.deletes += Number(uv.d) || 0;
      target.calls += Number(uv.q) || 0;
      target.cache += Number(uv.c) || 0;
      target.sessions += Number(uv.s) || 0;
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
        };
      }
      hotDocMap[decoded].reads += Number(dv.r) || 0;
      hotDocMap[decoded].writes += Number(dv.w) || 0;
      hotDocMap[decoded].deletes += Number(dv.d) || 0;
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
      const demand = item.reads + item.cache;
      const cacheRate = demand > 0 ? Math.round((item.cache / demand) * 100) : 0;
      return {
        ...item,
        totalOps,
        avgDocsPerCall,
        cacheRate,
        sharePct: totalBilledOps > 0 ? Number(((totalOps / totalBilledOps) * 100).toFixed(1)) : 0,
      };
    })
    .sort((a, b) => b.totalOps - a.totalOps);

  const routes = Object.values(routeMap)
    .map((item) => {
      const totalOps = item.reads + item.writes + item.deletes;
      return {
        ...item,
        totalOps,
        sharePct: totalBilledOps > 0 ? Number(((totalOps / totalBilledOps) * 100).toFixed(1)) : 0,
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
    reads: 0,
    writes: 0,
    deletes: 0,
    cache: 0,
    flushes: 0,
  };

  // Quota utilization (based on latest day vs Spark daily limits)
  const todayQuota = {
    readsPct: Math.min(999, Number(((todayStats.reads / FIREBASE_QUOTAS.dailyReadsFree) * 100).toFixed(1))),
    writesPct: Math.min(999, Number(((todayStats.writes / FIREBASE_QUOTAS.dailyWritesFree) * 100).toFixed(1))),
    deletesPct: Math.min(999, Number(((todayStats.deletes / FIREBASE_QUOTAS.dailyDeletesFree) * 100).toFixed(1))),
  };

  const estimatedCost = estimateBlazeCostUsd({
    reads: totals.reads,
    writes: totals.writes,
    deletes: totals.deletes,
    days: daysCount,
  });

  // Smart Health & Optimization Insights
  const insights = [];
  if (todayQuota.readsPct >= 70) {
    insights.push({
      level: todayQuota.readsPct >= 95 ? 'error' : 'warning',
      title: `Lượt Read hôm nay đạt ${todayQuota.readsPct}% hạn mức miễn phí`,
      detail: `${formatFullNumber(todayStats.reads)} / 50.000 reads. Kiểm tra các bảng có avg docs/call cao để tối ưu cache/catalog.`,
    });
  }
  if (todayQuota.writesPct >= 70) {
    insights.push({
      level: todayQuota.writesPct >= 95 ? 'error' : 'warning',
      title: `Lượt Write hôm nay đạt ${todayQuota.writesPct}% hạn mức miễn phí`,
      detail: `${formatFullNumber(todayStats.writes)} / 20.000 writes. Kiểm tra tần suất lưu tiến độ hoặc thao tác ghi hàng loạt.`,
    });
  }

  const heavyScanCols = collections.filter(
    (c) => c.reads >= 50 && c.avgDocsPerCall >= 25
  );
  if (heavyScanCols.length > 0) {
    const top = heavyScanCols[0];
    insights.push({
      level: 'warning',
      title: `Collection "${top.label}" trung bình đọc ${top.avgDocsPerCall} docs/lần gọi`,
      detail: `Dấu hiệu đang quét nhiều document mỗi lần truy vấn (${formatFullNumber(top.reads)} reads / ${top.calls} lần). Nên dùng catalog CDN, phân trang limit() hoặc tăng cache.`,
    });
  }

  if (totalReadDemand >= 100 && cacheHitRate >= 50) {
    insights.push({
      level: 'success',
      title: `Hệ thống Cache & CDN đang tiết kiệm ${cacheHitRate}% lượt đọc`,
      detail: `Đã chặn được ${formatFullNumber(totalSavedReads)} lượt đọc khỏi Firestore nhờ RAM, IndexedDB, SDK Cache và Vercel Edge CDN.`,
    });
  } else if (totalReadDemand >= 200 && cacheHitRate < 35) {
    insights.push({
      level: 'info',
      title: `Tỉ lệ Cache Hit hiện đạt ${cacheHitRate}%`,
      detail: `Phần lớn lượt đọc đang gọi trực tiếp Firestore. Kiểm tra xem người dùng có tải lại danh mục dữ liệu liên tục hay không.`,
    });
  }

  if (users.length >= 3 && users[0].sharePct >= 40 && users[0].totalOps >= 100) {
    insights.push({
      level: 'info',
      title: `${users[0].name} chiếm ${users[0].sharePct}% tổng lưu lượng kỳ này`,
      detail: `${formatFullNumber(users[0].reads)} reads, ${formatFullNumber(users[0].writes)} writes (${users[0].role}). Bấm vào tab Người dùng để xem chi tiết.`,
    });
  }

  if (insights.length === 0 && totalBilledOps > 0) {
    insights.push({
      level: 'success',
      title: 'Hệ thống đang vận hành ổn định & tiết kiệm',
      detail: `Tổng ${formatFullNumber(totalBilledOps)} thao tác trong ${daysCount} ngày, nằm hoàn toàn trong vùng an toàn của hạn mức miễn phí Firebase.`,
    });
  }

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
    estimatedCost,
    insights,
  };
};
