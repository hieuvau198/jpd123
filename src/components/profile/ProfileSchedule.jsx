// src/components/profile/ProfileSchedule.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { Card, Tag, Typography, Spin, Button, DatePicker, Empty, Modal } from 'antd';
import { Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import dayjs from 'dayjs';
import {
  getSlotsByStudentId,
  getAllDefaultSlots,
  getSlotsByDateAndDefaultSlotId,
} from '../../firebase/slotService';
import { getAllClasses } from '../../firebase/classService';

const { Text } = Typography;

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];

const STATUS_CONFIG = {
  present: {
    label: 'Có mặt',
    color: 'success',
    bg: '#f6ffed',
    border: '#b7eb8f',
  },
  absent: {
    label: 'Vắng',
    color: 'error',
    bg: '#fff2f0',
    border: '#ffccc7',
  },
  pending: {
    label: 'Chưa diễn ra',
    color: 'warning',
    bg: '#fffbe6',
    border: '#ffe58f',
  },
};

const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const ProfileSchedule = ({ user }) => {
  const [scheduleList, setScheduleList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedWeekDate, setSelectedWeekDate] = useState(() => dayjs());

  // Modal state for viewing classmates in the same slot
  const [activeSlotModal, setActiveSlotModal] = useState(null);
  const [classmates, setClassmates] = useState([]);
  const [loadingClassmates, setLoadingClassmates] = useState(false);

  const currentStudentId = user?.id || user?.username;

  useEffect(() => {
    let active = true;

    const fetchSchedule = async () => {
      if (!currentStudentId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [studentSlots, defaultSlots, classesList] = await Promise.all([
          getSlotsByStudentId(currentStudentId, true),
          getAllDefaultSlots(),
          getAllClasses(),
        ]);

        if (!active) return;

        const defaultSlotsMap = (defaultSlots || []).reduce((acc, slot) => {
          acc[slot.id] = slot;
          return acc;
        }, {});

        const classesMap = (classesList || []).reduce((acc, cls) => {
          acc[cls.id] = cls;
          return acc;
        }, {});

        const merged = (studentSlots || []).map((item) => {
          const ds = defaultSlotsMap[item.defaultSlotId];
          const cls = item.classId ? classesMap[item.classId] : null;
          return {
            ...item,
            startTime: ds?.startTime || '',
            endTime: ds?.endTime || '',
            timeRange: ds ? `${ds.startTime} - ${ds.endTime}` : 'Tùy chỉnh',
            className: cls?.name || 'Chưa rõ',
          };
        });

        setScheduleList(merged);
      } catch (err) {
        console.error('Lỗi khi tải lịch học cá nhân:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchSchedule();

    return () => {
      active = false;
    };
  }, [currentStudentId]);

  const weekStart = useMemo(() => getMondayOfWeek(selectedWeekDate), [selectedWeekDate]);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => weekStart.add(i, 'day')),
    [weekStart]
  );

  const slotsByDate = useMemo(() => {
    const map = {};
    scheduleList.forEach((item) => {
      if (!item.date) return;
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    });
    Object.keys(map).forEach((dateKey) => {
      map[dateKey].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    });
    return map;
  }, [scheduleList]);

  // Only show days in the selected week that actually have at least 1 slot
  const activeDaysInWeek = useMemo(() => {
    return weekDays
      .map((dayObj, idx) => ({
        dayObj,
        dayLabel: WEEKDAY_LABELS[idx],
        dateStr: dayObj.format('YYYY-MM-DD'),
        daySlots: slotsByDate[dayObj.format('YYYY-MM-DD')] || [],
      }))
      .filter((item) => item.daySlots.length > 0);
  }, [weekDays, slotsByDate]);

  const handleOpenSlotDetail = async (slot, dayLabel) => {
    setActiveSlotModal({ ...slot, dayLabel });
    setClassmates([]);
    if (!slot.date || !slot.defaultSlotId) return;

    setLoadingClassmates(true);
    try {
      const list = await getSlotsByDateAndDefaultSlotId(slot.date, slot.defaultSlotId);
      setClassmates(list);
    } catch (err) {
      console.error('Lỗi tải danh sách bạn học cùng slot:', err);
    } finally {
      setLoadingClassmates(false);
    }
  };

  const todayStr = dayjs().format('YYYY-MM-DD');
  const weekRangeText = `${weekStart.format('DD/MM')} - ${weekStart.add(6, 'day').format('DD/MM/YYYY')}`;

  return (
    <Card
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CalendarIcon size={18} color="#722ed1" />
          <span>Lịch học theo tuần</span>
        </div>
      }
      styles={{ body: { padding: 14 } }}
    >
      {/* Week Navigation Bar (responsive, no horizontal overflow) */}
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
            onClick={() => setSelectedWeekDate((prev) => prev.subtract(1, 'week'))}
          />
          <DatePicker
            picker="week"
            value={selectedWeekDate}
            onChange={(val) => val && setSelectedWeekDate(val)}
            allowClear={false}
            style={{ maxWidth: 160 }}
          />
          <Button
            icon={<ChevronRight size={15} />}
            onClick={() => setSelectedWeekDate((prev) => prev.add(1, 'week'))}
          />
          <Button onClick={() => setSelectedWeekDate(dayjs())}>Tuần này</Button>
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
                {/* Day Header */}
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
                    {isToday && <Tag color="blue" style={{ margin: 0 }}>Hôm nay</Tag>}
                  </div>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {daySlots.length} buổi
                  </Text>
                </div>

                {/* Slots in that day */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {daySlots.map((slot) => {
                    const cfg = STATUS_CONFIG[slot.status] || STATUS_CONFIG.pending;
                    return (
                      <div
                        key={slot.id}
                        onClick={() => handleOpenSlotDetail(slot, dayLabel)}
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
                            <Tag color={slot.className !== 'Chưa rõ' ? 'purple' : 'default'} style={{ margin: 0, fontSize: 11 }}>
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
                          <Text type="secondary" style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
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

      {/* Modal danh sách học sinh trong cùng slot */}
      <Modal
        title={
          activeSlotModal ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Users size={18} color="#722ed1" />
              <span>
                {activeSlotModal.dayLabel} • {dayjs(activeSlotModal.date).format('DD/MM/YYYY')}
              </span>
              <Tag color="blue">{activeSlotModal.timeRange}</Tag>
              <Tag color={activeSlotModal.className !== 'Chưa rõ' ? 'purple' : 'default'}>
                {activeSlotModal.className}
              </Tag>
            </div>
          ) : null
        }
        open={Boolean(activeSlotModal)}
        onCancel={() => setActiveSlotModal(null)}
        footer={[
          <Button key="close" type="primary" onClick={() => setActiveSlotModal(null)}>
            Đóng
          </Button>,
        ]}
        destroyOnHidden
      >
        {loadingClassmates ? (
          <div style={{ textAlign: 'center', padding: '24px 0' }}>
            <Spin size="small" />
            <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 8 }}>
              Đang tải danh sách học sinh...
            </div>
          </div>
        ) : classmates.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="Không có thông tin học sinh trong slot này."
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Text type="secondary" style={{ fontSize: 13 }}>
              Tổng số học sinh trong slot: <strong>{classmates.length}</strong>
            </Text>
            {classmates.map((item) => {
              const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
              const isMe = item.studentId === currentStudentId;
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: `1px solid ${isMe ? '#91caff' : '#f0f0f0'}`,
                    background: isMe ? '#f0f7ff' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Text strong={isMe}>{item.studentName || item.studentId}</Text>
                    {isMe && <Tag color="blue">Bạn</Tag>}
                  </div>
                  <Tag color={cfg.color} style={{ margin: 0 }}>
                    {cfg.label}
                  </Tag>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </Card>
  );
};

export default ProfileSchedule;
