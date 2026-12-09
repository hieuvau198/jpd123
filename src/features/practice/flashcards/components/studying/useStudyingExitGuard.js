// src/components/flashcard/studying/useStudyingExitGuard.js
import { useState, useEffect, useRef, useCallback } from 'react';

export const getFullscreenElement = () => {
  if (typeof document === 'undefined') return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
};

export const requestFullscreenSafe = () => {
  if (typeof document === 'undefined' || getFullscreenElement()) return;
  const el = document.documentElement;
  const requestFs =
    el.requestFullscreen ||
    el.webkitRequestFullscreen ||
    el.mozRequestFullScreen ||
    el.msRequestFullscreen;
  if (requestFs) {
    try {
      const res = requestFs.call(el);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Ignore unsupported browsers
    }
  }
};

export const exitFullscreenSafe = () => {
  if (typeof document === 'undefined' || !getFullscreenElement()) return;
  const exitFs =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.mozCancelFullScreen ||
    document.msExitFullscreen;
  if (exitFs) {
    try {
      const res = exitFs.call(document);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Ignore
    }
  }
};

export const useStudyingExitGuard = ({ isGuardEnabled, onBack, onCleanup }) => {
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(getFullscreenElement()));
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const guardActiveRef = useRef(true);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  useEffect(() => {
    if (!isGuardEnabled) return undefined;

    guardActiveRef.current = true;
    if (!window.history.state?.wordStudyingGuard) {
      window.history.pushState({ wordStudyingGuard: true }, '', window.location.href);
    }

    const handlePopState = () => {
      if (!guardActiveRef.current) return;
      window.history.pushState({ wordStudyingGuard: true }, '', window.location.href);
      setExitModalOpen(true);
    };

    const handleBeforeUnload = (e) => {
      if (!guardActiveRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isGuardEnabled]);

  const confirmExit = useCallback(() => {
    guardActiveRef.current = false;
    setExitModalOpen(false);
    if (onCleanup) onCleanup();
    exitFullscreenSafe();
    if (onBack) onBack();
  }, [onBack, onCleanup]);

  const handleContinue = useCallback(() => {
    setExitModalOpen(false);
    requestFullscreenSafe();
  }, []);

  const handleBack = useCallback(() => {
    if (isGuardEnabled) {
      setExitModalOpen(true);
      return;
    }
    confirmExit();
  }, [isGuardEnabled, confirmExit]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreenSafe();
    } else {
      requestFullscreenSafe();
    }
  }, [isFullscreen]);

  return {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue,
    toggleFullscreen,
  };
};
