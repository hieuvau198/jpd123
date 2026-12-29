import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button, Drawer, Modal, message } from 'antd';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
  LayoutGrid,
  CheckCircle2,
  XCircle,
  FileCheck2,
  BookOpen,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  Trophy,
  ChevronsUpDown,
  RotateCcw,
  Flag,
  Sparkles,
  BarChart3,
} from 'lucide-react';
import dayjs from 'dayjs';
import {
  flattenExamQuestions,
  isQuestionAnswered,
  gradeExam,
  renderRichText,
} from './examUtils';
import { saveExamAttempt } from '../services/examAttemptService';
import { loadExamDraft, saveExamDraft, clearExamDraft } from '../services/examDraftStorage';
import { recordUserMistakes } from '@/shared/services/mistakeService';
import useIsMobile from '@/shared/hooks/useIsMobile';
import MultipleChoiceQuestion from './questions/MultipleChoiceQuestion';
import FillBlankQuestion from './questions/FillBlankQuestion';
import FindErrorQuestion from './questions/FindErrorQuestion';
import SentenceRewriteQuestion from './questions/SentenceRewriteQuestion';
import SentenceReorderQuestion from './questions/SentenceReorderQuestion';
import ReadingSectionView from './questions/ReadingSectionView';
import CollapsibleQuestionItem from './questions/CollapsibleQuestionItem';
import ExamHeaderBar from './ExamHeaderBar';
import ExamQuestionNavigator from './ExamQuestionNavigator';
import ExamActionModals from './ExamActionModals';
import {
  useStudyingExitGuard,
  requestFullscreenSafe,
  exitFullscreenSafe,
} from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';

const SECTION_TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  fill_blank: 'Điền từ',
  find_error: 'Tìm lỗi sai',
  reading_cloze: 'Đọc điền từ',
  reading_comprehension: 'Đọc hiểu',
  sentence_rewrite: 'Viết lại câu',
  sentence_reorder: 'Sắp xếp câu',
};

const formatTimer = (totalSeconds) => {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const ExamSession = ({
  data,
  onHome,
  initialAttempt = null,
  initialReviewFilter = 'all',
  onRetryMode = null,
  onAttemptSaved = null,
  onPracticeWrong = null,
}) => {
  const sections = data?.sections || [];
  const durationMinutes = Number(data?.duration_minutes) || 0;
  const totalDurationSeconds = durationMinutes > 0 ? durationMinutes * 60 : 0;
  const isCompactLayout = useIsMobile(1280);
  const isReviewingSavedAttempt = Boolean(initialAttempt);
  const reviewSourceMode = initialAttempt?.mode === 'practice' ? 'practice' : 'real';

  const restoredDraft = useMemo(
    () => (!isReviewingSavedAttempt && data?.id ? loadExamDraft(data.id, 'real') : null),
    [isReviewingSavedAttempt, data?.id]
  );

  const savedHistoryList = useMemo(() => {
    if (!initialAttempt) return [];
    if (Array.isArray(initialAttempt.history) && initialAttempt.history.length > 0) {
      return initialAttempt.history;
    }
    return [initialAttempt];
  }, [initialAttempt]);

  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState(0);
  const activeSavedAttempt = savedHistoryList[selectedHistoryIdx] || initialAttempt;

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = localStorage.getItem('exam_theme');
    return saved ? saved === 'light' : true;
  });

  const [answers, setAnswers] = useState(() => {
    if (initialAttempt) return initialAttempt.answers || {};
    if (restoredDraft?.answers && typeof restoredDraft.answers === 'object') {
      return restoredDraft.answers;
    }
    return {};
  });
  const [submitted, setSubmitted] = useState(() => Boolean(initialAttempt));
  const [gradeResult, setGradeResult] = useState(() =>
    initialAttempt ? gradeExam(data, initialAttempt.answers || {}) : null
  );
  const [showResultModal, setShowResultModal] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [reviewFilter, setReviewFilter] = useState(() =>
    initialAttempt && initialReviewFilter === 'wrong' ? 'wrong' : 'all'
  );
  const startedAtRef = useRef(
    !isReviewingSavedAttempt && Number(restoredDraft?.startedAt) > 0
      ? Number(restoredDraft.startedAt)
      : Date.now()
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() => {
    if (initialAttempt) return Number(initialAttempt.elapsedSeconds) || 0;
    if (Number(restoredDraft?.startedAt) > 0) {
      return Math.max(0, Math.floor((Date.now() - Number(restoredDraft.startedAt)) / 1000));
    }
    return 0;
  });
  const [activeMobileSectionIdx, setActiveMobileSectionIdx] = useState(0);
  const [focusRequest, setFocusRequest] = useState(null);
  // Optional compact accordion mode for non-reading sections on mobile
  const [compactSectionMap, setCompactSectionMap] = useState({});
  const [openCompactQuestionId, setOpenCompactQuestionId] = useState(null);
  const [flaggedIds, setFlaggedIds] = useState(
    () =>
      new Set(
        !isReviewingSavedAttempt && Array.isArray(restoredDraft?.flaggedIds)
          ? restoredDraft.flaggedIds
          : []
      )
  );
  const timeoutTriggeredRef = useRef(false);
  const draftNotifiedRef = useRef(false);

  const handleToggleFlag = (qId) => {
    if (submitted || !qId) return;
    setFlaggedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  useEffect(() => {
    if (
      !isReviewingSavedAttempt &&
      !draftNotifiedRef.current &&
      restoredDraft?.answers &&
      Object.keys(restoredDraft.answers).length > 0
    ) {
      draftNotifiedRef.current = true;
      message.info('Đã khôi phục bài thi đang làm dở của bạn');
    }
  }, [isReviewingSavedAttempt, restoredDraft]);

  const {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue,
    toggleFullscreen,
  } = useStudyingExitGuard({
    isGuardEnabled: !submitted,
    onBack: onHome,
  });

  useEffect(() => {
    if (!isReviewingSavedAttempt) {
      requestFullscreenSafe();
    }
    document.body.setAttribute('data-hide-navbar', 'true');
    window.dispatchEvent(new Event('navbarVisibilityChange'));
    return () => {
      document.body.removeAttribute('data-hide-navbar');
      window.dispatchEvent(new Event('navbarVisibilityChange'));
      exitFullscreenSafe();
    };
  }, [isReviewingSavedAttempt]);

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

  const answeredCount = useMemo(
    () =>
      flatQuestions.reduce(
        (acc, item) =>
          acc + (isQuestionAnswered(item.question, item.type, answers[item.qId]) ? 1 : 0),
        0
      ),
    [flatQuestions, answers]
  );

  const visibleSections = useMemo(() => {
    return sections
      .map((sec, idx) => {
        const secItems = questionsBySection[idx] || [];
        const filteredItems =
          submitted && reviewFilter === 'wrong'
            ? secItems.filter((it) => !gradeResult?.resultsById?.[it.qId]?.isCorrect)
            : secItems;
        return { sec, idx, secItems, filteredItems };
      })
      .filter((entry) => {
        if (submitted && reviewFilter === 'wrong') {
          return entry.filteredItems.length > 0;
        }
        return true;
      });
  }, [sections, questionsBySection, submitted, reviewFilter, gradeResult]);

  // Keep activeMobileSectionIdx valid when filtering wrong answers
  useEffect(() => {
    if (visibleSections.length === 0) return;
    const stillVisible = visibleSections.some((v) => v.idx === activeMobileSectionIdx);
    if (!stillVisible) {
      setActiveMobileSectionIdx(visibleSections[0].idx);
    }
  }, [visibleSections, activeMobileSectionIdx]);

  // Auto-save real exam draft whenever answers or flags change
  useEffect(() => {
    if (submitted || isReviewingSavedAttempt || !data?.id) return;
    if (Object.keys(answers).length === 0 && flaggedIds.size === 0) return;
    saveExamDraft(data.id, 'real', {
      answers,
      flaggedIds: [...flaggedIds],
      startedAt: startedAtRef.current,
    });
  }, [answers, flaggedIds, submitted, isReviewingSavedAttempt, data?.id]);

  // Wall-clock timer resilient to mobile screen lock / tab backgrounding
  useEffect(() => {
    if (submitted) return;
    const syncElapsed = () => {
      const next = Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000));
      setElapsedSeconds(next);
      if (
        totalDurationSeconds > 0 &&
        next >= totalDurationSeconds &&
        !timeoutTriggeredRef.current
      ) {
        timeoutTriggeredRef.current = true;
        setShowTimeoutModal(true);
      }
    };
    syncElapsed();
    const interval = setInterval(syncElapsed, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncElapsed();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [submitted, totalDurationSeconds]);

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('exam_theme', next ? 'light' : 'dark');
      return next;
    });
  };

  const handleAnswerChange = (qId, value) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qId]: value }));
  };

  const handleTriggerPracticeWrong = () => {
    if (!onPracticeWrong || !gradeResult?.wrongQuestionIds?.length) return;
    setShowResultModal(false);
    onPracticeWrong(gradeResult.wrongQuestionIds);
  };

  const executeSubmit = () => {
    const finalElapsed = Math.max(
      elapsedSeconds,
      Math.floor((Date.now() - startedAtRef.current) / 1000)
    );
    setElapsedSeconds(finalElapsed);
    const graded = gradeExam(data, answers);
    setGradeResult(graded);
    setSubmitted(true);
    setShowSubmitConfirm(false);
    setShowTimeoutModal(false);
    setShowResultModal(true);
    if (data?.id) clearExamDraft(data.id, 'real');

    if (graded.wrongQuestionIds?.length > 0 && data?.id) {
      const mistakeEntries = graded.wrongQuestionIds
        .map((qId) => graded.resultsById?.[qId])
        .filter(Boolean)
        .map((r) => ({
          sourceType: 'exam',
          sourceId: data.id,
          sourceTitle: data.shortTitle || data.title || data.id,
          questionId: r.qId,
          questionNumber: r.number,
          subject: data.subject || 'Tiếng Anh',
          sectionType: r.type || '',
          sectionTitle: r.sectionTitle || '',
          prompt:
            r.question?.prompt ||
            r.question?.sentence ||
            r.question?.question ||
            r.question?.original_sentence ||
            '',
          userDisplay: r.userDisplay || '',
          correctDisplay: r.correctDisplay || '',
          explanation: r.question?.explanation || '',
        }));
      recordUserMistakes(mistakeEntries);
    }

    saveExamAttempt({
      examId: data?.id,
      examTitle: data?.title,
      mode: 'real',
      answers,
      elapsedSeconds: finalElapsed,
      scorePercent: graded.scorePercent,
      scoreOutOf10: graded.scoreOutOf10,
      totalCorrect: graded.totalCorrect,
      totalWrong: graded.totalWrong,
      totalQuestions: graded.totalQuestions,
      sectionBreakdown: graded.sectionBreakdown || null,
    }).then((saved) => {
      if (saved?._pendingSync) {
        message.warning('Mạng chập chờn — bài làm đã lưu trên máy và sẽ tự đồng bộ khi có mạng.');
      }
      if (saved && onAttemptSaved) onAttemptSaved(saved);
    });
  };

  const handleSelectSavedAttempt = (idx) => {
    const picked = savedHistoryList[idx];
    if (!picked) return;
    setSelectedHistoryIdx(idx);
    setAnswers(picked.answers || {});
    setGradeResult(gradeExam(data, picked.answers || {}));
    setElapsedSeconds(Number(picked.elapsedSeconds) || 0);
    setReviewFilter('all');
    setActiveMobileSectionIdx(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    if (isReviewingSavedAttempt && onRetryMode) {
      onRetryMode();
      return;
    }
    if (data?.id) clearExamDraft(data.id, 'real');
    startedAtRef.current = Date.now();
    setAnswers({});
    setFlaggedIds(new Set());
    setSubmitted(false);
    setGradeResult(null);
    setShowResultModal(false);
    setShowSubmitConfirm(false);
    setShowTimeoutModal(false);
    setReviewFilter('all');
    setElapsedSeconds(0);
    setActiveMobileSectionIdx(0);
    setCompactSectionMap({});
    setOpenCompactQuestionId(null);
    timeoutTriggeredRef.current = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectMobileSection = (targetIdx) => {
    setActiveMobileSectionIdx(targetIdx);
    setOpenCompactQuestionId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReviewWrong = () => {
    setReviewFilter('wrong');
    setShowResultModal(false);
    if (gradeResult?.resultsById) {
      const firstWrongItem = flatQuestions.find(
        (item) => !gradeResult.resultsById[item.qId]?.isCorrect
      );
      if (firstWrongItem && isCompactLayout) {
        setActiveMobileSectionIdx(firstWrongItem.sectionIndex);
        setOpenCompactQuestionId(firstWrongItem.qId);
        setFocusRequest({
          qId: firstWrongItem.qId,
          number: firstWrongItem.number,
          seq: Date.now(),
        });
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReviewAll = () => {
    setReviewFilter('all');
    setShowResultModal(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToQuestion = (item) => {
    setNavDrawerOpen(false);
    if (!item) return;

    const isHiddenByWrongFilter =
      submitted && reviewFilter === 'wrong' && gradeResult?.resultsById?.[item.qId]?.isCorrect;
    if (isHiddenByWrongFilter) {
      setReviewFilter('all');
    }

    if (isCompactLayout) {
      setActiveMobileSectionIdx(item.sectionIndex);
      setOpenCompactQuestionId(item.qId);
      setFocusRequest({ qId: item.qId, number: item.number, seq: Date.now() });
      setTimeout(() => {
        const el = document.getElementById(`exam-q-${item.number}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
      return;
    }

    if (isHiddenByWrongFilter) {
      setTimeout(() => {
        const el = document.getElementById(`exam-q-${item.number}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
      return;
    }

    const el = document.getElementById(`exam-q-${item.number}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const remainingSeconds =
    totalDurationSeconds > 0 ? Math.max(0, totalDurationSeconds - elapsedSeconds) : null;
  const isTimeLow = remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= 300;
  const isTimeExpired = remainingSeconds !== null && remainingSeconds === 0;

  const timerDisplay = submitted
    ? formatTimer(elapsedSeconds)
    : remainingSeconds !== null
    ? formatTimer(remainingSeconds)
    : formatTimer(elapsedSeconds);

  const renderSingleQuestion = (item, embedded = false) => {
    const res = gradeResult?.resultsById?.[item.qId];
    const commonProps = {
      key: item.qId,
      question: item.question,
      qNumber: item.number,
      value: answers[item.qId],
      onChange: (val) => handleAnswerChange(item.qId, val),
      submitted,
      result: res,
      isLightMode,
      embedded,
    };

    switch (item.type) {
      case 'fill_blank':
        return <FillBlankQuestion {...commonProps} value={answers[item.qId] || ''} />;
      case 'find_error':
        return <FindErrorQuestion {...commonProps} />;
      case 'sentence_rewrite':
        return <SentenceRewriteQuestion {...commonProps} value={answers[item.qId] || ''} />;
      case 'sentence_reorder':
        return <SentenceReorderQuestion {...commonProps} />;
      case 'multiple_choice':
      default:
        return <MultipleChoiceQuestion {...commonProps} />;
    }
  };

  const handleOpenResult = () => {
    if (isReviewingSavedAttempt) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setShowResultModal(true);
  };

  const navigatorProps = {
    sections,
    questionsBySection,
    sectionTypeLabels: SECTION_TYPE_LABELS,
    answers,
    answeredCount,
    totalQuestions,
    submitted,
    gradeResult,
    isLightMode,
    flaggedIds,
    onJumpToQuestion: scrollToQuestion,
    onRequestSubmit: () => setShowSubmitConfirm(true),
    onOpenResult: handleOpenResult,
    onReset: handleReset,
    onPracticeWrong: onPracticeWrong ? handleTriggerPracticeWrong : null,
  };

  const headerBarProps = {
    title: data?.title,
    answeredCount,
    totalQuestions,
    submitted,
    gradeResult,
    isLightMode,
    totalDurationSeconds,
    elapsedSeconds,
    remainingSeconds,
    isTimeLow,
    isTimeExpired,
    formatTimer,
    onHome: handleBack,
    onToggleTheme: toggleTheme,
    isFullscreen,
    onToggleFullscreen: toggleFullscreen,
    onRequestSubmit: () => setShowSubmitConfirm(true),
    onOpenResult: handleOpenResult,
    onReset: handleReset,
  };

  // On mobile/tablet (< xl), render only the active section to keep scrolling effortless
  const renderedSections = isCompactLayout
    ? visibleSections.filter((v) => v.idx === activeMobileSectionIdx)
    : visibleSections;

  const activeVisiblePos = visibleSections.findIndex((v) => v.idx === activeMobileSectionIdx);
  const prevVisibleSection = activeVisiblePos > 0 ? visibleSections[activeVisiblePos - 1] : null;
  const nextVisibleSection =
    activeVisiblePos >= 0 && activeVisiblePos < visibleSections.length - 1
      ? visibleSections[activeVisiblePos + 1]
      : null;

  const hasSectionChips = visibleSections.length > 1;
  const mobileStickyTopClass = hasSectionChips ? 'top-[88px]' : 'top-[46px]';

  return (
    <div
      className={`w-full min-h-screen pb-16 xl:pb-24 transition-colors duration-300 ${
        isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#020617] text-slate-100'
      }`}
    >
      {/* MOBILE / TABLET (< xl) STICKY TOP BAR + HORIZONTAL SECTION CHIPS */}
      <div
        className={`sticky top-0 z-30 xl:hidden border-b transition-colors ${
          isLightMode
            ? 'bg-white border-slate-200 shadow-xs'
            : 'bg-[#070b24] border-slate-800 shadow-md'
        }`}
      >
        {/* Row 1: Compact Back + Timer + Progress + Sheet + Submit */}
        <div className="h-[46px] px-2.5 sm:px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Quay lại"
              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                isLightMode
                  ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                  : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
              }`}
            >
              <ArrowLeft size={16} />
            </button>

            <div
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-mono text-xs font-bold shrink-0 ${
                submitted
                  ? isLightMode
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                  : isTimeExpired
                  ? 'bg-rose-100 border-rose-400 text-rose-700 animate-pulse'
                  : isTimeLow
                  ? 'bg-amber-100 border-amber-400 text-amber-800'
                  : isLightMode
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-[#0c1236] border-cyan-500/40 text-cyan-300'
              }`}
            >
              <Clock size={12} />
              <span>{timerDisplay}</span>
            </div>

            <span
              className={`text-xs font-bold px-1.5 truncate ${
                isLightMode ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              {answeredCount}/{totalQuestions}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setNavDrawerOpen(true)}
              aria-label="Phiếu câu hỏi"
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-700 active:bg-slate-100'
                  : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
              }`}
            >
              <LayoutGrid size={14} className="text-indigo-500" />
              <span>Phiếu</span>
            </button>

            {!submitted ? (
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="h-8 px-3 rounded-lg bg-emerald-600 active:bg-emerald-700 text-white border-none text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Send size={13} />
                <span>Nộp</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenResult}
                className="h-8 px-2.5 rounded-lg bg-amber-500 active:bg-amber-600 text-white border-none text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Trophy size={13} />
                <span>{gradeResult?.scoreOutOf10}đ</span>
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Horizontal Scrollable Section Chips */}
        {hasSectionChips && (
          <div
            className={`h-[42px] px-2.5 sm:px-4 flex items-center gap-1.5 overflow-x-auto border-t ${
              isLightMode ? 'border-slate-100' : 'border-slate-800/80'
            }`}
            style={{ scrollbarWidth: 'none' }}
          >
            {visibleSections.map(({ sec, idx, secItems, filteredItems }) => {
              const isActive = idx === activeMobileSectionIdx;
              const isWrongFilter = submitted && reviewFilter === 'wrong';
              const secAnswered = secItems.reduce(
                (acc, it) =>
                  acc + (isQuestionAnswered(it.question, it.type, answers[it.qId]) ? 1 : 0),
                0
              );
              const isDone = secItems.length > 0 && secAnswered === secItems.length;
              const shortLabel =
                sec.shortTitle || SECTION_TYPE_LABELS[sec.type] || `Phần ${idx + 1}`;

              return (
                <button
                  key={sec.id || idx}
                  type="button"
                  onClick={() => handleSelectMobileSection(idx)}
                  className={`shrink-0 h-7 px-2.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                    isActive
                      ? isWrongFilter
                        ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                        : 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : isWrongFilter
                      ? isLightMode
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
                      : isDone && !submitted
                      ? isLightMode
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                      : isLightMode
                      ? 'bg-slate-100/80 border-slate-200 text-slate-600'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  <span>
                    P{idx + 1} · {shortLabel}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : isWrongFilter
                        ? isLightMode
                          ? 'bg-white text-rose-600'
                          : 'bg-rose-900/60 text-rose-200'
                        : isLightMode
                        ? 'bg-white text-slate-500'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isWrongFilter ? `${filteredItems.length} sai` : `${secAnswered}/${secItems.length}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="xl:flex xl:items-start">
        <ExamHeaderBar {...headerBarProps} />

        <div className="flex-1 min-w-0 max-w-7xl mx-auto px-0 sm:px-4 pt-0 sm:pt-4 xl:pt-6">
          {/* Submitted Result Summary Strip */}
          {submitted && gradeResult && (
            <div
              className={`mt-2.5 sm:mt-0 mb-3 sm:mb-6 mx-2.5 sm:mx-0 p-3.5 sm:p-5 rounded-xl sm:rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                isLightMode
                  ? 'bg-white border-emerald-200 shadow-xs'
                  : 'bg-[#070f2b] border-emerald-500/40'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex flex-col items-center justify-center text-emerald-600 shrink-0">
                  <span className="text-lg sm:text-xl font-black leading-none">
                    {gradeResult.scoreOutOf10}
                  </span>
                  <span className="text-[10px] font-bold uppercase">/ 10 đ</span>
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm sm:text-lg flex items-center gap-1.5 flex-wrap">
                    <FileCheck2 size={16} className="text-emerald-500 shrink-0" />
                    <span>
                      {isReviewingSavedAttempt
                        ? `Xem lại • ${reviewSourceMode === 'practice' ? 'Luyện tập' : 'Thi thực tế'}`
                        : `Đã nộp • ${gradeResult.scorePercent}%`}
                    </span>
                    {isReviewingSavedAttempt && activeSavedAttempt?.submittedAt && (
                      <span
                        className={`text-xs font-medium ${
                          isLightMode ? 'text-slate-400' : 'text-slate-400'
                        }`}
                      >
                        ({dayjs(activeSavedAttempt.submittedAt).format('DD/MM HH:mm')})
                      </span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm text-slate-500 flex flex-wrap gap-2.5 mt-0.5">
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                      <CheckCircle2 size={13} /> Đúng: {gradeResult.totalCorrect}
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                      <XCircle size={13} /> Sai: {gradeResult.totalWrong}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock size={13} /> {formatTimer(elapsedSeconds)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                {isReviewingSavedAttempt && savedHistoryList.length > 1 && (
                  <select
                    value={selectedHistoryIdx}
                    onChange={(e) => handleSelectSavedAttempt(Number(e.target.value))}
                    aria-label="Chọn lần làm bài"
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      isLightMode
                        ? 'bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-slate-900 border-slate-700 text-slate-200'
                    }`}
                  >
                    {savedHistoryList.map((item, idx) => (
                      <option key={item.submittedAt || idx} value={idx}>
                        {idx === 0 ? 'Gần nhất' : `Lần -${idx}`} • {item.scoreOutOf10}đ (
                        {item.submittedAt ? dayjs(item.submittedAt).format('DD/MM HH:mm') : ''})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setReviewFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    reviewFilter === 'all'
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : isLightMode
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  Tất cả ({gradeResult.totalQuestions})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('wrong')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    reviewFilter === 'wrong'
                      ? 'bg-rose-600 border-rose-600 text-white'
                      : isLightMode
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-900 border-slate-700 text-slate-300'
                  }`}
                >
                  Chỉ câu sai ({gradeResult.totalWrong})
                </button>
                {gradeResult.totalWrong > 0 && onPracticeWrong && (
                  <button
                    type="button"
                    onClick={handleTriggerPracticeWrong}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold border border-indigo-600 bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center gap-1 transition-all cursor-pointer shadow-xs"
                  >
                    <Sparkles size={13} />
                    <span>Luyện lại {gradeResult.totalWrong} câu sai</span>
                  </button>
                )}
                {isReviewingSavedAttempt && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 transition-all cursor-pointer ${
                      isLightMode
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'
                    }`}
                  >
                    <RotateCcw size={13} />
                    <span>Làm lại</span>
                  </button>
                )}
              </div>

              {Array.isArray(gradeResult.sectionBreakdown) && gradeResult.sectionBreakdown.length > 1 && (
                <div className="w-full pt-2.5 mt-1 border-t border-slate-200/70 dark:border-slate-800/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
                    <BarChart3 size={13} className="text-indigo-500" />
                    <span>Chẩn đoán theo phần</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {gradeResult.sectionBreakdown.map((sec) => {
                      const badgeStyle =
                        sec.percent >= 80
                          ? isLightMode
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                          : sec.percent >= 50
                            ? isLightMode
                              ? 'bg-amber-50 border-amber-200 text-amber-800'
                              : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                            : isLightMode
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : 'bg-rose-950/50 border-rose-500/40 text-rose-300';
                      return (
                        <button
                          key={sec.sectionIndex}
                          type="button"
                          onClick={() => handleSelectMobileSection(sec.sectionIndex)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85 ${badgeStyle}`}
                        >
                          <span className="truncate max-w-[140px]">P{sec.sectionIndex + 1}: {sec.title}</span>
                          <span className="font-extrabold">{sec.correct}/{sec.total}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Exam description: shown inline on desktop; moved to Info Drawer on mobile */}
          {!submitted && data?.description && (
            <div
              className={`hidden xl:flex mb-6 p-4 rounded-2xl border text-sm leading-relaxed items-start gap-3 ${
                isLightMode
                  ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                  : 'bg-[#09123b] border-cyan-900/60 text-slate-200'
              }`}
            >
              <BookOpen size={18} className="text-indigo-500 shrink-0 mt-0.5" />
              <div>{renderRichText(data.description)}</div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-9 flex flex-col gap-4 sm:gap-8">
              {renderedSections.map(({ sec, idx, secItems, filteredItems }) => {
                const isReadingSection =
                  sec.type === 'reading_cloze' || sec.type === 'reading_comprehension';
                const isReorderSection = sec.type === 'sentence_reorder';
                const canToggleCompact =
                  isCompactLayout &&
                  !isReadingSection &&
                  (isReorderSection ? filteredItems.length > 1 : filteredItems.length > 4);
                const defaultCompact = isCompactLayout && isReorderSection;
                const isCompactNonReading =
                  compactSectionMap[idx] !== undefined
                    ? Boolean(compactSectionMap[idx])
                    : defaultCompact;

                return (
                  <section
                    key={sec.id || idx}
                    className={`sm:rounded-2xl sm:border sm:p-6 sm:shadow-sm ${
                      isLightMode
                        ? 'sm:bg-white sm:border-slate-200'
                        : 'sm:bg-[#05081f] sm:border-slate-800/90'
                    }`}
                  >
                    {/* Section Header: Desktop only (on mobile, section chips already identify the section; instructions are omitted to maximize content space) */}
                    {!isCompactLayout ? (
                      <div
                        className={`pb-4 mb-5 border-b ${
                          isLightMode ? 'border-slate-200/80' : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-bold uppercase tracking-wider">
                            Phần {idx + 1}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                              isLightMode
                                ? 'bg-slate-100 border-slate-200 text-slate-600'
                                : 'bg-slate-900 border-slate-700 text-cyan-300'
                            }`}
                          >
                            {SECTION_TYPE_LABELS[sec.type] || 'Bài tập'}
                          </span>
                        </div>
                        <h2 className="text-xl font-bold m-0 leading-snug">{sec.title}</h2>
                        {sec.instructions && (
                          <p
                            className={`text-sm mt-1 mb-0 ${
                              isLightMode ? 'text-slate-600' : 'text-slate-400'
                            }`}
                          >
                            {renderRichText(sec.instructions)}
                          </p>
                        )}
                      </div>
                    ) : canToggleCompact ? (
                      <div className="px-3 py-2 flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            isLightMode ? 'text-slate-500' : 'text-slate-400'
                          }`}
                        >
                          {filteredItems.length} câu hỏi
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCompactSectionMap((prev) => ({
                              ...prev,
                              [idx]: !isCompactNonReading,
                            }));
                            setOpenCompactQuestionId(null);
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                            isLightMode
                              ? 'bg-white border-slate-300 text-indigo-700 active:bg-indigo-50'
                              : 'bg-slate-900 border-slate-700 text-cyan-300 active:bg-slate-800'
                          }`}
                        >
                          <ChevronsUpDown size={12} />
                          <span>{isCompactNonReading ? 'Mở tất cả' : 'Thu gọn'}</span>
                        </button>
                      </div>
                    ) : null}

                    {isReadingSection ? (
                      <ReadingSectionView
                        section={sec}
                        sectionQuestions={secItems}
                        answers={answers}
                        onAnswerChange={handleAnswerChange}
                        submitted={submitted}
                        resultsById={gradeResult?.resultsById || {}}
                        reviewFilter={reviewFilter}
                        isLightMode={isLightMode}
                        focusRequest={focusRequest}
                        mobileStickyTopClass={mobileStickyTopClass}
                      />
                    ) : isCompactNonReading ? (
                      <div
                        className={`border-y sm:border sm:rounded-xl overflow-hidden divide-y ${
                          isLightMode
                            ? 'border-slate-200 divide-slate-200/80 bg-white'
                            : 'border-slate-800 divide-slate-800/80 bg-[#060b26]'
                        }`}
                      >
                        {filteredItems.map((item, itemIdx) => {
                          const isOpen = openCompactQuestionId === item.qId;
                          const supportsEmbedded =
                            item.type === 'multiple_choice' ||
                            item.type === 'fill_blank' ||
                            item.type === 'sentence_reorder';
                          return (
                            <CollapsibleQuestionItem
                              key={item.qId}
                              item={item}
                              value={answers[item.qId]}
                              submitted={submitted}
                              result={gradeResult?.resultsById?.[item.qId]}
                              isLightMode={isLightMode}
                              isOpen={isOpen}
                              onToggle={() =>
                                setOpenCompactQuestionId((prev) =>
                                  prev === item.qId ? null : item.qId
                                )
                              }
                              hasPrev={itemIdx > 0}
                              hasNext={itemIdx < filteredItems.length - 1}
                              onPrev={() =>
                                setOpenCompactQuestionId(filteredItems[itemIdx - 1].qId)
                              }
                              onNext={() =>
                                setOpenCompactQuestionId(filteredItems[itemIdx + 1].qId)
                              }
                              fallbackLabel={
                                isReorderSection
                                  ? `Sắp xếp câu ${item.number}`
                                  : `Câu hỏi ${item.number}`
                              }
                              scrollMarginClass="scroll-mt-28"
                            >
                              {renderSingleQuestion(item, supportsEmbedded)}
                            </CollapsibleQuestionItem>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="px-0 pt-2 sm:pt-0 flex flex-col gap-2.5 sm:gap-4">
                        {filteredItems.map((item) => {
                          const isFlagged = flaggedIds.has(item.qId);
                          return (
                            <div key={item.qId} className="relative">
                              {!submitted && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleFlag(item.qId)}
                                  title={isFlagged ? 'Bỏ đánh dấu xem lại' : 'Đánh dấu xem lại'}
                                  aria-label={isFlagged ? 'Bỏ đánh dấu xem lại' : 'Đánh dấu xem lại'}
                                  className={`absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                    isFlagged
                                      ? 'bg-amber-100 border-amber-400 text-amber-800'
                                      : isLightMode
                                        ? 'bg-white/90 border-slate-200 text-slate-400 hover:text-amber-600 hover:border-amber-300'
                                        : 'bg-slate-900/90 border-slate-700 text-slate-500 hover:text-amber-300 hover:border-amber-500/40'
                                  }`}
                                >
                                  <Flag size={12} fill={isFlagged ? 'currentColor' : 'none'} />
                                  <span className="hidden sm:inline">{isFlagged ? 'Đã cờ' : 'Cắm cờ'}</span>
                                </button>
                              )}
                              {renderSingleQuestion(item, false)}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}

              {/* Mobile Section Prev / Next Footer */}
              {isCompactLayout && visibleSections.length > 0 && (
                <div className="px-3 sm:px-0 pt-1 pb-2 flex items-center justify-between gap-2">
                  {prevVisibleSection ? (
                    <button
                      type="button"
                      onClick={() => handleSelectMobileSection(prevVisibleSection.idx)}
                      className={`h-10 px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isLightMode
                          ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                          : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
                      }`}
                    >
                      <ChevronLeft size={15} />
                      <span>Phần {prevVisibleSection.idx + 1}</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextVisibleSection ? (
                    <button
                      type="button"
                      onClick={() => handleSelectMobileSection(nextVisibleSection.idx)}
                      className="h-10 px-4 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white border-none text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <span>Tiếp: Phần {nextVisibleSection.idx + 1}</span>
                      <ChevronRight size={15} />
                    </button>
                  ) : !submitted ? (
                    <button
                      type="button"
                      onClick={() => setShowSubmitConfirm(true)}
                      className="h-10 px-4 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white border-none text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Send size={14} />
                      <span>Nộp bài ({answeredCount}/{totalQuestions})</span>
                    </button>
                  ) : null}
                </div>
              )}

              {submitted && reviewFilter === 'wrong' && gradeResult?.totalWrong === 0 && (
                <div
                  className={`mx-3 sm:mx-0 p-8 sm:p-10 rounded-2xl border text-center ${
                    isLightMode
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-[#063024] border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  <CheckCircle2 size={40} className="mx-auto mb-3 text-emerald-500" />
                  <div className="text-base sm:text-lg font-bold">
                    Xuất sắc! Bạn không làm sai câu nào!
                  </div>
                </div>
              )}

              {/* Desktop Bottom Submit Banner */}
              {!submitted && (
                <div
                  className={`hidden xl:flex p-5 rounded-2xl border flex-col sm:flex-row items-center justify-between gap-4 ${
                    isLightMode
                      ? 'bg-white border-slate-200 shadow-sm'
                      : 'bg-[#070c26] border-slate-800'
                  }`}
                >
                  <div className="text-sm text-center sm:text-left">
                    <div className="font-bold text-base">Hoàn thành bài thi?</div>
                    <div className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
                      Bạn đã trả lời <strong>{answeredCount}/{totalQuestions}</strong> câu hỏi. Hãy kiểm tra kỹ trước khi nộp bài.
                    </div>
                  </div>
                  <Button
                    type="primary"
                    size="large"
                    icon={<Send size={16} />}
                    onClick={() => setShowSubmitConfirm(true)}
                    className="!h-12 !px-8 !rounded-xl !font-bold !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-md"
                  >
                    Nộp bài ngay
                  </Button>
                </div>
              )}
            </div>

            <aside className="hidden xl:block xl:col-span-3 sticky top-20">
              <div
                className={`rounded-2xl border p-4 shadow-sm ${
                  isLightMode ? 'bg-white border-slate-200' : 'bg-[#05081f] border-slate-800'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm mb-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <LayoutGrid size={16} className="text-indigo-500" />
                  <span>Phiếu câu hỏi</span>
                </div>
                <ExamQuestionNavigator {...navigatorProps} />
              </div>
            </aside>
          </div>
        </div>
      </div>

      <Drawer
        title="Thông tin bài thi & Phiếu câu hỏi"
        placement="right"
        width={330}
        open={navDrawerOpen}
        onClose={() => setNavDrawerOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setNavDrawerOpen(false);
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

          <div>
            <div className="font-bold text-sm text-slate-800 leading-snug">
              {data?.title || 'Đề thi'}
            </div>
            {data?.description && (
              <div className="mt-2 p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 text-xs text-indigo-950 leading-relaxed">
                {renderRichText(data.description)}
              </div>
            )}
            <div
              className={`mt-2 flex items-center justify-between px-3 py-2 rounded-xl border font-mono font-bold text-sm ${
                submitted
                  ? 'bg-slate-100 border-slate-300 text-slate-600'
                  : isTimeExpired
                  ? 'bg-rose-100 border-rose-400 text-rose-700'
                  : isTimeLow
                  ? 'bg-amber-100 border-amber-400 text-amber-800'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold">
                <Clock size={14} />
                {totalDurationSeconds > 0 && !submitted ? 'Thời gian còn lại' : 'Thời gian đã làm'}
              </span>
              <span>{timerDisplay}</span>
            </div>
          </div>

          <ExamQuestionNavigator {...navigatorProps} isLightMode={true} />
        </div>
      </Drawer>

      {!isReviewingSavedAttempt && (
        <ExamActionModals
          data={data}
          answeredCount={answeredCount}
          totalQuestions={totalQuestions}
          durationMinutes={durationMinutes}
          elapsedSeconds={elapsedSeconds}
          formatTimer={formatTimer}
          gradeResult={gradeResult}
          showSubmitConfirm={showSubmitConfirm}
          onCloseSubmitConfirm={() => setShowSubmitConfirm(false)}
          showTimeoutModal={showTimeoutModal}
          onCloseTimeoutModal={() => setShowTimeoutModal(false)}
          showResultModal={showResultModal}
          onCloseResultModal={() => setShowResultModal(false)}
          onReviewWrong={handleReviewWrong}
          onReviewAll={handleReviewAll}
          onPracticeWrong={onPracticeWrong ? handleTriggerPracticeWrong : null}
          onSubmit={executeSubmit}
          onHome={confirmExit}
          onReset={handleReset}
          isReviewingSavedAttempt={isReviewingSavedAttempt}
        />
      )}

      <Modal
        open={exitModalOpen}
        title="Thoát chế độ Thi?"
        onCancel={handleContinue}
        centered
        footer={[
          <Button key="exit" danger onClick={confirmExit}>
            Thoát bài thi
          </Button>,
          <Button key="continue" type="primary" onClick={handleContinue}>
            Tiếp tục làm bài
          </Button>,
        ]}
      >
        <p className="text-slate-600 mb-0">
          Bài làm hiện tại của bạn đã được tự động lưu nháp trên máy. Bạn có thể quay lại làm tiếp sau.
        </p>
      </Modal>
    </div>
  );
};

export default ExamSession;
