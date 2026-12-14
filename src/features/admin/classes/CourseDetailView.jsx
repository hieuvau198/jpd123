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
  Tooltip,
  Empty,
  Space,
} from 'antd';
import dayjs from 'dayjs';
import {
  ArrowLeft,
  Layers,
  Plus,
  Link2,
  Unlink,
  Calendar,
  Users,
  Coins,
  Clock,
  Save,
  Trash2,
  UserPlus,
  UserMinus,
  ExternalLink,
} from 'lucide-react';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';
import { CLASS_STATUS_CONFIG, CLASS_GRADE_OPTIONS } from './classUtils';
import {
  COURSE_STATUS_CONFIG,
  COURSE_STATUS_OPTIONS,
  computeCourseAnalytics,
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
  receivers = [],
  subjectsMap = {},
  teachersMap = {},
  studentsMap = {},
  defaultSlots = [],
  allSlots = [],
  paymentMethods = [],
  slotRequests = [],
  loading = false,
  selectedClass = null,
  classDetailTab = 'info',
  onClassDetailTabChange,
  classDetailForm,
  onSelectClass,
  onCloseClass,
  onSaveClass,
  onDeleteClass,
  onQuickCreateStudentForClass,
  onOpenCreateClassForCourse,
  onOpenAssignClassesModal,
  onUnlinkClassFromCourse,
  onSaveCourse,
  onDeleteCourse,
  onBack,
  onRefresh,
}) => {
  const [courseTab, setCourseTab] = useState('classes');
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

  if (!course) return null;

  const statusCfg = COURSE_STATUS_CONFIG[course.status] || COURSE_STATUS_CONFIG.teaching;
  const subjectObj = subjectsMap[course.subjectId];
  const teacherObj = teachersMap[course.teacherId];

  const getStudentName = (id) => studentsMap[id]?.name || studentsMap[id]?.username || id;

  const handleOpenClassById = (classId, targetTab = 'info') => {
    const found = courseClasses.find((c) => c.id === classId);
    if (!found) return;
    if (onClassDetailTabChange) onClassDetailTabChange(targetTab);
    if (onSelectClass) onSelectClass(found);
  };

  const handleSubmitCourseForm = async () => {
    const values = await courseForm.validateFields();
    if (onSaveCourse) {
      await onSaveCourse(course.id, values);
    }
  };

  // When a child class is opened inside this course, show breadcrumb + ClassDetailPanel
  if (selectedClass) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="small"
              icon={<ArrowLeft size={14} />}
              onClick={onCloseClass}
            >
              Quay lại khóa học
            </Button>
            <Tag color="orange" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Layers size={12} /> {course.name}
            </Tag>
            <Text type="secondary">/</Text>
            <Text strong>{selectedClass.name}</Text>
          </div>
          <Button size="small" type="link" onClick={onBack}>
            Danh sách khóa học
          </Button>
        </div>

        <ClassDetailPanel
          selectedClass={selectedClass}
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
          onSave={onSaveClass}
          onDelete={onDeleteClass}
          onClose={onCloseClass}
          onRefresh={onRefresh}
          onQuickCreateStudent={onQuickCreateStudentForClass}
        />
      </div>
    );
  }

  const classColumns = [
    {
      title: 'Đợt / Tên lớp học',
      key: 'name',
      render: (_, period) => {
        const cls = period.cls;
        const pendingReqCnt = slotRequests.filter(
          (r) => r.classId === cls.id && r.status === 'pending'
        ).length;

        return (
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Tag color="blue" style={{ margin: 0 }}>
                Đợt {period.index}
              </Tag>
              <Text strong>{cls.name}</Text>
              {pendingReqCnt > 0 && (
                <Tag color="volcano" style={{ margin: 0, fontSize: 11 }}>
                  {pendingReqCnt} yêu cầu lịch
                </Tag>
              )}
            </div>
            <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>
              {period.dateRangeLabel}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 110,
      render: (_, period) => {
        const st = CLASS_STATUS_CONFIG[period.cls.status] || CLASS_STATUS_CONFIG.upcoming;
        return <Tag color={st.color}>{st.label}</Tag>;
      },
    },
    {
      title: 'Học phí lớp',
      key: 'tuitionFee',
      width: 140,
      render: (_, period) => (
        <div>
          <Text strong>{formatCurrency(period.cls.defaultTuition)}</Text>
          {period.isCustomTuition && (
            <div>
              <Tag color="orange" style={{ margin: 0, fontSize: 11 }}>
                Riêng lớp
              </Tag>
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Sĩ số & Biến động',
      key: 'students',
      render: (_, period) => {
        const newNames = period.newStudentIds.map(getStudentName);
        const leftNames = period.leftStudentIds.map(getStudentName);
        return (
          <div className="flex flex-wrap items-center gap-1">
            <Tag color="blue" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Users size={12} /> {period.allStudentIds.length} HS
            </Tag>
            {newNames.length > 0 && (
              <Tooltip title={`Mới tham gia: ${newNames.join(', ')}`}>
                <Tag color="success" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  <UserPlus size={11} /> +{newNames.length}
                </Tag>
              </Tooltip>
            )}
            {leftNames.length > 0 && (
              <Tooltip title={`Đã nghỉ: ${leftNames.join(', ')}`}>
                <Tag color="error" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  <UserMinus size={11} /> -{leftNames.length}
                </Tag>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: 'Học phí & Doanh thu',
      key: 'revenue',
      align: 'right',
      render: (_, period) => {
        const t = period.tuition;
        const paidTotal = t.paidCount + t.discountedCount;
        return (
          <div>
            <Text strong style={{ color: '#389e0d' }}>
              {formatCurrency(t.collectedAmount)}
            </Text>
            <div style={{ fontSize: 11, color: '#8c8c8c' }}>
              {paidTotal}/{period.allStudentIds.length} HS đã đóng
              {t.unpaidAmount > 0 ? ` • Chưa thu: ${formatCurrency(t.unpaidAmount)}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 120,
      align: 'right',
      render: (_, period) => (
        <Space size={4}>
          <Tooltip title="Mở chi tiết lớp (Học sinh, Lịch học, Học phí)">
            <Button
              size="small"
              type="primary"
              ghost
              icon={<ExternalLink size={13} />}
              onClick={(e) => {
                e.stopPropagation();
                handleOpenClassById(period.classId, 'info');
              }}
            >
              Mở
            </Button>
          </Tooltip>
          <Popconfirm
            title="Tách lớp khỏi khóa học?"
            description="Lớp học và toàn bộ dữ liệu học phí/lịch học vẫn được giữ nguyên."
            onConfirm={(e) => {
              e?.stopPropagation?.();
              onUnlinkClassFromCourse && onUnlinkClassFromCourse(period.classId);
            }}
            onCancel={(e) => e?.stopPropagation?.()}
            okText="Tách"
            cancelText="Hủy"
          >
            <Tooltip title="Tách lớp khỏi khóa này (không xóa lớp)">
              <Button
                size="small"
                type="text"
                icon={<Unlink size={14} />}
                onClick={(e) => e.stopPropagation()}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Top Course Header Card */}
      <Card size="small" style={{ borderRadius: 10 }}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="small" icon={<ArrowLeft size={14} />} onClick={onBack}>
                Danh sách khóa học
              </Button>
              <Title
                level={4}
                style={{
                  margin: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Layers size={20} color="#fa8c16" /> {course.name}
              </Title>
              <Tag color={statusCfg.color} style={{ margin: 0 }}>
                {statusCfg.label}
              </Tag>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Tag color="geekblue" style={{ margin: 0 }}>
                {course.grade || 'Tự do'}
              </Tag>
              <Tag color={subjectObj ? 'cyan' : 'default'} style={{ margin: 0 }}>
                {subjectObj?.name || 'Chưa gắn môn'}
              </Tag>
              <Tag color={teacherObj ? 'purple' : 'default'} style={{ margin: 0 }}>
                GV: {teacherObj?.name || teacherObj?.username || 'Chưa rõ'}
              </Tag>
              <Tag color="gold" style={{ margin: 0 }}>
                Học phí chung: {formatCurrency(course.defaultTuition)}
              </Tag>
            </div>

            {course.description && (
              <Text type="secondary" style={{ fontSize: 13 }}>
                {course.description}
              </Text>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="primary"
              icon={<Plus size={15} />}
              onClick={() => onOpenCreateClassForCourse && onOpenCreateClassForCourse(course)}
            >
              Tạo lớp đợt mới
            </Button>
            <Button
              icon={<Link2 size={15} />}
              onClick={() => onOpenAssignClassesModal && onOpenAssignClassesModal(course)}
            >
              Gắn lớp có sẵn
            </Button>
          </div>
        </div>
      </Card>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map((kpi) => {
          const IconComp = kpi.icon;
          return (
            <Card key={kpi.title} size="small" style={{ borderRadius: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    background: kpi.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconComp size={20} color={kpi.color} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {kpi.title}
                  </Text>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#1f1f1f', lineHeight: 1.25 }}>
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

      {/* Course Inner Tabs */}
      <Card size="small" style={{ borderRadius: 10 }}>
        <Tabs
          activeKey={courseTab}
          onChange={setCourseTab}
          items={[
            {
              key: 'classes',
              label: `Các lớp học (${analytics.periods.length})`,
            },
            {
              key: 'students',
              label: `Học sinh khóa học (${analytics.totals.totalUniqueStudents})`,
            },
            {
              key: 'periodic',
              label: 'Học phí & Doanh thu định kỳ',
            },
            {
              key: 'info',
              label: 'Thông tin khóa học',
            },
          ]}
          style={{ marginBottom: 14 }}
        />

        {courseTab === 'classes' && (
          <div>
            {analytics.periods.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Khóa học chưa có lớp học nào. Hãy tạo lớp đợt đầu tiên hoặc gắn lớp học có sẵn."
              >
                <Space wrap>
                  <Button
                    type="primary"
                    icon={<Plus size={14} />}
                    onClick={() => onOpenCreateClassForCourse && onOpenCreateClassForCourse(course)}
                  >
                    Tạo lớp đợt mới
                  </Button>
                  <Button
                    icon={<Link2 size={14} />}
                    onClick={() => onOpenAssignClassesModal && onOpenAssignClassesModal(course)}
                  >
                    Gắn lớp có sẵn
                  </Button>
                </Space>
              </Empty>
            ) : (
              <AdminResponsiveTable
                dataSource={analytics.periods}
                columns={classColumns}
                rowKey="classId"
                loading={loading}
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
                onRow={(period) => ({
                  onClick: () => handleOpenClassById(period.classId, 'info'),
                  style: { cursor: 'pointer' },
                })}
              />
            )}
          </div>
        )}

        {courseTab === 'students' && (
          <CourseStudentsPanel
            analytics={analytics}
            onSelectClass={handleOpenClassById}
            onRefresh={onRefresh}
          />
        )}

        {courseTab === 'periodic' && (
          <CoursePeriodicReportPanel
            course={course}
            analytics={analytics}
            studentsMap={studentsMap}
            onOpenClassTuition={(classId) => handleOpenClassById(classId, 'tuition')}
          />
        )}

        {courseTab === 'info' && (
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
              <Space size={6}>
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
        )}
      </Card>
    </div>
  );
};

export default CourseDetailView;
