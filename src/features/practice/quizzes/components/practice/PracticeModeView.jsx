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
  Circle,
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
  const practiceDescription = practice?.description || '';

  // phase: 'doing' | 'review_wrong' | 'result'
  const [phase, setPhase] = useState('doing');
  const [questionIdx, setQuestionIdx] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState(null);
  const [checked, setChecked] = useState(false);
  const [currentGrade, setCurrentGrade] = useState(null);
  // records[idx] = { question, questionIndex, userAnswer, gradeResult }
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
  const remainingCount = Math.max(0, questions.length - answeredCount);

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
        className={`shrink-0 w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
          isLightMode
            ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
            : 'bg-slate-900 border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
        }`}
      >
        {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
      </button>
    ) : null;

  // Empty state when no practice data
  if (!questions.length) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div
          className={`rounded-2xl border p-8 sm:p-10 text-center flex flex-col items-center gap-4 shadow-sm ${
            isLightMode
              ? 'bg-white border-slate-200 text-slate-700'
              : 'bg-[#08102d] border-slate-800 text-slate-300'
          }`}
        >
          <div
            className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
              isLightMode
                ? 'bg-amber-50 border border-amber-200 text-amber-600'
                : 'bg-amber-950/50 border border-amber-500/40 text-amber-300'
            }`}
          >
            <Dumbbell size={32} />
          </div>

          <h2
            className={`text-xl sm:text-2xl font-extrabold m-0 ${
              isLightMode ? 'text-slate-900' : 'text-white'
            }`}
          >
            Chưa có dữ liệu Chế độ Thực hành
          </h2>

          <p className="text-sm sm:text-base m-0 opacity-85 max-w-md leading-relaxed">
            Bài tập này hiện chưa được import dữ liệu cho chế độ Thực hành. Quản trị viên có thể bổ
            sung file JSON chế độ Thực hành với cùng mã bài tập <code>{data?.id}</code>.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className={`px-5 py-2.5 rounded-xl border font-bold text-sm inline-flex items-center gap-2 cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-300 text-slate-700'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                <ArrowLeft size={16} />
                <span>Quay lại</span>
              </button>
            )}
            {hasLearn && onGoToLearn && (
              <button
                type="button"
                onClick={onGoToLearn}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-md transition-all inline-flex items-center gap-2 cursor-pointer border-none"
              >
                <BookOpen size={17} />
                <span>Chuyển sang Chế độ Học</span>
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
      <div className="w-full">
        {wrongRecords.length > 0 && (
          <div className="max-w-4xl mx-auto px-4 pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setWrongReviewIdx(0);
                setPhase('review_wrong');
              }}
              className={`px-5 py-2.5 rounded-xl border font-bold text-sm flex items-center gap-2 cursor-pointer transition-all ${
                isLightMode
                  ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                  : 'bg-rose-950/50 border-rose-500/50 text-rose-300 hover:bg-rose-900/50'
              }`}
            >
              <AlertTriangle size={16} />
              <span>Xem lại {wrongRecords.length} câu đã làm sai</span>
            </button>
          </div>
        )}

        <SessionResult
          score={score}
          practiceId={data?.id}
          practiceType="Quiz"
          practiceName={practiceTitle}
          backText="Danh sách bài tập"
          restartText="Làm lại Thực hành"
          resultMessage={`Bạn đã hoàn thành bài Thực hành! Đạt ${correctCount}/${questions.length} câu chính xác (${score}%).`}
          onBack={onHome}
          onRestart={handleRestart}
        />
      </div>
    );
  }

  // PHASE 2: SEQUENTIAL WRONG-QUESTION REVIEW (BEFORE FINAL SCORE)
  if (phase === 'review_wrong' && wrongRecords.length > 0) {
    const activeWrong = wrongRecords[wrongReviewIdx] || wrongRecords[0];
    const isLastWrong = wrongReviewIdx >= wrongRecords.length - 1;
    const isWideWrong =
      activeWrong.question?.type === 'reading_comprehension' ||
      activeWrong.question?.type === 'sentence_order';

    return (
      <div
        className={`${
          isWideWrong ? 'max-w-6xl' : 'max-w-4xl'
        } mx-auto px-3 sm:px-4 py-2 sm:py-4 flex flex-col gap-4 transition-all`}
      >
        {/* Compact Wrong-Question Strip + Theme Toggle */}
        <div
          className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
            isLightMode
              ? 'bg-rose-50/80 border-rose-200'
              : 'bg-rose-950/30 border-rose-500/40'
          }`}
        >
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 flex-1 min-w-0">
            <span className="shrink-0 text-xs font-extrabold text-rose-600 dark:text-rose-300 mr-1">
              Câu sai ({wrongReviewIdx + 1}/{wrongRecords.length}):
            </span>
            {wrongRecords.map((rec, idx) => {
              const isCurrent = idx === wrongReviewIdx;
              return (
                <button
                  key={rec.question.id || rec.questionIndex}
                  type="button"
                  onClick={() => setWrongReviewIdx(idx)}
                  className={`shrink-0 min-w-[30px] h-7 px-2 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-rose-600 border-rose-600 text-white shadow-xs ring-2 ring-rose-300'
                      : isLightMode
                      ? 'bg-white border-rose-200 text-rose-700 hover:bg-rose-100'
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

        {/* Render Wrong Question IDENTICALLY to when doing */}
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

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={wrongReviewIdx === 0}
            onClick={() => setWrongReviewIdx((prev) => Math.max(0, prev - 1))}
            className={`px-5 py-3 rounded-xl border font-bold text-sm sm:text-base flex items-center gap-2 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              isLightMode
                ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
          >
            <ArrowLeft size={17} />
            <span>Câu sai trước</span>
          </button>

          {!isLastWrong ? (
            <button
              type="button"
              onClick={() => setWrongReviewIdx((prev) => Math.min(wrongRecords.length - 1, prev + 1))}
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm sm:text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
            >
              <span>
                Câu sai tiếp theo ({wrongReviewIdx + 2}/{wrongRecords.length})
              </span>
              <ArrowRight size={18} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPhase('result')}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-600 bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white font-extrabold text-sm sm:text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
            >
              <Trophy size={18} />
              <span>Hoàn thành & Xem điểm số</span>
            </button>
          )}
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
    <div
      className={`${
        isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
      } mx-auto px-3 sm:px-4 py-2 sm:py-4 flex flex-col gap-4 transition-all`}
    >
      {/* Ultra-compact Top Bar: Color-only Question Strip + Theme Toggle */}
      <div
        className={`rounded-xl border px-2.5 py-2 flex items-center justify-between gap-2 ${
          isLightMode ? 'bg-white border-slate-200 shadow-2xs' : 'bg-[#08102d] border-slate-800'
        }`}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 flex-1 min-w-0">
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
              dotClass =
                'bg-amber-500 border-amber-500 text-white font-extrabold ring-2 ring-amber-300/80 shadow-xs';
            }

            return (
              <div
                key={q.id || idx}
                title={
                  rec
                    ? rec.gradeResult?.isCorrect
                      ? `Câu ${idx + 1}: Đúng`
                      : `Câu ${idx + 1}: Sai`
                    : isCurrent
                    ? `Câu ${idx + 1}: Đang làm`
                    : `Câu ${idx + 1}: Chưa làm`
                }
                className={`shrink-0 min-w-[28px] h-7 px-1.5 rounded-lg border text-xs font-bold flex items-center justify-center transition-all ${dotClass}`}
              >
                {idx + 1}
              </div>
            );
          })}
        </div>

        {renderThemeButton()}
      </div>

      {/* Active Question Card */}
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

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleRestart}
          className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
            isLightMode
              ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          <RotateCcw size={14} />
          <span>Làm lại từ đầu</span>
        </button>

        {!checked ? (
          <button
            type="button"
            disabled={!canSubmitLearnQuestion(currentQuestion, currentAnswer)}
            onClick={handleCheckAnswer}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none"
          >
            Kiểm tra đáp án
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNextQuestion}
            className={`w-full sm:w-auto px-8 py-3.5 rounded-xl text-white font-extrabold text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none ${
              isLastQuestion && wrongRecords.length > 0
                ? 'bg-rose-600 hover:bg-rose-500'
                : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            <span>
              {!isLastQuestion
                ? 'Câu tiếp theo'
                : wrongRecords.length > 0
                ? `Xem lại ${wrongRecords.length} câu làm sai`
                : 'Xem điểm số'}
            </span>
            <ArrowRight size={18} />
          </button>
        )}
      </div>

      {/* Bottom Summary & Controls Card (moved below question for compact mobile view) */}
      <div
        className={`mt-2 rounded-2xl border p-4 flex flex-col gap-3 ${
          isLightMode ? 'bg-white/90 border-slate-200' : 'bg-[#08102d] border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <Dumbbell size={15} className="text-amber-500 shrink-0" />
              <span className="truncate">{practiceTitle}</span>
            </div>
            {practiceDescription && (
              <div
                className={`text-xs mt-1 leading-relaxed ${
                  isLightMode ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {practiceDescription}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {canFullscreen && onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-all ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-cyan-300 hover:border-cyan-400'
                }`}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            )}
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <ArrowLeft size={13} />
                <span>Thoát</span>
              </button>
            )}
          </div>
        </div>

        {/* Counters */}
        <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
            }`}
          >
            <CheckCircle2 size={13} />
            <span>Đúng: {correctCount}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              isLightMode
                ? 'bg-rose-50 border-rose-200 text-rose-700'
                : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
            }`}
          >
            <XCircle size={13} />
            <span>Sai: {wrongCount}</span>
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
              isLightMode
                ? 'bg-slate-100 border-slate-200 text-slate-600'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <Circle size={11} />
            <span>
              Còn: {remainingCount}/{questions.length}
            </span>
          </span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-indigo-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default PracticeModeView;
