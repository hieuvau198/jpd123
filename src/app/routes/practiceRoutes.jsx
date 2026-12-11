import React, { lazy } from 'react';
import { Route } from 'react-router-dom';
import ProtectedRoute from '@/shared/components/layout/ProtectedRoute';

const WordList = lazy(() => import('@/features/practice/flashcards/pages/WordList'));
const WordDetail = lazy(() => import('@/features/practice/flashcards/pages/WordDetail'));
const QuizList = lazy(() => import('@/features/practice/quizzes/pages/QuizList'));
const QuizDetail = lazy(() => import('@/features/practice/quizzes/pages/QuizDetail'));
const ExamList = lazy(() => import('@/features/practice/exams/pages/ExamList'));
const ExamDetail = lazy(() => import('@/features/practice/exams/pages/ExamDetail'));
const ReadingList = lazy(() => import('@/features/practice/reading/pages/ReadingList'));
const ReadingDetail = lazy(() => import('@/features/practice/reading/pages/ReadingDetail'));
const RepairList = lazy(() => import('@/features/practice/repairs/pages/RepairList'));
const RepairDetail = lazy(() => import('@/features/practice/repairs/pages/RepairDetail'));
const SpeakList = lazy(() => import('@/features/practice/speaking/pages/SpeakList'));
const SpeakDetail = lazy(() => import('@/features/practice/speaking/pages/SpeakDetail'));
const PhoneticList = lazy(() => import('@/features/practice/phonetics/pages/PhoneticList'));
const PhoneticDetail = lazy(() => import('@/features/practice/phonetics/pages/PhoneticDetail'));
const DefenseList = lazy(() => import('@/features/practice/defense/pages/DefenseList'));
const DefenseDetail = lazy(() => import('@/features/practice/defense/pages/DefenseDetail'));
const ChemQuizList = lazy(() => import('@/features/practice/chemistry/quiz/pages/ChemQuizList'));
const ChemQuizDetail = lazy(() => import('@/features/practice/chemistry/quiz/pages/ChemQuizDetail'));
const ChemReactionList = lazy(() => import('@/features/practice/chemistry/reactions/pages/ChemReactionList'));
const ChemReactionDetail = lazy(() => import('@/features/practice/chemistry/reactions/pages/ChemReactionDetail'));
const DocumentList = lazy(() => import('@/features/practice/documents/pages/DocumentList'));
const DocumentDetail = lazy(() => import('@/features/practice/documents/pages/DocumentDetail'));
const OtherQuizList = lazy(() => import('@/features/practice/other-quizzes/pages/OtherQuizList'));
const OtherQuizDetail = lazy(() => import('@/features/practice/other-quizzes/pages/OtherQuizDetail'));

export const practiceRoutes = (
  <>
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
