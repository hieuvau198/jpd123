import React from 'react';
import { Button, Tag, Empty, Tooltip, Typography } from 'antd';
import { Clock, Users, UserCheck } from 'lucide-react';
import { WEEKDAY_LABELS, getMondayOfWeek, getWeekdayIndexMon0 } from '@/shared/utils/dateUtils';

const { Text } = Typography;

const SlotPill = ({ dateStr, ds, classGroups, onOpenSlot }) => {
  const count = classGroups.reduce((sum, g) => sum + g.attendees.length, 0);
  const tooltipTitle =
    classGroups.length > 0
      ? classGroups.map((g) => `${g.className} (${g.attendees.length} HS)`).join(', ')
      : 'Nhấn để thêm lớp / học sinh';

  return (
    <Tooltip title={tooltipTitle}>
      <div
        onClick={() => onOpenSlot(dateStr, ds)}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
          padding: '5px 8px',
          borderRadius: 6,
          background: count > 0 ? '#e6f4ff' : '#fafafa',
          border: `1px solid ${count > 0 ? '#bae0ff' : '#f0f0f0'}`,
          fontSize: 12,
          cursor: 'pointer',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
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
            {classGroups.length > 0 ? `${classGroups.length} lớp` : '0'}
          </span>
        </div>
        {classGroups.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>
            {classGroups.map((g) => (
              <Tag
                key={g.classId || '__unknown__'}
                color={g.classId ? 'purple' : 'default'}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSlot(dateStr, ds, g.classId);
                }}
                style={{ margin: 0, fontSize: 10, lineHeight: '16px', padding: '0 5px' }}
              >
                {g.className}
              </Tag>
            ))}
          </div>
        )}
      </div>
    </Tooltip>
  );
};

export const ScheduleDayView = ({
  defaultSlots,
  selectedDate,
  getClassGroupsForSlot,
  onOpenSlot,
  onOpenQuickAttendance,
}) => {
  if (defaultSlots.length === 0) {
    return <Empty description="Chưa có slot mặc định nào. Hãy thêm ở mục Slot." />;
  }

  const dateStr = selectedDate.format('YYYY-MM-DD');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {defaultSlots.map((ds) => {
        const classGroups = getClassGroupsForSlot(dateStr, ds.id);
        const totalCount = classGroups.reduce((sum, g) => sum + g.attendees.length, 0);
        const hasCustomTitle = ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}`;

        return (
          <div
            key={ds.id}
            onClick={() => onOpenSlot(dateStr, ds)}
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
              cursor: 'pointer',
              transition: 'border-color 0.2s, box-shadow 0.2s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#91caff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#f0f0f0';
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
                {hasCustomTitle && <div style={{ fontSize: 12, color: '#8c8c8c' }}>{ds.title}</div>}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {classGroups.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Chưa có lớp dạy slot này
                </Text>
              ) : (
                classGroups.map((grp) => (
                  <Tag
                    key={grp.classId || '__unknown__'}
                    color={grp.classId ? 'purple' : 'default'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenSlot(dateStr, ds, grp.classId);
                    }}
                    style={{ margin: 0, padding: '4px 10px', fontSize: 13, cursor: 'pointer' }}
                  >
                    {grp.className} ({grp.attendees.length} HS)
                  </Tag>
                ))
              )}
              <Tag
                color={totalCount > 0 ? 'blue' : 'default'}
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
                <Users size={13} /> {totalCount} HS
              </Tag>
              <Button
                size="small"
                type="primary"
                ghost
                icon={<UserCheck size={14} />}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAttendance({ dateStr, defaultSlot: ds });
                }}
              >
                Điểm danh nhanh
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ScheduleWeekView = ({
  defaultSlots,
  selectedDate,
  todayStr,
  getClassGroupsForSlot,
  onOpenSlot,
}) => {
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
              {defaultSlots.map((ds) => (
                <SlotPill
                  key={ds.id}
                  dateStr={dateStr}
                  ds={ds}
                  classGroups={getClassGroupsForSlot(dateStr, ds.id)}
                  onOpenSlot={onOpenSlot}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const ScheduleMonthView = ({
  defaultSlots,
  selectedDate,
  todayStr,
  getClassGroupsForSlot,
  onOpenSlot,
}) => {
  if (defaultSlots.length === 0) {
    return <Empty description="Chưa có slot mặc định nào. Hãy thêm ở mục Slot." />;
  }

  const monthStart = selectedDate.startOf('month');
  const daysInMonth = selectedDate.daysInMonth();
  const startOffset = getWeekdayIndexMon0(monthStart);
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells = Array.from({ length: totalCells }, (_, idx) => {
    const dayNum = idx - startOffset + 1;
    if (dayNum < 1 || dayNum > daysInMonth) return null;
    return monthStart.date(dayNum);
  });

  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ minWidth: 780 }}>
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
                {defaultSlots.map((ds) => (
                  <SlotPill
                    key={ds.id}
                    dateStr={dateStr}
                    ds={ds}
                    classGroups={getClassGroupsForSlot(dateStr, ds.id)}
                    onOpenSlot={onOpenSlot}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
