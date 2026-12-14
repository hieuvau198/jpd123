// src/components/admin/Revenue/RevenuePaymentMethodsTab.jsx
import React, { useState } from 'react';
import {
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Tag,
  Space,
  Popconfirm,
  Empty,
  Typography,
  message} from 'antd';
import { Plus, Edit2, Trash2, CreditCard } from 'lucide-react';
import {
  savePaymentMethod,
  deletePaymentMethod,
} from '@/shared/services/paymentMethodService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

export const PAYMENT_METHOD_TYPE_OPTIONS = [
  { value: 'cash', label: 'Tiền mặt', color: 'green' },
  { value: 'bank_transfer', label: 'Chuyển khoản ngân hàng', color: 'blue' },
  { value: 'ewallet', label: 'Ví điện tử (MoMo, ZaloPay...)', color: 'purple' },
  { value: 'card', label: 'Thẻ / POS', color: 'cyan' },
  { value: 'other', label: 'Khác', color: 'default' },
];

const TYPE_META_MAP = PAYMENT_METHOD_TYPE_OPTIONS.reduce((acc, item) => {
  acc[item.value] = item;
  return acc;
}, {});

const RevenuePaymentMethodsTab = ({
  paymentMethods = [],
  loading = false,
  onRefresh,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();
  const watchedType = Form.useWatch('type', form);

  const openCreateModal = () => {
    setEditingMethod(null);
    form.resetFields();
    form.setFieldsValue({
      name: '',
      type: 'bank_transfer',
      bankName: '',
      accountNumber: '',
      accountHolder: '',
      note: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (record) => {
    setEditingMethod(record);
    form.setFieldsValue({
      name: record.name || '',
      type: record.type || 'bank_transfer',
      bankName: record.bankName || '',
      accountNumber: record.accountNumber || '',
      accountHolder: record.accountHolder || '',
      note: record.note || '',
      isActive: record.isActive !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await savePaymentMethod({
        ...(editingMethod ? { id: editingMethod.id } : {}),
        ...values,
      });
      message.success(
        editingMethod
          ? 'Đã cập nhật hình thức thanh toán!'
          : 'Đã thêm hình thức thanh toán mới!'
      );
      setModalOpen(false);
      if (onRefresh) await onRefresh();
    } catch (error) {
      if (error?.errorFields) return;
      message.error('Không thể lưu hình thức thanh toán');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setSaving(true);
    try {
      await deletePaymentMethod(id);
      message.success('Đã xóa hình thức thanh toán!');
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể xóa hình thức thanh toán');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: 'Tên hình thức',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: 'Loại',
      dataIndex: 'type',
      key: 'type',
      render: (type) => {
        const meta = TYPE_META_MAP[type] || TYPE_META_MAP.other;
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Ngân hàng / Nhà cung cấp',
      dataIndex: 'bankName',
      key: 'bankName',
      render: (val) => val || <Text type="secondary">-</Text>,
    },
    {
      title: 'Số tài khoản / SĐT nhận',
      dataIndex: 'accountNumber',
      key: 'accountNumber',
      render: (val) => (val ? <Text copyable>{val}</Text> : <Text type="secondary">-</Text>),
    },
    {
      title: 'Chủ tài khoản',
      dataIndex: 'accountHolder',
      key: 'accountHolder',
      render: (val) => val || <Text type="secondary">-</Text>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (isActive) =>
        isActive !== false ? (
          <Tag color="success">Đang dùng</Tag>
        ) : (
          <Tag color="default">Tạm ngưng</Tag>
        ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      render: (val) => val || <Text type="secondary">-</Text>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            size="small"
            icon={<Edit2 size={14} />}
            onClick={() => openEditModal(record)}
          />
          <Popconfirm
            title="Xóa hình thức thanh toán này?"
            description="Các giao dịch đã lưu trước đó vẫn giữ tên hình thức này."
            onConfirm={() => handleDelete(record.id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger size="small" icon={<Trash2 size={14} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 14px',
          background: '#fafafa',
          border: '1px solid #f0f0f0',
          borderRadius: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CreditCard size={18} color="#13c2c2" />
          <Text strong>Quản lý hình thức thanh toán</Text>
          <Tag color="blue">{paymentMethods.length} hình thức</Tag>
        </div>
        <Button type="primary" icon={<Plus size={15} />} onClick={openCreateModal}>
          Thêm hình thức
        </Button>
      </div>

      {paymentMethods.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Chưa có hình thức thanh toán nào. Hãy thêm mới (VD: Tiền mặt, Chuyển khoản...)."
        />
      ) : (
        <AdminResponsiveTable
          dataSource={paymentMethods}
          columns={columns}
          rowKey="id"
          loading={loading || saving}
          pagination={{ pageSize: 10, size: 'small' }}
          size="small"
          scroll={{ x: 'max-content' }}
        />
      )}

      <Modal
        title={
          editingMethod
            ? 'Chỉnh sửa hình thức thanh toán'
            : 'Thêm hình thức thanh toán mới'
        }
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        confirmLoading={saving}
        okText="Lưu"
        cancelText="Hủy"
        width={520}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 12 }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
            <Form.Item
              name="name"
              label="Tên hình thức"
              rules={[{ required: true, message: 'Vui lòng nhập tên hình thức' }]}
            >
              <Input placeholder="VD: Tiền mặt, CK Vietcombank..." />
            </Form.Item>

            <Form.Item
              name="type"
              label="Loại hình thức"
              rules={[{ required: true, message: 'Chọn loại hình thức' }]}
            >
              <Select
                options={PAYMENT_METHOD_TYPE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: o.label,
                }))}
              />
            </Form.Item>
          </div>

          {watchedType !== 'cash' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                <Form.Item name="bankName" label="Ngân hàng / Ví / Nhà cung cấp">
                  <Input placeholder="VD: Vietcombank, MB, MoMo..." />
                </Form.Item>
                <Form.Item name="accountNumber" label="Số tài khoản / SĐT nhận">
                  <Input placeholder="VD: 0123456789" />
                </Form.Item>
              </div>
              <Form.Item name="accountHolder" label="Tên chủ tài khoản">
                <Input placeholder="VD: NGUYEN VAN A" />
              </Form.Item>
            </>
          )}

          <Form.Item name="note" label="Ghi chú / Hướng dẫn">
            <Input.TextArea rows={2} placeholder="Nội dung chuyển khoản mẫu hoặc ghi chú thêm..." />
          </Form.Item>

          <Form.Item name="isActive" label="Trạng thái hoạt động" valuePropName="checked">
            <Switch checkedChildren="Đang dùng" unCheckedChildren="Tạm ngưng" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default RevenuePaymentMethodsTab;
