import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExerciseSession from '@/features/practice/quizzes/components/ExerciseSession';
import { getQuizById } from '@/features/practice/quizzes/services/quizService';

const QuizDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const backTag = searchParams.get('tag');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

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

  const handleBackToList = () => {
    navigate(backTag ? `/practice?tag=${backTag}` : '/practice');
  };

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

  return <ExerciseSession data={data} onHome={handleBackToList} />;
};

export default QuizDetail;
