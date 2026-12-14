import React, { useState } from 'react';
import { Button, Tag, Typography, Space, Popconfirm, Modal, Form, Input, message } from 'antd';
import { Plus, Edit2, Trash2 } from 'lucide-react';
import { saveSubject, deleteSubject } from '@/shared/services/subjectService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const SubjectsTab = ({ subjects, teachers, loading, onRefresh }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const openModal = (record = null) => {
    setEditingSubject(record);
    if (record) {
      form.setFieldsValue({ name: record.name, description: record.description || '' });
    } else {
      form.resetFields();
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await saveSubject({
        id: editingSubject?.id,
        name: values.name,
        description: values.description || '',
      });
      message.success(editingSubject ? 'Đã cập nhật môn học' : 'Đã thêm môn học');
      setModalOpen(false);
      setEditingSubject(null);
      await onRefresh();
    } catch (error) {
      if (!error?.errorFields) message.error('Không thể lưu môn học');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setSaving(true);
    try {
      await deleteSubject(id);
      message.success('Đã xóa môn học');
      await onRefresh();
    } catch {
      message.error('Không thể xóa môn học');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: 'Tên môn học',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (desc) => desc || <Text type="secondary">-</Text>,
    },
    {
      title: 'Giáo viên của môn',
      key: 'teachers',
      render: (_, subject) => {
        const subjectTeachers = teachers.filter((t) => t.subjectId === subject.id);
        if (subjectTeachers.length === 0) return <Text type="secondary">Chưa có giáo viên</Text>;
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {subjectTeachers.map((t) => (
              <Tag key={t.id} color="purple">
                {t.name || t.username}
              </Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Space size="small">
          <Button type="text" icon={<Edit2 size={15} />} onClick={() => openModal(record)} />
          <Popconfirm
            title="Xóa môn học này?"
            onConfirm={() => handleDelete(record.id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger icon={<Trash2 size={15} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Button type="primary" icon={<Plus size={15} />} onClick={() => openModal()}>
          Thêm môn học
        </Button>
      </div>
      <AdminResponsiveTable
        dataSource={subjects}
        columns={columns}
        rowKey="id"
        loading={loading || saving}
        pagination={{ pageSize: 10, size: 'small' }}
        scroll={{ x: 'max-content' }}
      />

      <Modal
        title={editingSubject ? 'Chỉnh sửa môn học' : 'Thêm môn học mới'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => {
          setModalOpen(false);
          setEditingSubject(null);
        }}
        confirmLoading={saving}
        okText="Lưu"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Tên môn học"
            rules={[{ required: true, message: 'Vui lòng nhập tên môn học' }]}
          >
            <Input placeholder="VD: Tiếng Anh, Hóa học..." />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Mô tả ngắn gọn về môn học..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SubjectsTab;
