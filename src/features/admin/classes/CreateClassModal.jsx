import React, { useMemo } from 'react';
import { Button, Modal, Form, Input, InputNumber, Select, DatePicker, Switch, Typography, Tag } from 'antd';
import { UserPlus, Layers } from 'lucide-react';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { CLASS_STATUS_OPTIONS, CLASS_GRADE_OPTIONS, doesStudentMatchClassGrade } from './classUtils';
import MonthRangeQuickPicker from './MonthRangeQuickPicker';

const { Text } = Typography;

const CreateClassModal = ({
  open,
  form,
  courses = [],
  lockedCourse = null,
  carriedFromClassName = '',
  subjects = [],
  teachers = [],
  students = [],
  loading = false,
  onOk,
  onCancel,
  onQuickCreateStudent,
}) => {
  const createGrade = Form.useWatch('grade', form);
  const createStudentIds = Form.useWatch('studentIds', form);
  const watchedCourseId = Form.useWatch('courseId', form);
  const watchedTuition = Form.useWatch('defaultTuition', form);

  const selectedCourse = useMemo(() => {
    if (lockedCourse) return lockedCourse;
    if (!watchedCourseId) return null;
    return courses.find((c) => c.id === watchedCourseId) || null;
  }, [lockedCourse, watchedCourseId, courses]);

  const studentOptions = useMemo(() => {
    const selectedSet = new Set(createStudentIds || []);
    return students
      .filter(
        (s) =>
          selectedSet.has(s.id) ||
          (s.status !== 'inactive' && doesStudentMatchClassGrade(s.grade, createGrade))
      )
      .map((s) => ({
        value: s.id,
        label: `${s.name || s.username} (${s.grade || 'N/A'})`,
      }));
  }, [students, createGrade, createStudentIds]);

  const handleCourseSelectChange = (courseId) => {
    if (!courseId) return;
    const course = courses.find((c) => c.id === courseId);
    if (!course) return;
    form.setFieldsValue({
      grade: course.grade || 'Tự do',
      subjectId: course.subjectId || undefined,
      teacherId: course.teacherId || undefined,
      defaultTuition: Number(course.defaultTuition) || 0,
      isPublicSchedule: course.isPublicSchedule !== false,
    });
  };

  const courseDefaultTuition = Number(selectedCourse?.defaultTuition) || 0;
  const isCustomTuition =
    Boolean(selectedCourse) &&
    courseDefaultTuition > 0 &&
    Number(watchedTuition ?? 0) !== courseDefaultTuition;

  return (
    <Modal
      title={
        lockedCourse ? (
          <span className="inline-flex items-center gap-2">
            <Layers size={17} color="#fa8c16" />
            Thêm lớp mới cho khóa: {lockedCourse.name}
          </span>
        ) : (
          'Thêm lớp học mới'
        )
      }
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={loading}
      okText="Tạo lớp"
      cancelText="Hủy"
      width={640}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        {courses.length > 0 && (
          <Form.Item name="courseId" label="Thuộc khóa học">
            <Select
              allowClear={!lockedCourse}
              disabled={Boolean(lockedCourse)}
              showSearch
              placeholder="Không gắn khóa học (lớp độc lập)"
              optionFilterProp="label"
              options={courses.map((c) => ({ value: c.id, label: c.name }))}
              onChange={handleCourseSelectChange}
            />
          </Form.Item>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-x-3">
          <Form.Item
            name="name"
            label="Tên lớp học"
            rules={[{ required: true, message: 'Vui lòng nhập tên lớp học' }]}
          >
            <Input placeholder="VD: Tiếng Anh chính - Tháng 03/2026" />
          </Form.Item>
          <Form.Item name="grade" label="Khối" rules={[{ required: true, message: 'Chọn khối' }]}>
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
              selectedCourse ? (
                <span style={{ fontSize: 12 }}>
                  Học phí chung khóa: {formatCurrency(courseDefaultTuition)}
                  {isCustomTuition ? ' • Đang đặt mức riêng cho lớp này' : ''}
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
          <Text strong style={{ fontSize: 14 }}>
            Ngày bắt đầu & Ngày kết thúc
          </Text>
          <MonthRangeQuickPicker
            onSelectRange={(range) => form.setFieldValue('dateRange', range)}
          />
        </div>
        <Form.Item name="dateRange">
          <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
        </Form.Item>

        <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
          <Text strong style={{ fontSize: 14 }}>
            Học sinh của lớp{' '}
            {createGrade && createGrade !== 'Tự do' ? (
              <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                (Đang lọc theo {createGrade})
              </Text>
            ) : null}
          </Text>
          <div className="flex items-center gap-1.5">
            {(createStudentIds || []).length > 0 && (
              <Button
                size="small"
                type="link"
                onClick={() => form.setFieldValue('studentIds', [])}
                style={{ padding: '0 4px' }}
              >
                Bỏ chọn hết
              </Button>
            )}
            <Button size="small" icon={<UserPlus size={13} />} onClick={onQuickCreateStudent}>
              Học sinh mới
            </Button>
          </div>
        </div>

        {carriedFromClassName && (
          <div className="mb-2">
            <Tag color="blue" style={{ margin: 0 }}>
              Đã gợi ý danh sách học sinh đang học từ lớp trước: {carriedFromClassName} (có thể thêm/bớt)
            </Tag>
          </div>
        )}

        <Form.Item name="studentIds">
          <Select
            mode="multiple"
            allowClear
            showSearch
            placeholder="Chọn học sinh..."
            optionFilterProp="label"
            options={studentOptions}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreateClassModal;
