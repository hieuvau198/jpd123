// src/components/admin/UserManager/UserManager.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Input,
  Tag,
  Space,
  Popconfirm,
  message,
  Typography,
  Tooltip
} from 'antd';
import { UserPlus, Edit2, Trash2, Users, Search, History, Calendar, ArrowLeft, Coins } from 'lucide-react';
import {
  getAllUsers,
  createUser,
  updateUser,
  deleteUsers,
  getAllGroups
} from '@/shared/services/userService';
import { getAllHistories } from '@/shared/services/historyService';
import { getAllSubjects } from '@/shared/services/subjectService';
import gradesData from '@/shared/data/grades.json';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';
import UserFilter from './UserFilter';
import UserModal from './UserModal';
import UserHistoryModal from './UserHistoryModal';
import StudentScheduleModal from '@/features/admin/schedule/StudentScheduleModal';

const { Title, Text } = Typography;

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

const UserManager = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState(undefined);
  const [selectedGrades, setSelectedGrades] = useState([]);
  const [selectedRole, setSelectedRole] = useState(undefined);
  const [selectedStatus, setSelectedStatus] = useState(undefined);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);

  // Modals state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedUserForHistory, setSelectedUserForHistory] = useState(null);

  // Modal quản lý lịch học
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [selectedStudentForSchedule, setSelectedStudentForSchedule] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersList, groupsList, historiesMap, subjectsList] = await Promise.all([
        getAllUsers(),
        getAllGroups(),
        getAllHistories(),
        getAllSubjects()
      ]);

      const enrichedUsers = usersList.map((user) => {
        const practices = historiesMap[user.id] || {};
        let latestMs = 0;
        Object.values(practices).forEach((practice) => {
          const raw = practice?.lastAccessed;
          if (raw) {
            const ms = typeof raw?.toDate === 'function' ? raw.toDate().getTime() : new Date(raw).getTime();
            if (!Number.isNaN(ms) && ms > latestMs) {
              latestMs = ms;
            }
          }
        });
        return {
          ...user,
          lastAttemptMs: latestMs
        };
      });

      setUsers(enrichedUsers);
      setGroups(groupsList);
      setSubjects(subjectsList);
    } catch (error) {
      message.error('Failed to load user management data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handlers for User Modal
  const handleOpenUserModal = (user = null) => {
    setEditingUser(user);
    setUserModalOpen(true);
  };

  const handleSaveUser = async (values) => {
    setLoading(true);
    try {
      if (editingUser) {
        await updateUser(editingUser.id, values);
        message.success('User updated successfully');
      } else {
        const res = await createUser(values);
        message.success(
          res?.username
            ? `Đã tạo user: ${res.username} (Pass: ${res.password})`
            : 'User created successfully'
        );
      }
      setUserModalOpen(false);
      setEditingUser(null);
      fetchData();
    } catch (error) {
      message.error(error.message || 'Error saving user');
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
      setIsDeleteMode(false);
      setSelectedRowKeys([]);
      fetchData();
    } catch (error) {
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

  const filteredUsers = useMemo(() => {
    const cleanSearch = normalizeVietnamese(searchTerm);

    const filtered = users.filter((u) => {
      if (cleanSearch) {
        const normalizedName = normalizeVietnamese(u.name);
        const normalizedUsername = normalizeVietnamese(u.username);
        if (!normalizedName.includes(cleanSearch) && !normalizedUsername.includes(cleanSearch)) {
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
  }, [users, searchTerm, selectedGrades, selectedRole, selectedStatus, sortBy]);

  const columns = useMemo(
    () => [
      {
        title: 'User Details',
        key: 'name',
        render: (_, record) => (
          <Text strong style={{ fontSize: 15, color: '#262626' }}>
            {record.name || 'Unnamed'}
          </Text>
        ),
        mobileRender: (_, record) => {
          const stMeta = getUserStatusMeta(record);
          const teacherSub =
            record.role === 'Teacher'
              ? subjects.find((s) => s.id === record.subjectId)
              : null;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <Text strong style={{ fontSize: 14, color: '#262626', lineHeight: 1.3 }}>
                {record.name || 'Unnamed'}
              </Text>
              <span style={{ fontSize: 12, color: '#8c8c8c', lineHeight: 1.2 }}>
                @{record.username}
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <Tag
                  color={record.role === 'Admin' ? 'geekblue' : record.role === 'Teacher' ? 'purple' : 'green'}
                  style={{ margin: 0, fontSize: 11 }}
                >
                  {record.role || 'Student'}
                </Tag>
                <Tag color={stMeta.color} style={{ margin: 0, fontSize: 11 }}>
                  {stMeta.label}
                </Tag>
                {record.role === 'Teacher' ? (
                  <Tag color="cyan" style={{ margin: 0, fontSize: 11 }}>
                    {teacherSub?.name || 'Chưa rõ môn'}
                  </Tag>
                ) : (
                  record.grade && (
                    <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                      {record.grade}
                    </Tag>
                  )
                )}
                <Tag color="gold" style={{ margin: 0, fontSize: 11 }}>
                  Lvl {record.level || 1} • {record.title || 'Noob'}
                </Tag>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    fontSize: 12,
                    color: '#fa8c16',
                    fontWeight: 600,
                  }}
                >
                  <Coins size={12} /> {record.personal_coins || 0}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        title: 'Username',
        dataIndex: 'username',
        key: 'username',
      },
      {
        title: 'Role',
        dataIndex: 'role',
        key: 'role',
        render: (role) => (
          <Tag color={role === 'Admin' ? 'geekblue' : role === 'Teacher' ? 'purple' : 'green'}>
            {role || 'Student'}
          </Tag>
        ),
      },
      {
        title: 'Trạng thái',
        key: 'status',
        render: (_, record) => {
          const stMeta = getUserStatusMeta(record);
          return <Tag color={stMeta.color}>{stMeta.label}</Tag>;
        },
      },
      {
        title: 'Grade / Môn',
        dataIndex: 'grade',
        key: 'grade',
        render: (grade, record) => {
          if (record.role === 'Teacher') {
            const sub = subjects.find((s) => s.id === record.subjectId);
            return <Tag color="cyan">{sub?.name || 'Chưa rõ môn'}</Tag>;
          }
          return <Tag color="purple">{grade || 'N/A'}</Tag>;
        },
      },
      {
        title: 'Coins',
        dataIndex: 'personal_coins',
        key: 'coins',
        render: (coins) => <span style={{ fontWeight: 600, color: '#fa8c16' }}>{coins || 0}</span>,
      },
      {
        title: 'Action',
        key: 'action',
        width: 110,
        mobileWidth: 96,
        render: (_, record) => (
          <Space size="small">
            {/* Nút Xem lịch sử bài làm */}
            <Tooltip title="Xem lịch sử bài làm">
              <Button
                type="text"
                icon={<History size={16} color="#1890ff" />}
                onClick={() => {
                  setSelectedUserForHistory(record);
                  setHistoryModalOpen(true);
                }}
              />
            </Tooltip>

            {/* NÚT QUẢN LÝ LỊCH HỌC: Chỉ có icon, không có chữ */}
            <Tooltip title="Lịch học">
              <Button
                type="text"
                icon={<Calendar size={16} color="#722ed1" />}
                onClick={() => {
                  setSelectedStudentForSchedule(record);
                  setScheduleModalVisible(true);
                }}
              />
            </Tooltip>

            {/* Nút Chỉnh sửa */}
            <Tooltip title="Chỉnh sửa">
              <Button
                type="text"
                icon={<Edit2 size={16} />}
                onClick={() => handleOpenUserModal(record)}
              />
            </Tooltip>
          </Space>
        ),
      },
    ],
    [subjects]
  );

  return (
    <div className="w-full min-h-screen bg-white px-3 pb-6 pt-14 sm:px-6 md:pt-5">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4 md:ml-[108px] md:mr-[90px]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
            Admin
          </Button>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 'clamp(18px, 4vw, 24px)' }}>
            <Users size={22} color="#1890ff" className="shrink-0" /> User Management
          </Title>
        </div>
        <Button type="primary" icon={<UserPlus size={16} />} onClick={() => handleOpenUserModal()}>
          Add User
        </Button>
      </div>

        <div style={{ marginBottom: 12 }}>
          <Input
            placeholder="Search by name or username"
            prefix={<Search size={16} style={{ color: '#8c8c8c', marginRight: 4 }} />}
            allowClear
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ borderRadius: 8 }}
            size="middle"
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

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          {!isDeleteMode ? (
            <Button
              danger
              icon={<Trash2 size={15} />}
              onClick={() => setIsDeleteMode(true)}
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
                  icon={<Trash2 size={15} />}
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

        <AdminResponsiveTable
          dataSource={filteredUsers}
          columns={columns}
          rowKey="id"
          loading={loading}
          rowSelection={
            isDeleteMode
              ? {
                  selectedRowKeys,
                  onChange: (keys) => setSelectedRowKeys(keys)
                }
              : undefined
          }
          pagination={{ pageSize: 8, size: 'small' }}
          scroll={{ x: 'max-content' }}
        />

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