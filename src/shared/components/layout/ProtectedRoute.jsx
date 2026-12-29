import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { safeLocalStorageGet } from '@/shared/utils/storageUtils';

const ProtectedRoute = ({ children, allowedRoles = null }) => {
  const location = useLocation();
  let isAuthenticated = false;
  let userRole = null;

  // Retrieve the session data saved during login
  const sessionString = safeLocalStorageGet('userSession');

  if (sessionString) {
    try {
      const sessionData = JSON.parse(sessionString);
      isAuthenticated = Boolean(sessionData && sessionData.isLoggedIn === true);
      userRole = sessionData?.role || null;
    } catch (error) {
      console.error("Failed to parse user session from localStorage:", error);
      isAuthenticated = false;
    }
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;