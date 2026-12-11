import React from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';

const Profile = lazyWithRetry(() => import('@/features/profile/pages/Profile'));
const ProfileSectionPage = lazyWithRetry(() => import('@/features/profile/pages/ProfileSectionPage'));

export const profileRoutes = (
  <>
    <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
    <Route path="/profile/schedule" element={<ProtectedRoute><ProfileSectionPage section="schedule" /></ProtectedRoute>} />
    <Route path="/profile/history" element={<ProtectedRoute><ProfileSectionPage section="history" /></ProtectedRoute>} />
    <Route path="/profile/missions" element={<ProtectedRoute><ProfileSectionPage section="missions" /></ProtectedRoute>} />
  </>
);
