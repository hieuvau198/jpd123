import React from 'react';
import { Navigate, Route, useLocation, useParams } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';

const WordList = lazyWithRetry(() => import('@/features/practice/flashcards/pages/WordList'));
const WordDetail = lazyWithRetry(() => import('@/features/practice/flashcards/pages/WordDetail'));
const LearningList = lazyWithRetry(() => import('@/features/practice/learning/pages/LearningList'));
const LearningDetail = lazyWithRetry(() => import('@/features/practice/learning/pages/LearningDetail'));
const ExamList = lazyWithRetry(() => import('@/features/practice/exams/pages/ExamList'));
const ExamDetail = lazyWithRetry(() => import('@/features/practice/exams/pages/ExamDetail'));
const ReadingList = lazyWithRetry(() => import('@/features/practice/reading/pages/ReadingList'));
const ReadingDetail = lazyWithRetry(() => import('@/features/practice/reading/pages/ReadingDetail'));
const RoadmapList = lazyWithRetry(() => import('@/features/roadmaps/pages/RoadmapList'));
const RoadmapDetail = lazyWithRetry(() => import('@/features/roadmaps/pages/RoadmapDetail'));
const SrsReviewPage = lazyWithRetry(() => import('@/features/practice/review/SrsReviewPage'));
const MistakeBankPage = lazyWithRetry(() => import('@/features/practice/review/MistakeBankPage'));

const LegacyPracticeListRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={`/learning${search || ''}`} replace />;
};

const LegacyPracticeDetailRedirect = () => {
  const { id } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/learning/${encodeURIComponent(id || '')}${search || ''}`} replace />;
};

const LegacyChemReactionDetailRedirect = () => {
  const { id } = useParams();
  const { search } = useLocation();
  const qs = new URLSearchParams(search || '');
  qs.set('source', 'chem_reaction');
  return <Navigate to={`/learning/${encodeURIComponent(id || '')}?${qs.toString()}`} replace />;
};

export const practiceRoutes = (
  <>
    {/* Roadmaps */}
    <Route path="/roadmaps" element={<ProtectedRoute><RoadmapList /></ProtectedRoute>} />
    <Route path="/roadmap/:id" element={<ProtectedRoute><RoadmapDetail /></ProtectedRoute>} />

    {/* Personal Review: Spaced Repetition & Mistake Bank */}
    <Route path="/review/srs" element={<ProtectedRoute><SrsReviewPage /></ProtectedRoute>} />
    <Route path="/review/mistakes" element={<ProtectedRoute><MistakeBankPage /></ProtectedRoute>} />

    {/* Flashcards */}
    <Route path="/flashcards" element={<ProtectedRoute><WordList /></ProtectedRoute>} />
    <Route path="/flashcard/:id" element={<ProtectedRoute><WordDetail /></ProtectedRoute>} />

    {/* Unified Multi-Subject Learning (all subjects + merged Chemistry & Reactions) */}
    <Route path="/learning" element={<ProtectedRoute><LearningList /></ProtectedRoute>} />
    <Route path="/learning/:id" element={<ProtectedRoute><LearningDetail /></ProtectedRoute>} />
    <Route path="/practice" element={<ProtectedRoute><LegacyPracticeListRedirect /></ProtectedRoute>} />
    <Route path="/practice/:id" element={<ProtectedRoute><LegacyPracticeDetailRedirect /></ProtectedRoute>} />

    {/* Exams */}
    <Route path="/exams" element={<ProtectedRoute><ExamList /></ProtectedRoute>} />
    <Route path="/exam/:id" element={<ProtectedRoute><ExamDetail /></ProtectedRoute>} />

    {/* Reading */}
    <Route path="/reading" element={<ProtectedRoute><ReadingList /></ProtectedRoute>} />
    <Route path="/reading/:id" element={<ProtectedRoute><ReadingDetail /></ProtectedRoute>} />

    {/* Legacy Chemistry routes redirected into unified Learning */}
    <Route path="/chem-quiz" element={<ProtectedRoute><Navigate to="/learning?subject=H%C3%B3a" replace /></ProtectedRoute>} />
    <Route path="/chem-quiz/:id" element={<ProtectedRoute><Navigate to="/learning?subject=H%C3%B3a" replace /></ProtectedRoute>} />
    <Route path="/chem-reaction" element={<ProtectedRoute><Navigate to="/learning?subject=H%C3%B3a" replace /></ProtectedRoute>} />
    <Route path="/chem-reaction/:id" element={<ProtectedRoute><LegacyChemReactionDetailRedirect /></ProtectedRoute>} />
  </>
);
