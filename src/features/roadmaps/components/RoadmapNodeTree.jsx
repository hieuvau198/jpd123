import React, { useState } from 'react';
import { message } from 'antd';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Lock,
  Play,
  Flag,
  CheckCircle2,
} from 'lucide-react';
import { ROADMAP_TASK_TYPE_MAP, TASK_MODE_LABELS } from '../utils/roadmapUtils';

const TASK_DOT_COLOR = {
  flashcard: '#2563eb',
  quiz: '#16a34a',
  exam: '#d97706',
  reading: '#ea580c',
  chem_quiz: '#0d9488',
  chem_reaction: '#d97706',
  note: '#64748b',
};

/**
 * Compact, single-tap, thumb-friendly task row.
 * Entire row is clickable: launches practice directly, toggles manual note,
 * or shows a gentle toast if content is upcoming.
 */
export const CompactTaskRow = ({
  task,
  isNextTask = false,
  togglingTaskId = null,
  onOpenTask,
  onToggleManual,
}) => {
  const typeCfg = ROADMAP_TASK_TYPE_MAP[task.type] || ROADMAP_TASK_TYPE_MAP.flashcard;
  const dotColor = TASK_DOT_COLOR[task.type] || '#64748b';
  const modeLabel = task.mode && task.mode !== 'review' ? TASK_MODE_LABELS[task.mode] : '';

  const isCompleted = task.isCompleted;
  const isUpcoming = !task.isAvailable;
  const isInProgress = task.status === 'in_progress';
  const isBusy = togglingTaskId === task.id;

  const handleRowClick = () => {
    if (isBusy) return;
    if (task.isNote) {
      onToggleManual?.(task, !isCompleted);
      return;
    }
    if (isUpcoming) {
      message.info('Học liệu này đang được biên soạn và sẽ tự mở khi cập nhật.');
      return;
    }
    onOpenTask?.(task);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleRowClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleRowClick();
        }
      }}
      className={`w-full text-left flex items-center gap-3 px-3.5 py-3 transition-colors select-none cursor-pointer active:bg-slate-100/90 ${
        isNextTask
          ? 'bg-blue-50/75 hover:bg-blue-50'
          : isUpcoming
            ? 'bg-white/60 hover:bg-slate-50/80'
            : 'bg-white hover:bg-slate-50/90'
      }`}
    >
      {/* Left Status Glyph */}
      <div className="shrink-0 flex items-center justify-center">
        {task.isNote ? (
          <span
            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors ${
              isCompleted
                ? 'bg-emerald-500 border-emerald-500 text-white'
                : 'border-slate-300 bg-white text-transparent'
            }`}
          >
            <Check size={14} strokeWidth={3} />
          </span>
        ) : isCompleted ? (
          <span className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center">
            <Check size={14} strokeWidth={3} />
          </span>
        ) : isNextTask ? (
          <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Play size={11} fill="currentColor" className="ml-0.5" />
          </span>
        ) : isUpcoming ? (
          <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <Lock size={12} />
          </span>
        ) : isInProgress ? (
          <span className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 border border-amber-300 flex items-center justify-center">
            <Clock size={12} />
          </span>
        ) : (
          <span className="w-6 h-6 rounded-full border-2 border-slate-300 bg-white flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
          </span>
        )}
      </div>

      {/* Middle Title + 1-Line Meta */}
      <div className="min-w-0 flex-1">
        <div
          className={`text-[14px] leading-snug font-semibold ${
            isUpcoming
              ? 'text-slate-500'
              : isCompleted
                ? 'text-slate-600'
                : 'text-slate-900'
          }`}
        >
          {task.displayTitle}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[12px] text-slate-500">
          <span className="inline-flex items-center gap-1 font-medium text-slate-600">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: dotColor }}
            />
            {typeCfg.shortLabel}
          </span>

          {modeLabel && <span className="text-slate-400">· {modeLabel}</span>}

          {task.estimatedMinutes > 0 && (
            <span className="text-slate-400">· {task.estimatedMinutes}p</span>
          )}

          {task.bestScore !== null && (
            <span
              className={`font-semibold ${
                isCompleted ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              · {task.bestScore}%
            </span>
          )}

          {task.modeProgressSummary && (
            <span className="text-amber-600 font-medium">· {task.modeProgressSummary}</span>
          )}

          {isUpcoming && <span className="text-slate-400">· Sắp mở</span>}
        </div>

        {task.isNote && task.description && (
          <div className="text-[12px] text-slate-500 mt-1 leading-relaxed line-clamp-2">
            {task.description}
          </div>
        )}
      </div>

      {/* Right Action Cue */}
      <div className="shrink-0 flex items-center">
        {task.isNote ? (
          <span
            className={`text-[12px] font-semibold px-2.5 py-1 rounded-full ${
              isCompleted
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {isCompleted ? 'Đã xong' : 'Tick xong'}
          </span>
        ) : isUpcoming ? null : isNextTask ? (
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-blue-600 text-white text-[12px] font-semibold shadow-xs">
            Học
            <ChevronRight size={13} />
          </span>
        ) : (
          <ChevronRight size={18} className="text-slate-300" />
        )}
      </div>
    </div>
  );
};

/**
 * Lightweight recursive sub-group renderer for nodes deeper than session level (depth >= 4).
 * Uses hairline indentation instead of nested cards so mobile stays spacious.
 */
const NestedSubGroup = ({
  node,
  nextTaskId,
  togglingTaskId,
  onOpenTask,
  onToggleManual,
}) => {
  const [open, setOpen] = useState(true);
  const stats = node.stats || { completedTasks: 0, totalTasks: 0 };

  return (
    <div className="border-t border-slate-100">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full text-left bg-slate-50/70 hover:bg-slate-100/70 border-0 px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {open ? (
            <ChevronDown size={14} className="text-slate-400 shrink-0" />
          ) : (
            <ChevronRight size={14} className="text-slate-400 shrink-0" />
          )}
          {node.code && (
            <span className="text-[11px] font-bold text-slate-500 shrink-0">{node.code}</span>
          )}
          <span className="text-[13px] font-semibold text-slate-700 truncate">{node.title}</span>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 shrink-0">
          {stats.completedTasks}/{stats.totalTasks}
        </span>
      </button>

      {open && (
        <div className="pl-3 border-l-2 border-slate-200 ml-3 divide-y divide-slate-100">
          {(node.tasks || []).map((task) => (
            <CompactTaskRow
              key={task.id}
              task={task}
              isNextTask={Boolean(nextTaskId && task.id === nextTaskId)}
              togglingTaskId={togglingTaskId}
              onOpenTask={onOpenTask}
              onToggleManual={onToggleManual}
            />
          ))}
          {(node.children || []).map((grandChild) => (
            <NestedSubGroup
              key={grandChild.id}
              node={grandChild}
              nextTaskId={nextTaskId}
              togglingTaskId={togglingTaskId}
              onOpenTask={onOpenTask}
              onToggleManual={onToggleManual}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Single clean white sheet representing a Session / Unit / Gate.
 * Expanded by default for zero-friction mobile access; tap header to collapse if desired.
 */
const SessionSheet = ({
  node,
  nextTaskId,
  togglingTaskId,
  onOpenTask,
  onToggleManual,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const stats = node.stats || { completedTasks: 0, totalTasks: 0, progressPercent: 0 };
  const isGate = node.nodeType === 'gate';
  const isDone = stats.totalTasks > 0 && stats.completedTasks >= stats.totalTasks;
  const hasTasks = Array.isArray(node.tasks) && node.tasks.length > 0;
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;

  return (
    <section
      className={`rounded-2xl bg-white shadow-sm overflow-hidden border ${
        isGate ? 'border-amber-200' : 'border-slate-200/80'
      }`}
    >
      {/* Compact Session Header */}
      <button
        type="button"
        onClick={() => setCollapsed((v) => !v)}
        className={`w-full text-left border-0 px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
          isGate
            ? 'bg-amber-50/90 hover:bg-amber-50'
            : 'bg-slate-50/85 hover:bg-slate-100/75'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {node.code && (
            <span
              className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                isGate
                  ? 'bg-amber-500 text-white'
                  : isDone
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-200/80 text-slate-700'
              }`}
            >
              {isGate && <Flag size={10} />}
              {node.code}
            </span>
          )}
          <span className="text-[13px] sm:text-[14px] font-bold text-slate-800 truncate">
            {node.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {node.badge && (
            <span className="hidden sm:inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
              {node.badge}
            </span>
          )}
          <span
            className={`text-[12px] font-semibold inline-flex items-center gap-1 ${
              isDone ? 'text-emerald-600' : 'text-slate-500'
            }`}
          >
            {isDone && <CheckCircle2 size={13} />}
            {stats.completedTasks}/{stats.totalTasks}
          </span>
          {collapsed ? (
            <ChevronRight size={16} className="text-slate-400" />
          ) : (
            <ChevronDown size={16} className="text-slate-400" />
          )}
        </div>
      </button>

      {/* Tasks & Deeper Children */}
      {!collapsed && (
        <div className="divide-y divide-slate-100">
          {hasTasks &&
            node.tasks.map((task) => (
              <CompactTaskRow
                key={task.id}
                task={task}
                isNextTask={Boolean(nextTaskId && task.id === nextTaskId)}
                togglingTaskId={togglingTaskId}
                onOpenTask={onOpenTask}
                onToggleManual={onToggleManual}
              />
            ))}

          {hasChildren &&
            node.children.map((child) => (
              <NestedSubGroup
                key={child.id}
                node={child}
                nextTaskId={nextTaskId}
                togglingTaskId={togglingTaskId}
                onOpenTask={onOpenTask}
                onToggleManual={onToggleManual}
              />
            ))}

          {!hasTasks && !hasChildren && (
            <div className="px-4 py-3 text-xs text-slate-400 italic">
              Chưa có bài học nào trong mục này.
            </div>
          )}
        </div>
      )}
    </section>
  );
};

/**
 * Renders the currently focused branch (e.g. a selected Week's Sessions, or a Phase's direct tasks/modules).
 * Zero nested card-in-card clutter.
 */
export const RoadmapFocusedBranch = ({
  node,
  nextTaskId = null,
  togglingTaskId = null,
  onOpenTask,
  onToggleManual,
}) => {
  if (!node) return null;
  const hasDirectTasks = Array.isArray(node.tasks) && node.tasks.length > 0;
  const children = Array.isArray(node.children) ? node.children : [];

  return (
    <div className="flex flex-col gap-3">
      {hasDirectTasks && (
        <section className="rounded-2xl bg-white shadow-sm overflow-hidden border border-slate-200/80 divide-y divide-slate-100">
          {node.tasks.map((task) => (
            <CompactTaskRow
              key={task.id}
              task={task}
              isNextTask={Boolean(nextTaskId && task.id === nextTaskId)}
              togglingTaskId={togglingTaskId}
              onOpenTask={onOpenTask}
              onToggleManual={onToggleManual}
            />
          ))}
        </section>
      )}

      {children.map((child) => (
        <SessionSheet
          key={child.id}
          node={child}
          nextTaskId={nextTaskId}
          togglingTaskId={togglingTaskId}
          onOpenTask={onOpenTask}
          onToggleManual={onToggleManual}
        />
      ))}
    </div>
  );
};

/**
 * Flat, grouped search/filter results view with breadcrumb headers (e.g. "GĐ 1 › T1 › Buổi 1").
 */
export const RoadmapFlatGroups = ({
  nodes = [],
  nextTaskId = null,
  togglingTaskId = null,
  onOpenTask,
  onToggleManual,
}) => {
  const groups = [];
  const walk = (list = [], path = []) => {
    list.forEach((node) => {
      const nextPath = [...path, node.code || node.title];
      if (Array.isArray(node.tasks) && node.tasks.length > 0) {
        groups.push({
          id: node.id,
          breadcrumb: nextPath.join(' › '),
          title: node.title,
          tasks: node.tasks,
        });
      }
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children, nextPath);
      }
    });
  };
  walk(nodes, []);

  return (
    <div className="flex flex-col gap-3">
      {groups.map((grp) => (
        <section
          key={grp.id}
          className="rounded-2xl bg-white shadow-sm overflow-hidden border border-slate-200/80"
        >
          <div className="px-3.5 py-2 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold text-slate-600 truncate">
              {grp.breadcrumb}
            </span>
            <span className="text-[11px] text-slate-400 shrink-0">{grp.tasks.length} bài</span>
          </div>
          <div className="divide-y divide-slate-100">
            {grp.tasks.map((task) => (
              <CompactTaskRow
                key={task.id}
                task={task}
                isNextTask={Boolean(nextTaskId && task.id === nextTaskId)}
                togglingTaskId={togglingTaskId}
                onOpenTask={onOpenTask}
                onToggleManual={onToggleManual}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

export default RoadmapFocusedBranch;
