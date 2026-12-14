import React, { useMemo } from 'react';
import { Modal, Form, Input, InputNumber, Select, Switch, Typography } from 'antd';
import dayjs from 'dayjs';
import { CLASS_GRADE_OPTIONS } from './classUtils';
import { COURSE_STATUS_OPTIONS } from './courseUtils';

const { Text } = Typography;

const CreateCourseModal = ({
  open,
  form,
  subjects = [],
  teachers = [],
  unassignedClasses = [],
  loading = false,
  onOk,
  onCancel,
}) => {
  const classOptions = useMemo(
    () =>
      unassignedClasses.map((cls) => {
        const rangeText = cls.startDate
          ? ` (${dayjs(cls.startDate).format('MM/YYYY')})`
          : '';
        return {
          value: cls.id,
          label: `${cls.name}${rangeText} — ${(cls.studentIds || []).length} HS`,
        };
      }),
    [unassignedClasses]
  );

  const handleSelectedClassesChange = (selectedIds) => {
    if (!Array.isArray(selectedIds) || selectedIds.length === 0) return;
    const firstClass = unassignedClasses.find((c) => c.id === selectedIds[0]);
    if (!firstClass) return;

    const current = form.getFieldsValue([
      'grade',
      'subjectId',
      'teacherId',
      'defaultTuition',
    ]);

    const patch = {};
    if ((!current.grade || current.grade === 'Tự do') && firstClass.grade) {
      patch.grade = firstClass.grade;
    }
    if (!current.subjectId && firstClass.subjectId) {
      patch.subjectId = firstClass.subjectId;
    }
    if (!current.teacherId && firstClass.teacherId) {
      patch.teacherId = firstClass.teacherId;
    }
    if (!current.defaultTuition && Number(firstClass.defaultTuition) > 0) {
      patch.defaultTuition = Number(firstClass.defaultTuition);
    }

    if (Object.keys(patch).length > 0) {
      form.setFieldsValue(patch);
    }
  };

  return (
    <Modal
      title="Thêm khóa học mới"
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={loading}
      okText="Tạo khóa học"
      cancelText="Hủy"
      width={620}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-x-3">
          <Form.Item
            name="name"
            label="Tên khóa học"
            rules={[{ required: true, message: 'Vui lòng nhập tên khóa học' }]}
          >
            <Input placeholder="VD: Tiếng Anh chính (Khối 9)" />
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
            extra="Các lớp con sẽ dùng mức này, nhưng vẫn có thể đặt học phí riêng."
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

        <Form.Item
          name="isPublicSchedule"
          label="Công khai lịch học mặc định"
          valuePropName="checked"
          extra="Áp dụng làm giá trị mặc định khi tạo lớp học mới trong khóa này"
        >
          <Switch checkedChildren="Công khai" unCheckedChildren="Riêng tư" />
        </Form.Item>

        <Form.Item name="description" label="Mô tả khóa học (không bắt buộc)">
          <Input.TextArea
            rows={2}
            placeholder="Ghi chú nội dung giảng dạy, lộ trình hoặc thông tin chung của khóa..."
          />
        </Form.Item>

        {unassignedClasses.length > 0 && (
          <Form.Item
            name="initialClassIds"
            label={
              <span>
                Gắn các lớp học có sẵn vào khóa này{' '}
                <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                  (Tùy chọn — {unassignedClasses.length} lớp chưa gắn khóa)
                </Text>
              </span>
            }
          >
            <Select
              mode="multiple"
              allowClear
              showSearch
              placeholder="Chọn các lớp học cũ để gom vào khóa học này..."
              optionFilterProp="label"
              options={classOptions}
              onChange={handleSelectedClassesChange}
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
};

export default CreateCourseModal;
