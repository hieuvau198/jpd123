import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  Upload,
  Empty,
  Spin,
  message,
} from 'antd';
import {
  ArrowLeft,
  Plus,
  Edit2,
  Trash2,
  Users,
  Eye,
  Upload as UploadIcon,
  Download,
  Copy,
  Map,
  RefreshCw,
  Layers,
  CheckCircle2,
  Clock,
  Check,
  X,
  CheckCheck,
  UserPlus,
} from 'lucide-react';
import dayjs from 'dayjs';
import gradesData from '@/shared/data/grades.json';
import { getAllCourses } from '@/shared/services/courseService';
import { getAllUsers } from '@/shared/services/userService';
import { getCatalog } from '@/shared/services/catalogService';
import {
  getAllRoadmaps,
  saveRoadmap,
  deleteRoadmap,
  syncRoadmapAssignments,
  getAllRoadmapRequests,
  approveRoadmapRequests,
  rejectRoadmapRequests,
} from '@/features/roadmaps/services/roadmapService';
import {
  computeRoadmapStructureStats,
  normalizeRoadmap,
} from '@/features/roadmaps/utils/roadmapUtils';
import RoadmapTreeEditor from './RoadmapTreeEditor';

const { Title, Text } = Typography;

const REQUEST_STATUS_META = {
  pending: { label: 'Chờ duyệt', color: 'gold' },
  approved: { label: 'Đã duyệt', color: 'green' },
  rejected: { label: 'Từ chối', color: 'red' },
};

const formatRequestTime = (val) => {
  if (!val) return '';
  if (typeof val?.toDate === 'function') {
    return dayjs(val.toDate()).format('DD/MM/YYYY HH:mm');
  }
  const d = dayjs(val);
  return d.isValid() ? d.format('DD/MM/YYYY HH:mm') : '';
};

const RoadmapManager = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [roadmaps, setRoadmaps] = useState([]);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [requests, setRequests] = useState([]);
  const [catalogOptionsByType, setCatalogOptionsByType] = useState({});
  const [searchText, setSearchText] = useState('');

  // Top-level view switcher: 'roadmaps' | 'requests'
  const [activeView, setActiveView] = useState('roadmaps');
  const [requestStatusFilter, setRequestStatusFilter] = useState('pending');
  const [requestRoadmapFilter, setRequestRoadmapFilter] = useState(undefined);
  const [requestActionLoading, setRequestActionLoading] = useState(false);

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorTab, setEditorTab] = useState('general');
  const [editingRoadmapId, setEditingRoadmapId] = useState(null);
  const [treeNodes, setTreeNodes] = useState([]);
  const [rawJsonText, setRawJsonText] = useState('');
  const [form] = Form.useForm();

  // Assignment modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assigningRoadmap, setAssigningRoadmap] = useState(null);
  const [selectedCourseIds, setSelectedCourseIds] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [savingAssign, setSavingAssign] = useState(false);

  const currentAdminName = useMemo(() => {
    try {
      const session = JSON.parse(localStorage.getItem('userSession'));
      return session?.fullName || session?.username || 'Admin';
    } catch {
      return 'Admin';
    }
  }, []);

  const students = useMemo(
    () => users.filter((u) => (u.role || 'Student') === 'Student'),
    [users]
  );

  const usersById = useMemo(
    () => Object.fromEntries(users.map((u) => [u.id, u])),
    [users]
  );

  const roadmapsById = useMemo(
    () => Object.fromEntries(roadmaps.map((rm) => [rm.id, rm])),
    [roadmaps]
  );

  const fetchAll = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const [rmList, courseList, userList, reqList] = await Promise.all([
        getAllRoadmaps(force),
        getAllCourses(force),
        getAllUsers(),
        getAllRoadmapRequests(),
      ]);
      setRoadmaps(rmList || []);
      setCourses(courseList || []);
      setUsers(userList || []);
      setRequests(reqList || []);
    } catch {
      message.error('Không thể tải dữ liệu lộ trình');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  const loadCatalogsForPicker = useCallback(async () => {
    if (Object.keys(catalogOptionsByType).length > 0) return;
    const types = ['flashcards', 'quizzes', 'exams', 'readings', 'repairs', 'phonetics', 'speaks', 'documents'];
    const entries = await Promise.all(
      types.map(async (t) => {
        try {
          const items = await getCatalog(t);
          return [t, items || []];
        } catch {
          return [t, []];
        }
      })
    );
    setCatalogOptionsByType(Object.fromEntries(entries));
  }, [catalogOptionsByType]);

  // Compute assignment counts per roadmap
  const assignmentSummaryByRoadmap = useMemo(() => {
    const map = {};
    roadmaps.forEach((rm) => {
      map[rm.id] = { courses: [], students: [] };
    });
    courses.forEach((c) => {
      (c.roadmapIds || []).forEach((rid) => {
        if (map[rid]) map[rid].courses.push(c);
      });
    });
    students.forEach((s) => {
      (s.roadmapIds || []).forEach((rid) => {
        if (map[rid]) map[rid].students.push(s);
      });
    });
    return map;
  }, [roadmaps, courses, students]);

  const pendingCountByRoadmap = useMemo(() => {
    const map = {};
    requests.forEach((req) => {
      if (req.status === 'pending' && req.roadmapId) {
        map[req.roadmapId] = (map[req.roadmapId] || 0) + 1;
      }
    });
    return map;
  }, [requests]);

  const requestStatusCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    requests.forEach((r) => {
      if (r.status === 'pending') pending += 1;
      else if (r.status === 'approved') approved += 1;
      else if (r.status === 'rejected') rejected += 1;
    });
    return { pending, approved, rejected, total: requests.length };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (requestStatusFilter !== 'all' && req.status !== requestStatusFilter) return false;
      if (requestRoadmapFilter && req.roadmapId !== requestRoadmapFilter) return false;
      return true;
    });
  }, [requests, requestStatusFilter, requestRoadmapFilter]);

  const filteredPendingRequests = useMemo(
    () => filteredRequests.filter((r) => r.status === 'pending'),
    [filteredRequests]
  );

  const handleApproveRequests = async (targetList) => {
    if (!targetList || targetList.length === 0 || requestActionLoading) return;
    setRequestActionLoading(true);
    try {
      const res = await approveRoadmapRequests(targetList, currentAdminName);
      message.success(`Đã duyệt ${res.approvedCount} yêu cầu đăng ký lộ trình`);
      await fetchAll(true);
    } catch {
      message.error('Không thể duyệt yêu cầu đăng ký');
    } finally {
      setRequestActionLoading(false);
    }
  };

  const handleRejectRequests = async (targetList) => {
    if (!targetList || targetList.length === 0 || requestActionLoading) return;
    setRequestActionLoading(true);
    try {
      const res = await rejectRoadmapRequests(targetList, currentAdminName);
      message.info(`Đã từ chối ${res.rejectedCount} yêu cầu đăng ký`);
      await fetchAll(true);
    } catch {
      message.error('Không thể từ chối yêu cầu đăng ký');
    } finally {
      setRequestActionLoading(false);
    }
  };

  const filteredRoadmaps = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return roadmaps;
    return roadmaps.filter((rm) =>
      `${rm.id} ${rm.code} ${rm.title} ${rm.grade} ${rm.subject} ${(rm.tags || []).join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }, [roadmaps, searchText]);

  const buildCurrentDraftPayload = useCallback(() => {
    const values = form.getFieldsValue(true);
    return normalizeRoadmap({
      id: (values.id || editingRoadmapId || '').trim(),
      code: values.code || '',
      title: values.title || '',
      shortTitle: values.shortTitle || '',
      description: values.description || '',
      subject: values.subject || 'Tiếng Anh',
      grade: values.grade || 'Lớp 12',
      targetScore: values.targetScore || '',
      estimatedDuration: values.estimatedDuration || '',
      tags: Array.isArray(values.tags)
        ? values.tags
        : String(values.tags || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
      status: values.status || 'active',
      order: Number(values.order) || 0,
      isPublic: Boolean(values.isPublic),
      nodes: treeNodes,
    });
  }, [form, editingRoadmapId, treeNodes]);

  const openCreateModal = () => {
    loadCatalogsForPicker();
    setEditingRoadmapId(null);
    setEditorTab('general');
    setTreeNodes([]);
    form.resetFields();
    form.setFieldsValue({
      id: '',
      code: '',
      title: '',
      shortTitle: '',
      description: '',
      subject: 'Tiếng Anh',
      grade: 'Lớp 12',
      targetScore: '',
      estimatedDuration: '',
      tags: '',
      status: 'active',
      order: roadmaps.length + 1,
      isPublic: false,
    });
    setRawJsonText(JSON.stringify(normalizeRoadmap({ title: 'Lộ trình mới', nodes: [] }), null, 2));
    setEditorOpen(true);
  };

  const openEditModal = (rm) => {
    loadCatalogsForPicker();
    setEditingRoadmapId(rm.id);
    setEditorTab('general');
    setTreeNodes(rm.nodes || []);
    form.setFieldsValue({
      id: rm.id,
      code: rm.code || '',
      title: rm.title || '',
      shortTitle: rm.shortTitle || '',
      description: rm.description || '',
      subject: rm.subject || 'Tiếng Anh',
      grade: rm.grade || 'Lớp 12',
      targetScore: rm.targetScore || '',
      estimatedDuration: rm.estimatedDuration || '',
      tags: (rm.tags || []).join(', '),
      status: rm.status || 'active',
      order: rm.order ?? 0,
      isPublic: Boolean(rm.isPublic),
    });
    setRawJsonText(JSON.stringify(rm, null, 2));
    setEditorOpen(true);
  };

  const handleEditorTabChange = (nextTab) => {
    if (nextTab === 'json') {
      setRawJsonText(JSON.stringify(buildCurrentDraftPayload(), null, 2));
    } else if (editorTab === 'json') {
      try {
        const parsed = normalizeRoadmap(JSON.parse(rawJsonText));
        form.setFieldsValue({
          id: parsed.id,
          code: parsed.code,
          title: parsed.title,
          shortTitle: parsed.shortTitle,
          description: parsed.description,
          subject: parsed.subject,
          grade: parsed.grade,
          targetScore: parsed.targetScore,
          estimatedDuration: parsed.estimatedDuration,
          tags: (parsed.tags || []).join(', '),
          status: parsed.status,
          order: parsed.order,
          isPublic: parsed.isPublic,
        });
        setTreeNodes(parsed.nodes || []);
      } catch {
        message.warning('JSON hiện tại chưa hợp lệ, chưa đồng bộ sang giao diện trực quan');
      }
    }
    setEditorTab(nextTab);
  };

  const handleApplyJsonFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = normalizeRoadmap(JSON.parse(String(e.target?.result || '{}')));
        setRawJsonText(JSON.stringify(parsed, null, 2));
        form.setFieldsValue({
          id: parsed.id || editingRoadmapId || '',
          code: parsed.code,
          title: parsed.title,
          shortTitle: parsed.shortTitle,
          description: parsed.description,
          subject: parsed.subject,
          grade: parsed.grade,
          targetScore: parsed.targetScore,
          estimatedDuration: parsed.estimatedDuration,
          tags: (parsed.tags || []).join(', '),
          status: parsed.status,
          order: parsed.order,
          isPublic: parsed.isPublic,
        });
        setTreeNodes(parsed.nodes || []);
        message.success(`Đã nạp JSON lộ trình "${parsed.title}"`);
      } catch (err) {
        message.error(`File JSON không hợp lệ: ${err.message}`);
      }
    };
    reader.readAsText(file);
    return false;
  };

  const handleSaveRoadmap = async () => {
    setSaving(true);
    try {
      let payload;
      if (editorTab === 'json') {
        payload = normalizeRoadmap(JSON.parse(rawJsonText));
      } else {
        await form.validateFields(['title']);
        payload = buildCurrentDraftPayload();
      }
      if (!payload.title) {
        message.error('Vui lòng nhập tiêu đề lộ trình');
        return;
      }
      await saveRoadmap(payload);
      message.success(`Đã lưu lộ trình "${payload.title}"`);
      setEditorOpen(false);
      await fetchAll(true);
    } catch (err) {
      if (!err?.errorFields) {
        message.error(`Lỗi khi lưu lộ trình: ${err?.message || 'Không xác định'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoadmap = async (rm) => {
    try {
      await deleteRoadmap(rm.id);
      message.success(`Đã xóa lộ trình "${rm.title}"`);
      await fetchAll(true);
    } catch {
      message.error('Không thể xóa lộ trình');
    }
  };

  const handleExportJson = (rm) => {
    const blob = new Blob([JSON.stringify(rm, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rm.id || 'roadmap'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openAssignModal = (rm) => {
    setAssigningRoadmap(rm);
    const info = assignmentSummaryByRoadmap[rm.id] || { courses: [], students: [] };
    setSelectedCourseIds(info.courses.map((c) => c.id));
    setSelectedStudentIds(info.students.map((s) => s.id));
    setAssignModalOpen(true);
  };

  const handleSaveAssignments = async () => {
    if (!assigningRoadmap) return;
    setSavingAssign(true);
    try {
      await syncRoadmapAssignments(assigningRoadmap.id, {
        targetCourseIds: selectedCourseIds,
        targetStudentIds: selectedStudentIds,
        allCourses: courses,
        allStudents: students,
      });
      message.success(`Đã cập nhật gán lộ trình "${assigningRoadmap.title}"`);
      setAssignModalOpen(false);
      await fetchAll(true);
    } catch {
      message.error('Không thể cập nhật danh sách gán lộ trình');
    } finally {
      setSavingAssign(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 pt-16 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <Button icon={<ArrowLeft size={16} />} onClick={() => navigate('/admin')}>
            Admin
          </Button>
          <div>
            <Title level={3} style={{ margin: 0, color: '#fff' }}>
              Quản lý Lộ trình học
            </Title>
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>
              Thiết kế lộ trình đa cấp độc lập & gán cho từng khóa học hoặc học sinh lẻ
            </Text>
          </div>
        </div>

        <Space wrap>
          <Button
            icon={<RefreshCw size={14} />}
            onClick={() => fetchAll(true)}
            loading={loading}
          >
            Làm mới
          </Button>
          <Button type="primary" icon={<Plus size={15} />} onClick={openCreateModal}>
            Tạo lộ trình mới
          </Button>
        </Space>
      </div>

      {/* View Switcher: Danh sách lộ trình vs Yêu cầu đăng ký */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveView('roadmaps')}
          className={`px-4 py-2 rounded-full text-[13px] font-semibold border transition-all cursor-pointer inline-flex items-center gap-2 ${
            activeView === 'roadmaps'
              ? 'bg-white text-slate-900 border-white shadow-sm'
              : 'bg-white/15 text-white border-white/25 hover:bg-white/25 backdrop-blur-sm'
          }`}
        >
          <Map size={14} />
          Danh sách lộ trình ({roadmaps.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveView('requests')}
          className={`px-4 py-2 rounded-full text-[13px] font-semibold border transition-all cursor-pointer inline-flex items-center gap-2 ${
            activeView === 'requests'
              ? 'bg-white text-slate-900 border-white shadow-sm'
              : 'bg-white/15 text-white border-white/25 hover:bg-white/25 backdrop-blur-sm'
          }`}
        >
          <UserPlus size={14} />
          Yêu cầu đăng ký
          {requestStatusCounts.pending > 0 && (
            <Badge
              count={requestStatusCounts.pending}
              size="small"
              style={{ backgroundColor: '#ef4444' }}
            />
          )}
        </button>
      </div>

      {activeView === 'requests' ? (
        <>
          {/* Requests Filter Bar */}
          <Card size="small" style={{ borderRadius: 14, marginBottom: 16 }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <Segmented
                  value={requestStatusFilter}
                  onChange={setRequestStatusFilter}
                  options={[
                    { label: `Chờ duyệt (${requestStatusCounts.pending})`, value: 'pending' },
                    { label: `Đã duyệt (${requestStatusCounts.approved})`, value: 'approved' },
                    { label: `Từ chối (${requestStatusCounts.rejected})`, value: 'rejected' },
                    { label: `Tất cả (${requestStatusCounts.total})`, value: 'all' },
                  ]}
                />
                <Select
                  allowClear
                  placeholder="Lọc theo lộ trình"
                  value={requestRoadmapFilter}
                  onChange={setRequestRoadmapFilter}
                  style={{ minWidth: 220 }}
                  options={roadmaps.map((rm) => ({
                    value: rm.id,
                    label: `${rm.code ? `[${rm.code}] ` : ''}${rm.shortTitle || rm.title}`,
                  }))}
                />
              </div>

              {filteredPendingRequests.length > 0 && (
                <Popconfirm
                  title={`Duyệt tất cả ${filteredPendingRequests.length} yêu cầu đang chờ?`}
                  description="Các học sinh sẽ được tự động gán vào lộ trình đã đăng ký."
                  onConfirm={() => handleApproveRequests(filteredPendingRequests)}
                  okText="Duyệt tất cả"
                  cancelText="Hủy"
                >
                  <Button
                    type="primary"
                    icon={<CheckCheck size={15} />}
                    loading={requestActionLoading}
                  >
                    Duyệt tất cả ({filteredPendingRequests.length})
                  </Button>
                </Popconfirm>
              )}
            </div>
          </Card>

          {/* Requests List */}
          {loading ? (
            <div className="min-h-[35vh] flex items-center justify-center">
              <Spin size="large" />
            </div>
          ) : filteredRequests.length === 0 ? (
            <Card style={{ borderRadius: 16, textAlign: 'center' }}>
              <Empty
                description={
                  requestStatusFilter === 'pending'
                    ? 'Không có yêu cầu đăng ký nào đang chờ duyệt'
                    : 'Không có yêu cầu đăng ký nào'
                }
              />
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {filteredRequests.map((req) => {
                const student = usersById[req.studentId];
                const rm = roadmapsById[req.roadmapId];
                const statusMeta = REQUEST_STATUS_META[req.status] || {
                  label: req.status,
                  color: 'default',
                };
                const isPending = req.status === 'pending';

                return (
                  <Card
                    key={req.id}
                    style={{
                      borderRadius: 14,
                      border: isPending ? '1px solid #fde68a' : 'none',
                      boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
                    }}
                    styles={{ body: { padding: '14px 18px' } }}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <Tag color={statusMeta.color} style={{ margin: 0, fontWeight: 600 }}>
                            {statusMeta.label}
                          </Tag>
                          {(rm?.code || req.roadmapCode) && (
                            <Tag color="geekblue" style={{ margin: 0, fontWeight: 700 }}>
                              {rm?.code || req.roadmapCode}
                            </Tag>
                          )}
                          {student?.grade && (
                            <Tag color="blue" style={{ margin: 0 }}>
                              {student.grade}
                            </Tag>
                          )}
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {formatRequestTime(req.createdAt)}
                          </Text>
                        </div>

                        <div className="text-[15px] font-bold text-slate-900">
                          {student?.fullName || student?.name || req.studentName || req.studentId}
                          {(student?.username || req.studentUsername) && (
                            <span className="font-normal text-slate-500 text-[13px] ml-1.5">
                              @{student?.username || req.studentUsername}
                            </span>
                          )}
                        </div>

                        <div className="text-[13px] text-slate-600 mt-0.5">
                          Đăng ký lộ trình:{' '}
                          <span className="font-semibold text-indigo-700">
                            {rm?.shortTitle || rm?.title || req.roadmapTitle || req.roadmapId}
                          </span>
                        </div>

                        {!isPending && req.reviewedAt && (
                          <div className="text-[12px] text-slate-400 mt-1">
                            {req.status === 'approved' ? 'Đã duyệt' : 'Đã từ chối'} lúc{' '}
                            {formatRequestTime(req.reviewedAt)}
                            {req.reviewedBy ? ` bởi ${req.reviewedBy}` : ''}
                          </div>
                        )}
                      </div>

                      {isPending && (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="primary"
                            icon={<Check size={14} />}
                            loading={requestActionLoading}
                            onClick={() => handleApproveRequests([req])}
                            style={{ backgroundColor: '#16a34a', borderColor: '#16a34a' }}
                          >
                            Duyệt
                          </Button>
                          <Popconfirm
                            title="Từ chối yêu cầu đăng ký này?"
                            onConfirm={() => handleRejectRequests([req])}
                            okText="Từ chối"
                            cancelText="Hủy"
                            okButtonProps={{ danger: true }}
                          >
                            <Button
                              danger
                              icon={<X size={14} />}
                              loading={requestActionLoading}
                            >
                              Từ chối
                            </Button>
                          </Popconfirm>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          {/* Search Bar */}
          <Card size="small" style={{ borderRadius: 14, marginBottom: 16 }}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Input.Search
                allowClear
                placeholder="Tìm theo mã, tên lộ trình, khối lớp, tag..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                style={{ maxWidth: 380 }}
              />
              <Text type="secondary" style={{ fontSize: 13 }}>
                Tổng cộng: <b>{roadmaps.length}</b> lộ trình
              </Text>
            </div>
          </Card>

          {/* Roadmaps List */}
          {loading ? (
            <div className="min-h-[35vh] flex items-center justify-center">
              <Spin size="large" />
            </div>
          ) : filteredRoadmaps.length === 0 ? (
            <Card style={{ borderRadius: 16, textAlign: 'center' }}>
              <Empty description="Chưa có lộ trình nào">
                <Button type="primary" icon={<Plus size={15} />} onClick={openCreateModal}>
                  Tạo lộ trình đầu tiên
                </Button>
              </Empty>
            </Card>
          ) : (
            <div className="flex flex-col gap-4">
              {filteredRoadmaps.map((rm) => {
                const stats = computeRoadmapStructureStats(rm);
                const assigned = assignmentSummaryByRoadmap[rm.id] || { courses: [], students: [] };
                const pendingCount = pendingCountByRoadmap[rm.id] || 0;

                return (
                  <Card
                    key={rm.id}
                    style={{ borderRadius: 16, border: 'none', boxShadow: '0 6px 20px rgba(15,23,42,0.08)' }}
                    styles={{ body: { padding: '18px 20px' } }}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <Tag color="geekblue" style={{ margin: 0, fontWeight: 700 }}>
                            {rm.code || rm.id}
                          </Tag>
                          {rm.grade && <Tag color="blue" style={{ margin: 0 }}>{rm.grade}</Tag>}
                          {rm.targetScore && <Tag color="gold" style={{ margin: 0 }}>Đích: {rm.targetScore}</Tag>}
                          {rm.isPublic && <Tag color="cyan" style={{ margin: 0 }}>Công khai</Tag>}
                          <Tag color={rm.status === 'archived' ? 'default' : 'green'} style={{ margin: 0 }}>
                            {rm.status === 'archived' ? 'Đã lưu trữ' : 'Đang hoạt động'}
                          </Tag>
                          {pendingCount > 0 && (
                            <Tag
                              color="volcano"
                              style={{ margin: 0, cursor: 'pointer', fontWeight: 600 }}
                              onClick={() => {
                                setRequestRoadmapFilter(rm.id);
                                setRequestStatusFilter('pending');
                                setActiveView('requests');
                              }}
                            >
                              <Clock size={11} style={{ display: 'inline', marginRight: 4, verticalAlign: '-1px' }} />
                              {pendingCount} chờ duyệt
                            </Tag>
                          )}
                        </div>

                        <Title level={4} style={{ margin: 0, color: '#0f172a' }}>
                          {rm.title}
                        </Title>

                        {rm.description && (
                          <Text type="secondary" style={{ display: 'block', fontSize: 13, marginTop: 4 }}>
                            {rm.description}
                          </Text>
                        )}

                        <div className="flex flex-wrap items-center gap-4 mt-2.5 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1">
                            <Layers size={13} className="text-indigo-500" />
                            <b>{stats.phaseCount}</b> phần gốc · <b>{stats.nodeCount}</b> mục (độ sâu {stats.maxDepth} cấp)
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 size={13} className="text-emerald-600" />
                            <b>{stats.taskCount}</b> nhiệm vụ
                          </span>
                          {rm.estimatedDuration && <span>Thời lượng: <b>{rm.estimatedDuration}</b></span>}
                        </div>

                        {/* Assigned courses & individual students */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                          {assigned.courses.length === 0 && assigned.students.length === 0 ? (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              Chưa gán cho khóa học hoặc học sinh nào
                            </Text>
                          ) : (
                            <>
                              {assigned.courses.map((c) => (
                                <Tag key={c.id} color="purple" style={{ margin: 0, fontSize: 11 }}>
                                  Khóa: {c.name}
                                </Tag>
                              ))}
                              {assigned.students.length > 0 && (
                                <Tag color="green" style={{ margin: 0, fontSize: 11 }}>
                                  +{assigned.students.length} HS lẻ
                                </Tag>
                              )}
                            </>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="primary"
                          ghost
                          icon={<Users size={14} />}
                          onClick={() => openAssignModal(rm)}
                        >
                          Gán Khóa / HS ({assigned.courses.length + assigned.students.length})
                        </Button>
                        <Button
                          icon={<Eye size={14} />}
                          onClick={() => navigate(`/roadmap/${encodeURIComponent(rm.id)}`)}
                        >
                          Xem trước
                        </Button>
                        <Button icon={<Edit2 size={14} />} onClick={() => openEditModal(rm)}>
                          Sửa
                        </Button>
                        <Button icon={<Download size={14} />} onClick={() => handleExportJson(rm)} />
                        <Popconfirm
                          title="Xóa lộ trình này?"
                          description="Các dữ liệu bài học gốc (từ vựng, bài tập, đề thi) sẽ không bị xóa."
                          onConfirm={() => handleDeleteRoadmap(rm)}
                          okText="Xóa"
                          cancelText="Hủy"
                          okButtonProps={{ danger: true }}
                        >
                          <Button danger icon={<Trash2 size={14} />} />
                        </Popconfirm>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create / Edit Roadmap Modal */}
      <Modal
        title={
          <span className="inline-flex items-center gap-2">
            <Map size={18} className="text-indigo-600" />
            {editingRoadmapId ? `Chỉnh sửa lộ trình (${editingRoadmapId})` : 'Tạo lộ trình học mới'}
          </span>
        }
        open={editorOpen}
        onOk={handleSaveRoadmap}
        onCancel={() => setEditorOpen(false)}
        confirmLoading={saving}
        okText="Lưu lộ trình"
        cancelText="Hủy"
        width={900}
        destroyOnHidden
      >
        <Tabs
          activeKey={editorTab}
          onChange={handleEditorTabChange}
          items={[
            {
              key: 'general',
              label: '1. Thông tin chung',
              children: (
                <Form form={form} layout="vertical">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3">
                    <Form.Item
                      name="id"
                      label="Mã ID document"
                      extra="VD: roadmap-thpt-t1 (để trống sẽ tự sinh)"
                    >
                      <Input disabled={Boolean(editingRoadmapId)} placeholder="roadmap-thpt-t1" />
                    </Form.Item>
                    <Form.Item name="code" label="Mã hiển thị ngắn">
                      <Input placeholder="VD: THPT-T1" />
                    </Form.Item>
                    <Form.Item name="order" label="Thứ tự sắp xếp">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </div>

                  <Form.Item
                    name="title"
                    label="Tên lộ trình"
                    rules={[{ required: true, message: 'Vui lòng nhập tên lộ trình' }]}
                  >
                    <Input placeholder="VD: Lộ trình 1 (T1): Cơ bản — Mục tiêu Trên 6.0 Điểm THPT" />
                  </Form.Item>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3">
                    <Form.Item name="subject" label="Môn học">
                      <Input placeholder="Tiếng Anh" />
                    </Form.Item>
                    <Form.Item name="grade" label="Khối / Cấp độ">
                      <Select
                        showSearch
                        options={gradesData.map((g) => ({ value: g, label: g }))}
                      />
                    </Form.Item>
                    <Form.Item name="status" label="Trạng thái">
                      <Select
                        options={[
                          { value: 'active', label: 'Đang hoạt động' },
                          { value: 'draft', label: 'Bản nháp' },
                          { value: 'archived', label: 'Lưu trữ' },
                        ]}
                      />
                    </Form.Item>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3">
                    <Form.Item name="targetScore" label="Mục tiêu đầu ra">
                      <Input placeholder="VD: ≥ 6.25 điểm (6.25 – 6.75)" />
                    </Form.Item>
                    <Form.Item name="estimatedDuration" label="Thời lượng dự kiến">
                      <Input placeholder="VD: 16 tuần (64 buổi)" />
                    </Form.Item>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-x-3">
                    <Form.Item name="tags" label="Tags (phân cách bằng dấu phẩy)">
                      <Input placeholder="thpt, thpt-t1, thi-tot-nghiep" />
                    </Form.Item>
                    <Form.Item
                      name="isPublic"
                      label="Công khai cho mọi học sinh"
                      valuePropName="checked"
                    >
                      <Switch checkedChildren="Công khai" unCheckedChildren="Chỉ khi gán" />
                    </Form.Item>
                  </div>

                  <Form.Item name="description" label="Mô tả chi tiết lộ trình">
                    <Input.TextArea rows={3} placeholder="Mô tả chân dung người học, chiến thuật & cấu trúc lộ trình..." />
                  </Form.Item>
                </Form>
              ),
            },
            {
              key: 'tree',
              label: `2. Cấu trúc cây lộ trình (${computeRoadmapStructureStats({ nodes: treeNodes }).taskCount} bài)`,
              children: (
                <RoadmapTreeEditor
                  nodes={treeNodes}
                  onChange={setTreeNodes}
                  catalogOptionsByType={catalogOptionsByType}
                />
              ),
            },
            {
              key: 'json',
              label: '3. Import / Sửa JSON',
              children: (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Upload accept=".json" showUploadList={false} beforeUpload={handleApplyJsonFile}>
                      <Button icon={<UploadIcon size={14} />}>Tải file JSON lộ trình lên</Button>
                    </Upload>
                    <Button
                      icon={<Copy size={14} />}
                      onClick={() => {
                        navigator.clipboard?.writeText(rawJsonText);
                        message.success('Đã sao chép JSON');
                      }}
                    >
                      Sao chép JSON
                    </Button>
                  </div>
                  <Input.TextArea
                    value={rawJsonText}
                    onChange={(e) => setRawJsonText(e.target.value)}
                    rows={18}
                    style={{ fontFamily: 'monospace', fontSize: 12 }}
                  />
                </div>
              ),
            },
          ]}
        />
      </Modal>

      {/* Assign Courses & Individual Students Modal */}
      <Modal
        title={`Gán lộ trình: ${assigningRoadmap?.title || ''}`}
        open={assignModalOpen}
        onOk={handleSaveAssignments}
        onCancel={() => setAssignModalOpen(false)}
        confirmLoading={savingAssign}
        okText="Lưu phân bổ"
        cancelText="Hủy"
        width={640}
        destroyOnHidden
      >
        <div className="flex flex-col gap-4 py-2">
          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Gán cho Khóa học (tất cả học sinh trong các lớp thuộc khóa này sẽ tự động nhận lộ trình):
            </Text>
            <Select
              mode="multiple"
              allowClear
              showSearch
              style={{ width: '100%' }}
              placeholder="Chọn các khóa học..."
              optionFilterProp="label"
              value={selectedCourseIds}
              onChange={setSelectedCourseIds}
              options={courses.map((c) => ({
                value: c.id,
                label: `${c.name} (${c.grade || 'Tự do'})`,
              }))}
            />
          </div>

          <div>
            <Text strong style={{ display: 'block', marginBottom: 6 }}>
              Gán riêng cho Học sinh lẻ (độc lập với khóa học):
            </Text>
            <Select
              mode="multiple"
              allowClear
              showSearch
              style={{ width: '100%' }}
              placeholder="Tìm tên hoặc username học sinh..."
              optionFilterProp="label"
              value={selectedStudentIds}
              onChange={setSelectedStudentIds}
              options={students.map((s) => ({
                value: s.id,
                label: `${s.name || s.username} (${s.username} · ${s.grade || 'Tự do'})`,
              }))}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default RoadmapManager;
