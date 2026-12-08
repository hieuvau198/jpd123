// src/components/admin/UserManager/UserModal.jsx
import React, { useEffect } from 'react';
import { Modal, Form, Input, Select } from 'antd';
import gradesData from '../../../data/system/grades.json';

const { Option } = Select;

const UserModal = ({ open, onCancel, onSubmit, user = null, groups = [], subjects = [], loading = false }) => {
  const [form] = Form.useForm();
  const isEditing = Boolean(user);
  const selectedRole = Form.useWatch('role', form);

  useEffect(() => {
    if (open) {
      if (user) {
        form.setFieldsValue({
          name: user.name,
          username: user.username,
          password: user.password,
          role: user.role || 'Student',
          status: user.status || 'active',
          grade: user.grade || gradesData[0],
          subjectId: user.subjectId || undefined,
          phone: user.phone === 'Chưa rõ' ? '' : (user.phone || ''),
          parentPhone: user.parentPhone === 'Chưa rõ' ? '' : (user.parentPhone || ''),
          school: user.school === 'Chưa rõ' ? '' : (user.school || ''),
          address: user.address === 'Chưa rõ' ? '' : (user.address || ''),
        });
      } else {
        form.resetFields();
        form.setFieldsValue({
          role: 'Student',
          status: 'active',
          grade: gradesData[0],
          subjectId: undefined,
          phone: '',
          parentPhone: '',
          school: '',
          address: '',
        });
      }
    }
  }, [open, user, form]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      await onSubmit(values);
    } catch (error) {
      // Validate failed, form tự hiển thị lỗi
    }
  };

  return (
    <Modal
      title={isEditing ? 'Edit User' : 'Create User'}
      open={open}
      onOk={handleOk}
      onCancel={onCancel}
      confirmLoading={loading}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label="Full Name"
          rules={[{ required: true, message: 'Please enter full name' }]}
        >
          <Input placeholder="Nguyễn Khánh Băng" />
        </Form.Item>

        <Form.Item
          name="username"
          label="Username"
          rules={
            !isEditing && (selectedRole || 'Student') === 'Student'
              ? []
              : [{ required: true, message: 'Please enter username' }]
          }
        >
          <Input
            placeholder={
              !isEditing && (selectedRole || 'Student') === 'Student'
                ? 'Để trống để tự tạo (theo SĐT hoặc lớp+tên)'
                : 'khanhbang'
            }
            disabled={isEditing}
          />
        </Form.Item>

        <Form.Item
          name="password"
          label="Password"
          rules={
            !isEditing && (selectedRole || 'Student') === 'Student'
              ? []
              : [{ required: true, message: 'Please enter password' }]
          }
        >
          <Input.Password
            placeholder={
              !isEditing && (selectedRole || 'Student') === 'Student'
                ? 'Để trống để tự tạo giống username'
                : 'Password'
            }
          />
        </Form.Item>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Form.Item
            name="role"
            label="Role"
            rules={[{ required: true, message: 'Select a role' }]}
          >
            <Select>
              <Option value="Student">Student</Option>
              <Option value="Teacher">Teacher</Option>
              <Option value="Admin">Admin</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="status"
            label="Trạng thái"
            rules={[{ required: true, message: 'Vui lòng chọn trạng thái' }]}
          >
            <Select>
              <Option value="active">
                {selectedRole === 'Teacher'
                  ? 'Đang dạy'
                  : selectedRole === 'Admin'
                    ? 'Đang hoạt động'
                    : 'Đang học'}
              </Option>
              <Option value="inactive">
                {selectedRole === 'Teacher'
                  ? 'Đã nghỉ dạy'
                  : selectedRole === 'Admin'
                    ? 'Ngưng hoạt động'
                    : 'Đã nghỉ'}
              </Option>
            </Select>
          </Form.Item>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12 }}>
          {selectedRole === 'Teacher' ? (
            <Form.Item
              name="subjectId"
              label="Môn giảng dạy"
              rules={[{ required: true, message: 'Vui lòng chọn môn học' }]}
            >
              <Select placeholder="Chọn môn học" showSearch optionFilterProp="children">
                {subjects.map((sub) => (
                  <Option key={sub.id} value={sub.id}>
                    {sub.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          ) : (
            <Form.Item
              name="grade"
              label="Grade"
              rules={[{ required: true, message: 'Please select a grade' }]}
            >
              <Select placeholder="Select Grade" showSearch>
                {gradesData.map((grade) => (
                  <Option key={grade} value={grade}>
                    {grade}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          )}
        </div>

        {(selectedRole || 'Student') === 'Student' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name="phone" label="SĐT cá nhân">
                <Input placeholder="Chưa rõ" />
              </Form.Item>
              <Form.Item name="parentPhone" label="SĐT phụ huynh">
                <Input placeholder="Chưa rõ" />
              </Form.Item>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Form.Item name="school" label="Trường đang học">
                <Input placeholder="Chưa rõ" />
              </Form.Item>
              <Form.Item name="address" label="Địa chỉ">
                <Input placeholder="Chưa rõ" />
              </Form.Item>
            </div>
          </>
        )}

        {selectedRole === 'Teacher' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="phone" label="SĐT">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="school" label="Trường đang dạy">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>
        )}
      </Form>
    </Modal>
  );
};

export default UserModal;