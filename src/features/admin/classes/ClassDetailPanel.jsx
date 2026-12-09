import React, { useEffect } from 'react';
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
import { BookOpen, Trash2, Save, X } from 'lucide-react';
import dayjs from 'dayjs';
import { CLASS_STATUS_CONFIG, CLASS_STATUS_OPTIONS, CLASS_GRADE_OPTIONS } from './classUtils';
import MonthRangeQuickPicker from './MonthRangeQuickPicker';
import ClassSessionsPanel from './ClassSessionsPanel';
import ClassTuitionPanel from './ClassTuitionPanel';
import ClassStudentsPanel from './ClassStudentsPanel';

const { Text } = Typography;

const ClassDetailPanel = ({
  selectedClass,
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
  useEffect(() => {
    if (selectedClass) {
      detailForm.setFieldsValue({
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

  if (!selectedClass) return null;

  const statusCfg = CLASS_STATUS_CONFIG[selectedClass.status] || CLASS_STATUS_CONFIG.upcoming;
  const pendingCnt = slotRequests.filter(
    (r) => r.classId === selectedClass.id && r.status === 'pending'
  ).length;

  return (
    <Card
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <BookOpen size={18} color="#fa8c16" />
          <span>{selectedClass.name}</span>
          <Tag color="geekblue">{selectedClass.grade || 'Tự do'}</Tag>
          <Tag color={statusCfg.color}>{statusCfg.label}</Tag>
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
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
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

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              paddingTop: 12,
              borderTop: '1px solid #f0f0f0',
            }}
          >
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
