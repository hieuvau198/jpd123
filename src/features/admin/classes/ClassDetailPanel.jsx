import React, { useEffect, useMemo } from 'react';
import {
  Button,
  Tabs,
  Typography,
  Tag,
  Card,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Popconfirm,
  Switch,
  Tooltip,
} from 'antd';
import {
  BookOpen,
  Trash2,
  Save,
  X,
  Layers,
  Users,
  Calendar,
  Coins,
  Settings2,
  Unlink,
  Copy,
  BarChart3,
  ClipboardList,
} from 'lucide-react';
import dayjs from 'dayjs';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { CLASS_STATUS_CONFIG, CLASS_STATUS_OPTIONS, CLASS_GRADE_OPTIONS } from './classUtils';
import { computeClassTuitionStats, getClassDateRangeLabel } from './courseUtils';
import MonthRangeQuickPicker from './MonthRangeQuickPicker';
import ClassSessionsPanel from './ClassSessionsPanel';
import ClassTuitionPanel from './ClassTuitionPanel';
import ClassStudentsPanel from './ClassStudentsPanel';
import ClassExamAnalyticsPanel from './ClassExamAnalyticsPanel';
import ClassProgressHomeworkPanel from './ClassProgressHomeworkPanel';

const { Text } = Typography;

const ClassDetailPanel = ({
  selectedClass,
  courses = [],
  detailTab,
  onDetailTabChange,
  detailForm,
  subjects = [],
  teachers = [],
  students = [],
  receivers = [],
  defaultSlots = [],
  allSlots = [],
  paymentMethods = [],
  slotRequests = [],
  loading = false,
  embedded = false,
  previousClassForCopy = null,
  copyingStudents = false,
  onCopyStudentsFromPrevious,
  onUnlinkFromCourse,
  onSave,
  onDelete,
  onClose,
  onRefresh,
  onQuickCreateStudent,
}) => {
  const watchedCourseId = Form.useWatch('courseId', detailForm);
  const watchedTuition = Form.useWatch('defaultTuition', detailForm);

  useEffect(() => {
    if (selectedClass) {
      detailForm.setFieldsValue({
        courseId: selectedClass.courseId || undefined,
        name: selectedClass.name,
        grade: selectedClass.grade || 'Tự do',
        status: selectedClass.status || 'upcoming',
        defaultTuition: selectedClass.defaultTuition ?? 0,
        subjectId: selectedClass.subjectId || undefined,
        teacherId: selectedClass.teacherId || undefined,
        studentIds: selectedClass.studentIds || [],
        isPublicSchedule: selectedClass.isPublicSchedule !== false,
        dateRange:
          selectedClass.startDate && selectedClass.endDate
            ? [dayjs(selectedClass.startDate), dayjs(selectedClass.endDate)]
            : undefined,
      });
    }
  }, [selectedClass, detailForm]);

  const linkedCourse = useMemo(() => {
    const cid = watchedCourseId ?? selectedClass?.courseId;
    if (!cid) return null;
    return courses.find((c) => c.id === cid) || null;
  }, [watchedCourseId, selectedClass?.courseId, courses]);

  const teacherObj = useMemo(() => {
    if (!selectedClass?.teacherId) return null;
    return teachers.find((t) => t.id === selectedClass.teacherId) || null;
  }, [selectedClass, teachers]);

  const tuitionStats = useMemo(
    () => (selectedClass ? computeClassTuitionStats(selectedClass) : null),
    [selectedClass]
  );

  if (!selectedClass) return null;

  const statusCfg = CLASS_STATUS_CONFIG[selectedClass.status] || CLASS_STATUS_CONFIG.upcoming;
  const pendingCnt = slotRequests.filter(
    (r) => r.classId === selectedClass.id && r.status === 'pending'
  ).length;
  const studentCount = Array.isArray(selectedClass.studentIds) ? selectedClass.studentIds.length : 0;
  const paidCount = (tuitionStats?.paidCount || 0) + (tuitionStats?.discountedCount || 0);
  const unpaidCount = tuitionStats?.unpaidCount || 0;

  const courseDefaultTuition = Number(linkedCourse?.defaultTuition) || 0;
  const isCustomTuition =
    Boolean(linkedCourse) &&
    courseDefaultTuition > 0 &&
    Number(watchedTuition ?? selectedClass.defaultTuition ?? 0) !== courseDefaultTuition;

  const showCopyFromPreviousBanner =
    embedded &&
    studentCount === 0 &&
    previousClassForCopy &&
    Array.isArray(previousClassForCopy.activeStudentIds) &&
    previousClassForCopy.activeStudentIds.length > 0 &&
    typeof onCopyStudentsFromPrevious === 'function';

  const tabItems = embedded
    ? [
        {
          key: 'students',
          label: (
            <span className="inline-flex items-center gap-1.5">
              <Users size={14} />
              <span>Học sinh ({studentCount})</span>
            </span>
          ),
        },
        {
          key: 'sessions',
          label: (
            <span className="inline-flex items-center gap-1.5">
              <Calendar size={14} />
              <span>{pendingCnt > 0 ? `Lịch học (${pendingCnt})` : 'Lịch học'}</span>
            </span>
          ),
        },
        {
          key: 'analytics',
          label: (
            <span className="inline-flex items-center gap-1.5">
              <BarChart3 size={14} />
              <span>Phân tích đề</span>
            </span>
          ),
        },
        {
          key: 'progress',
          label: (
            <span className="inline-flex items-center gap-1.5">
              <ClipboardList size={14} />
              <span>Tiến độ & BTVN</span>
            </span>
          ),
        },
        {
          key: 'tuition',
          label: (
            <span className="inline-flex items-center gap-1.5">
              <Coins size={14} />
              <span>{unpaidCount > 0 ? `Học phí (${unpaidCount} chưa đóng)` : 'Học phí'}</span>
            </span>
          ),
        },
        {
          key: 'info',
          label: (
            <span className="inline-flex items-center gap-1.5">
              <Settings2 size={14} />
              <span>Thông tin</span>
            </span>
          ),
        },
      ]
    : [
        { key: 'info', label: 'Thông tin' },
        { key: 'students', label: `Học sinh (${studentCount})` },
        {
          key: 'sessions',
          label: pendingCnt > 0 ? `Lịch học (${pendingCnt} yêu cầu)` : 'Lịch học',
        },
        { key: 'analytics', label: 'Phân tích đề' },
        { key: 'progress', label: 'Tiến độ & BTVN' },
        { key: 'tuition', label: 'Học phí' },
      ];

  const innerContent = (
    <>
      {embedded && (
        <div className="mb-3.5">
          {/* Class Title & Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <BookOpen size={17} color="#fa8c16" className="shrink-0" />
              <Text strong style={{ fontSize: 16 }}>
                {selectedClass.name}
              </Text>
              <Tag color={statusCfg.color} style={{ margin: 0 }}>
                {statusCfg.label}
              </Tag>
              {teacherObj && (
                <Tag color="purple" style={{ margin: 0 }}>
                  GV: {teacherObj.name || teacherObj.username}
                </Tag>
              )}
              {isCustomTuition && (
                <Tag color="orange" style={{ margin: 0 }}>
                  Học phí riêng
                </Tag>
              )}
            </div>

            {onUnlinkFromCourse && (
              <Popconfirm
                title="Tách lớp khỏi khóa học?"
                description="Lớp học và toàn bộ dữ liệu học sinh/học phí/lịch học vẫn được giữ nguyên."
                onConfirm={() => onUnlinkFromCourse(selectedClass.id)}
                okText="Tách"
                cancelText="Hủy"
              >
                <Tooltip title="Tách lớp này khỏi khóa học (không xóa lớp)">
                  <Button size="small" type="text" icon={<Unlink size={14} />}>
                    <span className="hidden sm:inline">Tách khỏi khóa</span>
                  </Button>
                </Tooltip>
              </Popconfirm>
            )}
          </div>

          {/* Compact 2x2 / 4-col Class Snapshot Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="px-2.5 py-2 rounded-lg bg-[#f8fafc] border border-[#f0f0f0]">
              <div className="text-[11px] text-[#8c8c8c]">Sĩ số lớp</div>
              <div className="text-sm font-semibold text-[#1677ff]">{studentCount} học sinh</div>
            </div>
            <div className="px-2.5 py-2 rounded-lg bg-[#f8fafc] border border-[#f0f0f0]">
              <div className="text-[11px] text-[#8c8c8c]">Học phí lớp</div>
              <div className="text-sm font-semibold text-[#1f1f1f]">
                {formatCurrency(selectedClass.defaultTuition)}
              </div>
            </div>
            <div className="px-2.5 py-2 rounded-lg bg-[#f6ffed] border border-[#d9f7be]">
              <div className="text-[11px] text-[#52c41a]">Đã thu ({paidCount}/{studentCount} HS)</div>
              <div className="text-sm font-semibold text-[#389e0d]">
                {formatCurrency(tuitionStats?.collectedAmount || 0)}
              </div>
            </div>
            <div className="px-2.5 py-2 rounded-lg bg-[#f8fafc] border border-[#f0f0f0]">
              <div className="text-[11px] text-[#8c8c8c]">Thời gian</div>
              <div className="text-xs font-medium text-[#434343] mt-0.5">
                {getClassDateRangeLabel(selectedClass)}
              </div>
            </div>
          </div>
        </div>
      )}

      <Tabs
        activeKey={detailTab}
        onChange={onDetailTabChange}
        size="small"
        items={tabItems}
        style={{ marginBottom: 12 }}
      />

      {detailTab === 'info' && (
        <Form form={detailForm} layout="vertical">
          {courses.length > 0 && (
            <Form.Item
              name="courseId"
              label="Thuộc khóa học"
              extra="Có thể gắn vào khóa học, đổi sang khóa khác hoặc để trống làm lớp độc lập"
            >
              <Select
                allowClear
                showSearch
                placeholder="Không gắn khóa học (lớp độc lập)"
                optionFilterProp="label"
                options={courses.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-x-3">
            <Form.Item
              name="name"
              label="Tên lớp học"
              rules={[{ required: true, message: 'Vui lòng nhập tên lớp học' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item
              name="grade"
              label="Khối"
              rules={[{ required: true, message: 'Chọn khối' }]}
            >
              <Select options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))} />
            </Form.Item>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item name="status" label="Trạng thái lớp">
              <Select options={CLASS_STATUS_OPTIONS} />
            </Form.Item>
            <Form.Item
              name="defaultTuition"
              label="Học phí lớp (VNĐ)"
              extra={
                linkedCourse ? (
                  <span style={{ fontSize: 12 }}>
                    Học phí chung khóa: {formatCurrency(courseDefaultTuition)}
                    {isCustomTuition ? ' • Đang dùng học phí riêng' : ''}
                  </span>
                ) : undefined
              }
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
            <Form.Item name="teacherId" label="Giáo viên">
              <Select
                allowClear
                showSearch
                placeholder="Chọn giáo viên"
                optionFilterProp="label"
                options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
              />
            </Form.Item>
          </div>

          <Form.Item
            name="isPublicSchedule"
            label="Công khai lịch học"
            valuePropName="checked"
            extra="Cho phép học sinh ngoài lớp xem lịch học và danh sách học sinh của lớp này"
          >
            <Switch checkedChildren="Công khai" unCheckedChildren="Riêng tư" />
          </Form.Item>

          <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
            <Text strong style={{ fontSize: 13 }}>
              Ngày bắt đầu & Ngày kết thúc
            </Text>
            <MonthRangeQuickPicker
              onSelectRange={(range) => detailForm.setFieldValue('dateRange', range)}
            />
          </div>
          <Form.Item name="dateRange">
            <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>

          <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-[#f0f0f0]">
            <Popconfirm
              title="Xóa lớp học này?"
              onConfirm={onDelete}
              okText="Xóa"
              cancelText="Hủy"
              okButtonProps={{ danger: true }}
            >
              <Button danger icon={<Trash2 size={14} />} loading={loading}>
                Xóa lớp
              </Button>
            </Popconfirm>
            <Button type="primary" icon={<Save size={14} />} onClick={onSave} loading={loading}>
              Lưu thông tin lớp
            </Button>
          </div>
        </Form>
      )}

      {detailTab === 'students' && (
        <div className="flex flex-col gap-3">
          {showCopyFromPreviousBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#e6f4ff] border border-[#91caff] rounded-lg">
              <Text style={{ fontSize: 13, color: '#0958d9' }}>
                Lớp tháng này chưa có học sinh. Chuyển nhanh danh sách đang học từ{' '}
                <strong>{previousClassForCopy.cls.name}</strong>?
              </Text>
              <Button
                size="small"
                type="primary"
                icon={<Copy size={13} />}
                loading={copyingStudents}
                onClick={() =>
                  onCopyStudentsFromPrevious(
                    selectedClass,
                    previousClassForCopy.activeStudentIds,
                    previousClassForCopy.cls.name
                  )
                }
              >
                Chuyển {previousClassForCopy.activeStudentIds.length} HS từ tháng trước
              </Button>
            </div>
          )}

          <ClassStudentsPanel
            selectedClass={selectedClass}
            students={students}
            onRefresh={onRefresh}
            onQuickCreateStudent={onQuickCreateStudent}
          />
        </div>
      )}

      {detailTab === 'sessions' && (
        <ClassSessionsPanel
          selectedClass={selectedClass}
          students={students}
          defaultSlots={defaultSlots}
          allSlots={allSlots}
          slotRequests={slotRequests.filter((r) => r.classId === selectedClass.id)}
          onRefresh={onRefresh}
        />
      )}

      {detailTab === 'analytics' && (
        <ClassExamAnalyticsPanel
          selectedClass={selectedClass}
          students={students}
        />
      )}

      {detailTab === 'progress' && (
        <ClassProgressHomeworkPanel
          selectedClass={selectedClass}
          students={students}
          allSlots={allSlots}
        />
      )}

      {detailTab === 'tuition' && (
        <ClassTuitionPanel
          selectedClass={selectedClass}
          students={students}
          receivers={receivers}
          paymentMethods={paymentMethods}
          onRefresh={onRefresh}
        />
      )}
    </>
  );

  if (embedded) {
    return (
      <Card
        size="small"
        style={{ borderRadius: 12 }}
        styles={{ body: { padding: '14px 12px' } }}
      >
        {innerContent}
      </Card>
    );
  }

  return (
    <Card
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <BookOpen size={18} color="#fa8c16" />
          <span>{selectedClass.name}</span>
          {linkedCourse && (
            <Tag color="orange" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Layers size={11} /> {linkedCourse.name}
            </Tag>
          )}
          <Tag color="geekblue" style={{ margin: 0 }}>{selectedClass.grade || 'Tự do'}</Tag>
          <Tag color={statusCfg.color} style={{ margin: 0 }}>{statusCfg.label}</Tag>
        </div>
      }
      extra={<Button type="text" icon={<X size={16} />} onClick={onClose} />}
      styles={{ body: { padding: 16 } }}
    >
      {innerContent}
    </Card>
  );
};

export default ClassDetailPanel;
