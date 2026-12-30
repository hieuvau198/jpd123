import React, { useEffect, useState, useMemo } from 'react';
import { Card, Tabs, message } from 'antd';
import { Calendar as CalendarIcon, Globe } from 'lucide-react';
import dayjs from 'dayjs';
import {
  getSlotsByStudentId,
  getAllDefaultSlots,
  getSlotsByDateAndDefaultSlotId,
  getAllSlots,
} from '@/shared/services/slotService';
import { getAllClasses, getClassesForStudent } from '@/shared/services/classService';
import { getAllSubjects } from '@/shared/services/subjectService';
import { getAllTeachers } from '@/shared/services/userService';
import {
  getSlotRequestsByStudent,
  createSlotRequest,
  deleteSlotRequest,
} from '@/shared/services/slotRequestService';
import { WEEKDAY_LABELS, getMondayOfWeek, getWeekdayIndexMon0 } from '@/shared/utils/dateUtils';
import MyWeeklyScheduleTab from './MyWeeklyScheduleTab';
import CenterPublicScheduleTab from './CenterPublicScheduleTab';
import ProfileScheduleModals from './ProfileScheduleModals';

const ProfileSchedule = ({ user }) => {
  const [activeTab, setActiveTab] = useState('my');
  const [scheduleList, setScheduleList] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [centerLoading, setCenterLoading] = useState(false);
  const [centerLoaded, setCenterLoaded] = useState(false);
  const [requestActionKey, setRequestActionKey] = useState(null);
  const [selectedWeekDate, setSelectedWeekDate] = useState(() => dayjs());

  const [publicDate, setPublicDate] = useState(() => dayjs());
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);

  const [activeSlotModal, setActiveSlotModal] = useState(null);
  const [classmates, setClassmates] = useState([]);
  const [loadingClassmates, setLoadingClassmates] = useState(false);

  const [activePublicSession, setActivePublicSession] = useState(null);
  const [emptySlotModal, setEmptySlotModal] = useState(null);
  const [emptySlotClassId, setEmptySlotClassId] = useState('');
  const [emptySlotNote, setEmptySlotNote] = useState('');

  const currentStudentId = user?.id || user?.username;

  // 1. Chỉ tải dữ liệu cần thiết cho tab "Lịch học của tôi" khi mới mở trang
  useEffect(() => {
    let active = true;

    const fetchMySchedule = async () => {
      if (!currentStudentId) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [studentSlots, defaultSlotsList, classesList] = await Promise.all([
          getSlotsByStudentId(currentStudentId),
          getAllDefaultSlots(),
          getClassesForStudent(currentStudentId),
        ]);

        if (!active) return;

        setDefaultSlots(defaultSlotsList || []);
        setClasses(classesList || []);

        const dsMap = Object.fromEntries((defaultSlotsList || []).map((s) => [s.id, s]));
        const clsMap = Object.fromEntries((classesList || []).map((c) => [c.id, c]));

        setScheduleList(
          (studentSlots || []).map((item) => {
            const ds = dsMap[item.defaultSlotId];
            const cls = item.classId ? clsMap[item.classId] : null;
            return {
              ...item,
              startTime: ds?.startTime || '',
              endTime: ds?.endTime || '',
              timeRange: ds ? `${ds.startTime} - ${ds.endTime}` : 'Tùy chỉnh',
              className: cls?.name || 'Chưa rõ',
            };
          })
        );
      } catch (err) {
        console.error('Lỗi khi tải lịch học:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    setCenterLoaded(false);
    fetchMySchedule();
    return () => {
      active = false;
    };
  }, [currentStudentId]);

  // 2. Lazy-load dữ liệu cho tab "Lịch học trung tâm" khi người dùng bấm vào
  useEffect(() => {
    if (activeTab !== 'center' || centerLoaded || !currentStudentId) return;
    let active = true;

    const fetchCenterSchedule = async () => {
      setCenterLoading(true);
      try {
        const [allSlotsList, allClassesList, subjectsList, teachersList, requestsList] =
          await Promise.all([
            getAllSlots(),
            getAllClasses(),
            getAllSubjects(),
            getAllTeachers(),
            getSlotRequestsByStudent(currentStudentId),
          ]);

        if (!active) return;

        setAllSlots(allSlotsList || []);
        if (Array.isArray(allClassesList) && allClassesList.length > 0) {
          setClasses(allClassesList);
        }
        setSubjects(subjectsList || []);
        setTeachers(teachersList || []);
        setMyRequests(requestsList || []);
        setCenterLoaded(true);
      } catch (err) {
        console.error('Lỗi khi tải lịch học trung tâm:', err);
      } finally {
        if (active) setCenterLoading(false);
      }
    };

    fetchCenterSchedule();
    return () => {
      active = false;
    };
  }, [activeTab, centerLoaded, currentStudentId]);

  const defaultSlotsMap = useMemo(
    () => Object.fromEntries(defaultSlots.map((ds) => [ds.id, ds])),
    [defaultSlots]
  );
  const classesMap = useMemo(
    () => Object.fromEntries(classes.map((c) => [c.id, c])),
    [classes]
  );
  const subjectsMap = useMemo(
    () => Object.fromEntries(subjects.map((s) => [s.id, s])),
    [subjects]
  );
  const usersMap = useMemo(() => {
    const map = {};
    teachers.forEach((u) => {
      if (u.id) map[u.id] = u;
      if (u.username && !map[u.username]) map[u.username] = u;
    });
    return map;
  }, [teachers]);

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
        map[`${req.date}__${req.defaultSlotId}__${req.classId || ''}`] = req;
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
        className: selectedClass?.name || (emptySlotModal.isOccupied ? 'Đăng ký tự do' : 'Slot trống'),
        defaultSlotId: emptySlotModal.defaultSlotId,
        date: emptySlotModal.date,
        note: emptySlotNote,
      });
      message.success(
        emptySlotModal.isOccupied
          ? 'Đã gửi yêu cầu đăng ký khung giờ học!'
          : 'Đã gửi yêu cầu đăng ký slot trống!'
      );
      setMyRequests((await getSlotRequestsByStudent(currentStudentId)) || []);
      setEmptySlotModal(null);
      setEmptySlotNote('');
    } catch {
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
      setMyRequests((await getSlotRequestsByStudent(currentStudentId)) || []);
    } catch {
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
      setMyRequests((await getSlotRequestsByStudent(currentStudentId)) || []);
    } catch {
      message.error('Không thể hủy yêu cầu');
    } finally {
      setRequestActionKey(null);
    }
  };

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

  const activeDaysInWeek = useMemo(
    () =>
      weekDays
        .map((dayObj, idx) => ({
          dayObj,
          dayLabel: WEEKDAY_LABELS[idx],
          dateStr: dayObj.format('YYYY-MM-DD'),
          daySlots: slotsByDate[dayObj.format('YYYY-MM-DD')] || [],
        }))
        .filter((item) => item.daySlots.length > 0),
    [weekDays, slotsByDate]
  );

  const handleOpenSlotDetail = async (slot, dayLabel) => {
    setActiveSlotModal({ ...slot, dayLabel });
    setClassmates([]);
    if (!slot.date || !slot.defaultSlotId) return;
    setLoadingClassmates(true);
    try {
      setClassmates(await getSlotsByDateAndDefaultSlotId(slot.date, slot.defaultSlotId));
    } catch (err) {
      console.error('Lỗi tải danh sách bạn học cùng slot:', err);
    } finally {
      setLoadingClassmates(false);
    }
  };

  const publicSessions = useMemo(() => {
    const groupsMap = {};
    allSlots.forEach((slotDoc) => {
      if (!slotDoc.date || !slotDoc.classId) return;
      const cls = classesMap[slotDoc.classId];
      if (!cls || cls.isPublicSchedule === false) return;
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
      return dateCmp !== 0 ? dateCmp : (a.startTime || '').localeCompare(b.startTime || '');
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

    return { dayObj: publicDate, dayLabel, dateStr, dayItems };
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
        <MyWeeklyScheduleTab
          selectedWeekDate={selectedWeekDate}
          onChangeWeekDate={setSelectedWeekDate}
          weekRangeText={weekRangeText}
          loading={loading}
          activeDaysInWeek={activeDaysInWeek}
          todayStr={todayStr}
          onOpenSlotDetail={handleOpenSlotDetail}
        />
      )}

      {activeTab === 'center' && (
        <CenterPublicScheduleTab
          publicDate={publicDate}
          onChangePublicDate={setPublicDate}
          publicDateText={publicDateText}
          subjects={subjects}
          teachers={teachers}
          filterSubjectId={filterSubjectId}
          onChangeSubject={setFilterSubjectId}
          filterTeacherId={filterTeacherId}
          onChangeTeacher={setFilterTeacherId}
          loading={loading || centerLoading}
          selectedPublicDay={selectedPublicDay}
          todayStr={todayStr}
          currentStudentId={currentStudentId}
          classesMap={classesMap}
          myPendingRequestsMap={myPendingRequestsMap}
          myPendingSlotRequestsBySlotKey={myPendingSlotRequestsBySlotKey}
          requestActionKey={requestActionKey}
          onOpenPublicSession={setActivePublicSession}
          onOpenEmptySlotModal={openEmptySlotRegisterModal}
          onRegisterSession={handleRegisterSession}
          onCancelRequest={handleCancelRequest}
        />
      )}

      <ProfileScheduleModals
        currentStudentId={currentStudentId}
        classesMap={classesMap}
        myEnrolledClasses={myEnrolledClasses}
        myPendingRequestsMap={myPendingRequestsMap}
        requestActionKey={requestActionKey}
        activeSlotModal={activeSlotModal}
        onCloseSlotModal={() => setActiveSlotModal(null)}
        classmates={classmates}
        loadingClassmates={loadingClassmates}
        activePublicSession={activePublicSession}
        onClosePublicSession={() => setActivePublicSession(null)}
        emptySlotModal={emptySlotModal}
        onCloseEmptySlotModal={() => setEmptySlotModal(null)}
        emptySlotClassId={emptySlotClassId}
        onChangeEmptySlotClassId={setEmptySlotClassId}
        emptySlotNote={emptySlotNote}
        onChangeEmptySlotNote={setEmptySlotNote}
        onConfirmEmptySlotRegister={handleConfirmEmptySlotRegister}
        onRegisterSession={handleRegisterSession}
        onCancelRequest={handleCancelRequest}
      />
    </Card>
  );
};

export default ProfileSchedule;
