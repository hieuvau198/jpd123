import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Empty, Progress, Spin, Tag, Typography, Tooltip } from 'antd';
import {
  Map,
  ArrowRight,
  RefreshCw,
  Target,
  Clock,
  Layers,
  CheckCircle2,
  Settings,
  GraduationCap,
  UserCheck,
  Globe,
} from 'lucide-react';
import { getUserHistory } from '@/shared/services/historyService';
import {
  getAssignedRoadmapsForUser,
  getUserRoadmapProgress,
  loadContentAvailabilityMap,
} from '../services/roadmapService';
import {
  collectReferencedCatalogTypes,
  evaluateRoadmapTree,
} from '../utils/roadmapUtils';

const { Title, Text } = Typography;

const RoadmapList = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roadmaps, setRoadmaps] = useState([]);
  const [assignmentMap, setAssignmentMap] = useState({});
  const [userHistory, setUserHistory] = useState({});
  const [manualProgress, setManualProgress] = useState({});
  const [availabilityMap, setAvailabilityMap] = useState({});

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
      if (!currentUser?.id) {
        setLoading(false);
        return;
      }
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const [{ roadmaps: list, assignmentMap: aMap }, history, progress] = await Promise.all([
          getAssignedRoadmapsForUser(currentUser, forceRefresh),
          getUserHistory(currentUser.id, forceRefresh),
          getUserRoadmapProgress(currentUser.id, forceRefresh),
        ]);

        const catalogTypes = new Set();
        (list || []).forEach((rm) => {
          collectReferencedCatalogTypes(rm).forEach((t) => catalogTypes.add(t));
        });
        const avail = await loadContentAvailabilityMap([...catalogTypes], forceRefresh);

        setRoadmaps(list || []);
        setAssignmentMap(aMap || {});
        setUserHistory(history || {});
        setManualProgress(progress || {});
        setAvailabilityMap(avail || {});
      } catch (err) {
        console.error('Failed to load roadmaps:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [currentUser]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const evaluatedRoadmaps = useMemo(
    () =>
      roadmaps.map((rm) => {
        const manualIds = manualProgress?.[rm.id]?.completedTaskIds || [];
        return evaluateRoadmapTree(rm, userHistory, manualIds, availabilityMap);
      }),
    [roadmaps, userHistory, manualProgress, availabilityMap]
  );

  return (
    <div className="max-w-5xl mx-auto px-4 pt-20 pb-14">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-lg">
            <Map size={24} />
          </div>
          <div>
            <Title level={2} style={{ margin: 0, color: '#fff', lineHeight: 1.2 }}>
              Lộ trình học tập
            </Title>
            <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }}>
              Học theo từng giai đoạn, tuần học và nhiệm vụ được sắp xếp sẵn cho bạn
            </Text>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <Button
              type="primary"
              icon={<Settings size={15} />}
              onClick={() => navigate('/admin/roadmaps')}
            >
              Quản lý lộ trình
            </Button>
          )}
          <Tooltip title="Làm mới dữ liệu lộ trình">
            <Button
              shape="circle"
              icon={<RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />}
              onClick={() => loadData(true)}
            />
          </Tooltip>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <Spin size="large" />
        </div>
      ) : evaluatedRoadmaps.length === 0 ? (
        <Card style={{ borderRadius: 20, textAlign: 'center', padding: '24px 12px' }}>
          <Empty
            description={
              <div className="flex flex-col gap-1">
                <Text strong style={{ fontSize: 15 }}>
                  Bạn chưa được gán lộ trình học nào
                </Text>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  Khi giáo viên gán lộ trình cho khóa học của bạn hoặc gán riêng cho bạn, lộ trình sẽ tự động xuất hiện tại đây.
                </Text>
              </div>
            }
          >
            {isAdmin && (
              <Button type="primary" onClick={() => navigate('/admin/roadmaps')}>
                Tạo & gán lộ trình ngay
              </Button>
            )}
          </Empty>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {evaluatedRoadmaps.map((rm) => {
            const assign = assignmentMap[rm.id] || {};
            const { summary, nextTask } = rm;

            return (
              <Card
                key={rm.id}
                hoverable
                onClick={() => navigate(`/roadmap/${encodeURIComponent(rm.id)}`)}
                style={{
                  borderRadius: 20,
                  border: 'none',
                  boxShadow: '0 10px 28px rgba(15,23,42,0.12)',
                }}
                styles={{ body: { padding: 20, height: '100%', display: 'flex', flexDirection: 'column', gap: 14 } }}
              >
                {/* Top badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {rm.code && (
                      <Tag color="geekblue" style={{ margin: 0, fontWeight: 700, borderRadius: 6 }}>
                        {rm.code}
                      </Tag>
                    )}
                    {rm.grade && (
                      <Tag color="blue" style={{ margin: 0, borderRadius: 6 }}>
                        {rm.grade}
                      </Tag>
                    )}
                    {rm.targetScore && (
                      <Tag
                        color="gold"
                        icon={<Target size={11} style={{ display: 'inline', marginRight: 4 }} />}
                        style={{ margin: 0, borderRadius: 6, fontWeight: 600 }}
                      >
                        Mục tiêu: {rm.targetScore}
                      </Tag>
                    )}
                  </div>

                  {summary.progressPercent === 100 && (
                    <Tag color="success" icon={<CheckCircle2 size={12} style={{ display: 'inline', marginRight: 3 }} />} style={{ margin: 0 }}>
                      Hoàn thành
                    </Tag>
                  )}
                </div>

                {/* Title & description */}
                <div>
                  <Title level={4} style={{ margin: 0, lineHeight: 1.35, color: '#0f172a' }}>
                    {rm.title}
                  </Title>
                  {rm.description && (
                    <Text
                      type="secondary"
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        fontSize: 13,
                        marginTop: 6,
                      }}
                    >
                      {rm.description}
                    </Text>
                  )}
                </div>

                {/* Assignment source tags */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(assign.courseNames || []).map((cName) => (
                    <span
                      key={cName}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100"
                    >
                      <GraduationCap size={12} /> Khóa: {cName}
                    </span>
                  ))}
                  {assign.direct && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100">
                      <UserCheck size={12} /> Lộ trình cá nhân
                    </span>
                  )}
                  {assign.isPublic && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-100">
                      <Globe size={12} /> Công khai
                    </span>
                  )}
                </div>

                {/* Meta stats */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Layers size={13} /> {rm.nodes.length} giai đoạn
                  </span>
                  {rm.estimatedDuration && (
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} /> {rm.estimatedDuration}
                    </span>
                  )}
                  <span>
                    Sẵn sàng: <b>{summary.availableTasks}</b>/{summary.totalTasks} bài
                  </span>
                </div>

                {/* Progress bar */}
                <div className="mt-auto pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs font-semibold mb-1">
                    <span className="text-slate-600">
                      Tiến độ: {summary.completedTasks}/{summary.totalTasks} nhiệm vụ
                    </span>
                    <span className="text-indigo-700">{summary.progressPercent}%</span>
                  </div>
                  <Progress
                    percent={summary.progressPercent}
                    showInfo={false}
                    strokeColor={summary.progressPercent === 100 ? '#16a34a' : '#4f46e5'}
                    style={{ marginBottom: 10 }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-500 truncate flex-1">
                      {nextTask ? (
                        <>
                          Kế tiếp: <b className="text-slate-700">{nextTask.displayTitle}</b>
                        </>
                      ) : summary.totalTasks > 0 && summary.completedTasks >= summary.totalTasks ? (
                        <span className="text-emerald-700 font-semibold">Đã hoàn tất toàn bộ lộ trình!</span>
                      ) : (
                        <span>Mở để xem chi tiết lộ trình</span>
                      )}
                    </div>
                    <Button
                      type="primary"
                      size="small"
                      icon={<ArrowRight size={14} />}
                      iconPosition="end"
                    >
                      Mở lộ trình
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RoadmapList;
