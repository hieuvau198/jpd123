// src/components/admin/AdminDashboard.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Card } from 'antd';
import { Database, Users, Calendar, Layers, TrendingUp, Map } from 'lucide-react';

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
    key: 'roadmaps',
    title: 'Lộ trình học',
    path: '/admin/roadmaps',
    icon: Map,
    accentColor: '#4f46e5',
    bgTint: '#eef2ff',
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
    key: 'courses',
    title: 'Khóa học',
    path: '/admin/courses',
    icon: Layers,
    accentColor: '#fa8c16',
    bgTint: '#fff7e6',
  },
  {
    key: 'revenue',
    title: 'Doanh thu',
    path: '/admin/revenue',
    icon: TrendingUp,
    accentColor: '#13c2c2',
    bgTint: '#e6fffb',
  },
];

const AdminDashboard = () => {
  const navigate = useNavigate();

  return (
    <div className="max-w-[1000px] mx-auto px-4 pt-16 pb-6 sm:px-5 sm:pt-14">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {ADMIN_SECTIONS.map((section) => {
          const IconComponent = section.icon;
          return (
            <Card
              key={section.key}
              hoverable
              onClick={() => navigate(section.path)}
              styles={{
                body: {
                  padding: '24px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 14,
                },
              }}
              style={{ borderRadius: 12 }}
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: section.bgTint,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <IconComponent size={28} color={section.accentColor} />
              </div>

              <Title level={3} style={{ margin: 0, fontSize: 'clamp(19px, 4.5vw, 24px)' }}>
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
