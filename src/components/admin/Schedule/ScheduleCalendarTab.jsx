// src/components/admin/Schedule/ScheduleCalendarTab.jsx
import React, { useState, useMemo } from 'react';
import {
  Segmented,
  DatePicker,
  Button,
  Tag,
  Empty,
  Tooltip,
  Spin,
  Modal,
  Select,
  Radio,
  Checkbox,
  Popconfirm,
  message,
  Typography,
} from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Clock,
  Users,
  UserPlus,
  Trash2,
  Save,
  CheckCheck,
  UserCheck,
  BookOpen,
  User,
  RotateCcw,
} from 'lucide-react';
import dayjs from 'dayjs';
import { saveSlotAttendanceBatch, deleteAllStudentSlots } from '../../../firebase/slotService';
import QuickAttendanceModal from './QuickAttendanceModal';

const { Text } = Typography;

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const STATUS_COLOR = {
  present: 'success',
  absent: 'error',
  pending: 'warning',
};

const STATUS_LABEL = {
  present: 'Có mặt',
  absent: 'Vắng',
  pending: 'Chưa diễn ra',
};

const normalizeVietnamese = (str) => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
};

const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const getWeekdayIndexMon0 = (date) => {
  const d = dayjs(date).day();
  return d === 0 ? 6 : d - 1; // 0 = Mon ... 6 = Sun
};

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
  const [viewMode, setViewMode] = useState('week'); // 'day' | 'week' | 'month'
  const [selectedDate, setSelectedDate] = useState(() => dayjs());
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [quickModalSlot, setQuickModalSlot] = useState(null); // { dateStr, defaultSlot }

  // Modal state for clicking a slot/class (draft mode: only persists when clicking Lưu)
  const [activeSlotModal, setActiveSlotModal] = useState(null); // { dateStr, defaultSlot }
  const [modalClassId, setModalClassId] = useState(''); // '' = Chưa rõ, or class.id
  const [draftAttendees, setDraftAttendees] = useState([]);
  const [draftDeleteIds, setDraftDeleteIds] = useState([]);
  const [draftExtraAdditions, setDraftExtraAdditions] = useState([]);
  const [hasDraftChanges, setHasDraftChanges] = useState(false);

  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [repeatMode, setRepeatMode] = useState('single'); // 'single' | 'week' | 'month'
  const [selectedWeekdays, setSelectedWeekdays] = useState([]); // array of 0..6 (Mon..Sun)
  const [modalLoading, setModalLoading] = useState(false);
  const [devDeleting, setDevDeleting] = useState(false);

  const handleDeleteAllSlotsDev = async () => {
    setDevDeleting(true);
    try {
      const res = await deleteAllStudentSlots();
      message.success(`Đã xóa ${res.deletedCount} buổi học (giữ nguyên slot mặc định)`);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể xóa tất cả buổi học');
    } finally {
      setDevDeleting(false);
    }
  };

  const classesMap = useMemo(() => {
    const map = {};
    (classes || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [classes]);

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

  const getRawAttendees = (dateStr, defaultSlotId) => {
    return rawSlotsByDateAndDefaultId[`${dateStr}__${defaultSlotId}`] || [];
  };

  const getAttendees = (dateStr, defaultSlotId) => {
    return slotsByDateAndDefaultId[`${dateStr}__${defaultSlotId}`] || [];
  };

  const getClassGroupsForSlot = (dateStr, defaultSlotId) => {
    const attendees = getAttendees(dateStr, defaultSlotId);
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

  const loadDraftForClass = (dateStr, defaultSlotId, targetClassId) => {
    const normalizedTarget = targetClassId || '';
    const currentAttendees = getRawAttendees(dateStr, defaultSlotId)
      .filter((att) => {
        const attClassId = att.classId && classesMap[att.classId] ? att.classId : '';
        return attClassId === normalizedTarget;
      })
      .map((att) => ({
        ...att,
        isModified: false,
        isNew: false,
      }));
    setDraftAttendees(currentAttendees);
    setDraftDeleteIds([]);
    setDraftExtraAdditions([]);
    setHasDraftChanges(false);
  };

  const openSlotModal = (dateStr, defaultSlot, initialClassId = undefined) => {
    const weekdayIdx = getWeekdayIndexMon0(dateStr);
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

    setActiveSlotModal({ dateStr, defaultSlot });
    setModalClassId(resolvedClassId);
    loadDraftForClass(dateStr, defaultSlot.id, resolvedClassId);
    setSelectedStudentIds([]);
    setRepeatMode('single');
    setSelectedWeekdays([weekdayIdx]);
  };

  const handleModalClassChange = (nextClassId) => {
    const normalized = nextClassId || '';
    setModalClassId(normalized);
    if (activeSlotModal) {
      loadDraftForClass(activeSlotModal.dateStr, activeSlotModal.defaultSlot.id, normalized);
    }
  };

  const closeSlotModal = () => {
    setActiveSlotModal(null);
    setModalClassId('');
    setDraftAttendees([]);
    setDraftDeleteIds([]);
    setDraftExtraAdditions([]);
    setHasDraftChanges(false);
    setSelectedStudentIds([]);
  };

  const targetDates = useMemo(() => {
    if (!activeSlotModal?.dateStr) return [];
    const baseDate = dayjs(activeSlotModal.dateStr);
    if (repeatMode === 'single') {
      return [activeSlotModal.dateStr];
    }

    const weekStart = getMondayOfWeek(baseDate);
    if (repeatMode === 'week') {
      return selectedWeekdays
        .slice()
        .sort((a, b) => a - b)
        .map((wd) => weekStart.add(wd, 'day').format('YYYY-MM-DD'));
    }

    // repeatMode === 'month': from current week through end of baseDate's month
    const monthEnd = baseDate.endOf('month').startOf('day');
    const result = [];
    let cursorWeek = weekStart;
    while (cursorWeek.isBefore(monthEnd) || cursorWeek.isSame(monthEnd, 'day')) {
      selectedWeekdays
        .slice()
        .sort((a, b) => a - b)
        .forEach((wd) => {
          const candidate = cursorWeek.add(wd, 'day');
          if (
            (candidate.isBefore(monthEnd) || candidate.isSame(monthEnd, 'day')) &&
            candidate.month() === baseDate.month()
          ) {
            result.push(candidate.format('YYYY-MM-DD'));
          }
        });
      cursorWeek = cursorWeek.add(7, 'day');
    }
    return result;
  }, [activeSlotModal, repeatMode, selectedWeekdays]);

  const handleStageStudentsToSlot = () => {
    if (selectedStudentIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 học sinh');
      return;
    }
    if (targetDates.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 ngày');
      return;
    }

    const selectedStudents = students.filter((s) => selectedStudentIds.includes(s.id));
    if (selectedStudents.length === 0) return;

    const baseDateStr = activeSlotModal.dateStr;
    const defaultSlotId = activeSlotModal.defaultSlot.id;

    let addedToCurrentDay = 0;
    let addedToExtraDays = 0;

    const nextDraftAttendees = [...draftAttendees];
    const nextExtraAdditions = [...draftExtraAdditions];

    selectedStudents.forEach((student) => {
      const studentName = student.name || student.username || '';
      targetDates.forEach((dStr) => {
        if (dStr === baseDateStr) {
          const alreadyInDraft = nextDraftAttendees.some((a) => a.studentId === student.id);
          if (!alreadyInDraft) {
            nextDraftAttendees.push({
              id: `temp_${Date.now()}_${student.id}_${Math.random().toString(36).slice(2, 6)}`,
              studentId: student.id,
              studentName,
              defaultSlotId,
              classId: modalClassId || '',
              date: dStr,
              status: 'pending',
              isNew: true,
            });
            addedToCurrentDay += 1;
          }
        } else {
          const alreadyOnServer = (allSlots || []).some(
            (s) =>
              s.studentId === student.id &&
              s.defaultSlotId === defaultSlotId &&
              (s.classId || '') === (modalClassId || '') &&
              s.date === dStr
          );
          const alreadyInExtra = nextExtraAdditions.some(
            (s) => s.studentId === student.id && s.date === dStr
          );
          if (!alreadyOnServer && !alreadyInExtra) {
            nextExtraAdditions.push({
              studentId: student.id,
              studentName,
              defaultSlotId,
              classId: modalClassId || '',
              date: dStr,
              status: 'pending',
            });
            addedToExtraDays += 1;
          }
        }
      });
    });

    const totalStaged = addedToCurrentDay + addedToExtraDays;
    if (totalStaged > 0) {
      setDraftAttendees(nextDraftAttendees);
      setDraftExtraAdditions(nextExtraAdditions);
      setHasDraftChanges(true);
      message.info(`Đã đưa ${totalStaged} lượt vào danh sách tạm. Nhấn "Lưu thay đổi" để áp dụng.`);
    } else {
      message.info('Các học sinh đã có mặt trong những buổi học được chọn');
    }
    setSelectedStudentIds([]);
  };

  const handleDraftStatusChange = (attId, newStatus) => {
    setDraftAttendees((prev) =>
      prev.map((att) =>
        att.id === attId ? { ...att, status: newStatus, isModified: !att.isNew } : att
      )
    );
    setHasDraftChanges(true);
  };

  const handleMarkAllPresent = () => {
    if (draftAttendees.length === 0) return;
    setDraftAttendees((prev) =>
      prev.map((att) => ({
        ...att,
        status: 'present',
        isModified: !att.isNew ? true : false,
      }))
    );
    setHasDraftChanges(true);
  };

  const handleDraftRemoveAttendee = (attId) => {
    if (attId && !String(attId).startsWith('temp_')) {
      setDraftDeleteIds((prev) => [...prev, attId]);
    }
    setDraftAttendees((prev) => prev.filter((att) => att.id !== attId));
    setHasDraftChanges(true);
  };

  const handleSaveSlotModal = async () => {
    if (!activeSlotModal) return;
    setModalLoading(true);
    try {
      const additions = [
        ...draftAttendees
          .filter((att) => att.isNew)
          .map((att) => ({
            studentId: att.studentId,
            studentName: att.studentName,
            defaultSlotId: activeSlotModal.defaultSlot.id,
            classId: modalClassId || '',
            date: activeSlotModal.dateStr,
            status: att.status || 'pending',
          })),
        ...draftExtraAdditions,
      ];

      const updates = draftAttendees
        .filter((att) => !att.isNew && att.isModified)
        .map((att) => ({ id: att.id, status: att.status }));

      await saveSlotAttendanceBatch({
        additions,
        updates,
        deleteIds: draftDeleteIds,
      });

      message.success('Đã lưu thay đổi của slot!');
      closeSlotModal();
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể lưu thay đổi');
    } finally {
      setModalLoading(false);
    }
  };

  const todayStr = dayjs().format('YYYY-MM-DD');

  const renderRangeLabel = () => {
    if (viewMode === 'day') {
      const dayIdx = getWeekdayIndexMon0(selectedDate);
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
          const classGroups = getClassGroupsForSlot(dateStr, ds.id);
          const totalCount = classGroups.reduce((sum, g) => sum + g.attendees.length, 0);
          const hasCustomTitle = ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}`;

          return (
            <div
              key={ds.id}
              onClick={() => openSlotModal(dateStr, ds)}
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
                  {hasCustomTitle && (
                    <div style={{ fontSize: 12, color: '#8c8c8c' }}>{ds.title}</div>
                  )}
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
                        openSlotModal(dateStr, ds, grp.classId);
                      }}
                      style={{
                        margin: 0,
                        padding: '4px 10px',
                        fontSize: 13,
                        cursor: 'pointer',
                      }}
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
                    setQuickModalSlot({ dateStr, defaultSlot: ds });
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

  const renderSlotPill = (dateStr, ds) => {
    const classGroups = getClassGroupsForSlot(dateStr, ds.id);
    const count = classGroups.reduce((sum, g) => sum + g.attendees.length, 0);
    const tooltipTitle =
      classGroups.length > 0
        ? classGroups.map((g) => `${g.className} (${g.attendees.length} HS)`).join(', ')
        : 'Nhấn để thêm lớp / học sinh';

    return (
      <Tooltip key={ds.id} title={tooltipTitle}>
        <div
          onClick={() => openSlotModal(dateStr, ds)}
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
                    openSlotModal(dateStr, ds, g.classId);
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
                  {defaultSlots.map((ds) => renderSlotPill(dateStr, ds))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  const modalWeekStart = activeSlotModal ? getMondayOfWeek(dayjs(activeSlotModal.dateStr)) : null;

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

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 600, color: '#595959', fontSize: 13 }}>{renderRangeLabel()}</span>
          <Button icon={<RefreshCw size={15} />} onClick={onRefresh} loading={loading}>
            Làm mới
          </Button>
          <Popconfirm
            title="Xóa tất cả buổi học (Dev)?"
            description="Toàn bộ dữ liệu buổi học của học sinh sẽ bị xóa vĩnh viễn (không xóa slot mặc định)."
            onConfirm={handleDeleteAllSlotsDev}
            okText="Xóa tất cả"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Button danger icon={<Trash2 size={15} />} loading={devDeleting}>
              Xóa tất cả (Dev)
            </Button>
          </Popconfirm>
        </div>

        {/* Filter theo Giáo viên và Môn học */}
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
              onChange={setFilterTeacherId}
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
              onChange={setFilterSubjectId}
              filterOption={(input, option) =>
                normalizeVietnamese(option?.label || '').includes(normalizeVietnamese(input))
              }
              options={subjects.map((s) => ({
                value: s.id,
                label: s.name,
              }))}
              style={{ width: '100%' }}
            />
          </div>

          {(filterTeacherId || filterSubjectId) && (
            <Button
              icon={<RotateCcw size={14} />}
              onClick={() => {
                setFilterTeacherId(undefined);
                setFilterSubjectId(undefined);
              }}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>
      </div>

      <Spin spinning={loading}>
        {viewMode === 'day' && renderDayView()}
        {viewMode === 'week' && renderWeekView()}
        {viewMode === 'month' && renderMonthView()}
      </Spin>

      {/* Modal quản lý học sinh trong 1 slot */}
      <Modal
        title={
          activeSlotModal ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Clock size={18} color="#1890ff" />
              <span>
                Slot {activeSlotModal.defaultSlot.startTime} - {activeSlotModal.defaultSlot.endTime}
              </span>
              <Tag color="blue">{dayjs(activeSlotModal.dateStr).format('DD/MM/YYYY')}</Tag>
            </div>
          ) : null
        }
        open={Boolean(activeSlotModal)}
        onCancel={closeSlotModal}
        footer={[
          <Button key="cancel" onClick={closeSlotModal} disabled={modalLoading}>
            Hủy
          </Button>,
          <Button
            key="save"
            type="primary"
            icon={<Save size={15} />}
            onClick={handleSaveSlotModal}
            loading={modalLoading}
            disabled={!hasDraftChanges}
          >
            Lưu thay đổi
          </Button>,
        ]}
        width={640}
        destroyOnHidden
      >
        {activeSlotModal && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Chọn lớp học cho slot này */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Text strong style={{ whiteSpace: 'nowrap' }}>Lớp học:</Text>
              <Select
                value={modalClassId}
                onChange={handleModalClassChange}
                style={{ flex: 1, minWidth: 220 }}
                options={[
                  { value: '', label: 'Chưa rõ (Không gắn lớp)' },
                  ...classes.map((c) => ({ value: c.id, label: c.name })),
                ]}
              />
            </div>

            {/* Danh sách học sinh đang có trong slot */}
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 8,
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <Text strong>
                  Học sinh tham dự ({draftAttendees.length})
                </Text>
                {draftAttendees.length > 0 && (
                  <Button
                    size="small"
                    type="default"
                    icon={<CheckCheck size={14} color="#52c41a" />}
                    onClick={handleMarkAllPresent}
                  >
                    Có mặt tất cả
                  </Button>
                )}
              </div>

              {draftAttendees.length === 0 ? (
                <div
                  style={{
                    padding: '12px',
                    background: '#fafafa',
                    borderRadius: 8,
                    color: '#8c8c8c',
                    fontSize: 13,
                  }}
                >
                  Chưa có học sinh nào trong slot này.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {draftAttendees.map((att) => (
                    <div
                      key={att.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        border: '1px solid #f0f0f0',
                        borderRadius: 8,
                        background: att.isNew ? '#f6ffed' : '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 500 }}>
                          {att.studentName || att.studentId}
                        </span>
                        {att.isNew && <Tag color="green">Mới</Tag>}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Select
                          size="small"
                          value={att.status || 'pending'}
                          onChange={(val) => handleDraftStatusChange(att.id, val)}
                          disabled={modalLoading}
                          style={{ width: 135 }}
                          options={[
                            { value: 'pending', label: 'Chưa diễn ra' },
                            { value: 'present', label: 'Có mặt' },
                            { value: 'absent', label: 'Vắng' },
                          ]}
                        />
                        <Button
                          type="text"
                          danger
                          size="small"
                          icon={<Trash2 size={15} />}
                          onClick={() => handleDraftRemoveAttendee(att.id)}
                          disabled={modalLoading}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {draftExtraAdditions.length > 0 && (
                <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
                  + {draftExtraAdditions.length} lượt buổi học sẽ được thêm vào các ngày khác khi bấm Lưu.
                </Text>
              )}
            </div>

            {/* Thêm học sinh vào slot */}
            <div
              style={{
                padding: 14,
                background: '#fafafa',
                border: '1px solid #f0f0f0',
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <UserPlus size={16} color="#1890ff" /> Thêm học sinh vào slot
              </Text>

              <Select
                mode="multiple"
                showSearch
                allowClear
                maxTagCount="responsive"
                placeholder="Tìm và chọn một hoặc nhiều học sinh..."
                value={selectedStudentIds}
                onChange={setSelectedStudentIds}
                filterOption={(input, option) =>
                  normalizeVietnamese(option?.searchLabel || '').includes(
                    normalizeVietnamese(input)
                  )
                }
                options={students.map((s) => {
                  const displayName = s.name || s.username || 'Unnamed';
                  const gradeLabel = s.grade || 'Chưa phân lớp';
                  return {
                    value: s.id,
                    label: `${displayName} - ${gradeLabel}`,
                    searchLabel: `${displayName} ${s.username || ''} ${gradeLabel}`,
                  };
                })}
                style={{ width: '100%' }}
              />

              {/* Option lặp lại hiển thị sẵn cùng lúc */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Áp dụng thêm cho các ngày khác với cùng slot này:
                </Text>
                <Radio.Group
                  value={repeatMode}
                  onChange={(e) => setRepeatMode(e.target.value)}
                  optionType="button"
                  buttonStyle="solid"
                  size="small"
                >
                  <Radio.Button value="single">
                    Chỉ ngày {dayjs(activeSlotModal.dateStr).format('DD/MM')}
                  </Radio.Button>
                  <Radio.Button value="week">Theo tuần</Radio.Button>
                  <Radio.Button value="month">Theo tuần đến hết tháng</Radio.Button>
                </Radio.Group>

                {repeatMode !== 'single' && modalWeekStart && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                    <Checkbox.Group
                      value={selectedWeekdays}
                      onChange={setSelectedWeekdays}
                      style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
                    >
                      {WEEKDAY_SHORT.map((label, idx) => (
                        <Checkbox key={idx} value={idx}>
                          {label}
                          {repeatMode === 'week'
                            ? ` (${modalWeekStart.add(idx, 'day').format('DD/MM')})`
                            : ''}
                        </Checkbox>
                      ))}
                    </Checkbox.Group>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Sẽ thêm vào {targetDates.length} ngày
                      {targetDates.length > 0 && targetDates.length <= 8
                        ? `: ${targetDates.map((d) => dayjs(d).format('DD/MM')).join(', ')}`
                        : ''}
                    </Text>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  type="default"
                  icon={<UserPlus size={15} />}
                  onClick={handleStageStudentsToSlot}
                  disabled={selectedStudentIds.length === 0 || targetDates.length === 0}
                >
                  Thêm {selectedStudentIds.length > 0 ? `${selectedStudentIds.length} HS` : ''} vào{' '}
                  {targetDates.length > 1 ? `${targetDates.length} buổi` : 'slot'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal điểm danh nhanh (chế độ xem theo ngày) */}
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
