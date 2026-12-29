import React, { useMemo, useState } from 'react';
import { Card, Empty, Progress, Segmented, Tag, Typography } from 'antd';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { FIREBASE_QUOTAS } from '@/shared/services/telemetryCatalog';
import { formatCompactNumber, formatFullNumber } from './monitorUtils';

const { Text } = Typography;

const INSIGHT_STYLE = {
  error: {
    bg: '#fff1f0',
    border: '#ffa39e',
    color: '#cf1322',
    icon: ShieldAlert,
  },
  warning: {
    bg: '#fffbe6',
    border: '#ffe58f',
    color: '#d48806',
    icon: AlertTriangle,
  },
  success: {
    bg: '#f6ffed',
    border: '#b7eb8f',
    color: '#389e0d',
    icon: CheckCircle2,
  },
  info: {
    bg: '#e6f4ff',
    border: '#91caff',
    color: '#0958d9',
    icon: Info,
  },
};

const MonitorOverviewTab = ({ stats }) => {
  const [chartMode, setChartMode] = useState('daily'); // 'daily' | 'hourly'
  const [selectedIdx, setSelectedIdx] = useState(null);

  const series = useMemo(() => {
    if (chartMode === 'hourly') {
      return stats.hourlyBuckets.map((b) => ({
        key: b.hour,
        label: b.label,
        fullLabel: `Khung ${b.hour}:00 - ${b.hour}:59 (GMT+7)`,
        reads: b.reads,
        writes: b.writes,
        deletes: b.deletes,
        cache: b.cache,
        total: b.reads + b.writes + b.deletes,
      }));
    }
    return stats.dailySeries.map((d) => ({
      key: d.date,
      label: d.shortLabel,
      fullLabel: `Ngày ${d.label}`,
      reads: d.reads,
      writes: d.writes,
      deletes: d.deletes,
      cache: d.cache,
      total: d.reads + d.writes + d.deletes,
    }));
  }, [chartMode, stats.dailySeries, stats.hourlyBuckets]);

  const maxVal = useMemo(() => {
    const m = Math.max(...series.map((s) => s.total), 0);
    return m > 0 ? m : 10;
  }, [series]);

  const activePoint =
    selectedIdx !== null && series[selectedIdx] ? series[selectedIdx] : null;

  // SVG Bar Chart layout
  const svgWidth = 820;
  const svgHeight = 230;
  const padLeft = 46;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;
  const step = series.length > 0 ? plotW / series.length : plotW;
  const barW = Math.max(8, Math.min(34, step * 0.62));

  // Role Donut Chart
  const donutSize = 144;
  const donutRadius = 52;
  const donutCirc = 2 * Math.PI * donutRadius;
  const totalRoleOps = stats.roles.reduce((sum, r) => sum + r.totalOps, 0);

  let cumulative = 0;
  const donutSegments = stats.roles
    .filter((r) => r.totalOps > 0)
    .map((r) => {
      const frac = totalRoleOps > 0 ? r.totalOps / totalRoleOps : 0;
      const dashLen = frac * donutCirc;
      const offset = -cumulative * donutCirc;
      cumulative += frac;
      return {
        ...r,
        dashArray: `${dashLen} ${Math.max(0, donutCirc - dashLen)}`,
        dashOffset: offset,
      };
    });

  // Peak hour summary
  const peakHour = useMemo(() => {
    const sorted = [...stats.hourlyBuckets].sort(
      (a, b) => b.reads + b.writes + b.deletes - (a.reads + a.writes + a.deletes)
    );
    return sorted[0] && sorted[0].reads + sorted[0].writes + sorted[0].deletes > 0
      ? sorted[0]
      : null;
  }, [stats.hourlyBuckets]);

  return (
    <div className="flex flex-col gap-3.5">
      {/* Main Read/Write/Delete Trend Chart */}
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        styles={{ body: { padding: '14px 14px 12px' } }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={17} color="#1677ff" />
            <Text strong style={{ fontSize: 15 }}>
              Lưu lượng Firestore
            </Text>
          </div>
          <Segmented
            size="small"
            value={chartMode}
            onChange={(v) => {
              setChartMode(v);
              setSelectedIdx(null);
            }}
            options={[
              { label: 'Theo ngày', value: 'daily' },
              { label: 'Theo giờ', value: 'hourly' },
            ]}
          />
        </div>

        {/* Legend + Active Hover/Tap Readout */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />
              Read
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
              Write
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" />
              Delete
            </span>
          </div>
          {activePoint ? (
            <div className="flex flex-wrap items-center gap-2 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
              <Text strong style={{ fontSize: 12 }}>
                {activePoint.fullLabel}:
              </Text>
              <span className="text-blue-600 font-medium">
                R {formatFullNumber(activePoint.reads)}
              </span>
              <span className="text-amber-600 font-medium">
                W {formatFullNumber(activePoint.writes)}
              </span>
              <span className="text-rose-600 font-medium">
                D {formatFullNumber(activePoint.deletes)}
              </span>
              <span className="text-emerald-600 font-medium">
                Cache {formatFullNumber(activePoint.cache)}
              </span>
            </div>
          ) : (
            peakHour && (
              <span className="text-slate-500 inline-flex items-center gap-1">
                <Clock size={12} />
                Cao điểm: <strong>{peakHour.hour}:00</strong> (
                {formatCompactNumber(peakHour.reads + peakHour.writes + peakHour.deletes)} ops)
              </span>
            )
          )}
        </div>

        {/* Interactive Stacked SVG Bar Chart */}
        {stats.totalBilledOps === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Chưa có dữ liệu lưu lượng trong khoảng thời gian này"
            style={{ margin: '20px 0' }}
          />
        ) : (
          <div className="w-full overflow-x-auto -mx-1 px-1">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              className="w-full min-w-[480px] h-auto block select-none"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + plotH * (1 - ratio);
                const val = Math.round(maxVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgWidth - padRight}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={ratio === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {formatCompactNumber(val)}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {series.map((item, idx) => {
                const cx = padLeft + step * idx + step / 2;
                const x = cx - barW / 2;
                const isSelected = selectedIdx === idx;

                const rH = (item.reads / maxVal) * plotH;
                const wH = (item.writes / maxVal) * plotH;
                const dH = (item.deletes / maxVal) * plotH;

                const rY = padTop + plotH - rH;
                const wY = rY - wH;
                const dY = wY - dH;

                const showLabel =
                  series.length <= 14 ||
                  idx % (series.length > 24 ? 3 : 2) === 0 ||
                  idx === series.length - 1;

                return (
                  <g
                    key={item.key}
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => setSelectedIdx(idx === selectedIdx ? null : idx)}
                  >
                    {/* Invisible wider hit target */}
                    <rect
                      x={cx - step / 2}
                      y={padTop}
                      width={step}
                      height={plotH}
                      fill={isSelected ? 'rgba(59,130,246,0.08)' : 'transparent'}
                      rx={4}
                    />
                    {rH > 0 && (
                      <rect
                        x={x}
                        y={rY}
                        width={barW}
                        height={Math.max(1.5, rH)}
                        fill="#3b82f6"
                        rx={wH === 0 && dH === 0 ? 3 : 0}
                      />
                    )}
                    {wH > 0 && (
                      <rect
                        x={x}
                        y={wY}
                        width={barW}
                        height={Math.max(1.5, wH)}
                        fill="#f59e0b"
                        rx={dH === 0 ? 3 : 0}
                      />
                    )}
                    {dH > 0 && (
                      <rect
                        x={x}
                        y={dY}
                        width={barW}
                        height={Math.max(1.5, dH)}
                        fill="#f43f5e"
                        rx={3}
                      />
                    )}
                    {showLabel && (
                      <text
                        x={cx}
                        y={svgHeight - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isSelected ? '#1d4ed8' : '#64748b'}
                        fontWeight={isSelected ? '700' : '400'}
                      >
                        {item.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </Card>

      {/* Quota + Role Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Firebase Spark Free Tier Quota & Cost Estimate */}
        <Card
          size="small"
          style={{ borderRadius: 12 }}
          styles={{ body: { padding: '14px' } }}
        >
          <div className="flex items-center justify-between mb-3">
            <Text strong style={{ fontSize: 14 }}>
              Hạn mức miễn phí hôm nay (Spark)
            </Text>
            <Tag
              color={
                stats.estimatedCost.totalUsd > 0 ? 'orange' : 'success'
              }
              style={{ margin: 0 }}
            >
              {stats.estimatedCost.totalUsd > 0
                ? `Ước tính Blaze: ~${formatFullNumber(stats.estimatedCost.totalVnd)}đ`
                : 'Trong hạn mức miễn phí'}
            </Tag>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Reads (Đọc)</span>
                <span className="text-slate-500">
                  <strong className="text-slate-800">
                    {formatFullNumber(stats.todayStats.reads)}
                  </strong>{' '}
                  / {formatFullNumber(FIREBASE_QUOTAS.dailyReadsFree)} ({stats.todayQuota.readsPct}%)
                </span>
              </div>
              <Progress
                percent={Math.min(100, stats.todayQuota.readsPct)}
                showInfo={false}
                strokeColor={
                  stats.todayQuota.readsPct >= 85
                    ? '#ef4444'
                    : stats.todayQuota.readsPct >= 60
                    ? '#f59e0b'
                    : '#3b82f6'
                }
                size="small"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Writes (Ghi)</span>
                <span className="text-slate-500">
                  <strong className="text-slate-800">
                    {formatFullNumber(stats.todayStats.writes)}
                  </strong>{' '}
                  / {formatFullNumber(FIREBASE_QUOTAS.dailyWritesFree)} ({stats.todayQuota.writesPct}%)
                </span>
              </div>
              <Progress
                percent={Math.min(100, stats.todayQuota.writesPct)}
                showInfo={false}
                strokeColor={
                  stats.todayQuota.writesPct >= 85
                    ? '#ef4444'
                    : stats.todayQuota.writesPct >= 60
                    ? '#f59e0b'
                    : '#f59e0b'
                }
                size="small"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-slate-700">Deletes (Xóa)</span>
                <span className="text-slate-500">
                  <strong className="text-slate-800">
                    {formatFullNumber(stats.todayStats.deletes)}
                  </strong>{' '}
                  / {formatFullNumber(FIREBASE_QUOTAS.dailyDeletesFree)} ({stats.todayQuota.deletesPct}%)
                </span>
              </div>
              <Progress
                percent={Math.min(100, stats.todayQuota.deletesPct)}
                showInfo={false}
                strokeColor="#f43f5e"
                size="small"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
              <span>
                Server API (CDN Miss):{' '}
                <strong className="text-slate-700">
                  {formatFullNumber(stats.totals.serverReads)} R /{' '}
                  {formatFullNumber(stats.totals.serverWrites)} W
                </strong>
              </span>
              <span>
                Gói telemetry nhận: <strong className="text-slate-700">{stats.totals.flushes}</strong>
              </span>
            </div>
          </div>
        </Card>

        {/* Source / Role Breakdown Donut */}
        <Card
          size="small"
          style={{ borderRadius: 12 }}
          styles={{ body: { padding: '14px' } }}
        >
          <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 10 }}>
            Phân bổ lưu lượng theo đối tượng
          </Text>

          {totalRoleOps === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa có dữ liệu phân bổ"
              style={{ margin: '12px 0' }}
            />
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="relative shrink-0" style={{ width: donutSize, height: donutSize }}>
                <svg width={donutSize} height={donutSize} viewBox={`0 0 ${donutSize} ${donutSize}`}>
                  <circle
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={donutRadius}
                    fill="none"
                    stroke="#f1f5f9"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.role}
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={donutRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      transform={`rotate(-90 ${donutSize / 2} ${donutSize / 2})`}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-base font-bold text-slate-800">
                    {formatCompactNumber(totalRoleOps)}
                  </span>
                  <span className="text-[11px] text-slate-400">tổng ops</span>
                </div>
              </div>

              <div className="flex-1 w-full divide-y divide-slate-100">
                {stats.roles.map((r) => (
                  <div
                    key={r.role}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="font-medium text-slate-700 truncate">{r.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-slate-500">
                        R {formatCompactNumber(r.reads)} · W {formatCompactNumber(r.writes)}
                      </span>
                      <span className="font-semibold text-slate-800 w-10 text-right">
                        {r.sharePct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Smart Health & Optimization Insights */}
      {stats.insights.length > 0 && (
        <Card
          size="small"
          style={{ borderRadius: 12 }}
          styles={{ body: { padding: '14px' } }}
        >
          <Text strong style={{ fontSize: 14, display: 'block', marginBottom: 10 }}>
            Cảnh báo & Gợi ý tối ưu tự động
          </Text>
          <div className="flex flex-col gap-2">
            {stats.insights.map((ins, i) => {
              const st = INSIGHT_STYLE[ins.level] || INSIGHT_STYLE.info;
              const IconComp = st.icon;
              return (
                <div
                  key={i}
                  className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl"
                  style={{
                    backgroundColor: st.bg,
                    border: `1px solid ${st.border}`,
                  }}
                >
                  <IconComp size={16} color={st.color} className="mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold" style={{ color: st.color }}>
                      {ins.title}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{ins.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};

export default MonitorOverviewTab;
