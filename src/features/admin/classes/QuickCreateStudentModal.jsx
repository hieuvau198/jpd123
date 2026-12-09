import React from 'react';
import { Modal, Form, Input, Select } from 'antd';
import gradesData from '@/shared/data/grades.json';

const QuickCreateStudentModal = ({ open, form, loading, onOk, onCancel }) => (
  <Modal
    title="Tạo học sinh mới"
    open={open}
    onOk={onOk}
    onCancel={onCancel}
    confirmLoading={loading}
    okText="Tạo và thêm vào lớp"
    cancelText="Hủy"
    destroyOnHidden
  >
    <Form form={form} layout="vertical">
      <Form.Item
        name="name"
        label="Họ và tên"
        rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
      >
        <Input placeholder="Nguyễn Khánh Băng" />
      </Form.Item>
      <Form.Item name="username" label="Tên đăng nhập">
        <Input placeholder="Để trống để tự tạo (theo SĐT hoặc lớp+tên)" />
      </Form.Item>
      <Form.Item name="password" label="Mật khẩu">
        <Input.Password placeholder="Để trống để tự tạo giống tên đăng nhập" />
      </Form.Item>
      <Form.Item
        name="grade"
        label="Lớp (Grade)"
        rules={[{ required: true, message: 'Vui lòng chọn lớp' }]}
      >
        <Select showSearch options={gradesData.map((g) => ({ value: g, label: g }))} />
      </Form.Item>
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
    </Form>
  </Modal>
);

export default QuickCreateStudentModal;
