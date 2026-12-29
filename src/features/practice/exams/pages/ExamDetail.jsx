// src/pages/ExamDetail.jsx
import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Result, Button, Spin } from 'antd';
import ExamSession from '@/features/practice/exams/components/ExamSession';
import ExamPracticeSession from '@/features/practice/exams/components/ExamPracticeSession';
import ExamModeSelector from '@/features/practice/exams/components/ExamModeSelector';
import ExamProjectorView from '@/features/practice/exams/components/admin/ExamProjectorView';
import ExamPrintModal from '@/features/practice/exams/components/admin/ExamPrintModal';
import ExamQuickEditModal from '@/features/practice/exams/components/admin/ExamQuickEditModal';
import { getExamById } from '@/features/practice/exams/services/examService';
import { getExamAttemptsForExam } from '@/features/practice/exams/services/examAttemptService';
import { requestFullscreenSafe } from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const normalizeExamModeParam = (raw) => {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'real' || val === 'real_exam') return 'real';
  if (val === 'practice' || val === 'exam_practice') return 'practice';
  return null;
};

const ExamDetail = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const gradeParam = searchParams.get('grade');
  const tagParam = searchParams.get('tag');
  const groupParam = searchParams.get('group');
  const modeParam = searchParams.get('mode');
  const projectorParam = searchParams.get('projector');
  const focusQuestionsParam = searchParams.get('focusQuestions');
  const practiceWrongParam = searchParams.get('practiceWrong');

  const isAdmin = useMemo(() => {
    try {
      const raw = localStorage.getItem('userSession');
      return raw ? JSON.parse(raw)?.role === 'Admin' : false;
    } catch {
      return false;
    }
  }, []);

  const initialWrongIds = useMemo(
    () =>
      practiceWrongParam
        ? practiceWrongParam
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : null,
    [practiceWrongParam]
  );

  const focusQuestionIds = useMemo(
    () =>
      focusQuestionsParam
        ? focusQuestionsParam
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : null,
    [focusQuestionsParam]
  );

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedAttempts, setSavedAttempts] = useState({ real: null, practice: null });
  const [reviewState, setReviewState] = useState(null);
  const [practiceWrongIds, setPracticeWrongIds] = useState(() => initialWrongIds);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [quickEditState, setQuickEditState] = useState({ open: false, questionId: null });
  const [mode, setMode] = useState(() => {
    if (isAdmin && projectorParam === '1') return 'projector';
    if (initialWrongIds && initialWrongIds.length > 0) return 'practice_wrong';
    return normalizeExamModeParam(modeParam);
  });

  const fallbackPath = useMemo(() => {
    const roadmapParam = searchParams.get('roadmapId');
    if (roadmapParam) {
      return `/roadmap/${encodeURIComponent(roadmapParam)}`;
    }
    const qs = new URLSearchParams();
    if (gradeParam) qs.set('grade', gradeParam);
    if (tagParam) qs.set('tag', tagParam);
    if (groupParam) qs.set('group', groupParam);
    const queryStr = qs.toString();
    return queryStr ? `/exams?${queryStr}` : '/exams';
  }, [gradeParam, tagParam, groupParam, searchParams]);

  const handleBackToList = useSmartBack(fallbackPath);

  useEffect(() => {
    if (isAdmin && projectorParam === '1') {
      setMode('projector');
      setPracticeWrongIds(null);
    } else if (initialWrongIds && initialWrongIds.length > 0) {
      setPracticeWrongIds(initialWrongIds);
      setMode('practice_wrong');
    } else {
      setMode(normalizeExamModeParam(modeParam));
      setPracticeWrongIds(null);
    }
    setReviewState(null);
  }, [id, modeParam, initialWrongIds, isAdmin, projectorParam]);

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
    setPracticeWrongIds(null);
    if (modeParam || projectorParam) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('mode');
      nextParams.delete('projector');
      nextParams.delete('focusQuestions');
      setSearchParams(nextParams, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectMode = (selectedMode) => {
    requestFullscreenSafe();
    setReviewState(null);
    setPracticeWrongIds(null);
    setMode(selectedMode);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handlePracticeWrong = (wrongIds = []) => {
    if (!Array.isArray(wrongIds) || wrongIds.length === 0) return;
    requestFullscreenSafe();
    setReviewState(null);
    setPracticeWrongIds(wrongIds);
    setMode('practice_wrong');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleReviewAttempt = (attempt, filter = 'all') => {
    if (!attempt) return;
    setReviewState({ attempt, filter });
    setPracticeWrongIds(null);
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

  const adminModals = isAdmin ? (
    <>
      <ExamPrintModal
        open={printModalOpen}
        data={data}
        onClose={() => setPrintModalOpen(false)}
      />
      <ExamQuickEditModal
        open={quickEditState.open}
        data={data}
        initialQuestionId={quickEditState.questionId}
        onClose={() => setQuickEditState({ open: false, questionId: null })}
        onSaved={(updatedDoc) => setData(updatedDoc)}
      />
    </>
  ) : null;

  if (isAdmin && mode === 'projector') {
    return (
      <>
        <ExamProjectorView
          data={data}
          focusQuestionIds={focusQuestionIds}
          onClose={handleBackToModeSelector}
          onQuickEditQuestion={(item) =>
            setQuickEditState({ open: true, questionId: item?.qId || null })
          }
        />
        {adminModals}
      </>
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
        onPracticeWrong={handlePracticeWrong}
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
        onPracticeWrong={handlePracticeWrong}
      />
    );
  }

  if (mode === 'practice_wrong' && Array.isArray(practiceWrongIds) && practiceWrongIds.length > 0) {
    return (
      <ExamPracticeSession
        key={`${data.id}-practice-wrong-${practiceWrongIds.length}`}
        data={data}
        onlyQuestionIds={practiceWrongIds}
        onHome={handleBackToModeSelector}
        onSwitchToRealExam={() => handleSelectMode('real')}
        onReviewAttempt={handleReviewAttempt}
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
    <>
      <ExamModeSelector
        data={data}
        savedAttempts={savedAttempts}
        onSelectMode={handleSelectMode}
        onReviewAttempt={handleReviewAttempt}
        onHome={handleBackToList}
        isAdmin={isAdmin}
        onOpenProjector={() => setMode('projector')}
        onOpenPrint={() => setPrintModalOpen(true)}
        onOpenQuickEdit={() => setQuickEditState({ open: true, questionId: null })}
      />
      {adminModals}
    </>
  );
};

export default ExamDetail;
