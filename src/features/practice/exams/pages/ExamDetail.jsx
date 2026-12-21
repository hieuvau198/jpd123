// src/pages/ExamDetail.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExamSession from '@/features/practice/exams/components/ExamSession';
import ExamPracticeSession from '@/features/practice/exams/components/ExamPracticeSession';
import ExamModeSelector from '@/features/practice/exams/components/ExamModeSelector';
import { getExamById } from '@/features/practice/exams/services/examService';
import { getExamAttemptsForExam } from '@/features/practice/exams/services/examAttemptService';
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
  const [savedAttempts, setSavedAttempts] = useState({ real: null, practice: null });
  const [reviewState, setReviewState] = useState(null);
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
    setReviewState(null);
  }, [id, modeParam]);

  useEffect(() => {
    const fetchExam = async () => {
      setLoading(true);
      try {
        const [res, attempts] = await Promise.all([
          getExamById(id),
          getExamAttemptsForExam(null, id),
        ]);
        setData(res);
        setSavedAttempts(attempts || { real: null, practice: null });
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
    setReviewState(null);
    if (modeParam) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('mode');
      setSearchParams(nextParams, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectMode = (selectedMode) => {
    requestFullscreenSafe();
    setReviewState(null);
    setMode(selectedMode);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleReviewAttempt = (attempt, filter = 'all') => {
    if (!attempt) return;
    setReviewState({ attempt, filter });
    setMode('review');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleAttemptSaved = (saved) => {
    if (!saved?.mode) return;
    setSavedAttempts((prev) => ({
      ...prev,
      [saved.mode]: saved,
    }));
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

  if (mode === 'review' && reviewState?.attempt) {
    const sourceMode = reviewState.attempt.mode === 'practice' ? 'practice' : 'real';
    return (
      <ExamSession
        key={`${data.id}-review-${sourceMode}-${reviewState.attempt.submittedAt || 'latest'}`}
        data={data}
        initialAttempt={reviewState.attempt}
        initialReviewFilter={reviewState.filter || 'all'}
        onHome={handleBackToModeSelector}
        onRetryMode={() => handleSelectMode(sourceMode)}
      />
    );
  }

  if (mode === 'real') {
    return (
      <ExamSession
        key={`${data.id}-real`}
        data={data}
        onHome={handleBackToModeSelector}
        onAttemptSaved={handleAttemptSaved}
      />
    );
  }

  if (mode === 'practice') {
    return (
      <ExamPracticeSession
        key={`${data.id}-practice`}
        data={data}
        onHome={handleBackToModeSelector}
        onSwitchToRealExam={() => handleSelectMode('real')}
        onReviewAttempt={handleReviewAttempt}
        onAttemptSaved={handleAttemptSaved}
      />
    );
  }

  return (
    <ExamModeSelector
      data={data}
      savedAttempts={savedAttempts}
      onSelectMode={handleSelectMode}
      onReviewAttempt={handleReviewAttempt}
      onHome={handleBackToList}
    />
  );
};

export default ExamDetail;
