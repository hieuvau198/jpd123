// src/components/admin/Schedule/DefaultSlotManagerModal.jsx
import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Select, TimePicker, Popconfirm, message, Space } from 'antd';
import { Plus, Trash2, Clock } from 'lucide-react';
import dayjs from 'dayjs';
import { getAllDefaultSlots, saveDefaultSlot, deleteDefaultSlot } from '@/shared/services/slotService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const DAYS_OF_WEEK = [
  { value: 2, label: 'Thứ 2' },
  { value: 3, label: 'Thứ 3' },
  { value: 4, label: 'Thứ 4' },
  { value: 5, label: 'Thứ 5' },
  { value: 6, label: 'Thứ 6' },
  { value: 7, label: 'Thứ 7' },
  { value: 8, label: 'Chủ Nhật' },
];

const DefaultSlotManagerModal = ({ visible, onClose, onUpdated }) => {
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const fetchSlots = async () => {
    setLoading(true);
    const data = await getAllDefaultSlots(true);
    setSlots(data);
    setLoading(false);
  };

  useEffect(() => {
    if (visible) {
      fetchSlots();
    }
  }, [visible]);

  const handleCreate = async (values) => {
    try {
      const startTime = values.timeRange[0].format('HH:mm');
      const endTime = values.timeRange[1].format('HH:mm');
      const payload = {
        startTime,
        endTime,
        title: `${startTime} - ${endTime}`,
      };
      await saveDefaultSlot(payload);
      message.success('Đã thêm ca học mặc định!');
      form.resetFields();
      await fetchSlots();
      if (onUpdated) onUpdated();
    } catch (err) {
      message.error('Không thể thêm ca học');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteDefaultSlot(id);
      message.success('Đã xóa ca học mặc định!');
      await fetchSlots();
      if (onUpdated) onUpdated();
    } catch (err) {
      message.error('Không thể xóa ca học');
    }
  };

  const columns = [
    {
      title: 'Khung giờ',
      key: 'time',
      render: (_, r) => `${r.startTime} - ${r.endTime}`,
    },
    {
      title: 'Tên ca',
      dataIndex: 'title',
      key: 'title',
      render: (t, r) => t || `${r.startTime} - ${r.endTime}`,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 80,
      render: (_, r) => (
        <Popconfirm title="Xác nhận xóa ca này? Dữ liệu học sinh gắn với ca này cũng sẽ bị xóa." onConfirm={() => handleDelete(r.id)} okText="Xóa" cancelText="Hủy">
          <Button type="text" danger icon={<Trash2 size={16} />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Modal
      title={
        <div className="flex items-center gap-2">
          <Clock size={20} className="text-blue-500" />
          <span>Quản lý Ca Học Mặc Định (Default Slots)</span>
        </div>
      }
      open={visible}
      onCancel={onClose}
      footer={null}
      width={650}
      centered
    >
      <Form form={form} onFinish={handleCreate} className="mb-4 flex flex-col sm:flex-row sm:flex-wrap gap-2 items-stretch sm:items-start">
        <Form.Item name="timeRange" rules={[{ required: true, message: 'Chọn giờ' }]} style={{ marginBottom: 0 }}>
          <TimePicker.RangePicker format="HH:mm" minuteStep={5} className="w-full sm:w-auto" />
        </Form.Item>
        <Form.Item style={{ marginBottom: 0 }}>
          <Button type="primary" htmlType="submit" icon={<Plus size={16} />} className="w-full sm:w-auto">
            Thêm
          </Button>
        </Form.Item>
      </Form>

      <AdminResponsiveTable
        dataSource={slots}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={false}
        size="small"
        scroll={{ x: 'max-content' }}
      />
    </Modal>
  );
};

export default DefaultSlotManagerModal;