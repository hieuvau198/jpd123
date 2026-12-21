import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Tabs,
  Tag,
  Button,
  Select,
  DatePicker,
  Radio,
  Input,
  InputNumber,
  Popconfirm,
  Empty,
  Alert,
  Space,
  Tooltip,
  Typography,
  Form,
  message,
} from 'antd';
import {
  X,
  Phone,
  Copy,
  Edit2,
  History,
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  Coins,
  UserCheck,
  UserPlus,
  Layers,
  Plus,
  Trash2,
  Save,
  BookOpen,
  Share2,
  Power,
  School,
  MapPin,
  KeyRound,
  Map as MapIcon,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import dayjs from 'dayjs';
import gradesData from '@/shared/data/grades.json';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { WEEKDAY_LABELS, getWeekdayIndexMon0 } from '@/shared/utils/dateUtils';
import { saveClass, saveClassTuition } from '@/shared/services/classService';
import {
  getSlotsByStudentId,
  saveSlotAttendanceBatch,
  deleteStudentSlot,
} from '@/shared/services/slotService';
import { updateUser } from '@/shared/services/userService';
import {
  CLASS_STATUS_CONFIG,
  doesStudentMatchClassGrade,
} from '@/features/admin/classes/classUtils';
import {
  TUITION_STATUS_SHORT_CONFIG,
  compareNaturalVi,
  sortClassesChronologically,
  suggestNextClassDefaults,
} from '@/features/admin/classes/courseUtils';
import { TUITION_STATUS_OPTIONS } from '@/features/admin/revenue/tuitionConstants';

const { Text, Title } = Typography;

const ATTENDANCE_STATUS_CONFIG = {
  present: { label: 'Có mặt', color: 'success' },
  absent: { label: 'Vắng', color: 'error' },
  pending: { label: 'Chờ điểm danh', color: 'warning' },
};

const getClassMonthKey = (cls) => {
  if (cls?.startDate && dayjs(cls.startDate).isValid()) {
    return dayjs(cls.startDate).format('YYYY-MM');
  }
  return 'unknown';
};

const formatMonthLabel = (ym) => {
  if (!ym || ym === 'unknown') return 'Chưa đặt tháng';
  const d = dayjs(`${ym}-01`);
  return d.isValid() ? `Tháng ${d.format('MM/YYYY')}` : ym;
};

const pickDefaultSlotForNow = (defaultSlots = []) => {
  if (!defaultSlots || defaultSlots.length === 0) return undefined;
  const nowMin = dayjs().hour() * 60 + dayjs().minute();
  let best = defaultSlots[0];
  let bestDiff = Infinity;
  defaultSlots.forEach((ds) => {
    const [sh, sm] = String(ds.startTime || '0:0').split(':').map(Number);
    const [eh, em] = String(ds.endTime || '0:0').split(':').map(Number);
    const startMin = (sh || 0) * 60 + (sm || 0);
    const endMin = (eh || 0) * 60 + (em || 0);
    if (nowMin >= startMin - 30 && nowMin <= endMin + 30) {
      best = ds;
      bestDiff = -1;
      return;
    }
    const diff = Math.abs(startMin - nowMin);
    if (bestDiff !== -1 && diff < bestDiff) {
      best = ds;
      bestDiff = diff;
    }
  });
  return best?.id;
};

const StudentQuickDetailPanel = ({
  user,
  courses = [],
  classes = [],
  subjects = [],
  teachers = [],
  receivers = [],
  studentsMap = {},
  defaultSlots = [],
  paymentMethods = [],
  roadmaps = [],
  onClose,
  onOpenEditModal,
  onOpenHistoryModal,
  onOpenScheduleModal,
  onRefresh,
}) => {
  const [panelTab, setPanelTab] = useState('tuition');

  // Tuition quick state
  const [tuitionRange, setTuitionRange] = useState('3m'); // '3m' | 'all' | 'unpaid'
  const [quickReceiverId, setQuickReceiverId] = useState(undefined);
  const [quickPaymentMethodId, setQuickPaymentMethodId] = useState(undefined);
  const [editingTuitionClassId, setEditingTuitionClassId] = useState(null);
  const [tuitionDraft, setTuitionDraft] = useState(null);
  const [savingTuitionId, setSavingTuitionId] = useState(null);

  // Attendance quick state
  const [attendanceDate, setAttendanceDate] = useState(() => dayjs());
  const [studentSlots, setStudentSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [quickSlotId, setQuickSlotId] = useState(undefined);
  const [quickClassId, setQuickClassId] = useState(undefined);
  const [quickAttStatus, setQuickAttStatus] = useState('present');
  const [savingAttendance, setSavingAttendance] = useState(false);

  // Course / Monthly Class enrollment state
  const [enrollCourseId, setEnrollCourseId] = useState(undefined);
  const [enrollingClassId, setEnrollingClassId] = useState(null);
  const [creatingMonthKey, setCreatingMonthKey] = useState(null);

  // Individual roadmap assignment state
  const [directRoadmapIds, setDirectRoadmapIds] = useState([]);
  const [savingRoadmaps, setSavingRoadmaps] = useState(false);

  // Quick inline info edit
  const [quickInfoForm] = Form.useForm();
  const [savingInfo, setSavingInfo] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const isStudent = (user?.role || 'Student') === 'Student';

  const coursesMap = useMemo(
    () => Object.fromEntries((courses || []).map((c) => [c.id, c])),
    [courses]
  );
  const classesMap = useMemo(
    () => Object.fromEntries((classes || []).map((c) => [c.id, c])),
    [classes]
  );
  const teachersMap = useMemo(
    () => Object.fromEntries((teachers || []).map((t) => [t.id, t])),
    [teachers]
  );
  const subjectsMap = useMemo(
    () => Object.fromEntries((subjects || []).map((s) => [s.id, s])),
    [subjects]
  );
  const defaultSlotsMap = useMemo(
    () => Object.fromEntries((defaultSlots || []).map((ds) => [ds.id, ds])),
    [defaultSlots]
  );
  const receiversMap = useMemo(
    () => Object.fromEntries((receivers || []).map((r) => [r.id, r])),
    [receivers]
  );
  const paymentMethodsMap = useMemo(
    () => Object.fromEntries((paymentMethods || []).map((m) => [m.id, m])),
    [paymentMethods]
  );
  const activePaymentMethods = useMemo(
    () => (paymentMethods || []).filter((m) => m.isActive !== false),
    [paymentMethods]
  );

  // Load this student's slots on demand
  const loadStudentSlots = async (studentId, force = false) => {
    if (!studentId) {
      setStudentSlots([]);
      return;
    }
    setLoadingSlots(true);
    try {
      const list = await getSlotsByStudentId(studentId, force);
      setStudentSlots(list || []);
    } catch {
      setStudentSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (!user?.id) return;
    setEditingTuitionClassId(null);
    setTuitionDraft(null);
    setEnrollCourseId(undefined);
    setAttendanceDate(dayjs());
    setQuickSlotId(pickDefaultSlotForNow(defaultSlots));
    setQuickAttStatus('present');

    if ((user.role || 'Student') === 'Student') {
      loadStudentSlots(user.id, false);
    } else {
      setStudentSlots([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;
    quickInfoForm.setFieldsValue({
      name: user.name || '',
      username: user.username || '',
      grade: user.grade || gradesData[0],
      status: user.status || 'active',
      phone: user.phone === 'Chưa rõ' ? '' : (user.phone || ''),
      parentPhone: user.parentPhone === 'Chưa rõ' ? '' : (user.parentPhone || ''),
      school: user.school === 'Chưa rõ' ? '' : (user.school || ''),
      address: user.address === 'Chưa rõ' ? '' : (user.address || ''),
      password: user.password || '',
    });
    setDirectRoadmapIds(Array.isArray(user.roadmapIds) ? user.roadmapIds : []);
  }, [user, quickInfoForm]);

  const roadmapsMap = useMemo(
    () => Object.fromEntries((roadmaps || []).map((rm) => [rm.id, rm])),
    [roadmaps]
  );

  const handleSaveDirectRoadmaps = async () => {
    if (!user?.id) return;
    setSavingRoadmaps(true);
    try {
      await updateUser(user.id, {
        roadmapIds: [...new Set((directRoadmapIds || []).filter(Boolean))],
      });
      message.success('Đã cập nhật lộ trình học cá nhân cho học sinh');
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể lưu lộ trình học cá nhân');
    } finally {
      setSavingRoadmaps(false);
    }
  };

  // Enrolled classes for this student (with tuition record resolved)
  const enrolledClasses = useMemo(() => {
    if (!user?.id || !isStudent) return [];
    return (classes || [])
      .filter((cls) => Array.isArray(cls.studentIds) && cls.studentIds.includes(user.id))
      .map((cls) => {
        const rec = (cls.tuitionRecords || {})[user.id] || null;
        const status = rec?.status || 'unpaid';
        const defaultTuition = Number(cls.defaultTuition) || 0;
        const paidAmount =
          status === 'paid'
            ? Number(rec?.paidAmount ?? defaultTuition) || 0
            : status === 'discounted'
              ? Number(rec?.paidAmount ?? 0) || 0
              : 0;
        const unpaidAmount = status === 'unpaid' ? defaultTuition : 0;
        const monthKey = getClassMonthKey(cls);
        return {
          cls,
          course: cls.courseId ? coursesMap[cls.courseId] : null,
          teacher: cls.teacherId ? teachersMap[cls.teacherId] : null,
          monthKey,
          tuitionStatus: status,
          defaultTuition,
          paidAmount,
          unpaidAmount,
          record: rec,
        };
      })
      .sort((a, b) => {
        if (a.monthKey !== b.monthKey) return b.monthKey.localeCompare(a.monthKey);
        return compareNaturalVi(a.cls.name, b.cls.name);
      });
  }, [classes, user?.id, isStudent, coursesMap, teachersMap]);

  // Auto-select default class for quick attendance when student/classes change
  useEffect(() => {
    if (!user?.id || !isStudent) {
      setQuickClassId(undefined);
      return;
    }
    const currentYm = dayjs().format('YYYY-MM');
    const thisMonthEnrolled = enrolledClasses.find(
      (e) => e.monthKey === currentYm && e.cls.status !== 'cancelled'
    );
    const activeEnrolled = enrolledClasses.find((e) => e.cls.status === 'teaching');
    if (thisMonthEnrolled) {
      setQuickClassId(thisMonthEnrolled.cls.id);
    } else if (activeEnrolled) {
      setQuickClassId(activeEnrolled.cls.id);
    } else if (enrolledClasses.length > 0) {
      setQuickClassId(enrolledClasses[0].cls.id);
    } else {
      setQuickClassId(undefined);
    }
  }, [user?.id, isStudent, enrolledClasses.length]);

  // Recent 3 months keys (e.g., current month, -1, -2)
  const recent3MonthKeys = useMemo(() => {
    const now = dayjs().startOf('month');
    return new Set([
      now.format('YYYY-MM'),
      now.subtract(1, 'month').format('YYYY-MM'),
      now.subtract(2, 'month').format('YYYY-MM'),
    ]);
  }, []);

  const currentMonthKey = useMemo(() => dayjs().format('YYYY-MM'), []);

  // Filtered tuition entries grouped by month
  const filteredTuitionEntries = useMemo(() => {
    return enrolledClasses.filter((item) => {
      if (tuitionRange === 'unpaid') return item.tuitionStatus === 'unpaid';
      if (tuitionRange === '3m') {
        return recent3MonthKeys.has(item.monthKey) || item.monthKey === 'unknown';
      }
      return true;
    });
  }, [enrolledClasses, tuitionRange, recent3MonthKeys]);

  const tuitionByMonth = useMemo(() => {
    const groups = new Map();
    filteredTuitionEntries.forEach((item) => {
      if (!groups.has(item.monthKey)) groups.set(item.monthKey, []);
      groups.get(item.monthKey).push(item);
    });
    return Array.from(groups.entries()).map(([monthKey, items]) => {
      const paidCount = items.filter(
        (i) => i.tuitionStatus === 'paid' || i.tuitionStatus === 'discounted'
      ).length;
      const unpaidTotal = items.reduce((sum, i) => sum + i.unpaidAmount, 0);
      const collectedTotal = items.reduce((sum, i) => sum + i.paidAmount, 0);
      return { monthKey, items, paidCount, unpaidTotal, collectedTotal };
    });
  }, [filteredTuitionEntries]);

  // KPI metrics for header
  const kpiStats = useMemo(() => {
    const currentMonthClasses = enrolledClasses.filter((e) => e.monthKey === currentMonthKey);
    const recent3 = enrolledClasses.filter(
      (e) => recent3MonthKeys.has(e.monthKey) || e.monthKey === 'unknown'
    );
    const unpaidRecent3 = recent3.filter((e) => e.tuitionStatus === 'unpaid');
    const unpaidAmountRecent3 = unpaidRecent3.reduce((sum, e) => sum + e.unpaidAmount, 0);
    const unpaidAll = enrolledClasses.filter((e) => e.tuitionStatus === 'unpaid');
    const unpaidAmountAll = unpaidAll.reduce((sum, e) => sum + e.unpaidAmount, 0);

    const todayStr = dayjs().format('YYYY-MM-DD');
    const todaySlots = studentSlots.filter((s) => s.date === todayStr);
    const todayPresent = todaySlots.filter((s) => s.status === 'present').length;

    return {
      currentMonthCount: currentMonthClasses.length,
      unpaidRecent3Count: unpaidRecent3.length,
      unpaidAmountRecent3,
      unpaidAllCount: unpaidAll.length,
      unpaidAmountAll,
      todayTotal: todaySlots.length,
      todayPresent,
    };
  }, [enrolledClasses, currentMonthKey, recent3MonthKeys, studentSlots]);

  // Attendance slots for selected date + recent 14 days
  const selectedDateStr = useMemo(
    () => (attendanceDate && dayjs(attendanceDate).isValid() ? dayjs(attendanceDate).format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD')),
    [attendanceDate]
  );

  const selectedWeekdayLabel = useMemo(
    () => WEEKDAY_LABELS[getWeekdayIndexMon0(dayjs(selectedDateStr))] || '',
    [selectedDateStr]
  );

  const slotsOnSelectedDate = useMemo(() => {
    return studentSlots
      .filter((s) => s.date === selectedDateStr)
      .sort((a, b) => {
        const tA = defaultSlotsMap[a.defaultSlotId]?.startTime || '';
        const tB = defaultSlotsMap[b.defaultSlotId]?.startTime || '';
        return tA.localeCompare(tB);
      });
  }, [studentSlots, selectedDateStr, defaultSlotsMap]);

  const recentAttendanceHistory = useMemo(() => {
    const cutoff = dayjs().subtract(14, 'day').format('YYYY-MM-DD');
    return [...studentSlots]
      .filter((s) => s.date >= cutoff)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 12);
  }, [studentSlots]);

  // Class select options for Quick Attendance (enrolled first, then grade-matching classes)
  const attendanceClassOptions = useMemo(() => {
    if (!user?.id || !isStudent) return [];
    const enrolledIdSet = new Set(enrolledClasses.map((e) => e.cls.id));
    const currentYm = dayjs(selectedDateStr).format('YYYY-MM');

    const activeEnrolled = enrolledClasses
      .filter((e) => e.cls.status !== 'cancelled')
      .sort((a, b) => {
        const aIsCur = a.monthKey === currentYm ? 0 : 1;
        const bIsCur = b.monthKey === currentYm ? 0 : 1;
        if (aIsCur !== bIsCur) return aIsCur - bIsCur;
        return compareNaturalVi(a.cls.name, b.cls.name);
      });

    const otherMatching = (classes || [])
      .filter(
        (c) =>
          !enrolledIdSet.has(c.id) &&
          c.status !== 'cancelled' &&
          (c.status === 'teaching' || getClassMonthKey(c) === currentYm) &&
          doesStudentMatchClassGrade(user.grade, c.grade)
      )
      .sort((a, b) => compareNaturalVi(a.name, b.name));

    const groups = [];
    if (activeEnrolled.length > 0) {
      groups.push({
        label: `Lớp đang theo học (${activeEnrolled.length})`,
        options: activeEnrolled.map((e) => ({
          value: e.cls.id,
          label: `${e.cls.name}${e.monthKey === currentYm ? ' (Tháng này)' : ''}`,
        })),
      });
    }
    if (otherMatching.length > 0) {
      groups.push({
        label: `Lớp khác cùng khối (${otherMatching.length}) — tự động thêm vào lớp`,
        options: otherMatching.map((c) => ({
          value: c.id,
          label: `${c.name} (+Thêm vào lớp)`,
        })),
      });
    }
    groups.push({
      label: 'Khác',
      options: [{ value: '', label: 'Không gắn lớp học' }],
    });
    return groups;
  }, [user?.id, user?.grade, isStudent, enrolledClasses, classes, selectedDateStr]);

  // Courses grouped by grade match for quick enrollment tab
  const courseSelectOptions = useMemo(() => {
    const matching = [];
    const others = [];
    (courses || [])
      .filter((c) => c.status !== 'cancelled')
      .forEach((c) => {
        const t = teachersMap[c.teacherId];
        const opt = {
          value: c.id,
          label: `${c.name}${t ? ` — ${t.name || t.username}` : ''}`,
        };
        if (doesStudentMatchClassGrade(user?.grade, c.grade)) {
          matching.push(opt);
        } else {
          others.push(opt);
        }
      });

    const groups = [];
    if (matching.length > 0) {
      groups.push({
        label: `Phù hợp ${user?.grade || 'khối hiện tại'} (${matching.length})`,
        options: matching,
      });
    }
    if (others.length > 0) {
      groups.push({
        label: `Các khóa học khác (${others.length})`,
        options: others,
      });
    }
    return groups;
  }, [courses, teachersMap, user?.grade]);

  const selectedEnrollCourse = enrollCourseId ? coursesMap[enrollCourseId] : null;

  const selectedCourseClasses = useMemo(() => {
    if (!selectedEnrollCourse) return [];
    return sortClassesChronologically(
      (classes || []).filter((c) => c.courseId === selectedEnrollCourse.id)
    );
  }, [classes, selectedEnrollCourse]);

  // Quick-create month targets for the chosen course (prev month, current month, next month)
  const missingQuickMonths = useMemo(() => {
    if (!selectedEnrollCourse) return [];
    const existingYms = new Set(selectedCourseClasses.map((c) => getClassMonthKey(c)));
    const base = dayjs().startOf('month');
    const candidates = [
      { key: base.subtract(1, 'month').format('YYYY-MM'), label: `Tháng trước (T${base.subtract(1, 'month').month() + 1}/${base.subtract(1, 'month').year()})`, monthDayjs: base.subtract(1, 'month') },
      { key: base.format('YYYY-MM'), label: `Tháng này (T${base.month() + 1}/${base.year()})`, monthDayjs: base },
      { key: base.add(1, 'month').format('YYYY-MM'), label: `Tháng sau (T${base.add(1, 'month').month() + 1}/${base.add(1, 'month').year()})`, monthDayjs: base.add(1, 'month') },
    ];
    return candidates.filter((c) => !existingYms.has(c.key));
  }, [selectedEnrollCourse, selectedCourseClasses]);

  const standaloneClasses = useMemo(
    () =>
      (classes || [])
        .filter((c) => !c.courseId || !coursesMap[c.courseId])
        .sort((a, b) => compareNaturalVi(a.name, b.name)),
    [classes, coursesMap]
  );

  // --- Handlers ---
  const copyText = (text, label = 'Đã sao chép') => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(
      () => message.success(label),
      () => message.warning('Không thể sao chép tự động')
    );
  };

  const handleCopyTuitionNotice = () => {
    const unpaid = enrolledClasses.filter((e) => e.tuitionStatus === 'unpaid');
    if (unpaid.length === 0) {
      message.info('Học sinh này hiện không có khoản học phí chưa đóng');
      return;
    }
    const total = unpaid.reduce((s, e) => s + e.unpaidAmount, 0);
    const lines = [
      `THÔNG BÁO HỌC PHÍ — ${user.name || user.username} (${user.grade || 'N/A'})`,
      ...unpaid.map(
        (e) => `- ${e.cls.name} (${formatMonthLabel(e.monthKey)}): ${formatCurrency(e.unpaidAmount)}`
      ),
      `Tổng cộng cần đóng: ${formatCurrency(total)}`,
    ];
    copyText(lines.join('\n'), 'Đã sao chép thông báo học phí!');
  };

  const handleToggleUserStatus = async () => {
    if (!user?.id) return;
    const nextStatus = user.status === 'inactive' ? 'active' : 'inactive';
    setTogglingStatus(true);
    try {
      await updateUser(user.id, { status: nextStatus });
      message.success(
        nextStatus === 'active' ? 'Đã chuyển sang Đang học' : 'Đã chuyển sang Đã nghỉ'
      );
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể cập nhật trạng thái');
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleQuickPayFull = async (item) => {
    if (!user?.id || !item?.cls?.id) return;
    setSavingTuitionId(item.cls.id);
    try {
      const receiverObj = quickReceiverId ? receiversMap[quickReceiverId] : null;
      const methodObj = quickPaymentMethodId ? paymentMethodsMap[quickPaymentMethodId] : null;
      const nextRecords = {
        ...(item.cls.tuitionRecords || {}),
        [user.id]: {
          status: 'paid',
          paidAmount: item.defaultTuition,
          note: item.record?.note || '',
          paidAt: new Date().toISOString(),
          receiverId: receiverObj?.id || '',
          receiverName: receiverObj ? receiverObj.name || receiverObj.username || '' : '',
          paymentMethodId: methodObj?.id || '',
          paymentMethodName: methodObj?.name || '',
        },
      };
      await saveClassTuition(item.cls.id, nextRecords);
      message.success(`Đã thu đủ ${formatCurrency(item.defaultTuition)} — ${item.cls.name}`);
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể cập nhật học phí');
    } finally {
      setSavingTuitionId(null);
    }
  };

  const openInlineTuitionEdit = (item) => {
    setEditingTuitionClassId(item.cls.id);
    setTuitionDraft({
      status: item.tuitionStatus || 'unpaid',
      paidAmount: item.record?.paidAmount ?? (item.tuitionStatus === 'paid' ? item.defaultTuition : 0),
      note: item.record?.note || '',
      receiverId: item.record?.receiverId || quickReceiverId || '',
      paymentMethodId: item.record?.paymentMethodId || quickPaymentMethodId || '',
      paidAt: item.record?.paidAt || null,
    });
  };

  const handleSaveInlineTuition = async (item) => {
    if (!user?.id || !item?.cls?.id || !tuitionDraft) return;
    setSavingTuitionId(item.cls.id);
    try {
      const isPaid = tuitionDraft.status === 'paid' || tuitionDraft.status === 'discounted';
      const receiverObj = tuitionDraft.receiverId ? receiversMap[tuitionDraft.receiverId] : null;
      const methodObj = tuitionDraft.paymentMethodId
        ? paymentMethodsMap[tuitionDraft.paymentMethodId]
        : null;
      const nextRecords = {
        ...(item.cls.tuitionRecords || {}),
        [user.id]: {
          status: tuitionDraft.status,
          paidAmount: isPaid ? Number(tuitionDraft.paidAmount) || 0 : 0,
          note: tuitionDraft.note || '',
          paidAt: isPaid ? tuitionDraft.paidAt || new Date().toISOString() : null,
          receiverId: isPaid ? receiverObj?.id || '' : '',
          receiverName: isPaid ? receiverObj?.name || receiverObj?.username || '' : '',
          paymentMethodId: isPaid ? methodObj?.id || '' : '',
          paymentMethodName: isPaid ? methodObj?.name || '' : '',
        },
      };
      await saveClassTuition(item.cls.id, nextRecords);
      message.success(`Đã lưu học phí — ${item.cls.name}`);
      setEditingTuitionClassId(null);
      setTuitionDraft(null);
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể lưu học phí');
    } finally {
      setSavingTuitionId(null);
    }
  };

  const handleUpdateSlotStatus = async (slotRecord, nextStatus) => {
    if (!slotRecord?.id) return;
    setSavingAttendance(true);
    try {
      await saveSlotAttendanceBatch({
        updates: [{ id: slotRecord.id, status: nextStatus }],
      });
      message.success(`Đã cập nhật: ${ATTENDANCE_STATUS_CONFIG[nextStatus]?.label || nextStatus}`);
      await loadStudentSlots(user.id, true);
    } catch {
      message.error('Không thể cập nhật điểm danh');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleDeleteSlot = async (slotId) => {
    if (!slotId) return;
    setSavingAttendance(true);
    try {
      await deleteStudentSlot(slotId);
      message.success('Đã xóa buổi học khỏi lịch');
      await loadStudentSlots(user.id, true);
    } catch {
      message.error('Không thể xóa buổi học');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleQuickAddAndAttend = async () => {
    if (!user?.id) return;
    if (!quickSlotId) {
      message.warning('Vui lòng chọn khung giờ (ca học)');
      return;
    }
    if (quickClassId === undefined) {
      message.warning('Vui lòng chọn lớp học (hoặc chọn Không gắn lớp học)');
      return;
    }

    setSavingAttendance(true);
    try {
      // Check if student already has a slot in this exact defaultSlotId + date + classId
      const duplicate = slotsOnSelectedDate.find(
        (s) => s.defaultSlotId === quickSlotId && (s.classId || '') === (quickClassId || '')
      );

      // If student is not yet enrolled in the chosen class, auto-enroll them!
      const chosenClass = quickClassId ? classesMap[quickClassId] : null;
      let autoEnrolled = false;
      if (chosenClass && !(chosenClass.studentIds || []).includes(user.id)) {
        const mergedIds = [...new Set([...(chosenClass.studentIds || []), user.id])];
        await saveClass({ ...chosenClass, studentIds: mergedIds });
        autoEnrolled = true;
      }

      if (duplicate) {
        await saveSlotAttendanceBatch({
          updates: [{ id: duplicate.id, status: quickAttStatus }],
        });
        message.success('Đã cập nhật điểm danh cho slot có sẵn!');
      } else {
        await saveSlotAttendanceBatch({
          additions: [
            {
              studentId: user.id,
              studentName: user.name || user.username || '',
              defaultSlotId: quickSlotId,
              classId: quickClassId || '',
              date: selectedDateStr,
              status: quickAttStatus,
            },
          ],
        });
        message.success(
          autoEnrolled
            ? `Đã thêm vào lớp "${chosenClass.name}" và điểm danh thành công!`
            : 'Đã thêm slot và điểm danh thành công!'
        );
      }

      await loadStudentSlots(user.id, true);
      if (autoEnrolled && onRefresh) await onRefresh();
    } catch {
      message.error('Không thể lưu điểm danh nhanh');
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleToggleClassEnrollment = async (cls) => {
    if (!user?.id || !cls?.id) return;
    const isEnrolled = Array.isArray(cls.studentIds) && cls.studentIds.includes(user.id);
    setEnrollingClassId(cls.id);
    try {
      const nextIds = isEnrolled
        ? (cls.studentIds || []).filter((id) => id !== user.id)
        : [...new Set([...(cls.studentIds || []), user.id])];
      await saveClass({ ...cls, studentIds: nextIds });
      message.success(
        isEnrolled
          ? `Đã gỡ khỏi lớp "${cls.name}"`
          : `Đã thêm ${user.name || user.username} vào lớp "${cls.name}"`
      );
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể cập nhật danh sách lớp');
    } finally {
      setEnrollingClassId(null);
    }
  };

  const handleCreateMonthClassAndEnroll = async (monthItem) => {
    if (!selectedEnrollCourse || !user?.id) return;
    setCreatingMonthKey(monthItem.key);
    try {
      const defaults = suggestNextClassDefaults(
        selectedEnrollCourse,
        selectedCourseClasses,
        studentsMap,
        monthItem.monthDayjs
      );
      const startDate = defaults.dateRange?.[0]?.format('YYYY-MM-DD') || '';
      const endDate = defaults.dateRange?.[1]?.format('YYYY-MM-DD') || '';
      const studentIds = [...new Set([...(defaults.studentIds || []), user.id])];

      await saveClass({
        courseId: selectedEnrollCourse.id,
        name: defaults.name,
        grade: defaults.grade,
        status: defaults.status,
        defaultTuition: defaults.defaultTuition,
        subjectId: defaults.subjectId,
        teacherId: defaults.teacherId,
        isPublicSchedule: defaults.isPublicSchedule,
        startDate,
        endDate,
        studentIds,
        tuitionRecords: {},
      });
      message.success(`Đã tạo lớp "${defaults.name}" và thêm học sinh vào lớp!`);
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể tạo lớp tháng mới');
    } finally {
      setCreatingMonthKey(null);
    }
  };

  const handleSaveQuickInfo = async () => {
    if (!user?.id) return;
    try {
      const values = await quickInfoForm.validateFields();
      setSavingInfo(true);
      await updateUser(user.id, {
        name: values.name?.trim() || user.name,
        ...(values.username?.trim() ? { username: values.username.trim() } : {}),
        grade: values.grade || user.grade || 'Khác',
        status: values.status || 'active',
        phone: values.phone?.trim() || 'Chưa rõ',
        parentPhone: values.parentPhone?.trim() || 'Chưa rõ',
        school: values.school?.trim() || 'Chưa rõ',
        address: values.address?.trim() || 'Chưa rõ',
        ...(values.password?.trim() ? { password: values.password.trim() } : {}),
      });
      message.success('Đã cập nhật thông tin học sinh');
      if (onRefresh) await onRefresh();
    } catch (error) {
      if (!error?.errorFields) {
        message.error(error?.message || 'Không thể lưu thông tin');
      }
    } finally {
      setSavingInfo(false);
    }
  };

  if (!user) return null;

  const isInactive = user.status === 'inactive';
  const hasPhone = user.phone && user.phone !== 'Chưa rõ';
  const hasParentPhone = user.parentPhone && user.parentPhone !== 'Chưa rõ';

  // Non-student quick view (Teacher / Admin)
  if (!isStudent) {
    const teacherCourses = courses.filter((c) => c.teacherId === user.id);
    const teacherActiveClasses = classes.filter(
      (c) => c.teacherId === user.id && c.status === 'teaching'
    );
    const sub = subjectsMap[user.subjectId];
    return (
      <Card
        size="small"
        style={{ borderRadius: 12, borderColor: '#d9d9d9' }}
        title={
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Text strong style={{ fontSize: 16 }}>
                  {user.name || user.username}
                </Text>
                <Tag color={user.role === 'Admin' ? 'geekblue' : 'purple'} style={{ margin: 0 }}>
                  {user.role}
                </Tag>
                {sub && <Tag color="cyan" style={{ margin: 0 }}>{sub.name}</Tag>}
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                @{user.username}
              </Text>
            </div>
            <Button type="text" size="small" icon={<X size={16} />} onClick={onClose} />
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button size="small" icon={<Edit2 size={13} />} onClick={() => onOpenEditModal?.(user)}>
              Chỉnh sửa tài khoản
            </Button>
            {hasPhone && (
              <Button size="small" icon={<Phone size={13} />} href={`tel:${user.phone}`}>
                {user.phone}
              </Button>
            )}
          </div>
          {user.role === 'Teacher' && (
            <>
              <div>
                <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                  Khóa học phụ trách ({teacherCourses.length})
                </Text>
                {teacherCourses.length === 0 ? (
                  <Text type="secondary" style={{ fontSize: 12 }}>Chưa phụ trách khóa nào</Text>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {teacherCourses.map((c) => (
                      <Tag key={c.id} color="orange" style={{ margin: 0 }}>{c.name}</Tag>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                  Lớp đang dạy ({teacherActiveClasses.length})
                </Text>
                {teacherActiveClasses.length === 0 ? (
                  <Text type="secondary" style={{ fontSize: 12 }}>Chưa có lớp đang dạy</Text>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {teacherActiveClasses.map((c) => (
                      <Tag key={c.id} color="blue" style={{ margin: 0 }}>
                        {c.name} ({(c.studentIds || []).length} HS)
                      </Tag>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card
      size="small"
      style={{
        borderRadius: 12,
        borderColor: '#91caff',
        boxShadow: '0 4px 16px rgba(22, 119, 255, 0.08)',
      }}
      styles={{ body: { padding: '12px 14px' } }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Title level={5} style={{ margin: 0, fontSize: 17 }}>
              {user.name || user.username}
            </Title>
            {user.grade && (
              <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                {user.grade}
              </Tag>
            )}
            <Tag color={isInactive ? 'default' : 'success'} style={{ margin: 0, fontSize: 11 }}>
              {isInactive ? 'Đã nghỉ' : 'Đang học'}
            </Tag>
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-1 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">
              <KeyRound size={11} />
              <span>@{user.username}</span>
              {user.password && (
                <span className="text-gray-400">/ {user.password}</span>
              )}
              <Tooltip title="Sao chép tài khoản & mật khẩu">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `Tài khoản: ${user.username}\nMật khẩu: ${user.password || ''}`,
                      'Đã sao chép tài khoản & mật khẩu'
                    )
                  }
                  className="border-0 bg-transparent p-0.5 cursor-pointer text-blue-500 hover:text-blue-700"
                >
                  <Copy size={11} />
                </button>
              </Tooltip>
            </span>
          </div>
        </div>

        <Button
          type="text"
          size="small"
          icon={<X size={17} />}
          onClick={onClose}
          aria-label="Đóng chi tiết"
        />
      </div>

      {/* Contact chips */}
      <div className="flex flex-wrap items-center gap-1.5 mb-3 text-xs">
        {hasPhone ? (
          <a
            href={`tel:${user.phone}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 no-underline"
          >
            <Phone size={11} /> HS: {user.phone}
          </a>
        ) : null}
        {hasParentPhone ? (
          <a
            href={`tel:${user.parentPhone}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 no-underline"
          >
            <Phone size={11} /> PH: {user.parentPhone}
          </a>
        ) : null}
        {user.school && user.school !== 'Chưa rõ' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
            <School size={11} /> {user.school}
          </span>
        )}
        {user.address && user.address !== 'Chưa rõ' && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
            <MapPin size={11} /> {user.address}
          </span>
        )}
      </div>

      {/* Quick KPI Strip (clickable shortcuts to each tab) */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <button
          type="button"
          onClick={() => setPanelTab('enroll')}
          className="text-left p-2 rounded-lg bg-[#f0f7ff] border border-[#d6e4ff] cursor-pointer hover:border-[#69b1ff] transition-colors"
        >
          <div style={{ fontSize: 11, color: '#595959' }}>Lớp tháng {dayjs().month() + 1}</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#1677ff' }}>
            {kpiStats.currentMonthCount} lớp
          </div>
        </button>
        <button
          type="button"
          onClick={() => {
            setPanelTab('tuition');
            if (kpiStats.unpaidAmountRecent3 > 0) setTuitionRange('unpaid');
          }}
          className="text-left p-2 rounded-lg border cursor-pointer transition-colors"
          style={{
            background: kpiStats.unpaidAmountRecent3 > 0 ? '#fffbe6' : '#f6ffed',
            borderColor: kpiStats.unpaidAmountRecent3 > 0 ? '#ffe58f' : '#b7eb8f',
          }}
        >
          <div style={{ fontSize: 11, color: '#595959' }}>Chưa đóng (3T)</div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: kpiStats.unpaidAmountRecent3 > 0 ? '#d46b08' : '#389e0d',
            }}
          >
            {kpiStats.unpaidAmountRecent3 > 0
              ? formatCurrency(kpiStats.unpaidAmountRecent3)
              : 'Đã đủ'}
          </div>
        </button>
        <button
          type="button"
          onClick={() => setPanelTab('attendance')}
          className="text-left p-2 rounded-lg bg-[#f9f0ff] border border-[#efdbff] cursor-pointer hover:border-[#b37feb] transition-colors"
        >
          <div style={{ fontSize: 11, color: '#595959' }}>Hôm nay</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#722ed1' }}>
            {kpiStats.todayPresent}/{kpiStats.todayTotal} ca
          </div>
        </button>
      </div>

      {/* Quick Action Buttons */}
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        <Button
          size="small"
          icon={<Share2 size={12} />}
          onClick={handleCopyTuitionNotice}
          disabled={kpiStats.unpaidAllCount === 0}
        >
          Copy báo phí
        </Button>
        <Button
          size="small"
          icon={<Calendar size={12} />}
          onClick={() => onOpenScheduleModal?.(user)}
        >
          Lịch học
        </Button>
        <Button
          size="small"
          icon={<History size={12} />}
          onClick={() => onOpenHistoryModal?.(user)}
        >
          Bài làm
        </Button>
        <Popconfirm
          title={
            isInactive
              ? 'Chuyển học sinh sang trạng thái Đang học?'
              : 'Đánh dấu học sinh này Đã nghỉ?'
          }
          onConfirm={handleToggleUserStatus}
          okText="Xác nhận"
          cancelText="Hủy"
        >
          <Button
            size="small"
            icon={<Power size={12} />}
            loading={togglingStatus}
            danger={!isInactive}
          >
            {isInactive ? 'Mở lại' : 'Báo nghỉ'}
          </Button>
        </Popconfirm>
        <Button
          size="small"
          icon={<Edit2 size={12} />}
          onClick={() => onOpenEditModal?.(user)}
        >
          Sửa đầy đủ
        </Button>
      </div>

      {/* Main Operations Tabs */}
      <Tabs
        activeKey={panelTab}
        onChange={setPanelTab}
        size="small"
        items={[
          {
            key: 'tuition',
            label: (
              <span className="inline-flex items-center gap-1">
                <Coins size={13} /> Học phí ({enrolledClasses.length})
              </span>
            ),
            children: (
              <div className="flex flex-col gap-2.5">
                {/* Filter + Default Receiver / Method for 1-click Thu đủ */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Radio.Group
                    size="small"
                    value={tuitionRange}
                    onChange={(e) => setTuitionRange(e.target.value)}
                    optionType="button"
                    buttonStyle="solid"
                  >
                    <Radio.Button value="3m">3 tháng gần nhất</Radio.Button>
                    <Radio.Button value="unpaid">
                      Chưa đóng ({kpiStats.unpaidAllCount})
                    </Radio.Button>
                    <Radio.Button value="all">Tất cả</Radio.Button>
                  </Radio.Group>
                </div>

                {/* Compact default receiver & payment method bar for 1-click collection */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-lg bg-[#fafafa] border border-[#f0f0f0]">
                  <Select
                    size="small"
                    allowClear
                    showSearch
                    placeholder="Người thu mặc định..."
                    value={quickReceiverId}
                    onChange={setQuickReceiverId}
                    optionFilterProp="label"
                    options={receivers.map((r) => ({
                      value: r.id,
                      label: r.name || r.username,
                    }))}
                  />
                  <Select
                    size="small"
                    allowClear
                    placeholder="Hình thức thanh toán..."
                    value={quickPaymentMethodId}
                    onChange={setQuickPaymentMethodId}
                    options={activePaymentMethods.map((m) => ({
                      value: m.id,
                      label: m.name,
                    }))}
                  />
                </div>

                {tuitionByMonth.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={
                      tuitionRange === 'unpaid'
                        ? 'Không có khoản học phí nào chưa đóng!'
                        : 'Học sinh chưa có lớp học nào trong khoảng thời gian này.'
                    }
                  >
                    <Button
                      size="small"
                      type="primary"
                      icon={<Plus size={13} />}
                      onClick={() => setPanelTab('enroll')}
                    >
                      Thêm vào khóa / lớp học
                    </Button>
                  </Empty>
                ) : (
                  <div className="flex flex-col gap-3 max-h-[460px] overflow-y-auto pr-0.5">
                    {tuitionByMonth.map((group) => (
                      <div
                        key={group.monthKey}
                        className="border border-[#f0f0f0] rounded-lg overflow-hidden"
                      >
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#fafafa] border-b border-[#f0f0f0]">
                          <Text strong style={{ fontSize: 12 }}>
                            {formatMonthLabel(group.monthKey)}
                          </Text>
                          <div className="flex items-center gap-2 text-xs">
                            <span style={{ color: '#389e0d', fontWeight: 600 }}>
                              {group.paidCount}/{group.items.length} lớp
                            </span>
                            {group.unpaidTotal > 0 ? (
                              <Tag color="warning" style={{ margin: 0, fontSize: 11 }}>
                                Thiếu {formatCurrency(group.unpaidTotal)}
                              </Tag>
                            ) : (
                              <Tag color="success" style={{ margin: 0, fontSize: 11 }}>
                                Đủ
                              </Tag>
                            )}
                          </div>
                        </div>

                        <div className="divide-y divide-[#f5f5f5]">
                          {group.items.map((item) => {
                            const stCfg =
                              TUITION_STATUS_SHORT_CONFIG[item.tuitionStatus] ||
                              TUITION_STATUS_SHORT_CONFIG.unpaid;
                            const isEditingThis = editingTuitionClassId === item.cls.id;
                            const isSavingThis = savingTuitionId === item.cls.id;

                            return (
                              <div key={item.cls.id} className="p-2.5 bg-white">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <Text strong style={{ fontSize: 13 }}>
                                        {item.cls.name}
                                      </Text>
                                      <Tag color={stCfg.color} style={{ margin: 0, fontSize: 11 }}>
                                        {stCfg.label}
                                      </Tag>
                                    </div>
                                    <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                                      {item.teacher && (
                                        <span>GV: {item.teacher.name || item.teacher.username}</span>
                                      )}
                                      {item.tuitionStatus === 'paid' ||
                                      item.tuitionStatus === 'discounted' ? (
                                        <span style={{ color: '#389e0d', fontWeight: 600 }}>
                                          Đã thu: {formatCurrency(item.paidAmount)}
                                        </span>
                                      ) : item.tuitionStatus === 'unpaid' ? (
                                        <span style={{ color: '#d48806', fontWeight: 600 }}>
                                          Cần thu: {formatCurrency(item.defaultTuition)}
                                        </span>
                                      ) : null}
                                      {item.record?.paidAt && (
                                        <span>
                                          Ngày: {dayjs(item.record.paidAt).format('DD/MM/YYYY')}
                                        </span>
                                      )}
                                      {item.record?.receiverName && (
                                        <span>Thu: {item.record.receiverName}</span>
                                      )}
                                    </div>
                                    {item.record?.note && (
                                      <div className="text-xs text-gray-500 italic mt-0.5">
                                        Ghi chú: {item.record.note}
                                      </div>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    {item.tuitionStatus === 'unpaid' && (
                                      <Button
                                        size="small"
                                        type="primary"
                                        loading={isSavingThis}
                                        onClick={() => handleQuickPayFull(item)}
                                        style={{ fontSize: 12 }}
                                      >
                                        Thu đủ
                                      </Button>
                                    )}
                                    <Button
                                      size="small"
                                      onClick={() =>
                                        isEditingThis
                                          ? setEditingTuitionClassId(null)
                                          : openInlineTuitionEdit(item)
                                      }
                                    >
                                      {isEditingThis ? 'Đóng' : 'Sửa'}
                                    </Button>
                                  </div>
                                </div>

                                {isEditingThis && tuitionDraft && (
                                  <div className="mt-2 pt-2 border-t border-dashed border-gray-200 flex flex-col gap-2 bg-[#fafafa] p-2 rounded-md">
                                    <div className="grid grid-cols-2 gap-2">
                                      <Select
                                        size="small"
                                        value={tuitionDraft.status}
                                        options={TUITION_STATUS_OPTIONS}
                                        onChange={(val) =>
                                          setTuitionDraft((prev) => ({
                                            ...prev,
                                            status: val,
                                            paidAmount:
                                              val === 'paid'
                                                ? item.defaultTuition
                                                : val === 'unpaid' || val === 'dropped'
                                                  ? 0
                                                  : prev.paidAmount,
                                          }))
                                        }
                                      />
                                      <InputNumber
                                        size="small"
                                        min={0}
                                        step={50000}
                                        disabled={
                                          tuitionDraft.status === 'unpaid' ||
                                          tuitionDraft.status === 'dropped'
                                        }
                                        value={tuitionDraft.paidAmount}
                                        formatter={(v) =>
                                          `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
                                        }
                                        parser={(v) => v.replace(/,/g, '')}
                                        onChange={(val) =>
                                          setTuitionDraft((prev) => ({
                                            ...prev,
                                            paidAmount: Number(val) || 0,
                                          }))
                                        }
                                        style={{ width: '100%' }}
                                        placeholder="Số tiền đã thu"
                                      />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <Select
                                        size="small"
                                        allowClear
                                        placeholder="Người thu"
                                        value={tuitionDraft.receiverId || undefined}
                                        onChange={(val) =>
                                          setTuitionDraft((prev) => ({
                                            ...prev,
                                            receiverId: val || '',
                                          }))
                                        }
                                        options={receivers.map((r) => ({
                                          value: r.id,
                                          label: r.name || r.username,
                                        }))}
                                      />
                                      <Select
                                        size="small"
                                        allowClear
                                        placeholder="Hình thức"
                                        value={tuitionDraft.paymentMethodId || undefined}
                                        onChange={(val) =>
                                          setTuitionDraft((prev) => ({
                                            ...prev,
                                            paymentMethodId: val || '',
                                          }))
                                        }
                                        options={activePaymentMethods.map((m) => ({
                                          value: m.id,
                                          label: m.name,
                                        }))}
                                      />
                                    </div>
                                    <Input
                                      size="small"
                                      placeholder="Ghi chú học phí..."
                                      value={tuitionDraft.note}
                                      onChange={(e) =>
                                        setTuitionDraft((prev) => ({
                                          ...prev,
                                          note: e.target.value,
                                        }))
                                      }
                                    />
                                    <div className="flex justify-end gap-1.5">
                                      <Button
                                        size="small"
                                        onClick={() => setEditingTuitionClassId(null)}
                                      >
                                        Hủy
                                      </Button>
                                      <Button
                                        size="small"
                                        type="primary"
                                        icon={<Save size={12} />}
                                        loading={isSavingThis}
                                        onClick={() => handleSaveInlineTuition(item)}
                                      >
                                        Lưu học phí
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'attendance',
            label: (
              <span className="inline-flex items-center gap-1">
                <UserCheck size={13} /> Điểm danh
              </span>
            ),
            children: (
              <div className="flex flex-col gap-3">
                {/* Date picker bar */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Text strong style={{ fontSize: 13 }}>
                      Ngày:
                    </Text>
                    <Space.Compact size="small">
                      <Tooltip title="Ngày trước">
                        <Button
                          size="small"
                          icon={<ChevronLeft size={14} />}
                          onClick={() =>
                            setAttendanceDate((prev) =>
                              (prev && dayjs(prev).isValid() ? dayjs(prev) : dayjs()).subtract(1, 'day')
                            )
                          }
                        />
                      </Tooltip>
                      <DatePicker
                        size="small"
                        value={attendanceDate}
                        onChange={(d) => setAttendanceDate(d || dayjs())}
                        format="DD/MM/YYYY"
                        allowClear={false}
                        style={{ width: 112 }}
                      />
                      <Tooltip title="Ngày sau">
                        <Button
                          size="small"
                          icon={<ChevronRight size={14} />}
                          onClick={() =>
                            setAttendanceDate((prev) =>
                              (prev && dayjs(prev).isValid() ? dayjs(prev) : dayjs()).add(1, 'day')
                            )
                          }
                        />
                      </Tooltip>
                    </Space.Compact>
                    <Tag color="blue" style={{ margin: 0, fontWeight: 500 }}>
                      {selectedWeekdayLabel}
                    </Tag>
                  </div>
                  {selectedDateStr !== dayjs().format('YYYY-MM-DD') && (
                    <Button
                      size="small"
                      type="link"
                      onClick={() => setAttendanceDate(dayjs())}
                      style={{ padding: 0 }}
                    >
                      Về hôm nay
                    </Button>
                  )}
                </div>

                {/* Existing slots on selected date */}
                <div className="p-2.5 rounded-lg bg-[#f8fbff] border border-[#e6f4ff]">
                  <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                    Ca học {selectedWeekdayLabel}, {dayjs(selectedDateStr).format('DD/MM/YYYY')} ({slotsOnSelectedDate.length})
                  </Text>
                  {loadingSlots ? (
                    <Text type="secondary" style={{ fontSize: 12 }}>Đang tải lịch học...</Text>
                  ) : slotsOnSelectedDate.length === 0 ? (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Chưa có slot học nào trong ngày này. Dùng form bên dưới để thêm nhanh & điểm danh ngay.
                    </Text>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {slotsOnSelectedDate.map((slot) => {
                        const ds = defaultSlotsMap[slot.defaultSlotId];
                        const clsObj = slot.classId ? classesMap[slot.classId] : null;
                        const st =
                          ATTENDANCE_STATUS_CONFIG[slot.status || 'pending'] ||
                          ATTENDANCE_STATUS_CONFIG.pending;
                        return (
                          <div
                            key={slot.id}
                            className="p-2 rounded-md bg-white border border-[#e6f4ff] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
                                  <Clock size={10} style={{ marginRight: 3, verticalAlign: '-1px' }} />
                                  {ds ? `${ds.startTime}–${ds.endTime}` : 'Ca học'}
                                </Tag>
                                <Text strong style={{ fontSize: 12 }}>
                                  {clsObj ? clsObj.name : 'Không gắn lớp'}
                                </Text>
                                <Tag color={st.color} style={{ margin: 0, fontSize: 11 }}>
                                  {st.label}
                                </Tag>
                              </div>
                            </div>
                            <Space size={4}>
                              <Tooltip title="Có mặt">
                                <Button
                                  size="small"
                                  type={slot.status === 'present' ? 'primary' : 'default'}
                                  icon={<CheckCircle2 size={13} />}
                                  loading={savingAttendance}
                                  onClick={() => handleUpdateSlotStatus(slot, 'present')}
                                >
                                  Có mặt
                                </Button>
                              </Tooltip>
                              <Tooltip title="Vắng">
                                <Button
                                  size="small"
                                  danger={slot.status === 'absent'}
                                  type={slot.status === 'absent' ? 'primary' : 'default'}
                                  icon={<XCircle size={13} />}
                                  loading={savingAttendance}
                                  onClick={() => handleUpdateSlotStatus(slot, 'absent')}
                                >
                                  Vắng
                                </Button>
                              </Tooltip>
                              <Popconfirm
                                title="Xóa slot học này?"
                                onConfirm={() => handleDeleteSlot(slot.id)}
                                okText="Xóa"
                                cancelText="Hủy"
                              >
                                <Button
                                  size="small"
                                  type="text"
                                  danger
                                  icon={<Trash2 size={13} />}
                                />
                              </Popconfirm>
                            </Space>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Add & Attend Immediately Form */}
                <div className="p-2.5 rounded-lg bg-[#f6ffed] border border-[#b7eb8f] flex flex-col gap-2">
                  <Text strong style={{ fontSize: 13, color: '#237804' }}>
                    <UserPlus size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                    Thêm nhanh ca học & điểm danh ngay
                  </Text>

                  <div>
                    <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 3 }}>
                      Khung giờ (ca học):
                    </Text>
                    <Select
                      size="small"
                      placeholder="Chọn ca học..."
                      value={quickSlotId}
                      onChange={setQuickSlotId}
                      style={{ width: '100%' }}
                      options={defaultSlots.map((ds) => ({
                        value: ds.id,
                        label: `${ds.title || `${ds.startTime} - ${ds.endTime}`} (${ds.startTime} - ${ds.endTime})`,
                      }))}
                    />
                  </div>

                  <div>
                    <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 3 }}>
                      Lớp học:
                    </Text>
                    <Select
                      size="small"
                      showSearch
                      placeholder="Chọn lớp học..."
                      value={quickClassId}
                      onChange={setQuickClassId}
                      optionFilterProp="label"
                      style={{ width: '100%' }}
                      options={attendanceClassOptions}
                    />
                    {quickClassId &&
                      classesMap[quickClassId] &&
                      !(classesMap[quickClassId].studentIds || []).includes(user.id) && (
                        <Alert
                          type="info"
                          showIcon
                          style={{ marginTop: 6, padding: '4px 8px', fontSize: 11 }}
                          message={`Học sinh sẽ tự động được thêm vào lớp "${classesMap[quickClassId].name}".`}
                        />
                      )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Radio.Group
                      size="small"
                      value={quickAttStatus}
                      onChange={(e) => setQuickAttStatus(e.target.value)}
                      optionType="button"
                      buttonStyle="solid"
                    >
                      <Radio.Button value="present">Có mặt</Radio.Button>
                      <Radio.Button value="absent">Vắng</Radio.Button>
                      <Radio.Button value="pending">Chờ</Radio.Button>
                    </Radio.Group>
                    <Button
                      size="small"
                      type="primary"
                      icon={<UserCheck size={13} />}
                      loading={savingAttendance}
                      onClick={handleQuickAddAndAttend}
                    >
                      Điểm danh ngay
                    </Button>
                  </div>
                </div>

                {/* Recent 14 days attendance log */}
                {recentAttendanceHistory.length > 0 && (
                  <div>
                    <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                      Lịch sử điểm danh 14 ngày gần nhất ({recentAttendanceHistory.length} buổi):
                    </Text>
                    <div className="flex flex-wrap gap-1.5 max-h-[120px] overflow-y-auto">
                      {recentAttendanceHistory.map((s) => {
                        const ds = defaultSlotsMap[s.defaultSlotId];
                        const clsObj = s.classId ? classesMap[s.classId] : null;
                        const st =
                          ATTENDANCE_STATUS_CONFIG[s.status || 'pending'] ||
                          ATTENDANCE_STATUS_CONFIG.pending;
                        return (
                          <Tag
                            key={s.id}
                            color={st.color}
                            style={{ margin: 0, fontSize: 11, cursor: 'pointer' }}
                            onClick={() => setAttendanceDate(dayjs(s.date))}
                          >
                            {dayjs(s.date).format('DD/MM')}
                            {ds ? ` ${ds.startTime}` : ''}
                            {clsObj ? ` • ${clsObj.name}` : ''}
                          </Tag>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'enroll',
            label: (
              <span className="inline-flex items-center gap-1">
                <Layers size={13} /> Khóa / Lớp
              </span>
            ),
            children: (
              <div className="flex flex-col gap-3">
                {/* Pick a course and toggle monthly classes */}
                <div className="p-2.5 rounded-lg bg-[#fff7e6] border border-[#ffd591] flex flex-col gap-2">
                  <Text strong style={{ fontSize: 13, color: '#ad4e00' }}>
                    <BookOpen size={14} style={{ marginRight: 5, verticalAlign: '-2px' }} />
                    Thêm nhanh vào Khóa học & Lớp theo tháng
                  </Text>
                  <Select
                    showSearch
                    allowClear
                    placeholder="Chọn khóa học (ưu tiên cùng khối ở trên)..."
                    value={enrollCourseId}
                    onChange={setEnrollCourseId}
                    optionFilterProp="label"
                    style={{ width: '100%' }}
                    options={courseSelectOptions}
                  />

                  {selectedEnrollCourse && (
                    <div className="flex flex-col gap-2 mt-1">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Bấm vào từng lớp tháng để <strong>Thêm</strong> hoặc <strong>Gỡ</strong> học sinh ngay:
                      </Text>

                      {selectedCourseClasses.length === 0 ? (
                        <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
                          Khóa học này chưa có lớp theo tháng nào.
                        </Text>
                      ) : (
                        <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto">
                          {selectedCourseClasses.map((cls) => {
                            const isIn =
                              Array.isArray(cls.studentIds) && cls.studentIds.includes(user.id);
                            const stCfg =
                              CLASS_STATUS_CONFIG[cls.status] || CLASS_STATUS_CONFIG.upcoming;
                            const isBusy = enrollingClassId === cls.id;
                            return (
                              <div
                                key={cls.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-white border"
                                style={{
                                  borderColor: isIn ? '#95de64' : '#f0f0f0',
                                }}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <Text strong style={{ fontSize: 12 }}>
                                      {cls.name}
                                    </Text>
                                    <Tag color={stCfg.color} style={{ margin: 0, fontSize: 10 }}>
                                      {stCfg.label}
                                    </Tag>
                                  </div>
                                  <div style={{ fontSize: 11, color: '#8c8c8c' }}>
                                    {formatMonthLabel(getClassMonthKey(cls))} •{' '}
                                    {(cls.studentIds || []).length} HS •{' '}
                                    {formatCurrency(cls.defaultTuition)}
                                  </div>
                                </div>
                                <Button
                                  size="small"
                                  type={isIn ? 'default' : 'primary'}
                                  danger={isIn}
                                  loading={isBusy}
                                  onClick={() => handleToggleClassEnrollment(cls)}
                                >
                                  {isIn ? 'Đã ở trong lớp (Gỡ)' : '+ Thêm vào lớp'}
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {missingQuickMonths.length > 0 && (
                        <div className="pt-1 border-t border-dashed border-[#ffd591]">
                          <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
                            Chưa có lớp cho các tháng này — tạo nhanh & thêm học sinh luôn:
                          </Text>
                          <div className="flex flex-wrap gap-1.5">
                            {missingQuickMonths.map((m) => (
                              <Button
                                key={m.key}
                                size="small"
                                icon={<Plus size={12} />}
                                loading={creatingMonthKey === m.key}
                                onClick={() => handleCreateMonthClassAndEnroll(m)}
                              >
                                Tạo {m.label} & thêm HS
                              </Button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Standalone / unassigned classes quick enroll */}
                {standaloneClasses.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-[#fafafa] border border-[#f0f0f0]">
                    <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                      Lớp lẻ (chưa gắn khóa học)
                    </Text>
                    <div className="flex flex-col gap-1.5">
                      {standaloneClasses.map((cls) => {
                        const isIn =
                          Array.isArray(cls.studentIds) && cls.studentIds.includes(user.id);
                        return (
                          <div
                            key={cls.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white border border-[#f0f0f0]"
                          >
                            <Text style={{ fontSize: 12 }}>{cls.name}</Text>
                            <Button
                              size="small"
                              type={isIn ? 'default' : 'primary'}
                              danger={isIn}
                              loading={enrollingClassId === cls.id}
                              onClick={() => handleToggleClassEnrollment(cls)}
                            >
                              {isIn ? 'Gỡ' : '+ Thêm'}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'roadmaps',
            label: (
              <span className="inline-flex items-center gap-1">
                <MapIcon size={13} /> Lộ trình ({directRoadmapIds.length})
              </span>
            ),
            children: (() => {
              const inheritedMap = {};
              enrolledClasses.forEach(({ course }) => {
                if (!course) return;
                (course.roadmapIds || []).forEach((rid) => {
                  if (!rid) return;
                  if (!inheritedMap[rid]) inheritedMap[rid] = [];
                  if (!inheritedMap[rid].includes(course.name)) {
                    inheritedMap[rid].push(course.name);
                  }
                });
              });
              const inheritedEntries = Object.entries(inheritedMap);

              return (
                <div className="flex flex-col gap-3">
                  <div className="p-2.5 rounded-lg bg-[#fafafa] border border-[#f0f0f0]">
                    <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                      Lộ trình gán riêng cho học sinh này
                    </Text>
                    <Select
                      mode="multiple"
                      allowClear
                      showSearch
                      size="small"
                      style={{ width: '100%' }}
                      placeholder="Chọn lộ trình học cá nhân..."
                      optionFilterProp="label"
                      value={directRoadmapIds}
                      onChange={setDirectRoadmapIds}
                      options={(roadmaps || []).map((rm) => ({
                        value: rm.id,
                        label: `${rm.code ? `[${rm.code}] ` : ''}${rm.title}`,
                      }))}
                    />
                    <div className="flex justify-end mt-2">
                      <Button
                        type="primary"
                        size="small"
                        icon={<Save size={13} />}
                        loading={savingRoadmaps}
                        onClick={handleSaveDirectRoadmaps}
                      >
                        Lưu lộ trình cá nhân
                      </Button>
                    </div>
                  </div>

                  <div>
                    <Text strong style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
                      Lộ trình kế thừa từ khóa học đang tham gia ({inheritedEntries.length})
                    </Text>
                    {inheritedEntries.length === 0 ? (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Chưa có lộ trình nào được kế thừa từ các khóa học của học sinh này.
                      </Text>
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {inheritedEntries.map(([rid, cNames]) => {
                          const rm = roadmapsMap[rid];
                          return (
                            <div
                              key={rid}
                              className="px-2.5 py-2 rounded-lg bg-indigo-50/70 border border-indigo-100 flex flex-wrap items-center justify-between gap-1.5"
                            >
                              <div className="text-xs font-semibold text-indigo-900">
                                {rm?.code ? `[${rm.code}] ` : ''}
                                {rm?.title || rid}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {cNames.map((cn) => (
                                  <Tag key={cn} color="purple" style={{ margin: 0, fontSize: 11 }}>
                                    Khóa: {cn}
                                  </Tag>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })(),
          },
          {
            key: 'info',
            label: (
              <span className="inline-flex items-center gap-1">
                <Edit2 size={13} /> Cập nhật nhanh
              </span>
            ),
            children: (
              <Form form={quickInfoForm} layout="vertical" size="small">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5">
                  <Form.Item
                    name="name"
                    label="Họ và tên"
                    rules={[{ required: true, message: 'Nhập họ tên' }]}
                    style={{ marginBottom: 8 }}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="grade" label="Khối / Lớp" style={{ marginBottom: 8 }}>
                    <Select
                      showSearch
                      options={gradesData.map((g) => ({ value: g, label: g }))}
                    />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5">
                  <Form.Item name="phone" label="SĐT cá nhân" style={{ marginBottom: 8 }}>
                    <Input placeholder="Chưa rõ" />
                  </Form.Item>
                  <Form.Item name="parentPhone" label="SĐT phụ huynh" style={{ marginBottom: 8 }}>
                    <Input placeholder="Chưa rõ" />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5">
                  <Form.Item name="school" label="Trường đang học" style={{ marginBottom: 8 }}>
                    <Input placeholder="Chưa rõ" />
                  </Form.Item>
                  <Form.Item name="address" label="Địa chỉ" style={{ marginBottom: 8 }}>
                    <Input placeholder="Chưa rõ" />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5">
                  <Form.Item
                    name="username"
                    label="Tên đăng nhập"
                    rules={[{ required: true, whitespace: true, message: 'Nhập tên đăng nhập' }]}
                    style={{ marginBottom: 8 }}
                  >
                    <Input />
                  </Form.Item>
                  <Form.Item name="password" label="Mật khẩu" style={{ marginBottom: 8 }}>
                    <Input placeholder="Để trống nếu không đổi" />
                  </Form.Item>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-2.5">
                  <Form.Item name="status" label="Trạng thái" style={{ marginBottom: 8 }}>
                    <Select
                      options={[
                        { value: 'active', label: 'Đang học' },
                        { value: 'inactive', label: 'Đã nghỉ' },
                      ]}
                    />
                  </Form.Item>
                </div>
                <div className="flex justify-end pt-1">
                  <Button
                    type="primary"
                    icon={<Save size={13} />}
                    loading={savingInfo}
                    onClick={handleSaveQuickInfo}
                  >
                    Lưu thông tin
                  </Button>
                </div>
              </Form>
            ),
          },
        ]}
      />
    </Card>
  );
};

export default StudentQuickDetailPanel;
