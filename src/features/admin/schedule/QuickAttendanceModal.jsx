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
  Save,
  Trash2,
  ListChecks,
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

const isClosedClass = (cls) =>
  cls?.status === 'completed' || cls?.status === 'cancelled';

const isClassActiveOnDate = (cls, dateStr) => {
  if (!cls || !dateStr) return false;
  if (cls.startDate && cls.endDate) {
    return dateStr >= cls.startDate && dateStr <= cls.endDate;
  }
  const targetYm = dateStr.slice(0, 7);
  if (cls.startDate && cls.startDate.slice(0, 7) === targetYm) return true;
  if (cls.endDate && cls.endDate.slice(0, 7) === targetYm) return true;
  return false;
};

const getStudentClassChoices = (allClasses = [], student, dateStr) => {
  if (!student) return { enrolledClasses: [], matchingNewClasses: [] };

  const enrolled = [];
  const newMatching = [];

  (allClasses || []).forEach((cls) => {
    if (isClosedClass(cls)) return;

    const isEnrolled = Array.isArray(cls.studentIds) && cls.studentIds.includes(student.id);
    const isGradeMatch = doesStudentMatchClassGrade(student.grade, cls.grade);
    const isDateMatch = isClassActiveOnDate(cls, dateStr);

    if (isEnrolled) {
      enrolled.push({ ...cls, isGradeMatch, isDateMatch });
    } else if (isGradeMatch) {
      newMatching.push({ ...cls, isDateMatch });
    }
  });

  // Prioritize grade-matching, active ('teaching'), and date-matching classes first
  enrolled.sort((a, b) => {
    if (a.isGradeMatch !== b.isGradeMatch) return a.isGradeMatch ? -1 : 1;
    if (a.status === 'teaching' && b.status !== 'teaching') return -1;
    if (b.status === 'teaching' && a.status !== 'teaching') return 1;
    if (a.isDateMatch !== b.isDateMatch) return a.isDateMatch ? -1 : 1;
    return (a.name || '').localeCompare(b.name || '', 'vi', { numeric: true, sensitivity: 'base' });
  });

  newMatching.sort((a, b) => {
    if (a.status === 'teaching' && b.status !== 'teaching') return -1;
    if (b.status === 'teaching' && a.status !== 'teaching') return 1;
    if (a.isDateMatch !== b.isDateMatch) return a.isDateMatch ? -1 : 1;
    return (a.name || '').localeCompare(b.name || '', 'vi', { numeric: true, sensitivity: 'base' });
  });

  return { enrolledClasses: enrolled, matchingNewClasses: newMatching };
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
  const [pendingItems, setPendingItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const attendeeStudentIds = useMemo(
    () => new Set((attendees || []).map((a) => a.studentId)),
    [attendees]
  );

  const studentList = useMemo(
    () =>
      students.filter(
        (s) =>
          (s.role || 'Student') === 'Student' &&
          (s.status !== 'inactive' || attendeeStudentIds.has(s.id))
      ),
    [students, attendeeStudentIds]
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

  const { enrolledClasses, matchingNewClasses } = useMemo(
    () => getStudentClassChoices(classes, selectedStudent, slotContext?.dateStr),
    [classes, selectedStudent, slotContext?.dateStr]
  );

  // Reset modal state whenever opened/closed or slot changes
  useEffect(() => {
    if (!open) {
      setSelectedStudentId(undefined);
      setSelectedRecordId(undefined);
      setSelectedClassId(undefined);
      setAttendanceStatus('present');
      setPendingItems([]);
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
      const existingPending = pendingItems.find(
        (item) => item.type === 'update' && item.recordId === firstRec.id
      );
      setSelectedRecordId(firstRec.id);
      setAttendanceStatus(
        existingPending
          ? existingPending.status
          : firstRec.status === 'pending'
          ? 'present'
          : firstRec.status || 'present'
      );
      setSelectedClassId(undefined);
    } else {
      setSelectedRecordId(undefined);
      const existingPending = pendingItems.find(
        (item) => item.type === 'add' && item.studentId === studentId
      );
      if (existingPending) {
        setSelectedClassId(existingPending.classId);
        setAttendanceStatus(existingPending.status);
        return;
      }

      setAttendanceStatus('present');

      // Auto-select best open enrolled class (excluding completed/cancelled classes)
      if (stu) {
        const { enrolledClasses: stuEnrolled, matchingNewClasses: stuNewMatching } =
          getStudentClassChoices(classes, stu, slotContext?.dateStr);
        if (stuEnrolled.length > 0) {
          setSelectedClassId(stuEnrolled[0].id);
        } else {
          setSelectedClassId(stuNewMatching.length > 0 ? undefined : '');
        }
      }
    }
  };

  const handleSelectedRecordChange = (recordId) => {
    setSelectedRecordId(recordId);
    const existingPending = pendingItems.find(
      (item) => item.type === 'update' && item.recordId === recordId
    );
    if (existingPending) {
      setAttendanceStatus(existingPending.status);
      return;
    }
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

  const pendingStudentIdSet = useMemo(
    () => new Set(pendingItems.map((item) => item.studentId)),
    [pendingItems]
  );

  const handleStageExisting = () => {
    const targetId = selectedRecordId || existingRecords[0]?.id;
    if (!targetId || !selectedStudent) return;

    const targetRec = existingRecords.find((r) => r.id === targetId);
    const itemKey = `update_${targetId}`;
    const newItem = {
      key: itemKey,
      type: 'update',
      recordId: targetId,
      studentId: selectedStudent.id,
      studentName: selectedStudent.name || selectedStudent.username || '',
      classId: targetRec?.classId || '',
      className:
        targetRec?.classId && classesMap[targetRec.classId]
          ? classesMap[targetRec.classId].name
          : '',
      status: attendanceStatus,
      isNewClass: false,
    };

    setPendingItems((prev) => {
      const idx = prev.findIndex((p) => p.key === itemKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = newItem;
        return next;
      }
      return [...prev, newItem];
    });

    resetStudentSelection();
  };

  const handleStageAddAndAttend = () => {
    if (!selectedStudent || !slotContext) return;
    if (selectedClassId === undefined) {
      message.warning('Vui lòng chọn lớp học cho buổi này (hoặc chọn Không gắn lớp)');
      return;
    }
    if (selectedClassObj && isClosedClass(selectedClassObj)) {
      message.warning('Lớp học này đã đóng, không thể chọn để điểm danh');
      return;
    }

    const itemKey = `add_${selectedStudent.id}`;
    const newItem = {
      key: itemKey,
      type: 'add',
      studentId: selectedStudent.id,
      studentName: selectedStudent.name || selectedStudent.username || '',
      classId: selectedClassId || '',
      className: selectedClassObj ? selectedClassObj.name : '',
      status: attendanceStatus,
      isNewClass: isNewClassForStudent,
    };

    setPendingItems((prev) => {
      const idx = prev.findIndex((p) => p.key === itemKey);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = newItem;
        return next;
      }
      return [...prev, newItem];
    });

    resetStudentSelection();
  };

  const handleRemovePendingItem = (key) => {
    setPendingItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleSaveAll = async () => {
    if (!slotContext || pendingItems.length === 0) return;

    setSubmitting(true);
    try {
      // Group new class enrollments by classId so multiple students joining the same class don't overwrite each other
      const classEnrollments = {};
      pendingItems.forEach((item) => {
        if (item.type === 'add' && item.isNewClass && item.classId && classesMap[item.classId]) {
          if (!classEnrollments[item.classId]) {
            classEnrollments[item.classId] = new Set();
          }
          classEnrollments[item.classId].add(item.studentId);
        }
      });

      const classEntries = Object.entries(classEnrollments);
      for (const [classId, newStudentIds] of classEntries) {
        const clsObj = classesMap[classId];
        if (!clsObj) continue;
        const mergedIds = [
          ...new Set([...(clsObj.studentIds || []), ...Array.from(newStudentIds)]),
        ];
        await saveClass({
          ...clsObj,
          studentIds: mergedIds,
        });
      }

      const updates = pendingItems
        .filter((item) => item.type === 'update')
        .map((item) => ({
          id: item.recordId,
          status: item.status,
        }));

      const additions = pendingItems
        .filter((item) => item.type === 'add')
        .map((item) => ({
          studentId: item.studentId,
          studentName: item.studentName,
          defaultSlotId: slotContext.defaultSlot.id,
          classId: item.classId || '',
          date: slotContext.dateStr,
          status: item.status,
        }));

      await saveSlotAttendanceBatch({ updates, additions });

      message.success(
        `Đã lưu điểm danh cho ${pendingItems.length} học sinh!`
      );

      setPendingItems([]);
      resetStudentSelection();
      if (onRefresh) await onRefresh();
    } catch {
      message.error('Không thể lưu danh sách điểm danh');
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
        <Button
          key="save"
          type="primary"
          icon={<Save size={15} />}
          onClick={handleSaveAll}
          loading={submitting}
          disabled={pendingItems.length === 0}
        >
          Lưu điểm danh{pendingItems.length > 0 ? ` (${pendingItems.length})` : ''}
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
              const inPending = pendingStudentIdSet.has(s.id);
              return {
                value: s.id,
                label: `${displayName} (@${s.username || ''}) — ${gradeLabel}${inSlot ? ' ✓ Đã có trong slot' : ''}${inPending ? ' • Chờ lưu' : ''}`,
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
                    className="flex flex-wrap gap-1"
                  >
                    <Radio.Button value="present">Có mặt</Radio.Button>
                    <Radio.Button value="absent">Vắng</Radio.Button>
                    <Radio.Button value="pending">Chưa diễn ra</Radio.Button>
                  </Radio.Group>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button onClick={resetStudentSelection} disabled={submitting}>
                    Chọn HS khác
                  </Button>
                  <Button
                    type="primary"
                    icon={<UserCheck size={15} />}
                    onClick={handleStageExisting}
                    disabled={submitting}
                  >
                    Thêm vào danh sách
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
                    className="flex flex-wrap gap-1"
                  >
                    <Radio.Button value="present">Có mặt</Radio.Button>
                    <Radio.Button value="absent">Vắng</Radio.Button>
                    <Radio.Button value="pending">Chưa diễn ra</Radio.Button>
                  </Radio.Group>
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <Button onClick={resetStudentSelection} disabled={submitting}>
                    Không thêm
                  </Button>
                  <Button
                    type="primary"
                    icon={<UserPlus size={15} />}
                    onClick={handleStageAddAndAttend}
                    disabled={submitting || selectedClassId === undefined}
                  >
                    Thêm vào danh sách
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Pending Queue (staged students before saving) */}
        {pendingItems.length > 0 && (
          <div
            style={{
              padding: 12,
              borderRadius: 10,
              border: '1px solid #b7eb8f',
              background: '#f6ffed',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text strong style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#389e0d', fontSize: 13 }}>
                <ListChecks size={15} />
                Danh sách chờ lưu ({pendingItems.length})
              </Text>
              <Button
                type="link"
                size="small"
                danger
                onClick={() => setPendingItems([])}
                disabled={submitting}
                style={{ padding: 0, height: 'auto' }}
              >
                Xóa tất cả
              </Button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
              {pendingItems.map((item) => (
                <div
                  key={item.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: '#fff',
                    border: '1px solid #d9f7be',
                  }}
                >
                  <div
                    onClick={() => handleSelectStudent(item.studentId)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      flexWrap: 'wrap',
                      cursor: 'pointer',
                      flex: 1,
                    }}
                  >
                    <Text strong style={{ fontSize: 13 }}>
                      {item.studentName}
                    </Text>
                    <Tag color={item.type === 'add' ? 'blue' : 'cyan'} style={{ margin: 0, fontSize: 11 }}>
                      {item.type === 'add' ? 'Thêm mới' : 'Cập nhật'}
                    </Tag>
                    {item.className && (
                      <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                        {item.className}
                        {item.isNewClass ? ' (+Vào lớp)' : ''}
                      </Tag>
                    )}
                    <Tag color={STATUS_COLOR[item.status || 'pending']} style={{ margin: 0, fontSize: 11 }}>
                      {STATUS_LABEL[item.status || 'pending']}
                    </Tag>
                  </div>
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<Trash2 size={14} />}
                    onClick={() => handleRemovePendingItem(item.key)}
                    disabled={submitting}
                  />
                </div>
              ))}
            </div>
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
