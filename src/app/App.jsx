import React, { Suspense, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import './App.css';

import NavBar from '@/shared/components/layout/NavBar';
import AppUpdateBanner from '@/shared/components/layout/AppUpdateBanner';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';
import ErrorBoundary from '@/shared/components/layout/ErrorBoundary';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';
import { flushPendingExamAttempts } from '@/features/practice/exams/services/examAttemptService';
import { adminRoutes } from './routes/adminRoutes';
import { practiceRoutes } from './routes/practiceRoutes';
import { profileRoutes } from './routes/profileRoutes';

const Home = lazyWithRetry(() => import('@/features/home/pages/Home'));
const Login = lazyWithRetry(() => import('@/features/auth/pages/Login'));

const PageLoader = () => (
  <div
    className="min-h-[60vh] flex items-center justify-center"
    style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
  >
    <Loader2 className="w-10 h-10 text-white animate-spin opacity-80" />
  </div>
);

export default function App() {
  useEffect(() => {
    flushPendingExamAttempts();
  }, []);

  return (
    <main className="relative min-h-screen app-shell">
      <div className="app-bg" aria-hidden="true">
        <div className="app-bg-orb app-bg-orb-1" />
        <div className="app-bg-orb app-bg-orb-2" />
        <div className="app-bg-orb app-bg-orb-3" />
        <div className="app-bg-grid" />
      </div>
      <NavBar />
      <AppUpdateBanner />

      <div className="relative z-10 min-h-screen app-content">
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />

              {profileRoutes}
              {adminRoutes}
              {practiceRoutes}

              <Route path="*" element={<ProtectedRoute><Home /></ProtectedRoute>} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
    </main>
  );
}
