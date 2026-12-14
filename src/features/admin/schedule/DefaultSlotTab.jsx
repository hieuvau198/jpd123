// src/components/admin/Schedule/DefaultSlotTab.jsx
import React, { useState } from 'react';
import {
  Button,
  Form,
  TimePicker,
  Input,
  Modal,
  Popconfirm,
  message,
  Tag} from 'antd';
import { Plus, Trash2, Edit2, Clock } from 'lucide-react';
import dayjs from 'dayjs';
import { saveDefaultSlot, deleteDefaultSlots } from '@/shared/services/slotService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const DefaultSlotTab = ({ defaultSlots = [], loading = false, onUpdated }) => {
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();

  const [submitting, setSubmitting] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  const [editingSlot, setEditingSlot] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);

  const handleCreate = async (values) => {
    setSubmitting(true);
    try {
      const startTime = values.timeRange[0].format('HH:mm');
      const endTime = values.timeRange[1].format('HH:mm');
      await saveDefaultSlot({
        startTime,
        endTime,
        title: values.title?.trim() || `${startTime} - ${endTime}`,
      });
      message.success('Đã thêm slot mặc định!');
      createForm.resetFields();
      if (onUpdated) await onUpdated();
    } catch (error) {
      message.error('Không thể thêm slot mặc định');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = (record) => {
    setEditingSlot(record);
    editForm.setFieldsValue({
      timeRange: [
        dayjs(record.startTime, 'HH:mm'),
        dayjs(record.endTime, 'HH:mm'),
      ],
      title: record.title || `${record.startTime} - ${record.endTime}`,
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    try {
      const values = await editForm.validateFields();
      setSubmitting(true);
      const startTime = values.timeRange[0].format('HH:mm');
      const endTime = values.timeRange[1].format('HH:mm');
      await saveDefaultSlot({
        id: editingSlot.id,
        startTime,
        endTime,
        title: values.title?.trim() || `${startTime} - ${endTime}`,
      });
      message.success('Đã cập nhật slot mặc định!');
      setEditModalOpen(false);
      setEditingSlot(null);
      if (onUpdated) await onUpdated();
    } catch (error) {
      if (error?.errorFields) return;
      message.error('Không thể cập nhật slot mặc định');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelDeleteMode = () => {
    setIsDeleteMode(false);
    setSelectedRowKeys([]);
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setSubmitting(true);
    try {
      await deleteDefaultSlots(selectedRowKeys);
      message.success(`Đã xóa vĩnh viễn ${selectedRowKeys.length} slot và dữ liệu học sinh liên quan`);
      setIsDeleteMode(false);
      setSelectedRowKeys([]);
      if (onUpdated) await onUpdated();
    } catch (error) {
      message.error('Không thể xóa slot mặc định');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      title: 'Khung giờ',
      key: 'time',
      render: (_, r) => (
        <Tag color="blue" style={{ fontSize: 13, padding: '3px 10px', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Clock size={13} /> {r.startTime} - {r.endTime}
        </Tag>
      ),
    },
    {
      title: 'Tên ca',
      dataIndex: 'title',
      key: 'title',
      render: (title, r) => title || `${r.startTime} - ${r.endTime}`,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Button
          type="text"
          icon={<Edit2 size={16} />}
          onClick={() => handleOpenEdit(record)}
        />
      ),
    },
  ];

  return (
    <div>
      {/* Create Form */}
      <div className="p-3 mb-3.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
        <Form
          form={createForm}
          onFinish={handleCreate}
          className="flex flex-col sm:flex-row sm:flex-wrap gap-2 items-stretch sm:items-start"
        >
          <Form.Item
            name="timeRange"
            rules={[{ required: true, message: 'Vui lòng chọn khung giờ' }]}
            style={{ marginBottom: 0 }}
          >
            <TimePicker.RangePicker
              format="HH:mm"
              minuteStep={5}
              placeholder={['Bắt đầu', 'Kết thúc']}
              className="w-full sm:w-auto"
            />
          </Form.Item>
          <Form.Item name="title" style={{ marginBottom: 0 }}>
            <Input placeholder="Tên ca (tùy chọn)" className="w-full sm:w-[200px]" />
          </Form.Item>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" icon={<Plus size={15} />} loading={submitting} className="w-full sm:w-auto">
              Thêm slot
            </Button>
          </Form.Item>
        </Form>
      </div>

      {/* Shared Bulk Delete Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        {!isDeleteMode ? (
          <Button
            danger
            icon={<Trash2 size={15} />}
            onClick={() => setIsDeleteMode(true)}
            disabled={defaultSlots.length === 0}
          >
            Xóa slot
          </Button>
        ) : (
          <>
            <Popconfirm
              title={`Xóa vĩnh viễn ${selectedRowKeys.length} slot đã chọn?`}
              description="Toàn bộ dữ liệu buổi học của học sinh gắn với các slot này cũng sẽ bị xóa vĩnh viễn."
              onConfirm={handleBulkDelete}
              okText="Xóa vĩnh viễn"
              okButtonProps={{ danger: true }}
              cancelText="Hủy"
              disabled={selectedRowKeys.length === 0}
            >
              <Button
                type="primary"
                danger
                icon={<Trash2 size={15} />}
                disabled={selectedRowKeys.length === 0}
                loading={submitting}
              >
                Xác nhận xóa ({selectedRowKeys.length})
              </Button>
            </Popconfirm>
            <Button onClick={handleCancelDeleteMode} disabled={submitting}>
              Hủy
            </Button>
          </>
        )}
      </div>

      <AdminResponsiveTable
        dataSource={defaultSlots}
        columns={columns}
        rowKey="id"
        loading={loading || submitting}
        rowSelection={
          isDeleteMode
            ? {
                selectedRowKeys,
                onChange: (keys) => setSelectedRowKeys(keys),
              }
            : undefined
        }
        pagination={false}
        size="middle"
        scroll={{ x: 'max-content' }}
      />

      {/* Edit Slot Modal */}
      <Modal
        title="Chỉnh sửa Slot mặc định"
        open={editModalOpen}
        onOk={handleSaveEdit}
        onCancel={() => {
          setEditModalOpen(false);
          setEditingSlot(null);
        }}
        confirmLoading={submitting}
        okText="Lưu"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={editForm} layout="vertical">
          <Form.Item
            name="timeRange"
            label="Khung giờ"
            rules={[{ required: true, message: 'Vui lòng chọn khung giờ' }]}
          >
            <TimePicker.RangePicker format="HH:mm" minuteStep={5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="title" label="Tên ca">
            <Input placeholder="VD: Ca chiều 1" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default DefaultSlotTab;
