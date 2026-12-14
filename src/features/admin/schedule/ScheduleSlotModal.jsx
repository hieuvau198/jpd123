import React, { useState, useEffect, useMemo } from 'react';
import { Button, Tag, Modal, Select, Radio, Checkbox, Typography, message } from 'antd';
import { Clock, UserPlus, Trash2, Save, CheckCheck } from 'lucide-react';
import dayjs from 'dayjs';
import { saveSlotAttendanceBatch } from '@/shared/services/slotService';
import { WEEKDAY_SHORT, getMondayOfWeek, getWeekdayIndexMon0 } from '@/shared/utils/dateUtils';
import { normalizeVietnamese } from '@/shared/utils/textUtils';

const { Text } = Typography;

const ScheduleSlotModal = ({
  slotContext,
  initialClassId,
  allSlots,
  classes,
  classesMap,
  students,
  getRawAttendees,
  onClose,
  onRefresh,
}) => {
  const [modalClassId, setModalClassId] = useState('');
  const [draftAttendees, setDraftAttendees] = useState([]);
  const [draftDeleteIds, setDraftDeleteIds] = useState([]);
  const [draftExtraAdditions, setDraftExtraAdditions] = useState([]);
  const [hasDraftChanges, setHasDraftChanges] = useState(false);

  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [repeatMode, setRepeatMode] = useState('single');
  const [selectedWeekdays, setSelectedWeekdays] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

  const loadDraftForClass = (dateStr, defaultSlotId, targetClassId) => {
    const normalizedTarget = targetClassId || '';
    const currentAttendees = getRawAttendees(dateStr, defaultSlotId)
      .filter((att) => {
        const attClassId = att.classId && classesMap[att.classId] ? att.classId : '';
        return attClassId === normalizedTarget;
      })
      .map((att) => ({ ...att, isModified: false, isNew: false }));

    setDraftAttendees(currentAttendees);
    setDraftDeleteIds([]);
    setDraftExtraAdditions([]);
    setHasDraftChanges(false);
  };

  useEffect(() => {
    if (!slotContext) return;
    const resolvedClassId = initialClassId ?? '';
    setModalClassId(resolvedClassId);
    loadDraftForClass(slotContext.dateStr, slotContext.defaultSlot.id, resolvedClassId);
    setSelectedStudentIds([]);
    setRepeatMode('single');
    setSelectedWeekdays([getWeekdayIndexMon0(slotContext.dateStr)]);
  }, [slotContext, initialClassId]);

  const handleClassChange = (nextClassId) => {
    const normalized = nextClassId || '';
    setModalClassId(normalized);
    if (slotContext) {
      loadDraftForClass(slotContext.dateStr, slotContext.defaultSlot.id, normalized);
    }
  };

  const targetDates = useMemo(() => {
    if (!slotContext?.dateStr) return [];
    const baseDate = dayjs(slotContext.dateStr);
    if (repeatMode === 'single') return [slotContext.dateStr];

    const weekStart = getMondayOfWeek(baseDate);
    if (repeatMode === 'week') {
      return selectedWeekdays
        .slice()
        .sort((a, b) => a - b)
        .map((wd) => weekStart.add(wd, 'day').format('YYYY-MM-DD'));
    }

    const monthEnd = baseDate.endOf('month').startOf('day');
    const result = [];
    let cursorWeek = weekStart;
    while (cursorWeek.isBefore(monthEnd) || cursorWeek.isSame(monthEnd, 'day')) {
      selectedWeekdays
        .slice()
        .sort((a, b) => a - b)
        .forEach((wd) => {
          const candidate = cursorWeek.add(wd, 'day');
          if (
            (candidate.isBefore(monthEnd) || candidate.isSame(monthEnd, 'day')) &&
            candidate.month() === baseDate.month()
          ) {
            result.push(candidate.format('YYYY-MM-DD'));
          }
        });
      cursorWeek = cursorWeek.add(7, 'day');
    }
    return result;
  }, [slotContext, repeatMode, selectedWeekdays]);

  const handleStageStudents = () => {
    if (selectedStudentIds.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 học sinh');
      return;
    }
    if (targetDates.length === 0) {
      message.warning('Vui lòng chọn ít nhất 1 ngày');
      return;
    }

    const selectedStudents = students.filter((s) => selectedStudentIds.includes(s.id));
    if (selectedStudents.length === 0) return;

    const baseDateStr = slotContext.dateStr;
    const defaultSlotId = slotContext.defaultSlot.id;
    let addedCount = 0;

    const nextDraft = [...draftAttendees];
    const nextExtra = [...draftExtraAdditions];

    selectedStudents.forEach((student) => {
      const studentName = student.name || student.username || '';
      targetDates.forEach((dStr) => {
        if (dStr === baseDateStr) {
          if (!nextDraft.some((a) => a.studentId === student.id)) {
            nextDraft.push({
              id: `temp_${Date.now()}_${student.id}_${Math.random().toString(36).slice(2, 6)}`,
              studentId: student.id,
              studentName,
              defaultSlotId,
              classId: modalClassId || '',
              date: dStr,
              status: 'pending',
              isNew: true,
            });
            addedCount += 1;
          }
        } else {
          const alreadyOnServer = (allSlots || []).some(
            (s) =>
              s.studentId === student.id &&
              s.defaultSlotId === defaultSlotId &&
              (s.classId || '') === (modalClassId || '') &&
              s.date === dStr
          );
          const alreadyInExtra = nextExtra.some(
            (s) => s.studentId === student.id && s.date === dStr
          );
          if (!alreadyOnServer && !alreadyInExtra) {
            nextExtra.push({
              studentId: student.id,
              studentName,
              defaultSlotId,
              classId: modalClassId || '',
              date: dStr,
              status: 'pending',
            });
            addedCount += 1;
          }
        }
      });
    });

    if (addedCount > 0) {
      setDraftAttendees(nextDraft);
      setDraftExtraAdditions(nextExtra);
      setHasDraftChanges(true);
      message.info(`Đã đưa ${addedCount} lượt vào danh sách tạm. Nhấn "Lưu thay đổi" để áp dụng.`);
    } else {
      message.info('Các học sinh đã có mặt trong những buổi học được chọn');
    }
    setSelectedStudentIds([]);
  };

  const handleStatusChange = (attId, newStatus) => {
    setDraftAttendees((prev) =>
      prev.map((att) =>
        att.id === attId ? { ...att, status: newStatus, isModified: !att.isNew } : att
      )
    );
    setHasDraftChanges(true);
  };

  const handleMarkAllPresent = () => {
    if (draftAttendees.length === 0) return;
    setDraftAttendees((prev) =>
      prev.map((att) => ({ ...att, status: 'present', isModified: !att.isNew }))
    );
    setHasDraftChanges(true);
  };

  const handleRemoveAttendee = (attId) => {
    if (attId && !String(attId).startsWith('temp_')) {
      setDraftDeleteIds((prev) => [...prev, attId]);
    }
    setDraftAttendees((prev) => prev.filter((att) => att.id !== attId));
    setHasDraftChanges(true);
  };

  const handleSave = async () => {
    if (!slotContext) return;
    setModalLoading(true);
    try {
      const additions = [
        ...draftAttendees
          .filter((att) => att.isNew)
          .map((att) => ({
            studentId: att.studentId,
            studentName: att.studentName,
            defaultSlotId: slotContext.defaultSlot.id,
            classId: modalClassId || '',
            date: slotContext.dateStr,
            status: att.status || 'pending',
          })),
        ...draftExtraAdditions,
      ];

      const updates = draftAttendees
        .filter((att) => !att.isNew && att.isModified)
        .map((att) => ({ id: att.id, status: att.status }));

      await saveSlotAttendanceBatch({ additions, updates, deleteIds: draftDeleteIds });
      message.success('Đã lưu thay đổi của slot!');
      onClose();
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể lưu thay đổi');
    } finally {
      setModalLoading(false);
    }
  };

  const modalWeekStart = slotContext ? getMondayOfWeek(dayjs(slotContext.dateStr)) : null;

  return (
    <Modal
      title={
        slotContext ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Clock size={18} color="#1890ff" />
            <span>
              Slot {slotContext.defaultSlot.startTime} - {slotContext.defaultSlot.endTime}
            </span>
            <Tag color="blue">{dayjs(slotContext.dateStr).format('DD/MM/YYYY')}</Tag>
          </div>
        ) : null
      }
      open={Boolean(slotContext)}
      onCancel={onClose}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={modalLoading}>
          Hủy
        </Button>,
        <Button
          key="save"
          type="primary"
          icon={<Save size={15} />}
          onClick={handleSave}
          loading={modalLoading}
          disabled={!hasDraftChanges}
        >
          Lưu thay đổi
        </Button>,
      ]}
      width={640}
      destroyOnHidden
    >
      {slotContext && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="flex flex-wrap items-center gap-2.5">
            <Text strong style={{ whiteSpace: 'nowrap' }}>
              Lớp học:
            </Text>
            <Select
              value={modalClassId}
              onChange={handleClassChange}
              className="w-full sm:flex-1 sm:min-w-[220px]"
              options={[
                { value: '', label: 'Chưa rõ (Không gắn lớp)' },
                ...classes.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>

          <div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <Text strong>Học sinh tham dự ({draftAttendees.length})</Text>
              {draftAttendees.length > 0 && (
                <Button
                  size="small"
                  type="default"
                  icon={<CheckCheck size={14} color="#52c41a" />}
                  onClick={handleMarkAllPresent}
                >
                  Có mặt tất cả
                </Button>
              )}
            </div>

            {draftAttendees.length === 0 ? (
              <div
                style={{
                  padding: '12px',
                  background: '#fafafa',
                  borderRadius: 8,
                  color: '#8c8c8c',
                  fontSize: 13,
                }}
              >
                Chưa có học sinh nào trong slot này.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {draftAttendees.map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border border-[#f0f0f0] rounded-lg"
                    style={{
                      background: att.isNew ? '#f6ffed' : '#fff',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 500 }}>{att.studentName || att.studentId}</span>
                      {att.isNew && <Tag color="green">Mới</Tag>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Select
                        size="small"
                        value={att.status || 'pending'}
                        onChange={(val) => handleStatusChange(att.id, val)}
                        disabled={modalLoading}
                        style={{ width: 135 }}
                        options={[
                          { value: 'pending', label: 'Chưa diễn ra' },
                          { value: 'present', label: 'Có mặt' },
                          { value: 'absent', label: 'Vắng' },
                        ]}
                      />
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<Trash2 size={15} />}
                        onClick={() => handleRemoveAttendee(att.id)}
                        disabled={modalLoading}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {draftExtraAdditions.length > 0 && (
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginTop: 6 }}>
                + {draftExtraAdditions.length} lượt buổi học sẽ được thêm vào các ngày khác khi bấm
                Lưu.
              </Text>
            )}
          </div>

          <div
            style={{
              padding: 14,
              background: '#fafafa',
              border: '1px solid #f0f0f0',
              borderRadius: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <UserPlus size={16} color="#1890ff" /> Thêm học sinh vào slot
            </Text>

            <Select
              mode="multiple"
              showSearch
              allowClear
              maxTagCount="responsive"
              placeholder="Tìm và chọn một hoặc nhiều học sinh..."
              value={selectedStudentIds}
              onChange={setSelectedStudentIds}
              filterOption={(input, option) =>
                normalizeVietnamese(option?.searchLabel || '').includes(normalizeVietnamese(input))
              }
              options={students
                .filter((s) => s.status !== 'inactive' || selectedStudentIds.includes(s.id))
                .map((s) => {
                  const displayName = s.name || s.username || 'Unnamed';
                  const gradeLabel = s.grade || 'Chưa phân lớp';
                  return {
                    value: s.id,
                    label: `${displayName} - ${gradeLabel}`,
                    searchLabel: `${displayName} ${s.username || ''} ${gradeLabel}`,
                  };
                })}
              style={{ width: '100%' }}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Áp dụng thêm cho các ngày khác với cùng slot này:
              </Text>
              <div className="max-w-full overflow-x-auto">
                <Radio.Group
                  value={repeatMode}
                  onChange={(e) => setRepeatMode(e.target.value)}
                  optionType="button"
                  buttonStyle="solid"
                  size="small"
                  className="flex flex-wrap gap-1"
                >
                  <Radio.Button value="single">
                    Chỉ ngày {dayjs(slotContext.dateStr).format('DD/MM')}
                  </Radio.Button>
                  <Radio.Button value="week">Theo tuần</Radio.Button>
                  <Radio.Button value="month">Theo tuần đến hết tháng</Radio.Button>
                </Radio.Group>
              </div>

              {repeatMode !== 'single' && modalWeekStart && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                  <Checkbox.Group
                    value={selectedWeekdays}
                    onChange={setSelectedWeekdays}
                    style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}
                  >
                    {WEEKDAY_SHORT.map((label, idx) => (
                      <Checkbox key={idx} value={idx}>
                        {label}
                        {repeatMode === 'week'
                          ? ` (${modalWeekStart.add(idx, 'day').format('DD/MM')})`
                          : ''}
                      </Checkbox>
                    ))}
                  </Checkbox.Group>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Sẽ thêm vào {targetDates.length} ngày
                    {targetDates.length > 0 && targetDates.length <= 8
                      ? `: ${targetDates.map((d) => dayjs(d).format('DD/MM')).join(', ')}`
                      : ''}
                  </Text>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="default"
                icon={<UserPlus size={15} />}
                onClick={handleStageStudents}
                disabled={selectedStudentIds.length === 0 || targetDates.length === 0}
              >
                Thêm {selectedStudentIds.length > 0 ? `${selectedStudentIds.length} HS` : ''} vào{' '}
                {targetDates.length > 1 ? `${targetDates.length} buổi` : 'slot'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default ScheduleSlotModal;
