// src/firebase/userService.js
import { db } from './firebase-config';
import { 
  collection, getDocs, getDoc, doc, addDoc, updateDoc, deleteDoc, 
  serverTimestamp, query, where, orderBy, limit,
  writeBatch, arrayUnion, arrayRemove, getCountFromServer, runTransaction
} from 'firebase/firestore'; 
import titlesData from '@/shared/data/titles.json';
import {
  CONTENT_CACHE_TTL_MS,
  DYNAMIC_CACHE_TTL_MS,
  dedupeInFlight,
  getEffectiveContentTtl,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';
import { clearSlotCache } from './slotService';
import { clearMissionCache } from './missionService';

const COLLECTION_NAME = 'users';
const GROUPS_COLLECTION = 'groups';
const CLASSES_COLLECTION = 'classes';
const HISTORY_COLLECTION = 'history';
const MISSIONS_COLLECTION = 'missions';
const SLOTS_COLLECTION = 'slots';
const FIRESTORE_BATCH_LIMIT = 450;
const FIRESTORE_IN_LIMIT = 30;

const userCache = {
  teachers: null,
  teachersAt: 0,
  admins: null,
  adminsAt: 0,
  rankByKey: {},
  rankByKeyAt: {},
};

export const clearUserCache = () => {
  userCache.teachers = null;
  userCache.teachersAt = 0;
  userCache.admins = null;
  userCache.adminsAt = 0;
  userCache.rankByKey = {};
  userCache.rankByKeyAt = {};
};

registerCacheClearer(() => {
  userCache.rankByKey = {};
  userCache.rankByKeyAt = {};
}, { scope: 'volatile' });

registerCacheClearer(clearUserCache, { scope: 'content' });

export const getAllGroups = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, GROUPS_COLLECTION));
    return querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error("Error fetching groups:", error);
    return [];
  }
};

export const getAllUsers = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
    const users = [];
    querySnapshot.forEach((doc) => {
      users.push({ id: doc.id, ...doc.data() });
    });
    return users;
  } catch (error) {
    console.error("Error fetching users:", error);
    return [];
  }
};

export const getAllTeachers = async (forceRefresh = false) => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (!forceRefresh && userCache.teachers && isCacheFresh(userCache.teachersAt, ttl)) {
    return userCache.teachers;
  }

  return dedupeInFlight(`users:teachers:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (!forceRefresh && userCache.teachers && isCacheFresh(userCache.teachersAt, ttl)) {
      return userCache.teachers;
    }
    try {
      const q = query(collection(db, COLLECTION_NAME), where('role', '==', 'Teacher'));
      const querySnapshot = await getDocs(q);
      const teachers = querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      teachers.sort((a, b) =>
        String(a.name || a.username || '').localeCompare(
          String(b.name || b.username || ''),
          'vi',
          { sensitivity: 'base' }
        )
      );
      userCache.teachers = teachers;
      userCache.teachersAt = Date.now();
      return teachers;
    } catch (error) {
      console.error("Error fetching teachers:", error);
      return [];
    }
  });
};

const getAdminUsers = async () => {
  const ttl = getEffectiveContentTtl(CONTENT_CACHE_TTL_MS);
  if (userCache.admins && isCacheFresh(userCache.adminsAt, ttl)) {
    return userCache.admins;
  }
  return dedupeInFlight('users:admins', async () => {
    if (userCache.admins && isCacheFresh(userCache.adminsAt, ttl)) {
      return userCache.admins;
    }
    const q = query(collection(db, COLLECTION_NAME), where('role', '==', 'Admin'));
    const snap = await getDocs(q);
    const admins = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    userCache.admins = admins;
    userCache.adminsAt = Date.now();
    return admins;
  });
};

/**
 * Computes a student's coin rank without downloading the entire users collection.
 * Uses Firestore server-side count aggregations (2 aggregation reads + cached admin list).
 */
export const getUserRankByCoins = async (user, forceRefresh = false) => {
  if (!user?.id && !user?.username) {
    return { rank: null, totalStudents: 0 };
  }

  const coins = Number(user.personal_coins) || 0;
  const userId = user.id || user.username;
  const cacheKey = `${userId}:${coins}:${user.role || ''}`;

  if (
    !forceRefresh &&
    userCache.rankByKey[cacheKey] &&
    isCacheFresh(userCache.rankByKeyAt[cacheKey], DYNAMIC_CACHE_TTL_MS)
  ) {
    return userCache.rankByKey[cacheKey];
  }

  return dedupeInFlight(`users:rank:${cacheKey}`, async () => {
    if (
      !forceRefresh &&
      userCache.rankByKey[cacheKey] &&
      isCacheFresh(userCache.rankByKeyAt[cacheKey], DYNAMIC_CACHE_TTL_MS)
    ) {
      return userCache.rankByKey[cacheKey];
    }

    try {
      const [totalCountSnap, higherCountSnap, admins] = await Promise.all([
        getCountFromServer(collection(db, COLLECTION_NAME)),
        getCountFromServer(
          query(collection(db, COLLECTION_NAME), where('personal_coins', '>', coins))
        ),
        getAdminUsers(),
      ]);

      const totalUsers = totalCountSnap.data().count || 0;
      const totalStudents = Math.max(0, totalUsers - admins.length);

      let rank = null;
      if (user.role !== 'Admin') {
        const adminsAbove = admins.filter(
          (a) => (Number(a.personal_coins) || 0) > coins
        ).length;
        const studentsAbove = Math.max(0, (higherCountSnap.data().count || 0) - adminsAbove);
        rank = studentsAbove + 1;
      }

      const result = { rank, totalStudents };
      userCache.rankByKey[cacheKey] = result;
      userCache.rankByKeyAt[cacheKey] = Date.now();
      return result;
    } catch (error) {
      console.error('Error computing user rank with count aggregation:', error);
      return { rank: null, totalStudents: 0 };
    }
  });
};

export const getUserById = async (userId) => {
  if (!userId) return null;
  try {
    const docSnap = await getDoc(doc(db, COLLECTION_NAME, String(userId)));
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    const q = query(collection(db, COLLECTION_NAME), where('username', '==', String(userId)), limit(1));
    const qSnap = await getDocs(q);
    if (!qSnap.empty) {
      const d = qSnap.docs[0];
      return { id: d.id, ...d.data() };
    }
    return null;
  } catch (error) {
    console.error('Error fetching user by id:', error);
    return null;
  }
};

const slugifyCompact = (str) => {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
};

const resolveUniqueStudentUsername = async (baseUsername) => {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  const existingSet = new Set();
  snapshot.forEach((d) => {
    existingSet.add(d.id.toLowerCase());
    const uname = d.data()?.username;
    if (uname) existingSet.add(String(uname).trim().toLowerCase());
  });

  if (!existingSet.has(baseUsername.toLowerCase())) {
    return baseUsername;
  }

  let suffix = 2;
  while (existingSet.has(`${baseUsername}${suffix}`.toLowerCase())) {
    suffix += 1;
  }
  return `${baseUsername}${suffix}`;
};

export const createUser = async (userData) => {
  try {
    const { groupIds, ...userFields } = userData;
    const defaultTitleInfo = titlesData[0] || { title: 'Noob', minLevel: 1 };
    const role = userFields.role || 'Student';
    const isStudent = role === 'Student';

    let finalUsername = userFields.username?.trim() || '';
    let finalPassword = userFields.password?.trim() || '';

    if (isStudent && !finalUsername) {
      const cleanPhone = (userFields.phone || '').replace(/\s+/g, '').trim();
      let baseUsername = '';
      if (cleanPhone && cleanPhone !== 'Chưa rõ') {
        baseUsername = cleanPhone;
      } else {
        const gradeSlug = slugifyCompact(userFields.grade || 'Khác');
        const nameSlug = slugifyCompact(userFields.name || '');
        baseUsername = `${gradeSlug}${nameSlug}` || 'student';
      }
      finalUsername = await resolveUniqueStudentUsername(baseUsername);
    }

    if (isStudent && !finalPassword) {
      finalPassword = finalUsername;
    }

    const payload = {
      role: 'Student',
      status: userFields.status || 'active',
      ...userFields,
      username: finalUsername,
      password: finalPassword,
      grade: role === 'Teacher' ? (userFields.grade || '') : (userFields.grade || 'Khác'),
      ...(isStudent
        ? {
            phone: userFields.phone?.trim() || 'Chưa rõ',
            parentPhone: userFields.parentPhone?.trim() || 'Chưa rõ',
            school: userFields.school?.trim() || 'Chưa rõ',
            address: userFields.address?.trim() || 'Chưa rõ',
          }
        : role === 'Teacher'
          ? {
              phone: userFields.phone?.trim() || 'Chưa rõ',
              school: userFields.school?.trim() || 'Chưa rõ',
            }
          : {}),
      level: userFields.level ?? defaultTitleInfo.minLevel,
      title: userFields.title ?? defaultTitleInfo.title,
      personal_coins: userFields.personal_coins ?? 0,
      createdAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    let userId;
    if (finalUsername) {
      userId = finalUsername;
      const docRef = doc(db, COLLECTION_NAME, userId);
      batch.set(docRef, payload);
    } else {
      const docRef = doc(collection(db, COLLECTION_NAME));
      userId = docRef.id;
      batch.set(docRef, payload);
    }

    if (groupIds && groupIds.length > 0) {
      groupIds.forEach(groupId => {
        const groupRef = doc(db, GROUPS_COLLECTION, groupId);
        batch.update(groupRef, {
          studentIds: arrayUnion(userId)
        });
      });
    }

    await batch.commit();
    clearUserCache();
    return { success: true, id: userId, username: finalUsername, password: finalPassword };
  } catch (error) {
    console.error("Error creating user:", error);
    throw error;
  }
};

export const updateUser = async (id, userData) => {
  try {
    const { groupIds, ...userFields } = userData;
    const batch = writeBatch(db);
    const userRef = doc(db, COLLECTION_NAME, id);

    const normalizedFields = { ...userFields };
    if (normalizedFields.username !== undefined) {
      const trimmedUsername = String(normalizedFields.username).trim();
      if (!trimmedUsername) {
        throw new Error('Username không được để trống');
      }
      const allUsersSnap = await getDocs(collection(db, COLLECTION_NAME));
      const lowerNew = trimmedUsername.toLowerCase();
      const duplicate = allUsersSnap.docs.find((d) => {
        if (d.id === id) return false;
        if (d.id.toLowerCase() === lowerNew) return true;
        const uname = d.data()?.username;
        return uname && String(uname).trim().toLowerCase() === lowerNew;
      });
      if (duplicate) {
        throw new Error(`Username "${trimmedUsername}" đã tồn tại`);
      }
      normalizedFields.username = trimmedUsername;
    }
    if (normalizedFields.role === 'Student' || (normalizedFields.role === undefined && (
      normalizedFields.phone !== undefined ||
      normalizedFields.parentPhone !== undefined ||
      normalizedFields.school !== undefined ||
      normalizedFields.address !== undefined
    ))) {
      if (normalizedFields.phone !== undefined) normalizedFields.phone = normalizedFields.phone?.trim() || 'Chưa rõ';
      if (normalizedFields.parentPhone !== undefined) normalizedFields.parentPhone = normalizedFields.parentPhone?.trim() || 'Chưa rõ';
      if (normalizedFields.school !== undefined) normalizedFields.school = normalizedFields.school?.trim() || 'Chưa rõ';
      if (normalizedFields.address !== undefined) normalizedFields.address = normalizedFields.address?.trim() || 'Chưa rõ';
    }

    batch.update(userRef, normalizedFields);

    if (groupIds !== undefined) {
      const q = query(collection(db, GROUPS_COLLECTION), where("studentIds", "array-contains", id));
      const currentGroupsSnap = await getDocs(q);
      const currentGroupIds = currentGroupsSnap.docs.map(d => d.id);
      const newGroupIds = groupIds || [];

      const groupsToRemove = currentGroupIds.filter(gId => !newGroupIds.includes(gId));
      const groupsToAdd = newGroupIds.filter(gId => !currentGroupIds.includes(gId));

      groupsToRemove.forEach(groupId => {
        batch.update(doc(db, GROUPS_COLLECTION, groupId), {
          studentIds: arrayRemove(id)
        });
      });

      groupsToAdd.forEach(groupId => {
        batch.update(doc(db, GROUPS_COLLECTION, groupId), {
          studentIds: arrayUnion(id)
        });
      });
    }

    await batch.commit();
    clearUserCache();
    return { success: true };
  } catch (error) {
    console.error("Error updating user:", error);
    throw error;
  }
};

const commitBatchOperations = async (operations) => {
  for (let i = 0; i < operations.length; i += FIRESTORE_BATCH_LIMIT) {
    const batch = writeBatch(db);
    const chunk = operations.slice(i, i + FIRESTORE_BATCH_LIMIT);
    chunk.forEach((op) => op(batch));
    await batch.commit();
  }
};

export const deleteUsers = async (ids) => {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return { success: true, deletedCount: 0 };

  try {
    const operations = [];
    const idSet = new Set(uniqueIds);

    // 1. Delete user documents & history documents
    uniqueIds.forEach((id) => {
      operations.push((batch) => batch.delete(doc(db, COLLECTION_NAME, id)));
      operations.push((batch) => batch.delete(doc(db, HISTORY_COLLECTION, id)));
    });

    // 2. Remove deleted users from any groups' studentIds & classes' studentIds/teacherId
    const [groupsSnap, classesSnap] = await Promise.all([
      getDocs(collection(db, GROUPS_COLLECTION)),
      getDocs(collection(db, CLASSES_COLLECTION)),
    ]);

    groupsSnap.forEach((groupDoc) => {
      const studentIds = groupDoc.data()?.studentIds || [];
      const matchingIds = studentIds.filter((sId) => idSet.has(sId));
      if (matchingIds.length > 0) {
        operations.push((batch) =>
          batch.update(groupDoc.ref, {
            studentIds: arrayRemove(...matchingIds)
          })
        );
      }
    });

    classesSnap.forEach((classDoc) => {
      const data = classDoc.data() || {};
      const studentIds = data.studentIds || [];
      const matchingIds = studentIds.filter((sId) => idSet.has(sId));
      const updatePayload = {};
      if (matchingIds.length > 0) {
        updatePayload.studentIds = arrayRemove(...matchingIds);
      }
      if (data.teacherId && idSet.has(data.teacherId)) {
        updatePayload.teacherId = '';
      }
      if (Object.keys(updatePayload).length > 0) {
        operations.push((batch) => batch.update(classDoc.ref, updatePayload));
      }
    });

    // 3. Delete related missions & slots in chunks of 30 (Firestore 'in' limit)
    for (let i = 0; i < uniqueIds.length; i += FIRESTORE_IN_LIMIT) {
      const idChunk = uniqueIds.slice(i, i + FIRESTORE_IN_LIMIT);

      const [missionsSnap, slotsSnap] = await Promise.all([
        getDocs(query(collection(db, MISSIONS_COLLECTION), where("userId", "in", idChunk))),
        getDocs(query(collection(db, SLOTS_COLLECTION), where("studentId", "in", idChunk)))
      ]);

      missionsSnap.forEach((missionDoc) => {
        operations.push((batch) => batch.delete(missionDoc.ref));
      });

      slotsSnap.forEach((slotDoc) => {
        operations.push((batch) => batch.delete(slotDoc.ref));
      });
    }

    await commitBatchOperations(operations);

    uniqueIds.forEach((id) => clearMissionCache(id));
    clearSlotCache();
    clearUserCache();

    return { success: true, deletedCount: uniqueIds.length };
  } catch (error) {
    console.error("Error deleting users:", error);
    throw error;
  }
};

export const deleteUser = async (id) => {
  return deleteUsers([id]);
};

export const loginUser = async (username, password, role) => {
  try {
    const trimmedUsername = String(username || '').trim();
    const lowerInputUsername = trimmedUsername.toLowerCase();
    if (!trimmedUsername) {
      return { success: false, message: "Invalid credentials or role" };
    }

    const candidates = [];
    const seenIds = new Set();
    const collectDocs = (docs) => {
      docs.forEach((d) => {
        if (d && d.exists && d.exists() && !seenIds.has(d.id)) {
          seenIds.add(d.id);
          candidates.push({ id: d.id, ...d.data() });
        }
      });
    };

    // 1. Direct exact-match query on username (1 read for almost all logins)
    const exactSnap = await getDocs(
      query(collection(db, COLLECTION_NAME), where("username", "==", trimmedUsername), limit(5))
    );
    collectDocs(exactSnap.docs);

    // 2. Lowercase username query if input contained uppercase letters
    if (candidates.length === 0 && lowerInputUsername !== trimmedUsername) {
      const lowerSnap = await getDocs(
        query(collection(db, COLLECTION_NAME), where("username", "==", lowerInputUsername), limit(5))
      );
      collectDocs(lowerSnap.docs);
    }

    // 3. Direct doc ID lookup as fallback (1 read)
    if (candidates.length === 0) {
      const directSnap = await getDoc(doc(db, COLLECTION_NAME, lowerInputUsername));
      if (directSnap.exists()) {
        collectDocs([directSnap]);
      }
    }

    const matchedCandidate = candidates.find(
      (u) =>
        u.role === role &&
        u.username?.toLowerCase() === lowerInputUsername &&
        u.password === password
    );
    if (matchedCandidate) {
      return { success: true, user: matchedCandidate };
    }

    // If we already found a user with this username + role, password was wrong — avoid full role scan
    const usernameMatchedInRole = candidates.some(
      (u) => u.role === role && u.username?.toLowerCase() === lowerInputUsername
    );
    if (usernameMatchedInRole) {
      return { success: false, message: "Invalid credentials or role" };
    }

    // 4. Last-resort fallback for legacy mixed-case usernames stored in DB
    const fallbackSnap = await getDocs(
      query(collection(db, COLLECTION_NAME), where("role", "==", role))
    );
    const fallbackDoc = fallbackSnap.docs.find((d) => {
      const data = d.data();
      return (
        data.username?.toLowerCase() === lowerInputUsername &&
        data.password === password
      );
    });

    if (fallbackDoc) {
      return { success: true, user: { id: fallbackDoc.id, ...fallbackDoc.data() } };
    }
    return { success: false, message: "Invalid credentials or role" };
  } catch (error) {
    console.error("Login error:", error);
    throw error;
  }
};

export const getTopUsersByCoins = async (limitCount = 5) => {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy("personal_coins", "desc"),
      limit(limitCount)
    );
    const querySnapshot = await getDocs(q);
    const topUsers = [];
    querySnapshot.forEach((doc) => {
      topUsers.push({ id: doc.id, ...doc.data() });
    });
    return topUsers;
  } catch (error) {
    console.error("Error fetching top users:", error);
    return [];
  }
};

export const createGroup = async (groupData) => {
  try {
    const payload = {
      ...groupData,
      studentIds: groupData.studentIds || [],
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, GROUPS_COLLECTION), payload);
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error creating group:", error);
    throw error;
  }
};

export const updateGroup = async (id, groupData) => {
  try {
    const groupRef = doc(db, GROUPS_COLLECTION, id);
    const payload = { ...groupData };
    if (payload.studentIds === undefined) {
      payload.studentIds = [];
    }
    await updateDoc(groupRef, payload);
    return { success: true };
  } catch (error) {
    console.error("Error updating group:", error);
    throw error;
  }
};

export const deleteGroup = async (id) => {
  try {
    const groupRef = doc(db, GROUPS_COLLECTION, id);
    await deleteDoc(groupRef);
    return { success: true };
  } catch (error) {
    console.error("Error deleting group:", error);
    throw error;
  }
};

/**
 * Atomically awards coins to a user and recalculates level & title using a Firestore transaction
 * so multi-device / concurrent updates never overwrite coins with stale localStorage values.
 */
export const awardUserCoins = async (userId, deltaCoins) => {
  const safeDelta = Math.max(0, Math.round(Number(deltaCoins) || 0));
  if (!userId || safeDelta <= 0) return null;

  const userRef = doc(db, COLLECTION_NAME, String(userId));
  const result = await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists()) return null;

    const currentData = snap.data() || {};
    const prevCoins = Number(currentData.personal_coins) || 0;
    const prevTitle = currentData.title || (titlesData[0]?.title || 'Noob');
    const newTotalCoins = prevCoins + safeDelta;
    const newLevel = Math.floor(newTotalCoins / 100) + 1;
    const titleObj = titlesData.find((t) => newLevel >= t.minLevel && newLevel <= t.maxLevel);
    const calculatedTitle = titleObj ? titleObj.title : (titlesData[0]?.title || prevTitle);

    tx.update(userRef, {
      personal_coins: newTotalCoins,
      level: newLevel,
      title: calculatedTitle,
    });

    return {
      personal_coins: newTotalCoins,
      level: newLevel,
      title: calculatedTitle,
      previousTitle: prevTitle,
      hasNewTitle: calculatedTitle !== prevTitle,
    };
  });

  if (result) {
    clearUserCache();
  }
  return result;
};