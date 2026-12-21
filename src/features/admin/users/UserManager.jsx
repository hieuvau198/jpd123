// src/components/admin/UserManager/UserManager.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Tag,
  Space,
  Popconfirm,
  message,
  Typography,
  Tooltip,
} from 'antd';
import {
  UserPlus,
  Edit2,
  Trash2,
  Users,
  Search,
  History,
  Calendar,
  ArrowLeft,
  Coins,
  AlertCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  getAllUsers,
  createUser,
  updateUser,
  deleteUsers,
  getAllGroups,
} from '@/shared/services/userService';
import { getAllHistories } from '@/shared/services/historyService';
import { getAllSubjects } from '@/shared/services/subjectService';
import { getAllCourses } from '@/shared/services/courseService';
import { getAllClasses } from '@/shared/services/classService';
import { getAllDefaultSlots } from '@/shared/services/slotService';
import { getAllPaymentMethods } from '@/shared/services/paymentMethodService';
import { getRoadmapCatalog } from '@/features/roadmaps/services/roadmapService';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import gradesData from '@/shared/data/grades.json';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';
import UserFilter from './UserFilter';
import UserModal from './UserModal';
import UserHistoryModal from './UserHistoryModal';
import StudentQuickDetailPanel from './StudentQuickDetailPanel';
import StudentScheduleModal from '@/features/admin/schedule/StudentScheduleModal';

const { Title, Text } = Typography;

const normalizeVietnamese = (str) => {
  if (!str) return '';
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
};

const getUserStatusMeta = (record) => {
  const isInactive = record.status === 'inactive';
  const role = record.role || 'Student';
  if (role === 'Teacher') {
    return isInactive
      ? { label: 'Đã nghỉ dạy', color: 'default' }
      : { label: 'Đang dạy', color: 'success' };
  }
  if (role === 'Admin') {
    return isInactive
      ? { label: 'Ngưng hoạt động', color: 'default' }
      : { label: 'Đang hoạt động', color: 'success' };
  }
  return isInactive
    ? { label: 'Đã nghỉ', color: 'default' }
    : { label: 'Đang học', color: 'success' };
};

const UserManager = () => {
  const navigate = useNavigate();
  const detailPanelRef = useRef(null);

  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState(undefined);
  const [selectedGrades, setSelectedGrades] = useState([]);
  const [selectedRole, setSelectedRole] = useState(undefined);
  const [selectedStatus, setSelectedStatus] = useState(undefined);
  const [onlyUnpaid3m, setOnlyUnpaid3m] = useState(false);

  // Selection & delete mode
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Modals state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedUserForHistory, setSelectedUserForHistory] = useState(null);

  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [selectedStudentForSchedule, setSelectedStudentForSchedule] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [
        usersList,
        groupsList,
        historiesMap,
        subjectsList,
        coursesList,
        classesList,
        dSlotsList,
        methodsList,
        roadmapsList,
      ] = await Promise.all([
        getAllUsers(),
        getAllGroups(),
        getAllHistories(),
        getAllSubjects(),
        getAllCourses(),
        getAllClasses(),
        getAllDefaultSlots(),
        getAllPaymentMethods(),
        getRoadmapCatalog().catch(() => []),
      ]);

      const enrichedUsers = usersList.map((user) => {
        const practices = historiesMap[user.id] || {};
        let latestMs = 0;
        Object.values(practices).forEach((practice) => {
          const raw = practice?.lastAccessed;
          if (raw) {
            const ms =
              typeof raw?.toDate === 'function'
                ? raw.toDate().getTime()
                : new Date(raw).getTime();
            if (!Number.isNaN(ms) && ms > latestMs) {
              latestMs = ms;
            }
          }
        });
        return {
          ...user,
          lastAttemptMs: latestMs,
        };
      });

      setUsers(enrichedUsers);
      setGroups(groupsList);
      setSubjects(subjectsList);
      setCourses(coursesList);
      setClasses(classesList);
      setDefaultSlots(dSlotsList);
      setPaymentMethods(methodsList);
      setRoadmaps(roadmapsList || []);
    } catch {
      message.error('Không thể tải dữ liệu quản lý người dùng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const teachers = useMemo(() => users.filter((u) => u.role === 'Teacher'), [users]);
  const receivers = useMemo(
    () => users.filter((u) => u.role === 'Admin' || u.role === 'Teacher'),
    [users]
  );
  const studentsMap = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      if (u.id) map[u.id] = u;
      if (u.username && !map[u.username]) map[u.username] = u;
    });
    return map;
  }, [users]);

  const selectedUser = useMemo(
    () => (selectedUserId ? users.find((u) => u.id === selectedUserId) || null : null),
    [users, selectedUserId]
  );

  // Precompute per-student quick summary (current month classes + unpaid 3m tuition)
  const studentQuickSummaryMap = useMemo(() => {
    const now = dayjs().startOf('month');
    const currentYm = now.format('YYYY-MM');
    const recent3 = new Set([
      currentYm,
      now.subtract(1, 'month').format('YYYY-MM'),
      now.subtract(2, 'month').format('YYYY-MM'),
    ]);

    const summary = {};
    (classes || []).forEach((cls) => {
      const sids = Array.isArray(cls.studentIds) ? cls.studentIds : [];
      if (sids.length === 0) return;
      const ym =
        cls.startDate && dayjs(cls.startDate).isValid()
          ? dayjs(cls.startDate).format('YYYY-MM')
          : 'unknown';
      const isCurrent = ym === currentYm;
      const isRecent3 = recent3.has(ym) || ym === 'unknown';
      const defaultTuition = Number(cls.defaultTuition) || 0;
      const records = cls.tuitionRecords || {};

      sids.forEach((sid) => {
        if (!summary[sid]) {
          summary[sid] = {
            currentMonthCount: 0,
            recent3ClassCount: 0,
            unpaid3mCount: 0,
            unpaid3mAmount: 0,
          };
        }
        if (isCurrent) summary[sid].currentMonthCount += 1;
        if (isRecent3) {
          summary[sid].recent3ClassCount += 1;
          const st = records[sid]?.status || 'unpaid';
          if (st === 'unpaid') {
            summary[sid].unpaid3mCount += 1;
            summary[sid].unpaid3mAmount += defaultTuition;
          }
        }
      });
    });

    return summary;
  }, [classes]);

  const totalUnpaidStudentsCount = useMemo(
    () =>
      users.filter(
        (u) =>
          (u.role || 'Student') === 'Student' &&
          (studentQuickSummaryMap[u.id]?.unpaid3mCount || 0) > 0
      ).length,
    [users, studentQuickSummaryMap]
  );

  // Handlers for User Modal
  const handleOpenUserModal = (user = null) => {
    setEditingUser(user);
    setUserModalOpen(true);
  };

  const handleSaveUser = async (values) => {
    setLoading(true);
    try {
      let createdId = null;
      if (editingUser) {
        await updateUser(editingUser.id, values);
        try {
          const rawSession = localStorage.getItem('userSession');
          if (rawSession) {
            const parsedSession = JSON.parse(rawSession);
            if (parsedSession?.id === editingUser.id && values.username !== undefined) {
              const trimmedUsername = String(values.username).trim();
              if (trimmedUsername) {
                localStorage.setItem(
                  'userSession',
                  JSON.stringify({ ...parsedSession, username: trimmedUsername })
                );
                window.dispatchEvent(new Event('storage'));
              }
            }
          }
        } catch {
          // Ignore storage sync error
        }
        message.success('Đã cập nhật người dùng');
      } else {
        const res = await createUser(values);
        createdId = res?.id || null;
        message.success(
          res?.username
            ? `Đã tạo user: ${res.username} (Pass: ${res.password})`
            : 'Đã tạo người dùng mới'
        );
      }
      setUserModalOpen(false);
      setEditingUser(null);
      await fetchData();
      if (createdId) {
        setSelectedUserId(createdId);
      }
    } catch (error) {
      message.error(error.message || 'Lỗi khi lưu người dùng');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelDeleteMode = () => {
    setIsDeleteMode(false);
    setSelectedRowKeys([]);
  };

  const handleBulkDelete = async () => {
    if (selectedRowKeys.length === 0) return;
    setLoading(true);
    try {
      await deleteUsers(selectedRowKeys);
      message.success(`Đã xóa vĩnh viễn ${selectedRowKeys.length} user và dữ liệu liên quan`);
      if (selectedUserId && selectedRowKeys.includes(selectedUserId)) {
        setSelectedUserId(null);
      }
      setIsDeleteMode(false);
      setSelectedRowKeys([]);
      fetchData();
    } catch {
      message.error('Xóa user thất bại');
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = () => {
    setSortBy(undefined);
    setSelectedGrades([]);
    setSelectedRole(undefined);
    setSelectedStatus(undefined);
    setOnlyUnpaid3m(false);
  };

  const handleSelectRowUser = (record) => {
    if (isDeleteMode) return;
    setSelectedUserId(record.id);
    // On mobile/tablet (< 1024px), scroll smoothly to the detail panel rendered below
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setTimeout(() => {
        detailPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const filteredUsers = useMemo(() => {
    const cleanSearch = normalizeVietnamese(searchTerm);
    const digitsOnlySearch = searchTerm.replace(/\D/g, '');

    const filtered = users.filter((u) => {
      if (cleanSearch) {
        const normalizedName = normalizeVietnamese(u.name);
        const normalizedUsername = normalizeVietnamese(u.username);
        const phoneStr = String(u.phone || '').replace(/\D/g, '');
        const parentPhoneStr = String(u.parentPhone || '').replace(/\D/g, '');

        const textMatch =
          normalizedName.includes(cleanSearch) || normalizedUsername.includes(cleanSearch);
        const phoneMatch =
          digitsOnlySearch.length >= 3 &&
          (phoneStr.includes(digitsOnlySearch) || parentPhoneStr.includes(digitsOnlySearch));

        if (!textMatch && !phoneMatch) {
          return false;
        }
      }

      if (selectedGrades.length > 0 && !selectedGrades.includes(u.grade)) {
        return false;
      }

      if (selectedRole && (u.role || 'Student') !== selectedRole) {
        return false;
      }

      if (selectedStatus && (u.status || 'active') !== selectedStatus) {
        return false;
      }

      if (onlyUnpaid3m) {
        if ((u.role || 'Student') !== 'Student') return false;
        if ((studentQuickSummaryMap[u.id]?.unpaid3mCount || 0) === 0) return false;
      }

      return true;
    });

    if (!sortBy) return filtered;

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'coin_desc':
          return (b.personal_coins || 0) - (a.personal_coins || 0);
        case 'coin_asc':
          return (a.personal_coins || 0) - (b.personal_coins || 0);
        case 'last_attempt_desc':
          return (b.lastAttemptMs || 0) - (a.lastAttemptMs || 0);
        case 'last_attempt_asc':
          return (a.lastAttemptMs || 0) - (b.lastAttemptMs || 0);
        default:
          return 0;
      }
    });
  }, [
    users,
    searchTerm,
    selectedGrades,
    selectedRole,
    selectedStatus,
    onlyUnpaid3m,
    studentQuickSummaryMap,
    sortBy,
  ]);

  const isSplitOpen = Boolean(selectedUser);

  const renderTuitionSummaryCell = (record) => {
    if ((record.role || 'Student') !== 'Student') {
      return <Text type="secondary">—</Text>;
    }
    const info = studentQuickSummaryMap[record.id];
    if (!info || info.recent3ClassCount === 0) {
      return <Text type="secondary" style={{ fontSize: 12 }}>Chưa xếp lớp</Text>;
    }
    if (info.unpaid3mCount > 0) {
      return (
        <div style={{ lineHeight: 1.3 }}>
          <Tag color="warning" style={{ margin: 0, fontSize: 11 }}>
            Thiếu {formatCurrency(info.unpaid3mAmount)}
          </Tag>
          <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>
            {info.currentMonthCount} lớp T{dayjs().month() + 1} • {info.unpaid3mCount} khoản nợ
          </div>
        </div>
      );
    }
    return (
      <div style={{ lineHeight: 1.3 }}>
        <Tag color="success" style={{ margin: 0, fontSize: 11 }}>
          Đã đóng đủ
        </Tag>
        <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>
          {info.currentMonthCount} lớp T{dayjs().month() + 1}
        </div>
      </div>
    );
  };

  // Compact columns when detail panel is open on the right; fuller columns when panel is closed
  const columns = useMemo(() => {
    if (isSplitOpen) {
      return [
        {
          title: 'Người dùng',
          key: 'name',
          render: (_, record) => {
            const stMeta = getUserStatusMeta(record);
            const hasPhone = record.phone && record.phone !== 'Chưa rõ';
            const hasPPhone = record.parentPhone && record.parentPhone !== 'Chưa rõ';
            const subLine = [
              record.role === 'Teacher'
                ? subjects.find((s) => s.id === record.subjectId)?.name || 'Giáo viên'
                : record.grade || null,
              hasPhone ? record.phone : hasPPhone ? `PH: ${record.parentPhone}` : `@${record.username}`,
            ]
              .filter(Boolean)
              .join(' • ');
            return (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <Text strong style={{ fontSize: 14, color: '#262626' }}>
                    {record.name || 'Unnamed'}
                  </Text>
                  {record.status === 'inactive' && (
                    <Tag color={stMeta.color} style={{ margin: 0, fontSize: 10 }}>
                      {stMeta.label}
                    </Tag>
                  )}
                </div>
                <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>{subLine}</div>
              </div>
            );
          },
        },
        {
          title: 'Học phí (3T)',
          key: 'tuitionSummary',
          align: 'right',
          width: 145,
          render: (_, record) => renderTuitionSummaryCell(record),
        },
      ];
    }

    return [
      {
        title: 'Người dùng',
        key: 'name',
        render: (_, record) => {
          const hasPhone = record.phone && record.phone !== 'Chưa rõ';
          const hasPPhone = record.parentPhone && record.parentPhone !== 'Chưa rõ';
          return (
            <div>
              <Text strong style={{ fontSize: 14, color: '#262626' }}>
                {record.name || 'Unnamed'}
              </Text>
              <div style={{ fontSize: 11, color: '#8c8c8c' }}>
                @{record.username}
                {hasPhone ? ` • ${record.phone}` : hasPPhone ? ` • PH: ${record.parentPhone}` : ''}
              </div>
            </div>
          );
        },
      },
      {
        title: 'Khối / Môn',
        dataIndex: 'grade',
        key: 'grade',
        width: 115,
        render: (grade, record) => {
          if (record.role === 'Teacher') {
            const sub = subjects.find((s) => s.id === record.subjectId);
            return <Tag color="cyan">{sub?.name || 'Giáo viên'}</Tag>;
          }
          if (record.role === 'Admin') {
            return <Tag color="geekblue">Admin</Tag>;
          }
          return <Tag color="purple">{grade || 'N/A'}</Tag>;
        },
      },
      {
        title: 'Trạng thái',
        key: 'status',
        width: 110,
        render: (_, record) => {
          const stMeta = getUserStatusMeta(record);
          return <Tag color={stMeta.color}>{stMeta.label}</Tag>;
        },
      },
      {
        title: 'Học phí (3T)',
        key: 'tuitionSummary',
        width: 165,
        render: (_, record) => renderTuitionSummaryCell(record),
      },
      {
        title: 'Coins',
        dataIndex: 'personal_coins',
        key: 'coins',
        width: 80,
        align: 'right',
        render: (coins) => (
          <span style={{ fontWeight: 600, color: '#fa8c16' }}>{coins || 0}</span>
        ),
      },
      {
        title: 'Thao tác',
        key: 'action',
        width: 110,
        render: (_, record) => (
          <Space size={2} onClick={(e) => e.stopPropagation()}>
            <Tooltip title="Xem lịch sử bài làm">
              <Button
                type="text"
                size="small"
                icon={<History size={15} color="#1890ff" />}
                onClick={() => {
                  setSelectedUserForHistory(record);
                  setHistoryModalOpen(true);
                }}
              />
            </Tooltip>
            <Tooltip title="Lịch học">
              <Button
                type="text"
                size="small"
                icon={<Calendar size={15} color="#722ed1" />}
                onClick={() => {
                  setSelectedStudentForSchedule(record);
                  setScheduleModalVisible(true);
                }}
              />
            </Tooltip>
            <Tooltip title="Chỉnh sửa">
              <Button
                type="text"
                size="small"
                icon={<Edit2 size={15} />}
                onClick={() => handleOpenUserModal(record)}
              />
            </Tooltip>
          </Space>
        ),
      },
    ];
  }, [isSplitOpen, subjects, studentQuickSummaryMap]);

  const mobileColumns = useMemo(
    () => [
      {
        title: 'Người dùng',
        key: 'name',
        render: (_, record) => {
          const hasPhone = record.phone && record.phone !== 'Chưa rõ';
          const hasPPhone = record.parentPhone && record.parentPhone !== 'Chưa rõ';
          const gradeOrRole =
            record.role === 'Teacher'
              ? `GV • ${subjects.find((s) => s.id === record.subjectId)?.name || ''}`
              : record.role === 'Admin'
                ? 'Admin'
                : record.grade || 'Chưa rõ khối';
          const contact = hasPhone
            ? record.phone
            : hasPPhone
              ? `PH: ${record.parentPhone}`
              : `@${record.username}`;
          return (
            <div className="min-w-0">
              <div className="flex items-center gap-1 flex-wrap">
                <Text strong style={{ fontSize: 13, color: '#262626' }}>
                  {record.name || 'Unnamed'}
                </Text>
                {record.status === 'inactive' && (
                  <Tag color="default" style={{ margin: 0, fontSize: 10 }}>
                    Đã nghỉ
                  </Tag>
                )}
              </div>
              <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>
                {gradeOrRole} • {contact}
              </div>
            </div>
          );
        },
      },
      {
        title: 'Học phí (3T)',
        key: 'tuitionSummary',
        align: 'right',
        width: 118,
        render: (_, record) => {
          if ((record.role || 'Student') !== 'Student') {
            return (
              <Tag color={record.role === 'Admin' ? 'geekblue' : 'purple'} style={{ margin: 0 }}>
                {record.role}
              </Tag>
            );
          }
          const info = studentQuickSummaryMap[record.id];
          if (!info || info.recent3ClassCount === 0) {
            return (
              <span style={{ fontSize: 11, color: '#8c8c8c' }}>
                <Coins size={11} style={{ marginRight: 2, verticalAlign: '-1px', color: '#fa8c16' }} />
                {record.personal_coins || 0}
              </span>
            );
          }
          if (info.unpaid3mCount > 0) {
            return (
              <div style={{ lineHeight: 1.3 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#d46b08' }}>
                  Thiếu {formatCurrency(info.unpaid3mAmount)}
                </div>
                <div style={{ fontSize: 10, color: '#8c8c8c' }}>
                  {info.currentMonthCount} lớp T{dayjs().month() + 1}
                </div>
              </div>
            );
          }
          return (
            <div style={{ lineHeight: 1.3 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#389e0d' }}>Đã đủ</div>
              <div style={{ fontSize: 10, color: '#8c8c8c' }}>
                {info.currentMonthCount} lớp T{dayjs().month() + 1}
              </div>
            </div>
          );
        },
      },
    ],
    [subjects, studentQuickSummaryMap]
  );

  return (
    <div className="w-full min-h-screen bg-white px-3 pb-6 pt-14 sm:px-6 md:pt-5">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4 md:ml-[108px] md:mr-[90px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
            Admin
          </Button>
          <Title
            level={3}
            style={{
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 'clamp(18px, 4vw, 24px)',
            }}
          >
            <Users size={22} color="#1890ff" className="shrink-0" /> Quản lý Học sinh & User
          </Title>
        </div>
        <Button type="primary" icon={<UserPlus size={16} />} onClick={() => handleOpenUserModal()}>
          Thêm User
        </Button>
      </div>

      {/* Fast search bar: Name, Username, Phone, Parent Phone */}
      <div style={{ marginBottom: 10 }}>
        <Input
          placeholder="Tìm nhanh theo tên học sinh (không dấu), username, SĐT cá nhân hoặc SĐT phụ huynh..."
          prefix={<Search size={16} style={{ color: '#8c8c8c', marginRight: 4 }} />}
          allowClear
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ borderRadius: 8 }}
          size="large"
        />
      </div>

      <UserFilter
        sortBy={sortBy}
        setSortBy={setSortBy}
        selectedGrades={selectedGrades}
        setSelectedGrades={setSelectedGrades}
        selectedRole={selectedRole}
        setSelectedRole={setSelectedRole}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        gradesData={gradesData}
        onReset={handleResetFilters}
      />

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type={onlyUnpaid3m ? 'primary' : 'default'}
            icon={<AlertCircle size={14} />}
            onClick={() => setOnlyUnpaid3m((prev) => !prev)}
            style={
              onlyUnpaid3m
                ? { background: '#d48806', borderColor: '#d48806' }
                : undefined
            }
          >
            Còn nợ học phí ({totalUnpaidStudentsCount})
          </Button>

          {!isDeleteMode ? (
            <Button
              danger
              icon={<Trash2 size={14} />}
              onClick={() => {
                setSelectedUserId(null);
                setIsDeleteMode(true);
              }}
            >
              Xóa user
            </Button>
          ) : (
            <>
              <Popconfirm
                title={`Xóa vĩnh viễn ${selectedRowKeys.length} user đã chọn?`}
                description="Toàn bộ thông tin liên quan (lịch sử làm bài, nhiệm vụ, lịch học, nhóm) sẽ bị xóa vĩnh viễn."
                onConfirm={handleBulkDelete}
                okText="Xóa vĩnh viễn"
                okButtonProps={{ danger: true }}
                cancelText="Hủy"
                disabled={selectedRowKeys.length === 0}
              >
                <Button
                  type="primary"
                  danger
                  icon={<Trash2 size={14} />}
                  disabled={selectedRowKeys.length === 0}
                  loading={loading}
                >
                  Xác nhận xóa ({selectedRowKeys.length})
                </Button>
              </Popconfirm>
              <Button onClick={handleCancelDeleteMode} disabled={loading}>
                Hủy
              </Button>
            </>
          )}
        </div>

        <Text type="secondary" style={{ fontSize: 12 }}>
          Hiển thị {filteredUsers.length} kết quả • Bấm vào học sinh để thao tác nhanh
        </Text>
      </div>

      {/* Responsive Master-Detail Grid: Side-by-side on large screens, stacked below on small screens */}
      <div
        className={`grid gap-4 items-start ${
          isSplitOpen
            ? 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_480px] xl:grid-cols-[minmax(0,1fr)_540px]'
            : 'grid-cols-1'
        }`}
      >
        <div className="min-w-0">
          <AdminResponsiveTable
            dataSource={filteredUsers}
            columns={columns}
            mobileColumns={mobileColumns}
            rowKey="id"
            loading={loading}
            rowSelection={
              isDeleteMode
                ? {
                    selectedRowKeys,
                    onChange: (keys) => setSelectedRowKeys(keys),
                  }
                : undefined
            }
            pagination={{ pageSize: 10, size: 'small' }}
            scroll={{ x: 'max-content' }}
            onRow={(record) => ({
              onClick: () => handleSelectRowUser(record),
              style: {
                cursor: isDeleteMode ? 'default' : 'pointer',
                background: selectedUser?.id === record.id ? '#e6f4ff' : undefined,
              },
            })}
          />
        </div>

        {selectedUser && (
          <div ref={detailPanelRef} className="min-w-0 lg:sticky lg:top-4">
            <StudentQuickDetailPanel
              user={selectedUser}
              courses={courses}
              classes={classes}
              subjects={subjects}
              teachers={teachers}
              receivers={receivers}
              studentsMap={studentsMap}
              defaultSlots={defaultSlots}
              paymentMethods={paymentMethods}
              roadmaps={roadmaps}
              onClose={() => setSelectedUserId(null)}
              onOpenEditModal={handleOpenUserModal}
              onOpenHistoryModal={(u) => {
                setSelectedUserForHistory(u);
                setHistoryModalOpen(true);
              }}
              onOpenScheduleModal={(u) => {
                setSelectedStudentForSchedule(u);
                setScheduleModalVisible(true);
              }}
              onRefresh={fetchData}
            />
          </div>
        )}
      </div>

      {/* User Create / Edit Modal */}
      <UserModal
        open={userModalOpen}
        user={editingUser}
        groups={groups}
        subjects={subjects}
        loading={loading}
        onCancel={() => {
          setUserModalOpen(false);
          setEditingUser(null);
        }}
        onSubmit={handleSaveUser}
      />

      {/* User History Modal */}
      <UserHistoryModal
        open={historyModalOpen}
        user={selectedUserForHistory}
        onClose={() => {
          setHistoryModalOpen(false);
          setSelectedUserForHistory(null);
        }}
      />

      {/* Component Quản lý Lịch Học của Học Sinh */}
      <StudentScheduleModal
        visible={scheduleModalVisible}
        student={selectedStudentForSchedule}
        onClose={() => {
          setScheduleModalVisible(false);
          setSelectedStudentForSchedule(null);
        }}
      />
    </div>
  );
};

export default UserManager;