import React, { useState, useMemo } from 'react';
import { Spin, message } from 'antd';
import dayjs from 'dayjs';
import { deleteAllStudentSlots } from '@/shared/services/slotService';
import { WEEKDAY_LABELS, getMondayOfWeek, getWeekdayIndexMon0 } from '@/shared/utils/dateUtils';
import QuickAttendanceModal from './QuickAttendanceModal';
import ScheduleCalendarToolbar from './ScheduleCalendarToolbar';
import { ScheduleDayView, ScheduleWeekView, ScheduleMonthView } from './ScheduleCalendarViews';
import ScheduleSlotModal from './ScheduleSlotModal';

const ScheduleCalendarTab = ({
  defaultSlots = [],
  allSlots = [],
  students = [],
  teachers = [],
  classes = [],
  subjects = [],
  loading = false,
  onRefresh,
}) => {
  const [viewMode, setViewMode] = useState('week');
  const [selectedDate, setSelectedDate] = useState(() => dayjs());
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [quickModalSlot, setQuickModalSlot] = useState(null);
  const [activeSlotModal, setActiveSlotModal] = useState(null); // { dateStr, defaultSlot, initialClassId }
  const [devDeleting, setDevDeleting] = useState(false);

  const handleDeleteAllSlotsDev = async () => {
    setDevDeleting(true);
    try {
      const res = await deleteAllStudentSlots();
      message.success(`Đã xóa ${res.deletedCount} buổi học (giữ nguyên slot mặc định)`);
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể xóa tất cả buổi học');
    } finally {
      setDevDeleting(false);
    }
  };

  const classesMap = useMemo(
    () => Object.fromEntries((classes || []).map((c) => [c.id, c])),
    [classes]
  );

  const rawSlotsByDateAndDefaultId = useMemo(() => {
    const map = {};
    (allSlots || []).forEach((slot) => {
      if (!slot?.date || !slot?.defaultSlotId) return;
      const key = `${slot.date}__${slot.defaultSlotId}`;
      if (!map[key]) map[key] = [];
      map[key].push(slot);
    });
    return map;
  }, [allSlots]);

  const filteredSlots = useMemo(() => {
    if (!filterTeacherId && !filterSubjectId) return allSlots;
    return (allSlots || []).filter((slot) => {
      const cls = slot?.classId ? classesMap[slot.classId] : null;
      if (!cls) return false;
      if (filterTeacherId && cls.teacherId !== filterTeacherId) return false;
      if (filterSubjectId && cls.subjectId !== filterSubjectId) return false;
      return true;
    });
  }, [allSlots, classesMap, filterTeacherId, filterSubjectId]);

  const slotsByDateAndDefaultId = useMemo(() => {
    const map = {};
    (filteredSlots || []).forEach((slot) => {
      if (!slot?.date || !slot?.defaultSlotId) return;
      const key = `${slot.date}__${slot.defaultSlotId}`;
      if (!map[key]) map[key] = [];
      map[key].push(slot);
    });
    return map;
  }, [filteredSlots]);

  const getRawAttendees = (dateStr, defaultSlotId) =>
    rawSlotsByDateAndDefaultId[`${dateStr}__${defaultSlotId}`] || [];

  const getClassGroupsForSlot = (dateStr, defaultSlotId) => {
    const attendees = slotsByDateAndDefaultId[`${dateStr}__${defaultSlotId}`] || [];
    const groupsMap = {};
    attendees.forEach((att) => {
      const cId = att.classId && classesMap[att.classId] ? att.classId : '';
      if (!groupsMap[cId]) {
        groupsMap[cId] = {
          classId: cId,
          className: cId ? classesMap[cId].name : 'Chưa rõ',
          attendees: [],
        };
      }
      groupsMap[cId].attendees.push(att);
    });
    return Object.values(groupsMap);
  };

  const handleStep = (direction) => {
    const unit = viewMode === 'day' ? 'day' : viewMode === 'week' ? 'week' : 'month';
    setSelectedDate((prev) => prev.add(direction, unit));
  };

  const openSlotModal = (dateStr, defaultSlot, initialClassId = undefined) => {
    const groups = getClassGroupsForSlot(dateStr, defaultSlot.id);
    const defaultMatchingClass = classes.find((c) => {
      if (filterTeacherId && c.teacherId !== filterTeacherId) return false;
      if (filterSubjectId && c.subjectId !== filterSubjectId) return false;
      return true;
    });
    const resolvedClassId =
      initialClassId !== undefined
        ? initialClassId
        : groups.length > 0
        ? groups[0].classId
        : defaultMatchingClass?.id || classes[0]?.id || '';

    setActiveSlotModal({ dateStr, defaultSlot, initialClassId: resolvedClassId });
  };

  const todayStr = dayjs().format('YYYY-MM-DD');

  const rangeLabel = (() => {
    if (viewMode === 'day') {
      const dayIdx = getWeekdayIndexMon0(selectedDate);
      return `${WEEKDAY_LABELS[dayIdx]}, ${selectedDate.format('DD/MM/YYYY')}`;
    }
    if (viewMode === 'week') {
      const start = getMondayOfWeek(selectedDate);
      return `${start.format('DD/MM')} - ${start.add(6, 'day').format('DD/MM/YYYY')}`;
    }
    return `Tháng ${selectedDate.format('MM/YYYY')}`;
  })();

  return (
    <div>
      <ScheduleCalendarToolbar
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        selectedDate={selectedDate}
        onChangeDate={setSelectedDate}
        onStep={handleStep}
        rangeLabel={rangeLabel}
        loading={loading}
        onRefresh={onRefresh}
        devDeleting={devDeleting}
        onDeleteAllDev={handleDeleteAllSlotsDev}
        teachers={teachers}
        subjects={subjects}
        filterTeacherId={filterTeacherId}
        onChangeTeacher={setFilterTeacherId}
        filterSubjectId={filterSubjectId}
        onChangeSubject={setFilterSubjectId}
      />

      <Spin spinning={loading}>
        {viewMode === 'day' && (
          <ScheduleDayView
            defaultSlots={defaultSlots}
            selectedDate={selectedDate}
            getClassGroupsForSlot={getClassGroupsForSlot}
            onOpenSlot={openSlotModal}
            onOpenQuickAttendance={setQuickModalSlot}
          />
        )}
        {viewMode === 'week' && (
          <ScheduleWeekView
            defaultSlots={defaultSlots}
            selectedDate={selectedDate}
            todayStr={todayStr}
            getClassGroupsForSlot={getClassGroupsForSlot}
            onOpenSlot={openSlotModal}
          />
        )}
        {viewMode === 'month' && (
          <ScheduleMonthView
            defaultSlots={defaultSlots}
            selectedDate={selectedDate}
            todayStr={todayStr}
            getClassGroupsForSlot={getClassGroupsForSlot}
            onOpenSlot={openSlotModal}
          />
        )}
      </Spin>

      <ScheduleSlotModal
        slotContext={activeSlotModal}
        initialClassId={activeSlotModal?.initialClassId}
        allSlots={allSlots}
        classes={classes}
        classesMap={classesMap}
        students={students}
        getRawAttendees={getRawAttendees}
        onClose={() => setActiveSlotModal(null)}
        onRefresh={onRefresh}
      />

      <QuickAttendanceModal
        open={Boolean(quickModalSlot)}
        slotContext={quickModalSlot}
        attendees={
          quickModalSlot
            ? getRawAttendees(quickModalSlot.dateStr, quickModalSlot.defaultSlot.id)
            : []
        }
        students={students}
        classes={classes}
        onClose={() => setQuickModalSlot(null)}
        onRefresh={onRefresh}
      />
    </div>
  );
};

export default ScheduleCalendarTab;
