import React from 'react';
import { Select, DatePicker, Input, Button } from 'antd';
import { RotateCcw, Search, ArrowDownAZ, ArrowUpZA } from 'lucide-react';
import { TUITION_STATUS_OPTIONS } from './tuitionConstants';

const TuitionFilterBar = ({
  filterMonth,
  onMonthChange,
  courses = [],
  filterCourseId,
  onCourseChange,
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
  <div className="flex flex-wrap items-center gap-2.5 p-2.5 sm:px-3.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
    <DatePicker
      picker="month"
      value={filterMonth}
      onChange={onMonthChange}
      format="MM/YYYY"
      placeholder="Tất cả tháng"
      allowClear
      className="w-full sm:w-[135px]"
    />

    {courses.length > 0 && (
      <Select
        allowClear
        showSearch
        placeholder="Khóa học"
        value={filterCourseId}
        onChange={onCourseChange}
        optionFilterProp="label"
        options={courses.map((c) => ({ value: c.id, label: c.name }))}
        className="w-full sm:w-auto sm:min-w-[170px]"
      />
    )}

    <Select
      allowClear
      showSearch
      placeholder={availableClasses.length > 0 ? 'Chọn lớp học' : 'Không có lớp trong tháng'}
      value={effectiveFilterClassId}
      onChange={onClassChange}
      optionFilterProp="label"
      options={availableClasses.map((c) => ({ value: c.id, label: c.name }))}
      className="w-full sm:w-auto sm:min-w-[180px]"
    />

    <Select
      allowClear
      placeholder="Trạng thái"
      value={filterStatus}
      onChange={onStatusChange}
      options={TUITION_STATUS_OPTIONS}
      className="w-full sm:w-auto sm:min-w-[145px]"
    />

    <Select
      allowClear
      showSearch
      placeholder="Môn học"
      value={filterSubjectId}
      onChange={onSubjectChange}
      optionFilterProp="label"
      options={subjects.map((s) => ({ value: s.id, label: s.name }))}
      className="w-full sm:w-auto sm:min-w-[150px]"
    />

    <Select
      allowClear
      showSearch
      placeholder="Giáo viên"
      value={filterTeacherId}
      onChange={onTeacherChange}
      optionFilterProp="label"
      options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
      className="w-full sm:w-auto sm:min-w-[160px]"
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
      className="w-full sm:w-auto sm:min-w-[160px]"
    />

    <Select
      allowClear
      showSearch
      placeholder="Hình thức thanh toán"
      value={filterPaymentMethodId}
      onChange={onPaymentMethodChange}
      optionFilterProp="label"
      options={paymentMethods.map((m) => ({ value: m.id, label: m.name }))}
      className="w-full sm:w-auto sm:min-w-[170px]"
    />

    <Input
      allowClear
      prefix={<Search size={14} color="#8c8c8c" />}
      placeholder="Tìm tên học sinh..."
      value={searchText}
      onChange={(e) => onSearchChange(e.target.value)}
      className="w-full sm:w-[185px]"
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
      className="w-full sm:w-[135px]"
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
