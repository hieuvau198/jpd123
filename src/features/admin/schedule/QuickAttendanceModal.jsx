// src/components/admin/Schedule/QuickAttendanceModal.jsx
import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  Select,
  Radio,
  Button,
  Tag,
  Alert,
  Typography,
  Divider,
  message,
} from 'antd';
import {
  UserCheck,
  UserPlus,
  Search,
  Clock,
  CheckCircle2,
  GraduationCap,
} from 'lucide-react';
import dayjs from 'dayjs';
import { saveSlotAttendanceBatch } from '@/shared/services/slotService';
import { saveClass } from '@/shared/services/classService';

const { Text } = Typography;

const STATUS_COLOR = {
  present: 'success',
  absent: 'error',
  pending: 'warning',
};

const STATUS_LABEL = {
  present: 'Có mặt',
  absent: 'Vắng',
  pending: 'Chưa diễn ra',
};

const normalizeVietnamese = (str) => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
};

const doesStudentMatchClassGrade = (studentGrade, classGrade) => {
  if (!classGrade || classGrade === 'Tự do') return true;
  if (!studentGrade) return false;
  if (studentGrade === classGrade) return true;
  const classNum = classGrade.match(/\d+/)?.[0];
  const studentNum = studentGrade.match(/\d+/)?.[0];
  return Boolean(classNum && studentNum && classNum === studentNum);
};

const QuickAttendanceModal = ({
  open,
  slotContext,
  attendees = [],
  students = [],
  classes = [],
  onClose,
  onRefresh,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState(undefined);
  const [selectedRecordId, setSelectedRecordId] = useState(undefined);
  const [selectedClassId, setSelectedClassId] = useState(undefined);
  const [attendanceStatus, setAttendanceStatus] = useState('present');
  const [submitting, setSubmitting] = useState(false);

  const studentList = useMemo(
    () => students.filter((s) => (s.role || 'Student') === 'Student'),
    [students]
  );

  const classesMap = useMemo(() => {
    const map = {};
    (classes || []).forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [classes]);

  const selectedStudent = useMemo(
    () => studentList.find((s) => s.id === selectedStudentId) || null,
    [studentList, selectedStudentId]
  );

  const existingRecords = useMemo(() => {
    if (!selectedStudentId) return [];
    return attendees.filter((a) => a.studentId === selectedStudentId);
  }, [attendees, selectedStudentId]);

  const { enrolledClasses, matchingNewClasses } = useMemo(() => {
    if (!selectedStudent) return { enrolledClasses: [], matchingNewClasses: [] };

    const enrolled = [];
    const newMatching = [];

    (classes || []).forEach((cls) => {
      const isEnrolled = Array.isArray(cls.studentIds) && cls.studentIds.includes(selectedStudent.id);
      const isGradeMatch = doesStudentMatchClassGrade(selectedStudent.grade, cls.grade);

      if (isEnrolled) {
        enrolled.push({ ...cls, isGradeMatch });
      } else if (cls.status !== 'cancelled' && isGradeMatch) {
        newMatching.push(cls);
      }
    });

    // Prioritize grade-matching & active classes first in enrolledClasses
    enrolled.sort((a, b) => {
      if (a.isGradeMatch !== b.isGradeMatch) return a.isGradeMatch ? -1 : 1;
      if (a.status === 'teaching' && b.status !== 'teaching') return -1;
      if (b.status === 'teaching' && a.status !== 'teaching') return 1;
      return (a.name || '').localeCompare(b.name || '', 'vi', { sensitivity: 'base' });
    });

    return { enrolledClasses: enrolled, matchingNewClasses: newMatching };
  }, [classes, selectedStudent]);

  // Reset modal state whenever opened/closed or slot changes
  useEffect(() => {
    if (!open) {
      setSelectedStudentId(undefined);
      setSelectedRecordId(undefined);
      setSelectedClassId(undefined);
      setAttendanceStatus('present');
    }
  }, [open, slotContext?.dateStr, slotContext?.defaultSlot?.id]);

  // Auto-populate defaults when selecting a student
  const handleSelectStudent = (studentId) => {
    setSelectedStudentId(studentId);
    if (!studentId) {
      setSelectedRecordId(undefined);
      setSelectedClassId(undefined);
      setAttendanceStatus('present');
      return;
    }

    const stu = studentList.find((s) => s.id === studentId);
    const records = attendees.filter((a) => a.studentId === studentId);

    if (records.length > 0) {
      const firstRec = records[0];
      setSelectedRecordId(firstRec.id);
      setAttendanceStatus(firstRec.status === 'pending' ? 'present' : (firstRec.status || 'present'));
      setSelectedClassId(undefined);
    } else {
      setSelectedRecordId(undefined);
      setAttendanceStatus('present');

      // Auto-select grade-matching enrolled class if the student already belongs to one
      if (stu) {
        const stuEnrolled = (classes || []).filter(
          (c) => Array.isArray(c.studentIds) && c.studentIds.includes(stu.id)
        );
        const gradeMatched = stuEnrolled.find((c) =>
          doesStudentMatchClassGrade(stu.grade, c.grade)
        );
        if (gradeMatched) {
          setSelectedClassId(gradeMatched.id);
        } else if (stuEnrolled.length > 0) {
          setSelectedClassId(stuEnrolled[0].id);
        } else {
          const hasMatchingNew = (classes || []).some(
            (c) =>
              !(Array.isArray(c.studentIds) && c.studentIds.includes(stu.id)) &&
              c.status !== 'cancelled' &&
              doesStudentMatchClassGrade(stu.grade, c.grade)
          );
          setSelectedClassId(hasMatchingNew ? undefined : '');
        }
      }
    }
  };

  const handleSelectedRecordChange = (recordId) => {
    setSelectedRecordId(recordId);
    const rec = existingRecords.find((r) => r.id === recordId);
    if (rec) {
      setAttendanceStatus(rec.status === 'pending' ? 'present' : (rec.status || 'present'));
    }
  };

  const resetStudentSelection = () => {
    setSelectedStudentId(undefined);
    setSelectedRecordId(undefined);
    setSelectedClassId(undefined);
    setAttendanceStatus('present');
  };

  const selectedClassObj = selectedClassId ? classesMap[selectedClassId] : null;
  const isNewClassForStudent = Boolean(
    selectedStudent &&
      selectedClassObj &&
      !(selectedClassObj.studentIds || []).includes(selectedStudent.id)
  );

  const handleConfirmExisting = async () => {
    const targetId = selectedRecordId || existingRecords[0]?.id;
    if (!targetId || !selectedStudent) return;

    setSubmitting(true);
    try {
      await saveSlotAttendanceBatch({
        updates: [{ id: targetId, status: attendanceStatus }],
      });
      message.success(
        `Đã cập nhật điểm danh "${STATUS_LABEL[attendanceStatus]}" cho ${selectedStudent.name || selectedStudent.username}`
      );
      if (onRefresh) await onRefresh();
      resetStudentSelection();
    } catch {
      message.error('Không thể cập nhật điểm danh');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmAddAndAttend = async () => {
    if (!selectedStudent || !slotContext) return;
    if (selectedClassId === undefined) {
      message.warning('Vui lòng chọn lớp học cho buổi này (hoặc chọn Không gắn lớp)');
      return;
    }

    setSubmitting(true);
    try {
      // If a new class was selected, automatically enroll this student into that class
      if (isNewClassForStudent && selectedClassObj) {
        const mergedIds = [
          ...new Set([...(selectedClassObj.studentIds || []), selectedStudent.id]),
        ];
        await saveClass({
          ...selectedClassObj,
          studentIds: mergedIds,
        });
      }

      await saveSlotAttendanceBatch({
        additions: [
          {
            studentId: selectedStudent.id,
            studentName: selectedStudent.name || selectedStudent.username || '',
            defaultSlotId: slotContext.defaultSlot.id,
            classId: selectedClassId || '',
            date: slotContext.dateStr,
            status: attendanceStatus,
          },
        ],
      });

      const stuName = selectedStudent.name || selectedStudent.username;
      message.success(
        isNewClassForStudent && selectedClassObj
          ? `Đã thêm ${stuName} vào lớp "${selectedClassObj.name}", thêm vào slot và điểm danh "${STATUS_LABEL[attendanceStatus]}"!`
          : `Đã thêm ${stuName} vào slot và điểm danh "${STATUS_LABEL[attendanceStatus]}"!`
      );

      if (onRefresh) await onRefresh();
      resetStudentSelection();
    } catch {
      message.error('Không thể thêm học sinh và điểm danh');
    } finally {
      setSubmitting(false);
    }
  };

  const classSelectOptions = useMemo(() => {
    if (!selectedStudent) return [];
    const groups = [];

    if (enrolledClasses.length > 0) {
      groups.push({
        label: `Lớp đang theo học (${enrolledClasses.length})`,
        options: enrolledClasses.map((c) => ({
          value: c.id,
          label: `${c.name} (${c.grade || 'Tự do'})${c.isGradeMatch ? '' : ' • Khác khối'}`,
        })),
      });
    }

    if (matchingNewClasses.length > 0) {
      groups.push({
        label: `Lớp mới cùng khối ${selectedStudent.grade || 'Tự do'} (${matchingNewClasses.length})`,
        options: matchingNewClasses.map((c) => ({
          value: c.id,
          label: `${c.name} (${c.grade || 'Tự do'}) — Thêm mới vào lớp`,
        })),
      });
    }

    groups.push({
      label: 'Khác',
      options: [{ value: '', label: 'Chưa rõ (Không gắn lớp)' }],
    });

    return groups;
  }, [selectedStudent, enrolledClasses, matchingNewClasses]);

  if (!slotContext) return null;

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <UserCheck size={18} color="#52c41a" />
          <span>Điểm danh nhanh</span>
          <Tag color="blue" icon={<Clock size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />}>
            {slotContext.defaultSlot.startTime} - {slotContext.defaultSlot.endTime}
          </Tag>
          <Tag>{dayjs(slotContext.dateStr).format('DD/MM/YYYY')}</Tag>
        </div>
      }
      open={open}
      onCancel={onClose}
      footer={[
        <Button key="close" onClick={onClose} disabled={submitting}>
          Đóng
        </Button>,
      ]}
      width={600}
      destroyOnHidden
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Student Search */}
        <div>
          <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
            <Search size={15} color="#1890ff" /> Tìm kiếm học sinh
          </Text>
          <Select
            showSearch
            allowClear
            size="large"
            placeholder="Nhập tên, username hoặc khối của học sinh..."
            value={selectedStudentId}
            onChange={handleSelectStudent}
            filterOption={(input, option) =>
              normalizeVietnamese(option?.searchLabel || '').includes(
                normalizeVietnamese(input)
              )
            }
            options={studentList.map((s) => {
              const displayName = s.name || s.username || 'Unnamed';
              const gradeLabel = s.grade || 'Chưa rõ khối';
              const inSlot = attendees.some((a) => a.studentId === s.id);
              return {
                value: s.id,
                label: `${displayName} (@${s.username || ''}) — ${gradeLabel}${inSlot ? ' ✓ Đã có trong slot' : ''}`,
                searchLabel: `${displayName} ${s.username || ''} ${gradeLabel}`,
              };
            })}
            style={{ width: '100%' }}
          />
        </div>

        {/* Selected Student Details & Auto-Matched Grade/Classes */}
        {selectedStudent && (
          <div
            style={{
              padding: 14,
              borderRadius: 10,
              border: '1px solid #e6f4ff',
              background: '#f8fbff',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <Text strong style={{ fontSize: 15 }}>
                  {selectedStudent.name || selectedStudent.username}
                </Text>
                {selectedStudent.username && (
                  <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                    @{selectedStudent.username}
                  </Text>
                )}
              </div>
              <Tag color="purple" icon={<GraduationCap size={12} style={{ marginRight: 4, verticalAlign: '-1px' }} />}>
                {selectedStudent.grade || 'Chưa rõ khối'}
              </Tag>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Lớp đang tham gia:
              </Text>
              {enrolledClasses.length === 0 ? (
                <Text type="secondary" style={{ fontSize: 12, fontStyle: 'italic' }}>
                  Chưa tham gia lớp nào
                </Text>
              ) : (
                enrolledClasses.map((c) => (
                  <Tag
                    key={c.id}
                    color={c.isGradeMatch ? 'geekblue' : 'default'}
                    style={{ margin: 0, fontSize: 12 }}
                  >
                    {c.name} ({c.grade || 'Tự do'})
                  </Tag>
                ))
              )}
            </div>

            <Divider style={{ margin: '2px 0' }} />

            {existingRecords.length > 0 ? (
              /* BRANCH A: Student ALREADY exists in this slot */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Alert
                  type="success"
                  showIcon
                  icon={<CheckCircle2 size={16} />}
                  message="Học sinh đã có sẵn trong slot này. Vui lòng xác nhận trạng thái đi học:"
                />

                {existingRecords.length > 1 && (
                  <div>
                    <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 4 }}>
                      Chọn bản ghi lớp trong slot:
                    </Text>
                    <Select
                      value={selectedRecordId || existingRecords[0]?.id}
                      onChange={handleSelectedRecordChange}
                      style={{ width: '100%' }}
                      options={existingRecords.map((r) => ({
                        value: r.id,
                        label: `${r.classId && classesMap[r.classId] ? classesMap[r.classId].name : 'Chưa rõ'} (${STATUS_LABEL[r.status || 'pending']})`,
                      }))}
                    />
                  </div>
                )}

                {existingRecords.length === 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Text type="secondary" style={{ fontSize: 13 }}>Lớp hiện tại:</Text>
                    <Tag color={existingRecords[0].classId && classesMap[existingRecords[0].classId] ? 'purple' : 'default'}>
                      {existingRecords[0].classId && classesMap[existingRecords[0].classId]
                        ? classesMap[existingRecords[0].classId].name
                        : 'Chưa rõ'}
                    </Tag>
                    <Text type="secondary" style={{ fontSize: 13 }}>Trạng thái cũ:</Text>
                    <Tag color={STATUS_COLOR[existingRecords[0].status || 'pending']}>
                      {STATUS_LABEL[existingRecords[0].status || 'pending']}
                    </Tag>
                  </div>
                )}

                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Trạng thái điểm danh:
                  </Text>
                  <Radio.Group
                    value={attendanceStatus}
                    onChange={(e) => setAttendanceStatus(e.target.value)}
                    optionType="button"
                    buttonStyle="solid"
                  >
                    <Radio.Button value="present">Có mặt</Radio.Button>
                    <Radio.Button value="absent">Vắng</Radio.Button>
                    <Radio.Button value="pending">Chưa diễn ra</Radio.Button>
                  </Radio.Group>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <Button onClick={resetStudentSelection} disabled={submitting}>
                    Chọn HS khác
                  </Button>
                  <Button
                    type="primary"
                    icon={<UserCheck size={15} />}
                    onClick={handleConfirmExisting}
                    loading={submitting}
                  >
                    Xác nhận điểm danh
                  </Button>
                </div>
              </div>
            ) : (
              /* BRANCH B: Student is NOT yet in this slot */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Alert
                  type="warning"
                  showIcon
                  message="Học sinh chưa có trong slot này. Bạn có muốn thêm vào slot và điểm danh không?"
                />

                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Chọn lớp để tạo slot:
                  </Text>
                  <Select
                    value={selectedClassId}
                    onChange={setSelectedClassId}
                    placeholder="Chọn lớp đang học hoặc lớp mới cùng khối..."
                    style={{ width: '100%' }}
                    options={classSelectOptions}
                  />
                  {isNewClassForStudent && selectedClassObj && (
                    <Alert
                      type="info"
                      showIcon
                      style={{ marginTop: 8 }}
                      message={`Học sinh sẽ được tự động thêm vào lớp "${selectedClassObj.name}" (${selectedClassObj.grade || 'Tự do'}).`}
                    />
                  )}
                </div>

                <div>
                  <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 6 }}>
                    Trạng thái đi học:
                  </Text>
                  <Radio.Group
                    value={attendanceStatus}
                    onChange={(e) => setAttendanceStatus(e.target.value)}
                    optionType="button"
                    buttonStyle="solid"
                  >
                    <Radio.Button value="present">Có mặt</Radio.Button>
                    <Radio.Button value="absent">Vắng</Radio.Button>
                    <Radio.Button value="pending">Chưa diễn ra</Radio.Button>
                  </Radio.Group>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                  <Button onClick={resetStudentSelection} disabled={submitting}>
                    Không thêm
                  </Button>
                  <Button
                    type="primary"
                    icon={<UserPlus size={15} />}
                    onClick={handleConfirmAddAndAttend}
                    loading={submitting}
                    disabled={selectedClassId === undefined}
                  >
                    Thêm vào slot & Điểm danh
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Current Attendees in Slot (quick click to check/update) */}
        <div>
          <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
            Học sinh hiện có trong slot ({attendees.length}) — bấm để chọn nhanh:
          </Text>
          {attendees.length === 0 ? (
            <div style={{ fontSize: 12, color: '#8c8c8c', padding: '8px 12px', background: '#fafafa', borderRadius: 8 }}>
              Chưa có học sinh nào trong slot này.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
              {attendees.map((att) => {
                const className = att.classId && classesMap[att.classId] ? classesMap[att.classId].name : '';
                const isSelected = att.studentId === selectedStudentId;
                return (
                  <Tag
                    key={att.id}
                    color={STATUS_COLOR[att.status || 'pending']}
                    onClick={() => handleSelectStudent(att.studentId)}
                    style={{
                      margin: 0,
                      padding: '3px 8px',
                      cursor: 'pointer',
                      outline: isSelected ? '2px solid #1677ff' : 'none',
                    }}
                  >
                    {att.studentName || att.studentId}
                    {className ? ` • ${className}` : ''}
                    {` (${STATUS_LABEL[att.status || 'pending']})`}
                  </Tag>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default QuickAttendanceModal;
