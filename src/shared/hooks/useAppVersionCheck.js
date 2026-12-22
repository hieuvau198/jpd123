import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { safeSessionStorageGet, safeSessionStorageSet } from '@/shared/utils/storageUtils';
import { forceHardReload } from '@/shared/utils/lazyWithRetry';

const CURRENT_VERSION = import.meta.env.VITE_APP_VERSION;
const POLL_INTERVAL_MS = 60 * 1000; // Check every 60s while tab is visible
const FOCUS_CHECK_THROTTLE_MS = 10 * 1000;
const ROUTE_CHECK_THROTTLE_MS = 15 * 1000;
const RELOAD_COOLDOWN_MS = 30 * 1000;
const RELOAD_GUARD_KEY = 'nedu_version_reload_guard';

const ACTIVE_SESSION_ROUTE_PATTERNS = [
  /^\/exam\/[^/]+/i,
  /^\/learning\/[^/]+/i,
  /^\/practice\/[^/]+/i,
  /^\/flashcard\/[^/]+/i,
  /^\/reading\/[^/]+/i,
  /^\/repair\/[^/]+/i,
  /^\/speak\/[^/]+/i,
  /^\/phonetic\/[^/]+/i,
  /^\/challenge\/[^/]+/i,
  /^\/chem-quiz\/[^/]+/i,
  /^\/chem-reaction\/[^/]+/i,
  /^\/other-quiz\/[^/]+/i,
];

const isActiveSessionRoute = (pathname) =>
  ACTIVE_SESSION_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname || ''));

const canAutoReloadForVersion = (targetVersion) => {
  if (typeof window === 'undefined') return false;
  try {
    const raw = safeSessionStorageGet(RELOAD_GUARD_KEY, '');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed?.version === targetVersion &&
        Date.now() - Number(parsed?.at || 0) < RELOAD_COOLDOWN_MS
      ) {
        return false;
      }
    }
  } catch {
    // Ignore storage parse issues
  }
  return true;
};

const performHardReload = (targetVersion) => {
  if (typeof window === 'undefined') return;
  safeSessionStorageSet(
    RELOAD_GUARD_KEY,
    JSON.stringify({ version: targetVersion || 'manual', at: Date.now() })
  );
  forceHardReload();
};

/**
 * Periodically checks `/version.json` in production to detect new Vite deployments.
 * - On safe routes (Home, lists, profile, admin): reloads immediately to load the new deploy.
 * - On active exam/practice routes: shows an update banner and auto-reloads as soon as
 *   the user navigates away so unsaved answers are never lost.
 */
export const useAppVersionCheck = () => {
  const location = useLocation();
  const [hasUpdate, setHasUpdate] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const pathnameRef = useRef(location.pathname);
  const pendingVersionRef = useRef(null);
  const lastCheckAtRef = useRef(0);
  const isCheckingRef = useRef(false);

  const applyUpdate = useCallback(() => {
    performHardReload(pendingVersionRef.current);
  }, []);

  const dismissUpdate = useCallback(() => {
    setDismissed(true);
  }, []);

  const checkForUpdate = useCallback(async ({ force = false, throttleMs = 0 } = {}) => {
    if (!import.meta.env.PROD || !CURRENT_VERSION || typeof window === 'undefined') {
      return;
    }
    if (isCheckingRef.current) return;

    const now = Date.now();
    if (!force && throttleMs > 0 && now - lastCheckAtRef.current < throttleMs) {
      return;
    }

    isCheckingRef.current = true;
    lastCheckAtRef.current = now;

    try {
      const response = await fetch(`/version.json?t=${now}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      });
      if (!response.ok) return;

      const data = await response.json();
      const remoteVersion = data?.version;
      if (!remoteVersion || remoteVersion === CURRENT_VERSION) {
        return;
      }

      pendingVersionRef.current = remoteVersion;

      // If user is not mid-exercise and we haven't just reloaded for this version, reload immediately
      if (!isActiveSessionRoute(pathnameRef.current) && canAutoReloadForVersion(remoteVersion)) {
        performHardReload(remoteVersion);
        return;
      }

      // Otherwise show a non-intrusive update banner until they click or leave the exercise
      setHasUpdate(true);
      setDismissed(false);
    } catch {
      // Ignore transient network errors while offline
    } finally {
      isCheckingRef.current = false;
    }
  }, []);

  // Track route changes: apply deferred update when leaving an active exercise, or re-check
  useEffect(() => {
    pathnameRef.current = location.pathname;

    if (!import.meta.env.PROD || !CURRENT_VERSION) return;

    if (
      pendingVersionRef.current &&
      !isActiveSessionRoute(location.pathname) &&
      canAutoReloadForVersion(pendingVersionRef.current)
    ) {
      performHardReload(pendingVersionRef.current);
      return;
    }

    checkForUpdate({ throttleMs: ROUTE_CHECK_THROTTLE_MS });
  }, [location.pathname, checkForUpdate]);

  // Initial check, periodic polling, and focus/visibility/online checks
  useEffect(() => {
    if (!import.meta.env.PROD || !CURRENT_VERSION) return undefined;

    checkForUpdate({ force: true });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkForUpdate({ throttleMs: FOCUS_CHECK_THROTTLE_MS });
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate({ throttleMs: FOCUS_CHECK_THROTTLE_MS });
      }
    };

    const handleOnline = () => {
      checkForUpdate({ force: true });
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkForUpdate]);

  return {
    hasUpdate: hasUpdate && !dismissed,
    applyUpdate,
    dismissUpdate,
  };
};
