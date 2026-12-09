// src/components/profile/ProfileHistory.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Table, Typography, Tag, Space, Button, message } from 'antd';
import { RotateCcw, Coins, Play } from 'lucide-react';
import { getUserHistory } from '@/shared/services/historyService';
import { getPracticeRoute } from '@/shared/utils/practiceRouteUtils';

const { Title, Text } = Typography;

const ProfileHistory = ({ user }) => {
  const navigate = useNavigate();
  const [historyData, setHistoryData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      if (!user?.id) return;
      setLoading(true);
      const practicesMap = await getUserHistory(user.id);

      // Convert map to array and sort by most recently accessed
      const practicesArray = Object.values(practicesMap).sort((a, b) => {
        return new Date(b.lastAccessed) - new Date(a.lastAccessed);
      });

      setHistoryData(practicesArray);
      setLoading(false);
    };
    fetchHistory();
  }, [user]);

  const handleOpenPractice = (record) => {
    const targetPath = getPracticeRoute(record?.type, record?.id);
    if (targetPath) {
      navigate(targetPath);
    } else {
      message.warning('Không tìm thấy đường dẫn cho bài tập này.');
    }
  };

  // Tính tổng số bài đã làm và tổng số lượt thử
  const totalPractices = historyData.length;
  const totalAttempts = historyData.reduce(
    (sum, record) => sum + (Number(record.attempts) || 1),
    0
  );

  const columns = [
    {
      title: 'Practice Details',
      key: 'practice_details',
      render: (_, record) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Text
            strong
            style={{
              fontSize: 'clamp(13px, 3.5vw, 15px)',
              color: '#1677ff',
            }}
          >
            {record.name || 'Unknown Practice'}
          </Text>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Tag color="blue" style={{ margin: 0, fontSize: '11px', lineHeight: '18px' }}>
              {record.type || 'Practice'}
            </Tag>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: '12px',
                color: '#6b7280',
                backgroundColor: '#f3f4f6',
                padding: '1px 6px',
                borderRadius: '6px',
              }}
            >
              <RotateCcw size={12} /> {record.attempts || 1} lần làm
            </span>
          </div>
        </div>
      ),
    },
    {
      title: 'Performance',
      key: 'performance',
      align: 'right',
      width: 170,
      render: (_, record) => {
        const score = record.completion || 0;
        const color = score >= 80 ? '#52c41a' : score >= 50 ? '#fa8c16' : '#ff4d4f';
        const canRetry = Boolean(getPracticeRoute(record?.type, record?.id));

        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
              <span style={{ color, fontWeight: 700, fontSize: 'clamp(14px, 4vw, 16px)' }}>
                {score}%
              </span>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  color: '#faad14',
                  fontWeight: 600,
                  fontSize: '12px',
                }}
              >
                <Coins size={13} />
                <span>+{record.earnedCoins || 0}</span>
              </div>
            </div>

            {canRetry && (
              <Button
                type="primary"
                size="small"
                ghost
                icon={<Play size={12} />}
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenPractice(record);
                }}
                style={{ borderRadius: 8, fontWeight: 600, fontSize: 12 }}
              >
                Làm lại
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Card
      title={
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <Title level={4} style={{ margin: 0, fontSize: '16px' }}>
            Lịch sử làm bài
          </Title>

          {/* Badge thống kê tổng số bài và tổng số lần làm */}
          {!loading && (
            <Space size={6} wrap>
              <Tag
                color="cyan"
                style={{
                  margin: 0,
                  fontSize: '12px',
                  borderRadius: 8,
                  padding: '2px 8px',
                }}
              >
                Tổng bài: <b>{totalPractices}</b>
              </Tag>
              <Tag
                color="purple"
                style={{
                  margin: 0,
                  fontSize: '12px',
                  borderRadius: 8,
                  padding: '2px 8px',
                }}
              >
                Số lần làm bài: <b>{totalAttempts}</b>
              </Tag>
            </Space>
          )}
        </div>
      }
      style={{ width: '100%', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}
      styles={{ body: { padding: '8px 12px' } }}
    >
      <Table
        dataSource={historyData}
        columns={columns}
        rowKey="id"
        loading={loading}
        pagination={{ pageSize: 10, size: 'small' }}
        showHeader={false}
        locale={{ emptyText: 'Chưa có lịch sử làm bài nào.' }}
        onRow={(record) => {
          const canRetry = Boolean(getPracticeRoute(record?.type, record?.id));
          return {
            onClick: () => canRetry && handleOpenPractice(record),
            style: { cursor: canRetry ? 'pointer' : 'default' },
          };
        }}
      />
    </Card>
  );
};

export default ProfileHistory;
