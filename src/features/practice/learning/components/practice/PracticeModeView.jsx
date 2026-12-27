import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Button, Drawer } from 'antd';
import {
  Dumbbell,
  BookOpen,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  ClipboardCheck,
  AlertTriangle,
  Trophy,
  Eye,
  RefreshCw,
} from 'lucide-react';
import LearnQuestionCard from '@/features/practice/learning/components/learn/LearnQuestionCard';
import TheoryBlockRenderer from '@/features/practice/learning/components/learn/TheoryBlockRenderer';
import LearningReviewView from '@/features/practice/learning/components/LearningReviewView';
import SessionResult from '@/shared/components/practice/SessionResult';
import useIsMobile from '@/shared/hooks/useIsMobile';
import {
  canSubmitQuestion,
  gradeQuestion,
} from '@/features/practice/learning/core/questionEngine';
import { useSubjectModule } from '@/features/practice/learning/core/SubjectContext';
import { SubjectToolbarButton } from '@/features/practice/learning/core/SubjectToolbar';

const extractPracticeQuestions = (practice) => {
  if (!practice) return [];
  if (Array.isArray(practice)) return practice;
  if (Array.isArray(practice.questions)) return practice.questions;
  return [];
};

const PracticeModeView = ({
  data,
  availableModes = null,
  hasLearn = false,
  onGoToLearn,
  onHome,
  onBack,
  isLightMode = true,
  onToggleTheme,
  isFullscreen = false,
  canFullscreen = false,
  onToggleFullscreen,
}) => {
  const isMobile = useIsMobile(640);
  const { subjectModule } = useSubjectModule();

  const practice = data?.practice ?? data?.modes?.practice;
  const learn = data?.learn ?? data?.modes?.learn;
  const learnTheorySections = useMemo(
    () => (Array.isArray(learn?.theory?.sections) ? learn.theory.sections : []),
    [learn]
  );
  const allQuestions = useMemo(() => extractPracticeQuestions(practice), [practice]);
  const practiceTitle = practice?.title || data?.title || 'Thực hành bài học';

  // phase: 'doing' | 'result'
  const [phase, setPhase] = useState('doing');
  const [retryQuestions, setRetryQuestions] = useState(null); // null = full practice; array = wrong-only drill
  const [questionIdx, setQuestionIdx] = useState(0);
  const [draftAnswers, setDraftAnswers] = useState({});
  const [records, setRecords] = useState({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState('all');
  const [theoryDrawerOpen, setTheoryDrawerOpen] = useState(false);

  const topAnchorRef = useRef(null);
  const stripRef = useRef(null);

  const isRetryMode = Array.isArray(retryQuestions) && retryQuestions.length > 0;
  const questions = isRetryMode ? retryQuestions : allQuestions;

  useEffect(() => {
    setPhase('doing');
    setRetryQuestions(null);
    setQuestionIdx(0);
    setDraftAnswers({});
    setRecords({});
    setReviewOpen(false);
    setReviewFilter('all');
    setTheoryDrawerOpen(false);
  }, [data?.id]);

  // Auto-scroll active question chip into view
  useEffect(() => {
    if (phase !== 'doing') return;
    const container = stripRef.current;
    if (!container) return;
    const activeEl = container.querySelector('[data-active="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [questionIdx, phase]);

  // Scroll to top when switching question or phase
  useEffect(() => {
    const el = topAnchorRef.current;
    if (!el) return;
    const scrollParent = el.closest('.overflow-y-auto');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [questionIdx, phase]);

  const currentQuestion = questions[questionIdx];
  const activeRecord = records[questionIdx] || null;
  const checked = Boolean(activeRecord);
  const currentAnswer = checked ? activeRecord.userAnswer : draftAnswers[questionIdx] ?? null;
  const currentGrade = activeRecord?.gradeResult || null;

  const { correctCount, wrongCount, answeredCount } = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    Object.values(records).forEach((rec) => {
      if (!rec) return;
      if (rec.gradeResult?.isCorrect) correct += 1;
      else wrong += 1;
    });
    return { correctCount: correct, wrongCount: wrong, answeredCount: correct + wrong };
  }, [records]);

  const firstUnansweredIdx = useMemo(() => {
    for (let i = 0; i < questions.length; i += 1) {
      if (!records[i]) return i;
    }
    return -1;
  }, [questions.length, records]);

  const reviewItems = useMemo(
    () =>
      questions.map((q, idx) => {
        const rec = records[idx];
        if (rec) {
          return {
            id: q.id || `q_${idx}`,
            question: q,
            questionIndex: idx,
            totalInGroup: questions.length,
            userAnswer: rec.userAnswer,
            gradeResult: rec.gradeResult,
            isUnanswered: false,
          };
        }
        return {
          id: q.id || `q_${idx}`,
          question: q,
          questionIndex: idx,
          totalInGroup: questions.length,
          userAnswer: null,
          gradeResult: gradeQuestion(q, null, subjectModule),
          isUnanswered: true,
        };
      }),
    [questions, records, subjectModule]
  );

  const wrongQuestionsList = useMemo(
    () => reviewItems.filter((it) => !it.gradeResult?.isCorrect).map((it) => it.question),
    [reviewItems]
  );

  const reviewWrongCount = wrongQuestionsList.length;

  const handleAnswerChange = (nextVal) => {
    if (checked) return;
    setDraftAnswers((prev) => ({
      ...prev,
      [questionIdx]: nextVal,
    }));
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || checked) return;
    if (!canSubmitQuestion(currentQuestion, currentAnswer, subjectModule)) return;

    const result = gradeQuestion(currentQuestion, currentAnswer, subjectModule);
    setRecords((prev) => ({
      ...prev,
      [questionIdx]: {
        question: currentQuestion,
        questionIndex: questionIdx,
        userAnswer: currentAnswer,
        gradeResult: result,
      },
    }));
  };

  const handleGoToQuestion = (targetIdx) => {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    setQuestionIdx(targetIdx);
  };

  const handleNextQuestion = () => {
    if (questionIdx + 1 < questions.length) {
      setQuestionIdx(questionIdx + 1);
      return;
    }
    setPhase('result');
  };

  const handleFinishPractice = () => {
    setReviewOpen(false);
    setPhase('result');
  };

  const handleRestart = () => {
    setPhase('doing');
    setRetryQuestions(null);
    setQuestionIdx(0);
    setDraftAnswers({});
    setRecords({});
    setReviewOpen(false);
    setReviewFilter('all');
  };

  const handleRetryWrongOnly = () => {
    if (wrongQuestionsList.length === 0) return;
    setRetryQuestions(wrongQuestionsList);
    setPhase('doing');
    setQuestionIdx(0);
    setDraftAnswers({});
    setRecords({});
    setReviewOpen(false);
    setReviewFilter('all');
  };

  const openReview = (initialFilter = 'all') => {
    setReviewFilter(initialFilter);
    setReviewOpen(true);
  };

  const renderThemeButton = () =>
    onToggleTheme ? (
      <button
        type="button"
        onClick={onToggleTheme}
        title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
        aria-label={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
        className={`shrink-0 w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
          isLightMode
            ? 'bg-amber-50 border-amber-300 text-amber-700'
            : 'bg-slate-900 border-cyan-500/40 text-yellow-300'
        }`}
      >
        {isLightMode ? <Moon size={14} /> : <Sun size={14} />}
      </button>
    ) : null;

  // Empty state
  if (!questions.length) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div
          className={`rounded-2xl border p-6 sm:p-8 text-center flex flex-col items-center gap-4 shadow-sm ${
            isLightMode
              ? 'bg-white border-slate-200 text-slate-700'
              : 'bg-[#08102d] border-slate-800 text-slate-300'
          }`}
        >
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
              isLightMode
                ? 'bg-amber-50 border border-amber-200 text-amber-600'
                : 'bg-amber-950/50 border border-amber-500/40 text-amber-300'
            }`}
          >
            <Dumbbell size={28} />
          </div>

          <h2
            className={`text-lg sm:text-xl font-extrabold m-0 ${
              isLightMode ? 'text-slate-900' : 'text-white'
            }`}
          >
            Chưa có dữ liệu Thực hành
          </h2>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className={`h-10 px-4 rounded-xl border font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-300 text-slate-700'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                <ArrowLeft size={15} />
                <span>Quay lại</span>
              </button>
            )}
            {hasLearn && onGoToLearn && (
              <button
                type="button"
                onClick={onGoToLearn}
                className="h-10 px-5 rounded-xl bg-indigo-600 text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer border-none"
              >
                <BookOpen size={15} />
                <span>Chế độ Học</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // PHASE 2: FINAL SCORE RESULT + INTEGRATED REVIEW VIEW + RETRY WRONG DRILL
  if (phase === 'result') {
    const score = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 100;

    return (
      <div className="w-full min-h-full flex flex-col">
        {reviewOpen && (
          <LearningReviewView
            items={reviewItems}
            initialFilter={reviewFilter}
            title={isRetryMode ? 'Xem lại lượt ôn câu sai' : 'Xem lại bài làm'}
            backLabel="Kết quả"
            onClose={() => setReviewOpen(false)}
            isLightMode={isLightMode}
            onToggleTheme={onToggleTheme}
          />
        )}

        {/* Keep SessionResult mounted while reviewing so history/mission saving only runs once */}
        <div className={reviewOpen ? 'hidden' : 'w-full'}>
          <SessionResult
            score={score}
            practiceId={isRetryMode ? null : data?.id}
            practiceType="Quiz"
            practiceName={practiceTitle}
            practiceMode="practice"
            availableModes={availableModes}
            backText="Danh sách bài học"
            restartText="Làm lại cả bài"
            resultMessage={
              isRetryMode
                ? `Hoàn thành ôn câu sai! Đạt ${correctCount}/${questions.length} câu đúng (${score}%).`
                : `Hoàn thành bài Thực hành! Đạt ${correctCount}/${questions.length} câu đúng (${score}%).`
            }
            onBack={onHome}
            onRestart={handleRestart}
            extraActions={
              <>
                {reviewWrongCount > 0 && (
                  <Button
                    type="primary"
                    size="large"
                    icon={<RefreshCw size={16} />}
                    onClick={handleRetryWrongOnly}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: '#d97706',
                      borderColor: '#d97706',
                    }}
                  >
                    Luyện lại {reviewWrongCount} câu sai
                  </Button>
                )}
                <Button
                  size="large"
                  icon={<ClipboardCheck size={16} />}
                  onClick={() => openReview('all')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  Xem lại bài làm
                </Button>
                {reviewWrongCount > 0 && (
                  <Button
                    size="large"
                    danger
                    icon={<AlertTriangle size={16} />}
                    onClick={() => openReview('wrong')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    Xem {reviewWrongCount} câu sai
                  </Button>
                )}
              </>
            }
          />
        </div>
      </div>
    );
  }

  // PHASE 1: DOING PRACTICE QUESTIONS
  const isWideQuestion =
    currentQuestion?.type === 'reading_comprehension' ||
    currentQuestion?.type === 'reading_cloze' ||
    currentQuestion?.type === 'sentence_order';
  const isLastQuestion = questionIdx >= questions.length - 1;
  const allAnswered = answeredCount === questions.length;
  const progressPercent = Math.round((answeredCount / questions.length) * 100);

  return (
    <div ref={topAnchorRef} className="w-full min-h-full flex flex-col">
      {/* COMPACT STICKY OPAQUE TOP BAR */}
      <div
        className={`sticky top-0 z-30 border-b transition-colors ${
          isLightMode
            ? 'bg-white border-slate-200 shadow-xs'
            : 'bg-[#070b24] border-slate-800 shadow-md'
        }`}
      >
        {/* Row 1: Back + Progress + Live Score + Actions */}
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-2.5 sm:px-4 h-11 flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Thoát"
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
                }`}
              >
                <ArrowLeft size={16} />
              </button>
            )}

            {isRetryMode && (
              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-extrabold shrink-0">
                Ôn sai
              </span>
            )}

            <span className="text-xs sm:text-sm font-extrabold shrink-0 tabular-nums">
              Câu {questionIdx + 1}/{questions.length}
            </span>

            <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={13} />
                {correctCount}
              </span>
              <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
                <XCircle size={13} />
                {wrongCount}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {allAnswered && (
              <button
                type="button"
                onClick={handleFinishPractice}
                className="h-8 px-2.5 rounded-lg bg-emerald-600 active:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer border-none"
              >
                <Trophy size={13} />
                <span>Kết quả</span>
              </button>
            )}

            <SubjectToolbarButton isLightMode={isLightMode} compact />

            {learnTheorySections.length > 0 && (
              <button
                type="button"
                onClick={() => setTheoryDrawerOpen(true)}
                title="Xem lại lý thuyết bài học"
                className={`h-8 px-2 sm:px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                  isLightMode
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-indigo-950/70 border-indigo-500/40 text-cyan-300'
                }`}
              >
                <Eye size={13} />
                <span className="hidden sm:inline">Lý thuyết</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleRestart}
              title="Làm lại từ đầu"
              aria-label="Làm lại từ đầu"
              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-600 active:bg-slate-100'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <RotateCcw size={14} />
            </button>

            {canFullscreen && onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className={`hidden sm:flex w-8 h-8 rounded-lg border items-center justify-center cursor-pointer ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-cyan-300'
                }`}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            )}

            {renderThemeButton()}
          </div>
        </div>

        {/* Row 2: Clickable Horizontal Question Strip */}
        <div
          ref={stripRef}
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-2.5 sm:px-4 h-9 flex items-center gap-1.5 overflow-x-auto border-t ${
            isLightMode ? 'border-slate-100' : 'border-slate-800/80'
          }`}
          style={{ scrollbarWidth: 'none' }}
        >
          {questions.map((q, idx) => {
            const rec = records[idx];
            const isCurrent = idx === questionIdx;
            const hasDraft = !rec && canSubmitQuestion(q, draftAnswers[idx], subjectModule);

            let dotClass = isLightMode
              ? 'bg-slate-100 border-slate-200 text-slate-500 hover:border-amber-400'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-amber-400/60';

            if (rec) {
              if (rec.gradeResult?.isCorrect) {
                dotClass = isCurrent
                  ? 'bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-300'
                  : 'bg-emerald-500 border-emerald-500 text-white';
              } else {
                dotClass = isCurrent
                  ? 'bg-rose-600 border-rose-600 text-white ring-2 ring-rose-300'
                  : 'bg-rose-500 border-rose-500 text-white';
              }
            } else if (isCurrent) {
              dotClass = 'bg-amber-500 border-amber-500 text-white font-extrabold';
            } else if (hasDraft) {
              dotClass = isLightMode
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-amber-950/50 border-amber-500/40 text-amber-300';
            }

            return (
              <button
                key={q.id || idx}
                type="button"
                data-active={isCurrent ? 'true' : 'false'}
                onClick={() => handleGoToQuestion(idx)}
                aria-label={`Câu ${idx + 1}`}
                className={`shrink-0 min-w-[26px] h-6 px-1.5 rounded-md border text-[11px] font-bold flex items-center justify-center transition-all cursor-pointer ${dotClass}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Thin Progress Line */}
        <div className="w-full h-1 bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full bg-amber-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* ACTIVE QUESTION (flat edge-to-edge on mobile, card on desktop) */}
      <div
        className={`flex-1 w-full ${
          isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
        } mx-auto px-0 sm:px-4 py-0 sm:py-4`}
      >
        {currentQuestion && (
          <LearnQuestionCard
            question={currentQuestion}
            questionIndex={questionIdx}
            totalQuestions={questions.length}
            answer={currentAnswer}
            onChange={handleAnswerChange}
            checked={checked}
            gradeResult={currentGrade}
            onSubmitShortcut={handleCheckAnswer}
            isLightMode={isLightMode}
            hideQuestionNumber={true}
            mobileStickyTopClass="top-[86px]"
          />
        )}
      </div>

      {/* COMPACT STICKY BOTTOM ACTION BAR */}
      <div
        className={`sticky bottom-0 z-20 border-t px-2.5 sm:px-4 py-2 ${
          isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
        }`}
      >
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto flex items-center justify-between gap-2`}
        >
          {/* Prev Question */}
          <button
            type="button"
            disabled={questionIdx <= 0}
            onClick={() => handleGoToQuestion(questionIdx - 1)}
            aria-label="Câu trước"
            className={`h-10 sm:h-11 px-3 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0 ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
            }`}
          >
            <ArrowLeft size={15} />
            <span className="hidden sm:inline">Trước</span>
          </button>

          {/* Center Primary CTA */}
          {!checked ? (
            <button
              type="button"
              disabled={!canSubmitQuestion(currentQuestion, currentAnswer, subjectModule)}
              onClick={handleCheckAnswer}
              className="flex-1 sm:flex-none sm:min-w-[180px] h-10 sm:h-11 px-5 rounded-xl bg-amber-500 active:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-sm cursor-pointer border-none"
            >
              Kiểm tra đáp án
            </button>
          ) : !isLastQuestion ? (
            <button
              type="button"
              onClick={handleNextQuestion}
              className="flex-1 sm:flex-none sm:min-w-[180px] h-10 sm:h-11 px-5 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
            >
              <span>Câu tiếp theo</span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <div className="flex-1 sm:flex-none flex items-center justify-end gap-2">
              {!allAnswered && firstUnansweredIdx >= 0 && (
                <button
                  type="button"
                  onClick={() => handleGoToQuestion(firstUnansweredIdx)}
                  className={`h-10 sm:h-11 px-3 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                    isLightMode
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                  }`}
                >
                  <span>Câu {firstUnansweredIdx + 1}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleFinishPractice}
                className="flex-1 sm:flex-none sm:min-w-[160px] h-10 sm:h-11 px-5 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
              >
                <Trophy size={15} />
                <span>Xem kết quả</span>
              </button>
            </div>
          )}

          {/* Right Next Question (always allows skipping to next question when not checked) */}
          {!checked &&
            (!isLastQuestion ? (
              <button
                type="button"
                onClick={() => handleGoToQuestion(questionIdx + 1)}
                aria-label="Câu tiếp theo"
                className={`h-10 sm:h-11 px-3 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
                }`}
              >
                <span>Sau</span>
                <ArrowRight size={15} />
              </button>
            ) : answeredCount > 0 ? (
              <button
                type="button"
                onClick={handleFinishPractice}
                className={`h-10 sm:h-11 px-3 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                  isLightMode
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                }`}
              >
                <Trophy size={14} />
                <span>Kết thúc</span>
              </button>
            ) : (
              <div className="w-10 sm:w-20 shrink-0" />
            ))}
        </div>
      </div>

      {/* ON-DEMAND LESSON THEORY PEEK DRAWER */}
      {learnTheorySections.length > 0 && (
        <Drawer
          title={
            <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
              <BookOpen size={16} className="text-indigo-600" />
              <span className="truncate">{learn?.theory?.title || 'Lý thuyết bài học'}</span>
            </div>
          }
          placement={isMobile ? 'bottom' : 'right'}
          height={isMobile ? '80vh' : undefined}
          width={isMobile ? undefined : 520}
          open={theoryDrawerOpen}
          onClose={() => setTheoryDrawerOpen(false)}
          zIndex={110}
          styles={{
            header: {
              padding: '10px 14px',
              background: isLightMode ? '#ffffff' : '#070b24',
              color: isLightMode ? '#0f172a' : '#f8fafc',
              borderBottom: isLightMode ? '1px solid #e2e8f0' : '1px solid #1e293b',
            },
            body: {
              padding: isMobile ? 12 : 16,
              background: isLightMode ? '#f8fafc' : '#060a1e',
              color: isLightMode ? '#0f172a' : '#f1f5f9',
            },
          }}
        >
          <div className="flex flex-col gap-4">
            {learnTheorySections.map((sec, sIdx) => (
              <div
                key={sec.id || sIdx}
                className={`p-3 sm:p-4 rounded-xl border flex flex-col gap-3 ${
                  isLightMode
                    ? 'bg-white border-slate-200'
                    : 'bg-[#08102d] border-slate-800'
                }`}
              >
                {sec.title && (
                  <h3
                    className={`text-sm sm:text-base font-extrabold m-0 ${
                      isLightMode ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {sec.title}
                  </h3>
                )}
                {(sec.blocks || []).map((blk, bIdx) => (
                  <TheoryBlockRenderer key={bIdx} block={blk} isLightMode={isLightMode} />
                ))}
              </div>
            ))}
          </div>
        </Drawer>
      )}
    </div>
  );
};

export default PracticeModeView;
