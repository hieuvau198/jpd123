// src/components/admin/ClassManager/ClassTuitionPanel.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Select,
  InputNumber,
  Input,
  Button,
  Tag,
  Typography,
  Empty,
  Badge,
  message} from 'antd';
import { Save, RotateCcw, CheckCheck, Coins, Edit2, ChevronUp } from 'lucide-react';
import dayjs from 'dayjs';
import { saveClassTuition } from '@/shared/services/classService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const TUITION_STATUS_OPTIONS = [
  { value: 'unpaid', label: 'Chưa đóng' },
  { value: 'paid', label: 'Đã đóng' },
  { value: 'discounted', label: 'Miễn giảm' },
  { value: 'dropped', label: 'Đã ngưng học' },
];

const STATUS_TAG_CONFIG = {
  paid: { label: 'Đã đóng', color: 'success' },
  discounted: { label: 'Miễn giảm', color: 'processing' },
  unpaid: { label: 'Chưa đóng', color: 'warning' },
  dropped: { label: 'Đã ngưng học', color: 'default' },
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} đ`;

const ClassTuitionPanel = ({
  selectedClass,
  students = [],
  receivers = [],
  paymentMethods = [],
  onRefresh,
}) => {
  const defaultTuition = Number(selectedClass?.defaultTuition) || 0;
  const [draftRecords, setDraftRecords] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedRowKeys, setExpandedRowKeys] = useState([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [saving, setSaving] = useState(false);

  const classStudents = useMemo(() => {
    const idSet = new Set(selectedClass?.studentIds || []);
    return students.filter((s) => idSet.has(s.id));
  }, [selectedClass, students]);

  const receiversMap = useMemo(() => {
    const map = {};
    receivers.forEach((r) => {
      map[r.id] = r;
    });
    return map;
  }, [receivers]);

  const paymentMethodsMap = useMemo(() => {
    const map = {};
    paymentMethods.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [paymentMethods]);

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.isActive !== false),
    [paymentMethods]
  );

  const resetDraft = () => {
    const serverRecords = selectedClass?.tuitionRecords || {};
    const initial = {};
    classStudents.forEach((s) => {
      const existing = serverRecords[s.id];
      initial[s.id] = existing
        ? {
            status: existing.status || 'unpaid',
            paidAmount: Number(existing.paidAmount ?? (existing.status === 'paid' ? defaultTuition : 0)),
            note: existing.note || '',
            paidAt: existing.paidAt || null,
            receiverId: existing.receiverId || '',
            receiverName: existing.receiverName || '',
            paymentMethodId: existing.paymentMethodId || '',
            paymentMethodName: existing.paymentMethodName || '',
          }
        : {
            status: 'unpaid',
            paidAmount: 0,
            note: '',
            paidAt: null,
            receiverId: '',
            receiverName: '',
            paymentMethodId: '',
            paymentMethodName: '',
          };
    });
    setDraftRecords(initial);
    setExpandedRowKeys([]);
    setHasChanges(false);
  };

  useEffect(() => {
    resetDraft();
  }, [selectedClass, students]);

  const toggleExpandRow = (studentId) => {
    setExpandedRowKeys((prev) =>
      prev.includes(studentId) ? prev.filter((k) => k !== studentId) : [studentId]
    );
  };

  const handleStatusChange = (studentId, nextStatus) => {
    setDraftRecords((prev) => {
      const current = prev[studentId] || {
        status: 'unpaid',
        paidAmount: 0,
        note: '',
        paidAt: null,
        receiverId: '',
        receiverName: '',
        paymentMethodId: '',
        paymentMethodName: '',
      };
      let nextAmount = current.paidAmount;
      let nextPaidAt = current.paidAt || null;
      let nextReceiverId = current.receiverId || '';
      let nextReceiverName = current.receiverName || '';
      let nextPaymentMethodId = current.paymentMethodId || '';
      let nextPaymentMethodName = current.paymentMethodName || '';

      if (nextStatus === 'paid') {
        nextAmount = defaultTuition;
        nextPaidAt = current.paidAt || new Date().toISOString();
      } else if (nextStatus === 'discounted') {
        nextPaidAt = current.paidAt || new Date().toISOString();
      } else if (nextStatus === 'unpaid' || nextStatus === 'dropped') {
        nextAmount = 0;
        nextPaidAt = null;
        nextReceiverId = '';
        nextReceiverName = '';
        nextPaymentMethodId = '';
        nextPaymentMethodName = '';
      }
      return {
        ...prev,
        [studentId]: {
          ...current,
          status: nextStatus,
          paidAmount: nextAmount,
          paidAt: nextPaidAt,
          receiverId: nextReceiverId,
          receiverName: nextReceiverName,
          paymentMethodId: nextPaymentMethodId,
          paymentMethodName: nextPaymentMethodName,
        },
      };
    });
    setHasChanges(true);
  };

  const handleAmountChange = (studentId, value) => {
    setDraftRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { status: 'discounted', note: '' }),
        paidAmount: Number(value) || 0,
      },
    }));
    setHasChanges(true);
  };

  const handleNoteChange = (studentId, note) => {
    setDraftRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { status: 'unpaid', paidAmount: 0 }),
        note,
      },
    }));
    setHasChanges(true);
  };

  const handleReceiverChange = (studentId, receiverId) => {
    const recUser = receiverId ? receiversMap[receiverId] : null;
    const receiverName = recUser ? recUser.name || recUser.username || '' : '';
    setDraftRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { status: 'paid', paidAmount: defaultTuition }),
        receiverId: receiverId || '',
        receiverName,
      },
    }));
    setHasChanges(true);
  };

  const handlePaymentMethodChange = (studentId, paymentMethodId) => {
    const methodObj = paymentMethodId ? paymentMethodsMap[paymentMethodId] : null;
    const paymentMethodName = methodObj ? methodObj.name || '' : '';
    setDraftRecords((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || { status: 'paid', paidAmount: defaultTuition }),
        paymentMethodId: paymentMethodId || '',
        paymentMethodName,
      },
    }));
    setHasChanges(true);
  };

  const handleMarkAllPaid = () => {
    const nowIso = new Date().toISOString();
    setDraftRecords((prev) => {
      const next = { ...prev };
      classStudents.forEach((s) => {
        const current = next[s.id] || { status: 'unpaid', paidAmount: 0, note: '', paidAt: null };
        if (current.status !== 'dropped') {
          next[s.id] = {
            ...current,
            status: 'paid',
            paidAmount: defaultTuition,
            paidAt: current.paidAt || nowIso,
          };
        }
      });
      return next;
    });
    setHasChanges(true);
  };

  const handleSave = async () => {
    if (!selectedClass?.id) return;
    setSaving(true);
    try {
      await saveClassTuition(selectedClass.id, draftRecords);
      message.success('Đã lưu thông tin học phí!');
      setHasChanges(false);
      setExpandedRowKeys([]);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể lưu thông tin học phí');
    } finally {
      setSaving(false);
    }
  };

  const stats = useMemo(() => {
    let paidCount = 0;
    let discountedCount = 0;
    let unpaidCount = 0;
    let droppedCount = 0;
    let totalCollected = 0;

    classStudents.forEach((s) => {
      const rec = draftRecords[s.id] || { status: 'unpaid', paidAmount: 0 };
      if (rec.status === 'paid') {
        paidCount += 1;
        totalCollected += Number(rec.paidAmount) || 0;
      } else if (rec.status === 'discounted') {
        discountedCount += 1;
        totalCollected += Number(rec.paidAmount) || 0;
      } else if (rec.status === 'dropped') {
        droppedCount += 1;
      } else {
        unpaidCount += 1;
      }
    });

    return { paidCount, discountedCount, unpaidCount, droppedCount, totalCollected };
  }, [classStudents, draftRecords]);

  const filteredStudents = useMemo(() => {
    if (statusFilter === 'all') return classStudents;
    return classStudents.filter((s) => {
      const rec = draftRecords[s.id] || { status: 'unpaid' };
      return rec.status === statusFilter;
    });
  }, [classStudents, draftRecords, statusFilter]);

  const toggleStatusFilter = (targetStatus) => {
    setStatusFilter((prev) => (prev === targetStatus ? 'all' : targetStatus));
  };

  const columns = [
    {
      title: 'Học sinh & Thông tin học phí',
      key: 'studentSummary',
      render: (_, s) => {
        const rec = draftRecords[s.id] || { status: 'unpaid', paidAmount: 0 };
        const stCfg = STATUS_TAG_CONFIG[rec.status] || STATUS_TAG_CONFIG.unpaid;
        const isPaidOrDiscounted = rec.status === 'paid' || rec.status === 'discounted';
        const receiverDisplay = rec.receiverId
          ? receiversMap[rec.receiverId]?.name || receiversMap[rec.receiverId]?.username || rec.receiverName
          : rec.receiverName;
        const methodDisplay = rec.paymentMethodId
          ? paymentMethodsMap[rec.paymentMethodId]?.name || rec.paymentMethodName
          : rec.paymentMethodName;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {/* Row 1: Student name & grade */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text strong>{s.name || s.username}</Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                ({s.grade || 'N/A'})
              </Text>
              {s.status === 'inactive' && (
                <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                  Đã nghỉ
                </Tag>
              )}
            </div>

            {/* Row 2: Status tag + Amount + Paid date */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Tag color={stCfg.color} style={{ margin: 0 }}>
                {stCfg.label}
              </Tag>
              {isPaidOrDiscounted ? (
                <Text strong style={{ color: '#389e0d', fontSize: 13 }}>
                  {formatCurrency(rec.paidAmount)}
                </Text>
              ) : rec.status === 'unpaid' ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  0 đ
                </Text>
              ) : null}
              {isPaidOrDiscounted && rec.paidAt && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  • {dayjs(rec.paidAt).format('DD/MM/YYYY HH:mm')}
                </Text>
              )}
            </div>

            {/* Row 3: Receiver & Payment Method */}
            {isPaidOrDiscounted && (receiverDisplay || methodDisplay) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                {receiverDisplay && (
                  <Tag color="geekblue" style={{ margin: 0, fontSize: 11 }}>
                    Nhận: {receiverDisplay}
                  </Tag>
                )}
                {methodDisplay && (
                  <Tag color="gold" style={{ margin: 0, fontSize: 11 }}>
                    {methodDisplay}
                  </Tag>
                )}
              </div>
            )}

            {/* Row 4: Note */}
            {rec.note && (
              <Text type="secondary" style={{ fontSize: 12 }}>
                Ghi chú: {rec.note}
              </Text>
            )}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 90,
      align: 'right',
      render: (_, s) => {
        const isExpanded = expandedRowKeys.includes(s.id);
        return (
          <Button
            size="small"
            type={isExpanded ? 'primary' : 'default'}
            icon={isExpanded ? <ChevronUp size={13} /> : <Edit2 size={13} />}
            onClick={() => toggleExpandRow(s.id)}
            disabled={saving}
          >
            {isExpanded ? 'Đóng' : 'Sửa'}
          </Button>
        );
      },
    },
  ];

  const renderExpandedRow = (s) => {
    const rec = draftRecords[s.id] || {
      status: 'unpaid',
      paidAmount: 0,
      note: '',
      paidAt: null,
      receiverId: '',
      receiverName: '',
      paymentMethodId: '',
      paymentMethodName: '',
    };
    const isDisabled = rec.status === 'dropped' || rec.status === 'unpaid' || saving;

    const receiverOptions = receivers.map((r) => ({
      value: r.id,
      label: `${r.name || r.username} (${r.role === 'Admin' ? 'Admin' : 'GV'})`,
    }));
    if (rec.receiverId && !receiversMap[rec.receiverId]) {
      receiverOptions.push({
        value: rec.receiverId,
        label: rec.receiverName || rec.receiverId,
      });
    }

    const methodOptions = activePaymentMethods.map((m) => ({
      value: m.id,
      label: m.name,
    }));
    if (rec.paymentMethodId && !activePaymentMethods.some((m) => m.id === rec.paymentMethodId)) {
      const existingMethod = paymentMethodsMap[rec.paymentMethodId];
      methodOptions.push({
        value: rec.paymentMethodId,
        label: existingMethod
          ? `${existingMethod.name} (Tạm ngưng)`
          : rec.paymentMethodName || rec.paymentMethodId,
      });
    }

    return (
      <div
        style={{
          padding: 12,
          background: '#f8fafc',
          border: '1px solid #e6f4ff',
          borderRadius: 8,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <Text strong style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
              Trạng thái
            </Text>
            <Select
              value={rec.status}
              onChange={(val) => handleStatusChange(s.id, val)}
              options={TUITION_STATUS_OPTIONS}
              style={{ width: '100%' }}
              disabled={saving}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
              Số tiền (VNĐ)
            </Text>
            <InputNumber
              min={0}
              step={50000}
              value={rec.paidAmount}
              onChange={(val) => handleAmountChange(s.id, val)}
              disabled={isDisabled}
              formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
              parser={(value) => value.replace(/,/g, '')}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <Text strong style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
              Người nhận
            </Text>
            <Select
              allowClear
              showSearch
              placeholder="Chọn người nhận"
              value={rec.receiverId || undefined}
              onChange={(val) => handleReceiverChange(s.id, val)}
              disabled={isDisabled}
              optionFilterProp="label"
              options={receiverOptions}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
              Hình thức thanh toán
            </Text>
            <Select
              allowClear
              showSearch
              placeholder="Chọn hình thức"
              value={rec.paymentMethodId || undefined}
              onChange={(val) => handlePaymentMethodChange(s.id, val)}
              disabled={isDisabled}
              optionFilterProp="label"
              options={methodOptions}
              style={{ width: '100%' }}
            />
          </div>
        </div>

        <div>
          <Text strong style={{ display: 'block', fontSize: 12, marginBottom: 4 }}>
            Ghi chú
          </Text>
          <Input
            placeholder="VD: Miễn giảm 50%, chuyển khoản..."
            value={rec.note}
            onChange={(e) => handleNoteChange(s.id, e.target.value)}
            disabled={saving}
          />
        </div>

        <div className="flex flex-wrap justify-between items-center gap-2 mt-0.5">
          <Text type="secondary" style={{ fontSize: 12 }}>
            {rec.paidAt && (rec.status === 'paid' || rec.status === 'discounted')
              ? `Thời gian ghi nhận: ${dayjs(rec.paidAt).format('DD/MM/YYYY HH:mm')}`
              : 'Chưa có thời gian thanh toán'}
          </Text>
          <Button size="small" type="primary" ghost onClick={() => toggleExpandRow(s.id)}>
            Thu gọn
          </Button>
        </div>
      </div>
    );
  };

  if (classStudents.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Lớp chưa có học sinh. Hãy thêm học sinh ở tab Thông tin."
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Summary Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          background: '#fafafa',
          borderRadius: 8,
          border: '1px solid #f0f0f0',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          <Tag color="blue" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Coins size={12} /> Mặc định: {formatCurrency(defaultTuition)}
          </Tag>
          <Button
            size="small"
            type={statusFilter === 'all' ? 'primary' : 'default'}
            onClick={() => setStatusFilter('all')}
          >
            Tất cả ({classStudents.length})
          </Button>
          <Button
            size="small"
            type={statusFilter === 'paid' ? 'primary' : 'default'}
            style={statusFilter !== 'paid' ? { borderColor: '#b7eb8f', color: '#389e0d', background: '#f6ffed' } : undefined}
            onClick={() => toggleStatusFilter('paid')}
          >
            Đã đóng: {stats.paidCount}
          </Button>
          <Button
            size="small"
            type={statusFilter === 'discounted' ? 'primary' : 'default'}
            style={statusFilter !== 'discounted' ? { borderColor: '#91caff', color: '#1677ff', background: '#e6f4ff' } : undefined}
            onClick={() => toggleStatusFilter('discounted')}
          >
            Miễn giảm: {stats.discountedCount}
          </Button>
          <Button
            size="small"
            type={statusFilter === 'unpaid' ? 'primary' : 'default'}
            style={statusFilter !== 'unpaid' ? { borderColor: '#ffe58f', color: '#d48806', background: '#fffbe6' } : undefined}
            onClick={() => toggleStatusFilter('unpaid')}
          >
            Chưa đóng: {stats.unpaidCount}
          </Button>
          <Button
            size="small"
            type={statusFilter === 'dropped' ? 'primary' : 'default'}
            onClick={() => toggleStatusFilter('dropped')}
          >
            Ngưng học: {stats.droppedCount}
          </Button>
          <Text strong style={{ fontSize: 13, color: '#389e0d', marginLeft: 4 }}>
            Tổng thu: {formatCurrency(stats.totalCollected)}
          </Text>
        </div>

        <Button
          size="small"
          icon={<CheckCheck size={14} color="#52c41a" />}
          onClick={handleMarkAllPaid}
          disabled={saving}
        >
          Đã đóng tất cả
        </Button>
      </div>

      <AdminResponsiveTable
        dataSource={filteredStudents}
        columns={columns}
        rowKey="id"
        loading={saving}
        pagination={{ pageSize: 8, size: 'small' }}
        size="small"
        scroll={{ x: 'max-content' }}
        expandable={{
          expandedRowKeys,
          showExpandColumn: false,
          expandedRowRender: renderExpandedRow,
        }}
      />

      {/* Save / Revert Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 8,
          paddingTop: 12,
          borderTop: '1px solid #f0f0f0',
        }}
      >
        <Button
          icon={<RotateCcw size={14} />}
          onClick={resetDraft}
          disabled={!hasChanges || saving}
        >
          Hoàn tác
        </Button>
        <Badge dot={hasChanges} offset={[-4, 4]}>
          <Button
            type="primary"
            icon={<Save size={14} />}
            onClick={handleSave}
            loading={saving}
            disabled={!hasChanges}
          >
            Lưu học phí
          </Button>
        </Badge>
      </div>
    </div>
  );
};

export default ClassTuitionPanel;
