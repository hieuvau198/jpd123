import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Button,
  Card,
  Empty,
  Input,
  Progress,
  Segmented,
  Spin,
  Tag,
  Typography,
  Tooltip,
  message,
} from 'antd';
import {
  ArrowLeft,
  Play,
  RefreshCw,
  Search,
  Target,
  Clock,
  Layers,
  CheckCircle2,
  Sparkles,
  ChevronsDownUp,
  ChevronsUpDown,
  Settings,
} from 'lucide-react';
import { getUserHistory } from '@/shared/services/historyService';
import {
  getRoadmapById,
  getUserRoadmapProgress,
  loadContentAvailabilityMap,
  toggleManualTaskCompletion,
} from '../services/roadmapService';
import {
  collectReferencedCatalogTypes,
  evaluateRoadmapTree,
  filterEvaluatedNodes,
} from '../utils/roadmapUtils';
import RoadmapNodeTree from '../components/RoadmapNodeTree';

const { Title, Text } = Typography;

const collectAllNodeIds = (nodes = []) => {
  const ids = [];
  const walk = (list = []) => {
    list.forEach((n) => {
      ids.push(n.id);
      if (Array.isArray(n.children) && n.children.length > 0) {
        walk(n.children);
      }
    });
  };
  walk(nodes);
  return ids;
};

const RoadmapDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roadmap, setRoadmap] = useState(null);
  const [userHistory, setUserHistory] = useState({});
  const [manualCompletedIds, setManualCompletedIds] = useState([]);
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [togglingTaskId, setTogglingTaskId] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [didInitExpand, setDidInitExpand] = useState(false);

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('userSession')) || null;
    } catch {
      return null;
    }
  }, []);

  const isAdmin = currentUser?.role === 'Admin';

  const loadData = useCallback(
    async (forceRefresh = false) => {
      if (!id) return;
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const [rm, history, progress] = await Promise.all([
          getRoadmapById(id, forceRefresh),
          currentUser?.id ? getUserHistory(currentUser.id, forceRefresh) : Promise.resolve({}),
          currentUser?.id
            ? getUserRoadmapProgress(currentUser.id, forceRefresh)
            : Promise.resolve({}),
        ]);

        if (rm) {
          const catalogTypes = collectReferencedCatalogTypes(rm);
          const avail = await loadContentAvailabilityMap(catalogTypes, forceRefresh);
          setAvailabilityMap(avail);
        }

        setRoadmap(rm);
        setUserHistory(history || {});
        setManualCompletedIds(progress?.[id]?.completedTaskIds || []);
      } catch (err) {
        console.error('Failed to load roadmap detail:', err);
        message.error('Không thể tải chi tiết lộ trình');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, currentUser?.id]
  );

  useEffect(() => {
    setDidInitExpand(false);
    loadData(false);
  }, [loadData]);

  const evaluated = useMemo(() => {
    if (!roadmap) return null;
    return evaluateRoadmapTree(roadmap, userHistory, manualCompletedIds, availabilityMap);
  }, [roadmap, userHistory, manualCompletedIds, availabilityMap]);

  // Auto-expand the path to the next actionable task (or first phase + first child) on first load
  useEffect(() => {
    if (!evaluated || didInitExpand) return;
    const initial = new Set();
    if (Array.isArray(evaluated.nextTaskPath) && evaluated.nextTaskPath.length > 0) {
      evaluated.nextTaskPath.forEach((step) => initial.add(step.id));
    } else if (evaluated.nodes.length > 0) {
      initial.add(evaluated.nodes[0].id);
      if (evaluated.nodes[0].children?.[0]) {
        initial.add(evaluated.nodes[0].children[0].id);
      }
    }
    setExpandedIds(initial);
    setDidInitExpand(true);
  }, [evaluated, didInitExpand]);

  const filteredNodes = useMemo(() => {
    if (!evaluated) return [];
    return filterEvaluatedNodes(evaluated.nodes, {
      query: searchText,
      statusFilter,
    });
  }, [evaluated, searchText, statusFilter]);

  const effectiveExpandedIds = useMemo(() => {
    // When searching or filtering, auto-expand all matched branches so results are immediately visible
    if (searchText.trim() || statusFilter !== 'all') {
      return new Set(collectAllNodeIds(filteredNodes));
    }
    return expandedIds;
  }, [searchText, statusFilter, filteredNodes, expandedIds]);

  const handleToggleExpand = useCallback((nodeId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const handleExpandAll = () => {
    if (!evaluated) return;
    setExpandedIds(new Set(collectAllNodeIds(evaluated.nodes)));
  };

  const handleCollapseAll = () => {
    setExpandedIds(new Set());
  };

  const handleJumpToPhase = (phaseId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(phaseId);
      return next;
    });
    setTimeout(() => {
      const el = document.getElementById(`roadmap-node-${phaseId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenTask = useCallback(
    (task) => {
      if (!task?.route) return;
      navigate(task.route);
    },
    [navigate]
  );

  const handleToggleManual = useCallback(
    async (task, nextCompleted) => {
      if (!currentUser?.id || !roadmap?.id) return;
      setTogglingTaskId(task.id);
      try {
        const updatedIds = await toggleManualTaskCompletion(
          currentUser.id,
          roadmap.id,
          task.id,
          nextCompleted
        );
        setManualCompletedIds(updatedIds);
      } catch {
        message.error('Không thể cập nhật tiến độ nhiệm vụ');
      } finally {
        setTogglingTaskId(null);
      }
    },
    [currentUser?.id, roadmap?.id]
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!evaluated) {
    return (
      <div className="max-w-3xl mx-auto px-4 pt-24">
        <Card style={{ borderRadius: 20, textAlign: 'center' }}>
          <Empty description="Không tìm thấy lộ trình học này" />
          <Button type="primary" onClick={() => navigate('/roadmaps')} style={{ marginTop: 12 }}>
            Quay lại danh sách lộ trình
          </Button>
        </Card>
      </div>
    );
  }

  const { summary, nextTask, nextTaskPath } = evaluated;

  return (
    <div className="max-w-6xl mx-auto px-4 pt-20 pb-16">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <button
          type="button"
          onClick={() => navigate('/roadmaps')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold border border-white/20 backdrop-blur-md transition-all cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Danh sách Lộ trình</span>
        </button>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              icon={<Settings size={14} />}
              onClick={() => navigate('/admin/roadmaps')}
            >
              Chỉnh sửa lộ trình
            </Button>
          )}
          <Tooltip title="Đồng bộ lại tiến độ & học liệu mới nhất">
            <Button
              shape="circle"
              icon={<RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />}
              onClick={() => loadData(true)}
            />
          </Tooltip>
        </div>
      </div>

      {/* Hero Summary Card */}
      <div className="rounded-3xl bg-white/95 backdrop-blur-md border border-white/70 shadow-2xl p-5 sm:p-7 mb-6">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {evaluated.code && (
            <Tag color="geekblue" style={{ margin: 0, fontWeight: 700, borderRadius: 8 }}>
              {evaluated.code}
            </Tag>
          )}
          {evaluated.grade && (
            <Tag color="blue" style={{ margin: 0, borderRadius: 8 }}>
              {evaluated.grade}
            </Tag>
          )}
          {evaluated.subject && (
            <Tag color="cyan" style={{ margin: 0, borderRadius: 8 }}>
              {evaluated.subject}
            </Tag>
          )}
          {evaluated.targetScore && (
            <Tag
              color="gold"
              icon={<Target size={12} style={{ display: 'inline', marginRight: 4 }} />}
              style={{ margin: 0, borderRadius: 8, fontWeight: 600 }}
            >
              Mục tiêu: {evaluated.targetScore}
            </Tag>
          )}
          {evaluated.estimatedDuration && (
            <Tag
              color="default"
              icon={<Clock size={12} style={{ display: 'inline', marginRight: 4 }} />}
              style={{ margin: 0, borderRadius: 8 }}
            >
              {evaluated.estimatedDuration}
            </Tag>
          )}
        </div>

        <Title level={2} style={{ margin: 0, color: '#0f172a', lineHeight: 1.25 }}>
          {evaluated.title}
        </Title>

        {evaluated.description && (
          <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 14, lineHeight: 1.6 }}>
            {evaluated.description}
          </Text>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="rounded-2xl bg-indigo-50/80 border border-indigo-100 p-3">
            <div className="text-xs text-indigo-700 font-semibold">Tiến độ tổng</div>
            <div className="text-xl sm:text-2xl font-extrabold text-indigo-900 mt-0.5">
              {summary.progressPercent}%
            </div>
          </div>
          <div className="rounded-2xl bg-emerald-50/80 border border-emerald-100 p-3">
            <div className="text-xs text-emerald-700 font-semibold">Đã hoàn thành</div>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-900 mt-0.5">
              {summary.completedTasks} / {summary.totalTasks}
            </div>
          </div>
          <div className="rounded-2xl bg-sky-50/80 border border-sky-100 p-3">
            <div className="text-xs text-sky-700 font-semibold">Học liệu sẵn sàng</div>
            <div className="text-xl sm:text-2xl font-extrabold text-sky-900 mt-0.5">
              {summary.availableTasks} bài
            </div>
          </div>
          <div className="rounded-2xl bg-amber-50/80 border border-amber-100 p-3">
            <div className="text-xs text-amber-700 font-semibold">Số giai đoạn / phần</div>
            <div className="text-xl sm:text-2xl font-extrabold text-amber-900 mt-0.5">
              {evaluated.nodes.length} phần
            </div>
          </div>
        </div>

        <div className="mt-4">
          <Progress
            percent={summary.progressPercent}
            strokeColor={
              summary.progressPercent === 100
                ? '#16a34a'
                : { from: '#4f46e5', to: '#06b6d4' }
            }
            size={['100%', 10]}
            showInfo={false}
          />
        </div>

        {/* Next Actionable Task CTA */}
        {nextTask && (
          <div className="mt-5 p-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-sky-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-100">
                <Sparkles size={13} /> Nhiệm vụ tiếp theo dành cho bạn
              </div>
              <div className="text-base sm:text-lg font-extrabold mt-0.5 leading-snug">
                {nextTask.displayTitle}
              </div>
              {nextTaskPath.length > 0 && (
                <div className="text-xs text-indigo-100/90 mt-1 truncate">
                  {nextTaskPath.map((p) => p.code || p.title).join(' › ')}
                </div>
              )}
            </div>

            {nextTask.isNote ? (
              <Button
                size="large"
                style={{ fontWeight: 700, borderRadius: 12 }}
                icon={<CheckCircle2 size={16} />}
                loading={togglingTaskId === nextTask.id}
                onClick={() => handleToggleManual(nextTask, true)}
              >
                Đánh dấu đã xong
              </Button>
            ) : (
              <Button
                size="large"
                style={{ fontWeight: 700, borderRadius: 12 }}
                icon={<Play size={16} />}
                onClick={() => handleOpenTask(nextTask)}
              >
                Học ngay
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Phase Quick Jump Bar */}
      {evaluated.nodes.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4">
          <span className="text-xs font-bold text-white/85 shrink-0 inline-flex items-center gap-1">
            <Layers size={13} /> Đi nhanh:
          </span>
          {evaluated.nodes.map((phase) => (
            <button
              key={phase.id}
              type="button"
              onClick={() => handleJumpToPhase(phase.id)}
              className="shrink-0 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white text-slate-800 text-xs font-bold border border-white/60 shadow-xs cursor-pointer transition-all"
            >
              {phase.code ? `${phase.code}: ` : ''}
              {phase.title.length > 32 ? `${phase.title.slice(0, 32)}…` : phase.title}
              <span className="ml-1.5 text-indigo-600">{phase.stats.progressPercent}%</span>
            </button>
          ))}
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 p-3 mb-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
        <Input
          allowClear
          prefix={<Search size={15} className="text-slate-400" />}
          placeholder="Tìm theo tuần, chuyên đề, mã bài học..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="md:max-w-xs"
        />

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2">
          <Segmented
            size="small"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { label: 'Tất cả', value: 'all' },
              { label: 'Sẵn sàng', value: 'ready' },
              { label: 'Chưa xong', value: 'incomplete' },
              { label: 'Đã xong', value: 'completed' },
              { label: 'Sắp ra mắt', value: 'upcoming' },
            ]}
          />

          <div className="flex items-center gap-1">
            <Tooltip title="Mở rộng tất cả">
              <Button size="small" icon={<ChevronsUpDown size={14} />} onClick={handleExpandAll} />
            </Tooltip>
            <Tooltip title="Thu gọn tất cả">
              <Button size="small" icon={<ChevronsDownUp size={14} />} onClick={handleCollapseAll} />
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Recursive Tree */}
      {filteredNodes.length === 0 ? (
        <Card style={{ borderRadius: 20, textAlign: 'center' }}>
          <Empty description="Không có nhiệm vụ nào khớp với bộ lọc hiện tại" />
        </Card>
      ) : (
        <RoadmapNodeTree
          nodes={filteredNodes}
          expandedIds={effectiveExpandedIds}
          onToggleExpand={handleToggleExpand}
          nextTaskId={nextTask?.id || null}
          togglingTaskId={togglingTaskId}
          onOpenTask={handleOpenTask}
          onToggleManual={handleToggleManual}
        />
      )}
    </div>
  );
};

export default RoadmapDetail;
