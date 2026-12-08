// src/components/admin/ClassManager/ClassManager.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  Tabs,
  Typography,
  Table,
  Tag,
  Card,
  Modal,
  Form,
  Input,
  InputNumber,
  Select,
  DatePicker,
  Popconfirm,
  Popover,
  Space,
  Switch,
  message,
} from 'antd';
import {
  ArrowLeft,
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  Users,
  Calendar,
  UserPlus,
  Save,
  X,
  RotateCcw,
} from 'lucide-react';
import dayjs from 'dayjs';
import { getAllClasses, saveClass, deleteClass } from '../../../firebase/classService';
import { getAllSubjects, saveSubject, deleteSubject } from '../../../firebase/subjectService';
import { getAllUsers, createUser } from '../../../firebase/userService';
import { getAllDefaultSlots, getAllSlots } from '../../../firebase/slotService';
import { getAllPaymentMethods } from '../../../firebase/paymentMethodService';
import { getAllSlotRequests } from '../../../firebase/slotRequestService';
import gradesData from '../../../data/system/grades.json';
import ClassSessionsPanel from './ClassSessionsPanel';
import ClassTuitionPanel from './ClassTuitionPanel';
import ClassStudentsPanel from './ClassStudentsPanel';

const { Title, Text } = Typography;

const CLASS_STATUS_CONFIG = {
  upcoming: { label: 'Chưa mở', color: 'default' },
  teaching: { label: 'Đang dạy', color: 'success' },
  completed: { label: 'Kết thúc', color: 'purple' },
  cancelled: { label: 'Đã hủy', color: 'error' },
};

const CLASS_STATUS_OPTIONS = [
  { value: 'upcoming', label: 'Chưa mở' },
  { value: 'teaching', label: 'Đang dạy' },
  { value: 'completed', label: 'Kết thúc' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const CLASS_GRADE_OPTIONS = [
  ...Array.from({ length: 12 }, (_, i) => `Khối ${i + 1}`),
  'Tự do',
];

const mapClassGradeToStudentGrade = (classGrade) => {
  if (!classGrade || classGrade === 'Tự do') return gradesData[0];
  const match = classGrade.match(/^Khối\s+(\d+)$/i);
  if (match) {
    const candidate = `Lớp ${match[1]}`;
    if (gradesData.includes(candidate)) return candidate;
  }
  return gradesData[0];
};

const doesStudentMatchClassGrade = (studentGrade, classGrade) => {
  if (!classGrade || classGrade === 'Tự do') return true;
  if (!studentGrade) return false;
  if (studentGrade === classGrade) return true;
  const classNum = classGrade.match(/\d+/)?.[0];
  const studentNum = studentGrade.match(/\d+/)?.[0];
  return Boolean(classNum && studentNum && classNum === studentNum);
};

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

  // Class list filters
  const [filterMonth, setFilterMonth] = useState(() => dayjs());
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterGrade, setFilterGrade] = useState(undefined);
  const [filterStatus, setFilterStatus] = useState(undefined);

  // Selected class for right-hand detail panel
  const [selectedClass, setSelectedClass] = useState(null);
  const [detailTab, setDetailTab] = useState('info'); // 'info' | 'sessions'
  const [detailForm] = Form.useForm();
  const [detailMonthPopoverOpen, setDetailMonthPopoverOpen] = useState(false);

  // Create Class Modal
  const [createClassModalOpen, setCreateClassModalOpen] = useState(false);
  const [createClassForm] = Form.useForm();
  const [createMonthPopoverOpen, setCreateMonthPopoverOpen] = useState(false);

  // Watch grade & studentIds for both forms
  const detailGrade = Form.useWatch('grade', detailForm);
  const createGrade = Form.useWatch('grade', createClassForm);
  const createStudentIds = Form.useWatch('studentIds', createClassForm);

  // Subject Modal
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subjectForm] = Form.useForm();

  // Quick Create Teacher Modal
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [teacherForm] = Form.useForm();

  // Quick Create Student Modal (target: 'create' | 'detail')
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentModalTarget, setStudentModalTarget] = useState('create');
  const [studentForm] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [classesList, subjectsList, usersList, dSlots, sList, methodsList, requestsList] = await Promise.all([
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

      // Keep selectedClass synced with latest data
      setSelectedClass((prev) => {
        if (!prev) return null;
        return classesList.find((c) => c.id === prev.id) || null;
      });
    } catch (error) {
      message.error('Không thể tải dữ liệu lớp học');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      detailForm.setFieldsValue({
        name: selectedClass.name,
        grade: selectedClass.grade || 'Tự do',
        status: selectedClass.status || 'upcoming',
        defaultTuition: selectedClass.defaultTuition ?? 0,
        subjectId: selectedClass.subjectId || undefined,
        teacherId: selectedClass.teacherId || undefined,
        studentIds: selectedClass.studentIds || [],
        isPublicSchedule: selectedClass.isPublicSchedule !== false,
        dateRange:
          selectedClass.startDate && selectedClass.endDate
            ? [dayjs(selectedClass.startDate), dayjs(selectedClass.endDate)]
            : undefined,
      });
    }
  }, [selectedClass, detailForm]);

  const teachers = useMemo(() => users.filter((u) => u.role === 'Teacher'), [users]);
  const receivers = useMemo(
    () => users.filter((u) => u.role === 'Admin' || u.role === 'Teacher'),
    [users]
  );
  const students = useMemo(
    () => users.filter((u) => (u.role || 'Student') === 'Student'),
    [users]
  );

  const filteredClasses = useMemo(() => {
    return classes.filter((cls) => {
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
      if (filterTeacherId && cls.teacherId !== filterTeacherId) {
        return false;
      }
      if (filterSubjectId && cls.subjectId !== filterSubjectId) {
        return false;
      }
      if (filterGrade && (cls.grade || 'Tự do') !== filterGrade) {
        return false;
      }
      if (filterStatus && (cls.status || 'upcoming') !== filterStatus) {
        return false;
      }
      return true;
    });
  }, [classes, filterMonth, filterTeacherId, filterSubjectId, filterGrade, filterStatus]);

  const handleResetClassFilters = () => {
    setFilterMonth(dayjs());
    setFilterTeacherId(undefined);
    setFilterSubjectId(undefined);
    setFilterGrade(undefined);
    setFilterStatus(undefined);
  };

  const buildFilteredStudentOptions = (gradeValue, currentIds) => {
    const selectedSet = new Set(currentIds || []);
    return students
      .filter(
        (s) => selectedSet.has(s.id) || doesStudentMatchClassGrade(s.grade, gradeValue)
      )
      .map((s) => ({
        value: s.id,
        label: `${s.name || s.username} (${s.grade || 'N/A'})`,
      }));
  };

  const createStudentOptions = useMemo(
    () => buildFilteredStudentOptions(createGrade, createStudentIds),
    [students, createGrade, createStudentIds]
  );

  const subjectsMap = useMemo(() => {
    const map = {};
    subjects.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [subjects]);

  const teachersMap = useMemo(() => {
    const map = {};
    teachers.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [teachers]);

  // --- Class Handlers ---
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

  const handleApplyMonthRange = (formInstance, setPopoverOpen, monthDayjs) => {
    if (!monthDayjs) return;
    formInstance.setFieldValue('dateRange', [
      monthDayjs.startOf('month'),
      monthDayjs.endOf('month'),
    ]);
    setPopoverOpen(false);
  };

  const handleCreateClass = async () => {
    try {
      const values = await createClassForm.validateFields();
      setLoading(true);
      const res = await saveClass({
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
      });
      message.success('Đã tạo lớp học mới');
      setCreateClassModalOpen(false);
      await fetchData();
      if (res?.id) {
        setSelectedClass({
          id: res.id,
          name: values.name,
          grade: values.grade || 'Tự do',
          status: values.status || 'upcoming',
          defaultTuition: values.defaultTuition ?? 0,
          tuitionRecords: {},
          subjectId: values.subjectId || '',
          teacherId: values.teacherId || '',
          studentIds: values.studentIds || [],
          startDate: values.dateRange?.[0] ? values.dateRange[0].format('YYYY-MM-DD') : '',
          endDate: values.dateRange?.[1] ? values.dateRange[1].format('YYYY-MM-DD') : '',
          isPublicSchedule: values.isPublicSchedule !== false,
        });
      }
    } catch (error) {
      if (!error?.errorFields) {
        message.error('Không thể tạo lớp học');
      }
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
      if (!error?.errorFields) {
        message.error('Không thể lưu lớp học');
      }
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
    } catch (error) {
      message.error('Không thể xóa lớp học');
    } finally {
      setLoading(false);
    }
  };

  // --- Subject Handlers ---
  const openSubjectModal = (record = null) => {
    setEditingSubject(record);
    if (record) {
      subjectForm.setFieldsValue({
        name: record.name,
        description: record.description || '',
      });
    } else {
      subjectForm.resetFields();
    }
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = async () => {
    try {
      const values = await subjectForm.validateFields();
      setLoading(true);
      await saveSubject({
        id: editingSubject?.id,
        name: values.name,
        description: values.description || '',
      });
      message.success(editingSubject ? 'Đã cập nhật môn học' : 'Đã thêm môn học');
      setSubjectModalOpen(false);
      setEditingSubject(null);
      await fetchData();
    } catch (error) {
      if (!error?.errorFields) {
        message.error('Không thể lưu môn học');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSubject = async (id) => {
    setLoading(true);
    try {
      await deleteSubject(id);
      message.success('Đã xóa môn học');
      await fetchData();
    } catch (error) {
      message.error('Không thể xóa môn học');
    } finally {
      setLoading(false);
    }
  };

  // --- Quick Create Teacher ---
  const openQuickTeacherModal = () => {
    teacherForm.resetFields();
    setTeacherModalOpen(true);
  };

  const handleCreateTeacher = async () => {
    try {
      const values = await teacherForm.validateFields();
      setLoading(true);
      await createUser({
        ...values,
        role: 'Teacher',
      });
      message.success('Đã tạo tài khoản giáo viên mới');
      setTeacherModalOpen(false);
      await fetchData();
    } catch (error) {
      if (!error?.errorFields) {
        message.error(error?.message || 'Không thể tạo tài khoản giáo viên');
      }
    } finally {
      setLoading(false);
    }
  };

  // --- Quick Create Student ---
  const openQuickStudentModal = (target) => {
    setStudentModalTarget(target);
    const activeGrade = target === 'detail' ? detailGrade : createGrade;
    studentForm.resetFields();
    studentForm.setFieldsValue({
      grade: mapClassGradeToStudentGrade(activeGrade),
    });
    setStudentModalOpen(true);
  };

  const handleCreateStudent = async () => {
    try {
      const values = await studentForm.validateFields();
      setLoading(true);
      const res = await createUser({
        ...values,
        role: 'Student',
      });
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
          await saveClass({
            ...selectedClass,
            studentIds: updatedIds,
          });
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

  // --- Columns ---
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

  const subjectColumns = [
    {
      title: 'Tên môn học',
      dataIndex: 'name',
      key: 'name',
      render: (name) => <Text strong>{name}</Text>,
    },
    {
      title: 'Mô tả',
      dataIndex: 'description',
      key: 'description',
      render: (desc) => desc || <Text type="secondary">-</Text>,
    },
    {
      title: 'Giáo viên của môn',
      key: 'teachers',
      render: (_, subject) => {
        const subjectTeachers = teachers.filter((t) => t.subjectId === subject.id);
        if (subjectTeachers.length === 0) {
          return <Text type="secondary">Chưa có giáo viên</Text>;
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {subjectTeachers.map((t) => (
              <Tag key={t.id} color="purple">
                {t.name || t.username}
              </Tag>
            ))}
          </div>
        );
      },
    },
    {
      title: 'Thao tác',
      key: 'action',
      width: 100,
      render: (_, record) => (
        <Space size="small">
          <Button type="text" icon={<Edit2 size={15} />} onClick={() => openSubjectModal(record)} />
          <Popconfirm
            title="Xóa môn học này?"
            onConfirm={() => handleDeleteSubject(record.id)}
            okText="Xóa"
            cancelText="Hủy"
            okButtonProps={{ danger: true }}
          >
            <Button type="text" danger icon={<Trash2 size={15} />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const teacherColumns = [
    {
      title: 'Giáo viên',
      key: 'name',
      render: (_, t) => (
        <div>
          <Text strong>{t.name || t.username}</Text>
          <div style={{ fontSize: 12, color: '#8c8c8c' }}>@{t.username}</div>
        </div>
      ),
    },
    {
      title: 'Môn giảng dạy',
      dataIndex: 'subjectId',
      key: 'subjectId',
      render: (subjectId) => {
        const sub = subjectsMap[subjectId];
        return <Tag color={sub ? 'cyan' : 'default'}>{sub?.name || 'Chưa rõ'}</Tag>;
      },
    },
    {
      title: 'Các lớp học đang dạy',
      key: 'classes',
      render: (_, teacher) => {
        const teacherClasses = classes.filter(
          (c) => c.teacherId === teacher.id && c.status === 'teaching'
        );
        if (teacherClasses.length === 0) {
          return <Text type="secondary">Chưa có lớp đang dạy</Text>;
        }
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {teacherClasses.map((c) => (
              <Tag key={c.id} color="blue">
                {c.name}
              </Tag>
            ))}
          </div>
        );
      },
    },
  ];

  const tabItems = [
    { key: 'classes', label: 'Lớp học' },
    { key: 'subjects', label: 'Môn học' },
    { key: 'teachers', label: 'Giáo viên' },
  ];

  const renderMonthPopoverContent = (formInstance, setPopoverOpen) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: 220 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <Button
          size="small"
          style={{ flex: 1 }}
          onClick={() => handleApplyMonthRange(formInstance, setPopoverOpen, dayjs())}
        >
          Tháng này
        </Button>
        <Button
          size="small"
          style={{ flex: 1 }}
          onClick={() =>
            handleApplyMonthRange(formInstance, setPopoverOpen, dayjs().add(1, 'month'))
          }
        >
          Tháng sau
        </Button>
      </div>
      <DatePicker
        picker="month"
        placeholder="Chọn tháng khác..."
        format="MM/YYYY"
        onChange={(val) => handleApplyMonthRange(formInstance, setPopoverOpen, val)}
        style={{ width: '100%' }}
      />
    </div>
  );

  return (
    <div style={{ width: '100%', padding: '20px 24px', background: '#fff', minHeight: '100vh' }}>
      {/* Header */}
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

      {/* Top Tabs */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={tabItems}
        style={{ marginBottom: 16 }}
      />

      {activeTab === 'classes' && (
        <div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 14,
            }}
          >
            <Button type="primary" icon={<Plus size={15} />} onClick={openCreateClassModal}>
              Thêm lớp học
            </Button>
          </div>

          {/* Class Filter Bar */}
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
              options={teachers.map((t) => ({
                value: t.id,
                label: t.name || t.username,
              }))}
              style={{ minWidth: 160 }}
            />
            <Select
              allowClear
              showSearch
              placeholder="Môn học"
              value={filterSubjectId}
              onChange={setFilterSubjectId}
              optionFilterProp="label"
              options={subjects.map((s) => ({
                value: s.id,
                label: s.name,
              }))}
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

            {selectedClass && (
              <Card
                title={
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <BookOpen size={18} color="#fa8c16" />
                    <span>{selectedClass.name}</span>
                    <Tag color="geekblue">{selectedClass.grade || 'Tự do'}</Tag>
                    <Tag color={(CLASS_STATUS_CONFIG[selectedClass.status] || CLASS_STATUS_CONFIG.upcoming).color}>
                      {(CLASS_STATUS_CONFIG[selectedClass.status] || CLASS_STATUS_CONFIG.upcoming).label}
                    </Tag>
                  </div>
                }
                extra={
                  <Button
                    type="text"
                    icon={<X size={16} />}
                    onClick={() => setSelectedClass(null)}
                  />
                }
                styles={{ body: { padding: 16 } }}
              >
                <Tabs
                  activeKey={detailTab}
                  onChange={setDetailTab}
                  size="small"
                  items={[
                    { key: 'info', label: 'Thông tin' },
                    { key: 'students', label: 'Học sinh' },
                    {
                      key: 'sessions',
                      label: (() => {
                        const pendingCnt = slotRequests.filter(
                          (r) => r.classId === selectedClass.id && r.status === 'pending'
                        ).length;
                        return pendingCnt > 0 ? `Lịch học (${pendingCnt} yêu cầu)` : 'Lịch học';
                      })(),
                    },
                    { key: 'tuition', label: 'Học phí' },
                  ]}
                  style={{ marginBottom: 12 }}
                />

                {detailTab === 'info' && (
                  <Form form={detailForm} layout="vertical">
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
                      <Form.Item
                        name="name"
                        label="Tên lớp học"
                        rules={[{ required: true, message: 'Vui lòng nhập tên lớp học' }]}
                      >
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name="grade"
                        label="Khối"
                        rules={[{ required: true, message: 'Chọn khối' }]}
                      >
                        <Select
                          options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
                        />
                      </Form.Item>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <Form.Item name="status" label="Trạng thái lớp">
                        <Select options={CLASS_STATUS_OPTIONS} />
                      </Form.Item>
                      <Form.Item name="defaultTuition" label="Học phí mặc định (VNĐ)">
                        <InputNumber
                          min={0}
                          step={50000}
                          formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                          parser={(value) => value.replace(/,/g, '')}
                          style={{ width: '100%' }}
                        />
                      </Form.Item>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <Form.Item name="subjectId" label="Môn học">
                        <Select
                          allowClear
                          showSearch
                          placeholder="Chọn môn học"
                          optionFilterProp="label"
                          options={subjects.map((s) => ({ value: s.id, label: s.name }))}
                        />
                      </Form.Item>
                      <Form.Item name="teacherId" label="Giáo viên">
                        <Select
                          allowClear
                          showSearch
                          placeholder="Chọn giáo viên"
                          optionFilterProp="label"
                          options={teachers.map((t) => ({
                            value: t.id,
                            label: t.name || t.username,
                          }))}
                        />
                      </Form.Item>
                    </div>

                    <Form.Item
                      name="isPublicSchedule"
                      label="Công khai lịch học"
                      valuePropName="checked"
                      extra="Cho phép học sinh ngoài lớp xem lịch học và danh sách học sinh của lớp này"
                    >
                      <Switch checkedChildren="Công khai" unCheckedChildren="Riêng tư" />
                    </Form.Item>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 6,
                      }}
                    >
                      <Text strong style={{ fontSize: 13 }}>
                        Ngày bắt đầu & Ngày kết thúc
                      </Text>
                      <Popover
                        content={renderMonthPopoverContent(detailForm, setDetailMonthPopoverOpen)}
                        title="Chọn nhanh theo tháng"
                        trigger="click"
                        open={detailMonthPopoverOpen}
                        onOpenChange={setDetailMonthPopoverOpen}
                      >
                        <Button size="small" icon={<Calendar size={13} />}>
                          Theo Tháng
                        </Button>
                      </Popover>
                    </div>
                    <Form.Item name="dateRange">
                      <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
                    </Form.Item>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingTop: 12,
                        borderTop: '1px solid #f0f0f0',
                      }}
                    >
                      <Popconfirm
                        title="Xóa lớp học này?"
                        onConfirm={handleDeleteSelectedClass}
                        okText="Xóa"
                        cancelText="Hủy"
                        okButtonProps={{ danger: true }}
                      >
                        <Button danger icon={<Trash2 size={14} />} loading={loading}>
                          Xóa lớp
                        </Button>
                      </Popconfirm>
                      <Button
                        type="primary"
                        icon={<Save size={14} />}
                        onClick={handleSaveDetailClass}
                        loading={loading}
                      >
                        Lưu
                      </Button>
                    </div>
                  </Form>
                )}

                {detailTab === 'students' && (
                  <ClassStudentsPanel
                    selectedClass={selectedClass}
                    students={students}
                    onRefresh={fetchData}
                    onQuickCreateStudent={() => openQuickStudentModal('detail')}
                  />
                )}

                {detailTab === 'sessions' && (
                  <ClassSessionsPanel
                    selectedClass={selectedClass}
                    students={students}
                    defaultSlots={defaultSlots}
                    allSlots={allSlots}
                    slotRequests={slotRequests.filter((r) => r.classId === selectedClass.id)}
                    onRefresh={fetchData}
                  />
                )}

                {detailTab === 'tuition' && (
                  <ClassTuitionPanel
                    selectedClass={selectedClass}
                    students={students}
                    receivers={receivers}
                    paymentMethods={paymentMethods}
                    onRefresh={fetchData}
                  />
                )}
              </Card>
            )}
          </div>
        </div>
      )}

      {activeTab === 'subjects' && (
        <div>
          <div style={{ marginBottom: 14 }}>
            <Button type="primary" icon={<Plus size={15} />} onClick={() => openSubjectModal()}>
              Thêm môn học
            </Button>
          </div>
          <Table
            dataSource={subjects}
            columns={subjectColumns}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10, size: 'small' }}
          />
        </div>
      )}

      {activeTab === 'teachers' && (
        <div>
          <div style={{ marginBottom: 14 }}>
            <Button type="primary" icon={<UserPlus size={15} />} onClick={openQuickTeacherModal}>
              Thêm giáo viên
            </Button>
          </div>
          <Table
            dataSource={teachers}
            columns={teacherColumns}
            rowKey="id"
            loading={loading}
            pagination={{ pageSize: 10, size: 'small' }}
          />
        </div>
      )}

      {/* Create Class Modal */}
      <Modal
        title="Thêm lớp học mới"
        open={createClassModalOpen}
        onOk={handleCreateClass}
        onCancel={() => setCreateClassModalOpen(false)}
        confirmLoading={loading}
        okText="Tạo lớp"
        cancelText="Hủy"
        width={620}
        destroyOnHidden
      >
        <Form form={createClassForm} layout="vertical">
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
            <Form.Item
              name="name"
              label="Tên lớp học"
              rules={[{ required: true, message: 'Vui lòng nhập tên lớp học' }]}
            >
              <Input placeholder="VD: IELTS Foundation K12" />
            </Form.Item>

            <Form.Item
              name="grade"
              label="Khối"
              rules={[{ required: true, message: 'Chọn khối' }]}
            >
              <Select
                options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
              />
            </Form.Item>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="status" label="Trạng thái lớp">
              <Select options={CLASS_STATUS_OPTIONS} />
            </Form.Item>
            <Form.Item name="defaultTuition" label="Học phí mặc định (VNĐ)">
              <InputNumber
                min={0}
                step={50000}
                formatter={(value) => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                parser={(value) => value.replace(/,/g, '')}
                style={{ width: '100%' }}
              />
            </Form.Item>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="subjectId" label="Môn học">
              <Select
                allowClear
                showSearch
                placeholder="Chọn môn học"
                optionFilterProp="label"
                options={subjects.map((s) => ({ value: s.id, label: s.name }))}
              />
            </Form.Item>

            <Form.Item name="teacherId" label="Giáo viên">
              <Select
                allowClear
                showSearch
                placeholder="Chọn giáo viên"
                optionFilterProp="label"
                options={teachers.map((t) => ({
                  value: t.id,
                  label: t.name || t.username,
                }))}
              />
            </Form.Item>
          </div>

          <Form.Item
            name="isPublicSchedule"
            label="Công khai lịch học"
            valuePropName="checked"
            extra="Cho phép học sinh ngoài lớp xem lịch học và danh sách học sinh của lớp này"
          >
            <Switch checkedChildren="Công khai" unCheckedChildren="Riêng tư" />
          </Form.Item>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 6,
            }}
          >
            <Text strong style={{ fontSize: 14 }}>
              Ngày bắt đầu & Ngày kết thúc
            </Text>
            <Popover
              content={renderMonthPopoverContent(createClassForm, setCreateMonthPopoverOpen)}
              title="Chọn nhanh theo tháng"
              trigger="click"
              open={createMonthPopoverOpen}
              onOpenChange={setCreateMonthPopoverOpen}
            >
              <Button size="small" icon={<Calendar size={13} />}>
                Theo Tháng
              </Button>
            </Popover>
          </div>
          <Form.Item name="dateRange">
            <DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 6,
            }}
          >
            <Text strong style={{ fontSize: 14 }}>
              Học sinh của lớp{' '}
              {createGrade && createGrade !== 'Tự do' ? (
                <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                  (Đang lọc theo {createGrade})
                </Text>
              ) : null}
            </Text>
            <Button
              size="small"
              icon={<UserPlus size={13} />}
              onClick={() => openQuickStudentModal('create')}
            >
              Học sinh mới
            </Button>
          </div>
          <Form.Item name="studentIds">
            <Select
              mode="multiple"
              allowClear
              showSearch
              placeholder="Chọn học sinh..."
              optionFilterProp="label"
              options={createStudentOptions}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Subject Create / Edit Modal */}
      <Modal
        title={editingSubject ? 'Chỉnh sửa môn học' : 'Thêm môn học mới'}
        open={subjectModalOpen}
        onOk={handleSaveSubject}
        onCancel={() => {
          setSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        confirmLoading={loading}
        okText="Lưu"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={subjectForm} layout="vertical">
          <Form.Item
            name="name"
            label="Tên môn học"
            rules={[{ required: true, message: 'Vui lòng nhập tên môn học' }]}
          >
            <Input placeholder="VD: Tiếng Anh, Hóa học..." />
          </Form.Item>
          <Form.Item name="description" label="Mô tả">
            <Input.TextArea rows={3} placeholder="Mô tả ngắn gọn về môn học..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* Quick Create Teacher Modal */}
      <Modal
        title="Thêm tài khoản giáo viên"
        open={teacherModalOpen}
        onOk={handleCreateTeacher}
        onCancel={() => setTeacherModalOpen(false)}
        confirmLoading={loading}
        okText="Tạo giáo viên"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={teacherForm} layout="vertical">
          <Form.Item
            name="name"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="Nguyễn Văn A" />
          </Form.Item>
          <Form.Item
            name="username"
            label="Tên đăng nhập"
            rules={[{ required: true, message: 'Vui lòng nhập tên đăng nhập' }]}
          >
            <Input placeholder="nguyenvana" />
          </Form.Item>
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
          >
            <Input.Password placeholder="Mật khẩu" />
          </Form.Item>
          <Form.Item
            name="subjectId"
            label="Môn giảng dạy"
            rules={[{ required: true, message: 'Vui lòng chọn môn học' }]}
          >
            <Select
              showSearch
              placeholder="Chọn môn học"
              optionFilterProp="label"
              options={subjects.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="phone" label="SĐT">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="school" label="Trường đang dạy">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      {/* Quick Create Student Modal */}
      <Modal
        title="Tạo học sinh mới"
        open={studentModalOpen}
        onOk={handleCreateStudent}
        onCancel={() => setStudentModalOpen(false)}
        confirmLoading={loading}
        okText="Tạo và thêm vào lớp"
        cancelText="Hủy"
        destroyOnHidden
      >
        <Form form={studentForm} layout="vertical">
          <Form.Item
            name="name"
            label="Họ và tên"
            rules={[{ required: true, message: 'Vui lòng nhập họ và tên' }]}
          >
            <Input placeholder="Nguyễn Khánh Băng" />
          </Form.Item>
          <Form.Item name="username" label="Tên đăng nhập">
            <Input placeholder="Để trống để tự tạo (theo SĐT hoặc lớp+tên)" />
          </Form.Item>
          <Form.Item name="password" label="Mật khẩu">
            <Input.Password placeholder="Để trống để tự tạo giống tên đăng nhập" />
          </Form.Item>
          <Form.Item
            name="grade"
            label="Lớp (Grade)"
            rules={[{ required: true, message: 'Vui lòng chọn lớp' }]}
          >
            <Select
              showSearch
              options={gradesData.map((g) => ({ value: g, label: g }))}
            />
          </Form.Item>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="phone" label="SĐT cá nhân">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="parentPhone" label="SĐT phụ huynh">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Form.Item name="school" label="Trường đang học">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
            <Form.Item name="address" label="Địa chỉ">
              <Input placeholder="Chưa rõ" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default ClassManager;
