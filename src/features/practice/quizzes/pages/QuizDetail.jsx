import React, { Suspense, useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExerciseSession from '@/features/practice/quizzes/components/ExerciseSession';
import { getQuizById } from '@/features/practice/quizzes/services/quizService';
import { getChemistryById } from '@/features/practice/chemistry/quiz/services/chemistryService';
import { useSmartBack } from '@/shared/hooks/useSmartBack';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';

const ChemQuizSession = lazyWithRetry(() =>
  import('@/features/practice/chemistry/quiz/components/ChemQuizSession')
);

const QuizDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const backGrade = searchParams.get('grade');
  const backTag = searchParams.get('tag');
  const initialMode = searchParams.get('mode');
  const requestedSource = searchParams.get('source');
  const numbersParam = searchParams.get('numbers');
  const initialNumbers = numbersParam ? parseInt(numbersParam, 10) : null;

  const [data, setData] = useState(null);
  const [resolvedSource, setResolvedSource] = useState(requestedSource || 'quizzes');
  const [loading, setLoading] = useState(true);

  const fallbackPath = useMemo(() => {
    const qs = new URLSearchParams();
    if (backGrade) qs.set('grade', backGrade);
    if (backTag) qs.set('tag', backTag);
    const queryStr = qs.toString();
    return queryStr ? `/practice?${queryStr}` : '/practice';
  }, [backGrade, backTag]);

  const handleBackToList = useSmartBack(fallbackPath);

  useEffect(() => {
    let active = true;
    const fetchQuiz = async () => {
      setLoading(true);
      try {
        if (requestedSource === 'chem_quiz') {
          const chemRes = await getChemistryById(id);
          if (active) {
            setData(chemRes);
            setResolvedSource('chem_quiz');
          }
          return;
        }

        const quizRes = await getQuizById(id);
        if (quizRes) {
          if (active) {
            setData(quizRes);
            setResolvedSource('quizzes');
          }
          return;
        }

        // Fallback: allow opening chem_quiz items directly via /practice/:id
        const chemFallback = await getChemistryById(id);
        if (active) {
          setData(chemFallback);
          setResolvedSource(chemFallback ? 'chem_quiz' : 'quizzes');
        }
      } catch (err) {
        console.error('Error fetching quiz:', err);
        if (active) {
          setData(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    fetchQuiz();
    return () => {
      active = false;
    };
  }, [id, requestedSource]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-xl mx-auto my-20 px-4">
        <div className="bg-white/95 rounded-2xl shadow-lg p-6">
          <Result
            status="404"
            title="Không tìm thấy bài tập"
            extra={
              <Button type="primary" onClick={handleBackToList}>
                Quay lại danh sách
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  if (resolvedSource === 'chem_quiz') {
    return (
      <Suspense
        fallback={
          <div className="min-h-[60vh] flex items-center justify-center">
            <Spin size="large" />
          </div>
        }
      >
        <ChemQuizSession
          data={data}
          onHome={handleBackToList}
          initialNumbers={initialNumbers}
          practiceId={id}
        />
      </Suspense>
    );
  }

  return <ExerciseSession data={data} initialMode={initialMode} onHome={handleBackToList} />;
};

export default QuizDetail;
