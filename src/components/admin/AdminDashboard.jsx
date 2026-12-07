// src/components/admin/AdminDashboard.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Card } from 'antd';
import { Database, Users, Calendar, BookOpen } from 'lucide-react';

const { Title } = Typography;

const ADMIN_SECTIONS = [
  {
    key: 'data',
    title: 'Data',
    path: '/admin/data',
    icon: Database,
    accentColor: '#1890ff',
    bgTint: '#e6f4ff',
  },
  {
    key: 'users',
    title: 'User',
    path: '/admin/users',
    icon: Users,
    accentColor: '#52c41a',
    bgTint: '#f6ffed',
  },
  {
    key: 'schedule',
    title: 'Lịch học',
    path: '/admin/schedule',
    icon: Calendar,
    accentColor: '#722ed1',
    bgTint: '#f9f0ff',
  },
  {
    key: 'classes',
    title: 'Lớp học',
    path: '/admin/classes',
    icon: BookOpen,
    accentColor: '#fa8c16',
    bgTint: '#fff7e6',
  },
];

const AdminDashboard = () => {
  const navigate = useNavigate();

  return (
    <div style={{ maxWidth: 1000, margin: '48px auto 24px', padding: 20 }}>
      <div style={{ marginBottom: 28 }}>
        <div
          style={{
            display: 'inline-block',
            padding: '10px 22px',
            borderRadius: 12,
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
          }}
        >
          <Title
            level={2}
            style={{
              margin: 0,
              color: '#111827',
              fontWeight: 700,
              letterSpacing: '-0.02em',
            }}
          >
            Admin Dashboard
          </Title>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 20,
        }}
      >
        {ADMIN_SECTIONS.map((section) => {
          const IconComponent = section.icon;
          return (
            <Card
              key={section.key}
              hoverable
              onClick={() => navigate(section.path)}
              styles={{
                body: {
                  padding: '32px 24px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 16,
                },
              }}
              style={{ borderRadius: 12 }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 16,
                  background: section.bgTint,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconComponent size={30} color={section.accentColor} />
              </div>

              <Title level={3} style={{ margin: 0, fontSize: 24 }}>
                {section.title}
              </Title>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default AdminDashboard;
