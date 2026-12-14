import React, { useState, useMemo } from 'react';
import { Button, Tag, Typography, Empty, message } from 'antd';
import { Coins, Edit2 } from 'lucide-react';
import dayjs from 'dayjs';
import { getUserById } from '@/shared/services/userService';
import { saveClassTuition } from '@/shared/services/classService';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import { doesClassMatchMonth } from '@/shared/utils/dateUtils';
import { STATUS_TAG_CONFIG } from './tuitionConstants';
import TuitionFilterBar from './TuitionFilterBar';
import TuitionEntityDetailModals from './TuitionEntityDetailModals';
import EditTuitionModal from './EditTuitionModal';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Text } = Typography;

const RevenueTuitionTab = ({
  tuitionEntries = [],
  courses = [],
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
  const [filterCourseId, setFilterCourseId] = useState(undefined);
  const [filterClassId, setFilterClassId] = useState(undefined);
  const [filterStatus, setFilterStatus] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterReceiverId, setFilterReceiverId] = useState(undefined);
  const [filterPaymentMethodId, setFilterPaymentMethodId] = useState(undefined);
  const [searchText, setSearchText] = useState('');
  const [sortOrder, setSortOrder] = useState('az');

  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState(null);
  const [studentDetailLoading, setStudentDetailLoading] = useState(false);
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [selectedTeacherDetail, setSelectedTeacherDetail] = useState(null);
  const [teacherDetailLoading, setTeacherDetailLoading] = useState(false);

  const [editingEntry, setEditingEntry] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editSaving, setEditSaving] = useState(false);

  const availableClasses = useMemo(
    () =>
      classes.filter((cls) => {
        if (!doesClassMatchMonth(cls, filterMonth)) return false;
        if (filterCourseId && cls.courseId !== filterCourseId) return false;
        return true;
      }),
    [classes, filterMonth, filterCourseId]
  );

  const effectiveFilterClassId = useMemo(
    () =>
      filterClassId && availableClasses.some((c) => c.id === filterClassId)
        ? filterClassId
        : undefined,
    [availableClasses, filterClassId]
  );

  const handleMonthChange = (nextMonth) => {
    setFilterMonth(nextMonth);
    if (filterClassId) {
      const nextAvailable = classes.filter(
        (cls) =>
          doesClassMatchMonth(cls, nextMonth) &&
          (!filterCourseId || cls.courseId === filterCourseId)
      );
      if (!nextAvailable.some((c) => c.id === filterClassId)) {
        setFilterClassId(undefined);
      }
    }
  };

  const classesMap = useMemo(
    () => Object.fromEntries(classes.map((c) => [c.id, c])),
    [classes]
  );
  const receiversMap = useMemo(
    () => Object.fromEntries(receivers.map((r) => [r.id, r])),
    [receivers]
  );
  const paymentMethodsMap = useMemo(
    () => Object.fromEntries(paymentMethods.map((m) => [m.id, m])),
    [paymentMethods]
  );
  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.isActive !== false),
    [paymentMethods]
  );

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = tuitionEntries.filter((entry) => {
      if (filterMonth && !doesClassMatchMonth(classesMap[entry.classId], filterMonth)) return false;
      if (filterCourseId && entry.courseId !== filterCourseId) return false;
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
    filterCourseId,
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
      if (fresh) setSelectedStudentDetail(fresh);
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
      if (fresh) setSelectedTeacherDetail(fresh);
    } finally {
      setTeacherDetailLoading(false);
    }
  };

  const selectedStudent = selectedStudentDetail || findLocalUser(selectedStudentId);
  const selectedStudentEntries = useMemo(
    () => (selectedStudentId ? tuitionEntries.filter((e) => e.studentId === selectedStudentId) : []),
    [tuitionEntries, selectedStudentId]
  );

  const selectedTeacher = selectedTeacherDetail || findLocalUser(selectedTeacherId);
  const selectedTeacherClasses = useMemo(
    () =>
      selectedTeacherId
        ? classes.filter(
            (c) =>
              c.teacherId === selectedTeacherId ||
              (selectedTeacher?.id && c.teacherId === selectedTeacher.id)
          )
        : [],
    [classes, selectedTeacherId, selectedTeacher]
  );

  const handleResetFilters = () => {
    setFilterMonth(dayjs());
    setFilterCourseId(undefined);
    setFilterClassId(undefined);
    setFilterStatus(undefined);
    setFilterSubjectId(undefined);
    setFilterTeacherId(undefined);
    setFilterReceiverId(undefined);
    setFilterPaymentMethodId(undefined);
    setSearchText('');
    setSortOrder('az');
  };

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
    const next = { ...editDraft, status: nextStatus };
    if (nextStatus === 'paid') {
      next.paidAmount = Number(editingEntry.defaultTuition) || 0;
      next.paidAt = editDraft.paidAt || new Date().toISOString();
    } else if (nextStatus === 'discounted') {
      next.paidAt = editDraft.paidAt || new Date().toISOString();
    } else if (nextStatus === 'unpaid' || nextStatus === 'dropped') {
      next.paidAmount = 0;
      next.paidAt = null;
      next.receiverId = '';
      next.receiverName = '';
      next.paymentMethodId = '';
      next.paymentMethodName = '';
    }
    setEditDraft(next);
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
    } catch {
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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            <Tag color="blue" style={{ margin: 0 }}>{r.className}</Tag>
            {r.courseName && (
              <Tag color="orange" style={{ margin: 0, fontSize: 11 }}>{r.courseName}</Tag>
            )}
          </div>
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
        <Button type="text" size="small" icon={<Edit2 size={14} />} onClick={() => openEditModal(r)} />
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <TuitionFilterBar
        filterMonth={filterMonth}
        onMonthChange={handleMonthChange}
        courses={courses}
        filterCourseId={filterCourseId}
        onCourseChange={(nextCourseId) => {
          setFilterCourseId(nextCourseId);
          setFilterClassId(undefined);
        }}
        availableClasses={availableClasses}
        effectiveFilterClassId={effectiveFilterClassId}
        onClassChange={setFilterClassId}
        filterStatus={filterStatus}
        onStatusChange={setFilterStatus}
        subjects={subjects}
        filterSubjectId={filterSubjectId}
        onSubjectChange={setFilterSubjectId}
        teachers={teachers}
        filterTeacherId={filterTeacherId}
        onTeacherChange={setFilterTeacherId}
        receivers={receivers}
        filterReceiverId={filterReceiverId}
        onReceiverChange={setFilterReceiverId}
        paymentMethods={paymentMethods}
        filterPaymentMethodId={filterPaymentMethodId}
        onPaymentMethodChange={setFilterPaymentMethodId}
        searchText={searchText}
        onSearchChange={setSearchText}
        sortOrder={sortOrder}
        onSortOrderChange={setSortOrder}
        onReset={handleResetFilters}
      />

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
        <AdminResponsiveTable
          dataSource={filteredEntries}
          columns={columns}
          rowKey="key"
          loading={loading}
          pagination={{ pageSize: 15, showSizeChanger: true, size: 'small' }}
          size="small"
          scroll={{ x: true }}
        />
      )}

      <TuitionEntityDetailModals
        selectedStudentId={selectedStudentId}
        selectedStudent={selectedStudent}
        studentDetailLoading={studentDetailLoading}
        selectedStudentEntries={selectedStudentEntries}
        onCloseStudent={() => {
          setSelectedStudentId(null);
          setSelectedStudentDetail(null);
        }}
        selectedTeacherId={selectedTeacherId}
        selectedTeacher={selectedTeacher}
        teacherDetailLoading={teacherDetailLoading}
        selectedTeacherClasses={selectedTeacherClasses}
        subjectsMap={subjectsMap}
        onCloseTeacher={() => {
          setSelectedTeacherId(null);
          setSelectedTeacherDetail(null);
        }}
      />

      <EditTuitionModal
        editingEntry={editingEntry}
        editDraft={editDraft}
        setEditDraft={setEditDraft}
        editSaving={editSaving}
        receivers={receivers}
        receiversMap={receiversMap}
        activePaymentMethods={activePaymentMethods}
        paymentMethodsMap={paymentMethodsMap}
        onStatusChange={handleEditStatusChange}
        onOk={handleSaveEditTuition}
        onCancel={() => {
          setEditingEntry(null);
          setEditDraft(null);
        }}
      />
    </div>
  );
};

export default RevenueTuitionTab;
