import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Empty, Spin, message } from 'antd';
import {
  ChevronRight,
  RefreshCw,
  Settings,
  Target,
  GraduationCap,
  UserCheck,
  CheckCircle2,
  Globe,
  Clock,
  UserPlus,
  X,
} from 'lucide-react';
import { getEffectiveUserHistory } from '@/shared/services/historyService';
import { useUserSession } from '@/shared/hooks/useUserSession';
import {
  clearRoadmapCache,
  getAssignedRoadmapsForUser,
  getEffectiveRoadmapProgress,
  loadContentAvailabilityMap,
  getRoadmapRequestsByStudent,
  createRoadmapRequest,
  cancelRoadmapRequest,
} from '../services/roadmapService';
import {
  collectReferencedCatalogTypes,
  evaluateRoadmapTree,
} from '../utils/roadmapUtils';

const RoadmapList = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roadmaps, setRoadmaps] = useState([]);
  const [assignmentMap, setAssignmentMap] = useState({});
  const [userHistory, setUserHistory] = useState({});
  const [manualProgress, setManualProgress] = useState({});
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [myRequests, setMyRequests] = useState([]);
  const [actionRoadmapId, setActionRoadmapId] = useState(null);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'mine'

  const currentUser = useUserSession();
  const isLoggedIn = Boolean(currentUser?.id);
  const isAdmin = currentUser?.role === 'Admin';
  const isStaff = currentUser?.role === 'Admin' || currentUser?.role === 'Teacher';

  const loadData = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        if (forceRefresh) {
          await clearRoadmapCache();
        }
        const [{ roadmaps: list, assignmentMap: aMap }, history, progress, reqs] = await Promise.all([
          getAssignedRoadmapsForUser(currentUser, forceRefresh),
          getEffectiveUserHistory(currentUser?.id, forceRefresh),
          getEffectiveRoadmapProgress(currentUser?.id, forceRefresh),
          currentUser?.id && !isStaff
            ? getRoadmapRequestsByStudent(currentUser.id)
            : Promise.resolve([]),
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
        setMyRequests(reqs || []);
      } catch (err) {
        console.error('Failed to load roadmaps:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [currentUser, isStaff]
  );

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const pendingRequestByRoadmap = useMemo(() => {
    const map = {};
    (myRequests || []).forEach((req) => {
      if (req.status === 'pending' && req.roadmapId && !map[req.roadmapId]) {
        map[req.roadmapId] = req;
      }
    });
    return map;
  }, [myRequests]);

  const handleRegisterRoadmap = async (e, rm) => {
    e.stopPropagation();
    if (!currentUser?.id || !rm?.id || actionRoadmapId) return;
    setActionRoadmapId(rm.id);
    try {
      const res = await createRoadmapRequest({
        studentId: currentUser.id,
        studentName: currentUser.fullName || currentUser.name || currentUser.username || currentUser.id,
        studentUsername: currentUser.username || '',
        roadmapId: rm.id,
        roadmapTitle: rm.shortTitle || rm.title || rm.id,
        roadmapCode: rm.code || '',
      });
      if (res?.data) {
        setMyRequests((prev) => [res.data, ...prev.filter((r) => r.id !== res.data.id)]);
      }
      message.success(
        res?.alreadyPending
          ? 'Yêu cầu đăng ký của bạn đang chờ Admin duyệt.'
          : 'Đã gửi yêu cầu đăng ký! Vui lòng chờ Admin duyệt.'
      );
    } catch {
      message.error('Không thể gửi yêu cầu đăng ký, vui lòng thử lại.');
    } finally {
      setActionRoadmapId(null);
    }
  };

  const handleCancelRequest = async (e, req, roadmapId) => {
    e.stopPropagation();
    if (!req?.id || actionRoadmapId) return;
    setActionRoadmapId(roadmapId);
    try {
      await cancelRoadmapRequest(req.id);
      setMyRequests((prev) => prev.filter((r) => r.id !== req.id));
      message.info('Đã hủy yêu cầu đăng ký lộ trình.');
    } catch {
      message.error('Không thể hủy yêu cầu đăng ký.');
    } finally {
      setActionRoadmapId(null);
    }
  };

  const evaluatedRoadmaps = useMemo(() => {
    const list = roadmaps.map((rm) => {
      const manualIds = manualProgress?.[rm.id]?.completedTaskIds || [];
      return evaluateRoadmapTree(rm, userHistory, manualIds, availabilityMap);
    });
    // Sort joined roadmaps first, then pending requests, while preserving relative order
    return list.sort((a, b) => {
      const aRank = assignmentMap[a.id]?.isJoined ? 2 : pendingRequestByRoadmap[a.id] ? 1 : 0;
      const bRank = assignmentMap[b.id]?.isJoined ? 2 : pendingRequestByRoadmap[b.id] ? 1 : 0;
      return bRank - aRank;
    });
  }, [roadmaps, userHistory, manualProgress, availabilityMap, assignmentMap, pendingRequestByRoadmap]);

  const myRoadmapsCount = useMemo(
    () => evaluatedRoadmaps.filter((rm) => Boolean(assignmentMap[rm.id]?.isJoined)).length,
    [evaluatedRoadmaps, assignmentMap]
  );

  const displayedRoadmaps = useMemo(() => {
    if (filterMode === 'mine') {
      return evaluatedRoadmaps.filter((rm) => Boolean(assignmentMap[rm.id]?.isJoined));
    }
    return evaluatedRoadmaps;
  }, [evaluatedRoadmaps, assignmentMap, filterMode]);

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-5 pt-18 pb-14">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h1 className="text-[20px] sm:text-[24px] font-bold text-white m-0">
          Lộ trình học
        </h1>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin/roadmaps')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-slate-900 text-[13px] font-semibold border-0 shadow-sm cursor-pointer hover:bg-slate-50 transition-colors"
            >
              <Settings size={14} />
              Quản lý
            </button>
          )}
          <button
            type="button"
            onClick={() => loadData(true)}
            aria-label="Làm mới"
            className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 text-white border border-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Compact Filter Toggle: Tất cả lộ trình vs Lộ trình của tôi */}
      {isLoggedIn && !loading && evaluatedRoadmaps.length > 0 && (
        <div className="flex items-center gap-2 mb-3.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-all cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 border-white shadow-sm'
                : 'bg-white/15 text-white border-white/25 hover:bg-white/25 backdrop-blur-sm'
            }`}
          >
            Tất cả ({evaluatedRoadmaps.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('mine')}
            className={`px-3.5 py-1.5 rounded-full text-[13px] font-semibold border transition-all cursor-pointer ${
              filterMode === 'mine'
                ? 'bg-white text-slate-900 border-white shadow-sm'
                : 'bg-white/15 text-white border-white/25 hover:bg-white/25 backdrop-blur-sm'
            }`}
          >
            Lộ trình của tôi ({myRoadmapsCount})
          </button>
        </div>
      )}

      {loading ? (
        <div className="min-h-[40vh] flex items-center justify-center">
          <Spin size="large" />
        </div>
      ) : displayedRoadmaps.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center shadow-md">
          <Empty
            description={
              <div className="text-slate-600 text-[13px]">
                {filterMode === 'mine'
                  ? 'Bạn chưa tham gia lộ trình học nào.'
                  : 'Chưa có lộ trình học nào.'}
              </div>
            }
          >
            {filterMode === 'mine' && evaluatedRoadmaps.length > 0 ? (
              <Button type="primary" onClick={() => setFilterMode('all')}>
                Xem tất cả lộ trình
              </Button>
            ) : (
              isAdmin && (
                <Button type="primary" onClick={() => navigate('/admin/roadmaps')}>
                  Tạo & gán lộ trình
                </Button>
              )
            )}
          </Empty>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {displayedRoadmaps.map((rm) => {
            const assign = assignmentMap[rm.id] || {};
            const isJoined = Boolean(assign.isJoined);
            const isPublic = Boolean(rm.isPublic || assign.isPublic);
            const pendingReq = !isStaff && !isJoined ? pendingRequestByRoadmap[rm.id] : null;
            const isSubmitting = actionRoadmapId === rm.id;
            const { summary, nextTask } = rm;
            const isDone = summary.progressPercent === 100 && summary.totalTasks > 0;

            return (
              <div
                key={rm.id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/roadmap/${encodeURIComponent(rm.id)}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/roadmap/${encodeURIComponent(rm.id)}`);
                  }
                }}
                className={`rounded-2xl bg-white shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-[0.99] overflow-hidden border ${
                  isJoined
                    ? 'border-emerald-200/90'
                    : pendingReq
                      ? 'border-amber-200/90'
                      : 'border-white/80'
                }`}
              >
                <div className="p-4">
                  {/* Top Badges + Progress % */}
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      {isJoined && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          <UserCheck size={11} />
                          Đã tham gia
                        </span>
                      )}
                      {pendingReq && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[11px] font-bold">
                          <Clock size={11} />
                          Chờ duyệt
                        </span>
                      )}
                      {isPublic && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[11px] font-semibold">
                          <Globe size={11} />
                          Công khai
                        </span>
                      )}
                      {rm.code && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold">
                          {rm.code}
                        </span>
                      )}
                      {(assign.courseNames || []).slice(0, 2).map((cName) => (
                        <span
                          key={cName}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium"
                        >
                          <GraduationCap size={11} />
                          {cName}
                        </span>
                      ))}
                    </div>

                    <span
                      className={`shrink-0 text-[13px] font-bold inline-flex items-center gap-1 ${
                        isDone ? 'text-emerald-600' : 'text-blue-600'
                      }`}
                    >
                      {isDone && <CheckCircle2 size={14} />}
                      {summary.progressPercent}%
                    </span>
                  </div>

                  {/* Title + Goal */}
                  <h2 className="text-[16px] sm:text-[17px] font-bold text-slate-900 m-0 leading-snug">
                    {rm.shortTitle || rm.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[12px] text-slate-500">
                    {rm.targetScore && (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <Target size={12} />
                        {rm.targetScore}
                      </span>
                    )}
                    {rm.estimatedDuration && <span>· {rm.estimatedDuration}</span>}
                    <span>
                      · {summary.completedTasks}/{summary.totalTasks} bài
                    </span>
                  </div>

                  {/* Slim Progress Bar */}
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden mt-3">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${summary.progressPercent}%`,
                        backgroundColor: isDone ? '#16a34a' : '#2563eb',
                      }}
                    />
                  </div>
                </div>

                {/* Compact Bottom Action Strip */}
                <div className="px-4 py-2.5 bg-slate-50/90 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="text-[12px] text-slate-600 truncate flex-1">
                    {pendingReq ? (
                      <span className="font-medium text-amber-700">
                        Đã gửi yêu cầu · Chờ Admin duyệt
                      </span>
                    ) : nextTask ? (
                      <>
                        Tiếp theo: <span className="font-semibold text-slate-900">{nextTask.displayTitle}</span>
                      </>
                    ) : isDone ? (
                      <span className="font-semibold text-emerald-700">Đã hoàn tất lộ trình</span>
                    ) : (
                      <span>Chạm để xem chi tiết lộ trình</span>
                    )}
                  </div>

                  {isLoggedIn && !isStaff && !isJoined ? (
                    pendingReq ? (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={(e) => handleCancelRequest(e, pendingReq, rm.id)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-800 text-[12px] font-semibold border-0 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <X size={13} />
                        {isSubmitting ? 'Đang hủy...' : 'Hủy'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={(e) => handleRegisterRoadmap(e, rm)}
                        className="shrink-0 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-semibold border-0 shadow-xs cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <UserPlus size={13} />
                        {isSubmitting ? 'Đang gửi...' : 'Đăng ký'}
                      </button>
                    )
                  ) : (
                    <span className="shrink-0 inline-flex items-center gap-0.5 text-[12px] font-bold text-blue-600">
                      Mở
                      <ChevronRight size={15} />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RoadmapList;
