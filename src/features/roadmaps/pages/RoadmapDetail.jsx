import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Drawer, Empty, Input, Spin, Tag, message } from 'antd';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  RefreshCw,
  Search,
  Settings,
  X,
  Check,
  Target,
  Clock,
  CheckCircle2,
  UserPlus,
} from 'lucide-react';
import { getUserHistory } from '@/shared/services/historyService';
import {
  clearRoadmapCache,
  getRoadmapById,
  getAssignedRoadmapsForUser,
  getUserRoadmapProgress,
  loadContentAvailabilityMap,
  toggleManualTaskCompletion,
  getRoadmapRequestsByStudent,
  createRoadmapRequest,
  cancelRoadmapRequest,
} from '../services/roadmapService';
import {
  collectReferencedCatalogTypes,
  evaluateRoadmapTree,
  filterEvaluatedNodes,
} from '../utils/roadmapUtils';
import { RoadmapFocusedBranch, RoadmapFlatGroups } from '../components/RoadmapNodeTree';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const RoadmapDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const handleBack = useSmartBack('/roadmaps');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roadmap, setRoadmap] = useState(null);
  const [userHistory, setUserHistory] = useState({});
  const [manualCompletedIds, setManualCompletedIds] = useState([]);
  const [availabilityMap, setAvailabilityMap] = useState({});
  const [togglingTaskId, setTogglingTaskId] = useState(null);
  const [isJoined, setIsJoined] = useState(true);
  const [pendingRequest, setPendingRequest] = useState(null);
  const [requestLoading, setRequestLoading] = useState(false);

  const [activePhaseId, setActivePhaseId] = useState(null);
  const [activeSubId, setActiveSubId] = useState(null);
  const [didInitSelection, setDidInitSelection] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('userSession')) || null;
    } catch {
      return null;
    }
  }, []);

  const isAdmin = currentUser?.role === 'Admin';
  const isStaff = currentUser?.role === 'Admin' || currentUser?.role === 'Teacher';

  const loadData = useCallback(
    async (forceRefresh = false) => {
      if (!id) return;
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        if (forceRefresh) {
          await clearRoadmapCache();
        }
        const [rm, history, progress, assignRes, reqs] = await Promise.all([
          getRoadmapById(id, forceRefresh),
          currentUser?.id ? getUserHistory(currentUser.id, forceRefresh) : Promise.resolve({}),
          currentUser?.id
            ? getUserRoadmapProgress(currentUser.id, forceRefresh)
            : Promise.resolve({}),
          currentUser?.id && !isStaff
            ? getAssignedRoadmapsForUser(currentUser, forceRefresh)
            : Promise.resolve(null),
          currentUser?.id && !isStaff
            ? getRoadmapRequestsByStudent(currentUser.id)
            : Promise.resolve([]),
        ]);

        if (rm) {
          const catalogTypes = collectReferencedCatalogTypes(rm);
          const avail = await loadContentAvailabilityMap(catalogTypes, forceRefresh);
          setAvailabilityMap(avail);
        }

        setRoadmap(rm);
        setUserHistory(history || {});
        setManualCompletedIds(progress?.[id]?.completedTaskIds || []);
        if (!isStaff && currentUser?.id) {
          setIsJoined(Boolean(assignRes?.assignmentMap?.[id]?.isJoined));
          const pending = (reqs || []).find((r) => r.roadmapId === id && r.status === 'pending') || null;
          setPendingRequest(pending);
        } else {
          setIsJoined(true);
          setPendingRequest(null);
        }
        if (forceRefresh) {
          message.success('Đã làm mới lộ trình và các bài học liên quan');
        }
      } catch (err) {
        console.error('Failed to load roadmap detail:', err);
        message.error('Không thể tải chi tiết lộ trình');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, currentUser, isStaff]
  );

  const handleRegister = async () => {
    if (!currentUser?.id || !roadmap?.id || requestLoading) return;
    setRequestLoading(true);
    try {
      const res = await createRoadmapRequest({
        studentId: currentUser.id,
        studentName: currentUser.fullName || currentUser.name || currentUser.username || currentUser.id,
        studentUsername: currentUser.username || '',
        roadmapId: roadmap.id,
        roadmapTitle: roadmap.shortTitle || roadmap.title || roadmap.id,
        roadmapCode: roadmap.code || '',
      });
      if (res?.data) setPendingRequest(res.data);
      message.success(
        res?.alreadyPending
          ? 'Yêu cầu đăng ký của bạn đang chờ Admin duyệt.'
          : 'Đã gửi yêu cầu đăng ký! Vui lòng chờ Admin duyệt.'
      );
    } catch {
      message.error('Không thể gửi yêu cầu đăng ký.');
    } finally {
      setRequestLoading(false);
    }
  };

  const handleCancelPending = async () => {
    if (!pendingRequest?.id || requestLoading) return;
    setRequestLoading(true);
    try {
      await cancelRoadmapRequest(pendingRequest.id);
      setPendingRequest(null);
      message.info('Đã hủy yêu cầu đăng ký lộ trình.');
    } catch {
      message.error('Không thể hủy yêu cầu đăng ký.');
    } finally {
      setRequestLoading(false);
    }
  };

  useEffect(() => {
    setDidInitSelection(false);
    loadData(false);
  }, [loadData]);

  const evaluated = useMemo(() => {
    if (!roadmap) return null;
    return evaluateRoadmapTree(roadmap, userHistory, manualCompletedIds, availabilityMap);
  }, [roadmap, userHistory, manualCompletedIds, availabilityMap]);

  // Auto-select the phase & week containing the next actionable task on initial load
  useEffect(() => {
    if (!evaluated || didInitSelection) return;
    const phases = evaluated.nodes || [];
    if (phases.length === 0) {
      setDidInitSelection(true);
      return;
    }

    const path = evaluated.nextTaskPath || [];
    const targetPhase = (path[0] && phases.find((p) => p.id === path[0].id)) || phases[0];
    setActivePhaseId(targetPhase.id);

    const subChildren = targetPhase.children || [];
    const hasNestedLevel = subChildren.some((c) => Array.isArray(c.children) && c.children.length > 0);
    if (hasNestedLevel && subChildren.length > 0) {
      const targetSub = (path[1] && subChildren.find((c) => c.id === path[1].id)) || subChildren[0];
      setActiveSubId(targetSub.id);
    } else {
      setActiveSubId(null);
    }

    setDidInitSelection(true);
  }, [evaluated, didInitSelection]);

  const activePhase = useMemo(() => {
    const phases = evaluated?.nodes || [];
    if (phases.length === 0) return null;
    return phases.find((p) => p.id === activePhaseId) || phases[0];
  }, [evaluated, activePhaseId]);

  // Does the active phase have a sub-level (e.g. Weeks containing Sessions)?
  const hasSubLevelPills = useMemo(() => {
    const children = activePhase?.children || [];
    return children.length > 0 && children.some((c) => Array.isArray(c.children) && c.children.length > 0);
  }, [activePhase]);

  const activeSubNode = useMemo(() => {
    if (!hasSubLevelPills || !activePhase) return null;
    const list = activePhase.children || [];
    return list.find((c) => c.id === activeSubId) || list[0] || null;
  }, [hasSubLevelPills, activePhase, activeSubId]);

  const handleSelectPhase = (phase) => {
    setActivePhaseId(phase.id);
    const children = phase.children || [];
    const nested = children.some((c) => Array.isArray(c.children) && c.children.length > 0);
    setActiveSubId(nested && children.length > 0 ? children[0].id : null);
  };

  // Flat ordered list of sub-nodes (e.g. Weeks T1..T16) across all phases for Prev/Next bottom navigation
  const allWeekSlots = useMemo(() => {
    const slots = [];
    (evaluated?.nodes || []).forEach((phase) => {
      const children = phase.children || [];
      const nested = children.some((c) => Array.isArray(c.children) && c.children.length > 0);
      if (nested) {
        children.forEach((sub) => {
          slots.push({ phaseId: phase.id, subId: sub.id, label: sub.code || sub.title });
        });
      }
    });
    return slots;
  }, [evaluated]);

  const currentSlotIndex = useMemo(() => {
    if (!activePhase || !activeSubNode) return -1;
    return allWeekSlots.findIndex(
      (s) => s.phaseId === activePhase.id && s.subId === activeSubNode.id
    );
  }, [allWeekSlots, activePhase, activeSubNode]);

  const goToSlot = (slot) => {
    if (!slot) return;
    setActivePhaseId(slot.phaseId);
    setActiveSubId(slot.subId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isFilteredMode = Boolean(searchText.trim());

  const filteredNodes = useMemo(() => {
    if (!evaluated || !isFilteredMode) return [];
    return filterEvaluatedNodes(evaluated.nodes, {
      query: searchText,
      statusFilter: 'all',
    });
  }, [evaluated, isFilteredMode, searchText]);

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
        message.error('Không thể cập nhật tiến độ');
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
      <div className="max-w-lg mx-auto px-4 pt-24">
        <div className="rounded-2xl bg-white p-6 text-center shadow-md">
          <Empty description="Không tìm thấy lộ trình học này" />
          <Button type="primary" onClick={handleBack} style={{ marginTop: 12 }}>
            Quay lại
          </Button>
        </div>
      </div>
    );
  }

  const { summary, nextTask, nextTaskPath } = evaluated;
  const focusedNode = hasSubLevelPills ? activeSubNode : activePhase;

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-5 pt-16 pb-14">
      {/* Compact Header Row */}
      <header className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Quay lại"
            className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 text-white border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft size={17} />
          </button>

          <div className="min-w-0">
            <h1 className="text-[16px] sm:text-[18px] font-bold text-white m-0 truncate leading-tight">
              {evaluated.shortTitle || evaluated.title}
            </h1>
            {evaluated.targetScore && (
              <div className="text-[12px] text-white/80 truncate leading-tight mt-0.5">
                Mục tiêu: {evaluated.targetScore}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchText('');
                return !prev;
              });
            }}
            aria-label="Tìm bài học"
            className={`w-9 h-9 rounded-full border backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors ${
              searchOpen || searchText
                ? 'bg-white text-slate-900 border-white'
                : 'bg-white/18 hover:bg-white/28 text-white border-white/25'
            }`}
          >
            {searchOpen ? <X size={16} /> : <Search size={16} />}
          </button>

          <button
            type="button"
            onClick={() => setInfoOpen(true)}
            aria-label="Thông tin lộ trình"
            className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 text-white border border-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <Info size={16} />
          </button>

          <button
            type="button"
            onClick={() => loadData(true)}
            aria-label="Làm mới"
            className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/28 text-white border border-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </header>

      {/* Expandable Inline Search Bar (Hidden by default) */}
      {searchOpen && (
        <div className="mb-3">
          <Input
            autoFocus
            allowClear
            size="large"
            prefix={<Search size={15} className="text-slate-400" />}
            placeholder="Tìm bài học, chuyên đề, mã đề..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ borderRadius: 14 }}
          />
        </div>
      )}

      {/* Compact Enrollment Strip for Students Not Yet Joined */}
      {!isStaff && currentUser?.id && !isJoined && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 mb-3 shadow-sm flex items-center justify-between gap-2.5 border ${
            pendingRequest
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-white border-indigo-200 text-slate-800'
          }`}
        >
          <div className="min-w-0 flex items-center gap-2 text-[13px]">
            {pendingRequest ? (
              <>
                <Clock size={15} className="text-amber-600 shrink-0" />
                <span className="font-semibold truncate">
                  Đã gửi đăng ký · Chờ Admin duyệt
                </span>
              </>
            ) : (
              <>
                <UserPlus size={15} className="text-indigo-600 shrink-0" />
                <span className="font-medium truncate">
                  Đăng ký để thêm vào lộ trình của bạn
                </span>
              </>
            )}
          </div>
          {pendingRequest ? (
            <button
              type="button"
              disabled={requestLoading}
              onClick={handleCancelPending}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-200/80 hover:bg-amber-200 text-amber-900 text-[12px] font-semibold border-0 cursor-pointer transition-colors disabled:opacity-50"
            >
              <X size={13} />
              {requestLoading ? 'Đang hủy...' : 'Hủy'}
            </button>
          ) : (
            <button
              type="button"
              disabled={requestLoading}
              onClick={handleRegister}
              className="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-[12px] font-semibold border-0 shadow-xs cursor-pointer transition-colors disabled:opacity-50"
            >
              <UserPlus size={13} />
              {requestLoading ? 'Đang gửi...' : 'Đăng ký'}
            </button>
          )}
        </div>
      )}

      {/* Compact Progress + Continue Card */}
      <div className="rounded-2xl bg-white shadow-md overflow-hidden mb-3.5">
        <div className="px-4 pt-3.5 pb-3">
          <div className="flex items-center justify-between text-[12px] mb-1.5">
            <span className="font-semibold text-slate-700">
              Tiến độ: {summary.completedTasks}/{summary.totalTasks} bài
            </span>
            <span className="font-bold text-blue-600">{summary.progressPercent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${summary.progressPercent}%`,
                backgroundColor: summary.progressPercent === 100 ? '#16a34a' : '#2563eb',
              }}
            />
          </div>
        </div>

        {nextTask && (
          <div
            role="button"
            tabIndex={0}
            onClick={() =>
              nextTask.isNote
                ? handleToggleManual(nextTask, true)
                : handleOpenTask(nextTask)
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (nextTask.isNote) handleToggleManual(nextTask, true);
                else handleOpenTask(nextTask);
              }
            }}
            className="px-4 py-3 bg-slate-50/90 hover:bg-blue-50/60 border-t border-slate-100 flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-blue-600 truncate">
                Tiếp theo · {nextTaskPath.map((p) => p.code || p.title).join(' › ')}
              </div>
              <div className="text-[14px] font-bold text-slate-900 truncate mt-0.5">
                {nextTask.displayTitle}
              </div>
            </div>
            <span className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-blue-600 text-white text-[13px] font-semibold shadow-xs">
              <Play size={12} fill="currentColor" />
              Học ngay
            </span>
          </div>
        )}
      </div>

      {/* MAIN CONTENT: Filtered Flat View vs Focused Phase/Week View */}
      {isFilteredMode ? (
        filteredNodes.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
            <Empty description="Không có bài học nào phù hợp" />
          </div>
        ) : (
          <RoadmapFlatGroups
            nodes={filteredNodes}
            nextTaskId={nextTask?.id || null}
            togglingTaskId={togglingTaskId}
            onOpenTask={handleOpenTask}
            onToggleManual={handleToggleManual}
          />
        )
      ) : (
        <>
          {/* Level 1 Navigation: Horizontal Phase Tabs (e.g. GĐ 1, GĐ 2, GĐ 3, GĐ 4) */}
          {evaluated.nodes.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {evaluated.nodes.map((phase) => {
                const isActive = activePhase?.id === phase.id;
                const isDone =
                  phase.stats.totalTasks > 0 &&
                  phase.stats.completedTasks >= phase.stats.totalTasks;

                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => handleSelectPhase(phase)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl border text-left cursor-pointer transition-all flex items-center gap-2 ${
                      isActive
                        ? 'bg-white text-slate-900 border-white shadow-md'
                        : 'bg-white/15 text-white border-white/20 hover:bg-white/25 backdrop-blur-sm'
                    }`}
                  >
                    <span className="text-[13px] font-bold">
                      {phase.code || phase.title}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5 ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-700'
                          : isActive
                            ? 'bg-blue-50 text-blue-700'
                            : 'bg-white/20 text-white'
                      }`}
                    >
                      {isDone ? <Check size={10} strokeWidth={3} /> : `${phase.stats.progressPercent}%`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Level 2 Navigation: Horizontal Week Chips (only when Phase has nested Weeks) */}
          {hasSubLevelPills && activePhase && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {activePhase.children.map((sub) => {
                const isActive = activeSubNode?.id === sub.id;
                const isDone =
                  sub.stats.totalTasks > 0 &&
                  sub.stats.completedTasks >= sub.stats.totalTasks;
                const hasGate = Boolean(sub.badge);

                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setActiveSubId(sub.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-[12px] font-bold border cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-white/90 text-slate-700 border-white/60 hover:bg-white'
                    }`}
                  >
                    <span>{sub.code || sub.title}</span>
                    {isDone ? (
                      <Check size={12} strokeWidth={3} />
                    ) : hasGate ? (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isActive ? 'bg-amber-300' : 'bg-amber-500'
                        }`}
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}

          {/* Compact Context Banner for Active Week / Phase */}
          {focusedNode && (
            <div className="flex items-center justify-between gap-2 px-1 mb-2.5 text-white">
              <div className="min-w-0">
                <div className="text-[14px] sm:text-[15px] font-bold leading-snug truncate">
                  {focusedNode.title}
                </div>
                {focusedNode.subtitle && (
                  <div className="text-[12px] text-white/80 truncate mt-0.5">
                    {focusedNode.subtitle}
                  </div>
                )}
              </div>
              <span className="shrink-0 text-[12px] font-bold px-2.5 py-1 rounded-full bg-white/18 backdrop-blur-sm border border-white/20">
                {focusedNode.stats.completedTasks}/{focusedNode.stats.totalTasks}
              </span>
            </div>
          )}

          {/* Focused Sessions & Tasks (Zero nested accordion friction!) */}
          <RoadmapFocusedBranch
            node={focusedNode}
            nextTaskId={nextTask?.id || null}
            togglingTaskId={togglingTaskId}
            onOpenTask={handleOpenTask}
            onToggleManual={handleToggleManual}
          />

          {/* Bottom Prev / Next Week Switcher */}
          {hasSubLevelPills && currentSlotIndex !== -1 && (
            <div className="flex items-center justify-between gap-2 mt-4">
              <button
                type="button"
                disabled={currentSlotIndex <= 0}
                onClick={() => goToSlot(allWeekSlots[currentSlotIndex - 1])}
                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-[13px] font-semibold border transition-colors ${
                  currentSlotIndex <= 0
                    ? 'bg-white/10 text-white/40 border-white/10 cursor-not-allowed'
                    : 'bg-white/90 hover:bg-white text-slate-800 border-white cursor-pointer shadow-xs'
                }`}
              >
                <ChevronLeft size={16} />
                {currentSlotIndex > 0 ? allWeekSlots[currentSlotIndex - 1].label : 'Trước'}
              </button>

              <span className="text-[12px] font-semibold text-white/80">
                {currentSlotIndex + 1} / {allWeekSlots.length}
              </span>

              <button
                type="button"
                disabled={currentSlotIndex >= allWeekSlots.length - 1}
                onClick={() => goToSlot(allWeekSlots[currentSlotIndex + 1])}
                className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-[13px] font-semibold border transition-colors ${
                  currentSlotIndex >= allWeekSlots.length - 1
                    ? 'bg-white/10 text-white/40 border-white/10 cursor-not-allowed'
                    : 'bg-white/90 hover:bg-white text-slate-800 border-white cursor-pointer shadow-xs'
                }`}
              >
                {currentSlotIndex < allWeekSlots.length - 1
                  ? allWeekSlots[currentSlotIndex + 1].label
                  : 'Tiếp'}
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* Optional Overview Info Drawer (keeps main study screen clean) */}
      <Drawer
        title="Tổng quan lộ trình"
        placement="bottom"
        height="auto"
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        styles={{
          wrapper: { maxHeight: '82vh' },
          body: { padding: '16px 20px 24px' },
        }}
      >
        <div className="max-w-2xl mx-auto flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {evaluated.code && <Tag color="geekblue">{evaluated.code}</Tag>}
            {evaluated.grade && <Tag color="blue">{evaluated.grade}</Tag>}
            {evaluated.targetScore && (
              <Tag color="gold" icon={<Target size={11} style={{ display: 'inline', marginRight: 4 }} />}>
                {evaluated.targetScore}
              </Tag>
            )}
            {evaluated.estimatedDuration && (
              <Tag icon={<Clock size={11} style={{ display: 'inline', marginRight: 4 }} />}>
                {evaluated.estimatedDuration}
              </Tag>
            )}
          </div>

          <h2 className="text-[17px] font-bold text-slate-900 m-0 leading-snug">
            {evaluated.title}
          </h2>

          {evaluated.description && (
            <p className="text-[13px] text-slate-600 m-0 leading-relaxed">
              {evaluated.description}
            </p>
          )}

          {/* Compact Phase Breakdown */}
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 divide-y divide-slate-200/70">
            {evaluated.nodes.map((phase) => (
              <div
                key={phase.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-800 truncate">
                    {phase.code ? `${phase.code}: ` : ''}
                    {phase.title}
                  </div>
                  {phase.badge && (
                    <div className="text-[11px] text-amber-700 font-medium">{phase.badge}</div>
                  )}
                </div>
                <span className="shrink-0 font-bold text-slate-700 inline-flex items-center gap-1">
                  {phase.stats.progressPercent === 100 && (
                    <CheckCircle2 size={14} className="text-emerald-600" />
                  )}
                  {phase.stats.completedTasks}/{phase.stats.totalTasks}
                </span>
              </div>
            ))}
          </div>

          {isAdmin && (
            <div className="pt-1">
              <Button
                block
                icon={<Settings size={14} />}
                onClick={() => {
                  setInfoOpen(false);
                  navigate('/admin/roadmaps');
                }}
              >
                Quản lý & chỉnh sửa lộ trình (Admin)
              </Button>
            </div>
          )}
        </div>
      </Drawer>
    </div>
  );
};

export default RoadmapDetail;
