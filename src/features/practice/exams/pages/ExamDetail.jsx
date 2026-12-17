// src/pages/ExamDetail.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExamSession from '@/features/practice/exams/components/ExamSession';
import ExamPracticeSession from '@/features/practice/exams/components/ExamPracticeSession';
import ExamModeSelector from '@/features/practice/exams/components/ExamModeSelector';
import { getExamById } from '@/features/practice/exams/services/examService';
import { requestFullscreenSafe } from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const ExamDetail = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const gradeParam = searchParams.get('grade');
  const tagParam = searchParams.get('tag');
  const groupParam = searchParams.get('group');
  const modeParam = searchParams.get('mode');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(() =>
    modeParam === 'real' || modeParam === 'practice' ? modeParam : null
  );

  const fallbackPath = useMemo(() => {
    const qs = new URLSearchParams();
    if (gradeParam) qs.set('grade', gradeParam);
    if (tagParam) qs.set('tag', tagParam);
    if (groupParam) qs.set('group', groupParam);
    const queryStr = qs.toString();
    return queryStr ? `/exams?${queryStr}` : '/exams';
  }, [gradeParam, tagParam, groupParam]);

  const handleBackToList = useSmartBack(fallbackPath);

  useEffect(() => {
    setMode(modeParam === 'real' || modeParam === 'practice' ? modeParam : null);
  }, [id, modeParam]);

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

  const handleBackToModeSelector = () => {
    setMode(null);
    if (modeParam) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('mode');
      setSearchParams(nextParams, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectMode = (selectedMode) => {
    requestFullscreenSafe();
    setMode(selectedMode);
    window.scrollTo({ top: 0, behavior: 'auto' });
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
            <Button type="primary" onClick={handleBackToList}>
              Quay lại danh sách Đề thi
            </Button>
          }
        />
      </div>
    );
  }

  if (mode === 'real') {
    return <ExamSession key={`${data.id}-real`} data={data} onHome={handleBackToModeSelector} />;
  }

  if (mode === 'practice') {
    return (
      <ExamPracticeSession
        key={`${data.id}-practice`}
        data={data}
        onHome={handleBackToModeSelector}
        onSwitchToRealExam={() => handleSelectMode('real')}
      />
    );
  }

  return <ExamModeSelector data={data} onSelectMode={handleSelectMode} onHome={handleBackToList} />;
};

export default ExamDetail;
