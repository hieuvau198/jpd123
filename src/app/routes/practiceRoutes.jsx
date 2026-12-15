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
const RepairList = lazyWithRetry(() => import('@/features/practice/repairs/pages/RepairList'));
const RepairDetail = lazyWithRetry(() => import('@/features/practice/repairs/pages/RepairDetail'));
const SpeakList = lazyWithRetry(() => import('@/features/practice/speaking/pages/SpeakList'));
const SpeakDetail = lazyWithRetry(() => import('@/features/practice/speaking/pages/SpeakDetail'));
const PhoneticList = lazyWithRetry(() => import('@/features/practice/phonetics/pages/PhoneticList'));
const PhoneticDetail = lazyWithRetry(() => import('@/features/practice/phonetics/pages/PhoneticDetail'));
const DefenseList = lazyWithRetry(() => import('@/features/practice/defense/pages/DefenseList'));
const DefenseDetail = lazyWithRetry(() => import('@/features/practice/defense/pages/DefenseDetail'));
const ChemQuizList = lazyWithRetry(() => import('@/features/practice/chemistry/quiz/pages/ChemQuizList'));
const ChemQuizDetail = lazyWithRetry(() => import('@/features/practice/chemistry/quiz/pages/ChemQuizDetail'));
const ChemReactionList = lazyWithRetry(() => import('@/features/practice/chemistry/reactions/pages/ChemReactionList'));
const ChemReactionDetail = lazyWithRetry(() => import('@/features/practice/chemistry/reactions/pages/ChemReactionDetail'));
const DocumentList = lazyWithRetry(() => import('@/features/practice/documents/pages/DocumentList'));
const DocumentDetail = lazyWithRetry(() => import('@/features/practice/documents/pages/DocumentDetail'));
const OtherQuizList = lazyWithRetry(() => import('@/features/practice/other-quizzes/pages/OtherQuizList'));
const OtherQuizDetail = lazyWithRetry(() => import('@/features/practice/other-quizzes/pages/OtherQuizDetail'));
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

    {/* Repairs */}
    <Route path="/repairs" element={<ProtectedRoute><RepairList /></ProtectedRoute>} />
    <Route path="/repair/:id" element={<ProtectedRoute><RepairDetail /></ProtectedRoute>} />

    {/* Speaking */}
    <Route path="/speaks" element={<ProtectedRoute><SpeakList /></ProtectedRoute>} />
    <Route path="/speak/:id" element={<ProtectedRoute><SpeakDetail /></ProtectedRoute>} />

    {/* Phonetics */}
    <Route path="/phonetic" element={<ProtectedRoute><PhoneticList /></ProtectedRoute>} />
    <Route path="/phonetic/:id" element={<ProtectedRoute><PhoneticDetail /></ProtectedRoute>} />

    {/* Challenges / Defense */}
    <Route path="/challenge" element={<ProtectedRoute><DefenseList /></ProtectedRoute>} />
    <Route path="/challenge/:id" element={<ProtectedRoute><DefenseDetail /></ProtectedRoute>} />

    {/* Chemistry */}
    <Route path="/chem-quiz" element={<ProtectedRoute><ChemQuizList /></ProtectedRoute>} />
    <Route path="/chem-quiz/:id" element={<ProtectedRoute><ChemQuizDetail /></ProtectedRoute>} />
    <Route path="/chem-reaction" element={<ProtectedRoute><ChemReactionList /></ProtectedRoute>} />
    <Route path="/chem-reaction/:id" element={<ProtectedRoute><ChemReactionDetail /></ProtectedRoute>} />

    {/* Documents (public) */}
    <Route path="/documents" element={<DocumentList />} />
    <Route path="/documents/:id" element={<DocumentDetail />} />

    {/* Other Quizzes */}
    <Route path="/other-quizzes" element={<ProtectedRoute><OtherQuizList /></ProtectedRoute>} />
    <Route path="/other-quiz/:id" element={<ProtectedRoute><OtherQuizDetail /></ProtectedRoute>} />
  </>
);
