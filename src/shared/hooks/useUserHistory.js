import { useState, useEffect } from 'react';
import { getUserHistory } from '@/shared/services/historyService';
import { readStoredUserSession } from './useUserSession';

export const useUserHistory = () => {
  const [userHistory, setUserHistory] = useState({});

  useEffect(() => {
    let active = true;
    const fetchHistory = async () => {
      try {
        const storedUser = readStoredUserSession();
        if (storedUser?.id) {
          const historyMap = await getUserHistory(storedUser.id);
          if (active) setUserHistory(historyMap || {});
        }
      } catch (err) {
        console.error('Failed to load user history:', err);
      }
    };
    fetchHistory();
    return () => {
      active = false;
    };
  }, []);

  return userHistory;
};
