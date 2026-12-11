import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button, Drawer, Badge, Modal } from 'antd';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  SECTION_TYPE_LABELS,
  flattenExamQuestions,
  formatTimer,
  gradeQuestion,
  isQuestionAnswered,
  renderRichText,
  shuffleArray,
} from './examUtils';
import MultipleChoiceQuestion from './questions/MultipleChoiceQuestion';
import FillBlankQuestion from './questions/FillBlankQuestion';
import FindErrorQuestion from './questions/FindErrorQuestion';
import SentenceRewriteQuestion from './questions/SentenceRewriteQuestion';
import SentenceReorderQuestion from './questions/SentenceReorderQuestion';
import SessionResult from '@/shared/components/practice/SessionResult';
import {
  useStudyingExitGuard,
  requestFullscreenSafe,
  exitFullscreenSafe,
} from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';

const resolveQuestionType = (item) => {
  if (!item) return 'multiple_choice';
  if (item.type === 'reading_cloze' || item.type === 'reading_comprehension') {
    if (item.question?.type) return item.question.type;
    return item.question?.options ? item.type : 'fill_blank';
  }
  return item.type;
};

const getInitialAnswer = (item) => {
  if (!item) return undefined;
  const resolvedType = resolveQuestionType(item);

  if (resolvedType === 'fill_blank' || resolvedType === 'sentence_rewrite') {
    return '';
  }

  if (resolvedType === 'sentence_reorder') {
    if (item.question?.mode === 'sentences') {
      return (item.question.items || []).map((it) => it.id);
    }
    return [];
  }

  return undefined;
};

const getOptionDisplayText = (question, value) => {
  if (value === undefined || value === null || value === '') return null;
  const found = (question?.options || []).find((o) => o.id === value);
  return found ? found.text : String(value);
};

const ExamPracticeSession = ({ data, onHome, onSwitchToRealExam }) => {
  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const totalQuestions = flatQuestions.length;

  const questionsBySection = useMemo(() => {
    const map = {};
    flatQuestions.forEach((item) => {
      if (!map[item.sectionIndex]) map[item.sectionIndex] = [];
      map[item.sectionIndex].push(item);
    });
    return map;
  }, [flatQuestions]);

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = localStorage.getItem('exam_theme');
    return saved ? saved === 'light' : true;
  });

  const [initialQueue] = useState(() => shuffleArray(flattenExamQuestions(data)));
  const [queue, setQueue] = useState(initialQueue);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [round, setRound] = useState(1);
  // phase: 'practicing' | 'retry_transition' | 'completed'
  const [phase, setPhase] = useState(initialQueue.length > 0 ? 'practicing' : 'completed');

  const [currentAnswer, setCurrentAnswer] = useState(() => getInitialAnswer(initialQueue[0]));
  const [checked, setChecked] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);

  const [nextRoundWrong, setNextRoundWrong] = useState([]);
  const [firstAttemptResults, setFirstAttemptResults] = useState({});
  const [masteredIds, setMasteredIds] = useState(() => new Set());
  const [solvedAnswers, setSolvedAnswers] = useState({});
  const [roundCorrectCount, setRoundCorrectCount] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);

  const {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue,
    toggleFullscreen,
  } = useStudyingExitGuard({
    isGuardEnabled: phase !== 'completed',
    onBack: onHome,
  });

  useEffect(() => {
    requestFullscreenSafe();
    return () => {
      exitFullscreenSafe();
    };
  }, []);

  useEffect(() => {
    if (phase === 'completed') return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const currentItem = phase === 'practicing' ? queue[currentIndex] : null;
  const resolvedType = useMemo(() => resolveQuestionType(currentItem), [currentItem]);

  const canCheck = useMemo(() => {
    if (!currentItem || checked) return false;
    return isQuestionAnswered(currentItem.question, resolvedType, currentAnswer);
  }, [currentItem, checked, resolvedType, currentAnswer]);

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('exam_theme', next ? 'light' : 'dark');
      return next;
    });
  };

  const handleCheck = useCallback(() => {
    if (!currentItem || checked || !canCheck) return;

    const result = gradeQuestion(currentItem.question, resolvedType, currentAnswer);
    setCurrentResult(result);
    setChecked(true);

    if (round === 1) {
      setFirstAttemptResults((prev) => ({
        ...prev,
        [currentItem.qId]: result,
      }));
    }

    if (result.isCorrect) {
      setRoundCorrectCount((prev) => prev + 1);
      setMasteredIds((prev) => {
        const next = new Set(prev);
        next.add(currentItem.qId);
        return next;
      });
      setSolvedAnswers((prev) => ({
        ...prev,
        [currentItem.qId]: currentAnswer,
      }));
    } else {
      setNextRoundWrong((prev) => {
        if (prev.some((item) => item.qId === currentItem.qId)) return prev;
        return [...prev, currentItem];
      });
    }
  }, [currentItem, checked, canCheck, resolvedType, currentAnswer, round]);

  const handleNext = useCallback(() => {
    if (!checked) return;

    if (currentIndex + 1 < queue.length) {
      const nextIdx = currentIndex + 1;
      const nextItem = queue[nextIdx];
      setCurrentIndex(nextIdx);
      setCurrentAnswer(getInitialAnswer(nextItem));
      setChecked(false);
      setCurrentResult(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (nextRoundWrong.length > 0) {
      setPhase('retry_transition');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setPhase('completed');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [checked, currentIndex, queue, nextRoundWrong.length]);

  const handleStartRetryRound = () => {
    const retryQueue = shuffleArray(nextRoundWrong);
    setQueue(retryQueue);
    setCurrentIndex(0);
    setRound((prev) => prev + 1);
    setNextRoundWrong([]);
    setRoundCorrectCount(0);
    setCurrentAnswer(getInitialAnswer(retryQueue[0]));
    setChecked(false);
    setCurrentResult(null);
    setPhase('practicing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestart = () => {
    const freshQueue = shuffleArray(flatQuestions);
    setQueue(freshQueue);
    setCurrentIndex(0);
    setRound(1);
    setNextRoundWrong([]);
    setFirstAttemptResults({});
    setMasteredIds(new Set());
    setSolvedAnswers({});
    setRoundCorrectCount(0);
    setElapsedSeconds(0);
    setCurrentAnswer(getInitialAnswer(freshQueue[0]));
    setChecked(false);
    setCurrentResult(null);
    setPhase(freshQueue.length > 0 ? 'practicing' : 'completed');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Enter shortcut: check answer when ready, or move to next question after checking
  useEffect(() => {
    if (phase !== 'practicing' || exitModalOpen) return;

    const handleKeyDown = (e) => {
      if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const tagName = e.target?.tagName;
      if (tagName === 'TEXTAREA') return;

      if (!checked && canCheck) {
        e.preventDefault();
        handleCheck();
      } else if (checked) {
        e.preventDefault();
        handleNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, exitModalOpen, checked, canCheck, handleCheck, handleNext]);

  // First-attempt stats for fair summary & SessionResult
  const firstAttemptCorrect = useMemo(
    () => Object.values(firstAttemptResults).filter((r) => r.isCorrect).length,
    [firstAttemptResults]
  );
  const firstAttemptWrong = Math.max(0, totalQuestions - firstAttemptCorrect);
  const scorePercent =
    totalQuestions > 0 ? Math.round((firstAttemptCorrect / totalQuestions) * 100) : 100;
  const scoreOutOf10 =
    totalQuestions > 0 ? Number(((firstAttemptCorrect / totalQuestions) * 10).toFixed(2)) : 10;

  const isReadingQuestion =
    currentItem &&
    (currentItem.sectionType === 'reading_cloze' ||
      currentItem.sectionType === 'reading_comprehension') &&
    Boolean(currentItem.section?.passage);

  const renderReadingPassage = () => {
    if (!currentItem || !currentItem.section?.passage) return null;
    const section = currentItem.section;
    const isCloze = currentItem.sectionType === 'reading_cloze';
    const passageText = section.passage || '';

    const passageBoxClass = isLightMode
      ? 'bg-amber-50/70 border-amber-200 text-slate-800'
      : 'bg-[#08102e] border-cyan-900/60 text-slate-100';

    const renderBody = () => {
      if (!isCloze) {
        return (
          <div className="space-y-3 text-base sm:text-[17px] leading-relaxed text-justify">
            {passageText.split(/\n\s*\n/).map((para, idx) => (
              <p key={idx} className="m-0">
                {renderRichText(para)}
              </p>
            ))}
          </div>
        );
      }

      const sectionQuestions = questionsBySection[currentItem.sectionIndex] || [];
      const parts = passageText.split(/(\[(?:blank_)?\d+\])/g);

      return (
        <div className="text-base sm:text-[17px] leading-[2.15] text-justify whitespace-pre-wrap">
          {parts.map((part, idx) => {
            const match = part.match(/^\[(?:blank_)?(\d+)\]$/);
            if (!match) {
              return <React.Fragment key={idx}>{renderRichText(part)}</React.Fragment>;
            }

            const localIdx = parseInt(match[1], 10) - 1;
            const qItem = sectionQuestions[localIdx];
            if (!qItem) return <span key={idx}>{part}</span>;

            const isCurrentBlank = qItem.qId === currentItem.qId;

            if (isCurrentBlank) {
              const displayText = getOptionDisplayText(qItem.question, currentAnswer);
              const correctId = qItem.question.correct_answer || qItem.question.correct_option_id;
              const correctOptText = getOptionDisplayText(qItem.question, correctId);

              let pillStyle = isLightMode
                ? 'bg-indigo-100 border-indigo-500 text-indigo-900 ring-2 ring-indigo-300/70 font-bold'
                : 'bg-indigo-900/70 border-cyan-400 text-cyan-100 ring-2 ring-cyan-400/40 font-bold';

              if (checked) {
                pillStyle = currentResult?.isCorrect
                  ? isLightMode
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-900 ring-2 ring-emerald-300/70 font-bold'
                    : 'bg-emerald-900/70 border-emerald-400 text-emerald-200 ring-2 ring-emerald-400/40 font-bold'
                  : isLightMode
                  ? 'bg-rose-100 border-rose-500 text-rose-900 ring-2 ring-rose-300/70 font-bold'
                  : 'bg-rose-900/70 border-rose-400 text-rose-200 ring-2 ring-rose-400/40 font-bold';
              }

              return (
                <span key={idx} className="inline-flex items-center flex-wrap gap-1 mx-1 align-baseline">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-sm ${pillStyle}`}
                  >
                    <span className="opacity-75">({currentIndex + 1})</span>
                    <span>{displayText ? renderRichText(displayText) : '______'}</span>
                  </span>
                  {checked && !currentResult?.isCorrect && correctOptText && (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-sm font-bold ${
                        isLightMode
                          ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                          : 'bg-emerald-900/70 border-emerald-400 text-emerald-200'
                      }`}
                    >
                      → {renderRichText(correctOptText)}
                    </span>
                  )}
                </span>
              );
            }

            // Other blanks in the same passage
            const isMasteredOther = masteredIds.has(qItem.qId);
            const solvedText = isMasteredOther
              ? getOptionDisplayText(qItem.question, solvedAnswers[qItem.qId])
              : null;

            return (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded-md border text-xs font-semibold align-baseline ${
                  isMasteredOther
                    ? isLightMode
                      ? 'bg-emerald-50/80 border-emerald-300 text-emerald-800'
                      : 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
                    : isLightMode
                    ? 'bg-white/80 border-slate-300 text-slate-500'
                    : 'bg-slate-900/60 border-slate-700 text-slate-400'
                }`}
              >
                <span>{solvedText ? renderRichText(solvedText) : '___'}</span>
              </span>
            );
          })}
        </div>
      );
    };

    return (
      <div
        className={`rounded-2xl border p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-130px)] lg:overflow-y-auto ${passageBoxClass}`}
      >
        <div className="flex items-center gap-2 mb-3 pb-2.5 border-b border-amber-200/70 dark:border-slate-700/60">
          <BookOpen size={18} className="text-amber-600 shrink-0" />
          <span className="font-bold text-sm sm:text-base uppercase tracking-wide text-amber-800 dark:text-amber-300">
            {section.passage_title || (isCloze ? 'Đoạn văn điền từ' : 'Đoạn văn đọc hiểu')}
          </span>
        </div>
        {renderBody()}
      </div>
    );
  };

  const renderCurrentQuestionCard = () => {
    if (!currentItem) return null;

    const commonProps = {
      key: `${round}_${currentItem.qId}`,
      question: currentItem.question,
      qNumber: currentIndex + 1,
      value: currentAnswer,
      onChange: (val) => {
        if (!checked) setCurrentAnswer(val);
      },
      submitted: checked,
      result: currentResult,
      isLightMode,
    };

    switch (resolvedType) {
      case 'fill_blank':
        return <FillBlankQuestion {...commonProps} value={currentAnswer || ''} />;
      case 'find_error':
        return <FindErrorQuestion {...commonProps} />;
      case 'sentence_rewrite':
        return <SentenceRewriteQuestion {...commonProps} value={currentAnswer || ''} />;
      case 'sentence_reorder':
        return <SentenceReorderQuestion {...commonProps} />;
      case 'multiple_choice':
      case 'reading_cloze':
      case 'reading_comprehension':
      default:
        return <MultipleChoiceQuestion {...commonProps} />;
    }
  };

  const roundProgressPercent =
    queue.length > 0
      ? Math.round(((currentIndex + (checked ? 1 : 0)) / queue.length) * 100)
      : 100;

  // Empty exam fallback
  if (totalQuestions === 0) {
    return (
      <div className="min-h-screen pt-24 px-4 flex flex-col items-center justify-center text-center">
        <div className="bg-white/95 rounded-2xl p-8 max-w-md shadow-xl">
          <h2 className="text-xl font-bold text-slate-800 mb-2">Đề thi chưa có câu hỏi</h2>
          <p className="text-slate-600 text-sm mb-5">
            Đề thi này hiện chưa có câu hỏi nào để luyện tập.
          </p>
          <Button type="primary" onClick={onHome}>
            Quay lại danh sách Đề thi
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full min-h-screen pb-24 pt-14 transition-colors duration-300 ${
        isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#020617] text-slate-100'
      }`}
    >
      {/* Desktop layout: Left vertical taskbar + Main content */}
      <div className="xl:flex xl:items-start">
        {/* Left Vertical Taskbar (desktop >= xl) */}
        <aside
          className={`hidden xl:flex flex-col gap-4 w-72 shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto border-r p-4 backdrop-blur-md transition-colors ${
            isLightMode
              ? 'bg-white/95 border-slate-200 shadow-sm'
              : 'bg-[#070b24]/95 border-cyan-950/80 shadow-lg'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBack}
              title="Quay lại danh sách đề thi"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                isLightMode
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-cyan-500/30 bg-[#0c1236] text-cyan-400 hover:border-cyan-400'
              }`}
            >
              <ArrowLeft size={15} />
              <span>Quay lại</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100'
                    : 'bg-[#0c1236] border-cyan-500/40 text-cyan-300 hover:border-cyan-400'
                }`}
              >
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                    : 'bg-[#0c1236] border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
                }`}
              >
                {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2 pb-3 border-b border-slate-200/70 dark:border-slate-800">
            <span
              className={`self-start inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                round > 1
                  ? 'bg-amber-500/15 text-amber-600 border border-amber-400/40'
                  : 'bg-emerald-500/15 text-emerald-600 border border-emerald-400/40'
              }`}
            >
              {round > 1 ? <RotateCcw size={11} /> : <Sparkles size={11} />}
              {round > 1 ? `Ôn câu sai (Lần ${round - 1})` : 'Chế độ Luyện tập'}
            </span>
            <h1 className="text-base font-extrabold m-0 leading-snug">
              {data?.title || 'Luyện tập đề thi'}
            </h1>
          </div>

          {/* Timer */}
          <div
            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border font-mono font-bold ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-[#0c1236] border-emerald-500/40 text-emerald-300'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold opacity-80">
              <Clock size={15} /> Thời gian
            </span>
            <span className="text-base">{formatTimer(elapsedSeconds)}</span>
          </div>

          {/* Progress summary */}
          <div
            className={`p-3.5 rounded-xl border flex flex-col gap-2.5 ${
              isLightMode
                ? 'bg-slate-50 border-slate-200'
                : 'bg-[#08102d] border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
                Đã vượt qua
              </span>
              <span className="text-emerald-600">
                {masteredIds.size}/{totalQuestions} câu
              </span>
            </div>
            <div
              className={`w-full h-2 rounded-full overflow-hidden ${
                isLightMode ? 'bg-slate-200' : 'bg-slate-800'
              }`}
            >
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${totalQuestions > 0 ? Math.round((masteredIds.size / totalQuestions) * 100) : 0}%`,
                }}
              />
            </div>

            {phase === 'practicing' && (
              <div className="flex items-center justify-between text-xs font-bold pt-1">
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 size={13} /> Đúng: {roundCorrectCount}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-500">
                  <XCircle size={13} /> Sai: {nextRoundWrong.length}
                </span>
              </div>
            )}
          </div>
        </aside>

        <div className="flex-1 min-w-0">

      {/* PHASE 1: PRACTICING */}
      {phase === 'practicing' && currentItem && (
        <div
          className={`mx-auto px-4 pt-6 flex flex-col gap-5 ${
            isReadingQuestion ? 'max-w-7xl' : 'max-w-3xl'
          }`}
        >
          {/* Progress & Round Status Card */}
          <div
            className={`rounded-2xl border p-4 flex flex-col gap-3 shadow-sm ${
              isLightMode
                ? 'bg-white border-slate-200'
                : 'bg-[#08102d] border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {round === 1 ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                    <Shuffle size={13} />
                    Câu {currentIndex + 1} / {queue.length}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 text-white text-xs font-bold">
                    <RotateCcw size={13} />
                    Ôn lại câu sai (Lần {round - 1}): {currentIndex + 1} / {queue.length}
                  </span>
                )}

                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                    isLightMode
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-900 border-slate-700 text-cyan-300'
                  }`}
                >
                  Phần {currentItem.sectionIndex + 1} •{' '}
                  {SECTION_TYPE_LABELS[currentItem.sectionType] || 'Bài tập'}
                </span>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 size={14} /> Đúng: {roundCorrectCount}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-500">
                  <XCircle size={14} /> Sai: {nextRoundWrong.length}
                </span>
              </div>
            </div>

            <div
              className={`w-full h-2.5 rounded-full overflow-hidden ${
                isLightMode ? 'bg-slate-200' : 'bg-slate-800'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  round > 1
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                    : 'bg-gradient-to-r from-indigo-500 to-emerald-500'
                }`}
                style={{ width: `${roundProgressPercent}%` }}
              />
            </div>

            {/* Section context / instructions */}
            {(currentItem.sectionTitle || currentItem.section?.instructions) && (
              <div
                className={`pt-2 border-t text-xs sm:text-sm ${
                  isLightMode
                    ? 'border-slate-100 text-slate-600'
                    : 'border-slate-800 text-slate-400'
                }`}
              >
                <div className="font-bold text-indigo-600 dark:text-cyan-300">
                  {currentItem.sectionTitle}
                </div>
                {currentItem.section?.instructions && (
                  <div className="mt-0.5 leading-relaxed">
                    {renderRichText(currentItem.section.instructions)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Retry indicator banner when re-doing a previously wrong question */}
          {round > 1 && (
            <div
              className={`px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                isLightMode
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
              }`}
            >
              <RotateCcw size={15} className="shrink-0 text-amber-500" />
              <span>
                Câu hỏi lặp lại (Câu {currentIndex + 1}/{queue.length}) — Bạn đã làm sai ở lượt trước, hãy làm lại thật cẩn thận nhé!
              </span>
            </div>
          )}

          {/* Main Question Area (2-column if reading, single column otherwise) */}
          <div
            className={
              isReadingQuestion
                ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
                : 'flex flex-col gap-4'
            }
          >
            {isReadingQuestion && (
              <div className="lg:col-span-6">{renderReadingPassage()}</div>
            )}

            <div className={isReadingQuestion ? 'lg:col-span-6 flex flex-col gap-4' : 'flex flex-col gap-4'}>
              {renderCurrentQuestionCard()}

              {/* Immediate Feedback Banner */}
              {checked && currentResult && (
                <div
                  className={`rounded-2xl border p-4 flex flex-col gap-2 transition-all ${
                    currentResult.isCorrect
                      ? isLightMode
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-[#063024] border-emerald-500/60 text-emerald-200'
                      : isLightMode
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'bg-[#3b0f1d] border-rose-500/60 text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-extrabold text-base">
                    {currentResult.isCorrect ? (
                      <>
                        <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                        <span>
                          {round > 1
                            ? 'Chính xác! Bạn đã sửa đúng câu sai này.'
                            : 'Chính xác! Làm tốt lắm!'}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle size={20} className="text-rose-500 shrink-0" />
                        <span>Chưa chính xác!</span>
                      </>
                    )}
                  </div>

                  {!currentResult.isCorrect && (
                    <>
                      {currentResult.correctDisplay && (
                        <div className="text-sm leading-relaxed">
                          <span className="font-bold">Đáp án đúng: </span>
                          <span className="font-semibold">
                            {renderRichText(currentResult.correctDisplay)}
                          </span>
                        </div>
                      )}
                      <div className="text-xs sm:text-sm opacity-90 flex items-center gap-1.5 pt-1">
                        <RotateCcw size={14} className="shrink-0" />
                        <span>Câu này đã được đưa vào danh sách lặp lại ở cuối lượt để bạn ôn lại.</span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Action Footer */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                <div
                  className={`text-xs ${
                    isLightMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {!checked
                    ? 'Mẹo: Nhấn Enter để kiểm tra nhanh sau khi chọn/nhập đáp án.'
                    : 'Nhấn Enter hoặc nút bên phải để chuyển câu tiếp theo.'}
                </div>

                {!checked ? (
                  <button
                    type="button"
                    disabled={!canCheck}
                    onClick={handleCheck}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 size={18} />
                    <span>Kiểm tra</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none flex items-center justify-center gap-2"
                  >
                    <span>
                      {currentIndex + 1 < queue.length
                        ? 'Câu tiếp theo'
                        : nextRoundWrong.length > 0
                        ? `Ôn lại ${nextRoundWrong.length} câu sai`
                        : 'Hoàn thành luyện tập'}
                    </span>
                    <ArrowRight size={18} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: RETRY TRANSITION */}
      {phase === 'retry_transition' && (
        <div className="max-w-2xl mx-auto px-4 pt-12">
          <div
            className={`rounded-3xl border p-7 sm:p-9 shadow-lg text-center flex flex-col items-center gap-5 ${
              isLightMode
                ? 'bg-white border-amber-200'
                : 'bg-[#08102d] border-amber-500/40'
            }`}
          >
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300 flex items-center justify-center">
              <RotateCcw size={34} />
            </div>

            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-xs font-extrabold uppercase tracking-wider mb-2">
                {round === 1 ? 'Hoàn thành lượt đầu tiên' : `Hoàn thành lượt ôn lại ${round - 1}`}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold m-0">
                Ôn lại {nextRoundWrong.length} câu làm sai
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 text-sm font-bold">
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600">
                <CheckCircle2 size={16} /> Đúng lượt này: {roundCorrectCount}/{queue.length}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-500">
                <XCircle size={16} /> Cần làm lại: {nextRoundWrong.length} câu
              </span>
            </div>

            <p
              className={`text-sm sm:text-base max-w-lg m-0 leading-relaxed ${
                isLightMode ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              Bạn đã đi qua toàn bộ câu hỏi của lượt này. Hãy làm lại ngẫu nhiên{' '}
              <strong>{nextRoundWrong.length} câu chưa đúng</strong> để ghi nhớ kiến thức chắc chắn nhé!
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2 w-full">
              <button
                type="button"
                onClick={handleStartRetryRound}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none flex items-center justify-center gap-2"
              >
                <RotateCcw size={18} />
                <span>Bắt đầu làm lại {nextRoundWrong.length} câu sai</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 3: COMPLETED */}
      {phase === 'completed' && (
        <div className="max-w-5xl mx-auto px-4 pt-6">
          <div
            className={`mb-4 p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
              isLightMode
                ? 'bg-white border-emerald-200 shadow-sm'
                : 'bg-[#08102d] border-emerald-500/40'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                <Trophy size={22} />
              </div>
              <div>
                <div className="font-extrabold text-sm sm:text-base">
                  Hoàn thành toàn bộ {totalQuestions} câu ở chế độ Luyện tập!
                </div>
                <div
                  className={`text-xs sm:text-sm ${
                    isLightMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  Đúng ngay lần đầu: <strong>{firstAttemptCorrect}/{totalQuestions}</strong> ({scoreOutOf10}/10 đ)
                  {firstAttemptWrong > 0 && ` • Đã ôn sửa đúng ${firstAttemptWrong} câu sai`}
                </div>
              </div>
            </div>

            {onSwitchToRealExam && (
              <Button
                type="primary"
                icon={<ClipboardCheck size={16} />}
                onClick={onSwitchToRealExam}
                className="!h-10 !px-4 !rounded-xl !font-bold !bg-indigo-600 hover:!bg-indigo-500 !border-none"
              >
                Thử sức Thi thực tế
              </Button>
            )}
          </div>

          <SessionResult
            score={scorePercent}
            onBack={onHome}
            onRestart={handleRestart}
            backText="Danh sách Đề thi"
            restartText="Luyện tập lại"
            resultMessage={
              firstAttemptWrong === 0
                ? `Xuất sắc! Đúng ngay lần đầu ${firstAttemptCorrect}/${totalQuestions} câu (${scoreOutOf10}/10 điểm, thời gian: ${formatTimer(elapsedSeconds)}).`
                : `Đúng ngay lần đầu ${firstAttemptCorrect}/${totalQuestions} câu (${scoreOutOf10}/10 điểm) và đã ôn sửa đúng toàn bộ ${firstAttemptWrong} câu sai (Thời gian: ${formatTimer(elapsedSeconds)}).`
            }
            practiceId={data?.id}
            practiceType="Exam"
            practiceName={data?.title}
          />
        </div>
      )}
        </div>
      </div>

      {/* Compact floating info button on narrow screens (< xl) */}
      <div className="fixed bottom-5 right-5 z-40 xl:hidden">
        <Badge count={`${masteredIds.size}/${totalQuestions}`} color="#059669" offset={[-6, 4]}>
          <Button
            type="primary"
            size="large"
            icon={<LayoutGrid size={18} />}
            onClick={() => setInfoDrawerOpen(true)}
            className="!h-12 !px-4 !rounded-full !bg-emerald-600 hover:!bg-emerald-500 !border-2 !border-white shadow-2xl font-bold"
          >
            Thông tin
          </Button>
        </Badge>
      </div>

      <Drawer
        title="Thông tin luyện tập"
        placement="right"
        width={310}
        open={infoDrawerOpen}
        onClose={() => setInfoDrawerOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setInfoDrawerOpen(false);
                handleBack();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Quay lại</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className="w-8 h-8 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className="w-8 h-8 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 flex items-center justify-center cursor-pointer"
              >
                {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span
              className={`self-start inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                round > 1
                  ? 'bg-amber-500/15 text-amber-600 border border-amber-400/40'
                  : 'bg-emerald-500/15 text-emerald-600 border border-emerald-400/40'
              }`}
            >
              {round > 1 ? <RotateCcw size={11} /> : <Sparkles size={11} />}
              {round > 1 ? `Ôn câu sai (Lần ${round - 1})` : 'Chế độ Luyện tập'}
            </span>
            <div className="font-bold text-sm text-slate-800 leading-snug">
              {data?.title || 'Luyện tập đề thi'}
            </div>
          </div>

          <div className="flex items-center justify-between px-3 py-2 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-700 font-mono font-bold text-sm">
            <span className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold">
              <Clock size={14} /> Thời gian
            </span>
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>

          <div className="p-3.5 rounded-xl border bg-slate-50 border-slate-200 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-500">Đã vượt qua</span>
              <span className="text-emerald-600">
                {masteredIds.size}/{totalQuestions} câu
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${totalQuestions > 0 ? Math.round((masteredIds.size / totalQuestions) * 100) : 0}%`,
                }}
              />
            </div>
            {phase === 'practicing' && (
              <div className="flex items-center justify-between text-xs font-bold pt-1">
                <span className="inline-flex items-center gap-1 text-emerald-600">
                  <CheckCircle2 size={13} /> Đúng: {roundCorrectCount}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-500">
                  <XCircle size={13} /> Sai: {nextRoundWrong.length}
                </span>
              </div>
            )}
          </div>
        </div>
      </Drawer>

      <Modal
        open={exitModalOpen}
        title="Thoát chế độ Luyện tập?"
        onCancel={handleContinue}
        centered
        footer={[
          <Button key="exit" danger onClick={confirmExit}>
            Thoát luyện tập
          </Button>,
          <Button key="continue" type="primary" onClick={handleContinue}>
            Tiếp tục luyện tập
          </Button>,
        ]}
      >
        <p className="text-slate-600 mb-0">
          Nếu thoát bây giờ, tiến độ luyện tập hiện tại của bạn sẽ không được lưu.
        </p>
      </Modal>
    </div>
  );
};

export default ExamPracticeSession;
