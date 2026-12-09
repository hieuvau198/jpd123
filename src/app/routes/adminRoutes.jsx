import React, { lazy } from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';

const AdminDashboard = lazy(() => import('@/features/admin/dashboard/AdminDashboard'));
const DataManager = lazy(() => import('@/features/admin/data-manager/DataManager'));
const UserManager = lazy(() => import('@/features/admin/users/UserManager'));
const ScheduleManager = lazy(() => import('@/features/admin/schedule/ScheduleManager'));
const ClassManager = lazy(() => import('@/features/admin/classes/ClassManager'));
const RevenueManager = lazy(() => import('@/features/admin/revenue/RevenueManager'));
const GroupManager = lazy(() => import('@/features/admin/groups/GroupManager'));
const UserHistoryPage = lazy(() => import('@/features/admin/user-history/UserHistoryPage'));

export const adminRoutes = (
  <>
    <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
    <Route path="/admin/data" element={<ProtectedRoute><DataManager /></ProtectedRoute>} />
    <Route path="/admin/users" element={<ProtectedRoute><UserManager /></ProtectedRoute>} />
    <Route path="/admin/schedule" element={<ProtectedRoute><ScheduleManager /></ProtectedRoute>} />
    <Route path="/admin/classes" element={<ProtectedRoute><ClassManager /></ProtectedRoute>} />
    <Route path="/admin/revenue" element={<ProtectedRoute><RevenueManager /></ProtectedRoute>} />
    <Route path="/admin/groups" element={<ProtectedRoute><GroupManager /></ProtectedRoute>} />
    <Route path="/admin/user-history" element={<ProtectedRoute><UserHistoryPage /></ProtectedRoute>} />
  </>
);
