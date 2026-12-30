import { db } from './firebase-config';
import { collection, getDocs, doc, addDoc, updateDoc, deleteDoc, query, where, serverTimestamp } from 'firebase/firestore';
import {
  DYNAMIC_CACHE_TTL_MS,
  dedupeInFlight,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';

const COLLECTION_NAME = 'missions';
const MISSION_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

// Simple in-memory cache with TTL to prevent redundant Firebase queries
const missionCache = {};
const missionCacheAt = {};

export const clearMissionCache = (userId = null) => {
  if (userId) {
    delete missionCache[userId];
    delete missionCacheAt[userId];
  } else {
    Object.keys(missionCache).forEach((key) => delete missionCache[key]);
    Object.keys(missionCacheAt).forEach((key) => delete missionCacheAt[key]);
  }
};

registerCacheClearer(() => clearMissionCache(), { scope: 'volatile' });

export const getUserMissions = async (userId, forceRefresh = false) => {
  // 1. Return cached result if available, fresh, and we aren't forcing a refresh
  if (
    !forceRefresh &&
    missionCache[userId] &&
    isCacheFresh(missionCacheAt[userId], MISSION_CACHE_TTL_MS)
  ) {
    return missionCache[userId];
  }

  return dedupeInFlight(`missions:${userId}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (
      !forceRefresh &&
      missionCache[userId] &&
      isCacheFresh(missionCacheAt[userId], MISSION_CACHE_TTL_MS)
    ) {
      return missionCache[userId];
    }

    try {
      const q = query(collection(db, COLLECTION_NAME), where("userId", "==", userId));
      const querySnapshot = await getDocs(q);
      const missions = [];
      querySnapshot.forEach((docSnap) => {
        missions.push({ id: docSnap.id, ...docSnap.data() });
      });
      
      const sortedMissions = missions.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      
      // 2. Save fetched data to cache
      missionCache[userId] = sortedMissions;
      missionCacheAt[userId] = Date.now();
      
      return sortedMissions;
    } catch (error) {
      console.error("Error fetching missions:", error);
      return [];
    }
  });
};

export const createMission = async (missionData) => {
  try {
    const payload = {
      ...missionData,
      createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(collection(db, COLLECTION_NAME), payload);
    
    // 3. Invalidate cache for the user so next load fetches fresh data
    if (missionData.userId) {
      clearMissionCache(missionData.userId);
    }
    
    return { success: true, id: docRef.id };
  } catch (error) {
    console.error("Error creating mission:", error);
    throw error;
  }
};

export const updateMission = async (id, missionData) => {
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, missionData);
    
    // 4. Patch cache in-place when possible to avoid re-reading all missions on the next submission
    if (missionData.userId && Array.isArray(missionCache[missionData.userId])) {
      missionCache[missionData.userId] = missionCache[missionData.userId].map((m) =>
        m.id === id ? { ...m, ...missionData } : m
      );
      missionCacheAt[missionData.userId] = Date.now();
    } else if (missionData.userId) {
      clearMissionCache(missionData.userId);
    } else {
      // Clear all cache if we don't explicitly know the user ID
      clearMissionCache();
    }

    return { success: true };
  } catch (error) {
    console.error("Error updating mission:", error);
    throw error;
  }
};

// Optionally pass userId to deleteMission to target specific cache invalidation
export const deleteMission = async (id, userId = null) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
    
    // 5. Invalidate cache
    if (userId) {
      clearMissionCache(userId);
    } else {
      clearMissionCache();
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting mission:", error);
    throw error;
  }
};

export const getAllMissions = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, COLLECTION_NAME));
    const missions = [];
    querySnapshot.forEach((doc) => {
      missions.push({ id: doc.id, ...doc.data() });
    });
    return missions;
  } catch (error) {
    console.error("Error fetching all missions:", error);
    return [];
  }
};