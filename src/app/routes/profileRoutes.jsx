import React, { lazy } from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';

const Profile = lazy(() => import('@/features/profile/pages/Profile'));
const ProfileSectionPage = lazy(() => import('@/features/profile/pages/ProfileSectionPage'));

export const profileRoutes = (
  <>
    <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
    <Route path="/profile/schedule" element={<ProtectedRoute><ProfileSectionPage section="schedule" /></ProtectedRoute>} />
    <Route path="/profile/history" element={<ProtectedRoute><ProfileSectionPage section="history" /></ProtectedRoute>} />
    <Route path="/profile/missions" element={<ProtectedRoute><ProfileSectionPage section="missions" /></ProtectedRoute>} />
  </>
);
