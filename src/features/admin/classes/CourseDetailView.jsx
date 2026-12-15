import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Tabs,
  Typography,
  Tag,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  DatePicker,
  Popconfirm,
  Segmented,
  Empty,
  Space,
} from 'antd';
import dayjs from 'dayjs';
import {
  ArrowLeft,
  Layers,
  Plus,
  Link2,
  Calendar,
  Users,
  Coins,
  Clock,
  Save,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Settings2,
  RotateCcw,
} from 'lucide-react';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { doesClassMatchMonth } from '@/shared/utils/dateUtils';
import { CLASS_GRADE_OPTIONS } from './classUtils';
import {
  COURSE_STATUS_CONFIG,
  COURSE_STATUS_OPTIONS,
  computeCourseAnalytics,
  findPreviousPopulatedClass,
} from './courseUtils';
import CourseStudentsPanel from './CourseStudentsPanel';
import CoursePeriodicReportPanel from './CoursePeriodicReportPanel';
import ClassDetailPanel from './ClassDetailPanel';

const { Title, Text } = Typography;

const CourseDetailView = ({
  course,
  courses = [],
  courseClasses = [],
  subjects = [],
  teachers = [],
  students = [],
  roadmaps = [],
  receivers = [],
  subjectsMap = {},
  teachersMap = {},
  studentsMap = {},
  defaultSlots = [],
  allSlots = [],
  paymentMethods = [],
  slotRequests = [],
  loading = false,
  classDetailTab = 'students',
  onClassDetailTabChange,
  classDetailForm,
  onSaveClass,
  onDeleteClass,
  onQuickCreateStudentForClass,
  onCopyStudentsFromPrevious,
  onOpenCreateClassForCourse,
  onOpenAssignClassesModal,
  onUnlinkClassFromCourse,
  onSaveCourse,
  onDeleteCourse,
  onBack,
  onRefresh,
}) => {
  const [courseTab, setCourseTab] = useState('monthClass');
  const [activeMonth, setActiveMonth] = useState(() => dayjs().startOf('month'));
  const [selectedMonthClassId, setSelectedMonthClassId] = useState(null);
  const [copyingStudents, setCopyingStudents] = useState(false);
  const [courseForm] = Form.useForm();

  useEffect(() => {
    if (course) {
      courseForm.setFieldsValue({
        name: course.name || '',
        description: course.description || '',
        grade: course.grade || 'Tự do',
        status: course.status || 'teaching',
        defaultTuition: Number(course.defaultTuition) || 0,
        subjectId: course.subjectId || undefined,
        teacherId: course.teacherId || undefined,
        roadmapIds: Array.isArray(course.roadmapIds) ? course.roadmapIds : [],
        isPublicSchedule: course.isPublicSchedule !== false,
        dateRange:
          course.startDate && course.endDate
            ? [dayjs(course.startDate), dayjs(course.endDate)]
            : undefined,
      });
    }
  }, [course, courseForm]);

  const analytics = useMemo(
    () => computeCourseAnalytics(course, courseClasses, studentsMap),
    [course, courseClasses, studentsMap]
  );

  // Match classes belonging to the currently selected month
  const classesInActiveMonth = useMemo(() => {
    const sorted = analytics.sortedClasses || [];
    const exactStartMatches = sorted.filter((cls) => {
      if (!cls?.startDate) return false;
      const d = dayjs(cls.startDate);
      return (
        d.isValid() &&
        d.year() === activeMonth.year() &&
        d.month() === activeMonth.month()
      );
    });
    if (exactStartMatches.length > 0) return exactStartMatches;
    return sorted.filter((cls) => doesClassMatchMonth(cls, activeMonth));
  }, [analytics.sortedClasses, activeMonth]);

  const activeMonthClass = useMemo(() => {
    if (classesInActiveMonth.length === 0) return null;
    if (selectedMonthClassId) {
      const found = classesInActiveMonth.find((c) => c.id === selectedMonthClassId);
      if (found) return found;
    }
    return classesInActiveMonth[0];
  }, [classesInActiveMonth, selectedMonthClassId]);

  const previousClassForCopy = useMemo(() => {
    if (!activeMonthClass) return null;
    return findPreviousPopulatedClass(analytics.sortedClasses, activeMonthClass, studentsMap);
  }, [analytics.sortedClasses, activeMonthClass, studentsMap]);

  // Quick month pills from all classes in this course (deduplicated by YYYY-MM)
  const courseMonthPills = useMemo(() => {
    const seen = new Set();
    const pills = [];
    const now = dayjs();

    (analytics.sortedClasses || []).forEach((cls) => {
      if (!cls?.startDate) return;
      const d = dayjs(cls.startDate);
      if (!d.isValid()) return;
      const ym = d.format('YYYY-MM');
      if (seen.has(ym)) return;
      seen.add(ym);

      const monthClasses = (analytics.sortedClasses || []).filter((c) => {
        if (!c?.startDate) return false;
        const cd = dayjs(c.startDate);
        return cd.isValid() && cd.format('YYYY-MM') === ym;
      });
      const totalStudentsInMonth = monthClasses.reduce(
        (sum, c) => sum + (Array.isArray(c.studentIds) ? c.studentIds.length : 0),
        0
      );

      pills.push({
        ym,
        monthDayjs: d.startOf('month'),
        shortLabel: `T${d.month() + 1}/${String(d.year()).slice(-2)}`,
        isCurrentCalendarMonth: d.year() === now.year() && d.month() === now.month(),
        studentCount: totalStudentsInMonth,
      });
    });

    return pills;
  }, [analytics.sortedClasses]);

  const nearestAvailableMonth = useMemo(() => {
    if (courseMonthPills.length === 0) return null;
    const targetMs = activeMonth.valueOf();
    let best = courseMonthPills[0];
    let bestDiff = Math.abs(best.monthDayjs.valueOf() - targetMs);
    courseMonthPills.forEach((p) => {
      const diff = Math.abs(p.monthDayjs.valueOf() - targetMs);
      if (diff < bestDiff) {
        best = p;
        bestDiff = diff;
      }
    });
    return best;
  }, [courseMonthPills, activeMonth]);

  if (!course) return null;

  const statusCfg = COURSE_STATUS_CONFIG[course.status] || COURSE_STATUS_CONFIG.teaching;
  const subjectObj = subjectsMap[course.subjectId];
  const teacherObj = teachersMap[course.teacherId];

  const isViewingCurrentMonth =
    activeMonth.year() === dayjs().year() && activeMonth.month() === dayjs().month();

  const handleStepMonth = (delta) => {
    setActiveMonth((prev) => prev.add(delta, 'month').startOf('month'));
    setSelectedMonthClassId(null);
  };

  const handlePickMonth = (monthVal) => {
    if (!monthVal) return;
    setActiveMonth(monthVal.startOf('month'));
    setSelectedMonthClassId(null);
  };

  const handleJumpToClass = (classId, targetSubTab = 'tuition') => {
    const found = courseClasses.find((c) => c.id === classId);
    if (!found) return;
    if (found.startDate && dayjs(found.startDate).isValid()) {
      setActiveMonth(dayjs(found.startDate).startOf('month'));
    }
    setSelectedMonthClassId(found.id);
    if (onClassDetailTabChange) onClassDetailTabChange(targetSubTab);
    setCourseTab('monthClass');
  };

  const handleCopyStudentsAction = async (targetCls, studentIds, sourceName) => {
    if (!onCopyStudentsFromPrevious) return;
    setCopyingStudents(true);
    try {
      await onCopyStudentsFromPrevious(targetCls, studentIds, sourceName);
    } finally {
      setCopyingStudents(false);
    }
  };

  const handleSubmitCourseForm = async () => {
    const values = await courseForm.validateFields();
    if (onSaveCourse) {
      await onSaveCourse(course.id, values);
    }
  };

  const kpiCards = [
    {
      title: 'Thời gian hoạt động',
      value: analytics.duration.durationText,
      sub: `${analytics.totals.totalClasses} lớp • ${analytics.duration.rangeText}`,
      icon: Calendar,
      color: '#fa8c16',
      bg: '#fff7e6',
    },
    {
      title: 'Học sinh khóa học',
      value: `${analytics.totals.activeCourseStudentCount} đang học`,
      sub: `Tổng ${analytics.totals.totalUniqueStudents} HS từng học${
        analytics.totals.totalLeftCourseCount > 0
          ? ` • ${analytics.totals.totalLeftCourseCount} đã nghỉ`
          : ''
      }`,
      icon: Users,
      color: '#1677ff',
      bg: '#e6f4ff',
    },
    {
      title: 'Doanh thu đã thu',
      value: formatCurrency(analytics.totals.totalCollected),
      sub: `Học phí chung: ${formatCurrency(course.defaultTuition)}`,
      icon: Coins,
      color: '#52c41a',
      bg: '#f6ffed',
    },
    {
      title: 'Chưa thu dự kiến',
      value: formatCurrency(analytics.totals.totalUnpaid),
      sub: `Hoàn thành thu: ${analytics.totals.collectionRate}% (${analytics.totals.unpaidEntriesCount} lượt chưa đóng)`,
      icon: Clock,
      color: '#d48806',
      bg: '#fffbe6',
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Course Header */}
      <Card
        size="small"
        style={{ borderRadius: 12, borderLeft: '4px solid #fa8c16' }}
        styles={{ body: { padding: '12px 14px' } }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="small" icon={<ArrowLeft size={14} />} onClick={onBack}>
                Khóa học
              </Button>
              <Title
                level={4}
                style={{
                  margin: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 'clamp(17px, 4.2vw, 20px)',
                }}
              >
                <Layers size={18} color="#fa8c16" className="shrink-0" />
                {course.name}
              </Title>
              <Tag color={statusCfg.color} style={{ margin: 0 }}>
                {statusCfg.label}
              </Tag>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Tag color="geekblue" style={{ margin: 0 }}>
                {course.grade || 'Tự do'}
              </Tag>
              {subjectObj && (
                <Tag color="cyan" style={{ margin: 0 }}>
                  {subjectObj.name}
                </Tag>
              )}
              {teacherObj && (
                <Tag color="purple" style={{ margin: 0 }}>
                  GV: {teacherObj.name || teacherObj.username}
                </Tag>
              )}
              <Tag color="gold" style={{ margin: 0 }}>
                Học phí chung: {formatCurrency(course.defaultTuition)}
              </Tag>
              <Tag color="default" style={{ margin: 0 }}>
                {analytics.duration.rangeText} ({analytics.totals.totalClasses} lớp)
              </Tag>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="small"
              type="primary"
              icon={<Plus size={14} />}
              onClick={() =>
                onOpenCreateClassForCourse && onOpenCreateClassForCourse(course, activeMonth)
              }
            >
              Thêm lớp
            </Button>
            <Button
              size="small"
              icon={<Link2 size={14} />}
              onClick={() => onOpenAssignClassesModal && onOpenAssignClassesModal(course)}
            >
              Gắn lớp cũ
            </Button>
          </div>
        </div>
      </Card>

      {/* Main Course Navigation Tabs */}
      <Tabs
        activeKey={courseTab}
        onChange={setCourseTab}
        items={[
          {
            key: 'monthClass',
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} />
                <span>Lớp theo tháng</span>
              </span>
            ),
          },
          {
            key: 'students',
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Users size={14} />
                <span>Học sinh khóa ({analytics.totals.totalUniqueStudents})</span>
              </span>
            ),
          },
          {
            key: 'tuition',
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Coins size={14} />
                <span>Học phí khóa</span>
              </span>
            ),
          },
          {
            key: 'info',
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Settings2 size={14} />
                <span>Thông tin khóa</span>
              </span>
            ),
          },
        ]}
        style={{ marginBottom: 0 }}
      />

      {/* TAB 1 (DEFAULT): MONTHLY CLASS VIEW WITH PREV / NEXT MONTH NAVIGATION */}
      {courseTab === 'monthClass' && (
        <div className="flex flex-col gap-3">
          {/* Month Switcher Bar (Mobile-First Touch Targets) */}
          <div className="p-2.5 sm:p-3 bg-[#fafafa] border border-[#f0f0f0] rounded-xl flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <Button
                onClick={() => handleStepMonth(-1)}
                icon={<ChevronLeft size={16} />}
                className="shrink-0 h-9 sm:h-9 px-2.5 sm:px-3 flex items-center"
              >
                <span className="hidden sm:inline">Tháng trước</span>
              </Button>

              <div className="flex flex-wrap items-center justify-center gap-1.5 min-w-0">
                <DatePicker
                  picker="month"
                  value={activeMonth}
                  onChange={handlePickMonth}
                  allowClear={false}
                  format="[Tháng] MM/YYYY"
                  inputReadOnly
                  className="w-[148px] sm:w-[165px] font-semibold"
                />
                {isViewingCurrentMonth ? (
                  <Tag color="success" style={{ margin: 0 }}>
                    Tháng này
                  </Tag>
                ) : (
                  <Button
                    size="small"
                    type="link"
                    icon={<RotateCcw size={12} />}
                    onClick={() => handlePickMonth(dayjs())}
                    style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    Tháng này
                  </Button>
                )}
              </div>

              <Button
                onClick={() => handleStepMonth(1)}
                className="shrink-0 h-9 sm:h-9 px-2.5 sm:px-3 inline-flex items-center gap-1"
              >
                <span className="hidden sm:inline">Tháng tới</span>
                <ChevronRight size={16} />
              </Button>
            </div>

            {/* Quick Scrollable Month Pills Strip */}
            {courseMonthPills.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {courseMonthPills.map((pill) => {
                  const isActive = pill.ym === activeMonth.format('YYYY-MM');
                  return (
                    <button
                      key={pill.ym}
                      type="button"
                      onClick={() => handlePickMonth(pill.monthDayjs)}
                      className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium border transition cursor-pointer inline-flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#fa8c16] text-white border-[#fa8c16] shadow-xs'
                          : 'bg-white text-[#434343] border-[#e5e7eb] hover:border-[#fa8c16] hover:text-[#fa8c16]'
                      }`}
                    >
                      {pill.isCurrentCalendarMonth && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive ? 'bg-white' : 'bg-[#52c41a]'
                          }`}
                        />
                      )}
                      <span>{pill.shortLabel}</span>
                      {pill.studentCount > 0 && (
                        <span
                          className={`text-[11px] px-1.5 py-0 rounded-full ${
                            isActive
                              ? 'bg-white/25 text-white'
                              : 'bg-[#e6f4ff] text-[#1677ff]'
                          }`}
                        >
                          {pill.studentCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* If multiple classes exist in the same month, allow switching between them */}
            {classesInActiveMonth.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pt-1 border-t border-[#f0f0f0]">
                <Text type="secondary" style={{ fontSize: 12 }} className="shrink-0">
                  Có {classesInActiveMonth.length} lớp trong tháng này:
                </Text>
                <Segmented
                  size="small"
                  value={activeMonthClass?.id}
                  onChange={(val) => setSelectedMonthClassId(val)}
                  options={classesInActiveMonth.map((c) => ({
                    value: c.id,
                    label: c.name,
                  }))}
                />
              </div>
            )}
          </div>

          {/* Active Month Class Workspace OR Empty Month State */}
          {activeMonthClass ? (
            <ClassDetailPanel
              embedded
              selectedClass={activeMonthClass}
              courses={courses}
              detailTab={classDetailTab}
              onDetailTabChange={onClassDetailTabChange}
              detailForm={classDetailForm}
              subjects={subjects}
              teachers={teachers}
              students={students}
              receivers={receivers}
              defaultSlots={defaultSlots}
              allSlots={allSlots}
              paymentMethods={paymentMethods}
              slotRequests={slotRequests}
              loading={loading}
              previousClassForCopy={previousClassForCopy}
              copyingStudents={copyingStudents}
              onCopyStudentsFromPrevious={handleCopyStudentsAction}
              onUnlinkFromCourse={onUnlinkClassFromCourse}
              onSave={() => onSaveClass && onSaveClass(activeMonthClass)}
              onDelete={() => onDeleteClass && onDeleteClass(activeMonthClass)}
              onClose={onBack}
              onRefresh={onRefresh}
              onQuickCreateStudent={() =>
                onQuickCreateStudentForClass && onQuickCreateStudentForClass(activeMonthClass)
              }
            />
          ) : (
            <Card size="small" style={{ borderRadius: 12 }}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  <div className="flex flex-col gap-1">
                    <Text strong>
                      Chưa có lớp học nào trong Tháng {activeMonth.format('MM/YYYY')}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 13 }}>
                      Bạn có thể tạo lớp cho tháng này, gắn lớp có sẵn hoặc bấm nút lùi/tới để xem các tháng khác.
                    </Text>
                  </div>
                }
              >
                <Space wrap className="justify-center">
                  <Button
                    type="primary"
                    icon={<Plus size={14} />}
                    onClick={() =>
                      onOpenCreateClassForCourse &&
                      onOpenCreateClassForCourse(course, activeMonth)
                    }
                  >
                    Tạo lớp Tháng {activeMonth.format('MM/YYYY')}
                  </Button>
                  <Button
                    icon={<Link2 size={14} />}
                    onClick={() => onOpenAssignClassesModal && onOpenAssignClassesModal(course)}
                  >
                    Gắn lớp có sẵn
                  </Button>
                  {nearestAvailableMonth && (
                    <Button onClick={() => handlePickMonth(nearestAvailableMonth.monthDayjs)}>
                      Đến {nearestAvailableMonth.shortLabel} ({nearestAvailableMonth.studentCount} HS)
                    </Button>
                  )}
                </Space>
              </Empty>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: ALL STUDENTS ACROSS THE COURSE */}
      {courseTab === 'students' && (
        <Card size="small" style={{ borderRadius: 12 }}>
          <CourseStudentsPanel
            analytics={analytics}
            onSelectClass={(classId, subTab) => handleJumpToClass(classId, subTab || 'tuition')}
            onRefresh={onRefresh}
          />
        </Card>
      )}

      {/* TAB 3: COURSE-WIDE TUITION & PERIODIC REVENUE */}
      {courseTab === 'tuition' && (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {kpiCards.map((kpi) => {
              const IconComp = kpi.icon;
              return (
                <Card key={kpi.title} size="small" style={{ borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 10,
                        background: kpi.bg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <IconComp size={19} color={kpi.color} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {kpi.title}
                      </Text>
                      <div style={{ fontSize: 17, fontWeight: 700, color: '#1f1f1f', lineHeight: 1.25 }}>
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

          <Card size="small" style={{ borderRadius: 12 }}>
            <CoursePeriodicReportPanel
              course={course}
              analytics={analytics}
              studentsMap={studentsMap}
              onOpenClassTuition={(classId) => handleJumpToClass(classId, 'tuition')}
            />
          </Card>
        </div>
      )}

      {/* TAB 4: COURSE DETAILS & SETTINGS */}
      {courseTab === 'info' && (
        <Card size="small" style={{ borderRadius: 12 }}>
          <Form form={courseForm} layout="vertical" style={{ maxWidth: 680 }}>
            <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-x-3">
              <Form.Item
                name="name"
                label="Tên khóa học"
                rules={[{ required: true, message: 'Vui lòng nhập tên khóa học' }]}
              >
                <Input />
              </Form.Item>
              <Form.Item
                name="grade"
                label="Khối mặc định"
                rules={[{ required: true, message: 'Chọn khối' }]}
              >
                <Select options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))} />
              </Form.Item>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <Form.Item name="status" label="Trạng thái khóa học">
                <Select options={COURSE_STATUS_OPTIONS} />
              </Form.Item>
              <Form.Item
                name="defaultTuition"
                label="Học phí chung mặc định (VNĐ)"
                extra="Mức tham chiếu cho các lớp mới tạo; không tự ghi đè học phí riêng của các lớp cũ."
              >
                <InputNumber
                  min={0}
                  step={50000}
                  formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={(value) => value.replace(/,/g, '')}
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
              <Form.Item name="subjectId" label="Môn học">
                <Select
                  allowClear
                  showSearch
                  placeholder="Chọn môn học"
                  optionFilterProp="label"
                  options={subjects.map((s) => ({ value: s.id, label: s.name }))}
                />
              </Form.Item>
              <Form.Item name="teacherId" label="Giáo viên phụ trách">
                <Select
                  allowClear
                  showSearch
                  placeholder="Chọn giáo viên"
                  optionFilterProp="label"
                  options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
                />
              </Form.Item>
            </div>

            <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
              <Text strong style={{ fontSize: 13 }}>
                Thời gian hoạt động của khóa học
              </Text>
              <Space size={6} wrap>
                <Button
                  size="small"
                  onClick={() => {
                    const now = dayjs();
                    courseForm.setFieldValue('dateRange', [now.startOf('year'), now.endOf('year')]);
                  }}
                >
                  Cả năm {dayjs().year()}
                </Button>
                <Button
                  size="small"
                  onClick={() => {
                    const now = dayjs();
                    courseForm.setFieldValue('dateRange', [now.startOf('month'), now.endOf('year')]);
                  }}
                >
                  Từ tháng này đến hết năm
                </Button>
              </Space>
            </div>
            <Form.Item name="dateRange">
              <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item
              name="isPublicSchedule"
              label="Công khai lịch học mặc định"
              valuePropName="checked"
              extra="Áp dụng làm mặc định khi tạo lớp học mới trong khóa này"
            >
              <Switch checkedChildren="Công khai" unCheckedChildren="Riêng tư" />
            </Form.Item>

            <Form.Item
              name="roadmapIds"
              label="Lộ trình học áp dụng cho khóa học"
              extra="Tất cả học sinh trong các lớp thuộc khóa học này sẽ tự động nhận các lộ trình được chọn."
            >
              <Select
                mode="multiple"
                allowClear
                showSearch
                placeholder="Chọn lộ trình học cho khóa này..."
                optionFilterProp="label"
                options={roadmaps.map((rm) => ({
                  value: rm.id,
                  label: `${rm.code ? `[${rm.code}] ` : ''}${rm.title}`,
                }))}
              />
            </Form.Item>

            <Form.Item name="description" label="Mô tả khóa học">
              <Input.TextArea rows={3} placeholder="Mô tả thông tin chung về khóa học..." />
            </Form.Item>

            <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-[#f0f0f0]">
              <Popconfirm
                title="Xóa khóa học này?"
                description="Các lớp học con sẽ được tách ra thành lớp độc lập và KHÔNG bị xóa dữ liệu."
                onConfirm={() => onDeleteCourse && onDeleteCourse(course.id)}
                okText="Xóa khóa học"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Button danger icon={<Trash2 size={14} />} loading={loading}>
                  Xóa khóa học
                </Button>
              </Popconfirm>
              <Button
                type="primary"
                icon={<Save size={14} />}
                onClick={handleSubmitCourseForm}
                loading={loading}
              >
                Lưu thông tin khóa học
              </Button>
            </div>
          </Form>
        </Card>
      )}
    </div>
  );
};

export default CourseDetailView;
