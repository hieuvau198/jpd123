// src/components/admin/Revenue/RevenueOverviewTab.jsx
import React, { useState, useMemo } from 'react';
import {
  Card,
  Segmented,
  DatePicker,
  Button,
  Typography,
  Table,
  Tag,
  Empty,
  Tooltip,
} from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  TrendingUp,
  CheckCircle2,
  Clock,
  Receipt,
} from 'lucide-react';
import dayjs from 'dayjs';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text, Title } = Typography;

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} đ`;

const formatShortCurrency = (val) => {
  const num = Number(val || 0);
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}tr`;
  }
  if (num >= 1_000) {
    return `${Math.round(num / 1_000)}k`;
  }
  return `${num}`;
};

const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day();
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const STATUS_META = {
  paid: { label: 'Đã đóng', color: '#52c41a', tagColor: 'success' },
  discounted: { label: 'Miễn giảm', color: '#1677ff', tagColor: 'processing' },
  unpaid: { label: 'Chưa đóng', color: '#faad14', tagColor: 'warning' },
  dropped: { label: 'Ngưng học', color: '#bfbfbf', tagColor: 'default' },
};

const RevenueOverviewTab = ({ tuitionEntries = [], courses = [], loading = false }) => {
  const [granularity, setGranularity] = useState('day'); // 'day' | 'week' | 'month'
  const [selectedDate, setSelectedDate] = useState(() => dayjs());
  const [hoveredBarIdx, setHoveredBarIdx] = useState(null);

  const paidEntries = useMemo(
    () =>
      tuitionEntries.filter(
        (e) => (e.status === 'paid' || e.status === 'discounted') && e.paidAmount > 0
      ),
    [tuitionEntries]
  );

  // Quick KPI metrics (Today, This Week, This Month, Total & Unpaid)
  const kpiStats = useMemo(() => {
    const now = dayjs();
    const weekStart = getMondayOfWeek(now);
    const weekEnd = weekStart.add(6, 'day').endOf('day');

    let todayRevenue = 0;
    let weekRevenue = 0;
    let monthRevenue = 0;
    let totalRevenue = 0;
    let totalUnpaid = 0;
    let unpaidCount = 0;
    let paidCount = 0;

    tuitionEntries.forEach((e) => {
      if (e.status === 'paid' || e.status === 'discounted') {
        const amt = Number(e.paidAmount) || 0;
        totalRevenue += amt;
        paidCount += 1;

        if (e.paymentDate && e.paymentDate.isValid()) {
          if (e.paymentDate.isSame(now, 'day')) {
            todayRevenue += amt;
          }
          if (
            !e.paymentDate.isBefore(weekStart, 'day') &&
            !e.paymentDate.isAfter(weekEnd, 'day')
          ) {
            weekRevenue += amt;
          }
          if (e.paymentDate.year() === now.year() && e.paymentDate.month() === now.month()) {
            monthRevenue += amt;
          }
        }
      } else if (e.status === 'unpaid') {
        totalUnpaid += Number(e.defaultTuition) || 0;
        unpaidCount += 1;
      }
    });

    const billableCount = paidCount + unpaidCount;
    const collectionRate = billableCount > 0 ? Math.round((paidCount / billableCount) * 100) : 0;

    return {
      todayRevenue,
      weekRevenue,
      monthRevenue,
      totalRevenue,
      totalUnpaid,
      paidCount,
      unpaidCount,
      collectionRate,
    };
  }, [tuitionEntries]);

  // Build chart series based on granularity ('day' | 'week' | 'month') & selectedDate
  const chartData = useMemo(() => {
    const target = selectedDate || dayjs();

    if (granularity === 'day') {
      const daysInMonth = target.daysInMonth();
      const buckets = Array.from({ length: daysInMonth }, (_, i) => {
        const d = target.date(i + 1);
        return {
          key: d.format('YYYY-MM-DD'),
          label: `${i + 1}`,
          fullLabel: d.format('DD/MM/YYYY'),
          amount: 0,
          count: 0,
        };
      });

      paidEntries.forEach((e) => {
        if (!e.paymentDate || !e.paymentDate.isValid()) return;
        if (e.paymentDate.year() === target.year() && e.paymentDate.month() === target.month()) {
          const idx = e.paymentDate.date() - 1;
          if (buckets[idx]) {
            buckets[idx].amount += e.paidAmount;
            buckets[idx].count += 1;
          }
        }
      });

      return buckets;
    }

    if (granularity === 'week') {
      const monthStart = target.startOf('month').startOf('day');
      const monthEnd = target.endOf('month').startOf('day');
      const weeks = [];
      let cursor = getMondayOfWeek(monthStart);
      let weekIdx = 1;

      while (!cursor.isAfter(monthEnd, 'day')) {
        const wStart = cursor.isBefore(monthStart, 'day') ? monthStart : cursor;
        const rawEnd = cursor.add(6, 'day');
        const wEnd = rawEnd.isAfter(monthEnd, 'day') ? monthEnd : rawEnd;

        weeks.push({
          key: `W${weekIdx}`,
          label: `T${weekIdx}`,
          fullLabel: `Tuần ${weekIdx} (${wStart.format('DD/MM')} - ${wEnd.format('DD/MM')})`,
          start: wStart,
          end: wEnd,
          amount: 0,
          count: 0,
        });

        cursor = cursor.add(7, 'day');
        weekIdx += 1;
      }

      paidEntries.forEach((e) => {
        if (!e.paymentDate || !e.paymentDate.isValid()) return;
        const d = e.paymentDate.startOf('day');
        const bucket = weeks.find((w) => !d.isBefore(w.start, 'day') && !d.isAfter(w.end, 'day'));
        if (bucket) {
          bucket.amount += e.paidAmount;
          bucket.count += 1;
        }
      });

      return weeks;
    }

    // 'month' -> 12 months in selected year
    const months = Array.from({ length: 12 }, (_, mIdx) => ({
      key: `${target.year()}-${mIdx + 1}`,
      label: `T${mIdx + 1}`,
      fullLabel: `Tháng ${mIdx + 1}/${target.year()}`,
      amount: 0,
      count: 0,
    }));

    paidEntries.forEach((e) => {
      if (!e.paymentDate || !e.paymentDate.isValid()) return;
      if (e.paymentDate.year() === target.year()) {
        const mIdx = e.paymentDate.month();
        if (months[mIdx]) {
          months[mIdx].amount += e.paidAmount;
          months[mIdx].count += 1;
        }
      }
    });

    return months;
  }, [granularity, selectedDate, paidEntries]);

  const periodTotal = useMemo(
    () => chartData.reduce((sum, item) => sum + item.amount, 0),
    [chartData]
  );

  const periodCount = useMemo(
    () => chartData.reduce((sum, item) => sum + item.count, 0),
    [chartData]
  );

  const maxChartAmount = useMemo(() => {
    const maxVal = Math.max(...chartData.map((d) => d.amount), 0);
    return maxVal > 0 ? maxVal : 1_000_000;
  }, [chartData]);

  // Status distribution for Donut chart
  const statusDistribution = useMemo(() => {
    const counts = { paid: 0, discounted: 0, unpaid: 0, dropped: 0 };
    tuitionEntries.forEach((e) => {
      const st = counts[e.status] !== undefined ? e.status : 'unpaid';
      counts[st] += 1;
    });
    const total = tuitionEntries.length;
    return Object.entries(STATUS_META).map(([key, meta]) => ({
      key,
      ...meta,
      count: counts[key],
      percent: total > 0 ? Math.round((counts[key] / total) * 100) : 0,
    }));
  }, [tuitionEntries]);

  // Revenue by Course
  const courseBreakdown = useMemo(() => {
    const map = {};
    paidEntries.forEach((e) => {
      const key = e.courseId || '__none__';
      if (!map[key]) {
        map[key] = {
          key,
          name: e.courseName || 'Lớp lẻ (chưa gắn khóa)',
          amount: 0,
          count: 0,
        };
      }
      map[key].amount += e.paidAmount;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.amount - a.amount);
  }, [paidEntries]);

  // Revenue by Subject
  const subjectBreakdown = useMemo(() => {
    const map = {};
    paidEntries.forEach((e) => {
      const key = e.subjectId || '__none__';
      if (!map[key]) {
        map[key] = {
          key,
          name: e.subjectName || 'Chưa gắn môn',
          amount: 0,
          count: 0,
        };
      }
      map[key].amount += e.paidAmount;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.amount - a.amount);
  }, [paidEntries]);

  // Revenue by Teacher
  const teacherBreakdown = useMemo(() => {
    const map = {};
    paidEntries.forEach((e) => {
      const key = e.teacherId || '__none__';
      if (!map[key]) {
        map[key] = {
          key,
          name: e.teacherName || 'Chưa gắn giáo viên',
          amount: 0,
          count: 0,
        };
      }
      map[key].amount += e.paidAmount;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.amount - a.amount);
  }, [paidEntries]);

  // Revenue by Payment Method
  const paymentMethodBreakdown = useMemo(() => {
    const map = {};
    paidEntries.forEach((e) => {
      const key = e.paymentMethodId || e.paymentMethodName || '__none__';
      if (!map[key]) {
        map[key] = {
          key,
          name: e.paymentMethodName || 'Chưa chọn hình thức',
          amount: 0,
          count: 0,
        };
      }
      map[key].amount += e.paidAmount;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.amount - a.amount);
  }, [paidEntries]);

  // Revenue by Receiver
  const receiverBreakdown = useMemo(() => {
    const map = {};
    paidEntries.forEach((e) => {
      const key = e.receiverId || e.receiverName || '__none__';
      if (!map[key]) {
        map[key] = {
          key,
          name: e.receiverName || 'Chưa ghi người nhận',
          amount: 0,
          count: 0,
        };
      }
      map[key].amount += e.paidAmount;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.amount - a.amount);
  }, [paidEntries]);

  // Recent payments
  const recentPayments = useMemo(() => {
    return paidEntries
      .slice()
      .sort((a, b) => {
        const tA = a.paymentDate?.valueOf() || 0;
        const tB = b.paymentDate?.valueOf() || 0;
        return tB - tA;
      })
      .slice(0, 10);
  }, [paidEntries]);

  const handleStepDate = (dir) => {
    const unit = granularity === 'month' ? 'year' : 'month';
    setSelectedDate((prev) => (prev || dayjs()).add(dir, unit));
  };

  // SVG Bar Chart dimensions
  const svgWidth = 860;
  const svgHeight = 250;
  const padLeft = 58;
  const padRight = 18;
  const padTop = 22;
  const padBottom = 34;
  const plotWidth = svgWidth - padLeft - padRight;
  const plotHeight = svgHeight - padTop - padBottom;
  const barStep = chartData.length > 0 ? plotWidth / chartData.length : plotWidth;
  const barWidth = Math.max(8, Math.min(38, barStep * 0.62));

  // SVG Donut dimensions
  const donutSize = 156;
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const totalTuitionCount = tuitionEntries.length;

  let cumulativePercent = 0;
  const donutSegments = statusDistribution
    .filter((s) => s.count > 0)
    .map((s) => {
      const fraction = totalTuitionCount > 0 ? s.count / totalTuitionCount : 0;
      const dashLength = fraction * donutCircumference;
      const offset = -cumulativePercent * donutCircumference;
      cumulativePercent += fraction;
      return {
        ...s,
        dashArray: `${dashLength} ${donutCircumference - dashLength}`,
        dashOffset: offset,
      };
    });

  const recentColumns = [
    {
      title: 'Thời gian thanh toán',
      key: 'paidAt',
      width: 170,
      render: (_, r) =>
        r.paidAt ? (
          <Text>{dayjs(r.paidAt).format('DD/MM/YYYY HH:mm')}</Text>
        ) : (
          <Tooltip title="Bản ghi cũ trước khi bật lưu tự động ngày giờ">
            <Tag color="default">
              {r.paymentDate ? `${r.paymentDate.format('DD/MM/YYYY')} (cũ)` : 'Chưa rõ'}
            </Tag>
          </Tooltip>
        ),
    },
    {
      title: 'Học sinh',
      dataIndex: 'studentName',
      key: 'studentName',
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: 'Lớp học',
      dataIndex: 'className',
      key: 'className',
      render: (name) => <Tag color="blue">{name}</Tag>,
    },
    {
      title: 'Môn học',
      dataIndex: 'subjectName',
      key: 'subjectName',
      render: (name) => <Tag color="cyan">{name || 'Chưa rõ'}</Tag>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (st) => {
        const meta = STATUS_META[st] || STATUS_META.paid;
        return <Tag color={meta.tagColor}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Người nhận',
      dataIndex: 'receiverName',
      key: 'receiverName',
      render: (val) => (val ? <Tag color="geekblue">{val}</Tag> : <Text type="secondary">-</Text>),
    },
    {
      title: 'Hình thức',
      dataIndex: 'paymentMethodName',
      key: 'paymentMethodName',
      render: (val) => (val ? <Tag color="gold">{val}</Tag> : <Text type="secondary">-</Text>),
    },
    {
      title: 'Số tiền',
      dataIndex: 'paidAmount',
      key: 'paidAmount',
      align: 'right',
      render: (val) => (
        <Text strong style={{ color: '#389e0d' }}>
          {formatCurrency(val)}
        </Text>
      ),
    },
  ];

  const kpiCards = [
    {
      title: 'Hôm nay',
      value: formatCurrency(kpiStats.todayRevenue),
      sub: 'Thu trong ngày',
      icon: Clock,
      color: '#1677ff',
      bg: '#e6f4ff',
    },
    {
      title: 'Tuần này',
      value: formatCurrency(kpiStats.weekRevenue),
      sub: 'Từ thứ 2 đến nay',
      icon: TrendingUp,
      color: '#722ed1',
      bg: '#f9f0ff',
    },
    {
      title: 'Tháng này',
      value: formatCurrency(kpiStats.monthRevenue),
      sub: `Tháng ${dayjs().format('MM/YYYY')}`,
      icon: Coins,
      color: '#13c2c2',
      bg: '#e6fffb',
    },
    {
      title: 'Tỷ lệ thu & Chưa đóng',
      value: `${kpiStats.collectionRate}%`,
      sub: `Chưa thu: ${formatCurrency(kpiStats.totalUnpaid)} (${kpiStats.unpaidCount} lượt)`,
      icon: CheckCircle2,
      color: '#52c41a',
      bg: '#f6ffed',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {kpiCards.map((kpi) => {
          const IconComp = kpi.icon;
          return (
            <Card key={kpi.title} size="small" style={{ borderRadius: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: kpi.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconComp size={22} color={kpi.color} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {kpi.title}
                  </Text>
                  <div style={{ fontSize: 20, fontWeight: 700, color: '#1f1f1f', lineHeight: 1.25 }}>
                    {kpi.value}
                  </div>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {kpi.sub}
                  </Text>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Main Revenue Chart Card */}
      <Card
        loading={loading}
        style={{ borderRadius: 10 }}
        title={
          <div className="flex flex-wrap items-center justify-between gap-2.5 py-1">
            <div className="flex flex-wrap items-center gap-2">
              <Title level={5} style={{ margin: 0 }}>
                Biểu đồ doanh thu
              </Title>
              <Tag color="green" style={{ margin: 0 }}>
                Kỳ này: {formatCurrency(periodTotal)} ({periodCount} lượt)
              </Tag>
            </div>

            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <div className="max-w-full overflow-x-auto">
                <Segmented
                  size="small"
                  value={granularity}
                  onChange={(val) => {
                    setGranularity(val);
                    setHoveredBarIdx(null);
                  }}
                  options={[
                    { value: 'day', label: 'Ngày' },
                    { value: 'week', label: 'Tuần' },
                    { value: 'month', label: 'Tháng' },
                  ]}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Button size="small" icon={<ChevronLeft size={14} />} onClick={() => handleStepDate(-1)} />
                <DatePicker
                  size="small"
                  picker={granularity === 'month' ? 'year' : 'month'}
                  value={selectedDate}
                  onChange={(val) => val && setSelectedDate(val)}
                  allowClear={false}
                  format={granularity === 'month' ? 'YYYY' : 'MM/YYYY'}
                  style={{ width: 105 }}
                />
                <Button size="small" icon={<ChevronRight size={14} />} onClick={() => handleStepDate(1)} />
                <Button size="small" onClick={() => setSelectedDate(dayjs())}>
                  Hiện tại
                </Button>
              </div>
            </div>
          </div>
        }
      >
        <div style={{ position: 'relative', width: '100%', overflowX: 'auto' }}>
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            style={{ width: '100%', minWidth: 540, height: 'auto', display: 'block' }}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + plotHeight * (1 - ratio);
              const val = Math.round(maxChartAmount * ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={svgWidth - padRight}
                    y2={y}
                    stroke="#f0f0f0"
                    strokeDasharray={ratio === 0 ? undefined : '4 4'}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#8c8c8c"
                  >
                    {formatShortCurrency(val)}
                  </text>
                </g>
              );
            })}

            {/* Bars */}
            {chartData.map((d, idx) => {
              const barH = maxChartAmount > 0 ? (d.amount / maxChartAmount) * plotHeight : 0;
              const x = padLeft + idx * barStep + (barStep - barWidth) / 2;
              const y = padTop + plotHeight - barH;
              const isHovered = hoveredBarIdx === idx;

              return (
                <g
                  key={d.key}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* Hover column highlight */}
                  <rect
                    x={padLeft + idx * barStep}
                    y={padTop}
                    width={barStep}
                    height={plotHeight}
                    fill={isHovered ? 'rgba(19, 194, 194, 0.08)' : 'transparent'}
                  />

                  {/* Bar */}
                  <rect
                    x={x}
                    y={d.amount > 0 ? Math.min(y, padTop + plotHeight - 3) : padTop + plotHeight}
                    width={barWidth}
                    height={d.amount > 0 ? Math.max(barH, 3) : 0}
                    rx={4}
                    fill={isHovered ? '#08979c' : '#13c2c2'}
                  />

                  {/* Value label for non-zero bars when few bars */}
                  {d.amount > 0 && (chartData.length <= 15 || isHovered) && (
                    <text
                      x={x + barWidth / 2}
                      y={Math.max(12, y - 5)}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill="#006d75"
                    >
                      {formatShortCurrency(d.amount)}
                    </text>
                  )}

                  {/* X-axis label */}
                  <text
                    x={x + barWidth / 2}
                    y={svgHeight - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fill={isHovered ? '#1f1f1f' : '#8c8c8c'}
                    fontWeight={isHovered ? '600' : '400'}
                  >
                    {d.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Interactive Hover Banner */}
          <div className="flex flex-wrap justify-between items-center gap-1.5 mt-1.5 px-2.5 py-1.5 bg-[#fafafa] rounded-md text-xs min-h-[30px]">
            {hoveredBarIdx !== null && chartData[hoveredBarIdx] ? (
              <>
                <Text strong>{chartData[hoveredBarIdx].fullLabel}</Text>
                <Text>
                  Doanh thu:{' '}
                  <Text strong style={{ color: '#08979c' }}>
                    {formatCurrency(chartData[hoveredBarIdx].amount)}
                  </Text>{' '}
                  ({chartData[hoveredBarIdx].count} lượt thanh toán)
                </Text>
              </>
            ) : (
              <Text type="secondary">
                Di chuột vào cột để xem chi tiết doanh thu từng mốc thời gian.
              </Text>
            )}
          </div>
        </div>
      </Card>

      {/* Breakdown Row: Status Donut + Subject & Teacher Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Status Donut Chart */}
        <Card title="Tỷ lệ trạng thái học phí" size="small" style={{ borderRadius: 10 }}>
          {totalTuitionCount === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có dữ liệu học phí" />
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
              <svg width={donutSize} height={donutSize} viewBox={`0 0 ${donutSize} ${donutSize}`}>
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={donutRadius}
                  fill="none"
                  stroke="#f5f5f5"
                  strokeWidth={22}
                />
                <g transform={`rotate(-90 ${donutSize / 2} ${donutSize / 2})`}>
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.key}
                      cx={donutSize / 2}
                      cy={donutSize / 2}
                      r={donutRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={22}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                    />
                  ))}
                </g>
                <text
                  x={donutSize / 2}
                  y={donutSize / 2 - 4}
                  textAnchor="middle"
                  fontSize="20"
                  fontWeight="700"
                  fill="#1f1f1f"
                >
                  {totalTuitionCount}
                </text>
                <text
                  x={donutSize / 2}
                  y={donutSize / 2 + 15}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#8c8c8c"
                >
                  Tổng lượt
                </text>
              </svg>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 140 }}>
                {statusDistribution.map((s) => (
                  <div
                    key={s.key}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          background: s.color,
                          display: 'inline-block',
                        }}
                      />
                      <Text style={{ fontSize: 13 }}>{s.label}</Text>
                    </div>
                    <Text strong style={{ fontSize: 13 }}>
                      {s.count} ({s.percent}%)
                    </Text>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Revenue by Subject */}
        <Card title="Doanh thu theo môn học" size="small" style={{ borderRadius: 10 }}>
          {subjectBreakdown.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có doanh thu" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {subjectBreakdown.slice(0, 6).map((item) => {
                const maxVal = subjectBreakdown[0].amount || 1;
                const pct = Math.round((item.amount / maxVal) * 100);
                return (
                  <div key={item.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}>
                      <Text strong>{item.name}</Text>
                      <Text style={{ color: '#08979c', fontWeight: 600 }}>
                        {formatCurrency(item.amount)}
                      </Text>
                    </div>
                    <div style={{ height: 8, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: '#13c2c2',
                          borderRadius: 4,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Revenue by Teacher */}
        <Card title="Doanh thu theo giáo viên" size="small" style={{ borderRadius: 10 }}>
          {teacherBreakdown.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có doanh thu" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {teacherBreakdown.slice(0, 6).map((item) => {
                const maxVal = teacherBreakdown[0].amount || 1;
                const pct = Math.round((item.amount / maxVal) * 100);
                return (
                  <div key={item.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}>
                      <Text strong>{item.name}</Text>
                      <Text style={{ color: '#722ed1', fontWeight: 600 }}>
                        {formatCurrency(item.amount)}
                      </Text>
                    </div>
                    <div style={{ height: 8, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: '#722ed1',
                          borderRadius: 4,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Revenue by Payment Method */}
        <Card title="Doanh thu theo hình thức thanh toán" size="small" style={{ borderRadius: 10 }}>
          {paymentMethodBreakdown.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có doanh thu" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {paymentMethodBreakdown.slice(0, 6).map((item) => {
                const maxVal = paymentMethodBreakdown[0].amount || 1;
                const pct = Math.round((item.amount / maxVal) * 100);
                return (
                  <div key={item.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}>
                      <Text strong>{item.name}</Text>
                      <Text style={{ color: '#d48806', fontWeight: 600 }}>
                        {formatCurrency(item.amount)} ({item.count})
                      </Text>
                    </div>
                    <div style={{ height: 8, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: '#faad14',
                          borderRadius: 4,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Revenue by Receiver */}
        <Card title="Doanh thu theo người nhận" size="small" style={{ borderRadius: 10 }}>
          {receiverBreakdown.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có doanh thu" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {receiverBreakdown.slice(0, 6).map((item) => {
                const maxVal = receiverBreakdown[0].amount || 1;
                const pct = Math.round((item.amount / maxVal) * 100);
                return (
                  <div key={item.key}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}>
                      <Text strong>{item.name}</Text>
                      <Text style={{ color: '#1677ff', fontWeight: 600 }}>
                        {formatCurrency(item.amount)} ({item.count})
                      </Text>
                    </div>
                    <div style={{ height: 8, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          background: '#1677ff',
                          borderRadius: 4,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
        {/* Revenue by Course */}
        {courses.length > 0 && (
          <Card title="Doanh thu theo khóa học" size="small" style={{ borderRadius: 10 }}>
            {courseBreakdown.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có doanh thu" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {courseBreakdown.slice(0, 6).map((item) => {
                  const maxVal = courseBreakdown[0].amount || 1;
                  const pct = Math.round((item.amount / maxVal) * 100);
                  return (
                    <div key={item.key}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 3 }}>
                        <Text strong>{item.name}</Text>
                        <Text style={{ color: '#d46b08', fontWeight: 600 }}>
                          {formatCurrency(item.amount)} ({item.count})
                        </Text>
                      </div>
                      <div style={{ height: 8, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            height: '100%',
                            background: '#fa8c16',
                            borderRadius: 4,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Recent Payments Table */}
      <Card
        size="small"
        style={{ borderRadius: 10 }}
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Receipt size={16} color="#13c2c2" />
            Giao dịch thanh toán gần đây
          </span>
        }
      >
        {recentPayments.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có giao dịch thanh toán nào" />
        ) : (
          <AdminResponsiveTable
            dataSource={recentPayments}
            columns={recentColumns}
            rowKey="key"
            pagination={false}
            size="small"
            scroll={{ x: true }}
          />
        )}
      </Card>
    </div>
  );
};

export default RevenueOverviewTab;
