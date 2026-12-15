import dayjs from 'dayjs';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { getTimestampMs } from '@/shared/utils/dateUtils';

export const COURSE_STATUS_CONFIG = {
  upcoming: { label: 'Chưa mở', color: 'default' },
  teaching: { label: 'Đang hoạt động', color: 'success' },
  completed: { label: 'Đã kết thúc', color: 'purple' },
  cancelled: { label: 'Tạm ngưng', color: 'error' },
};

export const COURSE_STATUS_OPTIONS = [
  { value: 'upcoming', label: 'Chưa mở' },
  { value: 'teaching', label: 'Đang hoạt động' },
  { value: 'completed', label: 'Đã kết thúc' },
  { value: 'cancelled', label: 'Tạm ngưng' },
];

export const COURSE_STUDENT_STATUS_CONFIG = {
  new: { label: 'Mới tham gia', color: 'processing' },
  continuing: { label: 'Đang học', color: 'success' },
  left: { label: 'Đã nghỉ', color: 'error' },
};

export const TUITION_STATUS_SHORT_CONFIG = {
  paid: { label: 'Đã đóng', color: 'success' },
  discounted: { label: 'Miễn giảm', color: 'processing' },
  unpaid: { label: 'Chưa đóng', color: 'warning' },
  dropped: { label: 'Ngưng học', color: 'default' },
};

export const compareNaturalVi = (a = '', b = '') =>
  String(a || '').localeCompare(String(b || ''), 'vi', { numeric: true, sensitivity: 'base' });

export const sortClassesChronologically = (classes = []) => {
  return [...(classes || [])].sort((a, b) => {
    const startA = a?.startDate ? dayjs(a.startDate).valueOf() : Number.POSITIVE_INFINITY;
    const startB = b?.startDate ? dayjs(b.startDate).valueOf() : Number.POSITIVE_INFINITY;
    if (startA !== startB) return startA - startB;

    const endA = a?.endDate ? dayjs(a.endDate).valueOf() : Number.POSITIVE_INFINITY;
    const endB = b?.endDate ? dayjs(b.endDate).valueOf() : Number.POSITIVE_INFINITY;
    if (endA !== endB) return endA - endB;

    const tsA = getTimestampMs(a);
    const tsB = getTimestampMs(b);
    if (tsA !== tsB) return tsA - tsB;

    return compareNaturalVi(a?.name, b?.name);
  });
};

export const getClassPeriodLabel = (cls) => {
  const start = cls?.startDate ? dayjs(cls.startDate) : null;
  const end = cls?.endDate ? dayjs(cls.endDate) : null;

  if (start?.isValid()) {
    if (!end?.isValid() || (start.year() === end.year() && start.month() === end.month())) {
      return `Tháng ${start.format('MM/YYYY')}`;
    }
    return `${start.format('MM/YYYY')} – ${end.format('MM/YYYY')}`;
  }
  return cls?.name || 'Chưa đặt ngày';
};

export const getClassDateRangeLabel = (cls) => {
  const start = cls?.startDate ? dayjs(cls.startDate) : null;
  const end = cls?.endDate ? dayjs(cls.endDate) : null;
  if (start?.isValid() && end?.isValid()) {
    return `${start.format('DD/MM/YYYY')} – ${end.format('DD/MM/YYYY')}`;
  }
  if (start?.isValid()) {
    return `Từ ${start.format('DD/MM/YYYY')}`;
  }
  if (end?.isValid()) {
    return `Đến ${end.format('DD/MM/YYYY')}`;
  }
  return 'Chưa có thời gian';
};

export const doesClassMatchCourseGrade = (classGrade, courseGrade) => {
  if (!courseGrade || courseGrade === 'Tự do') return true;
  if (!classGrade) return false;
  if (classGrade === courseGrade) return true;
  const courseNum = courseGrade.match(/\d+/)?.[0];
  const classNum = classGrade.match(/\d+/)?.[0];
  return Boolean(courseNum && classNum && courseNum === classNum);
};

export const computeCourseDuration = (sortedClasses = [], course = null) => {
  let classEarliest = null;
  let classLatest = null;

  (sortedClasses || []).forEach((cls) => {
    const start = cls?.startDate ? dayjs(cls.startDate).startOf('day') : null;
    const end = cls?.endDate ? dayjs(cls.endDate).startOf('day') : start;

    if (start?.isValid()) {
      if (!classEarliest || start.isBefore(classEarliest)) classEarliest = start;
    }
    if (end?.isValid()) {
      if (!classLatest || end.isAfter(classLatest)) classLatest = end;
    }
  });

  const courseStart = course?.startDate ? dayjs(course.startDate).startOf('day') : null;
  const courseEnd = course?.endDate ? dayjs(course.endDate).startOf('day') : null;

  const earliest = courseStart?.isValid() ? courseStart : classEarliest;
  const latest = courseEnd?.isValid() ? courseEnd : classLatest;

  if (!earliest && !latest) {
    return {
      earliestStart: null,
      latestEnd: null,
      totalDays: 0,
      totalMonths: 0,
      rangeText: 'Chưa đặt thời gian',
      durationText: sortedClasses.length > 0 ? `${sortedClasses.length} lớp` : 'Chưa bắt đầu',
    };
  }

  const effectiveStart = earliest || latest;
  const effectiveEnd = latest || earliest;
  const totalDays = Math.max(1, effectiveEnd.diff(effectiveStart, 'day') + 1);

  const monthSpan =
    (effectiveEnd.year() - effectiveStart.year()) * 12 +
    (effectiveEnd.month() - effectiveStart.month()) +
    1;

  let durationText;
  if (totalDays < 28 && monthSpan <= 1) {
    durationText = `${totalDays} ngày`;
  } else if (monthSpan >= 12) {
    const years = Math.floor(monthSpan / 12);
    const remMonths = monthSpan % 12;
    durationText = remMonths > 0 ? `${years} năm ${remMonths} tháng` : `${years} năm`;
  } else {
    durationText = `${monthSpan} tháng`;
  }

  const rangeText = `${effectiveStart.format('DD/MM/YYYY')} – ${effectiveEnd.format('DD/MM/YYYY')}`;

  return {
    earliestStart: effectiveStart.format('YYYY-MM-DD'),
    latestEnd: effectiveEnd.format('YYYY-MM-DD'),
    totalDays,
    totalMonths: monthSpan,
    rangeText,
    durationText,
  };
};

export const computeClassTuitionStats = (cls) => {
  const defaultTuition = Number(cls?.defaultTuition) || 0;
  const records = cls?.tuitionRecords || {};
  const studentIds = Array.isArray(cls?.studentIds) ? cls.studentIds : [];
  const allIds = [...new Set([...studentIds, ...Object.keys(records)])];

  let paidCount = 0;
  let discountedCount = 0;
  let unpaidCount = 0;
  let droppedCount = 0;
  let collectedAmount = 0;
  let unpaidAmount = 0;

  allIds.forEach((studentId) => {
    const rec = records[studentId];
    const status = rec?.status || 'unpaid';
    if (status === 'paid') {
      paidCount += 1;
      collectedAmount += Number(rec?.paidAmount ?? defaultTuition) || 0;
    } else if (status === 'discounted') {
      discountedCount += 1;
      collectedAmount += Number(rec?.paidAmount ?? 0) || 0;
    } else if (status === 'dropped') {
      droppedCount += 1;
    } else {
      unpaidCount += 1;
      unpaidAmount += defaultTuition;
    }
  });

  const billableCount = paidCount + discountedCount + unpaidCount;
  const collectionRate =
    billableCount > 0 ? Math.round(((paidCount + discountedCount) / billableCount) * 100) : 0;

  return {
    totalStudents: studentIds.length,
    totalTracked: allIds.length,
    paidCount,
    discountedCount,
    unpaidCount,
    droppedCount,
    collectedAmount,
    unpaidAmount,
    expectedAmount: collectedAmount + unpaidAmount,
    collectionRate,
  };
};

export const computeCourseAnalytics = (course, courseClasses = [], studentsMap = {}) => {
  const sortedClasses = sortClassesChronologically(courseClasses);
  const duration = computeCourseDuration(sortedClasses, course);
  const courseDefaultTuition = Number(course?.defaultTuition) || 0;

  const periods = [];
  const seenPriorIds = new Set();
  let prevActiveSet = null;

  const studentAggMap = {};

  let totalCollected = 0;
  let totalUnpaid = 0;
  let paidEntriesCount = 0;
  let unpaidEntriesCount = 0;

  sortedClasses.forEach((cls, idx) => {
    const records = cls?.tuitionRecords || {};
    const classStudentIds = Array.isArray(cls?.studentIds) ? cls.studentIds : [];
    const tuition = computeClassTuitionStats(cls);

    totalCollected += tuition.collectedAmount;
    totalUnpaid += tuition.unpaidAmount;
    paidEntriesCount += tuition.paidCount + tuition.discountedCount;
    unpaidEntriesCount += tuition.unpaidCount;

    const droppedInClassIds = [];
    const activeInClassIds = [];

    classStudentIds.forEach((sId) => {
      const recStatus = records[sId]?.status || 'unpaid';
      if (recStatus === 'dropped') {
        droppedInClassIds.push(sId);
      } else {
        activeInClassIds.push(sId);
      }
    });

    const currentMemberSet = new Set(classStudentIds);
    const currentActiveSet = new Set(activeInClassIds);
    const isUnpopulatedFuture = cls.status === 'upcoming' && classStudentIds.length === 0;
    const isEmptyBeforeStart = prevActiveSet === null && classStudentIds.length === 0;

    let newStudentIds = [];
    let returnedStudentIds = [];
    let leftStudentIds = [];
    let continuingStudentIds = [];

    if (isUnpopulatedFuture || isEmptyBeforeStart) {
      continuingStudentIds = [];
      leftStudentIds = [];
    } else if (prevActiveSet === null) {
      // First populated class establishes the student baseline
      continuingStudentIds = [...activeInClassIds];
      leftStudentIds = [...droppedInClassIds];
    } else {
      newStudentIds = activeInClassIds.filter((id) => !prevActiveSet.has(id));
      returnedStudentIds = newStudentIds.filter((id) => seenPriorIds.has(id));
      continuingStudentIds = activeInClassIds.filter((id) => prevActiveSet.has(id));

      const leftFromPrev = [...prevActiveSet].filter((id) => !currentMemberSet.has(id));
      leftStudentIds = [...new Set([...leftFromPrev, ...droppedInClassIds])];
    }

    const periodLabel = getClassPeriodLabel(cls);
    const dateRangeLabel = getClassDateRangeLabel(cls);
    const classTuitionFee = Number(cls?.defaultTuition) || 0;
    const isCustomTuition = courseDefaultTuition > 0 && classTuitionFee !== courseDefaultTuition;

    periods.push({
      cls,
      classId: cls.id,
      index: idx + 1,
      isFirstPeriod: idx === 0,
      isBaselinePeriod: !isUnpopulatedFuture && !isEmptyBeforeStart && prevActiveSet === null,
      isUnpopulatedFuture,
      periodLabel,
      dateRangeLabel,
      tuition,
      isCustomTuition,
      allStudentIds: classStudentIds,
      activeStudentIds: activeInClassIds,
      newStudentIds,
      returnedStudentIds,
      leftStudentIds,
      droppedInClassIds,
      continuingStudentIds,
    });

    // Aggregate student participation across course
    classStudentIds.forEach((studentId) => {
      const rec = records[studentId];
      const tStatus = rec?.status || 'unpaid';
      const paidAmount =
        tStatus === 'paid'
          ? Number(rec?.paidAmount ?? classTuitionFee) || 0
          : tStatus === 'discounted'
            ? Number(rec?.paidAmount ?? 0) || 0
            : 0;

      if (!studentAggMap[studentId]) {
        const stuObj = studentsMap[studentId] || null;
        studentAggMap[studentId] = {
          studentId,
          student: stuObj,
          name: stuObj?.name || stuObj?.username || studentId,
          username: stuObj?.username || '',
          grade: stuObj?.grade || '',
          phone: stuObj?.phone || '',
          userStatus: stuObj?.status || 'active',
          participations: [],
          totalPaid: 0,
          firstClass: cls,
          lastClass: cls,
        };
      }

      studentAggMap[studentId].participations.push({
        classId: cls.id,
        className: cls.name,
        periodLabel,
        tuitionStatus: tStatus,
        paidAmount,
      });
      studentAggMap[studentId].totalPaid += paidAmount;
      studentAggMap[studentId].lastClass = cls;
    });

    if (!isUnpopulatedFuture && !isEmptyBeforeStart) {
      classStudentIds.forEach((id) => seenPriorIds.add(id));
      prevActiveSet = currentActiveSet;
    }
  });

  const populatedPeriods = periods.filter((p) => p.allStudentIds.length > 0);
  const latestPeriod =
    populatedPeriods.length > 0
      ? populatedPeriods[populatedPeriods.length - 1]
      : periods.length > 0
        ? periods[periods.length - 1]
        : null;
  const latestActiveSet = new Set(latestPeriod?.activeStudentIds || []);
  const latestNewSet = new Set(latestPeriod?.newStudentIds || []);

  const statusOrder = { new: 0, continuing: 1, left: 2 };

  const studentRoster = Object.values(studentAggMap)
    .map((entry) => {
      let courseStatus = 'continuing';
      if (!latestPeriod) {
        courseStatus = 'continuing';
      } else if (latestActiveSet.has(entry.studentId)) {
        courseStatus =
          populatedPeriods.length > 1 && latestNewSet.has(entry.studentId) ? 'new' : 'continuing';
      } else {
        courseStatus = 'left';
      }

      return {
        ...entry,
        classCount: entry.participations.length,
        courseStatus,
      };
    })
    .sort((a, b) => {
      const stCmp = (statusOrder[a.courseStatus] ?? 9) - (statusOrder[b.courseStatus] ?? 9);
      if (stCmp !== 0) return stCmp;
      return (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' });
    });

  const activeCourseStudentCount = studentRoster.filter((s) => s.courseStatus !== 'left').length;
  const totalLeftCourseCount = studentRoster.filter((s) => s.courseStatus === 'left').length;
  const billableTotal = paidEntriesCount + unpaidEntriesCount;
  const collectionRate =
    billableTotal > 0 ? Math.round((paidEntriesCount / billableTotal) * 100) : 0;

  return {
    sortedClasses,
    duration,
    periods,
    studentRoster,
    totals: {
      totalClasses: sortedClasses.length,
      totalUniqueStudents: studentRoster.length,
      latestStudentCount: latestPeriod ? latestPeriod.allStudentIds.length : 0,
      activeCourseStudentCount,
      newInLatestCount: latestPeriod ? latestPeriod.newStudentIds.length : 0,
      leftInLatestCount: latestPeriod ? latestPeriod.leftStudentIds.length : 0,
      totalLeftCourseCount,
      totalCollected,
      totalUnpaid,
      paidEntriesCount,
      unpaidEntriesCount,
      collectionRate,
    },
  };
};

export const findPreviousPopulatedClass = (sortedClasses = [], currentClass = null, studentsMap = {}) => {
  if (!Array.isArray(sortedClasses) || sortedClasses.length === 0) return null;

  const currentIdx = currentClass
    ? sortedClasses.findIndex((c) => c.id === currentClass.id)
    : sortedClasses.length;
  const searchEnd = currentIdx >= 0 ? currentIdx : sortedClasses.length;

  for (let i = searchEnd - 1; i >= 0; i -= 1) {
    const candidate = sortedClasses[i];
    if (!Array.isArray(candidate?.studentIds) || candidate.studentIds.length === 0) continue;
    const records = candidate.tuitionRecords || {};
    const activeStudentIds = candidate.studentIds.filter((sId) => {
      if (records[sId]?.status === 'dropped') return false;
      const stu = studentsMap[sId];
      if (stu && stu.status === 'inactive') return false;
      return true;
    });
    if (activeStudentIds.length > 0) {
      return {
        cls: candidate,
        activeStudentIds,
      };
    }
  }
  return null;
};

export const suggestNextClassDefaults = (
  course,
  sortedClasses = [],
  studentsMap = {},
  explicitMonthDayjs = null
) => {
  const latestClass = sortedClasses.length > 0 ? sortedClasses[sortedClasses.length - 1] : null;
  let targetMonth = explicitMonthDayjs && dayjs(explicitMonthDayjs).isValid()
    ? dayjs(explicitMonthDayjs)
    : dayjs();

  if (!explicitMonthDayjs) {
    if (latestClass?.endDate && dayjs(latestClass.endDate).isValid()) {
      targetMonth = dayjs(latestClass.endDate).add(1, 'day');
    } else if (latestClass?.startDate && dayjs(latestClass.startDate).isValid()) {
      targetMonth = dayjs(latestClass.startDate).add(1, 'month');
    }
  }

  const start = targetMonth.startOf('month');
  const end = targetMonth.endOf('month');
  const baseName = `T${start.month() + 1} ${course?.name || 'Lớp học'}`;

  const existingNames = new Set((sortedClasses || []).map((c) => (c.name || '').trim().toLowerCase()));
  let suggestedName = baseName;
  let counter = 2;
  while (existingNames.has(suggestedName.toLowerCase())) {
    suggestedName = `${baseName} (${counter})`;
    counter += 1;
  }

  // Carry over active students from the nearest previous populated class
  const priorPopulated = findPreviousPopulatedClass(sortedClasses, null, studentsMap);
  const carryOverStudentIds = priorPopulated ? priorPopulated.activeStudentIds : [];

  const now = dayjs();
  let defaultStatus = 'upcoming';
  if (end.isBefore(now, 'day')) {
    defaultStatus = 'completed';
  } else if (!start.isAfter(now, 'day') && !end.isBefore(now, 'day')) {
    defaultStatus = 'teaching';
  }

  return {
    name: suggestedName,
    courseId: course?.id || '',
    grade: course?.grade || latestClass?.grade || 'Tự do',
    status: defaultStatus,
    defaultTuition: Number(course?.defaultTuition ?? latestClass?.defaultTuition ?? 0) || 0,
    subjectId: course?.subjectId || latestClass?.subjectId || '',
    teacherId: course?.teacherId || latestClass?.teacherId || '',
    isPublicSchedule: course?.isPublicSchedule !== false,
    dateRange: [start, end],
    studentIds: carryOverStudentIds,
    carriedFromClassName: priorPopulated?.cls?.name || '',
  };
};

export const buildTuitionNoticeText = ({ course, period, studentsMap = {} }) => {
  if (!period?.cls) return '';
  const cls = period.cls;
  const records = cls.tuitionRecords || {};
  const studentIds = Array.isArray(cls.studentIds) ? cls.studentIds : [];
  const defaultTuition = Number(cls.defaultTuition) || 0;

  const unpaidList = [];
  const paidList = [];

  studentIds.forEach((sId) => {
    const rec = records[sId] || { status: 'unpaid' };
    const stu = studentsMap[sId];
    const name = stu?.name || stu?.username || sId;
    if (rec.status === 'paid' || rec.status === 'discounted') {
      const amt = Number(rec.paidAmount ?? (rec.status === 'paid' ? defaultTuition : 0)) || 0;
      paidList.push(`- ${name}: ${formatCurrency(amt)}${rec.status === 'discounted' ? ' (Miễn giảm)' : ''}`);
    } else if (rec.status === 'unpaid') {
      unpaidList.push(`- ${name}: ${formatCurrency(defaultTuition)}`);
    }
  });

  const lines = [
    `THÔNG BÁO HỌC PHÍ — ${course?.name ? `${course.name} | ` : ''}${cls.name}`,
    `Thời gian: ${period.dateRangeLabel}`,
    `Mức học phí: ${formatCurrency(defaultTuition)}`,
    `Tổng hợp: Đã đóng ${period.tuition.paidCount + period.tuition.discountedCount}/${studentIds.length} HS | Đã thu: ${formatCurrency(period.tuition.collectedAmount)} | Chưa thu: ${formatCurrency(period.tuition.unpaidAmount)}`,
  ];

  if (unpaidList.length > 0) {
    lines.push('', `Danh sách chưa đóng (${unpaidList.length} HS):`, ...unpaidList);
  }
  if (paidList.length > 0) {
    lines.push('', `Danh sách đã đóng (${paidList.length} HS):`, ...paidList);
  }

  return lines.join('\n');
};
