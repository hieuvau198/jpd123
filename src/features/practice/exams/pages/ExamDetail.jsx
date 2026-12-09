// src/pages/ExamDetail.jsx
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExamSession from '@/features/practice/exams/components/ExamSession';
import { getExamById } from '@/features/practice/exams/services/examService';

const ExamDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tagParam = searchParams.get('tag');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchExam = async () => {
      setLoading(true);
      try {
        const res = await getExamById(id);
        setData(res);
      } catch (err) {
        console.error('Error loading exam:', err);
        setData(null);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchExam();
  }, [id]);

  const handleBack = () => {
    navigate(tagParam ? `/exams?tag=${tagParam}` : '/exams');
  };

  if (loading) {
    return <Spin size="large" style={{ display: 'block', margin: '120px auto' }} />;
  }

  if (!data) {
    return (
      <div className="pt-20">
        <Result
          status="404"
          title="Không tìm thấy đề thi"
          subTitle="Đề thi này không tồn tại hoặc đã bị xóa."
          extra={
            <Button type="primary" onClick={handleBack}>
              Quay lại danh sách Đề thi
            </Button>
          }
        />
      </div>
    );
  }

  return <ExamSession data={data} onHome={handleBack} />;
};

export default ExamDetail;
