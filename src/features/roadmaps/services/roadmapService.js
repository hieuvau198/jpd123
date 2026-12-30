import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  arrayUnion,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/shared/services/firebase-config';
import { createCollectionService } from '@/shared/services/createCollectionService';
import {
  clearCatalogCache,
  getCatalog,
  refreshServerCatalogInBackground,
} from '@/shared/services/catalogService';
import { getAllCourses, clearCourseCache } from '@/shared/services/courseService';
import { getAllClasses, getClassesForStudent } from '@/shared/services/classService';
import { clearUserCache } from '@/shared/services/userService';
import {
  DYNAMIC_CACHE_TTL_MS,
  dedupeInFlight,
  invalidateCollectionCache,
  isAdminRoute,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';
import { normalizeRoadmap } from '../utils/roadmapUtils';

const ROADMAPS_COLLECTION = 'roadmaps';
const ROADMAPS_FULL_CATALOG = 'roadmaps_full';
const PROGRESS_COLLECTION = 'roadmap_progress';
const REQUESTS_COLLECTION = 'roadmap_requests';
const USER_PROFILE_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

const freshUserCache = {};
const freshUserCacheAt = {};

const clearFreshUserCache = () => {
  Object.keys(freshUserCache).forEach((k) => delete freshUserCache[k]);
  Object.keys(freshUserCacheAt).forEach((k) => delete freshUserCacheAt[k]);
};
registerCacheClearer(clearFreshUserCache, { scope: 'volatile' });

const getCachedFreshUser = async (sessionUser, forceRefresh = false) => {
  const uid = sessionUser?.id;
  if (!uid) return sessionUser;
  if (
    !forceRefresh &&
    freshUserCache[uid] &&
    isCacheFresh(freshUserCacheAt[uid], USER_PROFILE_CACHE_TTL_MS)
  ) {
    return freshUserCache[uid];
  }

  return dedupeInFlight(`roadmap_user:${uid}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (
      !forceRefresh &&
      freshUserCache[uid] &&
      isCacheFresh(freshUserCacheAt[uid], USER_PROFILE_CACHE_TTL_MS)
    ) {
      return freshUserCache[uid];
    }
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      const resolved = snap.exists() ? { id: snap.id, ...snap.data() } : sessionUser;
      freshUserCache[uid] = resolved;
      freshUserCacheAt[uid] = Date.now();
      return resolved;
    } catch {
      return sessionUser;
    }
  });
};

const baseService = createCollectionService({
  collectionName: ROADMAPS_COLLECTION,
  type: 'roadmap',
  label: 'roadmaps',
});

export const clearRoadmapCache = () =>
  Promise.all([baseService.clearCache(), clearCatalogCache(ROADMAPS_FULL_CATALOG)]);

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
  // On student pages, fetch full roadmaps via CDN-cached /api/catalog?type=roadmaps_full (0 client Firestore reads!)
  if (!forceRefresh && !isAdminRoute()) {
    const items = await getCatalog(ROADMAPS_FULL_CATALOG, {
      fallbackFetch: (force) => baseService.getAll(force),
    });
    return sortRoadmaps((items || []).map((item) => normalizeRoadmap(item)));
  }
  const items = await baseService.getAll(forceRefresh);
  return sortRoadmaps(items.map((item) => normalizeRoadmap(item)));
};

export const getRoadmapCatalog = async (forceRefresh = false) => {
  const items = await baseService.getCatalog(forceRefresh);
  return sortRoadmaps(items);
};

export const getRoadmapById = async (id, forceRefresh = false) => {
  if (!forceRefresh && !isAdminRoute()) {
    const all = await getAllRoadmaps(false);
    const found = (all || []).find((rm) => rm.id === id);
    if (found) return found;
  }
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
  clearRoadmapCache();
  refreshServerCatalogInBackground([ROADMAPS_COLLECTION, ROADMAPS_FULL_CATALOG]);
  return { success: true, id: docId, data: payload };
};

export const deleteRoadmap = async (id) => {
  if (!id) return { success: false };
  await deleteDoc(doc(db, ROADMAPS_COLLECTION, id));
  clearRoadmapCache();
  refreshServerCatalogInBackground([ROADMAPS_COLLECTION, ROADMAPS_FULL_CATALOG]);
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

const GUEST_ROADMAP_PROGRESS_KEY = 'guest_roadmap_progress_v1';

export const getGuestRoadmapProgress = () => {
  try {
    const raw = localStorage.getItem(GUEST_ROADMAP_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const toggleGuestManualTaskCompletion = (roadmapId, taskId, completed) => {
  if (!roadmapId || !taskId) return [];
  try {
    const currentAll = getGuestRoadmapProgress();
    const currentEntry = currentAll[roadmapId] || { completedTaskIds: [] };
    const nextSet = new Set(
      Array.isArray(currentEntry.completedTaskIds) ? currentEntry.completedTaskIds : []
    );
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
    localStorage.setItem(GUEST_ROADMAP_PROGRESS_KEY, JSON.stringify(nextAll));
    return completedTaskIds;
  } catch {
    return [];
  }
};

export const getEffectiveRoadmapProgress = async (userId, forceRefresh = false) => {
  if (userId) {
    return getUserRoadmapProgress(userId, forceRefresh);
  }
  return getGuestRoadmapProgress();
};

export const toggleManualTaskCompletion = async (userId, roadmapId, taskId, completed) => {
  if (!roadmapId || !taskId) return [];
  if (!userId) {
    return toggleGuestManualTaskCompletion(roadmapId, taskId, completed);
  }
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

  if (forceRefresh) {
    await invalidateCollectionCache(uniqueTypes);
  }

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
    const allRoadmaps = await getAllRoadmaps(forceRefresh);
    const assignmentMap = {};
    const visibleRoadmaps = allRoadmaps.filter(
      (rm) => rm.status !== 'archived' && rm.status !== 'draft'
    );
    visibleRoadmaps.forEach((rm) => {
      assignmentMap[rm.id] = {
        direct: false,
        courseIds: [],
        courseNames: [],
        isPublic: Boolean(rm.isPublic),
        isJoined: false,
      };
    });
    return { roadmaps: visibleRoadmaps, assignmentMap };
  }

  const isStaff = sessionUser.role === 'Admin' || sessionUser.role === 'Teacher';

  const [allRoadmaps, allCourses, studentClasses, freshUser] = await Promise.all([
    getAllRoadmaps(forceRefresh),
    getAllCourses(forceRefresh),
    isStaff ? Promise.resolve([]) : getClassesForStudent(sessionUser.id, forceRefresh),
    isStaff ? Promise.resolve(sessionUser) : getCachedFreshUser(sessionUser, forceRefresh),
  ]);

  const allClasses = studentClasses || [];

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

// ============================================================
// Student Roadmap Enrollment Requests & Admin Approval
// ============================================================
const sortRequestsNewestFirst = (items = []) =>
  [...items].sort((a, b) => {
    const tA = a.createdAt?.toMillis?.() || (a.createdAt ? new Date(a.createdAt).getTime() : 0) || 0;
    const tB = b.createdAt?.toMillis?.() || (b.createdAt ? new Date(b.createdAt).getTime() : 0) || 0;
    return tB - tA;
  });

export const getAllRoadmapRequests = async () => {
  try {
    const snap = await getDocs(collection(db, REQUESTS_COLLECTION));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return sortRequestsNewestFirst(items);
  } catch (error) {
    console.error('Error fetching roadmap enrollment requests:', error);
    return [];
  }
};

export const getPendingRoadmapRequestCount = async () => {
  try {
    const q = query(collection(db, REQUESTS_COLLECTION), where('status', '==', 'pending'));
    const snap = await getDocs(q);
    return snap.size;
  } catch (error) {
    console.error('Error counting pending roadmap requests:', error);
    return 0;
  }
};

export const getRoadmapRequestsByStudent = async (studentId) => {
  if (!studentId) return [];
  try {
    const q = query(collection(db, REQUESTS_COLLECTION), where('studentId', '==', studentId));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    return sortRequestsNewestFirst(items);
  } catch (error) {
    console.error('Error fetching student roadmap requests:', error);
    return [];
  }
};

export const createRoadmapRequest = async ({
  studentId,
  studentName = '',
  studentUsername = '',
  roadmapId,
  roadmapTitle = '',
  roadmapCode = '',
  note = '',
}) => {
  if (!studentId || !roadmapId) {
    throw new Error('Thiếu thông tin học sinh hoặc lộ trình');
  }

  const q = query(collection(db, REQUESTS_COLLECTION), where('studentId', '==', studentId));
  const existingSnap = await getDocs(q);
  const duplicate = existingSnap.docs.find((d) => {
    const data = d.data();
    return data.roadmapId === roadmapId && data.status === 'pending';
  });

  if (duplicate) {
    return {
      success: true,
      alreadyPending: true,
      data: { id: duplicate.id, ...duplicate.data() },
    };
  }

  const nowIso = new Date().toISOString();
  const payload = {
    studentId,
    studentName: String(studentName || studentUsername || studentId).trim(),
    studentUsername: String(studentUsername || '').trim(),
    roadmapId,
    roadmapTitle: String(roadmapTitle || roadmapId).trim(),
    roadmapCode: String(roadmapCode || '').trim(),
    status: 'pending',
    note: String(note || '').trim(),
    reviewedAt: null,
    reviewedBy: null,
    createdAt: nowIso,
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(collection(db, REQUESTS_COLLECTION), payload);
  return {
    success: true,
    alreadyPending: false,
    data: { id: docRef.id, ...payload },
  };
};

export const cancelRoadmapRequest = async (requestId) => {
  if (!requestId) return { success: false };
  await deleteDoc(doc(db, REQUESTS_COLLECTION, requestId));
  return { success: true };
};

export const approveRoadmapRequests = async (requests = [], reviewerName = '') => {
  const valid = (requests || []).filter(
    (r) => r && r.id && r.studentId && r.roadmapId && r.status === 'pending'
  );
  if (valid.length === 0) return { success: true, approvedCount: 0 };

  const nowIso = new Date().toISOString();
  const ops = [];

  valid.forEach((req) => {
    ops.push((batch) =>
      batch.update(doc(db, REQUESTS_COLLECTION, req.id), {
        status: 'approved',
        reviewedAt: nowIso,
        reviewedBy: reviewerName || '',
        updatedAt: serverTimestamp(),
      })
    );
    ops.push((batch) =>
      batch.set(
        doc(db, 'users', req.studentId),
        { roadmapIds: arrayUnion(req.roadmapId) },
        { merge: true }
      )
    );
  });

  const BATCH_LIMIT = 400;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((fn) => fn(batch));
    await batch.commit();
  }

  clearUserCache();
  return { success: true, approvedCount: valid.length };
};

export const rejectRoadmapRequests = async (requests = [], reviewerName = '') => {
  const valid = (requests || []).filter((r) => r && r.id && r.status === 'pending');
  if (valid.length === 0) return { success: true, rejectedCount: 0 };

  const nowIso = new Date().toISOString();
  const ops = valid.map((req) => (batch) =>
    batch.update(doc(db, REQUESTS_COLLECTION, req.id), {
      status: 'rejected',
      reviewedAt: nowIso,
      reviewedBy: reviewerName || '',
      updatedAt: serverTimestamp(),
    })
  );

  const BATCH_LIMIT = 400;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((fn) => fn(batch));
    await batch.commit();
  }

  return { success: true, rejectedCount: valid.length };
};

