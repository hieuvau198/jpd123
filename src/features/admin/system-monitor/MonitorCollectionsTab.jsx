import React, { useMemo, useState } from 'react';
import { Card, Empty, Segmented, Tag, Tooltip, Typography } from 'antd';
import { AlertTriangle, Database, Flame, Globe } from 'lucide-react';
import { COLLECTION_CATEGORIES } from '@/shared/services/telemetryCatalog';
import { formatCompactNumber, formatFullNumber } from './monitorUtils';

const { Text } = Typography;

const CATEGORY_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'content', label: 'Nội dung' },
  { key: 'activity', label: 'Hoạt động HS' },
  { key: 'operations', label: 'Vận hành' },
];

const MonitorCollectionsTab = ({ stats }) => {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('totalOps'); // 'totalOps' | 'reads' | 'writes' | 'calls'

  const filteredCols = useMemo(() => {
    let list = stats.collections || [];
    if (categoryFilter !== 'all') {
      list = list.filter((c) => c.category === categoryFilter);
    }
    return [...list].sort((a, b) => (b[sortBy] || 0) - (a[sortBy] || 0));
  }, [stats.collections, categoryFilter, sortBy]);

  const maxColMetric = useMemo(() => {
    const m = Math.max(...filteredCols.map((c) => c[sortBy] || 0), 0);
    return m > 0 ? m : 1;
  }, [filteredCols, sortBy]);

  const topRoutes = useMemo(() => (stats.routes || []).slice(0, 15), [stats.routes]);
  const maxRouteOps = useMemo(
    () => Math.max(...topRoutes.map((r) => r.totalOps), 1),
    [topRoutes]
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Collections Usage Breakdown */}
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        styles={{ body: { padding: '14px' } }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Database size={16} color="#1677ff" />
            <Text strong style={{ fontSize: 15 }}>
              Lưu lượng theo loại dữ liệu
            </Text>
          </div>
          <Segmented
            size="small"
            value={sortBy}
            onChange={setSortBy}
            options={[
              { label: 'Tổng', value: 'totalOps' },
              { label: 'Read', value: 'reads' },
              { label: 'Write', value: 'writes' },
              { label: 'Lần gọi', value: 'calls' },
            ]}
          />
        </div>

        {/* Horizontal scrollable category chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 no-scrollbar">
          {CATEGORY_FILTERS.map((cat) => {
            const active = categoryFilter === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setCategoryFilter(cat.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer border ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {filteredCols.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có dữ liệu cho nhóm này"
            style={{ margin: '18px 0' }}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredCols.map((col) => {
              const barPct = Math.max(2, Math.round(((col[sortBy] || 0) / maxColMetric) * 100));
              const isHeavyActive = col.scanStatus === 'active';
              const isHeavyHistorical = col.scanStatus === 'historical';
              const catMeta = COLLECTION_CATEGORIES[col.category] || COLLECTION_CATEGORIES.other;

              return (
                <div key={col.id} className="py-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: col.color }}
                      />
                      <span className="font-semibold text-sm text-slate-800 truncate">
                        {col.label}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                        {col.id}
                      </span>
                      {isHeavyActive && (
                        <Tooltip
                          title={`Đang quét nặng hôm nay (${col.todayReads} R / ${col.todayCalls} lần = ${col.todayAvgDocsPerCall}/lần; cả kỳ ${col.avgDocsPerCall}/lần)`}
                        >
                          <Tag
                            color="error"
                            style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 5px' }}
                          >
                            <span className="inline-flex items-center gap-0.5">
                              <AlertTriangle size={10} />
                              Hôm nay {col.todayAvgDocsPerCall || col.avgDocsPerCall}/lần
                            </span>
                          </Tag>
                        </Tooltip>
                      )}
                      {isHeavyHistorical && (
                        <Tooltip
                          title={`Tồn đọng từ ngày cũ (${col.avgDocsPerCall}/lần cả kỳ), hôm nay chỉ ${col.todayReads} R (${col.todayAvgDocsPerCall}/lần)`}
                        >
                          <Tag
                            color="gold"
                            style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 5px' }}
                          >
                            Ngày cũ {col.avgDocsPerCall}/lần · Hôm nay ổn
                          </Tag>
                        </Tooltip>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 text-xs">
                      <span className="font-bold text-slate-800">
                        {formatFullNumber(col[sortBy] || 0)}
                      </span>
                      <span className="text-slate-400">({col.sharePct}%)</span>
                    </div>
                  </div>

                  {/* Proportional visual bar */}
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden flex">
                    {col.totalOps > 0 ? (
                      <>
                        <div
                          style={{
                            width: `${(col.reads / col.totalOps) * barPct}%`,
                            backgroundColor: '#3b82f6',
                          }}
                        />
                        <div
                          style={{
                            width: `${(col.writes / col.totalOps) * barPct}%`,
                            backgroundColor: '#f59e0b',
                          }}
                        />
                        <div
                          style={{
                            width: `${(col.deletes / col.totalOps) * barPct}%`,
                            backgroundColor: '#f43f5e',
                          }}
                        />
                      </>
                    ) : (
                      <div
                        style={{
                          width: `${barPct}%`,
                          backgroundColor: catMeta.color,
                        }}
                      />
                    )}
                  </div>

                  {/* Compact metric strip */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                    <span>
                      Read: <strong className="text-blue-600">{formatCompactNumber(col.reads)}</strong>
                      {stats.daysCount > 1 && (
                        <span className="text-slate-400"> (hôm nay {formatCompactNumber(col.todayReads)})</span>
                      )}
                    </span>
                    <span>
                      Write: <strong className="text-amber-600">{formatCompactNumber(col.writes)}</strong>
                    </span>
                    {col.deletes > 0 && (
                      <span>
                        Del: <strong className="text-rose-600">{formatCompactNumber(col.deletes)}</strong>
                      </span>
                    )}
                    <span>
                      Gọi: <strong className="text-slate-700">{formatCompactNumber(col.calls)}</strong>
                    </span>
                    {col.inventoryCount !== null && col.inventoryCount > 0 && (
                      <span>
                        Kho: <strong className="text-slate-600">{formatCompactNumber(col.inventoryCount)} docs</strong>
                      </span>
                    )}
                    {col.cache > 0 && (
                      <span>
                        Cache cứu:{' '}
                        <strong className="text-emerald-600">
                          {formatCompactNumber(col.cache)} ({col.cacheRate}%)
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Bottom 2-column grid: Routes & Hot Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Top Routes / Screens */}
        <Card
          size="small"
          style={{ borderRadius: 12 }}
          styles={{ body: { padding: '14px' } }}
        >
          <div className="flex items-center gap-2 mb-2.5">
            <Globe size={16} color="#722ed1" />
            <Text strong style={{ fontSize: 14 }}>
              Trang & Chức năng gọi dữ liệu nhiều nhất
            </Text>
          </div>
          {topRoutes.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa có dữ liệu trang"
              style={{ margin: '14px 0' }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {topRoutes.map((r) => {
                const pct = Math.max(3, Math.round((r.totalOps / maxRouteOps) * 100));
                return (
                  <div key={r.route} className="py-2 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-800 truncate">{r.label}</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate">
                          {r.route}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-bold text-slate-800">
                          {formatCompactNumber(r.totalOps)} ops
                        </div>
                        <div className="text-[11px] text-slate-500">
                          <span className="text-blue-600">R {formatCompactNumber(r.reads)}</span>
                          {' · '}
                          <span className="text-amber-600">W {formatCompactNumber(r.writes)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Hot Documents */}
        <Card
          size="small"
          style={{ borderRadius: 12 }}
          styles={{ body: { padding: '14px' } }}
        >
          <div className="flex items-center gap-2 mb-2.5">
            <Flame size={16} color="#f97316" />
            <Text strong style={{ fontSize: 14 }}>
              Tài liệu được truy cập / sửa nhiều nhất
            </Text>
          </div>
          {!stats.hotDocs || stats.hotDocs.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa có dữ liệu tài liệu nóng"
              style={{ margin: '14px 0' }}
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {stats.hotDocs.map((docItem) => (
                <div
                  key={docItem.path}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 truncate font-mono">
                      {docItem.docId}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {docItem.collectionLabel} ({docItem.collection})
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {docItem.reads > 0 && (
                      <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
                        R {formatCompactNumber(docItem.reads)}
                      </Tag>
                    )}
                    {docItem.writes > 0 && (
                      <Tag color="gold" style={{ margin: 0, fontSize: 11 }}>
                        W {formatCompactNumber(docItem.writes)}
                      </Tag>
                    )}
                    {docItem.deletes > 0 && (
                      <Tag color="red" style={{ margin: 0, fontSize: 11 }}>
                        D {formatCompactNumber(docItem.deletes)}
                      </Tag>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default MonitorCollectionsTab;
