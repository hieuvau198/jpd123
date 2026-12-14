import React from 'react';
import { Button, Tag, Typography, Empty, Tooltip, Space, message } from 'antd';
import { Copy, Coins, UserPlus, UserMinus, ExternalLink } from 'lucide-react';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';
import { buildTuitionNoticeText } from './courseUtils';

const { Text } = Typography;

const CoursePeriodicReportPanel = ({
  course,
  analytics,
  studentsMap = {},
  onOpenClassTuition,
}) => {
  const periods = analytics?.periods || [];
  const totals = analytics?.totals || {};

  const getStudentName = (id) => studentsMap[id]?.name || studentsMap[id]?.username || id;

  const handleCopyNotice = async (period) => {
    const text = buildTuitionNoticeText({ course, period, studentsMap });
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      message.success(`Đã sao chép thông báo học phí cho "${period.cls.name}"`);
    } catch {
      message.error('Không thể sao chép vào bộ nhớ tạm');
    }
  };

  if (periods.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Khóa học chưa có lớp học nào theo đợt để hiển thị báo cáo định kỳ."
      />
    );
  }

  const columns = [
    {
      title: 'Giai đoạn / Lớp học',
      key: 'period',
      render: (_, period) => (
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <Tag color="blue" style={{ margin: 0 }}>
              Đợt {period.index}
            </Tag>
            <Text strong>{period.cls.name}</Text>
          </div>
          <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 2 }}>
            {period.dateRangeLabel}
          </div>
        </div>
      ),
    },
    {
      title: 'Mức học phí',
      key: 'fee',
      width: 140,
      render: (_, period) => (
        <div>
          <Text strong>{formatCurrency(period.cls.defaultTuition)}</Text>
          {period.isCustomTuition ? (
            <div>
              <Tag color="orange" style={{ margin: 0, fontSize: 11 }}>
                Riêng lớp
              </Tag>
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#8c8c8c' }}>Theo khóa</div>
          )}
        </div>
      ),
    },
    {
      title: 'Sĩ số & Biến động học sinh',
      key: 'studentMovement',
      render: (_, period) => {
        const newNames = period.newStudentIds.map(getStudentName);
        const leftNames = period.leftStudentIds.map(getStudentName);

        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Tag color="geekblue" style={{ margin: 0 }}>
                {period.allStudentIds.length} HS
              </Tag>
              {period.isUnpopulatedFuture ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Chưa mở
                </Text>
              ) : period.allStudentIds.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Chưa có học sinh
                </Text>
              ) : period.isBaselinePeriod || period.isFirstPeriod ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Đợt bắt đầu có HS
                </Text>
              ) : newNames.length === 0 && leftNames.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  Ổn định
                </Text>
              ) : null}
            </div>

            {newNames.length > 0 && (
              <div className="flex items-start gap-1 flex-wrap">
                <Tag
                  color="success"
                  style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  <UserPlus size={11} /> +{newNames.length} mới:
                </Tag>
                <Text style={{ fontSize: 12, color: '#389e0d' }}>
                  {newNames.join(', ')}
                </Text>
              </div>
            )}

            {leftNames.length > 0 && (
              <div className="flex items-start gap-1 flex-wrap">
                <Tag
                  color="error"
                  style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  <UserMinus size={11} /> -{leftNames.length} nghỉ:
                </Tag>
                <Text style={{ fontSize: 12, color: '#cf1322' }}>
                  {leftNames.join(', ')}
                </Text>
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: 'Tiến độ học phí',
      key: 'tuitionProgress',
      width: 195,
      render: (_, period) => {
        const t = period.tuition;
        return (
          <div className="flex flex-wrap gap-1">
            <Tag color="success" style={{ margin: 0 }}>
              Đã đóng: {t.paidCount}
            </Tag>
            {t.discountedCount > 0 && (
              <Tag color="processing" style={{ margin: 0 }}>
                Miễn giảm: {t.discountedCount}
              </Tag>
            )}
            <Tag color={t.unpaidCount > 0 ? 'warning' : 'default'} style={{ margin: 0 }}>
              Chưa đóng: {t.unpaidCount}
            </Tag>
            {t.droppedCount > 0 && (
              <Tag color="default" style={{ margin: 0 }}>
                Ngưng: {t.droppedCount}
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Doanh thu đợt',
      key: 'revenue',
      align: 'right',
      width: 175,
      render: (_, period) => (
        <div>
          <Text strong style={{ color: '#389e0d', fontSize: 13 }}>
            {formatCurrency(period.tuition.collectedAmount)}
          </Text>
          {period.tuition.unpaidAmount > 0 && (
            <div style={{ fontSize: 11, color: '#d48806' }}>
              Chưa thu: {formatCurrency(period.tuition.unpaidAmount)}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 145,
      align: 'right',
      render: (_, period) => (
        <Space size={4}>
          <Tooltip title="Sao chép thông báo học phí của đợt này">
            <Button
              size="small"
              icon={<Copy size={13} />}
              onClick={(e) => {
                e.stopPropagation();
                handleCopyNotice(period);
              }}
            >
              Thông báo
            </Button>
          </Tooltip>
          <Tooltip title="Mở quản lý học phí chi tiết của lớp">
            <Button
              size="small"
              type="primary"
              ghost
              icon={<ExternalLink size={13} />}
              onClick={(e) => {
                e.stopPropagation();
                if (onOpenClassTuition) onOpenClassTuition(period.classId);
              }}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 bg-[#f6ffed] border border-[#d9f7be] rounded-lg">
        <div className="flex flex-wrap items-center gap-3">
          <Tag color="blue" style={{ margin: 0 }}>
            Tổng số đợt: {periods.length} lớp
          </Tag>
          <Text style={{ fontSize: 13 }}>
            <Coins size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4, color: '#389e0d' }} />
            Tổng doanh thu đã thu:{' '}
            <Text strong style={{ color: '#389e0d' }}>
              {formatCurrency(totals.totalCollected)}
            </Text>
          </Text>
          <Text style={{ fontSize: 13 }}>
            Tổng chưa thu dự kiến:{' '}
            <Text strong style={{ color: '#d48806' }}>
              {formatCurrency(totals.totalUnpaid)}
            </Text>
          </Text>
        </div>
        <Tag color="green" style={{ margin: 0 }}>
          Tỷ lệ hoàn thành: {totals.collectionRate || 0}%
        </Tag>
      </div>

      <AdminResponsiveTable
        dataSource={periods}
        columns={columns}
        rowKey="classId"
        pagination={false}
        size="small"
        scroll={{ x: 'max-content' }}
        onRow={(period) => ({
          onClick: () => onOpenClassTuition && onOpenClassTuition(period.classId),
          style: { cursor: 'pointer' },
        })}
      />
    </div>
  );
};

export default CoursePeriodicReportPanel;
