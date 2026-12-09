// src/components/admin/Schedule/ScheduleManager.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Tabs, Typography, Badge, message } from 'antd';
import { ArrowLeft, Calendar } from 'lucide-react';
import { getAllDefaultSlots, getAllSlots } from '../../../firebase/slotService';
import { getAllUsers } from '../../../firebase/userService';
import { getAllClasses } from '../../../firebase/classService';
import { getAllSubjects } from '../../../firebase/subjectService';
import { getAllSlotRequests } from '../../../firebase/slotRequestService';
import ScheduleCalendarTab from './ScheduleCalendarTab';
import DefaultSlotTab from './DefaultSlotTab';
import ScheduleStudentsTab from './ScheduleStudentsTab';
import ScheduleRequestsTab from './ScheduleRequestsTab';

const { Title } = Typography;

const ScheduleManager = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('calendar');
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [slotRequests, setSlotRequests] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [dSlots, sList, usersList, classesList, subjectsList, requestsList] = await Promise.all([
        getAllDefaultSlots(true),
        getAllSlots(true),
        getAllUsers(),
        getAllClasses(),
        getAllSubjects(),
        getAllSlotRequests(),
      ]);
      setDefaultSlots(dSlots);
      setAllSlots(sList);
      setStudents(usersList.filter((u) => (u.role || 'Student') !== 'Admin'));
      setTeachers(usersList.filter((u) => u.role === 'Teacher'));
      setClasses(classesList);
      setSubjects(subjectsList);
      setSlotRequests(requestsList);
    } catch (error) {
      message.error('Không thể tải dữ liệu lịch học');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const pendingRequestsCount = slotRequests.filter((r) => r.status === 'pending').length;

  const tabItems = [
    { key: 'calendar', label: 'Lịch học' },
    { key: 'slots', label: 'Slot' },
    { key: 'students', label: 'Học sinh' },
    {
      key: 'requests',
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          Yêu cầu tham gia
          {pendingRequestsCount > 0 && <Badge count={pendingRequestsCount} size="small" />}
        </span>
      ),
    },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'calendar':
        return (
          <ScheduleCalendarTab
            defaultSlots={defaultSlots}
            allSlots={allSlots}
            students={students}
            teachers={teachers}
            classes={classes}
            subjects={subjects}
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
            classes={classes}
            loading={loading}
            onRefresh={fetchData}
          />
        );
      case 'requests':
        return (
          <ScheduleRequestsTab
            slotRequests={slotRequests}
            defaultSlots={defaultSlots}
            allSlots={allSlots}
            classes={classes}
            students={students}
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
          alignItems: 'center',
          marginBottom: 16,
          marginLeft: 108,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
          Admin
        </Button>
        <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={22} color="#722ed1" /> Lịch học
        </Title>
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
