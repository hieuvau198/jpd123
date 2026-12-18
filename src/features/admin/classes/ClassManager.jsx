import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Tabs,
  Typography,
  Tag,
  Form,
  Select,
  DatePicker,
  Input,
  Empty,
  Space,
  message,
} from 'antd';
import {
  ArrowLeft,
  Layers,
  Plus,
  Users,
  RotateCcw,
  Search,
  FolderPlus,
  SlidersHorizontal,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  getAllClasses,
  saveClass,
  deleteClass,
  assignClassesToCourse,
} from '@/shared/services/classService';
import {
  getAllCourses,
  saveCourse,
  deleteCourse,
} from '@/shared/services/courseService';
import { getAllSubjects } from '@/shared/services/subjectService';
import { getAllUsers, createUser } from '@/shared/services/userService';
import { getAllDefaultSlots, getAllSlots } from '@/shared/services/slotService';
import { getAllPaymentMethods } from '@/shared/services/paymentMethodService';
import { getAllSlotRequests } from '@/shared/services/slotRequestService';
import { getRoadmapCatalog } from '@/features/roadmaps/services/roadmapService';
import { formatCurrency } from '@/shared/utils/currencyUtils';
import {
  CLASS_STATUS_CONFIG,
  CLASS_STATUS_OPTIONS,
  CLASS_GRADE_OPTIONS,
  mapClassGradeToStudentGrade,
} from './classUtils';
import {
  COURSE_STATUS_CONFIG,
  COURSE_STATUS_OPTIONS,
  compareNaturalVi,
  computeClassTuitionStats,
  computeCourseAnalytics,
  sortClassesChronologically,
  suggestNextClassDefaults,
} from './courseUtils';
import CourseDetailView from './CourseDetailView';
import CreateCourseModal from './CreateCourseModal';
import AssignClassesToCourseModal from './AssignClassesToCourseModal';
import ClassDetailPanel from './ClassDetailPanel';
import CreateClassModal from './CreateClassModal';
import SubjectsTab from './SubjectsTab';
import TeachersTab from './TeachersTab';
import QuickCreateStudentModal from './QuickCreateStudentModal';
import ClassesToolsDrawer, { countOverdueOldMonthClasses } from './ClassesToolsDrawer';
import AdminResponsiveTable from '@/features/admin/shared/AdminResponsiveTable';

const { Title, Text } = Typography;

const UNASSIGNED_COURSE_FILTER = '__unassigned__';

const ClassManager = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('courses');
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [defaultSlots, setDefaultSlots] = useState([]);
  const [allSlots, setAllSlots] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [slotRequests, setSlotRequests] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [loading, setLoading] = useState(false);

  // Course list filters
  const [courseSearchText, setCourseSearchText] = useState('');
  const [courseFilterTeacherId, setCourseFilterTeacherId] = useState(undefined);
  const [courseFilterSubjectId, setCourseFilterSubjectId] = useState(undefined);
  const [courseFilterGrade, setCourseFilterGrade] = useState(undefined);
  const [courseFilterStatus, setCourseFilterStatus] = useState(undefined);

  // Selected course (for CourseDetailView)
  const [selectedCourse, setSelectedCourse] = useState(null);

  // All-classes tab filters
  const [filterMonth, setFilterMonth] = useState(() => dayjs());
  const [filterCourseId, setFilterCourseId] = useState(undefined);
  const [filterTeacherId, setFilterTeacherId] = useState(undefined);
  const [filterSubjectId, setFilterSubjectId] = useState(undefined);
  const [filterGrade, setFilterGrade] = useState(undefined);
  const [filterStatus, setFilterStatus] = useState(undefined);

  // Selected class (shared between CourseDetailView drill-down and All-classes tab)
  const [selectedClass, setSelectedClass] = useState(null);
  const [detailTab, setDetailTab] = useState('info');
  const [detailForm] = Form.useForm();

  // Modals
  const [createCourseModalOpen, setCreateCourseModalOpen] = useState(false);
  const [createCourseForm] = Form.useForm();

  const [assignModalCourse, setAssignModalCourse] = useState(null);

  const [createClassModalOpen, setCreateClassModalOpen] = useState(false);
  const [createClassLockedCourse, setCreateClassLockedCourse] = useState(null);
  const [createClassCarriedFrom, setCreateClassCarriedFrom] = useState('');
  const [createClassForm] = Form.useForm();

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [studentModalTarget, setStudentModalTarget] = useState('create');
  const [studentModalClass, setStudentModalClass] = useState(null);
  const [studentForm] = Form.useForm();
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false);

  const overdueOldMonthCount = useMemo(
    () => countOverdueOldMonthClasses(classes),
    [classes]
  );

  const fetchData = async () => {
    setLoading(true);
    try {
      const [
        coursesList,
        classesList,
        subjectsList,
        usersList,
        dSlots,
        sList,
        methodsList,
        requestsList,
        roadmapsList,
      ] = await Promise.all([
        getAllCourses(),
        getAllClasses(),
        getAllSubjects(),
        getAllUsers(),
        getAllDefaultSlots(true),
        getAllSlots(true),
        getAllPaymentMethods(),
        getAllSlotRequests(),
        getRoadmapCatalog().catch(() => []),
      ]);

      setCourses(coursesList);
      setClasses(classesList);
      setSubjects(subjectsList);
      setUsers(usersList);
      setDefaultSlots(dSlots);
      setAllSlots(sList);
      setPaymentMethods(methodsList);
      setSlotRequests(requestsList);
      setRoadmaps(roadmapsList || []);

      setSelectedCourse((prev) =>
        prev ? coursesList.find((c) => c.id === prev.id) || null : null
      );
      setSelectedClass((prev) =>
        prev ? classesList.find((c) => c.id === prev.id) || null : null
      );
    } catch {
      message.error('Không thể tải dữ liệu khóa học và lớp học');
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
  const studentsMap = useMemo(() => {
    const map = {};
    users.forEach((u) => {
      if (u.id) map[u.id] = u;
      if (u.username && !map[u.username]) map[u.username] = u;
    });
    return map;
  }, [users]);
  const coursesMap = useMemo(
    () => Object.fromEntries(courses.map((c) => [c.id, c])),
    [courses]
  );

  // Group classes by courseId & find unassigned legacy classes
  const classesByCourseId = useMemo(() => {
    const map = {};
    classes.forEach((cls) => {
      if (cls.courseId && coursesMap[cls.courseId]) {
        if (!map[cls.courseId]) map[cls.courseId] = [];
        map[cls.courseId].push(cls);
      }
    });
    return map;
  }, [classes, coursesMap]);

  const unassignedClasses = useMemo(
    () =>
      sortClassesChronologically(
        classes.filter((cls) => !cls.courseId || !coursesMap[cls.courseId])
      ),
    [classes, coursesMap]
  );

  // Enrich courses with computed duration, student roster & revenue summaries
  const enrichedCourses = useMemo(
    () =>
      courses.map((course) => {
        const courseClasses = classesByCourseId[course.id] || [];
        const analytics = computeCourseAnalytics(course, courseClasses, studentsMap);
        return {
          ...course,
          courseClasses,
          analytics,
        };
      }),
    [courses, classesByCourseId, studentsMap]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearchText.trim().toLowerCase();
    return enrichedCourses
      .filter((course) => {
        if (q) {
          const nameMatch = (course.name || '').toLowerCase().includes(q);
          const descMatch = (course.description || '').toLowerCase().includes(q);
          if (!nameMatch && !descMatch) return false;
        }
        if (courseFilterTeacherId && course.teacherId !== courseFilterTeacherId) return false;
        if (courseFilterSubjectId && course.subjectId !== courseFilterSubjectId) return false;
        if (courseFilterGrade && (course.grade || 'Tự do') !== courseFilterGrade) return false;
        if (courseFilterStatus && (course.status || 'teaching') !== courseFilterStatus) return false;
        return true;
      })
      .sort((a, b) => compareNaturalVi(a.name, b.name));
  }, [
    enrichedCourses,
    courseSearchText,
    courseFilterTeacherId,
    courseFilterSubjectId,
    courseFilterGrade,
    courseFilterStatus,
  ]);

  const filteredClasses = useMemo(
    () =>
      classes
        .filter((cls) => {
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
          if (filterCourseId === UNASSIGNED_COURSE_FILTER) {
            if (cls.courseId && coursesMap[cls.courseId]) return false;
          } else if (filterCourseId && cls.courseId !== filterCourseId) {
            return false;
          }
          if (filterTeacherId && cls.teacherId !== filterTeacherId) return false;
          if (filterSubjectId && cls.subjectId !== filterSubjectId) return false;
          if (filterGrade && (cls.grade || 'Tự do') !== filterGrade) return false;
          if (filterStatus && (cls.status || 'upcoming') !== filterStatus) return false;
          return true;
        })
        .sort((a, b) => compareNaturalVi(a.name, b.name)),
    [
      classes,
      coursesMap,
      filterMonth,
      filterCourseId,
      filterTeacherId,
      filterSubjectId,
      filterGrade,
      filterStatus,
    ]
  );

  const handleResetCourseFilters = () => {
    setCourseSearchText('');
    setCourseFilterTeacherId(undefined);
    setCourseFilterSubjectId(undefined);
    setCourseFilterGrade(undefined);
    setCourseFilterStatus(undefined);
  };

  const handleResetClassFilters = () => {
    setFilterMonth(dayjs());
    setFilterCourseId(undefined);
    setFilterTeacherId(undefined);
    setFilterSubjectId(undefined);
    setFilterGrade(undefined);
    setFilterStatus(undefined);
  };

  // --- Course Actions ---
  const openCreateCourseModal = () => {
    createCourseForm.resetFields();
    const now = dayjs();
    createCourseForm.setFieldsValue({
      grade: 'Tự do',
      status: 'teaching',
      defaultTuition: 0,
      isPublicSchedule: true,
      dateRange: [now.startOf('year'), now.endOf('year')],
      initialClassIds: [],
    });
    setCreateCourseModalOpen(true);
  };

  const handleCreateCourse = async () => {
    try {
      const values = await createCourseForm.validateFields();
      setLoading(true);
      const payload = {
        name: values.name,
        description: values.description || '',
        grade: values.grade || 'Tự do',
        status: values.status || 'teaching',
        defaultTuition: values.defaultTuition ?? 0,
        subjectId: values.subjectId || '',
        teacherId: values.teacherId || '',
        startDate: values.dateRange?.[0] ? values.dateRange[0].format('YYYY-MM-DD') : '',
        endDate: values.dateRange?.[1] ? values.dateRange[1].format('YYYY-MM-DD') : '',
        isPublicSchedule: values.isPublicSchedule !== false,
        roadmapIds: Array.isArray(values.roadmapIds) ? values.roadmapIds : [],
      };
      const res = await saveCourse(payload);
      const initialIds = Array.isArray(values.initialClassIds) ? values.initialClassIds : [];
      if (res?.id && initialIds.length > 0) {
        await assignClassesToCourse(initialIds, res.id);
      }
      message.success(
        initialIds.length > 0
          ? `Đã tạo khóa học mới và gắn ${initialIds.length} lớp học`
          : 'Đã tạo khóa học mới'
      );
      setCreateCourseModalOpen(false);
      await fetchData();
      if (res?.id) {
        setSelectedCourse({ id: res.id, ...payload });
        setSelectedClass(null);
      }
    } catch (error) {
      if (!error?.errorFields) message.error('Không thể tạo khóa học');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCourse = async (courseId, values) => {
    setLoading(true);
    try {
      await saveCourse({
        id: courseId,
        name: values.name,
        description: values.description || '',
        grade: values.grade || 'Tự do',
        status: values.status || 'teaching',
        defaultTuition: values.defaultTuition ?? 0,
        subjectId: values.subjectId || '',
        teacherId: values.teacherId || '',
        startDate: values.dateRange?.[0] ? values.dateRange[0].format('YYYY-MM-DD') : '',
        endDate: values.dateRange?.[1] ? values.dateRange[1].format('YYYY-MM-DD') : '',
        isPublicSchedule: values.isPublicSchedule !== false,
        roadmapIds: Array.isArray(values.roadmapIds) ? values.roadmapIds : [],
      });
      message.success('Đã lưu thông tin khóa học');
      await fetchData();
    } catch {
      message.error('Không thể lưu thông tin khóa học');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCourse = async (courseId) => {
    setLoading(true);
    try {
      const childIds = (classesByCourseId[courseId] || []).map((c) => c.id);
      if (childIds.length > 0) {
        await assignClassesToCourse(childIds, '');
      }
      await deleteCourse(courseId);
      message.success(
        childIds.length > 0
          ? `Đã xóa khóa học (đã giữ nguyên và tách ${childIds.length} lớp con)`
          : 'Đã xóa khóa học'
      );
      setSelectedCourse(null);
      setSelectedClass(null);
      await fetchData();
    } catch {
      message.error('Không thể xóa khóa học');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignClassesToCourse = async (classIds) => {
    if (!assignModalCourse?.id || !Array.isArray(classIds) || classIds.length === 0) return;
    setLoading(true);
    try {
      await assignClassesToCourse(classIds, assignModalCourse.id);
      message.success(`Đã gắn ${classIds.length} lớp học vào khóa "${assignModalCourse.name}"`);
      setAssignModalCourse(null);
      await fetchData();
    } catch {
      message.error('Không thể gắn lớp học vào khóa học');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlinkClassFromCourse = async (classId) => {
    if (!classId) return;
    setLoading(true);
    try {
      await assignClassesToCourse([classId], '');
      message.success('Đã tách lớp khỏi khóa học (dữ liệu lớp vẫn được giữ nguyên)');
      if (selectedClass?.id === classId) {
        setSelectedClass(null);
      }
      await fetchData();
    } catch {
      message.error('Không thể tách lớp khỏi khóa học');
    } finally {
      setLoading(false);
    }
  };

  // --- Class Actions ---
  const openCreateClassModal = () => {
    setCreateClassLockedCourse(null);
    setCreateClassCarriedFrom('');
    createClassForm.resetFields();
    createClassForm.setFieldsValue({
      courseId:
        filterCourseId && filterCourseId !== UNASSIGNED_COURSE_FILTER
          ? filterCourseId
          : undefined,
      grade: 'Tự do',
      status: 'upcoming',
      defaultTuition: 0,
      studentIds: [],
      isPublicSchedule: true,
    });
    setCreateClassModalOpen(true);
  };

  const openCreateClassForCourse = (course, explicitMonthDayjs = null) => {
    if (!course) return;
    const sorted = sortClassesChronologically(classesByCourseId[course.id] || []);
    const defaults = suggestNextClassDefaults(course, sorted, studentsMap, explicitMonthDayjs);
    setCreateClassLockedCourse(course);
    setCreateClassCarriedFrom(defaults.carriedFromClassName || '');
    createClassForm.resetFields();
    createClassForm.setFieldsValue({
      courseId: course.id,
      name: defaults.name,
      grade: defaults.grade,
      status: defaults.status,
      defaultTuition: defaults.defaultTuition,
      subjectId: defaults.subjectId || undefined,
      teacherId: defaults.teacherId || undefined,
      isPublicSchedule: defaults.isPublicSchedule,
      dateRange: defaults.dateRange,
      studentIds: defaults.studentIds,
    });
    setCreateClassModalOpen(true);
  };

  const handleCreateClass = async () => {
    try {
      const values = await createClassForm.validateFields();
      setLoading(true);
      const effectiveCourseId = createClassLockedCourse?.id || values.courseId || '';
      const payload = {
        courseId: effectiveCourseId,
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
      if (res?.id && !selectedCourse) {
        setDetailTab('info');
        setSelectedClass({ id: res.id, tuitionRecords: {}, ...payload });
      }
    } catch (error) {
      if (!error?.errorFields) message.error('Không thể tạo lớp học');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDetailClass = async (targetClass = selectedClass) => {
    if (!targetClass) return;
    try {
      const values = await detailForm.validateFields();
      setLoading(true);
      const nextCourseId = values.courseId || '';
      await saveClass({
        id: targetClass.id,
        courseId: nextCourseId,
        name: values.name,
        grade: values.grade || 'Tự do',
        status: values.status || 'upcoming',
        defaultTuition: values.defaultTuition ?? 0,
        tuitionRecords: targetClass.tuitionRecords || {},
        fixedSchedules: targetClass.fixedSchedules || [],
        subjectId: values.subjectId || '',
        teacherId: values.teacherId || '',
        studentIds: targetClass.studentIds || [],
        startDate: values.dateRange?.[0] ? values.dateRange[0].format('YYYY-MM-DD') : '',
        endDate: values.dateRange?.[1] ? values.dateRange[1].format('YYYY-MM-DD') : '',
        isPublicSchedule: values.isPublicSchedule !== false,
      });
      message.success('Đã lưu thông tin lớp học');
      if (selectedCourse && nextCourseId !== selectedCourse.id) {
        setSelectedClass(null);
      }
      await fetchData();
    } catch (error) {
      if (!error?.errorFields) message.error('Không thể lưu lớp học');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSelectedClass = async (targetClass = selectedClass) => {
    if (!targetClass) return;
    setLoading(true);
    try {
      await deleteClass(targetClass.id);
      message.success('Đã xóa lớp học');
      if (selectedClass?.id === targetClass.id) {
        setSelectedClass(null);
      }
      await fetchData();
    } catch {
      message.error('Không thể xóa lớp học');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyStudentsFromPrevious = async (targetClass, studentIds = [], sourceName = '') => {
    if (!targetClass || !Array.isArray(studentIds) || studentIds.length === 0) return;
    try {
      const mergedIds = [...new Set([...(targetClass.studentIds || []), ...studentIds])];
      await saveClass({
        ...targetClass,
        studentIds: mergedIds,
      });
      message.success(
        sourceName
          ? `Đã chuyển ${studentIds.length} học sinh từ "${sourceName}" vào "${targetClass.name}"`
          : `Đã chuyển ${studentIds.length} học sinh vào lớp`
      );
      await fetchData();
    } catch {
      message.error('Không thể chuyển danh sách học sinh');
    }
  };

  const openQuickStudentModal = (target, targetClass = selectedClass) => {
    setStudentModalTarget(target);
    setStudentModalClass(target === 'detail' ? targetClass || null : null);
    const activeGrade =
      target === 'detail'
        ? targetClass?.grade || detailForm.getFieldValue('grade')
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
        const destClass = studentModalClass || selectedClass;
        if (studentModalTarget === 'detail' && destClass) {
          const updatedIds = [...new Set([...(destClass.studentIds || []), res.id])];
          await saveClass({ ...destClass, studentIds: updatedIds });
          await fetchData();
        } else {
          const currentIds = createClassForm.getFieldValue('studentIds') || [];
          if (!currentIds.includes(res.id)) {
            createClassForm.setFieldValue('studentIds', [...currentIds, res.id]);
          }
        }
      }
      setStudentModalClass(null);
    } catch (error) {
      if (!error?.errorFields) {
        message.error(error?.message || 'Không thể tạo tài khoản học sinh');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleJumpToUnassignedClasses = () => {
    setSelectedCourse(null);
    setSelectedClass(null);
    setFilterMonth(null);
    setFilterCourseId(UNASSIGNED_COURSE_FILTER);
    setActiveTab('classes');
  };

  const courseColumns = [
    {
      title: 'Khóa học',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => {
        const isNonDefaultStatus = record.status && record.status !== 'teaching';
        const st = COURSE_STATUS_CONFIG[record.status];
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            <Text strong>{name}</Text>
            {isNonDefaultStatus && st && (
              <Tag color={st.color} style={{ margin: 0, fontSize: 11 }}>
                {st.label}
              </Tag>
            )}
          </div>
        );
      },
    },
    {
      title: 'Giáo viên',
      dataIndex: 'teacherId',
      key: 'teacherId',
      width: 170,
      render: (teacherId) => {
        const t = teachersMap[teacherId];
        return t ? (
          <Text>{t.name || t.username}</Text>
        ) : (
          <Text type="secondary">Chưa rõ GV</Text>
        );
      },
    },
    {
      title: 'Học sinh',
      key: 'students',
      width: 110,
      align: 'center',
      render: (_, record) => {
        const { totals } = record.analytics;
        return (
          <Tag color="blue" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Users size={11} /> {totals.activeCourseStudentCount} HS
          </Tag>
        );
      },
    },
    {
      title: 'Học phí',
      key: 'revenue',
      align: 'right',
      width: 175,
      render: (_, record) => {
        const { totals } = record.analytics;
        return (
          <div>
            <Text strong style={{ color: '#389e0d' }}>
              {formatCurrency(totals.totalCollected)}
            </Text>
            {totals.totalUnpaid > 0 && (
              <div style={{ fontSize: 11, color: '#d48806' }}>
                Chưa thu: {formatCurrency(totals.totalUnpaid)}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const courseMobileColumns = [
    {
      title: 'Khóa học',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => {
        const t = teachersMap[record.teacherId];
        const { totals } = record.analytics;
        const isNonDefaultStatus = record.status && record.status !== 'teaching';
        const st = COURSE_STATUS_CONFIG[record.status];
        const subMeta = [
          t ? t.name || t.username : null,
          `${totals.activeCourseStudentCount} HS`,
        ]
          .filter(Boolean)
          .join(' • ');
        return (
          <div className="min-w-0">
            <div className="flex items-center gap-1 flex-wrap">
              <Text strong style={{ fontSize: 13 }}>
                {name}
              </Text>
              {isNonDefaultStatus && st && (
                <Tag color={st.color} style={{ margin: 0, fontSize: 10, lineHeight: '16px' }}>
                  {st.label}
                </Tag>
              )}
            </div>
            <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>{subMeta}</div>
          </div>
        );
      },
    },
    {
      title: 'Học phí',
      key: 'revenue',
      align: 'right',
      width: 122,
      render: (_, record) => {
        const { totals } = record.analytics;
        return (
          <div style={{ lineHeight: 1.35 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#389e0d' }}>
              {formatCurrency(totals.totalCollected)}
            </div>
            {totals.totalUnpaid > 0 && (
              <div style={{ fontSize: 11, color: '#d48806' }}>
                Chưa: {formatCurrency(totals.totalUnpaid)}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const classColumns = [
    {
      title: 'Tên lớp học',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <div>
          <Text strong>{name}</Text>
          {record.startDate && (
            <div style={{ fontSize: 11, color: '#8c8c8c' }}>
              {dayjs(record.startDate).format('DD/MM/YYYY')}
              {record.endDate ? ` – ${dayjs(record.endDate).format('DD/MM/YYYY')}` : ''}
            </div>
          )}
        </div>
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 115,
      render: (status) => {
        const st = CLASS_STATUS_CONFIG[status] || CLASS_STATUS_CONFIG.upcoming;
        return <Tag color={st.color}>{st.label}</Tag>;
      },
    },
    {
      title: 'Giáo viên',
      dataIndex: 'teacherId',
      key: 'teacherId',
      width: 155,
      render: (teacherId) => {
        const t = teachersMap[teacherId];
        return t ? (
          <Text>{t.name || t.username}</Text>
        ) : (
          <Text type="secondary">Chưa rõ GV</Text>
        );
      },
    },
    {
      title: 'Học sinh',
      dataIndex: 'studentIds',
      key: 'studentIds',
      width: 95,
      align: 'center',
      render: (studentIds = []) => (
        <Tag color="blue" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Users size={11} /> {studentIds.length} HS
        </Tag>
      ),
    },
    {
      title: 'Học phí',
      key: 'tuition',
      align: 'right',
      width: 165,
      render: (_, record) => {
        const stats = computeClassTuitionStats(record);
        return (
          <div>
            <Text strong style={{ color: '#389e0d' }}>
              {formatCurrency(stats.collectedAmount)}
            </Text>
            {stats.unpaidAmount > 0 && (
              <div style={{ fontSize: 11, color: '#d48806' }}>
                Chưa thu: {formatCurrency(stats.unpaidAmount)}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const classMobileColumns = [
    {
      title: 'Lớp học',
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => {
        const t = teachersMap[record.teacherId];
        const count = Array.isArray(record.studentIds) ? record.studentIds.length : 0;
        const subMeta = [t ? t.name || t.username : null, `${count} HS`]
          .filter(Boolean)
          .join(' • ');
        return (
          <div className="min-w-0">
            <Text strong style={{ fontSize: 13 }}>
              {name}
            </Text>
            <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 2 }}>{subMeta}</div>
          </div>
        );
      },
    },
    {
      title: 'Học phí',
      key: 'tuition',
      align: 'right',
      width: 122,
      render: (_, record) => {
        const stats = computeClassTuitionStats(record);
        if (stats.totalStudents === 0 && stats.collectedAmount === 0 && stats.unpaidAmount === 0) {
          const st = CLASS_STATUS_CONFIG[record.status] || CLASS_STATUS_CONFIG.upcoming;
          return (
            <Tag color={st.color} style={{ margin: 0, fontSize: 11 }}>
              {st.label}
            </Tag>
          );
        }
        return (
          <div style={{ lineHeight: 1.35 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#389e0d' }}>
              {formatCurrency(stats.collectedAmount)}
            </div>
            {stats.unpaidAmount > 0 && (
              <div style={{ fontSize: 11, color: '#d48806' }}>
                Chưa: {formatCurrency(stats.unpaidAmount)}
              </div>
            )}
          </div>
        );
      },
    },
  ];

  const handleTabChange = (nextKey) => {
    setActiveTab(nextKey);
    if (nextKey === 'classes') {
      setSelectedCourse(null);
    }
    if (nextKey === 'courses') {
      setSelectedClass(null);
    }
  };

  return (
    <div className="w-full min-h-screen bg-white px-3 pb-6 pt-14 sm:px-6 md:pt-5">
      <div className="flex flex-wrap items-center mb-4 gap-3 md:ml-[108px]">
        <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
          Admin
        </Button>
        <Title
          level={3}
          style={{
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 'clamp(18px, 4.5vw, 24px)',
          }}
        >
          <Layers size={22} color="#fa8c16" className="shrink-0" /> Khóa học
        </Title>
      </div>

      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={[
          { key: 'courses', label: `Khóa học (${courses.length})` },
          { key: 'classes', label: `Tất cả lớp học (${classes.length})` },
          { key: 'subjects', label: 'Môn học' },
          { key: 'teachers', label: 'Giáo viên' },
        ]}
        style={{ marginBottom: 16 }}
      />

      {activeTab === 'courses' && (
        <div>
          {selectedCourse ? (
            <CourseDetailView
              key={selectedCourse.id}
              course={selectedCourse}
              courses={courses}
              courseClasses={classesByCourseId[selectedCourse.id] || []}
              subjects={subjects}
              teachers={teachers}
              students={students}
              roadmaps={roadmaps}
              receivers={receivers}
              subjectsMap={subjectsMap}
              teachersMap={teachersMap}
              studentsMap={studentsMap}
              defaultSlots={defaultSlots}
              allSlots={allSlots}
              paymentMethods={paymentMethods}
              slotRequests={slotRequests}
              loading={loading}
              classDetailTab={detailTab}
              onClassDetailTabChange={setDetailTab}
              classDetailForm={detailForm}
              onSaveClass={handleSaveDetailClass}
              onDeleteClass={handleDeleteSelectedClass}
              onQuickCreateStudentForClass={(cls) => openQuickStudentModal('detail', cls)}
              onCopyStudentsFromPrevious={handleCopyStudentsFromPrevious}
              onOpenCreateClassForCourse={openCreateClassForCourse}
              onOpenAssignClassesModal={(c) => setAssignModalCourse(c)}
              onUnlinkClassFromCourse={handleUnlinkClassFromCourse}
              onSaveCourse={handleSaveCourse}
              onDeleteCourse={handleDeleteCourse}
              onBack={() => {
                setSelectedClass(null);
                setSelectedCourse(null);
              }}
              onRefresh={fetchData}
            />
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3.5">
                <Space wrap>
                  <Button type="primary" icon={<Plus size={15} />} onClick={openCreateCourseModal}>
                    Thêm khóa học
                  </Button>
                  <Button icon={<Plus size={15} />} onClick={openCreateClassModal}>
                    Thêm lớp học lẻ
                  </Button>
                </Space>
              </div>

              {unassignedClasses.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 mb-3.5 bg-[#fffbe6] border border-[#ffe58f] rounded-lg">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Tag color="warning" style={{ margin: 0 }}>
                      {unassignedClasses.length} lớp chưa gắn khóa học
                    </Tag>
                    <Text style={{ fontSize: 13 }}>
                      Các lớp học cũ vẫn hoạt động bình thường. Bạn có thể gom chúng vào khóa học mới hoặc gắn vào khóa học có sẵn.
                    </Text>
                  </div>
                  <Space size="small" wrap>
                    <Button
                      size="small"
                      type="primary"
                      icon={<FolderPlus size={13} />}
                      onClick={openCreateCourseModal}
                    >
                      Tạo khóa từ lớp cũ
                    </Button>
                    <Button size="small" onClick={handleJumpToUnassignedClasses}>
                      Xem danh sách lớp chưa gắn
                    </Button>
                  </Space>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 p-2.5 sm:px-3.5 mb-3.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
                <Input
                  allowClear
                  prefix={<Search size={14} color="#8c8c8c" />}
                  placeholder="Tìm tên khóa học..."
                  value={courseSearchText}
                  onChange={(e) => setCourseSearchText(e.target.value)}
                  className="w-full sm:w-[200px]"
                />
                <Select
                  allowClear
                  showSearch
                  placeholder="Giáo viên"
                  value={courseFilterTeacherId}
                  onChange={setCourseFilterTeacherId}
                  optionFilterProp="label"
                  options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
                  className="w-full sm:w-auto sm:min-w-[160px]"
                />
                <Select
                  allowClear
                  showSearch
                  placeholder="Môn học"
                  value={courseFilterSubjectId}
                  onChange={setCourseFilterSubjectId}
                  optionFilterProp="label"
                  options={subjects.map((s) => ({ value: s.id, label: s.name }))}
                  className="w-full sm:w-auto sm:min-w-[150px]"
                />
                <Select
                  allowClear
                  placeholder="Khối"
                  value={courseFilterGrade}
                  onChange={setCourseFilterGrade}
                  options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
                  className="w-full sm:w-auto sm:min-w-[120px]"
                />
                <Select
                  allowClear
                  placeholder="Trạng thái"
                  value={courseFilterStatus}
                  onChange={setCourseFilterStatus}
                  options={COURSE_STATUS_OPTIONS}
                  className="w-full sm:w-auto sm:min-w-[145px]"
                />
                <Button
                  type="link"
                  size="small"
                  icon={<RotateCcw size={13} />}
                  onClick={handleResetCourseFilters}
                  style={{ padding: '0 4px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  Mặc định
                </Button>
              </div>

              {filteredCourses.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={
                    courses.length === 0
                      ? 'Chưa có khóa học nào. Hãy tạo khóa học đầu tiên (có thể gom các lớp học cũ vào cùng một khóa).'
                      : 'Không có khóa học nào phù hợp với bộ lọc.'
                  }
                >
                  {courses.length === 0 && (
                    <Button type="primary" icon={<Plus size={14} />} onClick={openCreateCourseModal}>
                      Tạo khóa học đầu tiên
                    </Button>
                  )}
                </Empty>
              ) : (
                <AdminResponsiveTable
                  dataSource={filteredCourses}
                  columns={courseColumns}
                  mobileColumns={courseMobileColumns}
                  rowKey="id"
                  loading={loading}
                  pagination={{ pageSize: 10, size: 'small' }}
                  scroll={{ x: 'max-content' }}
                  onRow={(record) => ({
                    onClick: () => {
                      setSelectedClass(null);
                      setDetailTab('students');
                      setSelectedCourse(record);
                    },
                    style: { cursor: 'pointer' },
                  })}
                />
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'classes' && (
        <div>
          <div className="flex flex-wrap items-center gap-2.5 mb-3.5">
            <Button type="primary" icon={<Plus size={15} />} onClick={openCreateClassModal}>
              Thêm lớp học
            </Button>
            <Badge count={overdueOldMonthCount} overflowCount={99}>
              <Button
                icon={<SlidersHorizontal size={15} />}
                onClick={() => setToolsDrawerOpen(true)}
              >
                Tùy chỉnh
              </Button>
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 p-2.5 sm:px-3.5 mb-3.5 bg-[#fafafa] border border-[#f0f0f0] rounded-lg">
            <DatePicker
              picker="month"
              value={filterMonth}
              onChange={setFilterMonth}
              format="MM/YYYY"
              placeholder="Tất cả tháng"
              allowClear
              className="w-full sm:w-[140px]"
            />
            <Select
              allowClear
              showSearch
              placeholder="Khóa học"
              value={filterCourseId}
              onChange={setFilterCourseId}
              optionFilterProp="label"
              options={[
                { value: UNASSIGNED_COURSE_FILTER, label: 'Chưa gắn khóa học' },
                ...courses.map((c) => ({ value: c.id, label: c.name })),
              ]}
              className="w-full sm:w-auto sm:min-w-[175px]"
            />
            <Select
              allowClear
              showSearch
              placeholder="Giáo viên"
              value={filterTeacherId}
              onChange={setFilterTeacherId}
              optionFilterProp="label"
              options={teachers.map((t) => ({ value: t.id, label: t.name || t.username }))}
              className="w-full sm:w-auto sm:min-w-[160px]"
            />
            <Select
              allowClear
              showSearch
              placeholder="Môn học"
              value={filterSubjectId}
              onChange={setFilterSubjectId}
              optionFilterProp="label"
              options={subjects.map((s) => ({ value: s.id, label: s.name }))}
              className="w-full sm:w-auto sm:min-w-[150px]"
            />
            <Select
              allowClear
              placeholder="Khối"
              value={filterGrade}
              onChange={setFilterGrade}
              options={CLASS_GRADE_OPTIONS.map((g) => ({ value: g, label: g }))}
              className="w-full sm:w-auto sm:min-w-[120px]"
            />
            <Select
              allowClear
              placeholder="Trạng thái"
              value={filterStatus}
              onChange={setFilterStatus}
              options={CLASS_STATUS_OPTIONS}
              className="w-full sm:w-auto sm:min-w-[135px]"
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
            className={`grid gap-4 items-start ${
              selectedClass ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <div className="min-w-0">
              <AdminResponsiveTable
                dataSource={filteredClasses}
                columns={classColumns}
                mobileColumns={classMobileColumns}
                rowKey="id"
                loading={loading}
                pagination={{ pageSize: 10, size: 'small' }}
                scroll={{ x: 'max-content' }}
                onRow={(record) => ({
                  onClick: () => setSelectedClass(record),
                  style: {
                    cursor: 'pointer',
                    background: selectedClass?.id === record.id ? '#e6f4ff' : undefined,
                  },
                })}
              />
            </div>

            <div className="min-w-0">
              <ClassDetailPanel
                selectedClass={selectedClass}
                courses={courses}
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
                onSave={() => handleSaveDetailClass(selectedClass)}
                onDelete={() => handleDeleteSelectedClass(selectedClass)}
                onClose={() => setSelectedClass(null)}
                onRefresh={fetchData}
                onQuickCreateStudent={() => openQuickStudentModal('detail', selectedClass)}
              />
            </div>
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
          courses={courses}
          classes={classes}
          subjects={subjects}
          subjectsMap={subjectsMap}
          loading={loading}
          onRefresh={fetchData}
        />
      )}

      <CreateCourseModal
        open={createCourseModalOpen}
        form={createCourseForm}
        subjects={subjects}
        teachers={teachers}
        roadmaps={roadmaps}
        unassignedClasses={unassignedClasses}
        loading={loading}
        onOk={handleCreateCourse}
        onCancel={() => setCreateCourseModalOpen(false)}
      />

      <AssignClassesToCourseModal
        open={Boolean(assignModalCourse)}
        course={assignModalCourse}
        allClasses={classes}
        coursesMap={coursesMap}
        loading={loading}
        onOk={handleAssignClassesToCourse}
        onCancel={() => setAssignModalCourse(null)}
      />

      <CreateClassModal
        open={createClassModalOpen}
        form={createClassForm}
        courses={courses}
        lockedCourse={createClassLockedCourse}
        carriedFromClassName={createClassCarriedFrom}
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

      <ClassesToolsDrawer
        open={toolsDrawerOpen}
        onClose={() => setToolsDrawerOpen(false)}
        classes={classes}
        filteredClasses={filteredClasses}
        coursesMap={coursesMap}
        filterMonth={filterMonth}
        onSuccess={fetchData}
      />
    </div>
  );
};

export default ClassManager;
