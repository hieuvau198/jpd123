import React from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';

const AdminDashboard = lazyWithRetry(() => import('@/features/admin/dashboard/AdminDashboard'));
const DataManager = lazyWithRetry(() => import('@/features/admin/data-manager/DataManager'));
const UserManager = lazyWithRetry(() => import('@/features/admin/users/UserManager'));
const ScheduleManager = lazyWithRetry(() => import('@/features/admin/schedule/ScheduleManager'));
const ClassManager = lazyWithRetry(() => import('@/features/admin/classes/ClassManager'));
const RevenueManager = lazyWithRetry(() => import('@/features/admin/revenue/RevenueManager'));
const GroupManager = lazyWithRetry(() => import('@/features/admin/groups/GroupManager'));
const UserHistoryPage = lazyWithRetry(() => import('@/features/admin/user-history/UserHistoryPage'));
const RoadmapManager = lazyWithRetry(() => import('@/features/admin/roadmaps/RoadmapManager'));
const SystemMonitorPage = lazyWithRetry(() => import('@/features/admin/system-monitor/SystemMonitorPage'));

export const adminRoutes = (
  <>
    <Route path="/admin" element={<ProtectedRoute allowedRoles={['Admin']}><AdminDashboard /></ProtectedRoute>} />
    <Route path="/admin/data" element={<ProtectedRoute allowedRoles={['Admin']}><DataManager /></ProtectedRoute>} />
    <Route path="/admin/users" element={<ProtectedRoute allowedRoles={['Admin']}><UserManager /></ProtectedRoute>} />
    <Route path="/admin/schedule" element={<ProtectedRoute allowedRoles={['Admin']}><ScheduleManager /></ProtectedRoute>} />
    <Route path="/admin/courses" element={<ProtectedRoute allowedRoles={['Admin']}><ClassManager /></ProtectedRoute>} />
    <Route path="/admin/classes" element={<ProtectedRoute allowedRoles={['Admin']}><ClassManager /></ProtectedRoute>} />
    <Route path="/admin/roadmaps" element={<ProtectedRoute allowedRoles={['Admin']}><RoadmapManager /></ProtectedRoute>} />
    <Route path="/admin/revenue" element={<ProtectedRoute allowedRoles={['Admin']}><RevenueManager /></ProtectedRoute>} />
    <Route path="/admin/groups" element={<ProtectedRoute allowedRoles={['Admin']}><GroupManager /></ProtectedRoute>} />
    <Route path="/admin/user-history" element={<ProtectedRoute allowedRoles={['Admin']}><UserHistoryPage /></ProtectedRoute>} />
    <Route path="/admin/system-monitor" element={<ProtectedRoute allowedRoles={['Admin']}><SystemMonitorPage /></ProtectedRoute>} />
  </>
);
