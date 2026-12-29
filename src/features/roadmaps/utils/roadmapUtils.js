import { getPracticeRoute } from '@/shared/utils/practiceRouteUtils';

export const ROADMAP_NODE_TYPES = [
  { value: 'phase', label: 'Giai đoạn (Phase)', color: '#4f46e5', bg: '#eef2ff' },
  { value: 'stage', label: 'Chặng (Stage)', color: '#7c3aed', bg: '#f5f3ff' },
  { value: 'module', label: 'Chuyên đề (Module)', color: '#0284c7', bg: '#e0f2fe' },
  { value: 'unit', label: 'Bài / Unit', color: '#0891b2', bg: '#ecfeff' },
  { value: 'week', label: 'Tuần (Week)', color: '#0d9488', bg: '#f0fdfa' },
  { value: 'session', label: 'Buổi học (Session)', color: '#2563eb', bg: '#eff6ff' },
  { value: 'milestone', label: 'Cột mốc (Milestone)', color: '#d97706', bg: '#fffbeb' },
  { value: 'gate', label: 'Cổng kiểm định (Gate)', color: '#dc2626', bg: '#fef2f2' },
  { value: 'group', label: 'Nhóm con (Group)', color: '#475569', bg: '#f8fafc' },
];

export const ROADMAP_NODE_TYPE_MAP = Object.fromEntries(
  ROADMAP_NODE_TYPES.map((t) => [t.value, t])
);

export const ROADMAP_TASK_TYPES = [
  {
    value: 'flashcard',
    label: 'Từ vựng',
    shortLabel: 'Từ vựng',
    color: '#1677ff',
    bg: '#e6f4ff',
    catalogType: 'flashcards',
  },
  {
    value: 'quiz',
    label: 'Bài Học / Lý thuyết',
    shortLabel: 'Bài Học',
    color: '#16a34a',
    bg: '#f0fdf4',
    catalogType: 'quizzes',
  },
  {
    value: 'exam',
    label: 'Đề kiểm tra / Thi thử',
    shortLabel: 'Kiểm tra',
    color: '#d97706',
    bg: '#fffbeb',
    catalogType: 'exams',
  },
  {
    value: 'reading',
    label: 'Đọc hiểu',
    shortLabel: 'Reading',
    color: '#ea580c',
    bg: '#fff7ed',
    catalogType: 'readings',
  },
  {
    value: 'chem_quiz',
    label: 'Hóa học (Quiz)',
    shortLabel: 'Hóa Quiz',
    color: '#0d9488',
    bg: '#f0fdfa',
    catalogType: 'chem_quiz',
  },
  {
    value: 'chem_reaction',
    label: 'Phản ứng hóa học',
    shortLabel: 'Phản ứng',
    color: '#d97706',
    bg: '#fffbeb',
    catalogType: 'chem_reaction',
  },
  {
    value: 'note',
    label: 'Hướng dẫn / Tự ôn (Tick tay)',
    shortLabel: 'Tự ôn',
    color: '#64748b',
    bg: '#f1f5f9',
    catalogType: null,
  },
];

export const ROADMAP_TASK_TYPE_MAP = Object.fromEntries(
  ROADMAP_TASK_TYPES.map((t) => [t.value, t])
);

export const TASK_MODE_LABELS = {
  study: 'Học từ',
  test: 'Kiểm tra từ',
  flashcard: 'Ôn thẻ SRS',
  learn: 'Học lý thuyết',
  practice: 'Thực hành',
  real_exam: 'Thi bấm giờ',
  exam_practice: 'Luyện đề & chữa sâu',
  review: 'Ôn tập / Chữa lỗi',
};

export const generateRoadmapItemId = (prefix = 'node') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export const normalizeTask = (task = {}, index = 0) => ({
  id: String(task.id || generateRoadmapItemId('task')).trim(),
  order: Number.isFinite(Number(task.order)) ? Number(task.order) : index + 1,
  title: String(task.title || '').trim(),
  description: String(task.description || '').trim(),
  type: ROADMAP_TASK_TYPE_MAP[task.type] ? task.type : 'flashcard',
  targetId: String(task.targetId || '').trim(),
  mode: String(task.mode || '').trim(),
  required: task.required !== false,
  minScore:
    task.minScore !== undefined && task.minScore !== null && task.minScore !== ''
      ? Math.max(0, Math.min(100, Number(task.minScore) || 0))
      : null,
  estimatedMinutes:
    task.estimatedMinutes !== undefined && task.estimatedMinutes !== null && task.estimatedMinutes !== ''
      ? Math.max(0, Number(task.estimatedMinutes) || 0)
      : null,
});

export const normalizeNode = (node = {}, index = 0) => {
  const rawTasks = Array.isArray(node.tasks) ? node.tasks : [];
  const rawChildren = Array.isArray(node.children) ? node.children : [];

  return {
    id: String(node.id || generateRoadmapItemId('node')).trim(),
    code: String(node.code || '').trim(),
    title: String(node.title || `Phần ${index + 1}`).trim(),
    subtitle: String(node.subtitle || '').trim(),
    description: String(node.description || '').trim(),
    nodeType: ROADMAP_NODE_TYPE_MAP[node.nodeType] ? node.nodeType : 'module',
    order: Number.isFinite(Number(node.order)) ? Number(node.order) : index + 1,
    badge: String(node.badge || '').trim(),
    ...(node.unlockRule ? { unlockRule: node.unlockRule } : {}),
    ...(node.meta && typeof node.meta === 'object' ? { meta: node.meta } : {}),
    tasks: rawTasks
      .map((t, idx) => normalizeTask(t, idx))
      .sort((a, b) => (a.order || 0) - (b.order || 0)),
    children: rawChildren
      .map((child, idx) => normalizeNode(child, idx))
      .sort((a, b) => (a.order || 0) - (b.order || 0)),
  };
};

export const normalizeRoadmap = (raw = {}) => {
  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  return {
    ...raw,
    id: String(raw.id || '').trim(),
    code: String(raw.code || '').trim(),
    title: String(raw.title || 'Lộ trình chưa đặt tên').trim(),
    shortTitle: String(raw.shortTitle || '').trim(),
    description: String(raw.description || '').trim(),
    subject: String(raw.subject || 'Tiếng Anh').trim(),
    grade: String(raw.grade || 'Tự do').trim(),
    targetScore: String(raw.targetScore || '').trim(),
    estimatedDuration: String(raw.estimatedDuration || '').trim(),
    tags: Array.isArray(raw.tags) ? raw.tags.filter(Boolean) : [],
    status: raw.status || 'active',
    order: Number.isFinite(Number(raw.order)) ? Number(raw.order) : 0,
    isPublic: Boolean(raw.isPublic),
    schemaVersion: Number(raw.schemaVersion) || 1,
    nodes: rawNodes
      .map((n, idx) => normalizeNode(n, idx))
      .sort((a, b) => (a.order || 0) - (b.order || 0)),
  };
};

/**
 * Collects all catalog collection types referenced by tasks in a roadmap.
 */
export const collectReferencedCatalogTypes = (roadmap) => {
  const types = new Set();
  const walk = (nodes = []) => {
    nodes.forEach((node) => {
      (node.tasks || []).forEach((task) => {
        const cfg = ROADMAP_TASK_TYPE_MAP[task.type];
        if (cfg?.catalogType && task.targetId) {
          types.add(cfg.catalogType);
        }
      });
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children);
      }
    });
  };
  walk(roadmap?.nodes || []);
  return [...types];
};

/**
 * Computes structural summary counts recursively for any roadmap.
 */
export const computeRoadmapStructureStats = (roadmap) => {
  let nodeCount = 0;
  let taskCount = 0;
  let requiredTaskCount = 0;
  let maxDepth = 0;

  const walk = (nodes = [], depth = 1) => {
    nodes.forEach((node) => {
      nodeCount += 1;
      if (depth > maxDepth) maxDepth = depth;
      (node.tasks || []).forEach((task) => {
        taskCount += 1;
        if (task.required !== false) requiredTaskCount += 1;
      });
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children, depth + 1);
      }
    });
  };

  walk(roadmap?.nodes || []);
  return {
    phaseCount: Array.isArray(roadmap?.nodes) ? roadmap.nodes.length : 0,
    nodeCount,
    taskCount,
    requiredTaskCount,
    maxDepth,
  };
};

export const resolveTaskRouteMode = (task = {}) => {
  const type = String(task.type || '').trim();
  const rawMode = String(task.mode || '').trim().toLowerCase();
  if (!rawMode) return null;

  if (type === 'quiz') {
    if (rawMode === 'learn' || rawMode === 'practice') return rawMode;
    return null;
  }
  if (type === 'exam') {
    if (rawMode === 'real' || rawMode === 'real_exam') return 'real';
    if (rawMode === 'practice' || rawMode === 'exam_practice') return 'practice';
    return null;
  }
  if (type === 'flashcard') {
    if (rawMode === 'study' || rawMode === 'studying') return 'studying';
    if (rawMode === 'test') return 'test';
    if (rawMode === 'flashcard' || rawMode === 'view') return 'view';
    return null;
  }
  return null;
};

/**
 * Evaluates a single task against user history, manual completions, and live content availability.
 */
export const evaluateTaskState = (
  task,
  userHistory = {},
  manualCompletedSet = new Set(),
  availabilityMap = null,
  roadmapId = null
) => {
  const cfg = ROADMAP_TASK_TYPE_MAP[task.type] || ROADMAP_TASK_TYPE_MAP.flashcard;
  const isNote = task.type === 'note' || !cfg.catalogType;
  const resolvedMode = resolveTaskRouteMode(task);
  const quizTaskMode = task.type === 'quiz' ? resolvedMode : null;

  const qs = new URLSearchParams();
  if (resolvedMode) qs.set('mode', resolvedMode);
  if (roadmapId) qs.set('roadmapId', String(roadmapId));
  const queryStr = qs.toString();
  const routeQuery = queryStr ? `?${queryStr}` : '';
  const route = !isNote && task.targetId ? getPracticeRoute(task.type, task.targetId, routeQuery) : null;

  let isAvailable = isNote;
  let liveTitle = null;
  let catalogItem = null;

  if (!isNote && task.targetId) {
    if (!availabilityMap) {
      // Availability map not loaded -> assume available if targetId is set
      isAvailable = true;
    } else {
      const colMap = availabilityMap[cfg.catalogType];
      if (colMap && Object.prototype.hasOwnProperty.call(colMap, task.targetId)) {
        isAvailable = true;
        catalogItem = colMap[task.targetId] || null;
        liveTitle = catalogItem?.title || null;
      } else {
        isAvailable = false;
      }
    }
  }

  const historyEntry = task.targetId ? userHistory?.[task.targetId] : null;
  const historyModes =
    historyEntry?.modes && typeof historyEntry.modes === 'object' ? historyEntry.modes : null;
  const isManualCompleted = manualCompletedSet.has(task.id);

  const passThreshold =
    task.minScore !== null && task.minScore !== undefined ? Number(task.minScore) : 60;

  let bestScore = historyEntry ? Number(historyEntry.completion) || 0 : null;
  let attempts = historyEntry ? Number(historyEntry.attempts) || 0 : 0;
  let lastAccessed = historyEntry?.lastAccessed || null;
  let isAutoCompleted = false;
  let modeProgressSummary = null;

  if (!isNote && historyEntry) {
    if (task.type === 'document') {
      isAutoCompleted = attempts > 0;
    } else if (task.type === 'quiz' && historyModes) {
      if (quizTaskMode) {
        const modeEntry = historyModes[quizTaskMode] || null;
        bestScore = modeEntry ? Number(modeEntry.completion) || 0 : null;
        attempts = modeEntry ? Number(modeEntry.attempts) || 0 : 0;
        lastAccessed = modeEntry?.lastAccessed || null;
        isAutoCompleted = bestScore !== null && bestScore >= passThreshold;
      } else {
        const catalogModes = Array.isArray(catalogItem?.availableModes)
          ? catalogItem.availableModes.filter((m) => m === 'learn' || m === 'practice')
          : [];
        const historyAvailModes = Array.isArray(historyEntry.availableModes)
          ? historyEntry.availableModes.filter((m) => m === 'learn' || m === 'practice')
          : [];
        const expectedModes =
          catalogModes.length > 0
            ? catalogModes
            : historyAvailModes.length > 0
              ? historyAvailModes
              : ['learn', 'practice'];

        const totalModeScore = expectedModes.reduce(
          (sum, m) => sum + (Number(historyModes[m]?.completion) || 0),
          0
        );
        bestScore =
          expectedModes.length > 0 ? Math.round(totalModeScore / expectedModes.length) : bestScore;

        const passedModesCount = expectedModes.filter(
          (m) => (Number(historyModes[m]?.completion) || 0) >= passThreshold
        ).length;
        const allModesPassed =
          expectedModes.length > 0 && passedModesCount === expectedModes.length;

        isAutoCompleted = allModesPassed && bestScore >= passThreshold;
        if (expectedModes.length > 1 && !isAutoCompleted) {
          modeProgressSummary = `${passedModesCount}/${expectedModes.length} chế độ`;
        }
      }
    } else if (
      (task.type === 'exam' || task.type === 'flashcard') &&
      resolvedMode &&
      resolvedMode !== 'view' &&
      historyModes &&
      historyModes[resolvedMode]
    ) {
      const modeEntry = historyModes[resolvedMode];
      bestScore = Number(modeEntry.completion) || 0;
      attempts = Number(modeEntry.attempts) || 0;
      lastAccessed = modeEntry?.lastAccessed || lastAccessed;
      isAutoCompleted = bestScore >= passThreshold;
    } else {
      isAutoCompleted = bestScore >= passThreshold;
    }
  }

  const isCompleted = isAutoCompleted || isManualCompleted;

  let status = 'ready';
  if (isCompleted) {
    status = 'completed';
  } else if (!isAvailable) {
    status = 'upcoming';
  } else if (attempts > 0) {
    status = 'in_progress';
  }

  return {
    ...task,
    displayTitle: task.title || liveTitle || task.targetId || 'Nhiệm vụ',
    liveTitle,
    route,
    resolvedMode,
    isNote,
    isAvailable,
    bestScore,
    attempts,
    lastAccessed,
    passThreshold,
    isAutoCompleted,
    isManualCompleted,
    isCompleted,
    modeProgressSummary,
    status, // 'completed' | 'in_progress' | 'ready' | 'upcoming'
  };
};

/**
 * Recursively evaluates the entire roadmap tree, computing progress stats at every node
 * and locating the next actionable task with its full breadcrumb path.
 */
export const evaluateRoadmapTree = (
  roadmap,
  userHistory = {},
  manualCompletedIds = [],
  availabilityMap = null
) => {
  const normalized = normalizeRoadmap(roadmap);
  const manualSet = new Set(Array.isArray(manualCompletedIds) ? manualCompletedIds : []);

  let nextTask = null;
  let nextTaskPath = [];

  const evaluateNodes = (nodes = [], depth = 0, ancestorPath = []) =>
    nodes.map((node) => {
      const currentPath = [...ancestorPath, { id: node.id, code: node.code, title: node.title }];

      const evaluatedTasks = (node.tasks || []).map((task) => {
        const evalTask = evaluateTaskState(task, userHistory, manualSet, availabilityMap, normalized.id);
        if (
          !nextTask &&
          evalTask.required &&
          !evalTask.isCompleted &&
          evalTask.isAvailable
        ) {
          nextTask = evalTask;
          nextTaskPath = currentPath;
        }
        return evalTask;
      });

      const evaluatedChildren = evaluateNodes(node.children || [], depth + 1, currentPath);

      let totalTasks = 0;
      let requiredTasks = 0;
      let completedTasks = 0;
      let completedRequiredTasks = 0;
      let availableTasks = 0;
      let upcomingTasks = 0;

      evaluatedTasks.forEach((t) => {
        totalTasks += 1;
        if (t.isCompleted) completedTasks += 1;
        if (t.required) {
          requiredTasks += 1;
          if (t.isCompleted) completedRequiredTasks += 1;
        }
        if (t.isAvailable) availableTasks += 1;
        else upcomingTasks += 1;
      });

      evaluatedChildren.forEach((child) => {
        totalTasks += child.stats.totalTasks;
        requiredTasks += child.stats.requiredTasks;
        completedTasks += child.stats.completedTasks;
        completedRequiredTasks += child.stats.completedRequiredTasks;
        availableTasks += child.stats.availableTasks;
        upcomingTasks += child.stats.upcomingTasks;
      });

      const denom = requiredTasks > 0 ? requiredTasks : totalTasks;
      const num = requiredTasks > 0 ? completedRequiredTasks : completedTasks;
      const progressPercent = denom > 0 ? Math.round((num / denom) * 100) : 0;

      let nodeStatus = 'pending';
      if (denom > 0 && num >= denom) {
        nodeStatus = 'completed';
      } else if (num > 0 || evaluatedTasks.some((t) => t.status === 'in_progress') || evaluatedChildren.some((c) => c.stats.status === 'in_progress')) {
        nodeStatus = 'in_progress';
      } else if (totalTasks > 0 && availableTasks === 0) {
        nodeStatus = 'upcoming';
      }

      return {
        ...node,
        depth,
        tasks: evaluatedTasks,
        children: evaluatedChildren,
        stats: {
          totalTasks,
          requiredTasks,
          completedTasks,
          completedRequiredTasks,
          availableTasks,
          upcomingTasks,
          progressPercent,
          status: nodeStatus,
        },
      };
    });

  const evaluatedNodes = evaluateNodes(normalized.nodes, 0, []);

  const summary = evaluatedNodes.reduce(
    (acc, n) => {
      acc.totalTasks += n.stats.totalTasks;
      acc.requiredTasks += n.stats.requiredTasks;
      acc.completedTasks += n.stats.completedTasks;
      acc.completedRequiredTasks += n.stats.completedRequiredTasks;
      acc.availableTasks += n.stats.availableTasks;
      acc.upcomingTasks += n.stats.upcomingTasks;
      return acc;
    },
    {
      totalTasks: 0,
      requiredTasks: 0,
      completedTasks: 0,
      completedRequiredTasks: 0,
      availableTasks: 0,
      upcomingTasks: 0,
    }
  );

  const denom = summary.requiredTasks > 0 ? summary.requiredTasks : summary.totalTasks;
  const num = summary.requiredTasks > 0 ? summary.completedRequiredTasks : summary.completedTasks;
  summary.progressPercent = denom > 0 ? Math.round((num / denom) * 100) : 0;

  return {
    ...normalized,
    nodes: evaluatedNodes,
    summary,
    nextTask,
    nextTaskPath,
  };
};

/**
 * Filters evaluated roadmap nodes by search query and status filter while keeping matching ancestor paths.
 */
export const filterEvaluatedNodes = (nodes = [], { query = '', statusFilter = 'all' } = {}) => {
  const q = String(query || '').trim().toLowerCase();
  const hasFilter = Boolean(q) || statusFilter !== 'all';
  if (!hasFilter) return nodes;

  const taskMatches = (task) => {
    if (statusFilter === 'ready' && !(task.isAvailable && !task.isCompleted)) return false;
    if (statusFilter === 'incomplete' && task.isCompleted) return false;
    if (statusFilter === 'completed' && !task.isCompleted) return false;
    if (statusFilter === 'upcoming' && task.isAvailable) return false;
    if (q) {
      const hay = `${task.displayTitle} ${task.description} ${task.targetId} ${task.type}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  };

  const walk = (list = []) => {
    const result = [];
    list.forEach((node) => {
      const nodeTextMatch =
        q &&
        `${node.code} ${node.title} ${node.subtitle} ${node.badge} ${node.description}`
          .toLowerCase()
          .includes(q);

      const matchedTasks = nodeTextMatch && statusFilter === 'all'
        ? node.tasks
        : (node.tasks || []).filter(taskMatches);

      const matchedChildren =
        nodeTextMatch && statusFilter === 'all'
          ? node.children
          : walk(node.children || []);

      if (matchedTasks.length > 0 || matchedChildren.length > 0 || (nodeTextMatch && statusFilter === 'all')) {
        result.push({
          ...node,
          tasks: matchedTasks,
          children: matchedChildren,
        });
      }
    });
    return result;
  };

  return walk(nodes);
};

// ============================================================
// Recursive Tree Mutation Helpers (for Admin Visual Builder)
// ============================================================

export const insertChildNode = (nodes = [], parentId, newNode) => {
  if (!parentId) {
    return [...nodes, { ...newNode, order: nodes.length + 1 }];
  }
  return nodes.map((node) => {
    if (node.id === parentId) {
      const nextChildren = [...(node.children || []), { ...newNode, order: (node.children || []).length + 1 }];
      return { ...node, children: nextChildren };
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: insertChildNode(node.children, parentId, newNode) };
    }
    return node;
  });
};

export const updateNodeInTree = (nodes = [], targetNodeId, updater) =>
  nodes.map((node) => {
    if (node.id === targetNodeId) {
      return typeof updater === 'function' ? updater(node) : { ...node, ...updater };
    }
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: updateNodeInTree(node.children, targetNodeId, updater) };
    }
    return node;
  });

export const deleteNodeFromTree = (nodes = [], targetNodeId) =>
  nodes
    .filter((node) => node.id !== targetNodeId)
    .map((node, idx) => ({
      ...node,
      order: idx + 1,
      children: deleteNodeFromTree(node.children || [], targetNodeId),
    }));

export const moveNodeInTree = (nodes = [], targetNodeId, direction = -1) => {
  const idx = nodes.findIndex((n) => n.id === targetNodeId);
  if (idx !== -1) {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= nodes.length) return nodes;
    const copy = [...nodes];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    return copy.map((n, i) => ({ ...n, order: i + 1 }));
  }
  return nodes.map((node) => {
    if (Array.isArray(node.children) && node.children.length > 0) {
      return { ...node, children: moveNodeInTree(node.children, targetNodeId, direction) };
    }
    return node;
  });
};

export const upsertTaskInTree = (nodes = [], nodeId, taskData) =>
  updateNodeInTree(nodes, nodeId, (node) => {
    const tasks = Array.isArray(node.tasks) ? [...node.tasks] : [];
    const existingIdx = tasks.findIndex((t) => t.id === taskData.id);
    if (existingIdx !== -1) {
      tasks[existingIdx] = { ...tasks[existingIdx], ...taskData };
    } else {
      tasks.push({ ...taskData, order: tasks.length + 1 });
    }
    return {
      ...node,
      tasks: tasks.map((t, i) => ({ ...t, order: i + 1 })),
    };
  });

export const deleteTaskInTree = (nodes = [], nodeId, taskId) =>
  updateNodeInTree(nodes, nodeId, (node) => ({
    ...node,
    tasks: (node.tasks || [])
      .filter((t) => t.id !== taskId)
      .map((t, i) => ({ ...t, order: i + 1 })),
  }));

export const moveTaskInTree = (nodes = [], nodeId, taskId, direction = -1) =>
  updateNodeInTree(nodes, nodeId, (node) => {
    const tasks = [...(node.tasks || [])];
    const idx = tasks.findIndex((t) => t.id === taskId);
    if (idx === -1) return node;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= tasks.length) return node;
    const [item] = tasks.splice(idx, 1);
    tasks.splice(targetIdx, 0, item);
    return {
      ...node,
      tasks: tasks.map((t, i) => ({ ...t, order: i + 1 })),
    };
  });
