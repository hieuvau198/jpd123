import React from 'react';
import { Navigate, Route, useLocation, useParams } from 'react-router-dom';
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
    <Route path="/roadmaps" element={<RoadmapList />} />
    <Route path="/roadmap/:id" element={<RoadmapDetail />} />

    {/* Personal Review: Spaced Repetition & Mistake Bank */}
    <Route path="/review/srs" element={<SrsReviewPage />} />
    <Route path="/review/mistakes" element={<MistakeBankPage />} />

    {/* Flashcards */}
    <Route path="/flashcards" element={<WordList />} />
    <Route path="/flashcard/:id" element={<WordDetail />} />

    {/* Unified Multi-Subject Learning (all subjects + merged Chemistry & Reactions) */}
    <Route path="/learning" element={<LearningList />} />
    <Route path="/learning/:id" element={<LearningDetail />} />
    <Route path="/practice" element={<LegacyPracticeListRedirect />} />
    <Route path="/practice/:id" element={<LegacyPracticeDetailRedirect />} />

    {/* Exams */}
    <Route path="/exams" element={<ExamList />} />
    <Route path="/exam/:id" element={<ExamDetail />} />

    {/* Reading */}
    <Route path="/reading" element={<ReadingList />} />
    <Route path="/reading/:id" element={<ReadingDetail />} />

    {/* Legacy Chemistry routes redirected into unified Learning */}
    <Route path="/chem-quiz" element={<Navigate to="/learning?subject=H%C3%B3a" replace />} />
    <Route path="/chem-quiz/:id" element={<Navigate to="/learning?subject=H%C3%B3a" replace />} />
    <Route path="/chem-reaction" element={<Navigate to="/learning?subject=H%C3%B3a" replace />} />
    <Route path="/chem-reaction/:id" element={<LegacyChemReactionDetailRedirect />} />
  </>
);
