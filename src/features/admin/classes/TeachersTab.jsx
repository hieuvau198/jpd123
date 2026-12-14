import React, { useState } from 'react';
import { Button, Tag, Typography, Modal, Form, Input, Select, message } from 'antd';
import { UserPlus } from 'lucide-react';
import { createUser } from '@/shared/services/userService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const TeachersTab = ({
  teachers,
  courses = [],
  classes,
  subjects,
  subjectsMap,
  loading,
  onRefresh,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const openModal = () => {
    form.resetFields();
    setModalOpen(true);
  };

  const handleCreateTeacher = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await createUser({ ...values, role: 'Teacher' });
      message.success('Đã tạo tài khoản giáo viên mới');
      setModalOpen(false);
      await onRefresh();
    } catch (error) {
      if (!error?.errorFields) {
        message.error(error?.message || 'Không thể tạo tài khoản giáo viên');
      }
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: 'Giáo viên',
      key: 'name',
      render: (_, t) => (
        <div>
          <Text strong>{t.name || t.username}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>@{t.username}</div>
        </div>
      ),
    },
    {
      title: 'Môn giảng dạy',
      dataIndex: 'subjectId',
      key: 'subjectId',
      render: (subjectId) => {
        const sub = subjectsMap[subjectId];
        return <Tag color={sub ? 'cyan' : 'default'}>{sub?.name || 'Chưa rõ'}</Tag>;
      },
    },
    {
      title: 'Khóa học phụ trách',
      key: 'courses',
      render: (_, teacher) => {
        const teacherCourses = courses.filter(
          (c) => c.teacherId === teacher.id && c.status !== 'cancelled'
        );
        if (teacherCourses.length === 0) {
          return <Text type="secondary">Chưa có khóa học</Text>;
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {teacherCourses.map((c) => (
              <Tag key={c.id} color="orange">
                {c.name}
              </Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Các lớp học đang dạy',
      key: 'classes',
      render: (_, teacher) => {
        const teacherClasses = classes.filter(
          (c) => c.teacherId === teacher.id && c.status === 'teaching'
        );
        if (teacherClasses.length === 0) {
          return <Text type="secondary">Chưa có lớp đang dạy</Text>;
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {teacherClasses.map((c) => (
              <Tag key={c.id} color="blue">
                {c.name}
              </Tag>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <Button type="primary" icon={<UserPlus size={15} />} onClick={openModal}>
          Thêm giáo viên
        </Button>
      </div>
      <AdminResponsiveTable
        dataSource={teachers}
        columns={columns}
        rowKey="id"
        loading={loading || saving}
        pagination={{ pageSize: 10, size: 'small' }}
        scroll={{ x: 'max-content' }}
      />

      <Modal
        title="Thêm tài khoản giáo viên"
        open={modalOpen}
        onOk={handleCreateTeacher}
        onCancel={() => setModalOpen(false)}
        confirmLoading={saving}
        okText="Tạo giáo viên"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="Nguyễn Văn A" />
          </Form.Item>
          <Form.Item
            name="username"
            label="Tên đăng nhập"
            rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập' }]}
          >
            <Input placeholder="nguyenvana" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
          >
            <Input.Password placeholder="Mật khẩu" />
          </Form.Item>
          <Form.Item
            name="subjectId"
            label="Môn giảng dạy"
            rules={[{ required: true, message: 'Vui lòng chọn môn học' }]}
          >
            <Select
              showSearch
              placeholder="Chọn môn học"
              optionFilterProp="label"
              options={subjects.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Form.Item>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item name="phone" label="SĐT">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="school" label="Trường đang dạy">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default TeachersTab;
