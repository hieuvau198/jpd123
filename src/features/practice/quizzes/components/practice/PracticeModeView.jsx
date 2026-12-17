import React, { useState, useMemo, useEffect } from 'react';
import {
  Dumbbell,
  BookOpen,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  Trophy,
  AlertTriangle,
  RotateCcw,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import LearnQuestionCard from '@/features/practice/quizzes/components/learn/LearnQuestionCard';
import SessionResult from '@/shared/components/practice/SessionResult';
import {
  canSubmitLearnQuestion,
  gradeLearnQuestion,
} from '@/features/practice/quizzes/utils/learnUtils';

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
  const practice = data?.practice ?? data?.modes?.practice;
  const questions = useMemo(() => extractPracticeQuestions(practice), [practice]);
  const practiceTitle = practice?.title || data?.title || 'Thực hành bài tập';

  // phase: 'doing' | 'review_wrong' | 'result'
  const [phase, setPhase] = useState('doing');
  const [questionIdx, setQuestionIdx] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState(null);
  const [checked, setChecked] = useState(false);
  const [currentGrade, setCurrentGrade] = useState(null);
  const [records, setRecords] = useState([]);
  const [wrongReviewIdx, setWrongReviewIdx] = useState(0);

  useEffect(() => {
    setPhase('doing');
    setQuestionIdx(0);
    setCurrentAnswer(null);
    setChecked(false);
    setCurrentGrade(null);
    setRecords([]);
    setWrongReviewIdx(0);
  }, [data?.id]);

  const currentQuestion = questions[questionIdx];

  const wrongRecords = useMemo(
    () => records.filter((rec) => rec && !rec.gradeResult?.isCorrect),
    [records]
  );

  const correctCount = useMemo(
    () => records.filter((rec) => rec && rec.gradeResult?.isCorrect).length,
    [records]
  );

  const wrongCount = wrongRecords.length;
  const answeredCount = records.filter(Boolean).length;

  const handleCheckAnswer = () => {
    if (!currentQuestion || checked) return;
    if (!canSubmitLearnQuestion(currentQuestion, currentAnswer)) return;

    const result = gradeLearnQuestion(currentQuestion, currentAnswer);
    setCurrentGrade(result);
    setChecked(true);
    setRecords((prev) => {
      const next = [...prev];
      next[questionIdx] = {
        question: currentQuestion,
        questionIndex: questionIdx,
        userAnswer: currentAnswer,
        gradeResult: result,
      };
      return next;
    });
  };

  const handleNextQuestion = () => {
    if (questionIdx + 1 < questions.length) {
      setQuestionIdx((prev) => prev + 1);
      setCurrentAnswer(null);
      setChecked(false);
      setCurrentGrade(null);
      return;
    }

    if (wrongRecords.length > 0) {
      setWrongReviewIdx(0);
      setPhase('review_wrong');
    } else {
      setPhase('result');
    }
  };

  const handleRestart = () => {
    setPhase('doing');
    setQuestionIdx(0);
    setCurrentAnswer(null);
    setChecked(false);
    setCurrentGrade(null);
    setRecords([]);
    setWrongReviewIdx(0);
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

  // PHASE 3: FINAL SCORE RESULT
  if (phase === 'result') {
    const score = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 100;

    return (
      <div className="w-full py-4">
        {wrongRecords.length > 0 && (
          <div className="max-w-4xl mx-auto px-4 pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => {
                setWrongReviewIdx(0);
                setPhase('review_wrong');
              }}
              className={`px-4 py-2.5 rounded-xl border font-bold text-sm flex items-center gap-2 cursor-pointer ${
                isLightMode
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-rose-950/50 border-rose-500/50 text-rose-300'
              }`}
            >
              <AlertTriangle size={15} />
              <span>Xem lại {wrongRecords.length} câu làm sai</span>
            </button>
          </div>
        )}

        <SessionResult
          score={score}
          practiceId={data?.id}
          practiceType="Quiz"
          practiceName={practiceTitle}
          practiceMode="practice"
          availableModes={availableModes}
          backText="Danh sách bài tập"
          restartText="Làm lại"
          resultMessage={`Hoàn thành bài Thực hành! Đạt ${correctCount}/${questions.length} câu đúng (${score}%).`}
          onBack={onHome}
          onRestart={handleRestart}
        />
      </div>
    );
  }

  // PHASE 2: SEQUENTIAL WRONG-QUESTION REVIEW
  if (phase === 'review_wrong' && wrongRecords.length > 0) {
    const activeWrong = wrongRecords[wrongReviewIdx] || wrongRecords[0];
    const isLastWrong = wrongReviewIdx >= wrongRecords.length - 1;
    const isWideWrong =
      activeWrong.question?.type === 'reading_comprehension' ||
      activeWrong.question?.type === 'sentence_order';

    return (
      <div className="w-full min-h-full flex flex-col">
        {/* Sticky Top Bar */}
        <div
          className={`sticky top-0 z-30 border-b ${
            isLightMode ? 'bg-white border-rose-200 shadow-xs' : 'bg-[#070b24] border-rose-900/60'
          }`}
        >
          <div
            className={`${
              isWideWrong ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto px-2.5 sm:px-4 h-[48px] flex items-center justify-between gap-2`}
          >
            <div className="flex items-center gap-1.5 overflow-x-auto flex-1 min-w-0" style={{ scrollbarWidth: 'none' }}>
              <span className="shrink-0 text-xs font-extrabold text-rose-600 dark:text-rose-400 mr-1">
                Câu sai ({wrongReviewIdx + 1}/{wrongRecords.length})
              </span>
              {wrongRecords.map((rec, idx) => {
                const isCurrent = idx === wrongReviewIdx;
                return (
                  <button
                    key={rec.question.id || rec.questionIndex}
                    type="button"
                    onClick={() => setWrongReviewIdx(idx)}
                    className={`shrink-0 min-w-[28px] h-7 px-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
                      isCurrent
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : isLightMode
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                    }`}
                  >
                    {rec.questionIndex + 1}
                  </button>
                );
              })}
            </div>
            {renderThemeButton()}
          </div>
        </div>

        {/* Review Question */}
        <div
          className={`flex-1 w-full ${
            isWideWrong ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-3 sm:px-4 py-3 sm:py-5`}
        >
          <LearnQuestionCard
            key={`review_${activeWrong.question.id || activeWrong.questionIndex}`}
            question={activeWrong.question}
            questionIndex={activeWrong.questionIndex}
            totalQuestions={questions.length}
            answer={activeWrong.userAnswer}
            onChange={() => {}}
            checked={true}
            gradeResult={activeWrong.gradeResult}
            isLightMode={isLightMode}
          />
        </div>

        {/* Sticky Bottom Bar */}
        <div
          className={`sticky bottom-0 z-20 border-t px-3 sm:px-4 py-2.5 ${
            isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
          }`}
        >
          <div
            className={`${
              isWideWrong ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto flex items-center justify-between gap-2.5`}
          >
            <button
              type="button"
              disabled={wrongReviewIdx === 0}
              onClick={() => setWrongReviewIdx((prev) => Math.max(0, prev - 1))}
              className={`h-11 px-4 rounded-xl border font-bold text-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0 ${
                isLightMode
                  ? 'bg-white border-slate-200 text-slate-700'
                  : 'bg-slate-900 border-slate-700 text-slate-200'
              }`}
            >
              <ArrowLeft size={15} />
              <span>Trước</span>
            </button>

            {!isLastWrong ? (
              <button
                type="button"
                onClick={() =>
                  setWrongReviewIdx((prev) => Math.min(wrongRecords.length - 1, prev + 1))
                }
                className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-rose-600 active:bg-rose-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
              >
                <span>
                  Câu sai tiếp ({wrongReviewIdx + 2}/{wrongRecords.length})
                </span>
                <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPhase('result')}
                className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
              >
                <Trophy size={16} />
                <span>Xem điểm số</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // PHASE 1: DOING PRACTICE QUESTIONS
  const isWideQuestion =
    currentQuestion?.type === 'reading_comprehension' ||
    currentQuestion?.type === 'sentence_order';
  const isLastQuestion = questionIdx >= questions.length - 1;
  const progressPercent = Math.round((answeredCount / questions.length) * 100);

  return (
    <div className="w-full min-h-full flex flex-col">
      {/* SINGLE STICKY OPAQUE TOP BAR */}
      <div
        className={`sticky top-0 z-30 border-b transition-colors ${
          isLightMode
            ? 'bg-white border-slate-200 shadow-xs'
            : 'bg-[#070b24] border-slate-800 shadow-md'
        }`}
      >
        {/* Row 1: Back + Progress + Live Score + Restart + Theme */}
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-2.5 sm:px-4 h-[48px] flex items-center justify-between gap-2`}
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

            <span className="text-xs sm:text-sm font-extrabold shrink-0">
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

        {/* Row 2: Compact Horizontal Question Strip */}
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-2.5 sm:px-4 h-[38px] flex items-center gap-1.5 overflow-x-auto border-t ${
            isLightMode ? 'border-slate-100' : 'border-slate-800/80'
          }`}
          style={{ scrollbarWidth: 'none' }}
        >
          {questions.map((q, idx) => {
            const rec = records[idx];
            const isCurrent = idx === questionIdx;

            let dotClass = isLightMode
              ? 'bg-slate-100 border-slate-200 text-slate-400'
              : 'bg-slate-900 border-slate-800 text-slate-500';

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
            }

            return (
              <div
                key={q.id || idx}
                className={`shrink-0 min-w-[26px] h-6 px-1.5 rounded-md border text-[11px] font-bold flex items-center justify-center transition-all ${dotClass}`}
              >
                {idx + 1}
              </div>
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

      {/* ACTIVE QUESTION */}
      <div
        className={`flex-1 w-full ${
          isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
        } mx-auto px-3 sm:px-4 py-3 sm:py-5`}
      >
        {currentQuestion && (
          <LearnQuestionCard
            question={currentQuestion}
            questionIndex={questionIdx}
            totalQuestions={questions.length}
            answer={currentAnswer}
            onChange={setCurrentAnswer}
            checked={checked}
            gradeResult={currentGrade}
            onSubmitShortcut={handleCheckAnswer}
            isLightMode={isLightMode}
          />
        )}
      </div>

      {/* STICKY BOTTOM ACTION BAR */}
      <div
        className={`sticky bottom-0 z-20 border-t px-3 sm:px-4 py-2.5 ${
          isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
        }`}
      >
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto flex justify-end`}
        >
          {!checked ? (
            <button
              type="button"
              disabled={!canSubmitLearnQuestion(currentQuestion, currentAnswer)}
              onClick={handleCheckAnswer}
              className="w-full sm:w-auto h-11 px-7 rounded-xl bg-amber-500 active:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm shadow-sm cursor-pointer border-none"
            >
              Kiểm tra đáp án
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextQuestion}
              className={`w-full sm:w-auto h-11 px-7 rounded-xl text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none ${
                isLastQuestion && wrongRecords.length > 0
                  ? 'bg-rose-600 active:bg-rose-700'
                  : 'bg-emerald-600 active:bg-emerald-700'
              }`}
            >
              <span>
                {!isLastQuestion
                  ? 'Câu tiếp theo'
                  : wrongRecords.length > 0
                  ? `Xem lại ${wrongRecords.length} câu sai`
                  : 'Xem điểm số'}
              </span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default PracticeModeView;
