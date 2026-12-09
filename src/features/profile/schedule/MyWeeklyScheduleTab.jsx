import React from 'react';
import { Tag, Typography, Spin, Button, DatePicker, Empty } from 'antd';
import { Clock, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import dayjs from 'dayjs';
import { STATUS_CONFIG } from './scheduleConstants';

const { Text } = Typography;

const MyWeeklyScheduleTab = ({
  selectedWeekDate,
  onChangeWeekDate,
  weekRangeText,
  loading,
  activeDaysInWeek,
  todayStr,
  onOpenSlotDetail,
}) => (
  <>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 16,
        padding: '10px 12px',
        background: '#fafafa',
        borderRadius: 8,
        border: '1px solid #f0f0f0',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <Button
          icon={<ChevronLeft size={15} />}
          onClick={() => onChangeWeekDate(selectedWeekDate.subtract(1, 'week'))}
        />
        <DatePicker
          picker="week"
          value={selectedWeekDate}
          onChange={(val) => val && onChangeWeekDate(val)}
          allowClear={false}
          style={{ maxWidth: 160 }}
        />
        <Button
          icon={<ChevronRight size={15} />}
          onClick={() => onChangeWeekDate(selectedWeekDate.add(1, 'week'))}
        />
        <Button onClick={() => onChangeWeekDate(dayjs())}>Tuần này</Button>
      </div>

      <Text strong style={{ color: '#595959', fontSize: 13 }}>
        {weekRangeText}
      </Text>
    </div>

    {loading ? (
      <div style={{ textAlign: 'center', padding: '40px 0' }}>
        <Spin />
        <div style={{ fontSize: 13, color: '#8c8c8c', marginTop: 8 }}>Đang tải lịch học...</div>
      </div>
    ) : activeDaysInWeek.length === 0 ? (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Không có buổi học nào trong tuần này."
      />
    ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {activeDaysInWeek.map(({ dayObj, dayLabel, dateStr, daySlots }) => {
          const isToday = dateStr === todayStr;

          return (
            <div
              key={dateStr}
              style={{
                border: `1px solid ${isToday ? '#1677ff' : '#f0f0f0'}`,
                borderRadius: 10,
                background: isToday ? '#f0f7ff' : '#fff',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                  paddingBottom: 6,
                  borderBottom: `1px solid ${isToday ? '#bae0ff' : '#f0f0f0'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Text strong style={{ color: isToday ? '#1677ff' : '#262626', fontSize: 14 }}>
                    {dayLabel}
                  </Text>
                  <Text style={{ fontSize: 13, color: isToday ? '#1677ff' : '#8c8c8c' }}>
                    {dayObj.format('DD/MM/YYYY')}
                  </Text>
                  {isToday && (
                    <Tag color="blue" style={{ margin: 0 }}>
                      Hôm nay
                    </Tag>
                  )}
                </div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {daySlots.length} buổi
                </Text>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {daySlots.map((slot) => {
                  const cfg = STATUS_CONFIG[slot.status] || STATUS_CONFIG.pending;
                  return (
                    <div
                      key={slot.id}
                      onClick={() => onOpenSlotDetail(slot, dayLabel)}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: cfg.bg,
                        border: `1px solid ${cfg.border}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            fontWeight: 600,
                            fontSize: 14,
                            color: '#262626',
                            flexWrap: 'wrap',
                          }}
                        >
                          <Clock size={14} />
                          <span>{slot.timeRange}</span>
                          <Tag
                            color={slot.className !== 'Chưa rõ' ? 'purple' : 'default'}
                            style={{ margin: 0, fontSize: 11 }}
                          >
                            {slot.className}
                          </Tag>
                        </div>
                        {slot.note && (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {slot.note}
                          </Text>
                        )}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Tag color={cfg.color} style={{ margin: 0 }}>
                          {cfg.label}
                        </Tag>
                        <Text
                          type="secondary"
                          style={{
                            fontSize: 12,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Users size={13} /> Xem lớp
                        </Text>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </>
);

export default MyWeeklyScheduleTab;
