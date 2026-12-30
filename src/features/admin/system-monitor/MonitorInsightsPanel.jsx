import React, { useMemo, useState } from 'react';
import { Button, Card, Tag, Typography } from 'antd';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gauge,
  History,
  Info,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { formatCompactNumber, formatFullNumber } from './monitorUtils';

const { Text } = Typography;

const INSIGHT_STYLE = {
  error: {
    color: '#cf1322',
    badgeColor: 'error',
    iconBg: '#fff1f0',
    icon: ShieldAlert,
  },
  warning: {
    color: '#d48806',
    badgeColor: 'warning',
    iconBg: '#fffbe6',
    icon: AlertTriangle,
  },
  success: {
    color: '#059669',
    badgeColor: 'success',
    iconBg: '#ecfdf5',
    icon: CheckCircle2,
  },
  info: {
    color: '#0958d9',
    badgeColor: 'processing',
    iconBg: '#e6f4ff',
    icon: Info,
  },
};

const TAB_ACTION_LABELS = {
  collections: 'Xem tab Loại dữ liệu',
  users: 'Xem tab Người dùng',
  live: 'Mở Live Inspector',
};

const FILTER_DEFS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'active', label: 'Đang diễn ra' },
  { key: 'historical', label: 'Tồn đọng cũ' },
  { key: 'architecture', label: 'Kiến trúc' },
  { key: 'healthy', label: 'Tốt & Cơ hội' },
];

const MonitorInsightsPanel = ({ stats, onNavigateTab }) => {
  const [filter, setFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState({});
  const [showAll, setShowAll] = useState(false);

  const insights = stats?.insights || [];

  const counts = useMemo(() => {
    const map = { all: insights.length, active: 0, historical: 0, architecture: 0, healthy: 0 };
    insights.forEach((ins) => {
      if (map[ins.category] !== undefined) map[ins.category] += 1;
    });
    return map;
  }, [insights]);

  const filteredInsights = useMemo(() => {
    if (filter === 'all') return insights;
    return insights.filter((ins) => ins.category === filter);
  }, [insights, filter]);

  const visibleInsights = showAll ? filteredInsights : filteredInsights.slice(0, 5);
  const hasMore = filteredInsights.length > 5;

  const toggleExpand = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const health = stats?.health || {
    score: 100,
    label: 'Khỏe mạnh',
    color: '#059669',
    bg: '#ecfdf5',
    border: '#a7f3d0',
  };
  const eff = stats?.efficiency || {};
  const attr = stats?.trafficAttribution || {};
  const proj = stats?.eodProjection || {};

  if (insights.length === 0 && stats?.totalBilledOps === 0) {
    return null;
  }

  return (
    <Card
      size="small"
      style={{ borderRadius: 12 }}
      styles={{ body: { padding: '14px' } }}
    >
      {/* Header + Compact Health Score Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Sparkles size={16} color="#4f46e5" />
          <Text strong style={{ fontSize: 15 }}>
            Chẩn đoán & Gợi ý tối ưu
          </Text>
        </div>
        <span
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold"
          style={{
            backgroundColor: health.bg,
            color: health.color,
            border: `1px solid ${health.border}`,
          }}
        >
          <Gauge size={13} />
          <span>
            {health.score}/100 · {health.label}
          </span>
        </span>
      </div>

      {/* Compact Diagnostic Summary Strip (Mobile-first 3-col grid, no nested cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pb-3 mb-2.5 border-b border-slate-100 text-xs">
        <div className="flex items-center justify-between sm:flex-col sm:items-start gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50">
          <span className="text-slate-500">Dự báo cuối ngày (24h)</span>
          <span className="font-bold text-slate-800">
            ~{formatCompactNumber(proj.projectedReads || 0)} R{' '}
            <span className="font-normal text-slate-500">({proj.projectedReadsPct || 0}% free)</span>
          </span>
        </div>

        <div className="flex items-center justify-between sm:flex-col sm:items-start gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50">
          <span className="text-slate-500">Hiệu suất Học sinh</span>
          <span className="font-bold text-slate-800">
            {eff.activeStudentsCount > 0
              ? `${formatFullNumber(eff.readsPerStudentPerDay || 0)} R/HS/ngày`
              : 'Chưa có HS'}
            {eff.activeStudentsCount > 0 && (
              <span className="font-normal text-slate-500"> ({eff.activeStudentsCount} HS)</span>
            )}
          </span>
        </div>

        <div className="flex items-center justify-between sm:flex-col sm:items-start gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50">
          <span className="text-slate-500">Nguồn lượt đọc</span>
          <span className="font-semibold text-slate-800">
            <span className="text-blue-600">HS {attr.studentPct || 0}%</span>
            {' · '}
            <span className="text-rose-600">Admin {attr.adminPct || 0}%</span>
            {' · '}
            <span className="text-purple-600">API {attr.serverPct || 0}%</span>
          </span>
        </div>
      </div>

      {/* Horizontal Scrollable Category Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-1 no-scrollbar">
        {FILTER_DEFS.filter((f) => f.key === 'all' || counts[f.key] > 0).map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setFilter(f.key);
                setShowAll(false);
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer border ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {f.label} ({counts[f.key]})
            </button>
          );
        })}
      </div>

      {/* Flat Hairline-Divided Diagnostic List (Full-row tap to expand details) */}
      <div className="divide-y divide-slate-100">
        {visibleInsights.map((ins, idx) => {
          const st = INSIGHT_STYLE[ins.level] || INSIGHT_STYLE.info;
          const IconComp = ins.category === 'historical' ? History : st.icon;
          const hasDetails =
            (ins.evidence && ins.evidence.length > 0) ||
            (ins.causes && ins.causes.length > 0) ||
            (ins.actions && ins.actions.length > 0);
          // Auto-open the top urgent insight if user hasn't explicitly toggled it
          const isExpanded =
            expandedIds[ins.id] !== undefined
              ? expandedIds[ins.id]
              : idx === 0 && ins.category === 'active' && hasDetails;

          return (
            <div key={ins.id || idx} className="py-2.5">
              <button
                type="button"
                onClick={() => hasDetails && toggleExpand(ins.id)}
                className={`w-full text-left flex items-start gap-2.5 bg-transparent border-0 p-0 ${
                  hasDetails ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: st.iconBg }}
                >
                  <IconComp size={15} color={st.color} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                    {ins.statusTag && (
                      <Tag
                        color={
                          ins.category === 'historical'
                            ? 'default'
                            : ins.category === 'architecture'
                              ? 'purple'
                              : st.badgeColor
                        }
                        style={{
                          margin: 0,
                          fontSize: 10,
                          lineHeight: '16px',
                          padding: '0 6px',
                          fontWeight: 600,
                        }}
                      >
                        {ins.statusTag}
                      </Tag>
                    )}
                    {ins.estimatedSavings && (
                      <Tag
                        color="green"
                        style={{
                          margin: 0,
                          fontSize: 10,
                          lineHeight: '16px',
                          padding: '0 6px',
                        }}
                      >
                        {ins.estimatedSavings}
                      </Tag>
                    )}
                  </div>

                  <div className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                    {ins.title}
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    {ins.summary || ins.detail}
                  </div>
                </div>

                {hasDetails && (
                  <span className="text-slate-400 shrink-0 mt-1">
                    {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </span>
                )}
              </button>

              {hasDetails && isExpanded && (
                <div className="mt-2.5 ml-9 pl-3 border-l-2 border-slate-200 flex flex-col gap-2 text-xs">
                  {ins.evidence?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ins.evidence.map((ev, eIdx) => (
                        <span
                          key={eIdx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px]"
                        >
                          <span className="text-slate-500">{ev.label}:</span>
                          <strong>{ev.value}</strong>
                        </span>
                      ))}
                    </div>
                  )}

                  {ins.causes?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1 font-semibold text-slate-700 mb-1">
                        <Wrench size={12} className="text-amber-600" />
                        <span>Nguyên nhân nghi vấn trong hệ thống</span>
                      </div>
                      <ul className="list-disc pl-4 m-0 space-y-1 text-slate-600">
                        {ins.causes.map((c, cIdx) => (
                          <li key={cIdx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {ins.actions?.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1 font-semibold text-emerald-700 mb-1">
                        <Lightbulb size={12} className="text-emerald-600" />
                        <span>Đề xuất tối ưu (giữ nguyên tính năng & trải nghiệm)</span>
                      </div>
                      <ul className="list-disc pl-4 m-0 space-y-1 text-slate-700">
                        {ins.actions.map((a, aIdx) => (
                          <li key={aIdx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {ins.targetTab && typeof onNavigateTab === 'function' && (
                    <div className="pt-0.5">
                      <Button
                        size="small"
                        type="link"
                        style={{ padding: 0, height: 'auto', fontSize: 12, fontWeight: 600 }}
                        onClick={() => onNavigateTab(ins.targetTab)}
                      >
                        <span className="inline-flex items-center gap-1">
                          {TAB_ACTION_LABELS[ins.targetTab] || 'Xem chi tiết'}
                          <ArrowRight size={12} />
                        </span>
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="pt-2 border-t border-slate-100 text-center">
          <Button
            size="small"
            type="text"
            onClick={() => setShowAll((v) => !v)}
            style={{ fontSize: 12, color: '#2563eb', fontWeight: 600 }}
          >
            {showAll
              ? 'Thu gọn danh sách gợi ý'
              : `Xem thêm ${filteredInsights.length - 5} gợi ý phân tích`}
          </Button>
        </div>
      )}
    </Card>
  );
};

export default MonitorInsightsPanel;
