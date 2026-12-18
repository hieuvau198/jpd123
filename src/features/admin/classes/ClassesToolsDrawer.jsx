import React, { useEffect, useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  DatePicker,
  Drawer,
  Empty,
  Popconfirm,
  Segmented,
  Select,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  CalendarCheck2,
  CheckCircle2,
  CopyPlus,
  Eye,
  EyeOff,
  PlayCircle,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  batchCreateClasses,
  batchUpdateClasses,
} from '@/shared/services/classService';
import { CLASS_STATUS_CONFIG, CLASS_STATUS_OPTIONS } from './classUtils';
import { compareNaturalVi, getClassDateRangeLabel } from './courseUtils';

const { Text } = Typography;

const getEffectiveEndDate = (cls) => {
  const end = cls?.endDate ? dayjs(cls.endDate) : null;
  if (end?.isValid()) return end.startOf('day');
  const start = cls?.startDate ? dayjs(cls.startDate) : null;
  if (start?.isValid()) return start.startOf('day');
  return null;
};

export const countOverdueOldMonthClasses = (classes = [], referenceMonth = dayjs()) => {
  const cutoff = dayjs(referenceMonth).startOf('month');
  return (classes || []).filter((cls) => {
    const status = cls?.status || 'upcoming';
    if (status !== 'teaching') return false;
    const effectiveEnd = getEffectiveEndDate(cls);
    return Boolean(effectiveEnd && effectiveEnd.isBefore(cutoff, 'day'));
  }).length;
};

const buildClonedClassName = (originalName = '', sourceMonth, targetMonth) => {
  const name = String(originalName || '').trim();
  const srcM = sourceMonth.month() + 1;
  const tgtM = targetMonth.month() + 1;
  const srcMM = sourceMonth.format('MM');
  const tgtMM = targetMonth.format('MM');
  const srcYYYY = sourceMonth.format('YYYY');
  const tgtYYYY = targetMonth.format('YYYY');

  if (!name) return `T${tgtM} Lớp học`;

  // Pattern: "MM/YYYY" or "M/YYYY"
  const slashRegex = new RegExp(`\\b0?${srcM}/${srcYYYY}\\b`, 'g');
  if (slashRegex.test(name)) {
    return name.replace(slashRegex, `${tgtMM}/${tgtYYYY}`);
  }

  // Pattern: "Tháng 11" / "Thang 11"
  const thangRegex = new RegExp(`(Tháng|Thang)\\s*0?${srcM}\\b`, 'gi');
  if (thangRegex.test(name)) {
    return name.replace(thangRegex, `$1 ${tgtM}`);
  }

  // Pattern: "T11" / "T09"
  const tPrefixRegex = new RegExp(`\\bT0?${srcM}\\b`, 'gi');
  if (tPrefixRegex.test(name)) {
    return name.replace(tPrefixRegex, `T${tgtM}`);
  }

  return `T${tgtM} ${name}`;
};

const ClassPreviewRow = ({ cls, checked, onToggle, coursesMap, extraTag = null, subtitle = null }) => {
  const statusInfo = CLASS_STATUS_CONFIG[cls.status || 'upcoming'] || {
    label: cls.status || 'Chưa mở',
    color: 'default',
  };
  const course = cls.courseId ? coursesMap[cls.courseId] : null;
  const studentCount = Array.isArray(cls.studentIds) ? cls.studentIds.length : 0;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onToggle(cls.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle(cls.id);
        }
      }}
      className={`flex items-start gap-2.5 px-3 py-2.5 border-b border-slate-100 last:border-b-0 cursor-pointer transition-colors ${
        checked ? 'bg-blue-50/50 hover:bg-blue-50/80' : 'bg-white hover:bg-slate-50'
      }`}
    >
      <Checkbox
        checked={checked}
        onClick={(e) => e.stopPropagation()}
        onChange={() => onToggle(cls.id)}
        style={{ marginTop: 2 }}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-semibold text-slate-900 truncate">
            {cls.name}
          </span>
          <Tag color={statusInfo.color} style={{ margin: 0, fontSize: 11, lineHeight: '18px' }}>
            {statusInfo.label}
          </Tag>
          {extraTag}
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-[11px] text-slate-500">
          <span>{getClassDateRangeLabel(cls)}</span>
          {course && <span className="text-indigo-600 font-medium">· {course.name}</span>}
          <span className="inline-flex items-center gap-0.5">
            · <Users size={11} /> {studentCount} HS
          </span>
        </div>
        {subtitle && (
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5 truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};

const ClassesToolsDrawer = ({
  open,
  onClose,
  classes = [],
  filteredClasses = [],
  coursesMap = {},
  filterMonth = null,
  onSuccess,
}) => {
  const [activeTool, setActiveTool] = useState('closeOld');
  const [submitting, setSubmitting] = useState(false);

  // Tool 1: Close old-month classes
  const [cutoffMonth, setCutoffMonth] = useState(() => dayjs());
  const [includeUpcomingOld, setIncludeUpcomingOld] = useState(false);
  const [hidePublicWhenClosing, setHidePublicWhenClosing] = useState(false);
  const [selectedOldIds, setSelectedOldIds] = useState([]);

  // Tool 2: Smart sync by today's date
  const [selectedToStartIds, setSelectedToStartIds] = useState([]);
  const [selectedOverdueIds, setSelectedOverdueIds] = useState([]);

  // Tool 3: Bulk edit
  const [bulkScope, setBulkScope] = useState('filtered'); // 'filtered' | 'all'
  const [selectedBulkIds, setSelectedBulkIds] = useState([]);
  const [bulkTargetStatus, setBulkTargetStatus] = useState('completed');

  // Tool 4: Clone classes to next month
  const [sourceMonth, setSourceMonth] = useState(() => filterMonth || dayjs());
  const [targetMonth, setTargetMonth] = useState(() => (filterMonth || dayjs()).add(1, 'month'));
  const [keepActiveStudents, setKeepActiveStudents] = useState(true);
  const [selectedCloneIds, setSelectedCloneIds] = useState([]);

  // Reset sensible defaults whenever drawer opens
  useEffect(() => {
    if (!open) return;
    const baseMonth = filterMonth && dayjs(filterMonth).isValid() ? dayjs(filterMonth) : dayjs();
    setSourceMonth(baseMonth);
    setTargetMonth(baseMonth.add(1, 'month'));
  }, [open, filterMonth]);

  // --- Tool 1 candidates: Old-month classes still open ---
  const oldMonthCandidates = useMemo(() => {
    const cutoff = (cutoffMonth || dayjs()).startOf('month');
    return classes
      .filter((cls) => {
        const st = cls?.status || 'upcoming';
        const matchStatus = st === 'teaching' || (includeUpcomingOld && st === 'upcoming');
        if (!matchStatus) return false;
        const effectiveEnd = getEffectiveEndDate(cls);
        return Boolean(effectiveEnd && effectiveEnd.isBefore(cutoff, 'day'));
      })
      .sort((a, b) => compareNaturalVi(a.name, b.name));
  }, [classes, cutoffMonth, includeUpcomingOld]);

  useEffect(() => {
    setSelectedOldIds(oldMonthCandidates.map((c) => c.id));
  }, [oldMonthCandidates]);

  // --- Tool 2 candidates: Due to start & overdue by today ---
  const dueToStartCandidates = useMemo(() => {
    const today = dayjs().startOf('day');
    return classes
      .filter((cls) => {
        if ((cls?.status || 'upcoming') !== 'upcoming') return false;
        const start = cls?.startDate ? dayjs(cls.startDate).startOf('day') : null;
        if (!start?.isValid() || start.isAfter(today, 'day')) return false;
        const end = cls?.endDate ? dayjs(cls.endDate).startOf('day') : null;
        if (end?.isValid() && end.isBefore(today, 'day')) return false;
        return true;
      })
      .sort((a, b) => compareNaturalVi(a.name, b.name));
  }, [classes]);

  const overdueTodayCandidates = useMemo(() => {
    const today = dayjs().startOf('day');
    return classes
      .filter((cls) => {
        if ((cls?.status || 'upcoming') !== 'teaching') return false;
        const end = cls?.endDate ? dayjs(cls.endDate).startOf('day') : null;
        return Boolean(end?.isValid() && end.isBefore(today, 'day'));
      })
      .sort((a, b) => compareNaturalVi(a.name, b.name));
  }, [classes]);

  useEffect(() => {
    setSelectedToStartIds(dueToStartCandidates.map((c) => c.id));
  }, [dueToStartCandidates]);

  useEffect(() => {
    setSelectedOverdueIds(overdueTodayCandidates.map((c) => c.id));
  }, [overdueTodayCandidates]);

  // --- Tool 3 candidates: Bulk edit ---
  const bulkCandidates = useMemo(() => {
    const list = bulkScope === 'filtered' ? filteredClasses : classes;
    return [...list].sort((a, b) => compareNaturalVi(a.name, b.name));
  }, [bulkScope, filteredClasses, classes]);

  useEffect(() => {
    setSelectedBulkIds(bulkCandidates.map((c) => c.id));
  }, [bulkCandidates]);

  // --- Tool 4 candidates: Clone to next month ---
  const cloneCandidates = useMemo(() => {
    if (!sourceMonth || !targetMonth) return [];
    const srcYear = sourceMonth.year();
    const srcM = sourceMonth.month();
    const tgtYear = targetMonth.year();
    const tgtM = targetMonth.month();

    const targetMonthClasses = classes.filter((cls) => {
      if (!cls.startDate) return false;
      const d = dayjs(cls.startDate);
      return d.isValid() && d.year() === tgtYear && d.month() === tgtM;
    });
    const existingTargetCourseIds = new Set(
      targetMonthClasses.map((c) => c.courseId).filter(Boolean)
    );
    const existingTargetNames = new Set(
      targetMonthClasses.map((c) => (c.name || '').trim().toLowerCase())
    );

    return classes
      .filter((cls) => {
        if (cls.status === 'cancelled') return false;
        if (!cls.startDate) return false;
        const d = dayjs(cls.startDate);
        return d.isValid() && d.year() === srcYear && d.month() === srcM;
      })
      .sort((a, b) => compareNaturalVi(a.name, b.name))
      .map((cls) => {
        const nextName = buildClonedClassName(cls.name, sourceMonth, targetMonth);
        const alreadyExists =
          (cls.courseId && existingTargetCourseIds.has(cls.courseId)) ||
          existingTargetNames.has(nextName.toLowerCase());
        return {
          cls,
          nextName,
          alreadyExists,
        };
      });
  }, [classes, sourceMonth, targetMonth]);

  useEffect(() => {
    setSelectedCloneIds(
      cloneCandidates.filter((item) => !item.alreadyExists).map((item) => item.cls.id)
    );
  }, [cloneCandidates]);

  const toggleId = (setter, id) => {
    setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // --- Action Handlers ---
  const handleCloseOldMonthClasses = async () => {
    if (selectedOldIds.length === 0) return;
    setSubmitting(true);
    try {
      const patch = {
        status: 'completed',
        ...(hidePublicWhenClosing ? { isPublicSchedule: false } : {}),
      };
      const res = await batchUpdateClasses(selectedOldIds, patch);
      message.success(`Đã kết thúc ${res.updatedCount} lớp của các tháng cũ`);
      await onSuccess?.();
    } catch {
      message.error('Không thể cập nhật trạng thái lớp học');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartDueClasses = async () => {
    if (selectedToStartIds.length === 0) return;
    setSubmitting(true);
    try {
      const res = await batchUpdateClasses(selectedToStartIds, { status: 'teaching' });
      message.success(`Đã chuyển ${res.updatedCount} lớp sang trạng thái Đang dạy`);
      await onSuccess?.();
    } catch {
      message.error('Không thể cập nhật trạng thái lớp học');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseOverdueToday = async () => {
    if (selectedOverdueIds.length === 0) return;
    setSubmitting(true);
    try {
      const res = await batchUpdateClasses(selectedOverdueIds, { status: 'completed' });
      message.success(`Đã kết thúc ${res.updatedCount} lớp quá hạn`);
      await onSuccess?.();
    } catch {
      message.error('Không thể cập nhật trạng thái lớp học');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkStatusUpdate = async () => {
    if (selectedBulkIds.length === 0) return;
    setSubmitting(true);
    try {
      const res = await batchUpdateClasses(selectedBulkIds, { status: bulkTargetStatus });
      const label = CLASS_STATUS_CONFIG[bulkTargetStatus]?.label || bulkTargetStatus;
      message.success(`Đã chuyển ${res.updatedCount} lớp sang "${label}"`);
      await onSuccess?.();
    } catch {
      message.error('Không thể đổi trạng thái hàng loạt');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkPublicSchedule = async (isPublicSchedule) => {
    if (selectedBulkIds.length === 0) return;
    setSubmitting(true);
    try {
      const res = await batchUpdateClasses(selectedBulkIds, { isPublicSchedule });
      message.success(
        isPublicSchedule
          ? `Đã bật công khai lịch cho ${res.updatedCount} lớp`
          : `Đã ẩn lịch công khai của ${res.updatedCount} lớp`
      );
      await onSuccess?.();
    } catch {
      message.error('Không thể cập nhật cài đặt lịch công khai');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloneClasses = async () => {
    if (!targetMonth || selectedCloneIds.length === 0) return;
    const selectedSet = new Set(selectedCloneIds);
    const itemsToClone = cloneCandidates.filter((item) => selectedSet.has(item.cls.id));
    if (itemsToClone.length === 0) return;

    const start = targetMonth.startOf('month');
    const end = targetMonth.endOf('month');
    const today = dayjs();
    let targetStatus = 'upcoming';
    if (end.isBefore(today, 'day')) targetStatus = 'completed';
    else if (!start.isAfter(today, 'day') && !end.isBefore(today, 'day')) targetStatus = 'teaching';

    const payloads = itemsToClone.map(({ cls, nextName }) => {
      const rawStudentIds = Array.isArray(cls.studentIds) ? cls.studentIds : [];
      const records = cls.tuitionRecords || {};
      const nextStudentIds = keepActiveStudents
        ? rawStudentIds.filter((sid) => records[sid]?.status !== 'dropped')
        : [];

      return {
        name: nextName,
        courseId: cls.courseId || '',
        grade: cls.grade || 'Tự do',
        status: targetStatus,
        defaultTuition: Number(cls.defaultTuition) || 0,
        subjectId: cls.subjectId || '',
        teacherId: cls.teacherId || '',
        studentIds: nextStudentIds,
        startDate: start.format('YYYY-MM-DD'),
        endDate: end.format('YYYY-MM-DD'),
        fixedSchedules: Array.isArray(cls.fixedSchedules) ? cls.fixedSchedules : [],
        isPublicSchedule: cls.isPublicSchedule !== false,
      };
    });

    setSubmitting(true);
    try {
      const res = await batchCreateClasses(payloads);
      message.success(
        `Đã tạo ${res.createdCount} lớp cho tháng ${targetMonth.format('MM/YYYY')}`
      );
      await onSuccess?.();
    } catch {
      message.error('Không thể nhân bản lớp sang tháng mới');
    } finally {
      setSubmitting(false);
    }
  };

  const syncTotalCount = dueToStartCandidates.length + overdueTodayCandidates.length;

  return (
    <Drawer
      title={
        <span className="inline-flex items-center gap-2 text-[16px] font-bold text-slate-900">
          <SlidersHorizontal size={17} className="text-indigo-600" />
          Tùy chỉnh & Thao tác hàng loạt
        </span>
      }
      placement="right"
      open={open}
      onClose={onClose}
      styles={{
        wrapper: { width: 'min(580px, 100vw)' },
        body: { padding: '14px 16px 24px' },
      }}
    >
      {/* Compact Tool Selector */}
      <div className="mb-4 overflow-x-auto pb-1">
        <Segmented
          block
          value={activeTool}
          onChange={setActiveTool}
          options={[
            {
              value: 'closeOld',
              label: (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
                  <span>Kết thúc cũ</span>
                  {oldMonthCandidates.length > 0 && (
                    <Badge count={oldMonthCandidates.length} size="small" />
                  )}
                </span>
              ),
            },
            {
              value: 'syncByDate',
              label: (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold">
                  <span>Theo ngày</span>
                  {syncTotalCount > 0 && (
                    <Badge count={syncTotalCount} size="small" color="#fa8c16" />
                  )}
                </span>
              ),
            },
            {
              value: 'bulkEdit',
              label: <span className="text-[12px] font-semibold">Hàng loạt</span>,
            },
            {
              value: 'cloneMonth',
              label: <span className="text-[12px] font-semibold">Nhân bản</span>,
            },
          ]}
        />
      </div>

      {/* TOOL 1: Kết thúc lớp các tháng cũ */}
      {activeTool === 'closeOld' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Text strong style={{ fontSize: 13 }}>
                Kết thúc lớp trước tháng:
              </Text>
              <DatePicker
                picker="month"
                allowClear={false}
                format="MM/YYYY"
                value={cutoffMonth}
                onChange={(val) => setCutoffMonth(val || dayjs())}
                style={{ width: 130 }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Checkbox
                checked={includeUpcomingOld}
                onChange={(e) => setIncludeUpcomingOld(e.target.checked)}
              >
                <span className="text-[12px] text-slate-700">
                  Bao gồm cả lớp tháng cũ đang ở trạng thái <b>Chưa mở</b>
                </span>
              </Checkbox>
              <Checkbox
                checked={hidePublicWhenClosing}
                onChange={(e) => setHidePublicWhenClosing(e.target.checked)}
              >
                <span className="text-[12px] text-slate-700">
                  Đồng thời ẩn khỏi lịch đăng ký công khai của học sinh
                </span>
              </Checkbox>
            </div>
          </div>

          {oldMonthCandidates.length === 0 ? (
            <div className="rounded-xl border border-slate-200/80 py-8">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`Không có lớp nào trước tháng ${(cutoffMonth || dayjs()).format('MM/YYYY')} còn đang mở`}
              />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-1">
                <Checkbox
                  checked={selectedOldIds.length === oldMonthCandidates.length}
                  indeterminate={
                    selectedOldIds.length > 0 && selectedOldIds.length < oldMonthCandidates.length
                  }
                  onChange={(e) =>
                    setSelectedOldIds(
                      e.target.checked ? oldMonthCandidates.map((c) => c.id) : []
                    )
                  }
                >
                  <span className="text-[12px] font-semibold text-slate-700">
                    Chọn tất cả ({selectedOldIds.length}/{oldMonthCandidates.length} lớp)
                  </span>
                </Checkbox>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden max-h-[46vh] overflow-y-auto">
                {oldMonthCandidates.map((cls) => (
                  <ClassPreviewRow
                    key={cls.id}
                    cls={cls}
                    checked={selectedOldIds.includes(cls.id)}
                    onToggle={(id) => toggleId(setSelectedOldIds, id)}
                    coursesMap={coursesMap}
                  />
                ))}
              </div>

              <Popconfirm
                title={`Kết thúc ${selectedOldIds.length} lớp đã chọn?`}
                description="Trạng thái các lớp này sẽ chuyển sang Kết thúc (dữ liệu học sinh, buổi học & học phí vẫn giữ nguyên)."
                onConfirm={handleCloseOldMonthClasses}
                okText="Kết thúc ngay"
                cancelText="Hủy"
                disabled={selectedOldIds.length === 0}
              >
                <Button
                  type="primary"
                  size="large"
                  block
                  icon={<CheckCircle2 size={16} />}
                  disabled={selectedOldIds.length === 0}
                  loading={submitting}
                >
                  Kết thúc {selectedOldIds.length} lớp tháng cũ
                </Button>
              </Popconfirm>
            </>
          )}
        </div>
      )}

      {/* TOOL 2: Đồng bộ trạng thái theo ngày hiện tại */}
      {activeTool === 'syncByDate' && (
        <div className="flex flex-col gap-4">
          {/* Section A: Due to start */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PlayCircle size={15} className="text-emerald-600 shrink-0" />
                <span className="text-[13px] font-bold text-slate-800 truncate">
                  Đến ngày khai giảng (Chưa mở → Đang dạy)
                </span>
              </div>
              <Tag color="green" style={{ margin: 0 }}>
                {dueToStartCandidates.length} lớp
              </Tag>
            </div>

            {dueToStartCandidates.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-slate-500">
                Không có lớp Chưa mở nào đã đến ngày bắt đầu.
              </div>
            ) : (
              <>
                <div className="max-h-[26vh] overflow-y-auto">
                  {dueToStartCandidates.map((cls) => (
                    <ClassPreviewRow
                      key={cls.id}
                      cls={cls}
                      checked={selectedToStartIds.includes(cls.id)}
                      onToggle={(id) => toggleId(setSelectedToStartIds, id)}
                      coursesMap={coursesMap}
                    />
                  ))}
                </div>
                <div className="p-2.5 bg-slate-50 border-t border-slate-100">
                  <Button
                    type="primary"
                    block
                    icon={<PlayCircle size={15} />}
                    disabled={selectedToStartIds.length === 0}
                    loading={submitting}
                    onClick={handleStartDueClasses}
                    style={{ backgroundColor: '#16a34a', borderColor: '#16a34a' }}
                  >
                    Chuyển {selectedToStartIds.length} lớp sang Đang dạy
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* Section B: Overdue today */}
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-3.5 py-2.5 bg-amber-50/80 border-b border-amber-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarCheck2 size={15} className="text-amber-600 shrink-0" />
                <span className="text-[13px] font-bold text-slate-800 truncate">
                  Đã qua ngày kết thúc (Đang dạy → Kết thúc)
                </span>
              </div>
              <Tag color="gold" style={{ margin: 0 }}>
                {overdueTodayCandidates.length} lớp
              </Tag>
            </div>

            {overdueTodayCandidates.length === 0 ? (
              <div className="p-4 text-center text-[12px] text-slate-500">
                Tất cả lớp đã qua ngày kết thúc đều đã được đóng.
              </div>
            ) : (
              <>
                <div className="max-h-[26vh] overflow-y-auto">
                  {overdueTodayCandidates.map((cls) => (
                    <ClassPreviewRow
                      key={cls.id}
                      cls={cls}
                      checked={selectedOverdueIds.includes(cls.id)}
                      onToggle={(id) => toggleId(setSelectedOverdueIds, id)}
                      coursesMap={coursesMap}
                    />
                  ))}
                </div>
                <div className="p-2.5 bg-slate-50 border-t border-slate-100">
                  <Popconfirm
                    title={`Kết thúc ${selectedOverdueIds.length} lớp quá hạn?`}
                    onConfirm={handleCloseOverdueToday}
                    okText="Kết thúc"
                    cancelText="Hủy"
                    disabled={selectedOverdueIds.length === 0}
                  >
                    <Button
                      type="primary"
                      block
                      icon={<CheckCircle2 size={15} />}
                      disabled={selectedOverdueIds.length === 0}
                      loading={submitting}
                    >
                      Kết thúc {selectedOverdueIds.length} lớp quá hạn
                    </Button>
                  </Popconfirm>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TOOL 3: Đổi trạng thái & Lịch công khai hàng loạt */}
      {activeTool === 'bulkEdit' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Segmented
              size="small"
              value={bulkScope}
              onChange={setBulkScope}
              options={[
                { label: `Bộ lọc hiện tại (${filteredClasses.length})`, value: 'filtered' },
                { label: `Tất cả lớp (${classes.length})`, value: 'all' },
              ]}
            />
            {bulkCandidates.length > 0 && (
              <Checkbox
                checked={selectedBulkIds.length === bulkCandidates.length}
                indeterminate={
                  selectedBulkIds.length > 0 && selectedBulkIds.length < bulkCandidates.length
                }
                onChange={(e) =>
                  setSelectedBulkIds(e.target.checked ? bulkCandidates.map((c) => c.id) : [])
                }
              >
                <span className="text-[12px] font-semibold">
                  Đã chọn {selectedBulkIds.length}/{bulkCandidates.length}
                </span>
              </Checkbox>
            )}
          </div>

          {bulkCandidates.length === 0 ? (
            <div className="rounded-xl border border-slate-200/80 py-8">
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có lớp nào trong phạm vi này" />
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 overflow-hidden max-h-[36vh] overflow-y-auto">
                {bulkCandidates.map((cls) => (
                  <ClassPreviewRow
                    key={cls.id}
                    cls={cls}
                    checked={selectedBulkIds.includes(cls.id)}
                    onToggle={(id) => toggleId(setSelectedBulkIds, id)}
                    coursesMap={coursesMap}
                    extraTag={
                      cls.isPublicSchedule === false ? (
                        <Tag style={{ margin: 0, fontSize: 10 }}>Ẩn lịch</Tag>
                      ) : null
                    }
                  />
                ))}
              </div>

              {/* Action 1: Change Status */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col gap-2">
                <Text strong style={{ fontSize: 13 }}>
                  1. Đổi trạng thái hàng loạt
                </Text>
                <div className="flex items-center gap-2">
                  <Select
                    value={bulkTargetStatus}
                    onChange={setBulkTargetStatus}
                    options={CLASS_STATUS_OPTIONS}
                    style={{ flex: 1 }}
                  />
                  <Popconfirm
                    title={`Đổi trạng thái ${selectedBulkIds.length} lớp đã chọn?`}
                    onConfirm={handleBulkStatusUpdate}
                    okText="Áp dụng"
                    cancelText="Hủy"
                    disabled={selectedBulkIds.length === 0}
                  >
                    <Button
                      type="primary"
                      disabled={selectedBulkIds.length === 0}
                      loading={submitting}
                    >
                      Áp dụng ({selectedBulkIds.length})
                    </Button>
                  </Popconfirm>
                </div>
              </div>

              {/* Action 2: Public Schedule Visibility */}
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col gap-2">
                <Text strong style={{ fontSize: 13 }}>
                  2. Công khai lịch đăng ký học sinh
                </Text>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    icon={<Eye size={14} />}
                    disabled={selectedBulkIds.length === 0}
                    loading={submitting}
                    onClick={() => handleBulkPublicSchedule(true)}
                  >
                    Bật công khai ({selectedBulkIds.length})
                  </Button>
                  <Button
                    icon={<EyeOff size={14} />}
                    disabled={selectedBulkIds.length === 0}
                    loading={submitting}
                    onClick={() => handleBulkPublicSchedule(false)}
                  >
                    Ẩn công khai ({selectedBulkIds.length})
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TOOL 4: Nhân bản lớp sang tháng mới */}
      {activeTool === 'cloneMonth' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex flex-col gap-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Tháng nguồn</div>
                <DatePicker
                  picker="month"
                  allowClear={false}
                  format="MM/YYYY"
                  value={sourceMonth}
                  onChange={(val) => {
                    const next = val || dayjs();
                    setSourceMonth(next);
                    setTargetMonth(next.add(1, 'month'));
                  }}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Tạo cho tháng</div>
                <DatePicker
                  picker="month"
                  allowClear={false}
                  format="MM/YYYY"
                  value={targetMonth}
                  onChange={(val) => setTargetMonth(val || dayjs().add(1, 'month'))}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <Checkbox
              checked={keepActiveStudents}
              onChange={(e) => setKeepActiveStudents(e.target.checked)}
            >
              <span className="text-[12px] text-slate-700">
                Giữ danh sách học sinh đang học (tự bỏ học sinh đã ngưng học)
              </span>
            </Checkbox>
          </div>

          {cloneCandidates.length === 0 ? (
            <div className="rounded-xl border border-slate-200/80 py-8">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`Không có lớp nào trong tháng ${(sourceMonth || dayjs()).format('MM/YYYY')}`}
              />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-1">
                <Checkbox
                  checked={selectedCloneIds.length === cloneCandidates.length}
                  indeterminate={
                    selectedCloneIds.length > 0 && selectedCloneIds.length < cloneCandidates.length
                  }
                  onChange={(e) =>
                    setSelectedCloneIds(
                      e.target.checked ? cloneCandidates.map((i) => i.cls.id) : []
                    )
                  }
                >
                  <span className="text-[12px] font-semibold text-slate-700">
                    Chọn nhân bản ({selectedCloneIds.length}/{cloneCandidates.length} lớp)
                  </span>
                </Checkbox>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden max-h-[42vh] overflow-y-auto">
                {cloneCandidates.map(({ cls, nextName, alreadyExists }) => (
                  <ClassPreviewRow
                    key={cls.id}
                    cls={cls}
                    checked={selectedCloneIds.includes(cls.id)}
                    onToggle={(id) => toggleId(setSelectedCloneIds, id)}
                    coursesMap={coursesMap}
                    extraTag={
                      alreadyExists ? (
                        <Tag color="warning" style={{ margin: 0, fontSize: 10 }}>
                          Đã có ở T{targetMonth.month() + 1}
                        </Tag>
                      ) : null
                    }
                    subtitle={`→ ${nextName}`}
                  />
                ))}
              </div>

              <Popconfirm
                title={`Tạo ${selectedCloneIds.length} lớp cho tháng ${(targetMonth || dayjs()).format('MM/YYYY')}?`}
                description="Các lớp mới sẽ có lịch cố định, học phí mặc định và danh sách học sinh tương ứng (chưa ghi nhận đóng tiền)."
                onConfirm={handleCloneClasses}
                okText="Tạo lớp"
                cancelText="Hủy"
                disabled={selectedCloneIds.length === 0}
              >
                <Button
                  type="primary"
                  size="large"
                  block
                  icon={<CopyPlus size={16} />}
                  disabled={selectedCloneIds.length === 0}
                  loading={submitting}
                >
                  Tạo {selectedCloneIds.length} lớp tháng {(targetMonth || dayjs()).format('MM/YYYY')}
                </Button>
              </Popconfirm>
            </>
          )}
        </div>
      )}
    </Drawer>
  );
};

export default ClassesToolsDrawer;
