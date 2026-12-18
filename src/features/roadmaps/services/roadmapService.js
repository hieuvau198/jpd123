import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/shared/services/firebase-config';
import { createCollectionService } from '@/shared/services/createCollectionService';
import { getCatalog } from '@/shared/services/catalogService';
import { getAllCourses, clearCourseCache } from '@/shared/services/courseService';
import { getAllClasses } from '@/shared/services/classService';
import { clearUserCache } from '@/shared/services/userService';
import {
  DYNAMIC_CACHE_TTL_MS,
  dedupeInFlight,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';
import { normalizeRoadmap } from '../utils/roadmapUtils';

const ROADMAPS_COLLECTION = 'roadmaps';
const PROGRESS_COLLECTION = 'roadmap_progress';

const baseService = createCollectionService({
  collectionName: ROADMAPS_COLLECTION,
  type: 'roadmap',
  label: 'roadmaps',
});

export const clearRoadmapCache = () => {
  baseService.clearCache();
};

const sortRoadmaps = (list = []) =>
  [...list].sort((a, b) => {
    const orderDiff = (Number(a?.order) || 0) - (Number(b?.order) || 0);
    if (orderDiff !== 0) return orderDiff;
    return String(a?.title || a?.id || '').localeCompare(
      String(b?.title || b?.id || ''),
      'vi',
      { numeric: true, sensitivity: 'base' }
    );
  });

export const getAllRoadmaps = async (forceRefresh = false) => {
  const items = await baseService.getAll(forceRefresh);
  return sortRoadmaps(items.map((item) => normalizeRoadmap(item)));
};

export const getRoadmapCatalog = async (forceRefresh = false) => {
  const items = await baseService.getCatalog(forceRefresh);
  return sortRoadmaps(items);
};

export const getRoadmapById = async (id, forceRefresh = false) => {
  const item = await baseService.getById(id, forceRefresh);
  return item ? normalizeRoadmap(item) : null;
};

export const saveRoadmap = async (roadmapData) => {
  const normalized = normalizeRoadmap(roadmapData);
  const docId =
    normalized.id ||
    `roadmap-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const nowIso = new Date().toISOString();
  const payload = {
    ...normalized,
    id: docId,
    updatedAt: nowIso,
    createdAt: normalized.createdAt || nowIso,
  };
  await setDoc(doc(db, ROADMAPS_COLLECTION, docId), payload);
  baseService.clearCache();
  return { success: true, id: docId, data: payload };
};

export const deleteRoadmap = async (id) => {
  if (!id) return { success: false };
  await deleteDoc(doc(db, ROADMAPS_COLLECTION, id));
  baseService.clearCache();
  return { success: true };
};

// ============================================================
// Manual Task Progress (for 'note' / self-study / manual ticks)
// ============================================================
const progressCache = {};
const progressCacheAt = {};

export const clearRoadmapProgressCache = (userId = null) => {
  if (userId) {
    delete progressCache[userId];
    delete progressCacheAt[userId];
  } else {
    Object.keys(progressCache).forEach((k) => delete progressCache[k]);
    Object.keys(progressCacheAt).forEach((k) => delete progressCacheAt[k]);
  }
};

registerCacheClearer(() => clearRoadmapProgressCache(), { scope: 'volatile' });

export const getUserRoadmapProgress = async (userId, forceRefresh = false) => {
  if (!userId) return {};
  if (
    !forceRefresh &&
    progressCache[userId] &&
    isCacheFresh(progressCacheAt[userId], DYNAMIC_CACHE_TTL_MS)
  ) {
    return progressCache[userId];
  }

  return dedupeInFlight(`roadmap_progress:${userId}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    try {
      const snap = await getDoc(doc(db, PROGRESS_COLLECTION, userId));
      const data = snap.exists() ? snap.data()?.roadmaps || {} : {};
      progressCache[userId] = data;
      progressCacheAt[userId] = Date.now();
      return data;
    } catch (error) {
      console.error('Error fetching roadmap progress:', error);
      return {};
    }
  });
};

export const toggleManualTaskCompletion = async (userId, roadmapId, taskId, completed) => {
  if (!userId || !roadmapId || !taskId) return [];
  const currentAll = await getUserRoadmapProgress(userId);
  const currentEntry = currentAll[roadmapId] || { completedTaskIds: [] };
  const nextSet = new Set(Array.isArray(currentEntry.completedTaskIds) ? currentEntry.completedTaskIds : []);
  if (completed) {
    nextSet.add(taskId);
  } else {
    nextSet.delete(taskId);
  }
  const completedTaskIds = [...nextSet];
  const nextAll = {
    ...currentAll,
    [roadmapId]: {
      ...currentEntry,
      completedTaskIds,
      updatedAt: new Date().toISOString(),
    },
  };

  await setDoc(doc(db, PROGRESS_COLLECTION, userId), { roadmaps: nextAll }, { merge: true });
  progressCache[userId] = nextAll;
  progressCacheAt[userId] = Date.now();
  return completedTaskIds;
};

// ============================================================
// Live Content Availability Loader (via CDN-cached /api/catalog)
// ============================================================
export const loadContentAvailabilityMap = async (catalogTypes = [], forceRefresh = false) => {
  const uniqueTypes = [...new Set((catalogTypes || []).filter(Boolean))];
  if (uniqueTypes.length === 0) return {};

  const entries = await Promise.all(
    uniqueTypes.map(async (colType) => {
      try {
        const items = await getCatalog(colType, {
          forceRefresh,
          fallbackFetch: async () => {
            const snap = await getDocs(collection(db, colType));
            return snap.docs.map((d) => {
              const docData = d.data() || {};
              return {
                id: d.id,
                title: docData.title,
                ...(Array.isArray(docData.availableModes)
                  ? { availableModes: docData.availableModes }
                  : {}),
              };
            });
          },
        });
        const map = {};
        (items || []).forEach((it) => {
          if (it?.id) map[it.id] = it;
        });
        return [colType, map];
      } catch (err) {
        console.warn(`Unable to load catalog "${colType}" for roadmap availability:`, err);
        return [colType, {}];
      }
    })
  );

  return Object.fromEntries(entries);
};

// ============================================================
// Roadmap Assignment Resolution (Courses + Individual Students)
// ============================================================
export const getAssignedRoadmapsForUser = async (sessionUser, forceRefresh = false) => {
  if (!sessionUser?.id) {
    return { roadmaps: [], assignmentMap: {} };
  }

  const isStaff = sessionUser.role === 'Admin' || sessionUser.role === 'Teacher';

  const [allRoadmaps, allCourses, allClasses, freshUserSnap] = await Promise.all([
    getAllRoadmaps(forceRefresh),
    getAllCourses(forceRefresh),
    getAllClasses(forceRefresh),
    getDoc(doc(db, 'users', sessionUser.id)).catch(() => null),
  ]);

  const freshUser = freshUserSnap?.exists()
    ? { id: freshUserSnap.id, ...freshUserSnap.data() }
    : sessionUser;

  const assignmentMap = {};
  const ensureEntry = (roadmapId) => {
    if (!assignmentMap[roadmapId]) {
      assignmentMap[roadmapId] = {
        direct: false,
        courseIds: [],
        courseNames: [],
        isPublic: false,
        isJoined: false,
      };
    }
    return assignmentMap[roadmapId];
  };

  // 1. Direct student assignment
  const directRoadmapIds = Array.isArray(freshUser.roadmapIds) ? freshUser.roadmapIds : [];
  directRoadmapIds.forEach((rid) => {
    if (rid) {
      const entry = ensureEntry(rid);
      entry.direct = true;
      entry.isJoined = true;
    }
  });

  // 2. Course-based assignment (student enrolled in any class belonging to a course)
  const enrolledCourseIds = new Set();
  (allClasses || []).forEach((cls) => {
    const sids = Array.isArray(cls.studentIds) ? cls.studentIds : [];
    if (sids.includes(sessionUser.id) && cls.courseId) {
      enrolledCourseIds.add(cls.courseId);
    }
  });

  const coursesMap = Object.fromEntries((allCourses || []).map((c) => [c.id, c]));
  enrolledCourseIds.forEach((courseId) => {
    const course = coursesMap[courseId];
    if (!course) return;
    const cRoadmaps = Array.isArray(course.roadmapIds) ? course.roadmapIds : [];
    cRoadmaps.forEach((rid) => {
      if (!rid) return;
      const entry = ensureEntry(rid);
      entry.isJoined = true;
      if (!entry.courseIds.includes(course.id)) {
        entry.courseIds.push(course.id);
        entry.courseNames.push(course.name || course.id);
      }
    });
  });

  // 3. Public roadmaps
  allRoadmaps.forEach((rm) => {
    if (rm.isPublic) {
      ensureEntry(rm.id).isPublic = true;
    }
  });

  if (isStaff) {
    // Staff sees all roadmaps; also attach all courses using each roadmap for quick overview
    allCourses.forEach((course) => {
      (course.roadmapIds || []).forEach((rid) => {
        if (!rid) return;
        const entry = ensureEntry(rid);
        if (!entry.courseIds.includes(course.id)) {
          entry.courseIds.push(course.id);
          entry.courseNames.push(course.name || course.id);
        }
      });
    });
    return { roadmaps: allRoadmaps, assignmentMap };
  }

  const visibleRoadmaps = allRoadmaps.filter(
    (rm) =>
      rm.status !== 'archived' &&
      (rm.status !== 'draft' || Boolean(assignmentMap[rm.id]?.isJoined))
  );

  return { roadmaps: visibleRoadmaps, assignmentMap };
};

/**
 * Admin helper: sync which courses and individual students have a specific roadmap assigned.
 */
export const syncRoadmapAssignments = async (
  roadmapId,
  { targetCourseIds = [], targetStudentIds = [], allCourses = [], allStudents = [] }
) => {
  if (!roadmapId) return { success: false };

  const targetCourseSet = new Set((targetCourseIds || []).filter(Boolean));
  const targetStudentSet = new Set((targetStudentIds || []).filter(Boolean));

  const ops = [];

  (allCourses || []).forEach((course) => {
    const current = Array.isArray(course.roadmapIds) ? course.roadmapIds : [];
    const hasIt = current.includes(roadmapId);
    const shouldHave = targetCourseSet.has(course.id);
    if (hasIt !== shouldHave) {
      const nextIds = shouldHave
        ? [...new Set([...current, roadmapId])]
        : current.filter((id) => id !== roadmapId);
      ops.push((batch) =>
        batch.update(doc(db, 'courses', course.id), {
          roadmapIds: nextIds,
          updatedAt: serverTimestamp(),
        })
      );
    }
  });

  (allStudents || []).forEach((student) => {
    const current = Array.isArray(student.roadmapIds) ? student.roadmapIds : [];
    const hasIt = current.includes(roadmapId);
    const shouldHave = targetStudentSet.has(student.id);
    if (hasIt !== shouldHave) {
      const nextIds = shouldHave
        ? [...new Set([...current, roadmapId])]
        : current.filter((id) => id !== roadmapId);
      ops.push((batch) =>
        batch.update(doc(db, 'users', student.id), {
          roadmapIds: nextIds,
        })
      );
    }
  });

  const BATCH_LIMIT = 400;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((fn) => fn(batch));
    await batch.commit();
  }

  clearCourseCache();
  clearUserCache();
  return { success: true, updatedCount: ops.length };
};
