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
      const res = await getQuizById(id);
      if (active) {
        setData(res);
        setLoading(false);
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
    return <Spin size="large" style={{ display: 'block', margin: '120px auto' }} />;
  }

  if (!data) {
    return (
      <Result
        status="404"
        title="Không tìm thấy bài tập"
        extra={
          <Button type="primary" onClick={handleBackToList}>
            Quay lại danh sách
          </Button>
        }
      />
    );
  }

  return <ExerciseSession data={data} onHome={handleBackToList} />;
};

export default QuizDetail;
