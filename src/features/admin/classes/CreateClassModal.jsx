import React, { useMemo } from 'react';
import { Button, Modal, Form, Input, InputNumber, Select, DatePicker, Switch, Typography } from 'antd';
import { UserPlus } from 'lucide-react';
import { CLASS_STATUS_OPTIONS, CLASS_GRADE_OPTIONS, doesStudentMatchClassGrade } from './classUtils';
import MonthRangeQuickPicker from './MonthRangeQuickPicker';

const { Text } = Typography;

const CreateClassModal = ({
  open,
  form,
  subjects,
  teachers,
  students,
  loading,
  onOk,
  onCancel,
  onQuickCreateStudent,
}) => {
  const createGrade = Form.useWatch('grade', form);
  const createStudentIds = Form.useWatch('studentIds', form);

  const studentOptions = useMemo(() => {
    const selectedSet = new Set(createStudentIds || []);
    return students
      .filter((s) => selectedSet.has(s.id) || doesStudentMatchClassGrade(s.grade, createGrade))
      .map((s) => ({
        value: s.id,
        label: `${s.name || s.username} (${s.grade || 'N/A'})`,
      }));
  }, [students, createGrade, createStudentIds]);

  return (
    <Modal
      title="Thêm lớp học mới"
      open={open}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={loading}
      okText="Tạo lớp"
      cancelText="Hủy"
      width={620}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
          <Form.Item
            name="name"
            label="Tên lớp học"
            rules={[{ required: true, message: 'Vui lòng nhập tên lớp học' }]}
          >
            <Input placeholder="VD: IELTS Foundation K12" />
          </Form.Item>
          <Form.Item name="grade" label="Khối" rules={[{ required: true, message: 'Chọn khối' }]}>
            <Select options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))} />
          </Form.Item>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item name="status" label="Trạng thái lớp">
            <Select options={CLASS_STATUS_OPTIONS} />
          </Form.Item>
          <Form.Item name="defaultTuition" label="Học phí mặc định (VNĐ)">
            <InputNumber
              min={0}
              step={50000}
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => value.replace(/,/g, '')}
              style={{ width: '100%' }}
            />
          </Form.Item>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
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

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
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

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 6,
          }}
        >
          <Text strong style={{ fontSize: 14 }}>
            Học sinh của lớp{' '}
            {createGrade && createGrade !== 'Tự do' ? (
              <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                (Đang lọc theo {createGrade})
              </Text>
            ) : null}
          </Text>
          <Button size="small" icon={<UserPlus size={13} />} onClick={onQuickCreateStudent}>
            Học sinh mới
          </Button>
        </div>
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
