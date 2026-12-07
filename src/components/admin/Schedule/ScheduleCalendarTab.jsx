// src/components/admin/Schedule/ScheduleCalendarTab.jsx
import React, { useState, useMemo } from 'react';
import { Segmented, DatePicker, Button, Tag, Empty, Tooltip, Spin } from 'antd';
import { ChevronLeft, ChevronRight, RefreshCw, Clock, Users } from 'lucide-react';
import dayjs from 'dayjs';

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];

const STATUS_COLOR = {
  present: 'success',
  absent: 'error',
  pending: 'warning',
};

const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const ScheduleCalendarTab = ({ defaultSlots = [], allSlots = [], loading = false, onRefresh }) => {
  const [viewMode, setViewMode] = useState('day'); // 'day' | 'week' | 'month'
  const [selectedDate, setSelectedDate] = useState(() => dayjs());

  const slotsByDateAndDefaultId = useMemo(() => {
    const map = {};
    (allSlots || []).forEach((slot) => {
      if (!slot?.date || !slot?.defaultSlotId) return;
      const key = `${slot.date}__${slot.defaultSlotId}`;
      if (!map[key]) map[key] = [];
      map[key].push(slot);
    });
    return map;
  }, [allSlots]);

  const getAttendees = (dateStr, defaultSlotId) => {
    return slotsByDateAndDefaultId[`${dateStr}__${defaultSlotId}`] || [];
  };

  const handleStep = (direction) => {
    const unit = viewMode === 'day' ? 'day' : viewMode === 'week' ? 'week' : 'month';
    setSelectedDate((prev) => prev.add(direction, unit));
  };

  const todayStr = dayjs().format('YYYY-MM-DD');

  const renderRangeLabel = () => {
    if (viewMode === 'day') {
      const dayIdx = selectedDate.day() === 0 ? 6 : selectedDate.day() - 1;
      return `${WEEKDAY_LABELS[dayIdx]}, ${selectedDate.format('DD/MM/YYYY')}`;
    }
    if (viewMode === 'week') {
      const start = getMondayOfWeek(selectedDate);
      const end = start.add(6, 'day');
      return `${start.format('DD/MM')} - ${end.format('DD/MM/YYYY')}`;
    }
    return `Tháng ${selectedDate.format('MM/YYYY')}`;
  };

  const renderDayView = () => {
    if (defaultSlots.length === 0) {
      return <Empty description="Chưa có slot mặc định nào. Hãy thêm ở mục Slot." />;
    }

    const dateStr = selectedDate.format('YYYY-MM-DD');

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {defaultSlots.map((ds) => {
          const attendees = getAttendees(dateStr, ds.id);
          const hasCustomTitle = ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}`;

          return (
            <div
              key={ds.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                padding: '14px 18px',
                border: '1px solid #f0f0f0',
                borderRadius: 10,
                background: '#fff',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 8,
                    background: '#f0f5ff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Clock size={18} color="#1890ff" />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15, color: '#262626' }}>
                    {ds.startTime} - {ds.endTime}
                  </div>
                  {hasCustomTitle && (
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>{ds.title}</div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {attendees.map((att) => (
                  <Tag key={att.id} color={STATUS_COLOR[att.status] || 'default'} style={{ margin: 0 }}>
                    {att.studentName || att.studentId}
                  </Tag>
                ))}
                <Tag
                  color={attendees.length > 0 ? 'blue' : 'default'}
                  style={{
                    margin: 0,
                    padding: '3px 10px',
                    fontSize: 13,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Users size={13} /> {attendees.length} học sinh
                </Tag>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSlotPill = (dateStr, ds) => {
    const attendees = getAttendees(dateStr, ds.id);
    const count = attendees.length;
    const tooltipTitle =
      count > 0
        ? attendees.map((a) => a.studentName || a.studentId).join(', ')
        : 'Chưa có học sinh';

    return (
      <Tooltip key={ds.id} title={tooltipTitle}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 6,
            padding: '5px 8px',
            borderRadius: 6,
            background: count > 0 ? '#e6f4ff' : '#fafafa',
            border: `1px solid ${count > 0 ? '#bae0ff' : '#f0f0f0'}`,
            fontSize: 12,
          }}
        >
          <span style={{ fontWeight: 500, color: '#262626', whiteSpace: 'nowrap' }}>
            {ds.startTime} - {ds.endTime}
          </span>
          <span
            style={{
              fontWeight: 600,
              color: count > 0 ? '#1677ff' : '#8c8c8c',
              whiteSpace: 'nowrap',
            }}
          >
            {count} HS
          </span>
        </div>
      </Tooltip>
    );
  };

  const renderWeekView = () => {
    if (defaultSlots.length === 0) {
      return <Empty description="Chưa có slot mặc định nào. Hãy thêm ở mục Slot." />;
    }

    const weekStart = getMondayOfWeek(selectedDate);
    const days = Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day'));

    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 10,
        }}
      >
        {days.map((dayObj, idx) => {
          const dateStr = dayObj.format('YYYY-MM-DD');
          const isToday = dateStr === todayStr;

          return (
            <div
              key={dateStr}
              style={{
                border: `1px solid ${isToday ? '#1677ff' : '#f0f0f0'}`,
                borderRadius: 10,
                padding: 10,
                background: '#fff',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingBottom: 6,
                  borderBottom: '1px solid #f0f0f0',
                }}
              >
                <span style={{ fontWeight: 600, color: isToday ? '#1677ff' : '#262626', fontSize: 13 }}>
                  {WEEKDAY_LABELS[idx]}
                </span>
                <span style={{ fontSize: 12, color: isToday ? '#1677ff' : '#8c8c8c' }}>
                  {dayObj.format('DD/MM')}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {defaultSlots.map((ds) => renderSlotPill(dateStr, ds))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderMonthView = () => {
    if (defaultSlots.length === 0) {
      return <Empty description="Chưa có slot mặc định nào. Hãy thêm ở mục Slot." />;
    }

    const monthStart = selectedDate.startOf('month');
    const daysInMonth = selectedDate.daysInMonth();
    const startOffset = monthStart.day() === 0 ? 6 : monthStart.day() - 1; // 0 = Mon, 6 = Sun
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells = Array.from({ length: totalCells }, (_, idx) => {
      const dayNum = idx - startOffset + 1;
      if (dayNum < 1 || dayNum > daysInMonth) return null;
      return monthStart.date(dayNum);
    });

    return (
      <div style={{ overflowX: 'auto' }}>
        <div style={{ minWidth: 780 }}>
          {/* Weekday Headers */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              gap: 6,
              marginBottom: 6,
            }}
          >
            {WEEKDAY_LABELS.map((label) => (
              <div
                key={label}
                style={{
                  textAlign: 'center',
                  fontWeight: 600,
                  fontSize: 13,
                  color: '#595959',
                  padding: '6px 0',
                  background: '#fafafa',
                  borderRadius: 6,
                }}
              >
                {label}
              </div>
            ))}
          </div>

          {/* Calendar Cells */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
              gap: 6,
            }}
          >
            {cells.map((dayObj, idx) => {
              if (!dayObj) {
                return (
                  <div
                    key={`empty-${idx}`}
                    style={{
                      minHeight: 90,
                      background: '#fafafa',
                      borderRadius: 8,
                      border: '1px dashed #f0f0f0',
                    }}
                  />
                );
              }

              const dateStr = dayObj.format('YYYY-MM-DD');
              const isToday = dateStr === todayStr;

              return (
                <div
                  key={dateStr}
                  style={{
                    minHeight: 90,
                    padding: 8,
                    borderRadius: 8,
                    border: `1px solid ${isToday ? '#1677ff' : '#f0f0f0'}`,
                    background: '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 12,
                      color: isToday ? '#1677ff' : '#262626',
                      marginBottom: 2,
                    }}
                  >
                    {dayObj.date()}
                  </div>
                  {defaultSlots.map((ds) => renderSlotPill(dateStr, ds))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Filter & Navigation Bar */}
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
            onChange={setViewMode}
            options={[
              { value: 'day', label: 'Ngày' },
              { value: 'week', label: 'Tuần' },
              { value: 'month', label: 'Tháng' },
            ]}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Button icon={<ChevronLeft size={15} />} onClick={() => handleStep(-1)} />
            <DatePicker
              picker={viewMode === 'day' ? 'date' : viewMode}
              value={selectedDate}
              onChange={(val) => val && setSelectedDate(val)}
              allowClear={false}
              format={viewMode === 'month' ? 'MM/YYYY' : viewMode === 'day' ? 'DD/MM/YYYY' : undefined}
            />
            <Button icon={<ChevronRight size={15} />} onClick={() => handleStep(1)} />
            <Button onClick={() => setSelectedDate(dayjs())}>Hôm nay</Button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 600, color: '#595959', fontSize: 13 }}>{renderRangeLabel()}</span>
          <Button icon={<RefreshCw size={15} />} onClick={onRefresh} loading={loading}>
            Làm mới
          </Button>
        </div>
      </div>

      <Spin spinning={loading}>
        {viewMode === 'day' && renderDayView()}
        {viewMode === 'week' && renderWeekView()}
        {viewMode === 'month' && renderMonthView()}
      </Spin>
    </div>
  );
};

export default ScheduleCalendarTab;
