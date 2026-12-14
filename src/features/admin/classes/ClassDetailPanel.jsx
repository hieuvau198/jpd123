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
} from 'antd';
import { BookOpen, Trash2, Save, X, Layers } from 'lucide-react';
import dayjs from 'dayjs';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { CLASS_STATUS_CONFIG, CLASS_STATUS_OPTIONS, CLASS_GRADE_OPTIONS } from './classUtils';
import MonthRangeQuickPicker from './MonthRangeQuickPicker';
import ClassSessionsPanel from './ClassSessionsPanel';
import ClassTuitionPanel from './ClassTuitionPanel';
import ClassStudentsPanel from './ClassStudentsPanel';

const { Text } = Typography;

const ClassDetailPanel = ({
  selectedClass,
  courses = [],
  detailTab,
  onDetailTabChange,
  detailForm,
  subjects,
  teachers,
  students,
  receivers,
  defaultSlots,
  allSlots,
  paymentMethods,
  slotRequests,
  loading,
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

  if (!selectedClass) return null;

  const statusCfg = CLASS_STATUS_CONFIG[selectedClass.status] || CLASS_STATUS_CONFIG.upcoming;
  const pendingCnt = slotRequests.filter(
    (r) => r.classId === selectedClass.id && r.status === 'pending'
  ).length;

  const courseDefaultTuition = Number(linkedCourse?.defaultTuition) || 0;
  const isCustomTuition =
    Boolean(linkedCourse) &&
    courseDefaultTuition > 0 &&
    Number(watchedTuition ?? selectedClass.defaultTuition ?? 0) !== courseDefaultTuition;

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
      <Tabs
        activeKey={detailTab}
        onChange={onDetailTabChange}
        size="small"
        items={[
          { key: 'info', label: 'Thông tin' },
          { key: 'students', label: 'Học sinh' },
          {
            key: 'sessions',
            label: pendingCnt > 0 ? `Lịch học (${pendingCnt} yêu cầu)` : 'Lịch học',
          },
          { key: 'tuition', label: 'Học phí' },
        ]}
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
              Lưu
            </Button>
          </div>
        </Form>
      )}

      {detailTab === 'students' && (
        <ClassStudentsPanel
          selectedClass={selectedClass}
          students={students}
          onRefresh={onRefresh}
          onQuickCreateStudent={onQuickCreateStudent}
        />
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

      {detailTab === 'tuition' && (
        <ClassTuitionPanel
          selectedClass={selectedClass}
          students={students}
          receivers={receivers}
          paymentMethods={paymentMethods}
          onRefresh={onRefresh}
        />
      )}
    </Card>
  );
};

export default ClassDetailPanel;
