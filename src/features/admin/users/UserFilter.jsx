// src/components/admin/UserManager/UserFilter.jsx
import React from 'react';
import { Select, Button } from 'antd';
import { ArrowUpDown, GraduationCap, Shield, RotateCcw } from 'lucide-react';

const SORT_OPTIONS = [
  { value: 'coin_desc', label: 'Điểm cao nhất' },
  { value: 'coin_asc', label: 'Điểm thấp nhất' },
  { value: 'last_attempt_desc', label: 'Hoạt động gần nhất' },
  { value: 'last_attempt_asc', label: 'Ngừng hoạt động lâu nhất' },
];

const ROLE_OPTIONS = [
  { value: 'Student', label: 'Student' },
  { value: 'Teacher', label: 'Teacher' },
  { value: 'Admin', label: 'Admin' },
];

const USER_STATUS_OPTIONS = [
  { value: 'active', label: 'Đang học / Đang dạy' },
  { value: 'inactive', label: 'Đã nghỉ / Đã nghỉ dạy' },
];

const UserFilter = ({
  sortBy,
  setSortBy,
  selectedGrades,
  setSelectedGrades,
  selectedRole,
  setSelectedRole,
  selectedStatus,
  setSelectedStatus,
  gradesData,
  onReset,
}) => {
  const hasActiveFilters = Boolean(
    sortBy || selectedGrades.length > 0 || selectedRole || selectedStatus
  );

  return (
    <div
      style={{
        marginBottom: 16,
        padding: '10px 14px',
        background: '#fafafa',
        border: '1px solid #f0f0f0',
        borderRadius: 8,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      {/* Sort */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 240px', minWidth: 220 }}>
        <ArrowUpDown size={15} style={{ color: '#595959', flexShrink: 0 }} />
        <Select
          allowClear
          placeholder="Sắp xếp theo..."
          value={sortBy}
          onChange={setSortBy}
          options={SORT_OPTIONS}
          style={{ width: '100%' }}
          size="middle"
        />
      </div>

      {/* Grade multi-select */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1.5 1 240px', minWidth: 200 }}>
        <GraduationCap size={16} style={{ color: '#595959', flexShrink: 0 }} />
        <Select
          mode="multiple"
          allowClear
          maxTagCount="responsive"
          placeholder="Chọn Grade (nhiều)"
          value={selectedGrades}
          onChange={setSelectedGrades}
          options={gradesData.map((grade) => ({ value: grade, label: grade }))}
          style={{ width: '100%' }}
          size="middle"
        />
      </div>

      {/* Role */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 160px', minWidth: 140 }}>
        <Shield size={15} style={{ color: '#595959', flexShrink: 0 }} />
        <Select
          allowClear
          placeholder="Chọn Role"
          value={selectedRole}
          onChange={setSelectedRole}
          options={ROLE_OPTIONS}
          style={{ width: '100%' }}
          size="middle"
        />
      </div>

      {/* Status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 1 190px', minWidth: 165 }}>
        <Select
          allowClear
          placeholder="Trạng thái"
          value={selectedStatus}
          onChange={setSelectedStatus}
          options={USER_STATUS_OPTIONS}
          style={{ width: '100%' }}
          size="middle"
        />
      </div>

      {/* Reset button */}
      {hasActiveFilters && (
        <Button
          type="link"
          size="small"
          icon={<RotateCcw size={13} />}
          onClick={onReset}
          style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          Xóa lọc
        </Button>
      )}
    </div>
  );
};

export default UserFilter;
