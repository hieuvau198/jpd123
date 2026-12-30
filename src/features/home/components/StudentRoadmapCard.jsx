import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Map, Play, CheckCircle2, ChevronRight } from 'lucide-react';
import { getUserHistory } from '@/shared/services/historyService';
import {
  getAssignedRoadmapsForUser,
  getUserRoadmapProgress,
  loadContentAvailabilityMap,
} from '@/features/roadmaps/services/roadmapService';
import {
  collectReferencedCatalogTypes,
  evaluateRoadmapTree,
} from '@/features/roadmaps/utils/roadmapUtils';

const StudentRoadmapCard = ({ user }) => {
  const navigate = useNavigate();
  const [featuredRoadmap, setFeaturedRoadmap] = useState(null);

  const isStudent = Boolean(user?.id && user.role !== 'Admin' && user.role !== 'Teacher');

  useEffect(() => {
    if (!isStudent) {
      setFeaturedRoadmap(null);
      return;
    }

    let cancelled = false;

    const loadPrimaryRoadmap = async () => {
      try {
        const [{ roadmaps: list, assignmentMap }, history, progress] = await Promise.all([
          getAssignedRoadmapsForUser(user, false),
          getUserHistory(user.id, false),
          getUserRoadmapProgress(user.id, false),
        ]);

        if (cancelled || !Array.isArray(list) || list.length === 0) {
          if (!cancelled) setFeaturedRoadmap(null);
          return;
        }

        const joinedList = list.filter((rm) => assignmentMap?.[rm.id]?.isJoined);
        const candidateList = joinedList.length > 0 ? joinedList : list;

        const catalogTypes = new Set();
        candidateList.forEach((rm) => {
          collectReferencedCatalogTypes(rm).forEach((t) => catalogTypes.add(t));
        });
        const avail = await loadContentAvailabilityMap([...catalogTypes], false);

        if (cancelled) return;

        const evaluatedList = candidateList.map((rm) => {
          const manualIds = progress?.[rm.id]?.completedTaskIds || [];
          return evaluateRoadmapTree(rm, history || {}, manualIds, avail || {});
        });

        // Pick 1 single roadmap: prefer in-progress -> incomplete -> first assigned
        const picked =
          evaluatedList.find(
            (r) => r.summary.progressPercent > 0 && r.summary.progressPercent < 100
          ) ||
          evaluatedList.find((r) => r.summary.progressPercent < 100) ||
          evaluatedList[0];

        setFeaturedRoadmap(picked || null);
      } catch (err) {
        console.error('Failed to load student roadmap on Home:', err);
      }
    };

    loadPrimaryRoadmap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStudent, user?.id]);

  if (!isStudent || !featuredRoadmap) return null;

  const { summary, nextTask } = featuredRoadmap;
  const isDone = summary.totalTasks > 0 && summary.progressPercent === 100;
  const overviewUrl = `/roadmap/${encodeURIComponent(featuredRoadmap.id)}`;
  const directTaskUrl = !isDone && nextTask?.route ? nextTask.route : overviewUrl;
  const ctaLabel = isDone
    ? 'Xem lại'
    : summary.completedTasks > 0
    ? 'Làm tiếp'
    : 'Bắt đầu';

  return (
    <div className="mb-5 rounded-2xl bg-white border-2 border-indigo-500/80 shadow-md hover:shadow-lg transition-all overflow-hidden select-none">
      <div
        role="button"
        tabIndex={0}
        onClick={() => navigate(overviewUrl)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(overviewUrl);
          }
        }}
        className="px-4 pt-3.5 pb-3 cursor-pointer hover:bg-slate-50/70 transition-colors"
      >
        <div className="flex items-start justify-between gap-2.5 mb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Map size={19} />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 leading-none mb-1">
                Lộ trình của bạn
              </div>
              <div className="text-[15px] sm:text-[16px] font-bold text-slate-900 truncate leading-snug">
                {featuredRoadmap.shortTitle || featuredRoadmap.title}
              </div>
            </div>
          </div>

          <span
            className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 ${
              isDone
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-indigo-50 text-indigo-700'
            }`}
          >
            {isDone && <CheckCircle2 size={13} />}
            {summary.progressPercent}%
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${summary.progressPercent}%`,
              backgroundColor: isDone ? '#16a34a' : '#4f46e5',
            }}
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between text-[12px] text-slate-500 font-medium">
          <span>
            Hoàn thành {summary.completedTasks}/{summary.totalTasks} bài
          </span>
          <span className="text-indigo-600 font-semibold inline-flex items-center gap-0.5">
            Xem lộ trình <ChevronRight size={13} />
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate(directTaskUrl)}
        className="w-full text-left px-4 py-2.5 bg-indigo-50/80 hover:bg-indigo-100/80 active:bg-indigo-100 border-t border-indigo-100 border-x-0 border-b-0 flex items-center justify-between gap-3 cursor-pointer transition-colors"
      >
        <div className="min-w-0 flex-1">
          {nextTask ? (
            <div className="text-[13px] font-semibold text-slate-800 truncate">
              <span className="text-indigo-600 mr-1">Tiếp:</span>
              {nextTask.displayTitle}
            </div>
          ) : (
            <div className="text-[13px] font-semibold text-emerald-700 truncate">
              Đã hoàn thành toàn bộ lộ trình
            </div>
          )}
        </div>

        <span className="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-indigo-600 text-white text-[12px] font-bold shadow-xs">
          {!isDone && <Play size={11} fill="currentColor" />}
          <span>{ctaLabel}</span>
          {isDone && <ChevronRight size={13} />}
        </span>
      </button>
    </div>
  );
};

export default StudentRoadmapCard;
