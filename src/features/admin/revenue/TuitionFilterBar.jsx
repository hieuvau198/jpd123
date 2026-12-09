import React from 'react';
import { Select, DatePicker, Input, Button } from 'antd';
import { RotateCcw, Search, ArrowDownAZ, ArrowUpZA } from 'lucide-react';
import { TUITION_STATUS_OPTIONS } from './tuitionConstants';

const TuitionFilterBar = ({
  filterMonth,
  onMonthChange,
  availableClasses,
  effectiveFilterClassId,
  onClassChange,
  filterStatus,
  onStatusChange,
  subjects,
  filterSubjectId,
  onSubjectChange,
  teachers,
  filterTeacherId,
  onTeacherChange,
  receivers,
  filterReceiverId,
  onReceiverChange,
  paymentMethods,
  filterPaymentMethodId,
  onPaymentMethodChange,
  searchText,
  onSearchChange,
  sortOrder,
  onSortOrderChange,
  onReset,
}) => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 10,
      padding: '12px 14px',
      background: '#fafafa',
      border: '1px solid #f0f0f0',
      borderRadius: 8,
    }}
  >
    <DatePicker
      picker="month"
      value={filterMonth}
      onChange={onMonthChange}
      format="MM/YYYY"
      placeholder="Tất cả tháng"
      allowClear
      style={{ width: 135 }}
    />

    <Select
      allowClear
      showSearch
      placeholder={availableClasses.length > 0 ? 'Chọn lớp học' : 'Không có lớp trong tháng'}
      value={effectiveFilterClassId}
      onChange={onClassChange}
      optionFilterProp="label"
      options={availableClasses.map((c) => ({ value: c.id, label: c.name }))}
      style={{ minWidth: 180 }}
    />

    <Select
      allowClear
      placeholder="Trạng thái"
      value={filterStatus}
      onChange={onStatusChange}
      options={TUITION_STATUS_OPTIONS}
      style={{ minWidth: 145 }}
    />

    <Select
      allowClear
      showSearch
      placeholder="Môn học"
      value={filterSubjectId}
      onChange={onSubjectChange}
      optionFilterProp="label"
      options={subjects.map((s) => ({ value: s.id, label: s.name }))}
      style={{ minWidth: 150 }}
    />

    <Select
      allowClear
      showSearch
      placeholder="Giáo viên"
      value={filterTeacherId}
      onChange={onTeacherChange}
      optionFilterProp="label"
      options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
      style={{ minWidth: 160 }}
    />

    <Select
      allowClear
      showSearch
      placeholder="Người nhận"
      value={filterReceiverId}
      onChange={onReceiverChange}
      optionFilterProp="label"
      options={receivers.map((r) => ({
        value: r.id,
        label: `${r.name || r.username} (${r.role === 'Admin' ? 'Admin' : 'GV'})`,
      }))}
      style={{ minWidth: 160 }}
    />

    <Select
      allowClear
      showSearch
      placeholder="Hình thức thanh toán"
      value={filterPaymentMethodId}
      onChange={onPaymentMethodChange}
      optionFilterProp="label"
      options={paymentMethods.map((m) => ({ value: m.id, label: m.name }))}
      style={{ minWidth: 170 }}
    />

    <Input
      allowClear
      prefix={<Search size={14} color="#8c8c8c" />}
      placeholder="Tìm tên học sinh..."
      value={searchText}
      onChange={(e) => onSearchChange(e.target.value)}
      style={{ width: 185 }}
    />

    <Select
      value={sortOrder}
      onChange={onSortOrderChange}
      options={[
        {
          value: 'az',
          label: (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ArrowDownAZ size={14} /> Tên A → Z
            </span>
          ),
        },
        {
          value: 'za',
          label: (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <ArrowUpZA size={14} /> Tên Z → A
            </span>
          ),
        },
      ]}
      style={{ width: 135 }}
    />

    <Button
      type="link"
      size="small"
      icon={<RotateCcw size={13} />}
      onClick={onReset}
      style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
    >
      Mặc định
    </Button>
  </div>
);

export default TuitionFilterBar;
