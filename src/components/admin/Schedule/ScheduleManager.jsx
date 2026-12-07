// src/components/admin/Schedule/ScheduleManager.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Tabs, Typography, message } from 'antd';
import { ArrowLeft, Home, Calendar } from 'lucide-react';
import { getAllDefaultSlots, getAllSlots } from '../../../firebase/slotService';
import { getAllUsers } from '../../../firebase/userService';
import ScheduleCalendarTab from './ScheduleCalendarTab';
import DefaultSlotTab from './DefaultSlotTab';
import ScheduleStudentsTab from './ScheduleStudentsTab';

const { Title } = Typography;

const ScheduleManager = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('calendar');
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [dSlots, sList, usersList] = await Promise.all([
        getAllDefaultSlots(true),
        getAllSlots(true),
        getAllUsers(),
      ]);
      setDefaultSlots(dSlots);
      setAllSlots(sList);
      setStudents(usersList.filter((u) => (u.role || 'Student') !== 'Admin'));
    } catch (error) {
      message.error('Không thể tải dữ liệu lịch học');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const tabItems = [
    { key: 'calendar', label: 'Lịch học' },
    { key: 'slots', label: 'Slot' },
    { key: 'students', label: 'Học sinh' },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'calendar':
        return (
          <ScheduleCalendarTab
            defaultSlots={defaultSlots}
            allSlots={allSlots}
            students={students}
            loading={loading}
            onRefresh={fetchData}
          />
        );
      case 'slots':
        return (
          <DefaultSlotTab
            defaultSlots={defaultSlots}
            loading={loading}
            onUpdated={fetchData}
          />
        );
      case 'students':
        return (
          <ScheduleStudentsTab
            students={students}
            defaultSlots={defaultSlots}
            allSlots={allSlots}
            loading={loading}
            onRefresh={fetchData}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ width: '100%', padding: '20px 24px', background: '#fff', minHeight: '100vh' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
            Admin
          </Button>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={22} color="#722ed1" /> Lịch học
          </Title>
        </div>
        <Button icon={<Home size={16} />} onClick={() => navigate('/')} />
      </div>

      {/* Top Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
        style={{ marginBottom: 16 }}
      />

      {/* Active Tab Content */}
      <div>{renderContent()}</div>
    </div>
  );
};

export default ScheduleManager;
