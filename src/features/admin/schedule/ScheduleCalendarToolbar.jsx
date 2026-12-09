import React from 'react';
import { Segmented, DatePicker, Button, Select, Popconfirm } from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Trash2,
  BookOpen,
  User,
  RotateCcw,
} from 'lucide-react';
import dayjs from 'dayjs';
import { normalizeVietnamese } from '@/shared/utils/textUtils';

const ScheduleCalendarToolbar = ({
  viewMode,
  onChangeViewMode,
  selectedDate,
  onChangeDate,
  onStep,
  rangeLabel,
  loading,
  onRefresh,
  devDeleting,
  onDeleteAllDev,
  teachers,
  subjects,
  filterTeacherId,
  onChangeTeacher,
  filterSubjectId,
  onChangeSubject,
}) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
      padding: '10px 14px',
      marginBottom: 16,
      background: '#fafafa',
      border: '1px solid #f0f0f0',
      borderRadius: 8,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <Segmented
        value={viewMode}
        onChange={onChangeViewMode}
        options={[
          { value: 'day', label: 'Ngày' },
          { value: 'week', label: 'Tuần' },
          { value: 'month', label: 'Tháng' },
        ]}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Button icon={<ChevronLeft size={15} />} onClick={() => onStep(-1)} />
        <DatePicker
          picker={viewMode === 'day' ? 'date' : viewMode}
          value={selectedDate}
          onChange={(val) => val && onChangeDate(val)}
          allowClear={false}
          format={viewMode === 'month' ? 'MM/YYYY' : viewMode === 'day' ? 'DD/MM/YYYY' : undefined}
        />
        <Button icon={<ChevronRight size={15} />} onClick={() => onStep(1)} />
        <Button onClick={() => onChangeDate(dayjs())}>Hôm nay</Button>
      </div>
    </div>

    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <span style={{ fontWeight: 600, color: '#595959', fontSize: 13 }}>{rangeLabel}</span>
      <Button icon={<RefreshCw size={15} />} onClick={onRefresh} loading={loading}>
        Làm mới
      </Button>
      <Popconfirm
        title="Xóa tất cả buổi học (Dev)?"
        description="Toàn bộ dữ liệu buổi học của học sinh sẽ bị xóa vĩnh viễn (không xóa slot mặc định)."
        onConfirm={onDeleteAllDev}
        okText="Xóa tất cả"
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
      >
        <Button danger icon={<Trash2 size={15} />} loading={devDeleting}>
          Xóa tất cả (Dev)
        </Button>
      </Popconfirm>
    </div>

    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        flexWrap: 'wrap',
        width: '100%',
        paddingTop: 8,
        borderTop: '1px solid #f0f0f0',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 220px', maxWidth: 280 }}>
        <User size={15} style={{ color: '#595959', flexShrink: 0 }} />
        <Select
          allowClear
          showSearch
          placeholder="Lọc theo giáo viên"
          value={filterTeacherId}
          onChange={onChangeTeacher}
          filterOption={(input, option) =>
            normalizeVietnamese(option?.label || '').includes(normalizeVietnamese(input))
          }
          options={teachers.map((t) => ({
            value: t.id,
            label: t.name || t.username || 'Unnamed',
          }))}
          style={{ width: '100%' }}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 220px', maxWidth: 280 }}>
        <BookOpen size={15} style={{ color: '#595959', flexShrink: 0 }} />
        <Select
          allowClear
          showSearch
          placeholder="Lọc theo môn học"
          value={filterSubjectId}
          onChange={onChangeSubject}
          filterOption={(input, option) =>
            normalizeVietnamese(option?.label || '').includes(normalizeVietnamese(input))
          }
          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
          style={{ width: '100%' }}
        />
      </div>

      {(filterTeacherId || filterSubjectId) && (
        <Button
          icon={<RotateCcw size={14} />}
          onClick={() => {
            onChangeTeacher(undefined);
            onChangeSubject(undefined);
          }}
        >
          Xóa bộ lọc
        </Button>
      )}
    </div>
  </div>
);

export default ScheduleCalendarToolbar;
