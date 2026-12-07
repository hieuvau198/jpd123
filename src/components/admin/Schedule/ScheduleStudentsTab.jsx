// src/components/admin/Schedule/ScheduleStudentsTab.jsx
import React, { useState, useMemo } from 'react';
import {
  Table,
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
  Popconfirm,
  Space,
  message,
} from 'antd';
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
} from 'lucide-react';
import dayjs from 'dayjs';
import gradesData from '../../../data/system/grades.json';
import {
  addStudentsToSlotsBatch,
  updateStudentSlot,
  deleteStudentSlot,
} from '../../../firebase/slotService';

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
  loading = false,
  onRefresh,
}) => {
  const [searchText, setSearchText] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [filterMode, setFilterMode] = useState('month'); // 'day' | 'week' | 'month'
  const [filterDate, setFilterDate] = useState(() => dayjs());
  const [actionLoading, setActionLoading] = useState(false);

  // Add session modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addDate, setAddDate] = useState(() => dayjs());
  const [addSlotId, setAddSlotId] = useState(undefined);
  const [addRepeatMode, setAddRepeatMode] = useState('single'); // 'single' | 'week' | 'month'
  const [addWeekdays, setAddWeekdays] = useState(() => [getWeekdayIndexMon0(dayjs())]);

  // Edit session modal state
  const [editingSession, setEditingSession] = useState(null);
  const [editDate, setEditDate] = useState(null);
  const [editSlotId, setEditSlotId] = useState(undefined);
  const [editStatus, setEditStatus] = useState('pending');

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

    const ownSlots = (allSlots || []).filter((s) => s.studentId === selectedStudent.id);

    const filtered = ownSlots.filter((s) => {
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
  }, [selectedStudent, allSlots, filterMode, filterDate, defaultSlotsMap]);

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

    // addRepeatMode === 'month': từ hôm nay (hoặc ngày chọn nếu sau hôm nay) đến hết tháng hiện tại
    const todayStart = dayjs().startOf('day');
    const isCurrentMonth =
      baseDate.month() === todayStart.month() && baseDate.year() === todayStart.year();
    const rangeStart = isCurrentMonth && baseDate.isBefore(todayStart, 'day')
      ? todayStart
      : baseDate;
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
    setAddRepeatMode('single');
    setAddWeekdays([getWeekdayIndexMon0(base)]);
    setAddModalOpen(true);
  };

  const handleConfirmAddSessions = async () => {
    if (!selectedStudent) return;
    if (!addSlotId) {
      message.warning('Vui lòng chọn slot');
      return;
    }
    if (addTargetDates.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 ngày');
      return;
    }

    setActionLoading(true);
    try {
      const res = await addStudentsToSlotsBatch({
        students: [selectedStudent],
        defaultSlotId: addSlotId,
        dates: addTargetDates,
        existingSlots: allSlots,
      });
      if (res.addedCount > 0) {
        message.success(`Đã thêm ${res.addedCount} buổi học cho ${selectedStudent.name || selectedStudent.username}`);
      } else {
        message.info('Học sinh đã có mặt trong các buổi học này');
      }
      setAddModalOpen(false);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể thêm buổi học');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (sessionId, newStatus) => {
    setActionLoading(true);
    try {
      await updateStudentSlot(sessionId, { status: newStatus });
      message.success('Đã cập nhật trạng thái');
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể cập nhật trạng thái');
    } finally {
      setActionLoading(false);
    }
  };

  const openEditModal = (record) => {
    setEditingSession(record);
    setEditDate(record.date ? dayjs(record.date) : dayjs());
    setEditSlotId(record.defaultSlotId || undefined);
    setEditStatus(record.status || 'pending');
  };

  const handleSaveEditSession = async () => {
    if (!editingSession || !editDate || !editSlotId) {
      message.warning('Vui lòng chọn đầy đủ ngày và slot');
      return;
    }

    setActionLoading(true);
    try {
      await updateStudentSlot(editingSession.id, {
        date: editDate.format('YYYY-MM-DD'),
        defaultSlotId: editSlotId,
        status: editStatus,
      });
      message.success('Đã cập nhật buổi học');
      setEditingSession(null);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể cập nhật buổi học');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    setActionLoading(true);
    try {
      await deleteStudentSlot(sessionId);
      message.success('Đã xóa buổi học');
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể xóa buổi học');
    } finally {
      setActionLoading(false);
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
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status, record) => (
        <Select
          size="small"
          value={status || 'pending'}
          onChange={(val) => handleStatusChange(record.id, val)}
          disabled={actionLoading}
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
          />
          <Popconfirm
            title="Xóa buổi học này?"
            onConfirm={() => handleDeleteSession(record.id)}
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

  const slotSelectOptions = defaultSlots.map((ds) => ({
    value: ds.id,
    label:
      ds.title && ds.title !== `${ds.startTime} - ${ds.endTime}`
        ? `${ds.startTime} - ${ds.endTime} (${ds.title})`
        : `${ds.startTime} - ${ds.endTime}`,
  }));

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
        style={{
          display: 'grid',
          gridTemplateColumns: selectedStudent ? 'repeat(auto-fit, minmax(360px, 1fr))' : '1fr',
          gap: 16,
          alignItems: 'start',
        }}
      >
        <Table
          dataSource={filteredStudents}
          columns={columns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, size: 'small' }}
          onRow={(record) => ({
            onClick: () => setSelectedStudent(record),
            style: {
              cursor: 'pointer',
              background: selectedStudent?.id === record.id ? '#e6f4ff' : undefined,
            },
          })}
        />

        {selectedStudent && (
          <Card
            title={
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Calendar size={18} color="#722ed1" />
                <span>{selectedStudent.name || selectedStudent.username}</span>
                <Tag color="purple">{selectedStudent.grade || 'N/A'}</Tag>
              </div>
            }
            extra={
              <Space size="small">
                <Button
                  type="primary"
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
            styles={{ body: { padding: 16 } }}
          >
            {/* Day / Week / Month Filter */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 8,
                marginBottom: 14,
                padding: '8px 10px',
                background: '#fafafa',
                borderRadius: 8,
                border: '1px solid #f0f0f0',
              }}
            >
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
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

            {studentSessions.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Không có buổi học nào trong khoảng thời gian này."
              />
            ) : (
              <Table
                dataSource={studentSessions}
                columns={sessionColumns}
                rowKey="id"
                loading={actionLoading}
                pagination={{ pageSize: 8, size: 'small' }}
                size="small"
              />
            )}
          </Card>
        )}
      </div>

      {/* Modal Thêm buổi học cho học sinh */}
      <Modal
        title={`Thêm buổi học: ${selectedStudent?.name || selectedStudent?.username || ''}`}
        open={addModalOpen}
        onOk={handleConfirmAddSessions}
        onCancel={() => setAddModalOpen(false)}
        confirmLoading={actionLoading}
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
              <Radio.Button value="month">Từ hôm nay đến hết tháng</Radio.Button>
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

      {/* Modal Chỉnh sửa buổi học (ngày khác, slot khác, trạng thái) */}
      <Modal
        title="Chỉnh sửa buổi học"
        open={Boolean(editingSession)}
        onOk={handleSaveEditSession}
        onCancel={() => setEditingSession(null)}
        confirmLoading={actionLoading}
        okText="Lưu"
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
