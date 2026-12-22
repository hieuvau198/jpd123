import React, { Suspense, useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import LearningSession from '@/features/practice/learning/components/LearningSession';
import { getLearningById } from '@/features/practice/learning/services/learningService';
import { getChemistryById } from '@/features/practice/chemistry/quiz/services/chemistryService';
import { useSmartBack } from '@/shared/hooks/useSmartBack';
import { lazyWithRetry } from '@/shared/utils/lazyWithRetry';

const ChemQuizSession = lazyWithRetry(() =>
  import('@/features/practice/chemistry/quiz/components/ChemQuizSession')
);

const LearningDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const backGrade = searchParams.get('grade');
  const backSubject = searchParams.get('subject');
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
    if (backSubject) qs.set('subject', backSubject);
    if (backTag) qs.set('tag', backTag);
    const queryStr = qs.toString();
    return queryStr ? `/learning?${queryStr}` : '/learning';
  }, [backGrade, backSubject, backTag]);

  const handleBackToList = useSmartBack(fallbackPath);

  useEffect(() => {
    let active = true;
    const fetchLearning = async () => {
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

        const learningRes = await getLearningById(id);
        if (learningRes) {
          if (active) {
            setData(learningRes);
            setResolvedSource('quizzes');
          }
          return;
        }

        // Fallback: allow opening chem_quiz items directly via /learning/:id
        const chemFallback = await getChemistryById(id);
        if (active) {
          setData(chemFallback);
          setResolvedSource(chemFallback ? 'chem_quiz' : 'quizzes');
        }
      } catch (err) {
        console.error('Error fetching learning:', err);
        if (active) {
          setData(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    fetchLearning();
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
            title="Không tìm thấy bài học"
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

  return <LearningSession data={data} initialMode={initialMode} onHome={handleBackToList} />;
};

export default LearningDetail;
