// src/components/admin/Schedule/ScheduleManager.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Button, Table, Tag, Input, Typography, message } from 'antd';
import { ArrowLeft, Calendar, Clock, Search, Settings } from 'lucide-react';
import { getAllUsers } from '../../../firebase/userService';
import { getAllDefaultSlots } from '../../../firebase/slotService';
import DefaultSlotManagerModal from './DefaultSlotManagerModal';
import StudentScheduleModal from './StudentScheduleModal';

const { Title, Text } = Typography;

const DAYS_MAP = {
  2: 'Thứ 2',
  3: 'Thứ 3',
  4: 'Thứ 4',
  5: 'Thứ 5',
  6: 'Thứ 6',
  7: 'Thứ 7',
  8: 'Chủ Nhật',
};

const ScheduleManager = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');

  const [defaultSlotModalOpen, setDefaultSlotModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersList, slotsList] = await Promise.all([
        getAllUsers(),
        getAllDefaultSlots(true),
      ]);
      setStudents(usersList.filter((u) => (u.role || 'Student') !== 'Admin'));
      setDefaultSlots(slotsList);
    } catch (error) {
      message.error('Không thể tải dữ liệu lịch học');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredStudents = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        (s.name || '').toLowerCase().includes(q) ||
        (s.username || '').toLowerCase().includes(q)
    );
  }, [students, searchText]);

  const studentColumns = [
    {
      title: 'Học sinh',
      key: 'name',
      render: (_, record) => (
        <div>
          <Text strong>{record.name || 'Unnamed'}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>@{record.username}</div>
        </div>
      ),
    },
    {
      title: 'Grade',
      dataIndex: 'grade',
      key: 'grade',
      render: (grade) => <Tag color="purple">{grade || 'N/A'}</Tag>,
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 160,
      render: (_, record) => (
        <Button
          type="primary"
          ghost
          size="small"
          icon={<Calendar size={14} />}
          onClick={() => {
            setSelectedStudent(record);
            setStudentModalOpen(true);
          }}
        >
          Quản lý lịch
        </Button>
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1000, margin: '40px auto', padding: '0 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
            Admin
          </Button>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={22} color="#722ed1" /> Lịch học
          </Title>
        </div>

        <Button
          type="primary"
          icon={<Settings size={16} />}
          onClick={() => setDefaultSlotModalOpen(true)}
        >
          Ca học mặc định
        </Button>
      </div>

      {/* Default Slots Overview */}
      <Card
        size="small"
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Clock size={16} color="#1890ff" /> Ca học mặc định ({defaultSlots.length})
          </span>
        }
        style={{ marginBottom: 20 }}
      >
        {defaultSlots.length === 0 ? (
          <Text type="secondary">Chưa có ca học mặc định nào. Nhấn "Ca học mặc định" để thêm.</Text>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {defaultSlots.map((slot) => (
              <Tag key={slot.id} color="blue" style={{ padding: '4px 10px', fontSize: 13 }}>
                {DAYS_MAP[slot.dayOfWeek] || `Thứ ${slot.dayOfWeek}`}: {slot.startTime} - {slot.endTime}
              </Tag>
            ))}
          </div>
        )}
      </Card>

      {/* Student Schedule List */}
      <Card>
        <div style={{ marginBottom: 16 }}>
          <Input
            placeholder="Tìm học sinh theo tên hoặc username..."
            prefix={<Search size={16} style={{ color: '#8c8c8c', marginRight: 4 }} />}
            allowClear
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ maxWidth: 400, borderRadius: 8 }}
          />
        </div>

        <Table
          dataSource={filteredStudents}
          columns={studentColumns}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, size: 'small' }}
        />
      </Card>

      <DefaultSlotManagerModal
        visible={defaultSlotModalOpen}
        onClose={() => setDefaultSlotModalOpen(false)}
        onUpdated={fetchData}
      />

      <StudentScheduleModal
        visible={studentModalOpen}
        student={selectedStudent}
        onClose={() => {
          setStudentModalOpen(false);
          setSelectedStudent(null);
        }}
      />
    </div>
  );
};

export default ScheduleManager;
