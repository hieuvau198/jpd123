import { useState, useEffect } from 'react';

export const readStoredUserSession = () => {
  try {
    const raw = localStorage.getItem('userSession');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const useUserSession = () => {
  const [user, setUser] = useState(readStoredUserSession);

  useEffect(() => {
    const handleStorage = () => setUser(readStoredUserSession());
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return user;
};
