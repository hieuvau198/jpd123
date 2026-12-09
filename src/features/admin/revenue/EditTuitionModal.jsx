import React from 'react';
import { Select, Input, InputNumber, Tag, Typography, Modal } from 'antd';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { TUITION_STATUS_OPTIONS } from './tuitionConstants';

const { Text } = Typography;

const EditTuitionModal = ({
  editingEntry,
  editDraft,
  setEditDraft,
  editSaving,
  receivers,
  receiversMap,
  activePaymentMethods,
  paymentMethodsMap,
  onStatusChange,
  onOk,
  onCancel,
}) => {
  if (!editingEntry || !editDraft) return null;

  const isDisabled = editDraft.status === 'dropped' || editDraft.status === 'unpaid' || editSaving;
  const receiverOptions = receivers.map((r) => ({
    value: r.id,
    label: `${r.name || r.username} (${r.role === 'Admin' ? 'Admin' : 'GV'})`,
  }));
  if (editDraft.receiverId && !receiversMap[editDraft.receiverId]) {
    receiverOptions.push({
      value: editDraft.receiverId,
      label: editDraft.receiverName || editDraft.receiverId,
    });
  }

  const methodOptions = activePaymentMethods.map((m) => ({ value: m.id, label: m.name }));
  if (
    editDraft.paymentMethodId &&
    !activePaymentMethods.some((m) => m.id === editDraft.paymentMethodId)
  ) {
    const existingMethod = paymentMethodsMap[editDraft.paymentMethodId];
    methodOptions.push({
      value: editDraft.paymentMethodId,
      label: existingMethod
        ? `${existingMethod.name} (Tạm ngưng)`
        : editDraft.paymentMethodName || editDraft.paymentMethodId,
    });
  }

  return (
    <Modal
      title={`Cập nhật học phí — ${editingEntry.studentName}`}
      open={Boolean(editingEntry)}
      onOk={onOk}
      onCancel={onCancel}
      confirmLoading={editSaving}
      okText="Lưu"
      cancelText="Hủy"
      width={540}
      destroyOnHidden
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 8 }}>
        <div
          style={{
            padding: '8px 12px',
            background: '#fafafa',
            borderRadius: 8,
            border: '1px solid #f0f0f0',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <Text>
            Lớp: <Tag color="blue">{editingEntry.className}</Tag>
          </Text>
          <Text>
            Mặc định: <Text strong>{formatCurrency(editingEntry.defaultTuition)}</Text>
          </Text>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
              Trạng thái
            </Text>
            <Select
              value={editDraft.status}
              onChange={onStatusChange}
              options={TUITION_STATUS_OPTIONS}
              style={{ width: '100%' }}
              disabled={editSaving}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
              Số tiền (VNĐ)
            </Text>
            <InputNumber
              min={0}
              step={50000}
              value={editDraft.paidAmount}
              onChange={(val) =>
                setEditDraft((prev) => ({ ...prev, paidAmount: Number(val) || 0 }))
              }
              disabled={isDisabled}
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => value.replace(/,/g, '')}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
              Người nhận
            </Text>
            <Select
              allowClear
              showSearch
              placeholder="Chọn người nhận"
              value={editDraft.receiverId || undefined}
              onChange={(val) => {
                const recUser = val ? receiversMap[val] : null;
                setEditDraft((prev) => ({
                  ...prev,
                  receiverId: val || '',
                  receiverName: recUser ? recUser.name || recUser.username || '' : '',
                }));
              }}
              disabled={isDisabled}
              optionFilterProp="label"
              options={receiverOptions}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
              Hình thức thanh toán
            </Text>
            <Select
              allowClear
              showSearch
              placeholder="Chọn hình thức"
              value={editDraft.paymentMethodId || undefined}
              onChange={(val) => {
                const methodObj = val ? paymentMethodsMap[val] : null;
                setEditDraft((prev) => ({
                  ...prev,
                  paymentMethodId: val || '',
                  paymentMethodName: methodObj ? methodObj.name || '' : '',
                }));
              }}
              disabled={isDisabled}
              optionFilterProp="label"
              options={methodOptions}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div>
          <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
            Ghi chú
          </Text>
          <Input.TextArea
            rows={2}
            placeholder="VD: Miễn giảm 50%, chuyển khoản..."
            value={editDraft.note}
            onChange={(e) => setEditDraft((prev) => ({ ...prev, note: e.target.value }))}
            disabled={editSaving}
          />
        </div>
      </div>
    </Modal>
  );
};

export default EditTuitionModal;
