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
    const score = Math.max(0, Math.min(100, Math.round(Number(practiceData.score) || 0)));
    const nowIso = new Date().toISOString();

    const modeKey =
      typeof practiceData.mode === 'string' && practiceData.mode.trim()
        ? practiceData.mode.trim().toLowerCase()
        : null;

    const incomingAvailableModes = Array.isArray(practiceData.availableModes)
      ? [
          ...new Set(
            practiceData.availableModes
              .map((m) => String(m || '').trim().toLowerCase())
              .filter(Boolean)
          ),
        ]
      : null;

    let overallCompletion;
    let nextModes = null;
    let trackedModes = null;

    if (modeKey) {
      const existingModes =
        existingPractice?.modes && typeof existingPractice.modes === 'object'
          ? { ...existingPractice.modes }
          : {};
      const prevModeEntry = existingModes[modeKey];
      const prevModeScore = Number(prevModeEntry?.completion) || 0;
      const prevModeAttempts = Number(prevModeEntry?.attempts) || 0;

      existingModes[modeKey] = {
        completion: Math.max(prevModeScore, score),
        attempts: prevModeAttempts + 1,
        lastAccessed: nowIso,
      };

      const baseModes =
        incomingAvailableModes && incomingAvailableModes.length > 0
          ? incomingAvailableModes
          : Array.isArray(existingPractice?.availableModes) &&
              existingPractice.availableModes.length > 0
            ? existingPractice.availableModes
            : Object.keys(existingModes);

      trackedModes = baseModes.includes(modeKey) ? baseModes : [...baseModes, modeKey];
      const totalModeScore = trackedModes.reduce(
        (sum, m) => sum + (Number(existingModes[m]?.completion) || 0),
        0
      );
      overallCompletion =
        trackedModes.length > 0 ? Math.round(totalModeScore / trackedModes.length) : score;
      nextModes = existingModes;
    } else {
      overallCompletion = existingPractice
        ? Math.max(Number(existingPractice.completion) || 0, score)
        : score;
    }

    // Calculate coins: 200 max for completion (completion * 2), +50 bonus for 100%
    const calculatedTotalCoins = overallCompletion * 2 + (overallCompletion === 100 ? 50 : 0);
    const existingCoins = existingPractice?.earnedCoins || 0;
    const newlyEarnedCoins = Math.max(0, calculatedTotalCoins - existingCoins);
    const newTotalCoins = existingCoins + newlyEarnedCoins;

    // Update attempts and aggregated score
    const updatedEntry = {
      id: practiceData.id,
      // Retain previous name if not provided, else use new one
      name: practiceData.name || existingPractice?.name || 'Unknown Practice',
      type: practiceData.type || existingPractice?.type || 'Unknown Type',
      // Overall completion (for multi-mode quizzes: average across availableModes)
      completion: overallCompletion,
      // Increment attempts
      attempts: existingPractice ? (Number(existingPractice.attempts) || 0) + 1 : 1,
      lastAccessed: nowIso,
      earnedCoins: newTotalCoins, // Store the total coins earned from this practice
    };

    if (nextModes) {
      updatedEntry.modes = nextModes;
      updatedEntry.availableModes = trackedModes;
    } else if (existingPractice?.modes) {
      updatedEntry.modes = existingPractice.modes;
      if (Array.isArray(existingPractice.availableModes)) {
        updatedEntry.availableModes = existingPractice.availableModes;
      }
    }

    practices[practiceData.id] = updatedEntry;

    // Save back to firestore using merge to avoid overwriting other potential fields
    await setDoc(historyRef, { practices }, { merge: true });

    // Keep local cache immediately up to date without an extra read
    userHistoryCache[userId] = { ...practices };
    userHistoryCacheAt[userId] = Date.now();
    
    return { newlyEarnedCoins, totalCoins: newTotalCoins, overallCompletion };
  } catch (error) {
    console.error("Error updating user history:", error);
    return { newlyEarnedCoins: 0, totalCoins: 0, overallCompletion: 0 };
  }
};