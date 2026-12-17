import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExerciseSession from '@/features/practice/quizzes/components/ExerciseSession';
import { getQuizById } from '@/features/practice/quizzes/services/quizService';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const QuizDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const backGrade = searchParams.get('grade');
  const backTag = searchParams.get('tag');
  const initialMode = searchParams.get('mode');
  const [data, setData] = useState(null);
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
        const res = await getQuizById(id);
        if (active) {
          setData(res);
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
  }, [id]);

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

  return <ExerciseSession data={data} initialMode={initialMode} onHome={handleBackToList} />;
};

export default QuizDetail;
