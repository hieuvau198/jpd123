// src/firebase/historyService.js
import { db } from './firebase-config';
import { doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';
import {
  DYNAMIC_CACHE_TTL_MS,
  dedupeInFlight,
  isCacheFresh,
  registerCacheClearer,
} from '@/shared/utils/cacheManager';

const userHistoryCache = {};
const userHistoryCacheAt = {};

export const clearHistoryCache = (userId = null) => {
  if (userId) {
    delete userHistoryCache[userId];
    delete userHistoryCacheAt[userId];
  } else {
    Object.keys(userHistoryCache).forEach((k) => delete userHistoryCache[k]);
    Object.keys(userHistoryCacheAt).forEach((k) => delete userHistoryCacheAt[k]);
  }
};

registerCacheClearer(() => clearHistoryCache(), { scope: 'volatile' });

// Fetch the history for all users
export const getAllHistories = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'history'));
    const historiesMap = {};
    querySnapshot.forEach((docSnap) => {
      historiesMap[docSnap.id] = docSnap.data().practices || {};
    });
    return historiesMap;
  } catch (error) {
    console.error("Error fetching all histories:", error);
    return {};
  }
};

// Fetch the history for a specific user (cached in-memory with 5m TTL + in-flight dedupe)
export const getUserHistory = async (userId, forceRefresh = false) => {
  if (!userId) return {};
  if (
    !forceRefresh &&
    userHistoryCache[userId] &&
    isCacheFresh(userHistoryCacheAt[userId], DYNAMIC_CACHE_TTL_MS)
  ) {
    return userHistoryCache[userId];
  }

  return dedupeInFlight(`history:${userId}:${forceRefresh ? 'force' : 'normal'}`, async () => {
    if (
      !forceRefresh &&
      userHistoryCache[userId] &&
      isCacheFresh(userHistoryCacheAt[userId], DYNAMIC_CACHE_TTL_MS)
    ) {
      return userHistoryCache[userId];
    }

    try {
      const historyRef = doc(db, 'history', userId);
      const docSnap = await getDoc(historyRef);
      const practices = docSnap.exists() ? (docSnap.data().practices || {}) : {};
      userHistoryCache[userId] = practices;
      userHistoryCacheAt[userId] = Date.now();
      return practices;
    } catch (error) {
      console.error("Error getting user history:", error);
      return {};
    }
  });
};

// Update or add a practice to the user's history
export const updateUserHistory = async (userId, practiceData) => {
  try {
    const historyRef = doc(db, 'history', userId);
    const docSnap = await getDoc(historyRef);
    
    let practices = {};
    if (docSnap.exists()) {
      practices = docSnap.data().practices || {};
    }

    const existingPractice = practices[practiceData.id];
    const score = practiceData.score || 0;
    
    // Calculate coins: 200 max for score (score * 2), +50 bonus for 100%
    const calculatedTotalCoins = (score * 2) + (score === 100 ? 50 : 0);
    const existingCoins = existingPractice?.earnedCoins || 0;
    const newlyEarnedCoins = Math.max(0, calculatedTotalCoins - existingCoins);
    const newTotalCoins = existingCoins + newlyEarnedCoins;

    // Update attempts and max score
    practices[practiceData.id] = {
      id: practiceData.id,
      // Retain previous name if not provided, else use new one
      name: practiceData.name || existingPractice?.name || 'Unknown Practice',
      type: practiceData.type || existingPractice?.type || 'Unknown Type',
      // Keep the highest score achieved
      completion: existingPractice ? Math.max(existingPractice.completion, score) : score,
      // Increment attempts
      attempts: existingPractice ? existingPractice.attempts + 1 : 1,
      lastAccessed: new Date().toISOString(),
      earnedCoins: newTotalCoins // Store the total coins earned from this practice
    };

    // Save back to firestore using merge to avoid overwriting other potential fields
    await setDoc(historyRef, { practices }, { merge: true });

    // Keep local cache immediately up to date without an extra read
    userHistoryCache[userId] = { ...practices };
    userHistoryCacheAt[userId] = Date.now();
    
    return { newlyEarnedCoins, totalCoins: newTotalCoins };
  } catch (error) {
    console.error("Error updating user history:", error);
    return { newlyEarnedCoins: 0, totalCoins: 0 };
  }
};