// src/components/admin/Schedule/ScheduleRequestsTab.jsx
import React, { useState, useMemo } from 'react';
import {
  Button,
  DatePicker,
  Segmented,
  Select,
  Tag,
  Typography,
  Empty,
  Card,
  Space,
  Spin,
  message,
} from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  CheckCheck,
  Clock,
  Users,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  approveSlotRequests,
  rejectSlotRequests,
} from '../../../firebase/slotRequestService';

const { Text } = Typography;

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const STATUS_META = {
  pending: { label: 'Chờ duyệt', color: 'processing' },
  approved: { label: 'Đã duyệt', color: 'success' },
  rejected: { label: 'Từ chối', color: 'error' },
};

const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day();
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const getWeekdayIndexMon0 = (date) => {
  const d = dayjs(date).day();
  return d === 0 ? 6 : d - 1;
};

const ScheduleRequestsTab = ({
  slotRequests = [],
  defaultSlots = [],
  allSlots = [],
  classes = [],
  students = [],
  loading = false,
  onRefresh,
}) => {
  const [selectedWeekDate, setSelectedWeekDate] = useState(() => dayjs());
  const [statusFilter, setStatusFilter] = useState('pending'); // 'pending' | 'approved' | 'rejected' | 'all'
  const [filterClassId, setFilterClassId] = useState(undefined);
  const [selectedDateStr, setSelectedDateStr] = useState(null); // optional click on a day in weekly strip
  const [actionLoading, setActionLoading] = useState(false);

  const defaultSlotsMap = useMemo(() => {
    const map = {};
    defaultSlots.forEach((ds) => {
      map[ds.id] = ds;
    });
    return map;
  }, [defaultSlots]);

  const classesMap = useMemo(() => {
    const map = {};
    classes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [classes]);

  const studentsMap = useMemo(() => {
    const map = {};
    students.forEach((s) => {
      if (s.id) map[s.id] = s;
      if (s.username && !map[s.username]) map[s.username] = s;
    });
    return map;
  }, [students]);

  const weekStart = useMemo(() => getMondayOfWeek(selectedWeekDate), [selectedWeekDate]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day')),
    [weekStart]
  );

  // Requests in the selected week (filtered by classId if chosen, before status/day filter for weekly distribution strip)
  const weekRequestsAllStatuses = useMemo(() => {
    const startStr = weekStart.format('YYYY-MM-DD');
    const endStr = weekStart.add(6, 'day').format('YYYY-MM-DD');
    return slotRequests.filter((req) => {
      if (!req.date) return false;
      if (req.date < startStr || req.date > endStr) return false;
      if (filterClassId && req.classId !== filterClassId) return false;
      return true;
    });
  }, [slotRequests, weekStart, filterClassId]);

  // Weekly distribution across Mon..Sun
  const weeklyDistribution = useMemo(() => {
    const days = weekDays.map((dayObj, idx) => {
      const dateStr = dayObj.format('YYYY-MM-DD');
      const dayReqs = weekRequestsAllStatuses.filter((r) => r.date === dateStr);
      const pendingCount = dayReqs.filter((r) => r.status === 'pending').length;
      const approvedCount = dayReqs.filter((r) => r.status === 'approved').length;
      const rejectedCount = dayReqs.filter((r) => r.status === 'rejected').length;
      return {
        dayObj,
        dateStr,
        dayLabel: WEEKDAY_LABELS[idx],
        shortLabel: WEEKDAY_SHORT[idx],
        total: dayReqs.length,
        pendingCount,
        approvedCount,
        rejectedCount,
      };
    });
    const maxTotal = Math.max(...days.map((d) => d.total), 1);
    return { days, maxTotal };
  }, [weekDays, weekRequestsAllStatuses]);

  // Counts by status in current week
  const weekStatusCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    weekRequestsAllStatuses.forEach((r) => {
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'approved') approved += 1;
      else if (r.status === 'rejected') rejected += 1;
    });
    return {
      pending,
      approved,
      rejected,
      all: weekRequestsAllStatuses.length,
    };
  }, [weekRequestsAllStatuses]);

  // Filtered requests for the session list
  const filteredRequests = useMemo(() => {
    return weekRequestsAllStatuses.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (selectedDateStr && r.date !== selectedDateStr) return false;
      return true;
    });
  }, [weekRequestsAllStatuses, statusFilter, selectedDateStr]);

  // Group filtered requests by session (date + defaultSlotId + classId)
  const sessionGroups = useMemo(() => {
    const slotCountMap = {};
    allSlots.forEach((s) => {
      const k = `${s.date}__${s.defaultSlotId}__${s.classId || ''}`;
      slotCountMap[k] = (slotCountMap[k] || 0) + 1;
    });

    const groupsMap = {};
    filteredRequests.forEach((req) => {
      const key = `${req.date}__${req.defaultSlotId}__${req.classId || ''}`;
      if (!groupsMap[key]) {
        const ds = defaultSlotsMap[req.defaultSlotId];
        const cls = classesMap[req.classId];
        groupsMap[key] = {
          key,
          date: req.date,
          defaultSlotId: req.defaultSlotId,
          classId: req.classId,
          className: cls?.name || req.className || 'Chưa rõ',
          startTime: ds?.startTime || '',
          endTime: ds?.endTime || '',
          timeRange: ds ? `${ds.startTime} - ${ds.endTime}` : 'Tùy chỉnh',
          currentEnrolledCount: slotCountMap[key] || 0,
          requests: [],
        };
      }
      groupsMap[key].requests.push(req);
    });

    return Object.values(groupsMap).sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }, [filteredRequests, allSlots, defaultSlotsMap, classesMap]);

  const pendingInView = useMemo(
    () => filteredRequests.filter((r) => r.status === 'pending'),
    [filteredRequests]
  );

  const handleApprove = async (reqs) => {
    const pending = (reqs || []).filter((r) => r.status === 'pending');
    if (pending.length === 0) return;
    setActionLoading(true);
    try {
      await approveSlotRequests(pending, allSlots);
      message.success(`Đã duyệt ${pending.length} yêu cầu tham gia buổi học!`);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể duyệt yêu cầu');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (reqIds) => {
    if (!reqIds || reqIds.length === 0) return;
    setActionLoading(true);
    try {
      await rejectSlotRequests(reqIds);
      message.success(`Đã từ chối ${reqIds.length} yêu cầu`);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể từ chối yêu cầu');
    } finally {
      setActionLoading(false);
    }
  };

  const todayStr = dayjs().format('YYYY-MM-DD');
  const weekRangeText = `${weekStart.format('DD/MM')} - ${weekStart.add(6, 'day').format('DD/MM/YYYY')}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Filter & Week Navigation Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 14px',
          background: '#fafafa',
          border: '1px solid #f0f0f0',
          borderRadius: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Button
            icon={<ChevronLeft size={15} />}
            onClick={() => {
              setSelectedWeekDate((prev) => prev.subtract(1, 'week'));
              setSelectedDateStr(null);
            }}
          />
          <DatePicker
            picker="week"
            value={selectedWeekDate}
            onChange={(val) => {
              if (val) {
                setSelectedWeekDate(val);
                setSelectedDateStr(null);
              }
            }}
            allowClear={false}
            style={{ width: 150 }}
          />
          <Button
            icon={<ChevronRight size={15} />}
            onClick={() => {
              setSelectedWeekDate((prev) => prev.add(1, 'week'));
              setSelectedDateStr(null);
            }}
          />
          <Button
            onClick={() => {
              setSelectedWeekDate(dayjs());
              setSelectedDateStr(null);
            }}
          >
            Tuần này
          </Button>
          <Text strong style={{ color: '#595959', fontSize: 13, marginLeft: 4 }}>
            {weekRangeText}
          </Text>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Select
            allowClear
            showSearch
            placeholder="Tất cả lớp học"
            value={filterClassId}
            onChange={setFilterClassId}
            optionFilterProp="label"
            options={classes.map((c) => ({ value: c.id, label: c.name }))}
            style={{ minWidth: 180 }}
          />

          <Segmented
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'pending', label: `Chờ duyệt (${weekStatusCounts.pending})` },
              { value: 'approved', label: `Đã duyệt (${weekStatusCounts.approved})` },
              { value: 'rejected', label: `Từ chối (${weekStatusCounts.rejected})` },
              { value: 'all', label: `Tất cả (${weekStatusCounts.all})` },
            ]}
          />

          {pendingInView.length > 0 && (
            <Button
              type="primary"
              icon={<CheckCheck size={14} />}
              onClick={() => handleApprove(pendingInView)}
              loading={actionLoading}
            >
              Duyệt tất cả ({pendingInView.length})
            </Button>
          )}

          <Button
            icon={<RefreshCw size={14} />}
            onClick={() => onRefresh && onRefresh()}
            loading={loading || actionLoading}
          >
            Làm mới
          </Button>
        </div>
      </div>

      {/* Visual Weekly Distribution Strip (Phân hóa đăng ký trong tuần) */}
      <Card
        size="small"
        style={{ borderRadius: 10 }}
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
              <Calendar size={16} color="#722ed1" />
              Phân hóa đăng ký trong tuần
            </span>
            {selectedDateStr && (
              <Button size="small" type="link" onClick={() => setSelectedDateStr(null)}>
                Xem cả tuần
              </Button>
            )}
          </div>
        }
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(90px, 1fr))',
            gap: 8,
            overflowX: 'auto',
          }}
        >
          {weeklyDistribution.days.map((d) => {
            const isSelected = selectedDateStr === d.dateStr;
            const isToday = d.dateStr === todayStr;
            const barPct = d.total > 0 ? Math.max(12, Math.round((d.total / weeklyDistribution.maxTotal) * 100)) : 0;
            const pendingPct = d.total > 0 ? Math.round((d.pendingCount / d.total) * 100) : 0;

            return (
              <div
                key={d.dateStr}
                onClick={() =>
                  setSelectedDateStr((prev) => (prev === d.dateStr ? null : d.dateStr))
                }
                style={{
                  padding: '8px 10px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  border: `1px solid ${isSelected ? '#722ed1' : isToday ? '#1677ff' : '#f0f0f0'}`,
                  background: isSelected ? '#f9f0ff' : isToday ? '#f0f7ff' : '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  transition: 'all 0.15s',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text strong style={{ fontSize: 13, color: isSelected ? '#722ed1' : isToday ? '#1677ff' : '#262626' }}>
                    {d.shortLabel}
                  </Text>
                  <Text type="secondary" style={{ fontSize: 11 }}>
                    {d.dayObj.format('DD/MM')}
                  </Text>
                </div>

                {/* Proportional bar */}
                <div style={{ height: 8, background: '#f5f5f5', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
                  {barPct > 0 && (
                    <div
                      style={{
                        width: `${barPct}%`,
                        height: '100%',
                        background: d.pendingCount > 0 ? '#1677ff' : '#52c41a',
                        borderRadius: 4,
                        position: 'relative',
                      }}
                    >
                      {d.pendingCount > 0 && d.approvedCount > 0 && (
                        <div
                          style={{
                            width: `${100 - pendingPct}%`,
                            height: '100%',
                            background: '#52c41a',
                            position: 'absolute',
                            right: 0,
                            top: 0,
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                  <Text strong style={{ fontSize: 12 }}>
                    {d.total} lượt
                  </Text>
                  {d.pendingCount > 0 ? (
                    <Tag color="processing" style={{ margin: 0, fontSize: 10, padding: '0 4px' }}>
                      {d.pendingCount} chờ
                    </Tag>
                  ) : d.approvedCount > 0 ? (
                    <Tag color="success" style={{ margin: 0, fontSize: 10, padding: '0 4px' }}>
                      {d.approvedCount} xong
                    </Tag>
                  ) : (
                    <Text type="secondary">-</Text>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Grouped Session Requests List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin />
        </div>
      ) : sessionGroups.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Không có yêu cầu đăng ký nào phù hợp trong khoảng thời gian này."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {sessionGroups.map((group) => {
            const d = dayjs(group.date);
            const dayLabel = d.isValid() ? WEEKDAY_LABELS[getWeekdayIndexMon0(d)] : '';
            const groupPending = group.requests.filter((r) => r.status === 'pending');

            return (
              <Card
                key={group.key}
                size="small"
                style={{ borderRadius: 10 }}
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <Text strong>
                        {dayLabel} • {d.isValid() ? d.format('DD/MM/YYYY') : group.date}
                      </Text>
                      <Tag color="blue" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={12} /> {group.timeRange}
                      </Tag>
                      <Tag color="purple" style={{ margin: 0 }}>
                        {group.className}
                      </Tag>
                      <Tag color="default" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Users size={12} /> Sĩ số hiện tại: {group.currentEnrolledCount}
                      </Tag>
                    </div>

                    {groupPending.length > 0 && (
                      <Button
                        size="small"
                        type="primary"
                        icon={<CheckCheck size={13} />}
                        onClick={() => handleApprove(groupPending)}
                        loading={actionLoading}
                      >
                        Duyệt cả buổi ({groupPending.length})
                      </Button>
                    )}
                  </div>
                }
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {group.requests.map((req) => {
                    const st = studentsMap[req.studentId];
                    const meta = STATUS_META[req.status] || STATUS_META.pending;
                    return (
                      <div
                        key={req.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 8,
                          padding: '8px 12px',
                          borderRadius: 8,
                          border: '1px solid #f0f0f0',
                          background: req.status === 'pending' ? '#f8fbff' : '#fafafa',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <Text strong>{st?.name || req.studentName || req.studentId}</Text>
                          {st?.grade && <Tag style={{ margin: 0 }}>{st.grade}</Tag>}
                          <Tag color={meta.color} style={{ margin: 0 }}>
                            {meta.label}
                          </Tag>
                          {req.createdAt?.toDate && (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              Đăng ký: {dayjs(req.createdAt.toDate()).format('DD/MM HH:mm')}
                            </Text>
                          )}
                          {req.note && (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              • Ghi chú: {req.note}
                            </Text>
                          )}
                        </div>

                        {req.status === 'pending' && (
                          <Space size="small">
                            <Button
                              size="small"
                              type="primary"
                              icon={<Check size={13} />}
                              onClick={() => handleApprove([req])}
                              disabled={actionLoading}
                            >
                              Duyệt
                            </Button>
                            <Button
                              size="small"
                              danger
                              icon={<X size={13} />}
                              onClick={() => handleReject([req.id])}
                              disabled={actionLoading}
                            >
                              Từ chối
                            </Button>
                          </Space>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ScheduleRequestsTab;
