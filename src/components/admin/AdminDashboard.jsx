// src/components/admin/AdminDashboard.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Typography, Card, Button } from 'antd';
import { Home, Database, Users, Calendar, ArrowRight } from 'lucide-react';

const { Title, Text } = Typography;

const ADMIN_SECTIONS = [
  {
    key: 'data',
    title: 'Data',
    subtitle: 'Quản lý dữ liệu',
    description: 'Từ vựng, ngữ pháp, đọc hiểu, phát âm, bài tập hóa học, tài liệu và các bộ câu hỏi.',
    path: '/admin/data',
    icon: Database,
    accentColor: '#1890ff',
    bgTint: '#e6f4ff',
  },
  {
    key: 'users',
    title: 'User',
    subtitle: 'Quản lý người dùng',
    description: 'Tài khoản học sinh & admin, phân lớp, coin, lịch sử làm bài và thao tác hàng loạt.',
    path: '/admin/users',
    icon: Users,
    accentColor: '#52c41a',
    bgTint: '#f6ffed',
  },
  {
    key: 'schedule',
    title: 'Lịch học',
    subtitle: 'Quản lý slot & ca học',
    description: 'Thiết lập ca học mặc định và theo dõi, sắp xếp lịch học cho từng học sinh.',
    path: '/admin/schedule',
    icon: Calendar,
    accentColor: '#722ed1',
    bgTint: '#f9f0ff',
  },
];

const AdminDashboard = () => {
  const navigate = useNavigate();

  return (
    <div style={{ maxWidth: 1000, margin: '40px auto', padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
        <div>
          <Title level={2} style={{ margin: 0 }}>
            Admin Dashboard
          </Title>
          <Text type="secondary">Chọn khu vực quản lý</Text>
        </div>
        <Button icon={<Home size={16} />} onClick={() => navigate('/')}>
          Trang chủ
        </Button>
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
                  padding: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  height: '100%',
                  gap: 16,
                },
              }}
              style={{ borderRadius: 12 }}
            >
              <div>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    background: section.bgTint,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 16,
                  }}
                >
                  <IconComponent size={24} color={section.accentColor} />
                </div>

                <Title level={4} style={{ margin: '0 0 4px 0' }}>
                  {section.title}
                </Title>
                <Text strong style={{ color: section.accentColor, fontSize: 13, display: 'block', marginBottom: 8 }}>
                  {section.subtitle}
                </Text>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {section.description}
                </Text>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: section.accentColor,
                  fontWeight: 600,
                  fontSize: 14,
                  marginTop: 4,
                }}
              >
                <span>Mở {section.title}</span>
                <ArrowRight size={15} />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default AdminDashboard;
