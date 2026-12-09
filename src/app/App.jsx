import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import './App.css';

import NavBar from '@/shared/components/layout/NavBar';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';
import { adminRoutes } from './routes/adminRoutes';
import { practiceRoutes } from './routes/practiceRoutes';
import { profileRoutes } from './routes/profileRoutes';

const Home = lazy(() => import('@/features/home/pages/Home'));
const Login = lazy(() => import('@/features/auth/pages/Login'));

const PageLoader = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <Loader2 className="w-10 h-10 text-white animate-spin opacity-80" />
  </div>
);

export default function App() {
  return (
    <main className="relative min-h-screen">
      <div className="snow-container" aria-hidden="true">
        <div className="snow-layer-1" />
        <div className="snow-layer-2" />
      </div>
      <NavBar />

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
    </main>
  );
}
