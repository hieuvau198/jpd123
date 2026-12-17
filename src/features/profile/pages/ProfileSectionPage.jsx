// src/pages/ProfileSectionPage.jsx
import React, { useState, useEffect } from 'react';
import { Button, Typography } from 'antd';
import { ArrowLeft } from 'lucide-react';
import ProfileSchedule from '@/features/profile/schedule/ProfileSchedule';
import ProfileHistory from '@/features/profile/components/ProfileHistory';
import ProfileMissions from '@/features/profile/components/ProfileMissions';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const { Title } = Typography;

const SECTION_TITLES = {
  schedule: 'Lịch học',
  history: 'Lịch sử hoạt động',
  missions: 'Nhiệm vụ',
};

const ProfileSectionPage = ({ section }) => {
  const handleBack = useSmartBack('/profile');
  const [user, setUser] = useState(null);

  useEffect(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('userSession'));
      if (storedUser) setUser(storedUser);
    } catch (e) {
      console.error('Failed to parse user from local storage');
    }
  }, []);

  const renderSection = () => {
    switch (section) {
      case 'schedule':
        return <ProfileSchedule user={user} />;
      case 'history':
        return <ProfileHistory user={user} />;
      case 'missions':
        return <ProfileMissions currentUser={user} />;
      default:
        return null;
    }
  };

  return (
    <div
      style={{
        padding: '24px 16px',
        maxWidth: 1150,
        margin: '0 auto',
        marginTop: 28,
        boxSizing: 'border-box',
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <Button icon={<ArrowLeft size={16} />} onClick={handleBack}>
          Quay lại
        </Button>
        <Title level={3} style={{ margin: 0 }}>
          {SECTION_TITLES[section] || 'Hồ sơ'}
        </Title>
      </div>

      {renderSection()}
    </div>
  );
};

export default ProfileSectionPage;
