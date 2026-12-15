import React, { useMemo } from 'react';
import {
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  Switch,
  DatePicker,
  Button,
  Space,
  Typography,
} from 'antd';
import dayjs from 'dayjs';
import { CLASS_GRADE_OPTIONS } from './classUtils';
import { COURSE_STATUS_OPTIONS, doesClassMatchCourseGrade } from './courseUtils';

const { Text } = Typography;

const CreateCourseModal = ({
  open,
  form,
  subjects = [],
  teachers = [],
  roadmaps = [],
  unassignedClasses = [],
  loading = false,
  onOk,
  onCancel,
}) => {
  const watchedGrade = Form.useWatch('grade', form);
  const isGradeFiltered = Boolean(watchedGrade && watchedGrade !== 'Tự do');

  const filteredUnassignedClasses = useMemo(
    () =>
      unassignedClasses.filter((cls) => doesClassMatchCourseGrade(cls.grade, watchedGrade)),
    [unassignedClasses, watchedGrade]
  );

  const classOptions = useMemo(
    () =>
      filteredUnassignedClasses.map((cls) => {
        const rangeText = cls.startDate
          ? ` (${dayjs(cls.startDate).format('MM/YYYY')})`
          : '';
        return {
          value: cls.id,
          label: `${cls.name} — ${cls.grade || 'Tự do'}${rangeText} (${(cls.studentIds || []).length} HS)`,
        };
      }),
    [filteredUnassignedClasses]
  );

  const handleGradeChange = (nextGrade) => {
    const selectedIds = form.getFieldValue('initialClassIds') || [];
    if (selectedIds.length === 0) return;
    const validIds = selectedIds.filter((id) => {
      const cls = unassignedClasses.find((c) => c.id === id);
      return cls && doesClassMatchCourseGrade(cls.grade, nextGrade);
    });
    if (validIds.length !== selectedIds.length) {
      form.setFieldValue('initialClassIds', validIds);
    }
  };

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

  const applyFullYearRange = () => {
    const now = dayjs();
    form.setFieldValue('dateRange', [now.startOf('year'), now.endOf('year')]);
  };

  const applyFromNowToYearEnd = () => {
    const now = dayjs();
    form.setFieldValue('dateRange', [now.startOf('month'), now.endOf('year')]);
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
            <Input placeholder="VD: Tiếng Anh 9" />
          </Form.Item>
          <Form.Item
            name="grade"
            label="Khối mặc định"
            rules={[{ required: true, message: 'Chọn khối' }]}
          >
            <Select
              options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
              onChange={handleGradeChange}
            />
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

        <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
          <Text strong style={{ fontSize: 14 }}>
            Thời gian hoạt động của khóa học
          </Text>
          <Space size={6}>
            <Button size="small" onClick={applyFullYearRange}>
              Cả năm {dayjs().year()}
            </Button>
            <Button size="small" onClick={applyFromNowToYearEnd}>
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
          extra="Áp dụng làm giá trị mặc định khi tạo lớp học mới trong khóa này"
        >
          <Switch checkedChildren="Công khai" unCheckedChildren="Riêng tư" />
        </Form.Item>

        <Form.Item
          name="roadmapIds"
          label="Lộ trình học áp dụng (không bắt buộc)"
          extra="Học sinh trong các lớp thuộc khóa học này sẽ tự động thấy lộ trình được gán."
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
                  (
                  {isGradeFiltered
                    ? `Đang lọc theo ${watchedGrade} — ${filteredUnassignedClasses.length} lớp`
                    : `${filteredUnassignedClasses.length} lớp chưa gắn khóa`}
                  )
                </Text>
              </span>
            }
          >
            <Select
              mode="multiple"
              allowClear
              showSearch
              placeholder={
                filteredUnassignedClasses.length > 0
                  ? isGradeFiltered
                    ? `Chọn các lớp thuộc ${watchedGrade} để gom vào khóa...`
                    : 'Chọn các lớp học cũ để gom vào khóa học này...'
                  : `Không có lớp chưa gắn khóa nào thuộc ${watchedGrade}`
              }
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
