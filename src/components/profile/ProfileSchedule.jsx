// src/components/profile/ProfileSchedule.jsx
import React, { useEffect, useState, useMemo } from 'react';
import {
  Card,
  Tag,
  Typography,
  Spin,
  Button,
  DatePicker,
  Empty,
  Modal,
  Tabs,
  Select,
  Tooltip,
  Input,
  message,
} from 'antd';
import {
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  Users,
  Globe,
  RotateCcw,
  UserPlus,
  XCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  getSlotsByStudentId,
  getAllDefaultSlots,
  getSlotsByDateAndDefaultSlotId,
  getAllSlots,
} from '../../firebase/slotService';
import { getAllClasses } from '../../firebase/classService';
import { getAllSubjects } from '../../firebase/subjectService';
import { getAllUsers } from '../../firebase/userService';
import {
  getSlotRequestsByStudent,
  createSlotRequest,
  deleteSlotRequest,
} from '../../firebase/slotRequestService';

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

const getWeekdayIndexMon0 = (date) => {
  const d = dayjs(date).day();
  return d === 0 ? 6 : d - 1;
};

const ProfileSchedule = ({ user }) => {
  const [activeTab, setActiveTab] = useState('my');
  const [scheduleList, setScheduleList] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [requestActionKey, setRequestActionKey] = useState(null);
  const [selectedWeekDate, setSelectedWeekDate] = useState(() => dayjs());

  // Filters for Tab 2 (Center public schedule - by day)
  const [publicDate, setPublicDate] = useState(() => dayjs());
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);

  // Modal state for viewing classmates in the same slot (Tab 1)
  const [activeSlotModal, setActiveSlotModal] = useState(null);
  const [classmates, setClassmates] = useState([]);
  const [loadingClassmates, setLoadingClassmates] = useState(false);

  // Modal state for viewing public session attendees (Tab 2)
  const [activePublicSession, setActivePublicSession] = useState(null);

  // Modal state for registering into an empty slot (Tab 2)
  const [emptySlotModal, setEmptySlotModal] = useState(null);
  const [emptySlotClassId, setEmptySlotClassId] = useState('');
  const [emptySlotNote, setEmptySlotNote] = useState('');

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
        const [
          studentSlots,
          defaultSlotsList,
          classesList,
          allSlotsList,
          subjectsList,
          usersList,
          requestsList,
        ] = await Promise.all([
          getSlotsByStudentId(currentStudentId, true),
          getAllDefaultSlots(),
          getAllClasses(),
          getAllSlots(),
          getAllSubjects(),
          getAllUsers(),
          getSlotRequestsByStudent(currentStudentId),
        ]);

        if (!active) return;

        setDefaultSlots(defaultSlotsList || []);
        setClasses(classesList || []);
        setAllSlots(allSlotsList || []);
        setSubjects(subjectsList || []);
        setUsers(usersList || []);
        setMyRequests(requestsList || []);

        const defaultSlotsMap = (defaultSlotsList || []).reduce((acc, slot) => {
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
        console.error('Lỗi khi tải lịch học:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchSchedule();

    return () => {
      active = false;
    };
  }, [currentStudentId]);

  const defaultSlotsMap = useMemo(() => {
    const map = {};
    defaultSlots.forEach((ds) => {
      map[ds.id] = ds;
    });
    return map;
  }, [defaultSlots]);

  const classesMap = useMemo(() => {
    const map = {};
    classes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [classes]);

  const subjectsMap = useMemo(() => {
    const map = {};
    subjects.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [subjects]);

  const teachers = useMemo(() => users.filter((u) => u.role === 'Teacher'), [users]);

  const myEnrolledClasses = useMemo(
    () =>
      classes.filter(
        (c) =>
          Array.isArray(c.studentIds) &&
          c.studentIds.includes(currentStudentId) &&
          c.status !== 'cancelled'
      ),
    [classes, currentStudentId]
  );

  const myPendingRequestsMap = useMemo(() => {
    const map = {};
    myRequests.forEach((req) => {
      if (req.status === 'pending') {
        const key = `${req.date}__${req.defaultSlotId}__${req.classId || ''}`;
        map[key] = req;
      }
    });
    return map;
  }, [myRequests]);

  const myPendingSlotRequestsBySlotKey = useMemo(() => {
    const map = {};
    myRequests.forEach((req) => {
      if (req.status === 'pending') {
        const key = `${req.date}__${req.defaultSlotId}`;
        if (!map[key]) map[key] = req;
      }
    });
    return map;
  }, [myRequests]);

  const openEmptySlotRegisterModal = (emptyItem, dayLabel) => {
    setEmptySlotModal({ ...emptyItem, dayLabel });
    setEmptySlotClassId(myEnrolledClasses[0]?.id || '');
    setEmptySlotNote('');
  };

  const handleConfirmEmptySlotRegister = async () => {
    if (!currentStudentId || !emptySlotModal) return;
    setRequestActionKey(emptySlotModal.key);
    try {
      const selectedClass = emptySlotClassId ? classesMap[emptySlotClassId] : null;
      await createSlotRequest({
        studentId: currentStudentId,
        studentName: user?.name || user?.username || currentStudentId,
        classId: emptySlotClassId || '',
        className: selectedClass?.name || 'Slot trống',
        defaultSlotId: emptySlotModal.defaultSlotId,
        date: emptySlotModal.date,
        note: emptySlotNote,
      });
      message.success('Đã gửi yêu cầu đăng ký slot trống!');
      const updatedReqs = await getSlotRequestsByStudent(currentStudentId);
      setMyRequests(updatedReqs || []);
      setEmptySlotModal(null);
      setEmptySlotNote('');
    } catch (error) {
      message.error('Không thể gửi yêu cầu đăng ký');
    } finally {
      setRequestActionKey(null);
    }
  };

  const handleRegisterSession = async (sess) => {
    if (!currentStudentId || !sess) return;
    setRequestActionKey(sess.key);
    try {
      await createSlotRequest({
        studentId: currentStudentId,
        studentName: user?.name || user?.username || currentStudentId,
        classId: sess.classId,
        className: sess.className,
        defaultSlotId: sess.defaultSlotId,
        date: sess.date,
      });
      message.success('Đã gửi yêu cầu đăng ký buổi học!');
      const updatedReqs = await getSlotRequestsByStudent(currentStudentId);
      setMyRequests(updatedReqs || []);
    } catch (error) {
      message.error('Không thể gửi yêu cầu đăng ký');
    } finally {
      setRequestActionKey(null);
    }
  };

  const handleCancelRequest = async (reqId, sessKey) => {
    if (!reqId) return;
    setRequestActionKey(sessKey);
    try {
      await deleteSlotRequest(reqId);
      message.success('Đã hủy yêu cầu đăng ký');
      const updatedReqs = await getSlotRequestsByStudent(currentStudentId);
      setMyRequests(updatedReqs || []);
    } catch (error) {
      message.error('Không thể hủy yêu cầu');
    } finally {
      setRequestActionKey(null);
    }
  };

  const usersMap = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      if (u.id) map[u.id] = u;
      if (u.username && !map[u.username]) map[u.username] = u;
    });
    return map;
  }, [users]);

  // --- Tab 1: My Schedule ---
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

  // --- Tab 2: Public Center Schedule (by day) ---
  const publicSessions = useMemo(() => {
    const groupsMap = {};
    allSlots.forEach((slotDoc) => {
      if (!slotDoc.date || !slotDoc.classId) return;
      const cls = classesMap[slotDoc.classId];
      if (!cls) return;
      // Mặc định công khai nếu không có dữ liệu rõ
      if (cls.isPublicSchedule === false) return;

      if (filterSubjectId && cls.subjectId !== filterSubjectId) return;
      if (filterTeacherId && cls.teacherId !== filterTeacherId) return;

      const key = `${slotDoc.date}__${slotDoc.defaultSlotId}__${slotDoc.classId}`;
      if (!groupsMap[key]) {
        const ds = defaultSlotsMap[slotDoc.defaultSlotId];
        const subject = cls.subjectId ? subjectsMap[cls.subjectId] : null;
        const teacher = cls.teacherId ? usersMap[cls.teacherId] : null;
        groupsMap[key] = {
          key,
          date: slotDoc.date,
          defaultSlotId: slotDoc.defaultSlotId,
          classId: slotDoc.classId,
          className: cls.name || 'Chưa rõ',
          subjectId: cls.subjectId || '',
          subjectName: subject?.name || '',
          teacherId: cls.teacherId || '',
          teacherName: teacher ? teacher.name || teacher.username : '',
          startTime: ds?.startTime || '',
          endTime: ds?.endTime || '',
          timeRange: ds ? `${ds.startTime} - ${ds.endTime}` : 'Tùy chỉnh',
          attendees: [],
        };
      }
      groupsMap[key].attendees.push(slotDoc);
    });

    return Object.values(groupsMap).sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }, [allSlots, classesMap, defaultSlotsMap, subjectsMap, usersMap, filterSubjectId, filterTeacherId]);

  const publicSessionsByDate = useMemo(() => {
    const map = {};
    publicSessions.forEach((sess) => {
      if (!map[sess.date]) map[sess.date] = [];
      map[sess.date].push(sess);
    });
    return map;
  }, [publicSessions]);

  const occupiedSlotKeys = useMemo(() => {
    const set = new Set();
    allSlots.forEach((slotDoc) => {
      if (slotDoc.date && slotDoc.defaultSlotId) {
        set.add(`${slotDoc.date}__${slotDoc.defaultSlotId}`);
      }
    });
    return set;
  }, [allSlots]);

  const selectedPublicDay = useMemo(() => {
    const hasFilter = Boolean(filterSubjectId || filterTeacherId);
    const dateStr = publicDate.format('YYYY-MM-DD');
    const dayLabel = WEEKDAY_LABELS[getWeekdayIndexMon0(publicDate)];
    const daySessions = publicSessionsByDate[dateStr] || [];
    const dayEmptySlots = hasFilter
      ? []
      : defaultSlots
          .filter((ds) => !occupiedSlotKeys.has(`${dateStr}__${ds.id}`))
          .map((ds) => ({
            key: `empty__${dateStr}__${ds.id}`,
            slotKey: `${dateStr}__${ds.id}`,
            date: dateStr,
            defaultSlotId: ds.id,
            startTime: ds.startTime || '',
            endTime: ds.endTime || '',
            timeRange: `${ds.startTime} - ${ds.endTime}`,
            title: ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}` ? ds.title : '',
            itemType: 'empty',
          }));

    const dayItems = [
      ...daySessions.map((sess) => ({ ...sess, itemType: 'session' })),
      ...dayEmptySlots,
    ].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

    return {
      dayObj: publicDate,
      dayLabel,
      dateStr,
      dayItems,
    };
  }, [publicDate, publicSessionsByDate, defaultSlots, occupiedSlotKeys, filterSubjectId, filterTeacherId]);

  const todayStr = dayjs().format('YYYY-MM-DD');
  const weekRangeText = `${weekStart.format('DD/MM')} - ${weekStart.add(6, 'day').format('DD/MM/YYYY')}`;
  const publicDateText = `${selectedPublicDay.dayLabel}, ${publicDate.format('DD/MM/YYYY')}`;

  return (
    <Card
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CalendarIcon size={18} color="#722ed1" />
          <span>Lịch học</span>
        </div>
      }
      styles={{ body: { padding: 14 } }}
    >
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'my', label: 'Lịch học của tôi' },
          {
            key: 'center',
            label: (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Globe size={14} /> Lịch học trung tâm
              </span>
            ),
          },
        ]}
        style={{ marginBottom: 14 }}
      />

      {activeTab === 'my' && (
        <>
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
              })()}
            </div>
          )}
        </>
      )}

      {activeTab === 'center' && (
        <>
          {/* Day Navigation & Quick Filters for Public Schedule */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              marginBottom: 16,
              padding: '10px 12px',
              background: '#fafafa',
              borderRadius: 8,
              border: '1px solid #f0f0f0',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Button
                  icon={<ChevronLeft size={15} />}
                  onClick={() => setPublicDate((prev) => prev.subtract(1, 'day'))}
                />
                <DatePicker
                  picker="date"
                  format="DD/MM/YYYY"
                  value={publicDate}
                  onChange={(val) => val && setPublicDate(val)}
                  allowClear={false}
                  style={{ maxWidth: 160 }}
                />
                <Button
                  icon={<ChevronRight size={15} />}
                  onClick={() => setPublicDate((prev) => prev.add(1, 'day'))}
                />
                <Button onClick={() => setPublicDate(dayjs())}>Hôm nay</Button>
              </div>

              <Text strong style={{ color: '#595959', fontSize: 13 }}>
                {publicDateText}
              </Text>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Select
                allowClear
                showSearch
                placeholder="Lọc theo môn học"
                value={filterSubjectId}
                onChange={setFilterSubjectId}
                optionFilterProp="label"
                options={subjects.map((s) => ({ value: s.id, label: s.name }))}
                style={{ minWidth: 170, flex: '1 1 170px', maxWidth: 260 }}
              />
              <Select
                allowClear
                showSearch
                placeholder="Lọc theo giáo viên"
                value={filterTeacherId}
                onChange={setFilterTeacherId}
                optionFilterProp="label"
                options={teachers.map((t) => ({
                  value: t.id,
                  label: t.name || t.username,
                }))}
                style={{ minWidth: 170, flex: '1 1 170px', maxWidth: 260 }}
              />
              {(filterSubjectId || filterTeacherId) && (
                <Button
                  type="link"
                  size="small"
                  icon={<RotateCcw size={13} />}
                  onClick={() => {
                    setFilterSubjectId(undefined);
                    setFilterTeacherId(undefined);
                  }}
                  style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  Xóa lọc
                </Button>
              )}
            </div>
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <Spin />
              <div style={{ fontSize: 13, color: '#8c8c8c', marginTop: 8 }}>Đang tải lịch học trung tâm...</div>
            </div>
          ) : selectedPublicDay.dayItems.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Không có buổi học công khai nào phù hợp trong ngày này."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(() => {
                const { dayObj, dayLabel, dateStr, dayItems } = selectedPublicDay;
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
                        {isToday && <Tag color="blue" style={{ margin: 0 }}>Hôm nay</Tag>}
                      </div>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {dayItems.length} slot
                      </Text>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {dayItems.map((item) => {
                        if (item.itemType === 'empty') {
                          const pendingEmptyReq = myPendingSlotRequestsBySlotKey[item.slotKey];
                          const isActionLoading = requestActionKey === item.key;

                          return (
                            <div
                              key={item.key}
                              style={{
                                padding: '10px 12px',
                                borderRadius: 8,
                                background: pendingEmptyReq ? '#e6f4ff' : '#fcfcfc',
                                border: pendingEmptyReq ? '1px solid #91caff' : '1px dashed #d9d9d9',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 8,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <Clock size={14} color="#8c8c8c" />
                                <span style={{ fontWeight: 600, fontSize: 14, color: '#595959' }}>
                                  {item.timeRange}
                                </span>
                                {item.title && (
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    ({item.title})
                                  </Text>
                                )}
                                <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                                  Slot trống
                                </Tag>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                {pendingEmptyReq ? (
                                  <>
                                    <Tag color="processing" style={{ margin: 0 }}>
                                      Đang chờ duyệt
                                    </Tag>
                                    <Button
                                      size="small"
                                      danger
                                      icon={<XCircle size={12} />}
                                      loading={isActionLoading}
                                      onClick={() => handleCancelRequest(pendingEmptyReq.id, item.key)}
                                    >
                                      Hủy
                                    </Button>
                                  </>
                                ) : (
                                  <Button
                                    size="small"
                                    type="primary"
                                    ghost
                                    icon={<UserPlus size={12} />}
                                    loading={isActionLoading}
                                    onClick={() => openEmptySlotRegisterModal(item, dayLabel)}
                                  >
                                    Đăng ký slot trống
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        }

                        const sess = item;
                        const isEnrolled = sess.attendees.some(
                          (a) => a.studentId === currentStudentId
                        );
                        const isClassMember = (classesMap[sess.classId]?.studentIds || []).includes(
                          currentStudentId
                        );
                        const pendingReq = myPendingRequestsMap[sess.key];
                        const isActionLoading = requestActionKey === sess.key;

                        return (
                          <div
                            key={sess.key}
                            onClick={() => setActivePublicSession({ ...sess, dayLabel })}
                            style={{
                              padding: '10px 12px',
                              borderRadius: 8,
                              background: isEnrolled ? '#f6ffed' : pendingReq ? '#e6f4ff' : '#fafafa',
                              border: `1px solid ${isEnrolled ? '#b7eb8f' : pendingReq ? '#91caff' : '#e8e8e8'}`,
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: 8,
                              cursor: 'pointer',
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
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
                                <span>{sess.timeRange}</span>
                                <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                                  {sess.className}
                                </Tag>
                                {sess.subjectName && (
                                  <Tag color="cyan" style={{ margin: 0, fontSize: 11 }}>
                                    {sess.subjectName}
                                  </Tag>
                                )}
                                {sess.teacherName && (
                                  <Tag color="geekblue" style={{ margin: 0, fontSize: 11 }}>
                                    GV: {sess.teacherName}
                                  </Tag>
                                )}
                              </div>
                            </div>

                            <div
                              style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Tag
                                color="blue"
                                onClick={() => setActivePublicSession({ ...sess, dayLabel })}
                                style={{
                                  margin: 0,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  cursor: 'pointer',
                                }}
                              >
                                <Users size={12} /> {sess.attendees.length} học sinh
                              </Tag>

                              {isEnrolled ? (
                                <Tag color="success" style={{ margin: 0 }}>
                                  Đã có lịch
                                </Tag>
                              ) : pendingReq ? (
                                <>
                                  <Tag color="processing" style={{ margin: 0 }}>
                                    Đang chờ duyệt
                                  </Tag>
                                  <Button
                                    size="small"
                                    danger
                                    icon={<XCircle size={12} />}
                                    loading={isActionLoading}
                                    onClick={() => handleCancelRequest(pendingReq.id, sess.key)}
                                  >
                                    Hủy
                                  </Button>
                                </>
                              ) : isClassMember ? (
                                <Button
                                  size="small"
                                  type="primary"
                                  icon={<UserPlus size={12} />}
                                  loading={isActionLoading}
                                  onClick={() => handleRegisterSession(sess)}
                                >
                                  Đăng ký học
                                </Button>
                              ) : (
                                <Tooltip title="Chỉ học sinh thuộc lớp này mới được đăng ký">
                                  <Tag color="default" style={{ margin: 0 }}>
                                    Ngoài lớp
                                  </Tag>
                                </Tooltip>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* Modal danh sách học sinh trong cùng slot (Tab 1) */}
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

      {/* Modal danh sách học sinh trong buổi học công khai của trung tâm (Tab 2) */}
      <Modal
        title={
          activePublicSession ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Users size={18} color="#1677ff" />
              <span>
                {activePublicSession.dayLabel ||
                  WEEKDAY_LABELS[getWeekdayIndexMon0(dayjs(activePublicSession.date))]}{' '}
                • {dayjs(activePublicSession.date).format('DD/MM/YYYY')}
              </span>
              <Tag color="blue">{activePublicSession.timeRange}</Tag>
              <Tag color="purple">{activePublicSession.className}</Tag>
            </div>
          ) : null
        }
        open={Boolean(activePublicSession)}
        onCancel={() => setActivePublicSession(null)}
        footer={
          activePublicSession
            ? (() => {
                const isEnrolled = activePublicSession.attendees.some(
                  (a) => a.studentId === currentStudentId
                );
                const isClassMember = (
                  classesMap[activePublicSession.classId]?.studentIds || []
                ).includes(currentStudentId);
                const pendingReq = myPendingRequestsMap[activePublicSession.key];
                const isActionLoading = requestActionKey === activePublicSession.key;

                const buttons = [];
                if (!isEnrolled) {
                  if (pendingReq) {
                    buttons.push(
                      <Button
                        key="cancelReq"
                        danger
                        icon={<XCircle size={14} />}
                        loading={isActionLoading}
                        onClick={() => handleCancelRequest(pendingReq.id, activePublicSession.key)}
                      >
                        Hủy đăng ký
                      </Button>
                    );
                  } else if (isClassMember) {
                    buttons.push(
                      <Button
                        key="register"
                        type="primary"
                        icon={<UserPlus size={14} />}
                        loading={isActionLoading}
                        onClick={() => handleRegisterSession(activePublicSession)}
                      >
                        Đăng ký học
                      </Button>
                    );
                  }
                }
                buttons.push(
                  <Button key="close" onClick={() => setActivePublicSession(null)}>
                    Đóng
                  </Button>
                );
                return buttons;
              })()
            : null
        }
        destroyOnHidden
      >
        {activePublicSession && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {activePublicSession.subjectName && (
                <Tag color="cyan">Môn: {activePublicSession.subjectName}</Tag>
              )}
              {activePublicSession.teacherName && (
                <Tag color="geekblue">Giáo viên: {activePublicSession.teacherName}</Tag>
              )}
            </div>

            <Text type="secondary" style={{ fontSize: 13 }}>
              Học sinh sẽ có mặt trong buổi học:{' '}
              <strong>{activePublicSession.attendees.length}</strong>
            </Text>

            {activePublicSession.attendees.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Chưa có học sinh nào trong buổi học này."
              />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
                {activePublicSession.attendees.map((item) => {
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
          </div>
        )}
      </Modal>
      {/* Modal đăng ký vào slot trống (Tab 2) */}
      <Modal
        title={
          emptySlotModal ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <UserPlus size={18} color="#1677ff" />
              <span>Đăng ký slot trống</span>
              <Tag color="blue">{emptySlotModal.timeRange}</Tag>
            </div>
          ) : null
        }
        open={Boolean(emptySlotModal)}
        onCancel={() => setEmptySlotModal(null)}
        footer={[
          <Button
            key="cancel"
            onClick={() => setEmptySlotModal(null)}
            disabled={requestActionKey === emptySlotModal?.key}
          >
            Hủy
          </Button>,
          <Button
            key="submit"
            type="primary"
            icon={<UserPlus size={14} />}
            loading={requestActionKey === emptySlotModal?.key}
            onClick={handleConfirmEmptySlotRegister}
          >
            Gửi yêu cầu đăng ký
          </Button>,
        ]}
        destroyOnHidden
      >
        {emptySlotModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '10px 12px', background: '#f8fbff', borderRadius: 8, border: '1px solid #e6f4ff' }}>
              <Text strong>
                {emptySlotModal.dayLabel} • {dayjs(emptySlotModal.date).format('DD/MM/YYYY')}
              </Text>
              <div style={{ fontSize: 13, color: '#595959', marginTop: 2 }}>
                Khung giờ: <strong>{emptySlotModal.timeRange}</strong>
                {emptySlotModal.title ? ` (${emptySlotModal.title})` : ''}
              </div>
            </div>

            <div>
              <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                Lớp học đăng ký:
              </Text>
              <Select
                value={emptySlotClassId}
                onChange={setEmptySlotClassId}
                style={{ width: '100%' }}
                options={[
                  ...myEnrolledClasses.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${c.grade || 'Tự do'})`,
                  })),
                  { value: '', label: 'Đăng ký tự do (Chưa gắn lớp)' },
                ]}
              />
            </div>

            <div>
              <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                Ghi chú (không bắt buộc):
              </Text>
              <Input.TextArea
                rows={2}
                placeholder="Ví dụ: Em muốn đăng ký học bù hoặc học thêm khung giờ này..."
                value={emptySlotNote}
                onChange={(e) => setEmptySlotNote(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
};

export default ProfileSchedule;
