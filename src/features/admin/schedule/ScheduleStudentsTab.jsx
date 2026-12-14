// src/components/admin/Schedule/ScheduleStudentsTab.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  Input,
  Tag,
  Card,
  Button,
  Segmented,
  DatePicker,
  Typography,
  Empty,
  Select,
  Modal,
  Radio,
  Checkbox,
  Space,
  Badge,
  message} from 'antd';
import {
  Search,
  X,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Plus,
  Edit2,
  Trash2,
  Save,
  RotateCcw,
  CheckCheck,
} from 'lucide-react';
import dayjs from 'dayjs';
import gradesData from '@/shared/data/grades.json';
import { syncStudentSlots } from '@/shared/services/slotService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const WEEKDAY_LABELS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ Nhật'];
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Chưa diễn ra' },
  { value: 'present', label: 'Có mặt' },
  { value: 'absent', label: 'Vắng' },
];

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
  const day = d.day();
  const diff = day === 0 ? -6 : 1 - day;
  return d.add(diff, 'day');
};

const getWeekdayIndexMon0 = (date) => {
  const d = dayjs(date).day();
  return d === 0 ? 6 : d - 1;
};

const ScheduleStudentsTab = ({
  students = [],
  defaultSlots = [],
  allSlots = [],
  classes = [],
  loading = false,
  onRefresh,
}) => {
  const [searchText, setSearchText] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [filterMode, setFilterMode] = useState('month'); // 'day' | 'week' | 'month'
  const [filterDate, setFilterDate] = useState(() => dayjs());
  const [saving, setSaving] = useState(false);

  // Draft state for selected student
  const [draftSessions, setDraftSessions] = useState([]);
  const [deletedSessionIds, setDeletedSessionIds] = useState([]);
  const [hasDraftChanges, setHasDraftChanges] = useState(false);

  // Add session modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addDate, setAddDate] = useState(() => dayjs());
  const [addSlotId, setAddSlotId] = useState(undefined);
  const [addClassId, setAddClassId] = useState('');
  const [addRepeatMode, setAddRepeatMode] = useState('single'); // 'single' | 'week' | 'month'
  const [addWeekdays, setAddWeekdays] = useState(() => [getWeekdayIndexMon0(dayjs())]);

  // Edit session modal state
  const [editingSession, setEditingSession] = useState(null);
  const [editDate, setEditDate] = useState(null);
  const [editSlotId, setEditSlotId] = useState(undefined);
  const [editClassId, setEditClassId] = useState('');
  const [editStatus, setEditStatus] = useState('pending');

  const classesMap = useMemo(() => {
    const map = {};
    (classes || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [classes]);

  const resetDraftFromServer = (student, slotsSource) => {
    if (!student) {
      setDraftSessions([]);
      setDeletedSessionIds([]);
      setHasDraftChanges(false);
      return;
    }
    const ownSlots = (slotsSource || [])
      .filter((s) => s.studentId === student.id)
      .map((s) => ({ ...s, isModified: false, isNew: false }));
    setDraftSessions(ownSlots);
    setDeletedSessionIds([]);
    setHasDraftChanges(false);
  };

  useEffect(() => {
    resetDraftFromServer(selectedStudent, allSlots);
  }, [selectedStudent, allSlots]);

  const defaultSlotsMap = useMemo(() => {
    const map = {};
    (defaultSlots || []).forEach((ds) => {
      map[ds.id] = ds;
    });
    return map;
  }, [defaultSlots]);

  const filteredStudents = useMemo(() => {
    const q = normalizeVietnamese(searchText);
    if (!q) return students;
    return students.filter((s) => {
      const nameNorm = normalizeVietnamese(s.name);
      const usernameNorm = normalizeVietnamese(s.username);
      return nameNorm.includes(q) || usernameNorm.includes(q);
    });
  }, [students, searchText]);

  const studentSessions = useMemo(() => {
    if (!selectedStudent) return [];

    const filtered = draftSessions.filter((s) => {
      if (!s.date) return false;
      const d = dayjs(s.date);
      if (!d.isValid()) return false;

      if (filterMode === 'day') {
        return s.date === filterDate.format('YYYY-MM-DD');
      }
      if (filterMode === 'week') {
        const start = getMondayOfWeek(filterDate);
        const end = start.add(6, 'day');
        return (
          (d.isAfter(start, 'day') || d.isSame(start, 'day')) &&
          (d.isBefore(end, 'day') || d.isSame(end, 'day'))
        );
      }
      return d.year() === filterDate.year() && d.month() === filterDate.month();
    });

    return filtered.sort((a, b) => {
      const dateCmp = (a.date || '').localeCompare(b.date || '');
      if (dateCmp !== 0) return dateCmp;
      const dsA = defaultSlotsMap[a.defaultSlotId];
      const dsB = defaultSlotsMap[b.defaultSlotId];
      return (dsA?.startTime || '').localeCompare(dsB?.startTime || '');
    });
  }, [selectedStudent, draftSessions, filterMode, filterDate, defaultSlotsMap]);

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

    const todayStart = dayjs().startOf('day');
    const isCurrentMonth =
      baseDate.month() === todayStart.month() && baseDate.year() === todayStart.year();
    const rangeStart =
      isCurrentMonth && baseDate.isBefore(todayStart, 'day') ? todayStart : baseDate;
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
    const unit = filterMode === 'day' ? 'day' : filterMode === 'week' ? 'week' : 'month';
    setFilterDate((prev) => prev.add(direction, unit));
  };

  const openAddModal = () => {
    const base = dayjs();
    setAddDate(base);
    setAddSlotId(defaultSlots[0]?.id);
    setAddClassId('');
    setAddRepeatMode('single');
    setAddWeekdays([getWeekdayIndexMon0(base)]);
    setAddModalOpen(true);
  };

  const handleStageAddSessions = () => {
    if (!selectedStudent) return;
    if (!addSlotId) {
      message.warning('Vui lòng chọn slot');
      return;
    }
    if (addTargetDates.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 ngày');
      return;
    }

    const existingKeys = new Set(
      draftSessions
        .filter((s) => s.defaultSlotId === addSlotId && (s.classId || '') === (addClassId || ''))
        .map((s) => s.date)
    );

    const newItems = [];
    addTargetDates.forEach((dateStr) => {
      if (!existingKeys.has(dateStr)) {
        existingKeys.add(dateStr);
        newItems.push({
          id: `temp_${Date.now()}_${dateStr}_${Math.random().toString(36).slice(2, 6)}`,
          studentId: selectedStudent.id,
          studentName: selectedStudent.name || selectedStudent.username || '',
          date: dateStr,
          defaultSlotId: addSlotId,
          classId: addClassId || '',
          status: 'pending',
          note: '',
          isNew: true,
        });
      }
    });

    if (newItems.length > 0) {
      setDraftSessions((prev) => [...newItems, ...prev]);
      setHasDraftChanges(true);
      message.info(`Đã thêm ${newItems.length} buổi vào danh sách tạm. Nhấn "Lưu thay đổi" để áp dụng.`);
    } else {
      message.info('Học sinh đã có mặt trong các buổi học này');
    }
    setAddModalOpen(false);
  };

  const handleDraftStatusChange = (sessionId, newStatus) => {
    setDraftSessions((prev) =>
      prev.map((s) =>
        s.id === sessionId ? { ...s, status: newStatus, isModified: !s.isNew } : s
      )
    );
    setHasDraftChanges(true);
  };

  const handleMarkAllVisiblePresent = () => {
    if (studentSessions.length === 0) return;
    const visibleIds = new Set(studentSessions.map((s) => s.id));
    setDraftSessions((prev) =>
      prev.map((s) =>
        visibleIds.has(s.id)
          ? { ...s, status: 'present', isModified: !s.isNew ? true : false }
          : s
      )
    );
    setHasDraftChanges(true);
  };

  const openEditModal = (record) => {
    setEditingSession(record);
    setEditDate(record.date ? dayjs(record.date) : dayjs());
    setEditSlotId(record.defaultSlotId || undefined);
    setEditClassId(record.classId || '');
    setEditStatus(record.status || 'pending');
  };

  const handleSaveEditModal = () => {
    if (!editingSession || !editDate || !editSlotId) {
      message.warning('Vui lòng chọn đầy đủ ngày và slot');
      return;
    }

    const nextDateStr = editDate.format('YYYY-MM-DD');
    setDraftSessions((prev) =>
      prev.map((s) =>
        s.id === editingSession.id
          ? {
              ...s,
              date: nextDateStr,
              defaultSlotId: editSlotId,
              classId: editClassId || '',
              status: editStatus,
              isModified: !s.isNew,
            }
          : s
      )
    );
    setHasDraftChanges(true);
    setEditingSession(null);
  };

  const handleDraftDeleteSession = (sessionId) => {
    if (sessionId && !String(sessionId).startsWith('temp_')) {
      setDeletedSessionIds((prev) => [...prev, sessionId]);
    }
    setDraftSessions((prev) => prev.filter((s) => s.id !== sessionId));
    setHasDraftChanges(true);
  };

  const handleSaveAllChanges = async () => {
    if (!selectedStudent) return;
    setSaving(true);
    try {
      await syncStudentSlots(selectedStudent.id, draftSessions, deletedSessionIds);
      message.success('Đã lưu tất cả thay đổi buổi học!');
      setHasDraftChanges(false);
      setDeletedSessionIds([]);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể lưu thay đổi');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      title: 'Tên',
      dataIndex: 'name',
      key: 'name',
      sorter: (a, b) =>
        (a.name || a.username || '').localeCompare(b.name || b.username || '', 'vi', {
          sensitivity: 'base',
        }),
      sortDirections: ['ascend', 'descend'],
      render: (name, record) => (
        <div>
          <Text strong>{name || record.username || 'Unnamed'}</Text>
          {record.username && (
            <div style={{ fontSize: 12, color: '#8c8c8c' }}>@{record.username}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Lớp',
      dataIndex: 'grade',
      key: 'grade',
      filters: gradesData.map((g) => ({ text: g, value: g })),
      onFilter: (value, record) => record.grade === value,
      render: (grade) => <Tag color="purple">{grade || 'N/A'}</Tag>,
    },
  ];

  const sessionColumns = [
    {
      title: 'Ngày',
      dataIndex: 'date',
      key: 'date',
      render: (dateStr, record) => {
        const d = dayjs(dateStr);
        const dayIdx = getWeekdayIndexMon0(d);
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span>
              <strong>{d.format('DD/MM/YYYY')}</strong>{' '}
              <Text type="secondary">({WEEKDAY_LABELS[dayIdx]})</Text>
            </span>
            {record.isNew && <Tag color="green">Mới</Tag>}
            {!record.isNew && record.isModified && <Tag color="gold">Đã sửa</Tag>}
          </div>
        );
      },
    },
    {
      title: 'Khung giờ',
      key: 'timeSlot',
      render: (_, record) => {
        const ds = defaultSlotsMap[record.defaultSlotId];
        return ds ? (
          <Tag color="blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={12} /> {ds.startTime} - {ds.endTime}
          </Tag>
        ) : (
          <Text type="secondary">Tùy chỉnh</Text>
        );
      },
    },
    {
      title: 'Lớp học',
      dataIndex: 'classId',
      key: 'classId',
      render: (classId) => {
        const cls = classesMap[classId];
        return <Tag color={cls ? 'purple' : 'default'}>{cls?.name || 'Chưa rõ'}</Tag>;
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => (
        <Select
          size="small"
          value={status || 'pending'}
          onChange={(val) => handleDraftStatusChange(record.id, val)}
          disabled={saving}
          options={STATUS_OPTIONS}
          style={{ width: 132 }}
        />
      ),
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
            onClick={() => openEditModal(record)}
            disabled={saving}
          />
          <Button
            type="text"
            danger
            size="small"
            icon={<Trash2 size={14} />}
            onClick={() => handleDraftDeleteSession(record.id)}
            disabled={saving}
          />
        </Space>
      ),
    },
  ];

  const slotSelectOptions = defaultSlots.map((ds) => ({
    value: ds.id,
    label:
      ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}`
        ? `${ds.startTime} - ${ds.endTime} (${ds.title})`
        : `${ds.startTime} - ${ds.endTime}`,
  }));

  const classSelectOptions = [
    { value: '', label: 'Chưa rõ' },
    ...classes.map((c) => ({ value: c.id, label: c.name })),
  ];

  const addWeekStart = addDate ? getMondayOfWeek(addDate) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Search Bar */}
      <div>
        <Input
          placeholder="Tìm kiếm học sinh theo tên..."
          prefix={<Search size={16} style={{ color: '#8c8c8c', marginRight: 4 }} />}
          allowClear
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ maxWidth: 400, borderRadius: 8 }}
        />
      </div>

      {/* Main Content: Student List + Detail Card */}
      <div
        className={`grid gap-4 items-start ${
          selectedStudent ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        <div className="min-w-0">
          <AdminResponsiveTable
            dataSource={filteredStudents}
            columns={columns}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10, size: 'small' }}
            scroll={{ x: 'max-content' }}
            onRow={(record) => ({
              onClick: () => setSelectedStudent(record),
              style: {
                cursor: 'pointer',
                background: selectedStudent?.id === record.id ? '#e6f4ff' : undefined,
              },
            })}
          />
        </div>

        {selectedStudent && (
          <div className="min-w-0">
            <Card
              title={
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Calendar size={18} color="#722ed1" />
                  <span>{selectedStudent.name || selectedStudent.username}</span>
                  <Tag color="purple">{selectedStudent.grade || 'N/A'}</Tag>
                </div>
              }
              extra={
                <Space size="small" wrap>
                  <Button
                    type="default"
                    size="small"
                    icon={<Plus size={14} />}
                    onClick={openAddModal}
                  >
                    Thêm buổi học
                  </Button>
                  <Button
                    type="text"
                    icon={<X size={16} />}
                    onClick={() => setSelectedStudent(null)}
                  />
                </Space>
              }
              styles={{ body: { padding: 14 } }}
            >
              {/* Day / Week / Month Filter + Quick Mark All Present */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 14,
                  padding: '8px 10px',
                  background: '#fafafa',
                  borderRadius: 8,
                  border: '1px solid #f0f0f0',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <Segmented
                    size="small"
                    value={filterMode}
                    onChange={setFilterMode}
                    options={[
                      { value: 'day', label: 'Ngày' },
                      { value: 'week', label: 'Tuần' },
                      { value: 'month', label: 'Tháng' },
                    ]}
                  />
                  <div className="flex flex-wrap items-center gap-1">
                    <Button size="small" icon={<ChevronLeft size={14} />} onClick={() => handleStep(-1)} />
                    <DatePicker
                      size="small"
                      picker={filterMode === 'day' ? 'date' : filterMode}
                      value={filterDate}
                      onChange={(val) => val && setFilterDate(val)}
                      allowClear={false}
                      format={
                        filterMode === 'month'
                          ? 'MM/YYYY'
                          : filterMode === 'day'
                          ? 'DD/MM/YYYY'
                          : undefined
                      }
                    />
                    <Button size="small" icon={<ChevronRight size={14} />} onClick={() => handleStep(1)} />
                    <Button size="small" onClick={() => setFilterDate(dayjs())}>
                      Hôm nay
                    </Button>
                  </div>
                </div>

                {studentSessions.length > 0 && (
                  <Button
                    size="small"
                    icon={<CheckCheck size={14} color="#52c41a" />}
                    onClick={handleMarkAllVisiblePresent}
                  >
                    Có mặt tất cả ({studentSessions.length})
                  </Button>
                )}
              </div>

              {studentSessions.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="Không có buổi học nào trong khoảng thời gian này."
                />
              ) : (
                <AdminResponsiveTable
                  dataSource={studentSessions}
                  columns={sessionColumns}
                  rowKey="id"
                  loading={saving}
                  pagination={{ pageSize: 8, size: 'small' }}
                  size="small"
                  scroll={{ x: 'max-content' }}
                />
              )}

              {/* Save / Revert Draft Footer */}
              <div className="flex flex-wrap justify-end items-center gap-2 mt-3.5 pt-3 border-t border-[#f0f0f0]">
                <Button
                  icon={<RotateCcw size={14} />}
                  onClick={() => resetDraftFromServer(selectedStudent, allSlots)}
                  disabled={!hasDraftChanges || saving}
                >
                  Hoàn tác
                </Button>
                <Badge dot={hasDraftChanges} offset={[-4, 4]}>
                  <Button
                    type="primary"
                    icon={<Save size={15} />}
                    onClick={handleSaveAllChanges}
                    loading={saving}
                    disabled={!hasDraftChanges}
                  >
                    Lưu thay đổi
                  </Button>
                </Badge>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Modal Thêm buổi học cho học sinh (lưu vào bản nháp) */}
      <Modal
        title={`Thêm buổi học: ${selectedStudent?.name || selectedStudent?.username || ''}`}
        open={addModalOpen}
        onOk={handleStageAddSessions}
        onCancel={() => setAddModalOpen(false)}
        okText={`Thêm (${addTargetDates.length} buổi)`}
        cancelText="Hủy"
        okButtonProps={{ disabled: !addSlotId || addTargetDates.length === 0 }}
        destroyOnHidden
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
              Chọn Slot
            </Text>
            <Select
              placeholder="Chọn khung giờ"
              value={addSlotId}
              onChange={setAddSlotId}
              options={slotSelectOptions}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Lớp học
            </Text>
            <Select
              value={addClassId}
              onChange={setAddClassId}
              options={classSelectOptions}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Tùy chọn lặp lại
            </Text>
            <div className="max-w-full overflow-x-auto">
              <Radio.Group
                value={addRepeatMode}
                onChange={(e) => setAddRepeatMode(e.target.value)}
                optionType="button"
                buttonStyle="solid"
                size="small"
                className="flex flex-wrap gap-1"
              >
                <Radio.Button value="single">
                  Chỉ ngày {addDate ? addDate.format('DD/MM') : ''}
                </Radio.Button>
                <Radio.Button value="week">Theo tuần</Radio.Button>
                <Radio.Button value="month">Từ hôm nay đến hết tháng</Radio.Button>
              </Radio.Group>
            </div>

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
                  Sẽ thêm {addTargetDates.length} buổi
                  {addTargetDates.length > 0 && addTargetDates.length <= 8
                    ? `: ${addTargetDates.map((d) => dayjs(d).format('DD/MM')).join(', ')}`
                    : ''}
                </Text>
              </div>
            )}
          </div>
        </div>
      </Modal>

      {/* Modal Chỉnh sửa buổi học (lưu vào bản nháp) */}
      <Modal
        title="Chỉnh sửa buổi học"
        open={Boolean(editingSession)}
        onOk={handleSaveEditModal}
        onCancel={() => setEditingSession(null)}
        okText="Cập nhật"
        cancelText="Hủy"
        destroyOnHidden
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Ngày học
            </Text>
            <DatePicker
              value={editDate}
              onChange={(val) => val && setEditDate(val)}
              format="DD/MM/YYYY"
              allowClear={false}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Slot
            </Text>
            <Select
              value={editSlotId}
              onChange={setEditSlotId}
              options={slotSelectOptions}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Lớp học
            </Text>
            <Select
              value={editClassId}
              onChange={setEditClassId}
              options={classSelectOptions}
              style={{ width: '100%' }}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Trạng thái
            </Text>
            <Select
              value={editStatus}
              onChange={setEditStatus}
              options={STATUS_OPTIONS}
              style={{ width: '100%' }}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ScheduleStudentsTab;
