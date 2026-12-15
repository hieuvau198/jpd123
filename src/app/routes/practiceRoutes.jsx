import React from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';

const WordList = lazyWithRetry(() => import('@/features/practice/flashcards/pages/WordList'));
const WordDetail = lazyWithRetry(() => import('@/features/practice/flashcards/pages/WordDetail'));
const QuizList = lazyWithRetry(() => import('@/features/practice/quizzes/pages/QuizList'));
const QuizDetail = lazyWithRetry(() => import('@/features/practice/quizzes/pages/QuizDetail'));
const ExamList = lazyWithRetry(() => import('@/features/practice/exams/pages/ExamList'));
const ExamDetail = lazyWithRetry(() => import('@/features/practice/exams/pages/ExamDetail'));
const ReadingList = lazyWithRetry(() => import('@/features/practice/reading/pages/ReadingList'));
const ReadingDetail = lazyWithRetry(() => import('@/features/practice/reading/pages/ReadingDetail'));
const ChemQuizList = lazyWithRetry(() => import('@/features/practice/chemistry/quiz/pages/ChemQuizList'));
const ChemQuizDetail = lazyWithRetry(() => import('@/features/practice/chemistry/quiz/pages/ChemQuizDetail'));
const ChemReactionList = lazyWithRetry(() => import('@/features/practice/chemistry/reactions/pages/ChemReactionList'));
const ChemReactionDetail = lazyWithRetry(() => import('@/features/practice/chemistry/reactions/pages/ChemReactionDetail'));
const RoadmapList = lazyWithRetry(() => import('@/features/roadmaps/pages/RoadmapList'));
const RoadmapDetail = lazyWithRetry(() => import('@/features/roadmaps/pages/RoadmapDetail'));

export const practiceRoutes = (
  <>
    {/* Roadmaps */}
    <Route path="/roadmaps" element={<ProtectedRoute><RoadmapList /></ProtectedRoute>} />
    <Route path="/roadmap/:id" element={<ProtectedRoute><RoadmapDetail /></ProtectedRoute>} />

    {/* Flashcards */}
    <Route path="/flashcards" element={<ProtectedRoute><WordList /></ProtectedRoute>} />
    <Route path="/flashcard/:id" element={<ProtectedRoute><WordDetail /></ProtectedRoute>} />

    {/* Practice (Quizzes) */}
    <Route path="/practice" element={<ProtectedRoute><QuizList /></ProtectedRoute>} />
    <Route path="/practice/:id" element={<ProtectedRoute><QuizDetail /></ProtectedRoute>} />

    {/* Exams */}
    <Route path="/exams" element={<ProtectedRoute><ExamList /></ProtectedRoute>} />
    <Route path="/exam/:id" element={<ProtectedRoute><ExamDetail /></ProtectedRoute>} />

    {/* Reading */}
    <Route path="/reading" element={<ProtectedRoute><ReadingList /></ProtectedRoute>} />
    <Route path="/reading/:id" element={<ProtectedRoute><ReadingDetail /></ProtectedRoute>} />

    {/* Chemistry */}
    <Route path="/chem-quiz" element={<ProtectedRoute><ChemQuizList /></ProtectedRoute>} />
    <Route path="/chem-quiz/:id" element={<ProtectedRoute><ChemQuizDetail /></ProtectedRoute>} />
    <Route path="/chem-reaction" element={<ProtectedRoute><ChemReactionList /></ProtectedRoute>} />
    <Route path="/chem-reaction/:id" element={<ProtectedRoute><ChemReactionDetail /></ProtectedRoute>} />
  </>
);
