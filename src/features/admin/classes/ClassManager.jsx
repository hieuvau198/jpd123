import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Tabs, Typography, Table, Tag, Form, Select, DatePicker, message } from 'antd';
import { ArrowLeft, BookOpen, Plus, Users, RotateCcw } from 'lucide-react';
import dayjs from 'dayjs';
import { getAllClasses, saveClass, deleteClass } from '@/shared/services/classService';
import { getAllSubjects } from '@/shared/services/subjectService';
import { getAllUsers, createUser } from '@/shared/services/userService';
import { getAllDefaultSlots, getAllSlots } from '@/shared/services/slotService';
import { getAllPaymentMethods } from '@/shared/services/paymentMethodService';
import { getAllSlotRequests } from '@/shared/services/slotRequestService';
import {
  CLASS_STATUS_CONFIG,
  CLASS_STATUS_OPTIONS,
  CLASS_GRADE_OPTIONS,
  mapClassGradeToStudentGrade,
} from './classUtils';
import ClassDetailPanel from './ClassDetailPanel';
import CreateClassModal from './CreateClassModal';
import SubjectsTab from './SubjectsTab';
import TeachersTab from './TeachersTab';
import QuickCreateStudentModal from './QuickCreateStudentModal';

const { Title, Text } = Typography;

const ClassManager = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('classes');
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [slotRequests, setSlotRequests] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filterMonth, setFilterMonth] = useState(() => dayjs());
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterGrade, setFilterGrade] = useState(undefined);
  const [filterStatus, setFilterStatus] = useState(undefined);

  const [selectedClass, setSelectedClass] = useState(null);
  const [detailTab, setDetailTab] = useState('info');
  const [detailForm] = Form.useForm();

  const [createClassModalOpen, setCreateClassModalOpen] = useState(false);
  const [createClassForm] = Form.useForm();

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentModalTarget, setStudentModalTarget] = useState('create');
  const [studentForm] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [classesList, subjectsList, usersList, dSlots, sList, methodsList, requestsList] =
        await Promise.all([
          getAllClasses(),
          getAllSubjects(),
          getAllUsers(),
          getAllDefaultSlots(true),
          getAllSlots(true),
          getAllPaymentMethods(),
          getAllSlotRequests(),
        ]);
      setClasses(classesList);
      setSubjects(subjectsList);
      setUsers(usersList);
      setDefaultSlots(dSlots);
      setAllSlots(sList);
      setPaymentMethods(methodsList);
      setSlotRequests(requestsList);

      setSelectedClass((prev) =>
        prev ? classesList.find((c) => c.id === prev.id) || null : null
      );
    } catch {
      message.error('Không thể tải dữ liệu lớp học');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const teachers = useMemo(() => users.filter((u) => u.role === 'Teacher'), [users]);
  const receivers = useMemo(
    () => users.filter((u) => u.role === 'Admin' || u.role === 'Teacher'),
    [users]
  );
  const students = useMemo(
    () => users.filter((u) => (u.role || 'Student') === 'Student'),
    [users]
  );

  const subjectsMap = useMemo(
    () => Object.fromEntries(subjects.map((s) => [s.id, s])),
    [subjects]
  );
  const teachersMap = useMemo(
    () => Object.fromEntries(teachers.map((t) => [t.id, t])),
    [teachers]
  );

  const filteredClasses = useMemo(
    () =>
      classes.filter((cls) => {
        if (filterMonth) {
          if (!cls.startDate) return false;
          const start = dayjs(cls.startDate);
          if (
            !start.isValid() ||
            start.year() !== filterMonth.year() ||
            start.month() !== filterMonth.month()
          ) {
            return false;
          }
        }
        if (filterTeacherId && cls.teacherId !== filterTeacherId) return false;
        if (filterSubjectId && cls.subjectId !== filterSubjectId) return false;
        if (filterGrade && (cls.grade || 'Tự do') !== filterGrade) return false;
        if (filterStatus && (cls.status || 'upcoming') !== filterStatus) return false;
        return true;
      }),
    [classes, filterMonth, filterTeacherId, filterSubjectId, filterGrade, filterStatus]
  );

  const handleResetClassFilters = () => {
    setFilterMonth(dayjs());
    setFilterTeacherId(undefined);
    setFilterSubjectId(undefined);
    setFilterGrade(undefined);
    setFilterStatus(undefined);
  };

  const openCreateClassModal = () => {
    createClassForm.resetFields();
    createClassForm.setFieldsValue({
      grade: 'Tự do',
      status: 'upcoming',
      defaultTuition: 0,
      studentIds: [],
      isPublicSchedule: true,
    });
    setCreateClassModalOpen(true);
  };

  const handleCreateClass = async () => {
    try {
      const values = await createClassForm.validateFields();
      setLoading(true);
      const payload = {
        name: values.name,
        grade: values.grade || 'Tự do',
        status: values.status || 'upcoming',
        defaultTuition: values.defaultTuition ?? 0,
        subjectId: values.subjectId || '',
        teacherId: values.teacherId || '',
        studentIds: values.studentIds || [],
        startDate: values.dateRange?.[0] ? values.dateRange[0].format('YYYY-MM-DD') : '',
        endDate: values.dateRange?.[1] ? values.dateRange[1].format('YYYY-MM-DD') : '',
        isPublicSchedule: values.isPublicSchedule !== false,
      };
      const res = await saveClass(payload);
      message.success('Đã tạo lớp học mới');
      setCreateClassModalOpen(false);
      await fetchData();
      if (res?.id) {
        setSelectedClass({ id: res.id, tuitionRecords: {}, ...payload });
      }
    } catch (error) {
      if (!error?.errorFields) message.error('Không thể tạo lớp học');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDetailClass = async () => {
    if (!selectedClass) return;
    try {
      const values = await detailForm.validateFields();
      setLoading(true);
      await saveClass({
        id: selectedClass.id,
        name: values.name,
        grade: values.grade || 'Tự do',
        status: values.status || 'upcoming',
        defaultTuition: values.defaultTuition ?? 0,
        tuitionRecords: selectedClass.tuitionRecords || {},
        subjectId: values.subjectId || '',
        teacherId: values.teacherId || '',
        studentIds: selectedClass.studentIds || [],
        startDate: values.dateRange?.[0] ? values.dateRange[0].format('YYYY-MM-DD') : '',
        endDate: values.dateRange?.[1] ? values.dateRange[1].format('YYYY-MM-DD') : '',
        isPublicSchedule: values.isPublicSchedule !== false,
      });
      message.success('Đã lưu thông tin lớp học');
      await fetchData();
    } catch (error) {
      if (!error?.errorFields) message.error('Không thể lưu lớp học');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSelectedClass = async () => {
    if (!selectedClass) return;
    setLoading(true);
    try {
      await deleteClass(selectedClass.id);
      message.success('Đã xóa lớp học');
      setSelectedClass(null);
      await fetchData();
    } catch {
      message.error('Không thể xóa lớp học');
    } finally {
      setLoading(false);
    }
  };

  const openQuickStudentModal = (target) => {
    setStudentModalTarget(target);
    const activeGrade =
      target === 'detail'
        ? detailForm.getFieldValue('grade') || selectedClass?.grade
        : createClassForm.getFieldValue('grade');
    studentForm.resetFields();
    studentForm.setFieldsValue({ grade: mapClassGradeToStudentGrade(activeGrade) });
    setStudentModalOpen(true);
  };

  const handleCreateStudent = async () => {
    try {
      const values = await studentForm.validateFields();
      setLoading(true);
      const res = await createUser({ ...values, role: 'Student' });
      message.success(
        res?.username
          ? `Đã tạo học sinh (${res.username} / ${res.password}) và thêm vào lớp`
          : 'Đã tạo học sinh mới và thêm vào lớp'
      );
      setStudentModalOpen(false);
      await fetchData();
      if (res?.id) {
        if (studentModalTarget === 'detail' && selectedClass) {
          const updatedIds = [...new Set([...(selectedClass.studentIds || []), res.id])];
          await saveClass({ ...selectedClass, studentIds: updatedIds });
          await fetchData();
        } else {
          const currentIds = createClassForm.getFieldValue('studentIds') || [];
          if (!currentIds.includes(res.id)) {
            createClassForm.setFieldValue('studentIds', [...currentIds, res.id]);
          }
        }
      }
    } catch (error) {
      if (!error?.errorFields) {
        message.error(error?.message || 'Không thể tạo tài khoản học sinh');
      }
    } finally {
      setLoading(false);
    }
  };

  const classColumns = [
    {
      title: 'Tên lớp học',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: 'Khối',
      dataIndex: 'grade',
      key: 'grade',
      render: (grade) => <Tag color={grade ? 'geekblue' : 'default'}>{grade || 'Chưa rõ'}</Tag>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const st = CLASS_STATUS_CONFIG[status] || CLASS_STATUS_CONFIG.upcoming;
        return <Tag color={st.color}>{st.label}</Tag>;
      },
    },
    {
      title: 'Môn học',
      dataIndex: 'subjectId',
      key: 'subjectId',
      render: (subjectId) => {
        const sub = subjectsMap[subjectId];
        return <Tag color={sub ? 'cyan' : 'default'}>{sub?.name || 'Chưa rõ'}</Tag>;
      },
    },
    {
      title: 'Giáo viên',
      dataIndex: 'teacherId',
      key: 'teacherId',
      render: (teacherId) => {
        const t = teachersMap[teacherId];
        return <Tag color={t ? 'purple' : 'default'}>{t?.name || t?.username || 'Chưa rõ'}</Tag>;
      },
    },
    {
      title: 'Học sinh',
      dataIndex: 'studentIds',
      key: 'studentIds',
      render: (studentIds = []) => (
        <Tag color="blue" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Users size={12} /> {studentIds.length} HS
        </Tag>
      ),
    },
  ];

  return (
    <div style={{ width: '100%', padding: '20px 24px', background: '#fff', minHeight: '100vh' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          marginBottom: 16,
          marginLeft: 108,
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
          Admin
        </Button>
        <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <BookOpen size={22} color="#fa8c16" /> Lớp học
        </Title>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'classes', label: 'Lớp học' },
          { key: 'subjects', label: 'Môn học' },
          { key: 'teachers', label: 'Giáo viên' },
        ]}
        style={{ marginBottom: 16 }}
      />

      {activeTab === 'classes' && (
        <div>
          <div style={{ marginBottom: 14 }}>
            <Button type="primary" icon={<Plus size={15} />} onClick={openCreateClassModal}>
              Thêm lớp học
            </Button>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 10,
              padding: '10px 14px',
              marginBottom: 14,
              background: '#fafafa',
              border: '1px solid #f0f0f0',
              borderRadius: 8,
            }}
          >
            <DatePicker
              picker="month"
              value={filterMonth}
              onChange={setFilterMonth}
              format="MM/YYYY"
              placeholder="Tất cả tháng"
              allowClear
              style={{ width: 140 }}
            />
            <Select
              allowClear
              showSearch
              placeholder="Giáo viên"
              value={filterTeacherId}
              onChange={setFilterTeacherId}
              optionFilterProp="label"
              options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
              style={{ minWidth: 160 }}
            />
            <Select
              allowClear
              showSearch
              placeholder="Môn học"
              value={filterSubjectId}
              onChange={setFilterSubjectId}
              optionFilterProp="label"
              options={subjects.map((s) => ({ value: s.id, label: s.name }))}
              style={{ minWidth: 150 }}
            />
            <Select
              allowClear
              placeholder="Khối"
              value={filterGrade}
              onChange={setFilterGrade}
              options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
              style={{ minWidth: 120 }}
            />
            <Select
              allowClear
              placeholder="Trạng thái"
              value={filterStatus}
              onChange={setFilterStatus}
              options={CLASS_STATUS_OPTIONS}
              style={{ minWidth: 135 }}
            />
            <Button
              type="link"
              size="small"
              icon={<RotateCcw size={13} />}
              onClick={handleResetClassFilters}
              style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              Mặc định
            </Button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: selectedClass
                ? 'repeat(auto-fit, minmax(360px, 1fr))'
                : '1fr',
              gap: 16,
              alignItems: 'start',
            }}
          >
            <Table
              dataSource={filteredClasses}
              columns={classColumns}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 10, size: 'small' }}
              onRow={(record) => ({
                onClick: () => setSelectedClass(record),
                style: {
                  cursor: 'pointer',
                  background: selectedClass?.id === record.id ? '#e6f4ff' : undefined,
                },
              })}
            />

            <ClassDetailPanel
              selectedClass={selectedClass}
              detailTab={detailTab}
              onDetailTabChange={setDetailTab}
              detailForm={detailForm}
              subjects={subjects}
              teachers={teachers}
              students={students}
              receivers={receivers}
              defaultSlots={defaultSlots}
              allSlots={allSlots}
              paymentMethods={paymentMethods}
              slotRequests={slotRequests}
              loading={loading}
              onSave={handleSaveDetailClass}
              onDelete={handleDeleteSelectedClass}
              onClose={() => setSelectedClass(null)}
              onRefresh={fetchData}
              onQuickCreateStudent={() => openQuickStudentModal('detail')}
            />
          </div>
        </div>
      )}

      {activeTab === 'subjects' && (
        <SubjectsTab
          subjects={subjects}
          teachers={teachers}
          loading={loading}
          onRefresh={fetchData}
        />
      )}

      {activeTab === 'teachers' && (
        <TeachersTab
          teachers={teachers}
          classes={classes}
          subjects={subjects}
          subjectsMap={subjectsMap}
          loading={loading}
          onRefresh={fetchData}
        />
      )}

      <CreateClassModal
        open={createClassModalOpen}
        form={createClassForm}
        subjects={subjects}
        teachers={teachers}
        students={students}
        loading={loading}
        onOk={handleCreateClass}
        onCancel={() => setCreateClassModalOpen(false)}
        onQuickCreateStudent={() => openQuickStudentModal('create')}
      />

      <QuickCreateStudentModal
        open={studentModalOpen}
        form={studentForm}
        loading={loading}
        onOk={handleCreateStudent}
        onCancel={() => setStudentModalOpen(false)}
      />
    </div>
  );
};

export default ClassManager;
