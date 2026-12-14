// src/components/admin/UserHistory/UserHistoryPage.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Card, Button, Modal, Tag } from 'antd';
import { ArrowLeft, Eye } from 'lucide-react';
import { getAllUsers } from '@/shared/services/userService';
import { getAllHistories } from '@/shared/services/historyService';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Title } = Typography;

const UserHistoryPage = () => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [isModalVisible, setIsModalVisible] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const [usersData, historiesData] = await Promise.all([
        getAllUsers(),
        getAllHistories()
      ]);

      const combinedData = usersData.map(user => {
        const userHistory = historiesData[user.id] || {};
        const practicesArray = Object.values(userHistory);
        const totalAttempts = practicesArray.reduce((sum, p) => sum + (p.attempts || 0), 0);
        const totalCoins = practicesArray.reduce((sum, p) => sum + (p.earnedCoins || 0), 0);
        
        // Sort practices by most recently accessed
        practicesArray.sort((a, b) => new Date(b.lastAccessed) - new Date(a.lastAccessed));

        return {
          ...user,
          totalAttempts,
          totalCoins,
          practices: practicesArray
        };
      });

      // Default sort by the most attempts
      combinedData.sort((a, b) => b.totalAttempts - a.totalAttempts);
      setUsers(combinedData);
      setLoading(false);
    };

    fetchData();
  }, []);

  const handleViewHistory = (user) => {
    setSelectedUser(user);
    setIsModalVisible(true);
  };

  const userColumns = [
    { 
      title: 'User', 
      dataIndex: 'name', 
      key: 'name', 
      render: (text) => <strong>{text}</strong> 
    },
    { 
      title: 'Role', 
      dataIndex: 'role', 
      key: 'role', 
      render: (role) => <Tag color={role === 'Admin' ? 'red' : 'blue'}>{role}</Tag> 
    },
    { 
      title: 'Total Attempts', 
      dataIndex: 'totalAttempts', 
      key: 'totalAttempts', 
      sorter: (a, b) => a.totalAttempts - b.totalAttempts 
    },
    { 
      title: 'Total Earned Coins', 
      dataIndex: 'totalCoins', 
      key: 'totalCoins', 
      sorter: (a, b) => a.totalCoins - b.totalCoins, 
      render: (coins) => <span style={{ color: '#faad14', fontWeight: 'bold' }}>{coins} 💰</span> 
    },
    { 
      title: 'Action', 
      key: 'action', 
      mobileWidth: 88,
      render: (_, record) => (
        <Button type="primary" size="small" icon={<Eye size={14} />} onClick={() => handleViewHistory(record)}>
          View
        </Button>
      ) 
    }
  ];

  const historyColumns = [
    {
      title: 'Practice Name',
      dataIndex: 'name',
      key: 'name',
      render: (text) => <strong style={{ color: '#333' }}>{text}</strong>,
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      render: (type) => <Tag color="blue">{type}</Tag>,
    },
    {
      title: 'Best Score',
      dataIndex: 'completion',
      key: 'completion',
      render: (score) => {
        let color = score >= 80 ? 'green' : score >= 50 ? 'orange' : 'red';
        return <span style={{ color, fontWeight: 'bold' }}>{score}%</span>;
      },
    },
    {
      title: 'Coins Earned',
      dataIndex: 'earnedCoins',
      key: 'earnedCoins',
      render: (coins) => (
        <span style={{ color: '#faad14', fontWeight: 'bold' }}>
          {coins || 0} 💰
        </span>
      ),
    },
    {
      title: 'Attempts',
      dataIndex: 'attempts',
      key: 'attempts',
      render: (attempts) => <span>{attempts} {attempts === 1 ? 'time' : 'times'}</span>,
    },
  ];

  return (
    <div className="max-w-[1200px] mx-auto px-3 pt-14 pb-6 sm:px-6 md:pt-12">
      <div className="flex flex-wrap items-center mb-5 gap-3">
        <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin/users')} />
        <Title level={3} style={{ margin: 0, fontSize: 'clamp(18px, 4.5vw, 24px)' }}>
          All Users Practice History
        </Title>
      </div>

      <Card styles={{ body: { padding: 12 } }}>
        <AdminResponsiveTable
          columns={userColumns}
          dataSource={users}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, size: 'small' }}
          scroll={{ x: 'max-content' }}
        />
      </Card>

      <Modal
        title={selectedUser ? `${selectedUser.name}'s Practice History` : 'Practice History'}
        open={isModalVisible}
        onCancel={() => setIsModalVisible(false)}
        footer={null}
        width={800}
      >
        <AdminResponsiveTable
          dataSource={selectedUser?.practices || []}
          columns={historyColumns}
          rowKey="id"
          pagination={{ pageSize: 5, size: 'small' }}
          scroll={{ x: 'max-content' }}
        />
      </Modal>
    </div>
  );
};

export default UserHistoryPage;