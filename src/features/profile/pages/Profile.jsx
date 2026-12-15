// src/pages/Profile.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Typography } from 'antd';
import { Calendar, History, Target, Map } from 'lucide-react';
import ProfileInfo from '@/features/profile/components/ProfileInfo';

const { Title } = Typography;

const PROFILE_ACTIONS = [
  {
    key: 'roadmaps',
    title: 'Lộ trình học',
    path: '/roadmaps',
    icon: Map,
    accentColor: '#4f46e5',
    bgTint: '#eef2ff',
  },
  {
    key: 'schedule',
    title: 'Lịch học',
    path: '/profile/schedule',
    icon: Calendar,
    accentColor: '#722ed1',
    bgTint: '#f9f0ff',
  },
  {
    key: 'history',
    title: 'Lịch sử hoạt động',
    path: '/profile/history',
    icon: History,
    accentColor: '#1890ff',
    bgTint: '#e6f4ff',
  },
  {
    key: 'missions',
    title: 'Nhiệm vụ',
    path: '/profile/missions',
    icon: Target,
    accentColor: '#52c41a',
    bgTint: '#f6ffed',
  },
];

const Profile = ({ currentUser }) => {
  const navigate = useNavigate();
  const [user, setUser] = useState(currentUser);

  useEffect(() => {
    if (!user) {
      try {
        const storedUser = JSON.parse(localStorage.getItem('userSession'));
        if (storedUser) setUser(storedUser);
      } catch (e) {
        console.error('Failed to parse user from local storage');
      }
    }
  }, [user, currentUser]);

  return (
    <div
      style={{
        padding: '24px 12px',
        maxWidth: 1100,
        margin: '0 auto',
        marginTop: 20,
        boxSizing: 'border-box',
        width: '100%',
        overflowX: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          gap: '16px',
          flexWrap: 'wrap',
          width: '100%',
          alignItems: 'flex-start',
        }}
      >
        <ProfileInfo user={user} />

        <div
          style={{
            flex: '1 1 500px',
            minWidth: 0,
            maxWidth: '100%',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '16px',
          }}
        >
          {PROFILE_ACTIONS.map((item) => {
            const IconComponent = item.icon;
            return (
              <Card
                key={item.key}
                hoverable
                onClick={() => navigate(item.path)}
                style={{ borderRadius: 12 }}
                styles={{
                  body: {
                    padding: '32px 20px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 14,
                    textAlign: 'center',
                  },
                }}
              >
                <div
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    background: item.bgTint,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <IconComponent size={28} color={item.accentColor} />
                </div>
                <Title level={4} style={{ margin: 0, fontSize: 18 }}>
                  {item.title}
                </Title>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Profile;
