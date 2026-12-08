// src/components/admin/ClassManager/ClassSessionsPanel.jsx
import React, { useState, useMemo } from 'react';
import {
  Segmented,
  DatePicker,
  Button,
  Table,
  Tag,
  Modal,
  Select,
  Radio,
  Checkbox,
  Popconfirm,
  Space,
  Typography,
  Empty,
  message,
} from 'antd';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Edit2,
  Trash2,
  Clock,
  Users,
  Save,
  CheckCheck,
  UserPlus,
  Check,
  X,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  addStudentsToSlotsBatch,
  saveSlotAttendanceBatch,
} from '../../../firebase/slotService';
import {
  approveSlotRequests,
  rejectSlotRequests,
} from '../../../firebase/slotRequestService';

const { Text } = Typography;

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Chưa diễn ra' },
  { value: 'present', label: 'Có mặt' },
  { value: 'absent', label: 'Vắng' },
];

const getMondayOfWeek = (date) => {
  const d = dayjs(date).startOf('day');
  const day = d.day();
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const getWeekdayIndexMon0 = (date) => {
  const d = dayjs(date).day();
  return d === 0 ? 6 : d - 1;
};

const ClassSessionsPanel = ({
  selectedClass,
  students = [],
  defaultSlots = [],
  allSlots = [],
  slotRequests = [],
  onRefresh,
}) => {
  const [filterMode, setFilterMode] = useState('month'); // 'week' | 'month' | 'all'
  const [filterDate, setFilterDate] = useState(() => dayjs());
  const [actionLoading, setActionLoading] = useState(false);

  // Add slot modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addDate, setAddDate] = useState(() => dayjs());
  const [addSlotId, setAddSlotId] = useState(undefined);
  const [addRepeatMode, setAddRepeatMode] = useState('single'); // 'single' | 'week' | 'month'
  const [addWeekdays, setAddWeekdays] = useState(() => [getWeekdayIndexMon0(dayjs())]);
  const [addStudentIds, setAddStudentIds] = useState([]);

  // Edit session modal state (draft mode)
  const [editingSession, setEditingSession] = useState(null); // { date, defaultSlotId }
  const [draftDate, setDraftDate] = useState(null);
  const [draftDefaultSlotId, setDraftDefaultSlotId] = useState(undefined);
  const [draftAttendees, setDraftAttendees] = useState([]);
  const [draftDeleteIds, setDraftDeleteIds] = useState([]);
  const [hasDraftChanges, setHasDraftChanges] = useState(false);
  const [extraAddStudentIds, setExtraAddStudentIds] = useState([]);

  const defaultSlotsMap = useMemo(() => {
    const map = {};
    (defaultSlots || []).forEach((ds) => {
      map[ds.id] = ds;
    });
    return map;
  }, [defaultSlots]);

  const classStudentIdsSet = useMemo(
    () => new Set(selectedClass?.studentIds || []),
    [selectedClass]
  );

  const classStudents = useMemo(
    () => students.filter((s) => classStudentIdsSet.has(s.id)),
    [students, classStudentIdsSet]
  );

  const availableStudentsToAdd = useMemo(() => {
    const existingIds = new Set(draftAttendees.map((a) => a.studentId));
    return classStudents.filter((s) => !existingIds.has(s.id));
  }, [classStudents, draftAttendees]);

  const pendingRequests = useMemo(
    () => (slotRequests || []).filter((r) => r.status === 'pending'),
    [slotRequests]
  );

  const handleApproveRequests = async (reqsToApprove) => {
    if (!reqsToApprove || reqsToApprove.length === 0) return;
    setActionLoading(true);
    try {
      await approveSlotRequests(reqsToApprove, allSlots);
      message.success(`Đã duyệt ${reqsToApprove.length} yêu cầu tham gia buổi học`);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể duyệt yêu cầu');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectRequests = async (reqIds) => {
    if (!reqIds || reqIds.length === 0) return;
    setActionLoading(true);
    try {
      await rejectSlotRequests(reqIds);
      message.success(`Đã từ chối ${reqIds.length} yêu cầu`);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể từ chối yêu cầu');
    } finally {
      setActionLoading(false);
    }
  };

  // Group allSlots for this class by (date, defaultSlotId)
  const classSessions = useMemo(() => {
    if (!selectedClass?.id) return [];

    const ownSlots = (allSlots || []).filter((s) => s.classId === selectedClass.id);

    const filtered = ownSlots.filter((s) => {
      if (!s.date) return false;
      if (filterMode === 'all') return true;
      const d = dayjs(s.date);
      if (!d.isValid()) return false;

      if (filterMode === 'week') {
        const start = getMondayOfWeek(filterDate);
        const end = start.add(6, 'day');
        return (
          (d.isAfter(start, 'day') || d.isSame(start, 'day')) &&
          (d.isBefore(end, 'day') || d.isSame(end, 'day'))
        );
      }
      // month
      return d.year() === filterDate.year() && d.month() === filterDate.month();
    });

    const groupsMap = {};
    filtered.forEach((slotDoc) => {
      const key = `${slotDoc.date}__${slotDoc.defaultSlotId}`;
      if (!groupsMap[key]) {
        groupsMap[key] = {
          key,
          date: slotDoc.date,
          defaultSlotId: slotDoc.defaultSlotId,
          attendees: [],
        };
      }
      groupsMap[key].attendees.push(slotDoc);
    });

    return Object.values(groupsMap).sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      const dsA = defaultSlotsMap[a.defaultSlotId];
      const dsB = defaultSlotsMap[b.defaultSlotId];
      return (dsA?.startTime || '').localeCompare(dsB?.startTime || '');
    });
  }, [selectedClass, allSlots, filterMode, filterDate, defaultSlotsMap]);

  const addTargetDates = useMemo(() => {
    if (!addDate) return [];
    const baseDate = addDate.startOf('day');
    if (addRepeatMode === 'single') {
      return [baseDate.format('YYYY-MM-DD')];
    }

    const weekStart = getMondayOfWeek(baseDate);
    if (addRepeatMode === 'week') {
      return addWeekdays
        .slice()
        .sort((a, b) => a - b)
        .map((wd) => weekStart.add(wd, 'day').format('YYYY-MM-DD'));
    }

    // Từ ngày được chọn đến hết tháng của ngày đó
    const rangeStart = baseDate;
    const monthEnd = rangeStart.endOf('month').startOf('day');

    const result = [];
    let cursorWeek = getMondayOfWeek(rangeStart);
    while (cursorWeek.isBefore(monthEnd) || cursorWeek.isSame(monthEnd, 'day')) {
      addWeekdays
        .slice()
        .sort((a, b) => a - b)
        .forEach((wd) => {
          const candidate = cursorWeek.add(wd, 'day');
          if (
            (candidate.isAfter(rangeStart, 'day') || candidate.isSame(rangeStart, 'day')) &&
            (candidate.isBefore(monthEnd) || candidate.isSame(monthEnd, 'day')) &&
            candidate.month() === rangeStart.month()
          ) {
            result.push(candidate.format('YYYY-MM-DD'));
          }
        });
      cursorWeek = cursorWeek.add(7, 'day');
    }
    return result;
  }, [addDate, addRepeatMode, addWeekdays]);

  const handleStep = (direction) => {
    const unit = filterMode === 'week' ? 'week' : 'month';
    setFilterDate((prev) => prev.add(direction, unit));
  };

  // --- Add Slot ---
  const openAddModal = () => {
    const base = dayjs();
    setAddDate(base);
    setAddSlotId(defaultSlots[0]?.id);
    setAddRepeatMode('single');
    setAddWeekdays([getWeekdayIndexMon0(base)]);
    // Mặc định chọn tất cả học sinh đang thuộc lớp này
    setAddStudentIds(classStudents.map((s) => s.id));
    setAddModalOpen(true);
  };

  const handleConfirmAddSlot = async () => {
    if (!addSlotId) {
      message.warning('Vui lòng chọn khung giờ (slot)');
      return;
    }
    if (addTargetDates.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 ngày');
      return;
    }
    if (addStudentIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 học sinh');
      return;
    }

    const chosenStudents = students.filter((s) => addStudentIds.includes(s.id));
    setActionLoading(true);
    try {
      const res = await addStudentsToSlotsBatch({
        students: chosenStudents,
        defaultSlotId: addSlotId,
        classId: selectedClass.id,
        dates: addTargetDates,
        existingSlots: allSlots,
      });
      if (res.addedCount > 0) {
        message.success(`Đã thêm ${res.addedCount} lượt học sinh vào lịch lớp`);
      } else {
        message.info('Các học sinh đã có mặt trong những buổi học này');
      }
      setAddModalOpen(false);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể thêm buổi học cho lớp');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Delete entire session (date + defaultSlotId + classId) ---
  const handleDeleteSession = async (session) => {
    const deleteIds = (session.attendees || []).map((a) => a.id).filter(Boolean);
    if (deleteIds.length === 0) return;
    setActionLoading(true);
    try {
      await saveSlotAttendanceBatch({ deleteIds });
      message.success('Đã xóa buổi học của lớp');
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể xóa buổi học');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Edit session modal (draft mode) ---
  const openEditSessionModal = (session) => {
    setEditingSession({ date: session.date, defaultSlotId: session.defaultSlotId });
    setDraftDate(session.date ? dayjs(session.date) : dayjs());
    setDraftDefaultSlotId(session.defaultSlotId);
    setDraftAttendees(
      (session.attendees || []).map((a) => ({
        ...a,
        isModified: false,
        isNew: false,
      }))
    );
    setDraftDeleteIds([]);
    setExtraAddStudentIds([]);
    setHasDraftChanges(false);
  };

  const handleDraftStatusChange = (attId, newStatus) => {
    setDraftAttendees((prev) =>
      prev.map((a) => (a.id === attId ? { ...a, status: newStatus, isModified: !a.isNew } : a))
    );
    setHasDraftChanges(true);
  };

  const handleMarkAllPresent = () => {
    if (draftAttendees.length === 0) return;
    setDraftAttendees((prev) =>
      prev.map((a) => ({ ...a, status: 'present', isModified: !a.isNew ? true : false }))
    );
    setHasDraftChanges(true);
  };

  const handleRemoveStudentFromDraft = (attId) => {
    if (attId && !String(attId).startsWith('temp_')) {
      setDraftDeleteIds((prev) => [...prev, attId]);
    }
    setDraftAttendees((prev) => prev.filter((a) => a.id !== attId));
    setHasDraftChanges(true);
  };

  const handleStageExtraStudents = () => {
    if (extraAddStudentIds.length === 0) return;
    const existingSet = new Set(draftAttendees.map((a) => a.studentId));
    const newDrafts = [];
    extraAddStudentIds.forEach((sId) => {
      if (!existingSet.has(sId)) {
        const st = students.find((s) => s.id === sId);
        if (st) {
          newDrafts.push({
            id: `temp_${Date.now()}_${sId}_${Math.random().toString(36).slice(2, 6)}`,
            studentId: st.id,
            studentName: st.name || st.username || '',
            defaultSlotId: editingSession.defaultSlotId,
            classId: selectedClass.id,
            date: editingSession.date,
            status: 'pending',
            isNew: true,
          });
        }
      }
    });
    if (newDrafts.length > 0) {
      setDraftAttendees((prev) => [...prev, ...newDrafts]);
      setHasDraftChanges(true);
    }
    setExtraAddStudentIds([]);
  };

  const handleSaveEditSession = async () => {
    if (!editingSession) return;
    const targetDateStr = draftDate ? draftDate.format('YYYY-MM-DD') : editingSession.date;
    const targetSlotId = draftDefaultSlotId || editingSession.defaultSlotId;
    if (!targetDateStr || !targetSlotId) {
      message.warning('Vui lòng chọn ngày và khung giờ hợp lệ');
      return;
    }

    const isSessionMoved =
      targetDateStr !== editingSession.date || targetSlotId !== editingSession.defaultSlotId;

    const targetExistingStudentIds = new Set(
      isSessionMoved
        ? (allSlots || [])
            .filter(
              (s) =>
                s.classId === selectedClass.id &&
                s.date === targetDateStr &&
                s.defaultSlotId === targetSlotId
            )
            .map((s) => s.studentId)
        : []
    );

    setActionLoading(true);
    try {
      const additions = draftAttendees
        .filter((a) => a.isNew && (!isSessionMoved || !targetExistingStudentIds.has(a.studentId)))
        .map((a) => ({
          studentId: a.studentId,
          studentName: a.studentName,
          defaultSlotId: targetSlotId,
          classId: selectedClass.id,
          date: targetDateStr,
          status: a.status || 'pending',
        }));

      const updates = [];
      const extraDeleteIds = [];

      draftAttendees
        .filter((a) => !a.isNew)
        .forEach((a) => {
          if (isSessionMoved) {
            if (targetExistingStudentIds.has(a.studentId)) {
              extraDeleteIds.push(a.id);
            } else {
              updates.push({
                id: a.id,
                status: a.status,
                date: targetDateStr,
                defaultSlotId: targetSlotId,
              });
            }
          } else if (a.isModified) {
            updates.push({ id: a.id, status: a.status });
          }
        });

      await saveSlotAttendanceBatch({
        additions,
        updates,
        deleteIds: [...draftDeleteIds, ...extraDeleteIds],
      });

      message.success('Đã lưu thay đổi buổi học!');
      setEditingSession(null);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể lưu thay đổi buổi học');
    } finally {
      setActionLoading(false);
    }
  };

  const sessionColumns = [
    {
      title: 'Ngày',
      dataIndex: 'date',
      key: 'date',
      render: (dateStr) => {
        const d = dayjs(dateStr);
        const dayIdx = getWeekdayIndexMon0(d);
        return (
          <span>
            <strong>{d.format('DD/MM/YYYY')}</strong>{' '}
            <Text type="secondary">({WEEKDAY_LABELS[dayIdx]})</Text>
          </span>
        );
      },
    },
    {
      title: 'Khung giờ',
      dataIndex: 'defaultSlotId',
      key: 'defaultSlotId',
      render: (slotId) => {
        const ds = defaultSlotsMap[slotId];
        return ds ? (
          <Tag color="blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={12} /> {ds.startTime} - {ds.endTime}
          </Tag>
        ) : (
          <Tag>Chưa rõ</Tag>
        );
      },
    },
    {
      title: 'Sĩ số',
      key: 'count',
      render: (_, record) => {
        const presentCount = record.attendees.filter((a) => a.status === 'present').length;
        return (
          <Tag color="purple" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Users size={12} /> {presentCount}/{record.attendees.length} có mặt
          </Tag>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 90,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            size="small"
            icon={<Edit2 size={14} />}
            onClick={() => openEditSessionModal(record)}
          />
          <Popconfirm
            title="Xóa buổi học này của lớp?"
            onConfirm={() => handleDeleteSession(record)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger size="small" icon={<Trash2 size={14} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const slotOptions = defaultSlots.map((ds) => ({
    value: ds.id,
    label:
      ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}`
        ? `${ds.startTime} - ${ds.endTime} (${ds.title})`
        : `${ds.startTime} - ${ds.endTime}`,
  }));

  const addWeekStart = addDate ? getMondayOfWeek(addDate) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Pending Registration Requests Banner */}
      {pendingRequests.length > 0 && (
        <div
          style={{
            padding: '10px 12px',
            background: '#e6f4ff',
            border: '1px solid #91caff',
            borderRadius: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <Text strong style={{ color: '#0958d9', fontSize: 13 }}>
              Yêu cầu đăng ký tham gia ({pendingRequests.length} chờ duyệt)
            </Text>
            <Button
              size="small"
              type="primary"
              icon={<CheckCheck size={13} />}
              onClick={() => handleApproveRequests(pendingRequests)}
              loading={actionLoading}
            >
              Duyệt tất cả
            </Button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
            {pendingRequests.map((req) => {
              const ds = defaultSlotsMap[req.defaultSlotId];
              const d = dayjs(req.date);
              return (
                <div
                  key={req.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    padding: '6px 10px',
                    background: '#fff',
                    borderRadius: 6,
                    border: '1px solid #bae0ff',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text strong>{req.studentName || req.studentId}</Text>
                    <Tag color="blue" style={{ margin: 0 }}>
                      {d.isValid() ? d.format('DD/MM/YYYY') : req.date}
                    </Tag>
                    <Tag color="purple" style={{ margin: 0 }}>
                      {ds ? `${ds.startTime} - ${ds.endTime}` : 'Slot'}
                    </Tag>
                  </div>
                  <Space size="small">
                    <Button
                      size="small"
                      type="primary"
                      icon={<Check size={13} />}
                      onClick={() => handleApproveRequests([req])}
                      disabled={actionLoading}
                    >
                      Duyệt
                    </Button>
                    <Button
                      size="small"
                      danger
                      icon={<X size={13} />}
                      onClick={() => handleRejectRequests([req.id])}
                      disabled={actionLoading}
                    >
                      Từ chối
                    </Button>
                  </Space>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter & Add Slot Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          padding: '8px 10px',
          background: '#fafafa',
          borderRadius: 8,
          border: '1px solid #f0f0f0',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
          <Segmented
            size="small"
            value={filterMode}
            onChange={setFilterMode}
            options={[
              { value: 'week', label: 'Tuần' },
              { value: 'month', label: 'Tháng' },
              { value: 'all', label: 'Tất cả' },
            ]}
          />

          {filterMode !== 'all' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Button size="small" icon={<ChevronLeft size={14} />} onClick={() => handleStep(-1)} />
              <DatePicker
                size="small"
                picker={filterMode}
                value={filterDate}
                onChange={(val) => val && setFilterDate(val)}
                allowClear={false}
                format={filterMode === 'month' ? 'MM/YYYY' : undefined}
              />
              <Button size="small" icon={<ChevronRight size={14} />} onClick={() => handleStep(1)} />
              <Button size="small" onClick={() => setFilterDate(dayjs())}>
                Hôm nay
              </Button>
            </div>
          )}
        </div>

        <Button type="primary" size="small" icon={<Plus size={14} />} onClick={openAddModal}>
          Thêm slot
        </Button>
      </div>

      {classSessions.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Chưa có buổi học nào cho lớp trong khoảng thời gian này."
        />
      ) : (
        <Table
          dataSource={classSessions}
          columns={sessionColumns}
          rowKey="key"
          loading={actionLoading}
          pagination={{ pageSize: 8, size: 'small' }}
          size="small"
        />
      )}

      {/* Modal Thêm slot cho lớp (mặc định chọn toàn bộ học sinh của lớp, cho phép loại bớt) */}
      <Modal
        title={`Thêm slot cho lớp: ${selectedClass?.name || ''}`}
        open={addModalOpen}
        onOk={handleConfirmAddSlot}
        onCancel={() => setAddModalOpen(false)}
        confirmLoading={actionLoading}
        okText={`Thêm (${addTargetDates.length} buổi)`}
        cancelText="Hủy"
        okButtonProps={{
          disabled: !addSlotId || addTargetDates.length === 0 || addStudentIds.length === 0,
        }}
        width={580}
        destroyOnHidden
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                Ngày bắt đầu
              </Text>
              <DatePicker
                value={addDate}
                onChange={(val) => {
                  if (val) {
                    setAddDate(val);
                    if (addRepeatMode === 'single') {
                      setAddWeekdays([getWeekdayIndexMon0(val)]);
                    }
                  }
                }}
                format="DD/MM/YYYY"
                allowClear={false}
                style={{ width: '100%' }}
              />
            </div>

            <div>
              <Text strong style={{ display: 'block', marginBottom: 6 }}>
                Khung giờ (Slot)
              </Text>
              <Select
                placeholder="Chọn slot"
                value={addSlotId}
                onChange={setAddSlotId}
                options={slotOptions}
                style={{ width: '100%' }}
              />
            </div>
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Tùy chọn lặp lại
            </Text>
            <Radio.Group
              value={addRepeatMode}
              onChange={(e) => setAddRepeatMode(e.target.value)}
              optionType="button"
              buttonStyle="solid"
              size="small"
            >
              <Radio.Button value="single">
                Chỉ ngày {addDate ? addDate.format('DD/MM') : ''}
              </Radio.Button>
              <Radio.Button value="week">Theo tuần</Radio.Button>
              <Radio.Button value="month">Từ ngày chọn đến hết tháng</Radio.Button>
            </Radio.Group>

            {addRepeatMode !== 'single' && addWeekStart && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                <Checkbox.Group
                  value={addWeekdays}
                  onChange={setAddWeekdays}
                  style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
                >
                  {WEEKDAY_SHORT.map((label, idx) => (
                    <Checkbox key={idx} value={idx}>
                      {label}
                      {addRepeatMode === 'week'
                        ? ` (${addWeekStart.add(idx, 'day').format('DD/MM')})`
                        : ''}
                    </Checkbox>
                  ))}
                </Checkbox.Group>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Sẽ tạo {addTargetDates.length} buổi cho {addStudentIds.length} học sinh
                </Text>
              </div>
            )}
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text strong>
                Học sinh tham gia ({addStudentIds.length}/{classStudents.length} trong lớp)
              </Text>
              <Button
                type="link"
                size="small"
                style={{ padding: 0 }}
                onClick={() => setAddStudentIds(classStudents.map((s) => s.id))}
              >
                Chọn tất cả lớp
              </Button>
            </div>
            <Select
              mode="multiple"
              allowClear
              showSearch
              placeholder="Chọn học sinh (có thể bỏ bớt hoặc thêm ngoài lớp)..."
              value={addStudentIds}
              onChange={setAddStudentIds}
              optionFilterProp="label"
              options={students.map((s) => ({
                value: s.id,
                label: `${s.name || s.username} (${s.grade || 'N/A'})`,
              }))}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </Modal>

      {/* Modal Chỉnh sửa học sinh & điểm danh trong 1 buổi học của lớp */}
      <Modal
        title={
          editingSession ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Clock size={18} color="#1890ff" />
              <span>
                Buổi học {(draftDate || dayjs(editingSession.date)).format('DD/MM/YYYY')} •{' '}
                {defaultSlotsMap[draftDefaultSlotId || editingSession.defaultSlotId]
                  ? `${defaultSlotsMap[draftDefaultSlotId || editingSession.defaultSlotId].startTime} - ${defaultSlotsMap[draftDefaultSlotId || editingSession.defaultSlotId].endTime}`
                  : 'Chưa rõ'}
              </span>
            </div>
          ) : null
        }
        open={Boolean(editingSession)}
        onCancel={() => setEditingSession(null)}
        footer={[
          <Button key="cancel" onClick={() => setEditingSession(null)} disabled={actionLoading}>
            Hủy
          </Button>,
          <Button
            key="save"
            type="primary"
            icon={<Save size={15} />}
            onClick={handleSaveEditSession}
            loading={actionLoading}
            disabled={!hasDraftChanges}
          >
            Lưu thay đổi
          </Button>,
        ]}
        width={600}
        destroyOnHidden
      >
        {editingSession && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 12,
                padding: 12,
                background: '#fafafa',
                borderRadius: 8,
                border: '1px solid #f0f0f0',
              }}
            >
              <div>
                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                  Ngày học
                </Text>
                <DatePicker
                  value={draftDate}
                  onChange={(val) => {
                    if (val) {
                      setDraftDate(val);
                      setHasDraftChanges(true);
                    }
                  }}
                  format="DD/MM/YYYY"
                  allowClear={false}
                  style={{ width: '100%' }}
                />
              </div>
              <div>
                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                  Khung giờ (Slot)
                </Text>
                <Select
                  placeholder="Chọn slot"
                  value={draftDefaultSlotId}
                  onChange={(val) => {
                    setDraftDefaultSlotId(val);
                    setHasDraftChanges(true);
                  }}
                  options={slotOptions}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text strong>Danh sách học sinh ({draftAttendees.length})</Text>
              {draftAttendees.length > 0 && (
                <Button
                  size="small"
                  icon={<CheckCheck size={14} color="#52c41a" />}
                  onClick={handleMarkAllPresent}
                >
                  Có mặt tất cả
                </Button>
              )}
            </div>

            {draftAttendees.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có học sinh nào" />
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 300, overflowY: 'auto' }}>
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Text strong>{att.studentName || att.studentId}</Text>
                      {att.isNew && <Tag color="green">Mới</Tag>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Select
                        size="small"
                        value={att.status || 'pending'}
                        onChange={(val) => handleDraftStatusChange(att.id, val)}
                        options={STATUS_OPTIONS}
                        style={{ width: 132 }}
                      />
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<Trash2 size={14} />}
                        onClick={() => handleRemoveStudentFromDraft(att.id)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Thêm học sinh vào buổi học */}
            <div
              style={{
                display: 'flex',
                gap: 8,
                padding: 10,
                background: '#fafafa',
                borderRadius: 8,
                border: '1px solid #f0f0f0',
              }}
            >
              <Select
                mode="multiple"
                allowClear
                showSearch
                placeholder="Thêm học sinh của lớp vào buổi này..."
                value={extraAddStudentIds}
                onChange={setExtraAddStudentIds}
                optionFilterProp="label"
                options={availableStudentsToAdd.map((s) => ({
                  value: s.id,
                  label: `${s.name || s.username} (${s.grade || 'N/A'})`,
                }))}
                style={{ flex: 1 }}
              />
              <Button
                icon={<UserPlus size={14} />}
                onClick={handleStageExtraStudents}
                disabled={extraAddStudentIds.length === 0}
              >
                Thêm
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ClassSessionsPanel;
