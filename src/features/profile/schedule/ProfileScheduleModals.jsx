import React from 'react';
import { Tag, Typography, Spin, Button, Empty, Modal, Select, Input } from 'antd';
import { Users, UserPlus, XCircle } from 'lucide-react';
import dayjs from 'dayjs';
import { WEEKDAY_LABELS, getWeekdayIndexMon0 } from '@/shared/utils/dateUtils';
import { STATUS_CONFIG } from './scheduleConstants';

const { Text } = Typography;

const AttendeeRow = ({ item, currentStudentId }) => {
  const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.pending;
  const isMe = item.studentId === currentStudentId;
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '8px 12px',
        borderRadius: 8,
        border: `1px solid ${isMe ? '#91caff' : '#f0f0f0'}`,
        background: isMe ? '#f0f7ff' : '#fff',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <Text strong={isMe}>{item.studentName || item.studentId}</Text>
        {isMe && <Tag color="blue">Bạn</Tag>}
      </div>
      <Tag color={cfg.color} style={{ margin: 0 }}>
        {cfg.label}
      </Tag>
    </div>
  );
};

const ProfileScheduleModals = ({
  currentStudentId,
  classesMap,
  myEnrolledClasses,
  myPendingRequestsMap,
  requestActionKey,
  activeSlotModal,
  onCloseSlotModal,
  classmates,
  loadingClassmates,
  activePublicSession,
  onClosePublicSession,
  emptySlotModal,
  onCloseEmptySlotModal,
  emptySlotClassId,
  onChangeEmptySlotClassId,
  emptySlotNote,
  onChangeEmptySlotNote,
  onConfirmEmptySlotRegister,
  onRegisterSession,
  onCancelRequest,
}) => (
  <>
    <Modal
      title={
        activeSlotModal ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Users size={18} color="#722ed1" />
            <span>
              {activeSlotModal.dayLabel} • {dayjs(activeSlotModal.date).format('DD/MM/YYYY')}
            </span>
            <Tag color="blue">{activeSlotModal.timeRange}</Tag>
            <Tag color={activeSlotModal.className !== 'Chưa rõ' ? 'purple' : 'default'}>
              {activeSlotModal.className}
            </Tag>
          </div>
        ) : null
      }
      open={Boolean(activeSlotModal)}
      onCancel={onCloseSlotModal}
      footer={[
        <Button key="close" type="primary" onClick={onCloseSlotModal}>
          Đóng
        </Button>,
      ]}
      destroyOnHidden
    >
      {loadingClassmates ? (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <Spin size="small" />
          <div style={{ fontSize: 12, color: '#8c8c8c', marginTop: 8 }}>
            Đang tải danh sách học sinh...
          </div>
        </div>
      ) : classmates.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Không có thông tin học sinh trong slot này."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Tổng số học sinh trong slot: <strong>{classmates.length}</strong>
          </Text>
          {classmates.map((item) => (
            <AttendeeRow key={item.id} item={item} currentStudentId={currentStudentId} />
          ))}
        </div>
      )}
    </Modal>

    <Modal
      title={
        activePublicSession ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Users size={18} color="#1677ff" />
            <span>
              {activePublicSession.dayLabel ||
                WEEKDAY_LABELS[getWeekdayIndexMon0(dayjs(activePublicSession.date))]}{' '}
              • {dayjs(activePublicSession.date).format('DD/MM/YYYY')}
            </span>
            <Tag color="blue">{activePublicSession.timeRange}</Tag>
            <Tag color="purple">{activePublicSession.className}</Tag>
          </div>
        ) : null
      }
      open={Boolean(activePublicSession)}
      onCancel={onClosePublicSession}
      footer={
        activePublicSession
          ? (() => {
              const isEnrolled = activePublicSession.attendees.some(
                (a) => a.studentId === currentStudentId
              );
              const isClassMember = (
                classesMap[activePublicSession.classId]?.studentIds || []
              ).includes(currentStudentId);
              const pendingReq = myPendingRequestsMap[activePublicSession.key];
              const isActionLoading = requestActionKey === activePublicSession.key;

              const buttons = [];
              if (!isEnrolled) {
                if (pendingReq) {
                  buttons.push(
                    <Button
                      key="cancelReq"
                      danger
                      icon={<XCircle size={14} />}
                      loading={isActionLoading}
                      onClick={() => onCancelRequest(pendingReq.id, activePublicSession.key)}
                    >
                      Hủy đăng ký
                    </Button>
                  );
                } else if (isClassMember) {
                  buttons.push(
                    <Button
                      key="register"
                      type="primary"
                      icon={<UserPlus size={14} />}
                      loading={isActionLoading}
                      onClick={() => onRegisterSession(activePublicSession)}
                    >
                      Đăng ký học
                    </Button>
                  );
                }
              }
              buttons.push(
                <Button key="close" onClick={onClosePublicSession}>
                  Đóng
                </Button>
              );
              return buttons;
            })()
          : null
      }
      destroyOnHidden
    >
      {activePublicSession && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {activePublicSession.subjectName && (
              <Tag color="cyan">Môn: {activePublicSession.subjectName}</Tag>
            )}
            {activePublicSession.teacherName && (
              <Tag color="geekblue">Giáo viên: {activePublicSession.teacherName}</Tag>
            )}
          </div>

          <Text type="secondary" style={{ fontSize: 13 }}>
            Học sinh sẽ có mặt trong buổi học:{' '}
            <strong>{activePublicSession.attendees.length}</strong>
          </Text>

          {activePublicSession.attendees.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Chưa có học sinh nào trong buổi học này."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 360, overflowY: 'auto' }}>
              {activePublicSession.attendees.map((item) => (
                <AttendeeRow key={item.id} item={item} currentStudentId={currentStudentId} />
              ))}
            </div>
          )}
        </div>
      )}
    </Modal>

    <Modal
      title={
        emptySlotModal ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <UserPlus size={18} color="#1677ff" />
            <span>{emptySlotModal.isOccupied ? 'Đăng ký khung giờ học' : 'Đăng ký slot trống'}</span>
            <Tag color="blue">{emptySlotModal.timeRange}</Tag>
          </div>
        ) : null
      }
      open={Boolean(emptySlotModal)}
      onCancel={onCloseEmptySlotModal}
      footer={[
        <Button
          key="cancel"
          onClick={onCloseEmptySlotModal}
          disabled={requestActionKey === emptySlotModal?.key}
        >
          Hủy
        </Button>,
        <Button
          key="submit"
          type="primary"
          icon={<UserPlus size={14} />}
          loading={requestActionKey === emptySlotModal?.key}
          onClick={onConfirmEmptySlotRegister}
        >
          Gửi yêu cầu đăng ký
        </Button>,
      ]}
      destroyOnHidden
    >
      {emptySlotModal && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              padding: '10px 12px',
              background: '#f8fbff',
              borderRadius: 8,
              border: '1px solid #e6f4ff',
            }}
          >
            <Text strong>
              {emptySlotModal.dayLabel} • {dayjs(emptySlotModal.date).format('DD/MM/YYYY')}
            </Text>
            <div style={{ fontSize: 13, color: '#595959', marginTop: 2 }}>
              Khung giờ: <strong>{emptySlotModal.timeRange}</strong>
              {emptySlotModal.title ? ` (${emptySlotModal.title})` : ''}
            </div>
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
              Lớp học đăng ký:
            </Text>
            <Select
              value={emptySlotClassId}
              onChange={onChangeEmptySlotClassId}
              style={{ width: '100%' }}
              options={[
                ...myEnrolledClasses.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.grade || 'Tự do'})`,
                })),
                { value: '', label: 'Đăng ký tự do (Chưa gắn lớp)' },
              ]}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6, fontSize: 13 }}>
              Ghi chú (không bắt buộc):
            </Text>
            <Input.TextArea
              rows={2}
              placeholder="Ví dụ: Em muốn đăng ký học bù hoặc học thêm khung giờ này..."
              value={emptySlotNote}
              onChange={(e) => onChangeEmptySlotNote(e.target.value)}
            />
          </div>
        </div>
      )}
    </Modal>
  </>
);

export default ProfileScheduleModals;
