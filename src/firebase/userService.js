// src/firebase/userService.js
import { db } from './firebase-config';
import { 
  collection, getDocs, doc, addDoc, updateDoc, deleteDoc, 
  serverTimestamp, query, where, orderBy, limit, setDoc, 
  writeBatch, arrayUnion, arrayRemove 
} from 'firebase/firestore'; 
import titlesData from '../data/system/titles.json';
import { clearSlotCache } from './slotService';
import { clearMissionCache } from './missionService';

const COLLECTION_NAME = 'users';
const GROUPS_COLLECTION = 'groups';
const HISTORY_COLLECTION = 'history';
const MISSIONS_COLLECTION = 'missions';
const SLOTS_COLLECTION = 'slots';
const FIRESTORE_BATCH_LIMIT = 450;
const FIRESTORE_IN_LIMIT = 30;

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

export const createUser = async (userData) => {
  try {
    const { groupIds, ...userFields } = userData;
    const defaultTitleInfo = titlesData[0] || { title: 'Noob', minLevel: 1 };
    
    const payload = {
      role: 'Student',
      grade: userFields.grade || 'Khác',
      ...userFields,
      level: userFields.level ?? defaultTitleInfo.minLevel,
      title: userFields.title ?? defaultTitleInfo.title,
      personal_coins: userFields.personal_coins ?? 0,
      createdAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    let userId;
    if (userFields.username) {
      userId = userFields.username.trim();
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
    return { success: true, id: userId };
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

    batch.update(userRef, userFields);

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

    // 2. Remove deleted users from any groups' studentIds
    const groupsSnap = await getDocs(collection(db, GROUPS_COLLECTION));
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
    const q = query(
      collection(db, COLLECTION_NAME), 
      where("role", "==", role)
    );
    const querySnapshot = await getDocs(q);
    const lowerInputUsername = username.toLowerCase().trim();
    
    const userDoc = querySnapshot.docs.find((doc) => {
      const data = doc.data();
      return (
        data.username?.toLowerCase() === lowerInputUsername && 
        data.password === password
      );
    });

    if (userDoc) {
      return { success: true, user: { id: userDoc.id, ...userDoc.data() } };
    } else {
      return { success: false, message: "Invalid credentials or role" };
    }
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