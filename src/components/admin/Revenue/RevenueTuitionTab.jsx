// src/components/admin/Revenue/RevenueTuitionTab.jsx
import React, { useState, useMemo } from 'react';
import {
  Table,
  Select,
  DatePicker,
  Input,
  Button,
  Tag,
  Typography,
  Empty,
  Modal,
  Descriptions,
  Spin,
  InputNumber,
  message,
} from 'antd';
import {
  RotateCcw,
  Search,
  ArrowDownAZ,
  ArrowUpZA,
  Coins,
  User,
  GraduationCap,
  Edit2,
} from 'lucide-react';
import dayjs from 'dayjs';
import { getUserById } from '../../../firebase/userService';
import { saveClassTuition } from '../../../firebase/classService';

const { Text } = Typography;

const TUITION_STATUS_OPTIONS = [
  { value: 'unpaid', label: 'Chưa đóng' },
  { value: 'paid', label: 'Đã đóng' },
  { value: 'discounted', label: 'Miễn giảm' },
  { value: 'dropped', label: 'Đã ngưng học' },
];

const STATUS_TAG_CONFIG = {
  paid: { label: 'Đã đóng', color: 'success' },
  discounted: { label: 'Miễn giảm', color: 'processing' },
  unpaid: { label: 'Chưa đóng', color: 'warning' },
  dropped: { label: 'Đã ngưng học', color: 'default' },
};

const formatCurrency = (val) => `${Number(val || 0).toLocaleString('vi-VN')} đ`;

const doesClassMatchMonth = (cls, monthDayjs) => {
  if (!monthDayjs) return true;
  if (!cls?.startDate) return false;
  const start = dayjs(cls.startDate);
  if (!start.isValid()) return false;

  if (cls.endDate) {
    const end = dayjs(cls.endDate);
    if (end.isValid()) {
      const monthStart = monthDayjs.startOf('month').startOf('day');
      const monthEnd = monthDayjs.endOf('month').startOf('day');
      return !start.isAfter(monthEnd, 'day') && !end.isBefore(monthStart, 'day');
    }
  }
  return start.year() === monthDayjs.year() && start.month() === monthDayjs.month();
};

const RevenueTuitionTab = ({
  tuitionEntries = [],
  classes = [],
  subjects = [],
  teachers = [],
  receivers = [],
  paymentMethods = [],
  users = [],
  usersMap = {},
  subjectsMap = {},
  loading = false,
  onRefresh,
}) => {
  const [filterMonth, setFilterMonth] = useState(() => dayjs());
  const [filterClassId, setFilterClassId] = useState(undefined);
  const [filterStatus, setFilterStatus] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterReceiverId, setFilterReceiverId] = useState(undefined);
  const [filterPaymentMethodId, setFilterPaymentMethodId] = useState(undefined);
  const [searchText, setSearchText] = useState('');
  const [sortOrder, setSortOrder] = useState('az'); // 'az' | 'za'
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [studentDetailLoading, setStudentDetailLoading] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [selectedTeacherDetail, setSelectedTeacherDetail] = useState(null);
  const [teacherDetailLoading, setTeacherDetailLoading] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  // Danh sách lớp phụ thuộc vào thời gian (tháng) được chọn
  const availableClasses = useMemo(
    () => classes.filter((cls) => doesClassMatchMonth(cls, filterMonth)),
    [classes, filterMonth]
  );

  const effectiveFilterClassId = useMemo(
    () => (filterClassId && availableClasses.some((c) => c.id === filterClassId) ? filterClassId : undefined),
    [availableClasses, filterClassId]
  );

  const handleMonthChange = (nextMonth) => {
    setFilterMonth(nextMonth);
    if (filterClassId) {
      const nextAvailable = classes.filter((cls) => doesClassMatchMonth(cls, nextMonth));
      if (!nextAvailable.some((c) => c.id === filterClassId)) {
        setFilterClassId(undefined);
      }
    }
  };

  const classesMap = useMemo(() => {
    const map = {};
    classes.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [classes]);

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();

    const list = tuitionEntries.filter((entry) => {
      if (filterMonth) {
        const cls = classesMap[entry.classId];
        if (!doesClassMatchMonth(cls, filterMonth)) return false;
      }
      if (effectiveFilterClassId && entry.classId !== effectiveFilterClassId) return false;
      if (filterStatus && entry.status !== filterStatus) return false;
      if (filterSubjectId && entry.subjectId !== filterSubjectId) return false;
      if (filterTeacherId && entry.teacherId !== filterTeacherId) return false;
      if (filterReceiverId && entry.receiverId !== filterReceiverId) return false;
      if (filterPaymentMethodId && entry.paymentMethodId !== filterPaymentMethodId) return false;
      if (q) {
        const nameMatch = (entry.studentName || '').toLowerCase().includes(q);
        const userMatch = (entry.studentUsername || '').toLowerCase().includes(q);
        if (!nameMatch && !userMatch) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const cmp = (a.studentName || '').localeCompare(b.studentName || '', 'vi', {
        sensitivity: 'base',
      });
      return sortOrder === 'za' ? -cmp : cmp;
    });

    return list;
  }, [
    tuitionEntries,
    classesMap,
    filterMonth,
    effectiveFilterClassId,
    filterStatus,
    filterSubjectId,
    filterTeacherId,
    filterReceiverId,
    filterPaymentMethodId,
    searchText,
    sortOrder,
  ]);

  const summary = useMemo(() => {
    let totalCollected = 0;
    let totalUnpaid = 0;
    filteredEntries.forEach((e) => {
      if (e.status === 'paid' || e.status === 'discounted') {
        totalCollected += Number(e.paidAmount) || 0;
      } else if (e.status === 'unpaid') {
        totalUnpaid += Number(e.defaultTuition) || 0;
      }
    });
    return { totalCollected, totalUnpaid };
  }, [filteredEntries]);

  const findLocalUser = (id) => {
    if (!id) return null;
    if (usersMap[id]) return usersMap[id];
    return users.find((u) => u.id === id || u.username === id) || null;
  };

  const handleOpenStudentModal = async (entry) => {
    const id = entry?.studentId;
    if (!id) return;
    const localUser = entry.studentData || findLocalUser(id);
    setSelectedStudentId(id);
    setSelectedStudentDetail(localUser);
    if (!localUser) setStudentDetailLoading(true);
    try {
      const fresh = await getUserById(id);
      if (fresh) {
        setSelectedStudentDetail(fresh);
      }
    } finally {
      setStudentDetailLoading(false);
    }
  };

  const handleOpenTeacherModal = async (entry) => {
    const id = entry?.teacherId;
    if (!id) return;
    const localUser = entry.teacherData || findLocalUser(id);
    setSelectedTeacherId(id);
    setSelectedTeacherDetail(localUser);
    if (!localUser) setTeacherDetailLoading(true);
    try {
      const fresh = await getUserById(id);
      if (fresh) {
        setSelectedTeacherDetail(fresh);
      }
    } finally {
      setTeacherDetailLoading(false);
    }
  };

  const selectedStudent = selectedStudentDetail || findLocalUser(selectedStudentId);
  const selectedStudentEntries = useMemo(() => {
    if (!selectedStudentId) return [];
    return tuitionEntries.filter((e) => e.studentId === selectedStudentId);
  }, [tuitionEntries, selectedStudentId]);

  const selectedTeacher = selectedTeacherDetail || findLocalUser(selectedTeacherId);
  const selectedTeacherClasses = useMemo(() => {
    if (!selectedTeacherId) return [];
    return classes.filter(
      (c) =>
        c.teacherId === selectedTeacherId ||
        (selectedTeacher?.id && c.teacherId === selectedTeacher.id)
    );
  }, [classes, selectedTeacherId, selectedTeacher]);

  const handleResetFilters = () => {
    setFilterMonth(dayjs());
    setFilterClassId(undefined);
    setFilterStatus(undefined);
    setFilterSubjectId(undefined);
    setFilterTeacherId(undefined);
    setFilterReceiverId(undefined);
    setFilterPaymentMethodId(undefined);
    setSearchText('');
    setSortOrder('az');
  };

  const receiversMap = useMemo(() => {
    const map = {};
    receivers.forEach((r) => {
      map[r.id] = r;
    });
    return map;
  }, [receivers]);

  const paymentMethodsMap = useMemo(() => {
    const map = {};
    paymentMethods.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [paymentMethods]);

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.isActive !== false),
    [paymentMethods]
  );

  const openEditModal = (entry) => {
    setEditingEntry(entry);
    setEditDraft({
      status: entry.status || 'unpaid',
      paidAmount: Number(entry.paidAmount ?? (entry.status === 'paid' ? entry.defaultTuition : 0)),
      receiverId: entry.receiverId || '',
      receiverName: entry.receiverName || '',
      paymentMethodId: entry.paymentMethodId || '',
      paymentMethodName: entry.paymentMethodName || '',
      note: entry.note || '',
      paidAt: entry.paidAt || null,
    });
  };

  const handleEditStatusChange = (nextStatus) => {
    if (!editDraft || !editingEntry) return;
    let nextAmount = editDraft.paidAmount;
    let nextPaidAt = editDraft.paidAt || null;
    let nextReceiverId = editDraft.receiverId || '';
    let nextReceiverName = editDraft.receiverName || '';
    let nextPaymentMethodId = editDraft.paymentMethodId || '';
    let nextPaymentMethodName = editDraft.paymentMethodName || '';

    if (nextStatus === 'paid') {
      nextAmount = Number(editingEntry.defaultTuition) || 0;
      nextPaidAt = editDraft.paidAt || new Date().toISOString();
    } else if (nextStatus === 'discounted') {
      nextPaidAt = editDraft.paidAt || new Date().toISOString();
    } else if (nextStatus === 'unpaid' || nextStatus === 'dropped') {
      nextAmount = 0;
      nextPaidAt = null;
      nextReceiverId = '';
      nextReceiverName = '';
      nextPaymentMethodId = '';
      nextPaymentMethodName = '';
    }

    setEditDraft({
      ...editDraft,
      status: nextStatus,
      paidAmount: nextAmount,
      paidAt: nextPaidAt,
      receiverId: nextReceiverId,
      receiverName: nextReceiverName,
      paymentMethodId: nextPaymentMethodId,
      paymentMethodName: nextPaymentMethodName,
    });
  };

  const handleSaveEditTuition = async () => {
    if (!editingEntry || !editDraft) return;
    const cls = classesMap[editingEntry.classId];
    if (!cls) return;

    setEditSaving(true);
    try {
      const updatedRecords = {
        ...(cls.tuitionRecords || {}),
        [editingEntry.studentId]: {
          status: editDraft.status,
          paidAmount: Number(editDraft.paidAmount) || 0,
          paidAt: editDraft.paidAt || null,
          receiverId: editDraft.receiverId || '',
          receiverName: editDraft.receiverName || '',
          paymentMethodId: editDraft.paymentMethodId || '',
          paymentMethodName: editDraft.paymentMethodName || '',
          note: editDraft.note || '',
        },
      };
      await saveClassTuition(editingEntry.classId, updatedRecords);
      message.success('Đã cập nhật thông tin học phí!');
      setEditingEntry(null);
      setEditDraft(null);
      if (onRefresh) await onRefresh();
    } catch (error) {
      message.error('Không thể cập nhật học phí');
    } finally {
      setEditSaving(false);
    }
  };

  const columns = [
    {
      title: 'Học sinh',
      key: 'studentName',
      render: (_, r) => (
        <div
          onClick={(e) => {
            e.stopPropagation();
            handleOpenStudentModal(r);
          }}
          style={{ cursor: 'pointer', display: 'inline-block' }}
        >
          <span
            style={{
              color: '#1677ff',
              fontWeight: 600,
              textDecoration: 'underline',
              textUnderlineOffset: 2,
            }}
          >
            {r.studentName}
          </span>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>
            {r.studentGrade || 'N/A'}
            {r.studentUsername ? ` • @${r.studentUsername}` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'Lớp học',
      key: 'className',
      render: (_, r) => (
        <div>
          <Tag color="blue">{r.className}</Tag>
          {r.classStartDate && (
            <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>
              {dayjs(r.classStartDate).format('DD/MM/YYYY')}
              {r.classEndDate ? ` - ${dayjs(r.classEndDate).format('DD/MM/YYYY')}` : ''}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Môn học',
      dataIndex: 'subjectName',
      key: 'subjectName',
      render: (name) => <Tag color={name ? 'cyan' : 'default'}>{name || 'Chưa rõ'}</Tag>,
    },
    {
      title: 'Giáo viên',
      dataIndex: 'teacherName',
      key: 'teacherName',
      render: (name, r) =>
        r.teacherId && name ? (
          <Tag
            color="purple"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenTeacherModal(r);
            }}
            style={{ cursor: 'pointer' }}
          >
            {name}
          </Tag>
        ) : (
          <Tag color="default">Chưa rõ</Tag>
        ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (st) => {
        const cfg = STATUS_TAG_CONFIG[st] || STATUS_TAG_CONFIG.unpaid;
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: 'Số tiền',
      key: 'amount',
      align: 'right',
      render: (_, r) => {
        if (r.status === 'paid' || r.status === 'discounted') {
          return (
            <Text strong style={{ color: '#389e0d' }}>
              {formatCurrency(r.paidAmount)}
            </Text>
          );
        }
        if (r.status === 'unpaid') {
          return (
            <div>
              <Text type="secondary">0 đ</Text>
              {r.defaultTuition > 0 && (
                <div style={{ fontSize: 11, color: '#d48806' }}>
                  Cần đóng: {formatCurrency(r.defaultTuition)}
                </div>
              )}
            </div>
          );
        }
        return <Text type="secondary">-</Text>;
      },
    },
    {
      title: 'Ngày thanh toán',
      key: 'paidAt',
      render: (_, r) =>
        r.paidAt && (r.status === 'paid' || r.status === 'discounted') ? (
          <Text style={{ fontSize: 13 }}>{dayjs(r.paidAt).format('DD/MM/YYYY HH:mm')}</Text>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Người nhận',
      dataIndex: 'receiverName',
      key: 'receiverName',
      render: (val, r) =>
        (r.status === 'paid' || r.status === 'discounted') && val ? (
          <Tag color="geekblue">{val}</Tag>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Hình thức',
      dataIndex: 'paymentMethodName',
      key: 'paymentMethodName',
      render: (val, r) =>
        (r.status === 'paid' || r.status === 'discounted') && val ? (
          <Tag color="gold">{val}</Tag>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Ghi chú',
      dataIndex: 'note',
      key: 'note',
      render: (note) => note || <Text type="secondary">-</Text>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 75,
      align: 'center',
      render: (_, r) => (
        <Button
          type="text"
          size="small"
          icon={<Edit2 size={14} />}
          onClick={() => openEditModal(r)}
        />
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Filter Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 10,
          padding: '12px 14px',
          background: '#fafafa',
          border: '1px solid #f0f0f0',
          borderRadius: 8,
        }}
      >
        <DatePicker
          picker="month"
          value={filterMonth}
          onChange={handleMonthChange}
          format="MM/YYYY"
          placeholder="Tất cả tháng"
          allowClear
          style={{ width: 135 }}
        />

        <Select
          allowClear
          showSearch
          placeholder={
            availableClasses.length > 0 ? 'Chọn lớp học' : 'Không có lớp trong tháng'
          }
          value={effectiveFilterClassId}
          onChange={setFilterClassId}
          optionFilterProp="label"
          options={availableClasses.map((c) => ({
            value: c.id,
            label: c.name,
          }))}
          style={{ minWidth: 180 }}
        />

        <Select
          allowClear
          placeholder="Trạng thái"
          value={filterStatus}
          onChange={setFilterStatus}
          options={TUITION_STATUS_OPTIONS}
          style={{ minWidth: 145 }}
        />

        <Select
          allowClear
          showSearch
          placeholder="Môn học"
          value={filterSubjectId}
          onChange={setFilterSubjectId}
          optionFilterProp="label"
          options={subjects.map((s) => ({
            value: s.id,
            label: s.name,
          }))}
          style={{ minWidth: 150 }}
        />

        <Select
          allowClear
          showSearch
          placeholder="Giáo viên"
          value={filterTeacherId}
          onChange={setFilterTeacherId}
          optionFilterProp="label"
          options={teachers.map((t) => ({
            value: t.id,
            label: t.name || t.username,
          }))}
          style={{ minWidth: 160 }}
        />

        <Select
          allowClear
          showSearch
          placeholder="Người nhận"
          value={filterReceiverId}
          onChange={setFilterReceiverId}
          optionFilterProp="label"
          options={receivers.map((r) => ({
            value: r.id,
            label: `${r.name || r.username} (${r.role === 'Admin' ? 'Admin' : 'GV'})`,
          }))}
          style={{ minWidth: 160 }}
        />

        <Select
          allowClear
          showSearch
          placeholder="Hình thức thanh toán"
          value={filterPaymentMethodId}
          onChange={setFilterPaymentMethodId}
          optionFilterProp="label"
          options={paymentMethods.map((m) => ({
            value: m.id,
            label: m.name,
          }))}
          style={{ minWidth: 170 }}
        />

        <Input
          allowClear
          prefix={<Search size={14} color="#8c8c8c" />}
          placeholder="Tìm tên học sinh..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          style={{ width: 185 }}
        />

        <Select
          value={sortOrder}
          onChange={setSortOrder}
          options={[
            {
              value: 'az',
              label: (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ArrowDownAZ size={14} /> Tên A → Z
                </span>
              ),
            },
            {
              value: 'za',
              label: (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ArrowUpZA size={14} /> Tên Z → A
                </span>
              ),
            },
          ]}
          style={{ width: 135 }}
        />

        <Button
          type="link"
          size="small"
          icon={<RotateCcw size={13} />}
          onClick={handleResetFilters}
          style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          Mặc định
        </Button>
      </div>

      {/* Summary Strip */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          padding: '8px 14px',
          background: '#f6ffed',
          border: '1px solid #d9f7be',
          borderRadius: 8,
        }}
      >
        <Tag color="blue" style={{ margin: 0 }}>
          Tổng số: {filteredEntries.length} mục
        </Tag>
        <Text style={{ fontSize: 13 }}>
          <Coins size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4, color: '#389e0d' }} />
          Đã thu:{' '}
          <Text strong style={{ color: '#389e0d' }}>
            {formatCurrency(summary.totalCollected)}
          </Text>
        </Text>
        <Text style={{ fontSize: 13 }}>
          Chưa thu dự kiến:{' '}
          <Text strong style={{ color: '#d48806' }}>
            {formatCurrency(summary.totalUnpaid)}
          </Text>
        </Text>
      </div>

      {filteredEntries.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Không có bản ghi học phí nào phù hợp với bộ lọc."
        />
      ) : (
        <Table
          dataSource={filteredEntries}
          columns={columns}
          rowKey="key"
          loading={loading}
          pagination={{ pageSize: 15, showSizeChanger: true, size: 'small' }}
          size="small"
          scroll={{ x: true }}
        />
      )}

      {/* Modal Chi tiết học sinh */}
      <Modal
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="#1677ff" />
            Thông tin học sinh
          </span>
        }
        open={Boolean(selectedStudentId)}
        onCancel={() => {
          setSelectedStudentId(null);
          setSelectedStudentDetail(null);
        }}
        footer={[
          <Button
            key="close"
            type="primary"
            onClick={() => {
              setSelectedStudentId(null);
              setSelectedStudentDetail(null);
            }}
          >
            Đóng
          </Button>,
        ]}
        width={640}
        destroyOnHidden
      >
        {studentDetailLoading && !selectedStudent ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin />
          </div>
        ) : selectedStudent ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Descriptions
              bordered
              size="small"
              column={2}
              items={[
                {
                  key: 'name',
                  label: 'Họ và tên',
                  children: <Text strong>{selectedStudent.name || selectedStudent.username}</Text>,
                },
                {
                  key: 'username',
                  label: 'Tên đăng nhập',
                  children: `@${selectedStudent.username || '-'}`,
                },
                {
                  key: 'grade',
                  label: 'Khối / Lớp',
                  children: <Tag color="blue">{selectedStudent.grade || 'Chưa rõ'}</Tag>,
                },
                {
                  key: 'phone',
                  label: 'SĐT cá nhân',
                  children: selectedStudent.phone || 'Chưa rõ',
                },
                {
                  key: 'parentPhone',
                  label: 'SĐT phụ huynh',
                  children: selectedStudent.parentPhone || 'Chưa rõ',
                },
                {
                  key: 'school',
                  label: 'Trường đang học',
                  children: selectedStudent.school || 'Chưa rõ',
                },
                {
                  key: 'address',
                  label: 'Địa chỉ',
                  span: 2,
                  children: selectedStudent.address || 'Chưa rõ',
                },
              ]}
            />

            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Học phí các lớp ({selectedStudentEntries.length})
              </Text>
              <Table
                dataSource={selectedStudentEntries}
                rowKey="key"
                size="small"
                pagination={false}
                columns={[
                  {
                    title: 'Lớp học',
                    dataIndex: 'className',
                    key: 'className',
                    render: (v) => <Tag color="blue">{v}</Tag>,
                  },
                  {
                    title: 'Môn học',
                    dataIndex: 'subjectName',
                    key: 'subjectName',
                    render: (v) => v || 'Chưa rõ',
                  },
                  {
                    title: 'Trạng thái',
                    dataIndex: 'status',
                    key: 'status',
                    render: (st) => {
                      const cfg = STATUS_TAG_CONFIG[st] || STATUS_TAG_CONFIG.unpaid;
                      return <Tag color={cfg.color}>{cfg.label}</Tag>;
                    },
                  },
                  {
                    title: 'Đã đóng',
                    dataIndex: 'paidAmount',
                    key: 'paidAmount',
                    align: 'right',
                    render: (val, rec) =>
                      rec.status === 'paid' || rec.status === 'discounted'
                        ? formatCurrency(val)
                        : '-',
                  },
                  {
                    title: 'Người nhận',
                    dataIndex: 'receiverName',
                    key: 'receiverName',
                    render: (val, rec) =>
                      (rec.status === 'paid' || rec.status === 'discounted') && val ? val : '-',
                  },
                  {
                    title: 'Hình thức',
                    dataIndex: 'paymentMethodName',
                    key: 'paymentMethodName',
                    render: (val, rec) =>
                      (rec.status === 'paid' || rec.status === 'discounted') && val ? val : '-',
                  },
                ]}
              />
            </div>
          </div>
        ) : (
          <Empty description="Không tìm thấy thông tin học sinh" />
        )}
      </Modal>

      {/* Modal Chi tiết giáo viên */}
      <Modal
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <GraduationCap size={18} color="#722ed1" />
            Thông tin giáo viên
          </span>
        }
        open={Boolean(selectedTeacherId)}
        onCancel={() => {
          setSelectedTeacherId(null);
          setSelectedTeacherDetail(null);
        }}
        footer={[
          <Button
            key="close"
            type="primary"
            onClick={() => {
              setSelectedTeacherId(null);
              setSelectedTeacherDetail(null);
            }}
          >
            Đóng
          </Button>,
        ]}
        width={600}
        destroyOnHidden
      >
        {teacherDetailLoading && !selectedTeacher ? (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin />
          </div>
        ) : selectedTeacher ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Descriptions
              bordered
              size="small"
              column={2}
              items={[
                {
                  key: 'name',
                  label: 'Họ và tên',
                  children: <Text strong>{selectedTeacher.name || selectedTeacher.username}</Text>,
                },
                {
                  key: 'username',
                  label: 'Tên đăng nhập',
                  children: `@${selectedTeacher.username || '-'}`,
                },
                {
                  key: 'subject',
                  label: 'Môn giảng dạy',
                  children: (
                    <Tag color="cyan">
                      {subjectsMap[selectedTeacher.subjectId]?.name || 'Chưa rõ'}
                    </Tag>
                  ),
                },
                {
                  key: 'phone',
                  label: 'SĐT',
                  children: selectedTeacher.phone || 'Chưa rõ',
                },
                {
                  key: 'school',
                  label: 'Trường đang dạy',
                  span: 2,
                  children: selectedTeacher.school || 'Chưa rõ',
                },
              ]}
            />

            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                Các lớp đang phụ trách ({selectedTeacherClasses.length})
              </Text>
              {selectedTeacherClasses.length === 0 ? (
                <Text type="secondary">Chưa phụ trách lớp nào</Text>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {selectedTeacherClasses.map((cls) => (
                    <Tag key={cls.id} color="blue">
                      {cls.name}
                      {cls.startDate ? ` (${dayjs(cls.startDate).format('MM/YYYY')})` : ''}
                    </Tag>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <Empty description="Không tìm thấy thông tin giáo viên" />
        )}
      </Modal>

      {/* Modal Chỉnh sửa đóng phí */}
      <Modal
        title={
          editingEntry
            ? `Cập nhật học phí — ${editingEntry.studentName}`
            : 'Cập nhật học phí'
        }
        open={Boolean(editingEntry)}
        onOk={handleSaveEditTuition}
        onCancel={() => {
          setEditingEntry(null);
          setEditDraft(null);
        }}
        confirmLoading={editSaving}
        okText="Lưu"
        cancelText="Hủy"
        width={540}
        destroyOnHidden
      >
        {editingEntry && editDraft && (() => {
          const isDisabled = editDraft.status === 'dropped' || editDraft.status === 'unpaid' || editSaving;
          const receiverOptions = receivers.map((r) => ({
            value: r.id,
            label: `${r.name || r.username} (${r.role === 'Admin' ? 'Admin' : 'GV'})`,
          }));
          if (editDraft.receiverId && !receiversMap[editDraft.receiverId]) {
            receiverOptions.push({
              value: editDraft.receiverId,
              label: editDraft.receiverName || editDraft.receiverId,
            });
          }

          const methodOptions = activePaymentMethods.map((m) => ({
            value: m.id,
            label: m.name,
          }));
          if (
            editDraft.paymentMethodId &&
            !activePaymentMethods.some((m) => m.id === editDraft.paymentMethodId)
          ) {
            const existingMethod = paymentMethodsMap[editDraft.paymentMethodId];
            methodOptions.push({
              value: editDraft.paymentMethodId,
              label: existingMethod
                ? `${existingMethod.name} (Tạm ngưng)`
                : editDraft.paymentMethodName || editDraft.paymentMethodId,
            });
          }

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 8 }}>
              <div
                style={{
                  padding: '8px 12px',
                  background: '#fafafa',
                  borderRadius: 8,
                  border: '1px solid #f0f0f0',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <Text>
                  Lớp: <Tag color="blue">{editingEntry.className}</Tag>
                </Text>
                <Text>
                  Mặc định: <Text strong>{formatCurrency(editingEntry.defaultTuition)}</Text>
                </Text>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                    Trạng thái
                  </Text>
                  <Select
                    value={editDraft.status}
                    onChange={handleEditStatusChange}
                    options={TUITION_STATUS_OPTIONS}
                    style={{ width: '100%' }}
                    disabled={editSaving}
                  />
                </div>

                <div>
                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                    Số tiền (VNĐ)
                  </Text>
                  <InputNumber
                    min={0}
                    step={50000}
                    value={editDraft.paidAmount}
                    onChange={(val) =>
                      setEditDraft((prev) => ({ ...prev, paidAmount: Number(val) || 0 }))
                    }
                    disabled={isDisabled}
                    formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                    parser={(value) => value.replace(/,/g, '')}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                    Người nhận
                  </Text>
                  <Select
                    allowClear
                    showSearch
                    placeholder="Chọn người nhận"
                    value={editDraft.receiverId || undefined}
                    onChange={(val) => {
                      const recUser = val ? receiversMap[val] : null;
                      setEditDraft((prev) => ({
                        ...prev,
                        receiverId: val || '',
                        receiverName: recUser ? recUser.name || recUser.username || '' : '',
                      }));
                    }}
                    disabled={isDisabled}
                    optionFilterProp="label"
                    options={receiverOptions}
                    style={{ width: '100%' }}
                  />
                </div>

                <div>
                  <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                    Hình thức thanh toán
                  </Text>
                  <Select
                    allowClear
                    showSearch
                    placeholder="Chọn hình thức"
                    value={editDraft.paymentMethodId || undefined}
                    onChange={(val) => {
                      const methodObj = val ? paymentMethodsMap[val] : null;
                      setEditDraft((prev) => ({
                        ...prev,
                        paymentMethodId: val || '',
                        paymentMethodName: methodObj ? methodObj.name || '' : '',
                      }));
                    }}
                    disabled={isDisabled}
                    optionFilterProp="label"
                    options={methodOptions}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div>
                <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
                  Ghi chú
                </Text>
                <Input.TextArea
                  rows={2}
                  placeholder="VD: Miễn giảm 50%, chuyển khoản..."
                  value={editDraft.note}
                  onChange={(e) =>
                    setEditDraft((prev) => ({ ...prev, note: e.target.value }))
                  }
                  disabled={editSaving}
                />
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};

export default RevenueTuitionTab;
