// src/components/admin/ClassManager/ClassTuitionPanel.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Table,
  Select,
  InputNumber,
  Input,
  Button,
  Tag,
  Typography,
  Empty,
  Badge,
  message,
} from 'antd';
import { Save, RotateCcw, CheckCheck, Coins } from 'lucide-react';
import { saveClassTuition } from '../../../firebase/classService';

const { Text } = Typography;

const TUITION_STATUS_OPTIONS = [
  { value: 'unpaid', label: 'Chưa đóng' },
  { value: 'paid', label: 'Đã đóng' },
  { value: 'discounted', label: 'Miễn giảm' },
  { value: 'dropped', label: 'Đã ngưng học' },
];

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} đ`;

const ClassTuitionPanel = ({ selectedClass, students = [], onRefresh }) => {
  const defaultTuition = Number(selectedClass?.defaultTuition) || 0;
  const [draftRecords, setDraftRecords] = useState({});
  const [statusFilter, setStatusFilter] = useState('all');
  const [hasChanges, setHasChanges] = useState(false);
  const [saving, setSaving] = useState(false);

  const classStudents = useMemo(() => {
    const idSet = new Set(selectedClass?.studentIds || []);
    return students.filter((s) => idSet.has(s.id));
  }, [selectedClass, students]);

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
          }
        : {
            status: 'unpaid',
            paidAmount: 0,
            note: '',
          };
    });
    setDraftRecords(initial);
    setHasChanges(false);
  };

  useEffect(() => {
    resetDraft();
  }, [selectedClass, students]);

  const handleStatusChange = (studentId, nextStatus) => {
    setDraftRecords((prev) => {
      const current = prev[studentId] || { status: 'unpaid', paidAmount: 0, note: '' };
      let nextAmount = current.paidAmount;
      if (nextStatus === 'paid') {
        nextAmount = defaultTuition;
      } else if (nextStatus === 'unpaid' || nextStatus === 'dropped') {
        nextAmount = 0;
      }
      return {
        ...prev,
        [studentId]: {
          ...current,
          status: nextStatus,
          paidAmount: nextAmount,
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

  const handleMarkAllPaid = () => {
    setDraftRecords((prev) => {
      const next = { ...prev };
      classStudents.forEach((s) => {
        const current = next[s.id] || { status: 'unpaid', paidAmount: 0, note: '' };
        if (current.status !== 'dropped') {
          next[s.id] = {
            ...current,
            status: 'paid',
            paidAmount: defaultTuition,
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
      title: 'Học sinh',
      key: 'student',
      render: (_, s) => (
        <div>
          <Text strong>{s.name || s.username}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>{s.grade || 'N/A'}</div>
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      key: 'status',
      width: 145,
      render: (_, s) => {
        const rec = draftRecords[s.id] || { status: 'unpaid' };
        return (
          <Select
            size="small"
            value={rec.status}
            onChange={(val) => handleStatusChange(s.id, val)}
            options={TUITION_STATUS_OPTIONS}
            style={{ width: '100%' }}
            disabled={saving}
          />
        );
      },
    },
    {
      title: 'Số tiền (VNĐ)',
      key: 'paidAmount',
      width: 145,
      render: (_, s) => {
        const rec = draftRecords[s.id] || { status: 'unpaid', paidAmount: 0 };
        const isDisabled = rec.status === 'dropped' || rec.status === 'unpaid' || saving;
        return (
          <InputNumber
            size="small"
            min={0}
            step={50000}
            value={rec.paidAmount}
            onChange={(val) => handleAmountChange(s.id, val)}
            disabled={isDisabled}
            formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
            parser={(value) => value.replace(/,/g, '')}
            style={{ width: '100%' }}
          />
        );
      },
    },
    {
      title: 'Ghi chú',
      key: 'note',
      render: (_, s) => {
        const rec = draftRecords[s.id] || { note: '' };
        return (
          <Input
            size="small"
            placeholder="VD: Miễn giảm 50%..."
            value={rec.note}
            onChange={(e) => handleNoteChange(s.id, e.target.value)}
            disabled={saving}
          />
        );
      },
    },
  ];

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

      <Table
        dataSource={filteredStudents}
        columns={columns}
        rowKey="id"
        loading={saving}
        pagination={{ pageSize: 8, size: 'small' }}
        size="small"
        scroll={{ x: true }}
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
