import React from 'react';
import { Button, Progress, Tag, Tooltip } from 'antd';
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Circle,
  Clock,
  Play,
  RotateCcw,
  BookOpen,
  FileQuestion,
  ClipboardCheck,
  BookMarked,
  Wrench,
  Mic,
  Swords,
  FlaskConical,
  Beaker,
  FileText,
  Puzzle,
  Sparkles,
  Flag,
  Layers,
  Calendar,
  ListChecks,
  CheckSquare,
  Square,
  Lock,
} from 'lucide-react';
import {
  ROADMAP_NODE_TYPE_MAP,
  ROADMAP_TASK_TYPE_MAP,
  TASK_MODE_LABELS,
} from '../utils/roadmapUtils';

const TASK_ICON_MAP = {
  flashcard: BookOpen,
  quiz: FileQuestion,
  exam: ClipboardCheck,
  reading: BookMarked,
  repair: Wrench,
  phonetic: Mic,
  speak: Mic,
  defense: Swords,
  chem_quiz: FlaskConical,
  chem_reaction: Beaker,
  other_quiz: Puzzle,
  document: FileText,
  note: Sparkles,
};

const NODE_ICON_MAP = {
  phase: Flag,
  stage: Flag,
  module: Layers,
  unit: Layers,
  week: Calendar,
  session: ListChecks,
  milestone: Flag,
  gate: ClipboardCheck,
  group: Layers,
};

const TaskRow = ({
  task,
  index,
  isNextTask = false,
  togglingTaskId = null,
  onOpenTask,
  onToggleManual,
}) => {
  const typeCfg = ROADMAP_TASK_TYPE_MAP[task.type] || ROADMAP_TASK_TYPE_MAP.flashcard;
  const IconComp = TASK_ICON_MAP[task.type] || BookOpen;
  const modeLabel = task.mode ? TASK_MODE_LABELS[task.mode] || task.mode : '';

  const isCompleted = task.isCompleted;
  const isUpcoming = !task.isAvailable;
  const isInProgress = task.status === 'in_progress';

  return (
    <div
      className={`group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border transition-all ${
        isNextTask
          ? 'bg-indigo-50/90 border-indigo-300 shadow-sm ring-1 ring-indigo-200'
          : isCompleted
            ? 'bg-emerald-50/60 border-emerald-200/80'
            : isUpcoming
              ? 'bg-slate-50/70 border-slate-200/70 opacity-80'
              : 'bg-white border-slate-200/90 hover:border-indigo-300 hover:shadow-xs'
      }`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {/* Status / Order indicator */}
        <div className="shrink-0 mt-0.5">
          {task.isNote ? (
            <button
              type="button"
              disabled={togglingTaskId === task.id}
              onClick={() => onToggleManual?.(task, !isCompleted)}
              className="cursor-pointer bg-transparent border-0 p-0 flex items-center justify-center text-emerald-600 hover:scale-110 transition-transform"
              title={isCompleted ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu đã hoàn thành'}
            >
              {isCompleted ? (
                <CheckSquare size={18} className="text-emerald-600" />
              ) : (
                <Square size={18} className="text-slate-400" />
              )}
            </button>
          ) : isCompleted ? (
            <CheckCircle2 size={18} className="text-emerald-600" />
          ) : isUpcoming ? (
            <Lock size={16} className="text-slate-400 mt-0.5" />
          ) : isInProgress ? (
            <Clock size={18} className="text-amber-500" />
          ) : (
            <Circle size={18} className={isNextTask ? 'text-indigo-500' : 'text-slate-300'} />
          )}
        </div>

        {/* Task Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400">#{index + 1}</span>
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold"
              style={{ color: typeCfg.color, backgroundColor: typeCfg.bg }}
            >
              <IconComp size={11} />
              {typeCfg.shortLabel}
            </span>
            {modeLabel && (
              <span className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-600">
                {modeLabel}
              </span>
            )}
            {!task.required && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-500">
                Tùy chọn
              </span>
            )}
            {isNextTask && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-600 text-white">
                Nhiệm vụ kế tiếp
              </span>
            )}
          </div>

          <div
            className={`text-sm font-semibold mt-0.5 leading-snug ${
              isCompleted ? 'text-slate-700' : 'text-slate-900'
            }`}
          >
            {task.displayTitle}
          </div>

          {task.description && (
            <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">{task.description}</div>
          )}

          <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500">
            {task.estimatedMinutes > 0 && (
              <span className="inline-flex items-center gap-1">
                <Clock size={11} /> {task.estimatedMinutes} phút
              </span>
            )}
            {!task.isNote && task.minScore !== null && task.minScore !== undefined && (
              <span>Mục tiêu: ≥ {task.minScore}%</span>
            )}
            {task.bestScore !== null && (
              <span
                className={`font-semibold ${
                  task.isCompleted ? 'text-emerald-700' : 'text-amber-600'
                }`}
              >
                Cao nhất: {task.bestScore}% ({task.attempts} lần)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Action Area */}
      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
        {task.isNote ? (
          <Button
            size="small"
            type={isCompleted ? 'default' : 'primary'}
            ghost={!isCompleted}
            loading={togglingTaskId === task.id}
            onClick={() => onToggleManual?.(task, !isCompleted)}
          >
            {isCompleted ? 'Đã xong' : 'Đánh dấu xong'}
          </Button>
        ) : isUpcoming ? (
          <Tooltip title={`Mã học liệu "${task.targetId}" đang được biên soạn và sẽ tự mở khi cập nhật`}>
            <Tag color="default" style={{ margin: 0, borderRadius: 8 }}>
              Sắp ra mắt
            </Tag>
          </Tooltip>
        ) : (
          <>
            {!isCompleted && (
              <Tooltip title="Đánh dấu hoàn thành thủ công">
                <Button
                  size="small"
                  type="text"
                  loading={togglingTaskId === task.id}
                  onClick={() => onToggleManual?.(task, true)}
                  icon={<CheckCircle2 size={14} className="text-slate-400 hover:text-emerald-600" />}
                />
              </Tooltip>
            )}
            {task.isManualCompleted && !task.isAutoCompleted && (
              <Tooltip title="Bỏ đánh dấu thủ công">
                <Button
                  size="small"
                  type="text"
                  loading={togglingTaskId === task.id}
                  onClick={() => onToggleManual?.(task, false)}
                  icon={<RotateCcw size={13} className="text-slate-400" />}
                />
              </Tooltip>
            )}
            <Button
              size="small"
              type={isNextTask ? 'primary' : isCompleted ? 'default' : 'primary'}
              ghost={!isNextTask && !isCompleted}
              icon={isCompleted ? <RotateCcw size={13} /> : <Play size={13} />}
              onClick={() => onOpenTask?.(task)}
            >
              {isCompleted ? 'Làm lại' : isInProgress ? 'Tiếp tục' : 'Bắt đầu'}
            </Button>
          </>
        )}
      </div>
    </div>
  );
};

/**
 * Recursive node renderer supporting arbitrary N-level hierarchy
 * (e.g. Phase -> Week -> Session -> Sub-part -> Tasks, or deeper).
 */
const RoadmapNodeBranch = ({
  node,
  depth = 0,
  expandedIds,
  onToggleExpand,
  nextTaskId,
  togglingTaskId,
  onOpenTask,
  onToggleManual,
}) => {
  const isExpanded = expandedIds.has(node.id);
  const typeCfg = ROADMAP_NODE_TYPE_MAP[node.nodeType] || ROADMAP_NODE_TYPE_MAP.module;
  const NodeIcon = NODE_ICON_MAP[node.nodeType] || Layers;
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  const hasTasks = Array.isArray(node.tasks) && node.tasks.length > 0;
  const stats = node.stats || {
    totalTasks: 0,
    completedTasks: 0,
    availableTasks: 0,
    progressPercent: 0,
    status: 'pending',
  };

  const isTopLevel = depth === 0;
  const isSecondLevel = depth === 1;

  const containerClasses = isTopLevel
    ? 'rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-md overflow-hidden'
    : isSecondLevel
      ? 'rounded-xl bg-slate-50/80 border border-slate-200/80 overflow-hidden'
      : 'rounded-xl bg-white border border-slate-200/70 overflow-hidden';

  const headerPadding = isTopLevel ? 'px-4 py-3.5 sm:px-5 sm:py-4' : 'px-3.5 py-2.5';

  return (
    <div id={`roadmap-node-${node.id}`} className={containerClasses}>
      {/* Node Header */}
      <button
        type="button"
        onClick={() => onToggleExpand(node.id)}
        className={`w-full text-left bg-transparent border-0 cursor-pointer flex items-start sm:items-center justify-between gap-3 transition-colors hover:bg-slate-50/90 ${headerPadding}`}
      >
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <div
            className="shrink-0 flex items-center justify-center rounded-lg mt-0.5"
            style={{
              width: isTopLevel ? 36 : 26,
              height: isTopLevel ? 36 : 26,
              backgroundColor: stats.status === 'completed' ? '#dcfce7' : typeCfg.bg,
              color: stats.status === 'completed' ? '#15803d' : typeCfg.color,
            }}
          >
            {stats.status === 'completed' ? (
              <CheckCircle2 size={isTopLevel ? 19 : 15} />
            ) : (
              <NodeIcon size={isTopLevel ? 18 : 14} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {node.code && (
                <span
                  className="px-2 py-0.5 rounded-md text-[11px] font-bold"
                  style={{ backgroundColor: typeCfg.bg, color: typeCfg.color }}
                >
                  {node.code}
                </span>
              )}
              <span
                className={`font-bold leading-snug ${
                  isTopLevel
                    ? 'text-base sm:text-lg text-slate-900'
                    : isSecondLevel
                      ? 'text-sm sm:text-[15px] text-slate-800'
                      : 'text-sm text-slate-800'
                }`}
              >
                {node.title}
              </span>
              {node.badge && (
                <Tag
                  color={node.nodeType === 'gate' ? 'red' : 'gold'}
                  style={{ margin: 0, fontSize: 11, borderRadius: 6 }}
                >
                  {node.badge}
                </Tag>
              )}
            </div>

            {node.subtitle && (
              <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">{node.subtitle}</div>
            )}
          </div>
        </div>

        {/* Right Progress Summary */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex flex-col items-end min-w-[110px]">
            <div className="text-xs font-bold text-slate-700">
              {stats.completedTasks}/{stats.totalTasks} bài ({stats.progressPercent}%)
            </div>
            <div className="w-28">
              <Progress
                percent={stats.progressPercent}
                size="small"
                showInfo={false}
                strokeColor={stats.progressPercent === 100 ? '#16a34a' : '#4f46e5'}
                style={{ margin: 0 }}
              />
            </div>
          </div>

          <span className="sm:hidden text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
            {stats.progressPercent}%
          </span>

          <span className="text-slate-400">
            {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
          </span>
        </div>
      </button>

      {/* Node Body */}
      {isExpanded && (
        <div
          className={`border-t border-slate-100 ${
            isTopLevel
              ? 'p-3.5 sm:p-5 bg-slate-50/40'
              : 'px-3 py-3 sm:px-4 bg-white/80'
          }`}
        >
          {node.description && (
            <div className="text-xs sm:text-sm text-slate-600 mb-3 px-3 py-2 rounded-xl bg-indigo-50/50 border border-indigo-100 leading-relaxed">
              {node.description}
            </div>
          )}

          {/* Direct Tasks inside this node */}
          {hasTasks && (
            <div className="flex flex-col gap-2 mb-3 last:mb-0">
              {node.tasks.map((task, idx) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  index={idx}
                  isNextTask={Boolean(nextTaskId && task.id === nextTaskId)}
                  togglingTaskId={togglingTaskId}
                  onOpenTask={onOpenTask}
                  onToggleManual={onToggleManual}
                />
              ))}
            </div>
          )}

          {/* Nested Child Nodes (Recursive — supports unlimited depth) */}
          {hasChildren && (
            <div
              className={`flex flex-col gap-2.5 ${
                depth >= 1 ? 'pl-2.5 sm:pl-4 border-l-2 border-indigo-100' : ''
              }`}
            >
              {node.children.map((child) => (
                <RoadmapNodeBranch
                  key={child.id}
                  node={child}
                  depth={depth + 1}
                  expandedIds={expandedIds}
                  onToggleExpand={onToggleExpand}
                  nextTaskId={nextTaskId}
                  togglingTaskId={togglingTaskId}
                  onOpenTask={onOpenTask}
                  onToggleManual={onToggleManual}
                />
              ))}
            </div>
          )}

          {!hasTasks && !hasChildren && (
            <div className="text-xs text-slate-400 italic py-2 text-center">
              Chưa có nhiệm vụ nào trong mục này.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const RoadmapNodeTree = ({
  nodes = [],
  expandedIds,
  onToggleExpand,
  nextTaskId = null,
  togglingTaskId = null,
  onOpenTask,
  onToggleManual,
}) => {
  return (
    <div className="flex flex-col gap-4">
      {nodes.map((node) => (
        <RoadmapNodeBranch
          key={node.id}
          node={node}
          depth={0}
          expandedIds={expandedIds}
          onToggleExpand={onToggleExpand}
          nextTaskId={nextTaskId}
          togglingTaskId={togglingTaskId}
          onOpenTask={onOpenTask}
          onToggleManual={onToggleManual}
        />
      ))}
    </div>
  );
};

export default RoadmapNodeTree;
