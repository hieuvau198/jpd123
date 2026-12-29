import { useState, useEffect } from 'react';

export const readStoredUserSession = () => {
  try {
    const raw = localStorage.getItem('userSession');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

export const useUserSession = () => {
  const [user, setUser] = useState(readStoredUserSession);

  useEffect(() => {
    const syncSession = () => setUser(readStoredUserSession());
    window.addEventListener('storage', syncSession);
    window.addEventListener('authChange', syncSession);
    return () => {
      window.removeEventListener('storage', syncSession);
      window.removeEventListener('authChange', syncSession);
    };
  }, []);

  return user;
};
