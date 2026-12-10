import React from 'react';
import { Tag, Typography, Spin, Button, DatePicker, Empty, Select, Tooltip } from 'antd';
import { Clock, ChevronLeft, ChevronRight, Users, RotateCcw, UserPlus, XCircle } from 'lucide-react';
import dayjs from 'dayjs';

const { Text } = Typography;

const CenterPublicScheduleTab = ({
  publicDate,
  onChangePublicDate,
  publicDateText,
  subjects,
  teachers,
  filterSubjectId,
  onChangeSubject,
  filterTeacherId,
  onChangeTeacher,
  loading,
  selectedPublicDay,
  todayStr,
  currentStudentId,
  classesMap,
  myPendingRequestsMap,
  myPendingSlotRequestsBySlotKey,
  requestActionKey,
  onOpenPublicSession,
  onOpenEmptySlotModal,
  onRegisterSession,
  onCancelRequest,
}) => {
  const { dayObj, dayLabel, dateStr, dayItems } = selectedPublicDay;
  const isToday = dateStr === todayStr;

  const slotKeysWithMyClass = React.useMemo(() => {
    const set = new Set();
    dayItems.forEach((item) => {
      if (item.itemType === 'empty') return;
      const isMember = (classesMap[item.classId]?.studentIds || []).includes(currentStudentId);
      const isAttending = (item.attendees || []).some((a) => a.studentId === currentStudentId);
      if (isMember || isAttending) {
        set.add(`${item.date}__${item.defaultSlotId}`);
      }
    });
    return set;
  }, [dayItems, classesMap, currentStudentId]);

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          marginBottom: 16,
          padding: '10px 12px',
          background: '#fafafa',
          borderRadius: 8,
          border: '1px solid #f0f0f0',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Button
              icon={<ChevronLeft size={15} />}
              onClick={() => onChangePublicDate(publicDate.subtract(1, 'day'))}
            />
            <DatePicker
              picker="date"
              format="DD/MM/YYYY"
              value={publicDate}
              onChange={(val) => val && onChangePublicDate(val)}
              allowClear={false}
              style={{ maxWidth: 160 }}
            />
            <Button
              icon={<ChevronRight size={15} />}
              onClick={() => onChangePublicDate(publicDate.add(1, 'day'))}
            />
            <Button onClick={() => onChangePublicDate(dayjs())}>Hôm nay</Button>
          </div>

          <Text strong style={{ color: '#595959', fontSize: 13 }}>
            {publicDateText}
          </Text>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Select
            allowClear
            showSearch
            placeholder="Lọc theo môn học"
            value={filterSubjectId}
            onChange={onChangeSubject}
            optionFilterProp="label"
            options={subjects.map((s) => ({ value: s.id, label: s.name }))}
            style={{ minWidth: 170, flex: '1 1 170px', maxWidth: 260 }}
          />
          <Select
            allowClear
            showSearch
            placeholder="Lọc theo giáo viên"
            value={filterTeacherId}
            onChange={onChangeTeacher}
            optionFilterProp="label"
            options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
            style={{ minWidth: 170, flex: '1 1 170px', maxWidth: 260 }}
          />
          {(filterSubjectId || filterTeacherId) && (
            <Button
              type="link"
              size="small"
              icon={<RotateCcw size={13} />}
              onClick={() => {
                onChangeSubject(undefined);
                onChangeTeacher(undefined);
              }}
              style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              Xóa lọc
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin />
          <div style={{ fontSize: 13, color: '#8c8c8c', marginTop: 8 }}>
            Đang tải lịch học trung tâm...
          </div>
        </div>
      ) : dayItems.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="Không có buổi học công khai nào phù hợp trong ngày này."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            key={dateStr}
            style={{
              border: `1px solid ${isToday ? '#1677ff' : '#f0f0f0'}`,
              borderRadius: 10,
              background: isToday ? '#f0f7ff' : '#fff',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 6,
                paddingBottom: 6,
                borderBottom: `1px solid ${isToday ? '#bae0ff' : '#f0f0f0'}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Text strong style={{ color: isToday ? '#1677ff' : '#262626', fontSize: 14 }}>
                  {dayLabel}
                </Text>
                <Text style={{ fontSize: 13, color: isToday ? '#1677ff' : '#8c8c8c' }}>
                  {dayObj.format('DD/MM/YYYY')}
                </Text>
                {isToday && (
                  <Tag color="blue" style={{ margin: 0 }}>
                    Hôm nay
                  </Tag>
                )}
              </div>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {dayItems.length} slot
              </Text>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {dayItems.map((item) => {
                if (item.itemType === 'empty') {
                  const pendingEmptyReq = myPendingSlotRequestsBySlotKey[item.slotKey];
                  const isActionLoading = requestActionKey === item.key;

                  return (
                    <div
                      key={item.key}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: pendingEmptyReq ? '#e6f4ff' : '#fcfcfc',
                        border: pendingEmptyReq ? '1px solid #91caff' : '1px dashed #d9d9d9',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Clock size={14} color="#8c8c8c" />
                        <span style={{ fontWeight: 600, fontSize: 14, color: '#595959' }}>
                          {item.timeRange}
                        </span>
                        {item.title && (
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            ({item.title})
                          </Text>
                        )}
                        <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                          Slot trống
                        </Tag>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {pendingEmptyReq ? (
                          <>
                            <Tag color="processing" style={{ margin: 0 }}>
                              Đang chờ duyệt
                            </Tag>
                            <Button
                              size="small"
                              danger
                              icon={<XCircle size={12} />}
                              loading={isActionLoading}
                              onClick={() => onCancelRequest(pendingEmptyReq.id, item.key)}
                            >
                              Hủy
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            icon={<UserPlus size={12} />}
                            loading={isActionLoading}
                            onClick={() => onOpenEmptySlotModal(item, dayLabel)}
                          >
                            Đăng ký slot trống
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                }

                const sess = item;
                const slotKey = `${sess.date}__${sess.defaultSlotId}`;
                const isEnrolled = sess.attendees.some((a) => a.studentId === currentStudentId);
                const isClassMember = (classesMap[sess.classId]?.studentIds || []).includes(
                  currentStudentId
                );
                const hasMyClassInSlot = slotKeysWithMyClass.has(slotKey);
                const pendingReq = myPendingRequestsMap[sess.key];
                const pendingSlotReq = !hasMyClassInSlot ? myPendingSlotRequestsBySlotKey[slotKey] : null;
                const activePendingReq = pendingReq || pendingSlotReq;
                const isActionLoading = requestActionKey === sess.key;

                return (
                  <div
                    key={sess.key}
                    onClick={() => onOpenPublicSession({ ...sess, dayLabel })}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: isEnrolled ? '#f6ffed' : activePendingReq ? '#e6f4ff' : '#fafafa',
                      border: `1px solid ${
                        isEnrolled ? '#b7eb8f' : activePendingReq ? '#91caff' : '#e8e8e8'
                      }`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontWeight: 600,
                          fontSize: 14,
                          color: '#262626',
                          flexWrap: 'wrap',
                        }}
                      >
                        <Clock size={14} />
                        <span>{sess.timeRange}</span>
                        <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                          {sess.className}
                        </Tag>
                        {sess.subjectName && (
                          <Tag color="cyan" style={{ margin: 0, fontSize: 11 }}>
                            {sess.subjectName}
                          </Tag>
                        )}
                        {sess.teacherName && (
                          <Tag color="geekblue" style={{ margin: 0, fontSize: 11 }}>
                            GV: {sess.teacherName}
                          </Tag>
                        )}
                      </div>
                    </div>

                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Tag
                        color="blue"
                        onClick={() => onOpenPublicSession({ ...sess, dayLabel })}
                        style={{
                          margin: 0,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          cursor: 'pointer',
                        }}
                      >
                        <Users size={12} /> {sess.attendees.length} học sinh
                      </Tag>

                      {isEnrolled ? (
                        <Tag color="success" style={{ margin: 0 }}>
                          Đã có lịch
                        </Tag>
                      ) : activePendingReq ? (
                        <>
                          <Tag color="processing" style={{ margin: 0 }}>
                            Đang chờ duyệt
                          </Tag>
                          <Button
                            size="small"
                            danger
                            icon={<XCircle size={12} />}
                            loading={isActionLoading}
                            onClick={() => onCancelRequest(activePendingReq.id, sess.key)}
                          >
                            Hủy
                          </Button>
                        </>
                      ) : isClassMember ? (
                        <Button
                          size="small"
                          type="primary"
                          icon={<UserPlus size={12} />}
                          loading={isActionLoading}
                          onClick={() => onRegisterSession(sess)}
                        >
                          Đăng ký học
                        </Button>
                      ) : !hasMyClassInSlot ? (
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          icon={<UserPlus size={12} />}
                          loading={isActionLoading}
                          onClick={() =>
                            onOpenEmptySlotModal(
                              {
                                key: sess.key,
                                slotKey,
                                date: sess.date,
                                defaultSlotId: sess.defaultSlotId,
                                timeRange: sess.timeRange,
                                isOccupied: true,
                              },
                              dayLabel
                            )
                          }
                        >
                          Đăng ký slot
                        </Button>
                      ) : (
                        <Tooltip title="Chỉ học sinh thuộc lớp này mới được đăng ký">
                          <Tag color="default" style={{ margin: 0 }}>
                            Ngoài lớp
                          </Tag>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CenterPublicScheduleTab;
