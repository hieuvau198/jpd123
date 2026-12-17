import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Navigates back to the previous in-app route if available in browser history,
 * otherwise falls back to the provided default route.
 * Also accounts for a leftover `wordStudyingGuard` dummy history entry if present.
 */
export const useSmartBack = (fallbackPath = '/') => {
  const navigate = useNavigate();

  return useCallback(() => {
    const historyState = typeof window !== 'undefined' ? window.history.state : null;
    const idx = typeof historyState?.idx === 'number' ? historyState.idx : 0;
    const hasGuardEntry = Boolean(historyState?.wordStudyingGuard);

    if (idx > 0) {
      navigate(hasGuardEntry ? -2 : -1);
      return;
    }

    navigate(fallbackPath, { replace: true });
  }, [navigate, fallbackPath]);
};

export default useSmartBack;
