import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Button, Drawer, Badge, Modal, message } from 'antd';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Eye,
  LayoutGrid,
  Lightbulb,
  ListOrdered,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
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
  isPhoneticsQuestion,
  isQuestionAnswered,
  shuffleArray,
} from './examUtils';
import { saveExamAttempt } from '../services/examAttemptService';
import { loadExamDraft, saveExamDraft, clearExamDraft } from '../services/examDraftStorage';
import {
  recordUserMistakes,
  resolveUserMistakes,
  makeMistakeKey,
} from '@/shared/services/mistakeService';
import useIsMobile from '@/shared/hooks/useIsMobile';
import SectionPrepView from './SectionPrepView';
import MultipleChoiceQuestion from './questions/MultipleChoiceQuestion';
import FillBlankQuestion from './questions/FillBlankQuestion';
import FindErrorQuestion from './questions/FindErrorQuestion';
import SentenceRewriteQuestion from './questions/SentenceRewriteQuestion';
import SentenceReorderQuestion from './questions/SentenceReorderQuestion';
import PracticeReadingPassage from './questions/PracticeReadingPassage';
import PracticeHintPanel from './questions/PracticeHintPanel';
import { buildQuestionHintSteps } from './questions/practiceHintUtils';
import SessionResult from '@/shared/components/practice/SessionResult';
import {
  useStudyingExitGuard,
  requestFullscreenSafe,
  exitFullscreenSafe,
} from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';

const shuffleQuestionsWithinSections = (items = []) => {
  const groups = new Map();
  items.forEach((item) => {
    if (!groups.has(item.sectionIndex)) {
      groups.set(item.sectionIndex, []);
    }
    groups.get(item.sectionIndex).push(item);
  });

  return Array.from(groups.keys())
    .sort((a, b) => a - b)
    .flatMap((secIdx) => shuffleArray(groups.get(secIdx)));
};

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

const hasSectionPrep = (section) =>
  Array.isArray(section?.practice_prep?.items) && section.practice_prep.items.length > 0;

const getOptionDisplayText = (question, value) => {
  if (value === undefined || value === null || value === '') return null;
  const found = (question?.options || []).find((o) => o.id === value);
  return found ? found.text : String(value);
};

const ExamPracticeSession = ({
  data,
  onHome,
  onSwitchToRealExam,
  onReviewAttempt = null,
  onAttemptSaved = null,
  onlyQuestionIds = null,
}) => {
  const isSubsetDrill = Array.isArray(onlyQuestionIds) && onlyQuestionIds.length > 0;

  const restoredDraft = useMemo(
    () => (!isSubsetDrill && data?.id ? loadExamDraft(data.id, 'practice') : null),
    [isSubsetDrill, data?.id]
  );

  const [practiceQuestions, setPracticeQuestions] = useState(() => {
    const all = flattenExamQuestions(data, { shuffleWithinSection: true });
    if (isSubsetDrill) {
      const targetSet = new Set(onlyQuestionIds.map(String));
      const filtered = all.filter((q) => targetSet.has(String(q.qId)));
      return filtered.length > 0 ? filtered : all;
    }
    return all;
  });
  const totalQuestions = practiceQuestions.length;

  const questionsBySection = useMemo(() => {
    const map = {};
    practiceQuestions.forEach((item) => {
      if (!map[item.sectionIndex]) map[item.sectionIndex] = [];
      map[item.sectionIndex].push(item);
    });
    return map;
  }, [practiceQuestions]);

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = localStorage.getItem('exam_theme');
    return saved ? saved === 'light' : true;
  });

  const sections = useMemo(() => data?.sections || [], [data]);
  const [queue, setQueue] = useState(() => {
    if (restoredDraft?.masteredIds?.length > 0) {
      const masteredSet = new Set(restoredDraft.masteredIds);
      const remaining = practiceQuestions.filter((q) => !masteredSet.has(q.qId));
      return remaining.length > 0 ? remaining : practiceQuestions;
    }
    return practiceQuestions;
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [round, setRound] = useState(() => Number(restoredDraft?.round) || 1);
  // phase: 'section_intro' | 'practicing' | 'retry_transition' | 'completed'
  const [phase, setPhase] = useState(() => {
    if (practiceQuestions.length === 0) return 'completed';
    return 'practicing';
  });

  const [currentAnswer, setCurrentAnswer] = useState(() => getInitialAnswer(queue[0]));
  const [checked, setChecked] = useState(false);
  const [currentResult, setCurrentResult] = useState(null);

  const [nextRoundWrong, setNextRoundWrong] = useState([]);
  const [attemptedInRound, setAttemptedInRound] = useState({});
  const [seenPrepSections, setSeenPrepSections] = useState(() => new Set());
  const [expandedSectionIdx, setExpandedSectionIdx] = useState(
    () => queue[0]?.sectionIndex ?? 0
  );
  const [firstAttemptResults, setFirstAttemptResults] = useState(
    () => restoredDraft?.firstAttemptResults || {}
  );
  const [firstAttemptAnswers, setFirstAttemptAnswers] = useState(
    () => restoredDraft?.firstAttemptAnswers || {}
  );
  const [firstAttemptHintIds, setFirstAttemptHintIds] = useState(
    () => new Set(Array.isArray(restoredDraft?.firstAttemptHintIds) ? restoredDraft.firstAttemptHintIds : [])
  );
  const [revealedHintCount, setRevealedHintCount] = useState(0);
  const [rewriteWordsShown, setRewriteWordsShown] = useState(0);
  const [roundRecords, setRoundRecords] = useState({});
  const [savedPracticeAttempt, setSavedPracticeAttempt] = useState(null);
  const savedCompletionRef = useRef(false);
  const [masteredIds, setMasteredIds] = useState(
    () => new Set(Array.isArray(restoredDraft?.masteredIds) ? restoredDraft.masteredIds : [])
  );
  const [solvedAnswers, setSolvedAnswers] = useState(
    () => restoredDraft?.solvedAnswers || {}
  );
  const [roundCorrectCount, setRoundCorrectCount] = useState(0);
  const startedAtRef = useRef(
    Number(restoredDraft?.startedAt) > 0 ? Number(restoredDraft.startedAt) : Date.now()
  );
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Number(restoredDraft?.startedAt) > 0
      ? Math.max(0, Math.floor((Date.now() - Number(restoredDraft.startedAt)) / 1000))
      : 0
  );
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [prepModalOpen, setPrepModalOpen] = useState(false);
  const draftNotifiedRef = useRef(false);

  const isCompactViewport = useIsMobile(1024);

  useEffect(() => {
    if (
      !isSubsetDrill &&
      !draftNotifiedRef.current &&
      restoredDraft &&
      (restoredDraft.masteredIds?.length > 0 ||
        Object.keys(restoredDraft.firstAttemptAnswers || {}).length > 0)
    ) {
      draftNotifiedRef.current = true;
      message.info('Đã khôi phục tiến độ luyện đề đang làm dở của bạn');
    }
  }, [isSubsetDrill, restoredDraft]);

  const queueIndexByQId = useMemo(() => {
    const map = {};
    queue.forEach((item, idx) => {
      map[item.qId] = idx;
    });
    return map;
  }, [queue]);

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
    document.body.setAttribute('data-hide-navbar', 'true');
    window.dispatchEvent(new Event('navbarVisibilityChange'));
    return () => {
      document.body.removeAttribute('data-hide-navbar');
      window.dispatchEvent(new Event('navbarVisibilityChange'));
      exitFullscreenSafe();
    };
  }, []);

  // Auto-save practice draft whenever progress updates
  useEffect(() => {
    if (isSubsetDrill || phase === 'completed' || !data?.id) return;
    if (masteredIds.size === 0 && Object.keys(firstAttemptAnswers).length === 0) return;
    saveExamDraft(data.id, 'practice', {
      round,
      startedAt: startedAtRef.current,
      masteredIds: [...masteredIds],
      solvedAnswers,
      firstAttemptAnswers,
      firstAttemptResults,
      firstAttemptHintIds: [...firstAttemptHintIds],
    });
  }, [
    isSubsetDrill,
    phase,
    data?.id,
    round,
    masteredIds,
    solvedAnswers,
    firstAttemptAnswers,
    firstAttemptResults,
    firstAttemptHintIds,
  ]);

  // Wall-clock timer resilient to mobile lock/background
  useEffect(() => {
    if (phase === 'completed') return;
    const syncElapsed = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000)));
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
  }, [phase]);

  const activeItem =
    phase === 'practicing' || phase === 'section_intro' ? queue[currentIndex] : null;
  const currentItem = phase === 'practicing' ? queue[currentIndex] : null;
  const resolvedType = useMemo(() => resolveQuestionType(currentItem), [currentItem]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [currentItem?.qId, phase]);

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
    setAttemptedInRound((prev) => ({
      ...prev,
      [currentItem.qId]: Boolean(result.isCorrect),
    }));
    setRoundRecords((prev) => ({
      ...prev,
      [currentItem.qId]: { answer: currentAnswer, result },
    }));

    if (round === 1) {
      setFirstAttemptResults((prev) => ({
        ...prev,
        [currentItem.qId]: result,
      }));
      setFirstAttemptAnswers((prev) => ({
        ...prev,
        [currentItem.qId]: currentAnswer,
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

  const jumpToQuestionIndex = useCallback(
    (targetIdx) => {
      if (targetIdx < 0 || targetIdx >= queue.length) return;
      const targetItem = queue[targetIdx];
      if (!targetItem) return;

      const existingRecord = roundRecords[targetItem.qId];
      setCurrentIndex(targetIdx);
      if (existingRecord) {
        setCurrentAnswer(existingRecord.answer);
        setChecked(true);
        setCurrentResult(existingRecord.result);
      } else {
        setCurrentAnswer(getInitialAnswer(targetItem));
        setChecked(false);
        setCurrentResult(null);
      }
      setExpandedSectionIdx(targetItem.sectionIndex);
      setPrepModalOpen(false);
      setInfoDrawerOpen(false);
      setPhase('practicing');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [queue, roundRecords]
  );

  const handleStartSection = useCallback(() => {
    if (activeItem) {
      setSeenPrepSections((prev) => {
        const next = new Set(prev);
        next.add(activeItem.sectionIndex);
        return next;
      });
    }
    setPhase('practicing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeItem]);

  const handleSectionRowClick = useCallback(
    (secIdx) => {
      const firstUnattempted = queue.findIndex(
        (item) =>
          item.sectionIndex === secIdx &&
          !Object.prototype.hasOwnProperty.call(attemptedInRound, item.qId)
      );

      if (activeItem?.sectionIndex === secIdx) {
        setExpandedSectionIdx((prev) => (prev === secIdx ? null : secIdx));
        return;
      }

      setExpandedSectionIdx(secIdx);
      if (firstUnattempted !== -1 && (phase === 'practicing' || phase === 'section_intro')) {
        jumpToQuestionIndex(firstUnattempted, { checkPrep: true });
      }
    },
    [queue, attemptedInRound, activeItem, phase, jumpToQuestionIndex]
  );

  const handleNext = useCallback(() => {
    if (!checked) return;

    let nextIdx = -1;
    for (let offset = 1; offset <= queue.length; offset += 1) {
      const candidate = (currentIndex + offset) % queue.length;
      if (!Object.prototype.hasOwnProperty.call(attemptedInRound, queue[candidate].qId)) {
        nextIdx = candidate;
        break;
      }
    }

    if (nextIdx !== -1) {
      jumpToQuestionIndex(nextIdx, { checkPrep: true });
      return;
    }

    if (nextRoundWrong.length > 0) {
      setPhase('retry_transition');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setPhase('completed');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [checked, currentIndex, queue, attemptedInRound, jumpToQuestionIndex, nextRoundWrong.length]);

  const handleStartRetryRound = () => {
    const retryQueue = shuffleQuestionsWithinSections(nextRoundWrong);
    setQueue(retryQueue);
    setCurrentIndex(0);
    setRound((prev) => prev + 1);
    setNextRoundWrong([]);
    setAttemptedInRound({});
    setRoundRecords({});
    setExpandedSectionIdx(retryQueue[0]?.sectionIndex ?? 0);
    setRoundCorrectCount(0);
    setCurrentAnswer(getInitialAnswer(retryQueue[0]));
    setChecked(false);
    setCurrentResult(null);
    setRevealedHintCount(0);
    setRewriteWordsShown(0);
    setPhase('practicing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetryHintedQuestions = () => {
    const hintedItems = practiceQuestions.filter((item) => firstAttemptHintIds.has(item.qId));
    if (hintedItems.length === 0) return;
    const retryQueue = shuffleQuestionsWithinSections(hintedItems);
    setQueue(retryQueue);
    setCurrentIndex(0);
    setRound((prev) => prev + 1);
    setNextRoundWrong([]);
    setAttemptedInRound({});
    setRoundRecords({});
    setExpandedSectionIdx(retryQueue[0]?.sectionIndex ?? 0);
    setRoundCorrectCount(0);
    setCurrentAnswer(getInitialAnswer(retryQueue[0]));
    setChecked(false);
    setCurrentResult(null);
    setRevealedHintCount(0);
    setRewriteWordsShown(0);
    setPhase('practicing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestart = () => {
    if (!isSubsetDrill && data?.id) clearExamDraft(data.id, 'practice');
    startedAtRef.current = Date.now();
    const allFresh = flattenExamQuestions(data, { shuffleWithinSection: true });
    const freshQueue = isSubsetDrill
      ? allFresh.filter((q) => new Set(onlyQuestionIds.map(String)).has(String(q.qId)))
      : allFresh;
    const effectiveQueue = freshQueue.length > 0 ? freshQueue : allFresh;
    setPracticeQuestions(effectiveQueue);
    setQueue(effectiveQueue);
    setCurrentIndex(0);
    setRound(1);
    setNextRoundWrong([]);
    setAttemptedInRound({});
    setRoundRecords({});
    setSeenPrepSections(new Set());
    setExpandedSectionIdx(effectiveQueue[0]?.sectionIndex ?? 0);
    setFirstAttemptResults({});
    setFirstAttemptAnswers({});
    setFirstAttemptHintIds(new Set());
    setRevealedHintCount(0);
    setRewriteWordsShown(0);
    setSavedPracticeAttempt(null);
    savedCompletionRef.current = false;
    setMasteredIds(new Set());
    setSolvedAnswers({});
    setRoundCorrectCount(0);
    setElapsedSeconds(0);
    setCurrentAnswer(getInitialAnswer(effectiveQueue[0]));
    setChecked(false);
    setCurrentResult(null);
    setPhase(effectiveQueue.length === 0 ? 'completed' : 'practicing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Enter shortcut: check answer when ready, or move to next question after checking
  useEffect(() => {
    if (phase !== 'practicing' || exitModalOpen || prepModalOpen) return;

    const handleKeyDown = (e) => {
      if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      const tagName = e.target?.tagName;
      if (tagName === 'TEXTAREA' && e.target?.dataset?.submitOnEnter !== 'true') return;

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
  }, [phase, exitModalOpen, prepModalOpen, checked, canCheck, handleCheck, handleNext]);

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

  useEffect(() => {
    if (phase !== 'completed' || totalQuestions === 0 || savedCompletionRef.current) return;
    savedCompletionRef.current = true;
    if (!isSubsetDrill && data?.id) clearExamDraft(data.id, 'practice');

    if (isSubsetDrill) {
      // Student completed a focused wrong-question drill -> resolve mastered mistakes!
      const resolvedKeys = practiceQuestions
        .filter((it) => firstAttemptResults[it.qId]?.isCorrect && !firstAttemptHintIds.has(it.qId))
        .map((it) => makeMistakeKey('exam', data?.id, it.qId));
      if (resolvedKeys.length > 0) {
        resolveUserMistakes(resolvedKeys, { forceResolve: true });
      }
      return;
    }

    // Record first-attempt wrong questions into Mistake Bank
    if (data?.id) {
      const wrongEntries = practiceQuestions
        .filter((it) => firstAttemptResults[it.qId] && !firstAttemptResults[it.qId].isCorrect)
        .map((it) => {
          const res = firstAttemptResults[it.qId];
          return {
            sourceType: 'exam',
            sourceId: data.id,
            sourceTitle: data.shortTitle || data.title || data.id,
            questionId: it.qId,
            questionNumber: it.number,
            subject: data.subject || 'Tiếng Anh',
            sectionType: it.type || '',
            sectionTitle: it.sectionTitle || '',
            prompt:
              it.question?.prompt ||
              it.question?.sentence ||
              it.question?.question ||
              it.question?.original_sentence ||
              '',
            userDisplay: res?.userDisplay || '',
            correctDisplay: res?.correctDisplay || '',
            explanation: it.question?.explanation || '',
          };
        });
      if (wrongEntries.length > 0) {
        recordUserMistakes(wrongEntries);
      }
    }

    const answersToSave =
      Object.keys(firstAttemptAnswers).length > 0 ? firstAttemptAnswers : solvedAnswers;
    const selfReliantCount = Object.entries(firstAttemptResults).filter(
      ([qId, res]) => res?.isCorrect && !firstAttemptHintIds.has(qId)
    ).length;

    saveExamAttempt({
      examId: data?.id,
      examTitle: data?.title,
      mode: 'practice',
      answers: answersToSave,
      elapsedSeconds,
      scorePercent,
      scoreOutOf10,
      totalCorrect: firstAttemptCorrect,
      totalWrong: firstAttemptWrong,
      totalQuestions,
      hintUsageCount: firstAttemptHintIds.size,
      hintUsedIds: [...firstAttemptHintIds],
      selfReliantCorrect: selfReliantCount,
    }).then((saved) => {
      if (saved?._pendingSync) {
        message.warning('Mạng chập chờn — kết quả luyện tập đã lưu trên máy và sẽ tự đồng bộ khi có mạng.');
      }
      if (saved) {
        setSavedPracticeAttempt(saved);
        if (onAttemptSaved) onAttemptSaved(saved);
      }
    });
  }, [
    phase,
    isSubsetDrill,
    totalQuestions,
    firstAttemptAnswers,
    firstAttemptResults,
    firstAttemptHintIds,
    solvedAnswers,
    data?.id,
    data?.title,
    elapsedSeconds,
    scorePercent,
    scoreOutOf10,
    firstAttemptCorrect,
    firstAttemptWrong,
    onAttemptSaved,
  ]);

  const isReadingQuestion =
    currentItem &&
    (currentItem.sectionType === 'reading_cloze' ||
      currentItem.sectionType === 'reading_comprehension') &&
    Boolean(currentItem.section?.passage);

  const isSplitMcqLayout =
    Boolean(currentItem) &&
    !isReadingQuestion &&
    resolvedType === 'multiple_choice' &&
    !isCompactViewport;

  // Reset per-question hint ladder when switching question or round
  useEffect(() => {
    setRevealedHintCount(0);
    setRewriteWordsShown(0);
  }, [currentItem?.qId, round]);

  const markHintUsed = useCallback(() => {
    if (!currentItem || checked || round !== 1) return;
    setFirstAttemptHintIds((prev) => {
      if (prev.has(currentItem.qId)) return prev;
      const next = new Set(prev);
      next.add(currentItem.qId);
      return next;
    });
  }, [currentItem, checked, round]);

  const currentHintSteps = useMemo(
    () => buildQuestionHintSteps(currentItem?.question, resolvedType),
    [currentItem?.question, resolvedType]
  );

  const activeHintEffects = useMemo(() => {
    const visible = currentHintSteps.slice(0, revealedHintCount);
    let eliminatedIds = [];
    let showClueWords = false;
    let anchoredFirstId = null;

    visible.forEach((step) => {
      if (step.kind === 'eliminate' && Array.isArray(step.eliminatedIds)) {
        eliminatedIds = step.eliminatedIds;
      }
      if (step.kind === 'discourse_clues') {
        showClueWords = true;
      }
      if (step.kind === 'anchor_first' && step.firstId) {
        anchoredFirstId = step.firstId;
      }
    });

    return { eliminatedIds, showClueWords, anchoredFirstId };
  }, [currentHintSteps, revealedHintCount]);

  const handleRevealNextHint = useCallback(() => {
    setRevealedHintCount((prev) => {
      const next = Math.min(prev + 1, currentHintSteps.length);
      if (next > prev) {
        markHintUsed();
      }
      return next;
    });
  }, [currentHintSteps.length, markHintUsed]);

  const handleRevealRewriteWord = useCallback(() => {
    markHintUsed();
    setRewriteWordsShown((prev) => prev + 1);
  }, [markHintUsed]);

  const firstAttemptHintCount = firstAttemptHintIds.size;
  const firstAttemptSelfReliantCorrect = useMemo(
    () =>
      Object.entries(firstAttemptResults).filter(
        ([qId, res]) => res?.isCorrect && !firstAttemptHintIds.has(qId)
      ).length,
    [firstAttemptResults, firstAttemptHintIds]
  );

  const renderReadingPassage = () => {
    if (!currentItem || !currentItem.section?.passage) return null;
    return (
      <PracticeReadingPassage
        currentItem={currentItem}
        currentIndex={currentIndex}
        sectionQuestions={questionsBySection[currentItem.sectionIndex] || []}
        currentAnswer={currentAnswer}
        checked={checked}
        currentResult={currentResult}
        masteredIds={masteredIds}
        solvedAnswers={solvedAnswers}
        isLightMode={isLightMode}
        isCompactViewport={isCompactViewport}
        getOptionDisplayText={getOptionDisplayText}
        onHintUsed={markHintUsed}
      />
    );
  };

  const renderHintPanel = () => (
    <PracticeHintPanel
      steps={currentHintSteps}
      revealedCount={revealedHintCount}
      onRevealNext={handleRevealNextHint}
      question={currentItem?.question}
      resolvedType={resolvedType}
      currentAnswer={currentAnswer}
      onUpdateAnswer={(val) => {
        if (!checked) setCurrentAnswer(val);
      }}
      rewriteWordsShown={rewriteWordsShown}
      onRevealRewriteWord={handleRevealRewriteWord}
      onHintUsed={markHintUsed}
      checked={checked}
      isLightMode={isLightMode}
    />
  );

  const renderActionFooter = () => (
    <div className="flex items-center justify-end px-3 sm:px-0 pt-0.5 pb-4 sm:pt-1 sm:pb-0">
      {!checked ? (
        <button
          type="button"
          disabled={!canCheck}
          onClick={handleCheck}
          className="w-full sm:w-auto px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none flex items-center justify-center gap-2"
        >
          <CheckCircle2 size={18} />
          <span>Kiểm tra</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleNext}
          className="w-full sm:w-auto px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none flex items-center justify-center gap-2"
        >
          <span>
            {attemptedCount < queue.length
              ? 'Câu tiếp theo'
              : nextRoundWrong.length > 0
              ? `Ôn lại ${nextRoundWrong.length} câu sai`
              : 'Hoàn thành'}
          </span>
          <ArrowRight size={18} />
        </button>
      )}
    </div>
  );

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
      practiceMode: true,
      onHintUsed: markHintUsed,
    };

    switch (resolvedType) {
      case 'fill_blank':
        return <FillBlankQuestion {...commonProps} value={currentAnswer || ''} />;
      case 'find_error':
        return (
          <FindErrorQuestion
            {...commonProps}
            eliminatedIds={activeHintEffects.eliminatedIds}
          />
        );
      case 'sentence_rewrite':
        return (
          <SentenceRewriteQuestion
            {...commonProps}
            value={currentAnswer || ''}
            answerLabel={isReadingQuestion ? 'Câu trả lời của bạn' : 'Câu viết lại của bạn'}
            answerPlaceholder={
              isReadingQuestion ? 'Nhập câu trả lời của bạn...' : 'Viết lại câu hoàn chỉnh...'
            }
          />
        );
      case 'sentence_reorder':
        return (
          <SentenceReorderQuestion
            {...commonProps}
            showClueWords={activeHintEffects.showClueWords}
            anchoredFirstId={activeHintEffects.anchoredFirstId}
          />
        );
      case 'multiple_choice':
      case 'reading_cloze':
      case 'reading_comprehension':
      default:
        return (
          <MultipleChoiceQuestion
            {...commonProps}
            eliminatedIds={activeHintEffects.eliminatedIds}
            enableOptionAudio={isPhoneticsQuestion(currentItem.question, currentItem.section)}
            splitLayout={isSplitMcqLayout}
            hintSlot={isSplitMcqLayout ? renderHintPanel() : null}
            footerSlot={isSplitMcqLayout ? renderActionFooter() : null}
          />
        );
    }
  };

  const attemptedCount = Object.keys(attemptedInRound).length;
  const roundProgressPercent =
    queue.length > 0 ? Math.round((attemptedCount / queue.length) * 100) : 100;

  const renderSectionNavigator = (useLight) => {
    if (sections.length === 0) return null;

    return (
      <div
        className={`p-3 rounded-xl border flex flex-col gap-1.5 ${
          useLight ? 'bg-slate-50 border-slate-200' : 'bg-[#08102d] border-slate-800'
        }`}
      >
        <div
          className={`text-[11px] font-extrabold uppercase tracking-wider mb-0.5 ${
            useLight ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          Lộ trình phần thi
        </div>
        {sections.map((sec, idx) => {
          const secQuestions = questionsBySection[idx] || [];
          const secQueueItems = secQuestions.filter((q) => queueIndexByQId[q.qId] !== undefined);
          const unattemptedCount = secQueueItems.filter(
            (q) => !Object.prototype.hasOwnProperty.call(attemptedInRound, q.qId)
          ).length;
          const secDone = secQuestions.length > 0 && unattemptedCount === 0;
          const isActiveSec = activeItem?.sectionIndex === idx;
          const isExpanded = expandedSectionIdx === idx;
          const hasClickableUnattempted =
            unattemptedCount > 0 && (phase === 'practicing' || phase === 'section_intro');

          return (
            <div key={sec.id || idx} className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => handleSectionRowClick(idx)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-left transition-colors cursor-pointer border ${
                  isActiveSec
                    ? useLight
                      ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      : 'bg-sky-950/70 text-sky-300 border-sky-500/40'
                    : secDone
                    ? useLight
                      ? 'text-emerald-700 bg-emerald-50/70 border-emerald-200/70 hover:bg-emerald-100/70'
                      : 'text-emerald-300 bg-emerald-950/30 border-emerald-800/40 hover:bg-emerald-950/50'
                    : useLight
                    ? 'bg-white text-slate-700 border-slate-200/80 hover:border-indigo-300 hover:text-indigo-700'
                    : 'bg-[#0c1438] text-slate-300 border-slate-800 hover:border-sky-500/40 hover:text-sky-300'
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {isExpanded ? (
                    <ChevronDown size={13} className="shrink-0 opacity-75" />
                  ) : (
                    <ChevronRight size={13} className="shrink-0 opacity-75" />
                  )}
                  <span className="truncate">
                    P{idx + 1}: {SECTION_TYPE_LABELS[sec.type] || sec.title}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-bold opacity-85">
                  {secDone
                    ? '✓'
                    : hasClickableUnattempted
                    ? `${secQuestions.length - unattemptedCount}/${secQuestions.length}`
                    : `${secQuestions.length}`}
                </span>
              </button>

              {isExpanded && secQuestions.length > 0 && (
                <div
                  className={`grid grid-cols-5 gap-1.5 px-2 py-2 rounded-lg border ${
                    useLight
                      ? 'bg-white border-slate-200/80'
                      : 'bg-[#0b1334] border-slate-800'
                  }`}
                >
                  {secQuestions.map((qItem) => {
                    const qIdx = queueIndexByQId[qItem.qId];
                    const inRound = qIdx !== undefined;
                    const isCurrentQ = activeItem?.qId === qItem.qId;
                    const attemptVal = inRound ? attemptedInRound[qItem.qId] : undefined;
                    const isMasteredPrev = !inRound && masteredIds.has(qItem.qId);
                    const canJumpQ =
                      inRound &&
                      !isCurrentQ &&
                      (phase === 'practicing' || phase === 'section_intro');

                    let btnClass = useLight
                      ? 'bg-slate-100 border-slate-200 text-slate-600'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300';

                    if (isCurrentQ) {
                      btnClass = useLight
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                        : 'bg-sky-500 border-sky-400 text-slate-950 font-extrabold';
                    } else if (attemptVal === true || isMasteredPrev) {
                      btnClass = useLight
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-emerald-950/60 border-emerald-600/60 text-emerald-300 hover:bg-emerald-900/60';
                    } else if (attemptVal === false) {
                      btnClass = useLight
                        ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                        : 'bg-rose-950/60 border-rose-600/60 text-rose-300 hover:bg-rose-900/60';
                    } else if (canJumpQ) {
                      btnClass = useLight
                        ? 'bg-white border-slate-300 text-slate-700 hover:border-indigo-500 hover:text-indigo-700 hover:bg-indigo-50/60'
                        : 'bg-[#121d4a] border-slate-700 text-slate-200 hover:border-sky-400 hover:text-sky-300';
                    }

                    return (
                      <button
                        key={qItem.qId}
                        type="button"
                        disabled={!canJumpQ}
                        onClick={() => {
                          if (canJumpQ) {
                            jumpToQuestionIndex(qIdx, { checkPrep: false });
                          }
                        }}
                        title={
                          isCurrentQ
                            ? `Câu ${qItem.number} (đang làm)`
                            : canJumpQ
                            ? attemptVal !== undefined
                              ? `Xem lại câu ${qItem.number}`
                              : `Chuyển tới câu ${qItem.number}`
                            : `Câu ${qItem.number}`
                        }
                        className={`h-7 rounded-md border text-xs font-bold flex items-center justify-center transition-colors ${
                          canJumpQ ? 'cursor-pointer' : 'cursor-default'
                        } ${btnClass}`}
                      >
                        {qItem.number}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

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

          <div
            className={`flex flex-col gap-2 pb-3 border-b ${
              isLightMode ? 'border-slate-200/80' : 'border-slate-800'
            }`}
          >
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
              <div className="flex items-center gap-4 text-xs font-bold pt-1">
                <span
                  className={`inline-flex items-center gap-1 ${
                    isLightMode ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                >
                  <CheckCircle2 size={14} /> {roundCorrectCount}
                </span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    isLightMode ? 'text-rose-600' : 'text-rose-400'
                  }`}
                >
                  <XCircle size={14} /> {nextRoundWrong.length}
                </span>
              </div>
            )}
          </div>

          {/* Section List with Dropdown Questions */}
          {renderSectionNavigator(isLightMode)}
        </aside>

        <div className="flex-1 min-w-0">

      {/* PHASE 0: SECTION PREPARATION INTRO (FULLSCREEN) */}
      {phase === 'section_intro' && activeItem && (
        <SectionPrepView
          section={activeItem.section}
          sectionIndex={activeItem.sectionIndex}
          isLightMode={isLightMode}
          onContinue={handleStartSection}
        />
      )}

      {/* PHASE 1: PRACTICING */}
      {phase === 'practicing' && currentItem && (
        <div
          className={`mx-auto px-0 sm:px-4 pt-0 sm:pt-4 flex flex-col ${
            isReadingQuestion || isSplitMcqLayout
              ? 'gap-0 sm:gap-4 max-w-7xl'
              : 'gap-1.5 sm:gap-4 max-w-3xl'
          }`}
        >
          {/* Compact Top Status Bar — Edge-to-edge on mobile */}
          <div
            className={`rounded-none sm:rounded-2xl border-x-0 border-t-0 border-b sm:border px-3 sm:px-3.5 py-2 sm:py-2.5 flex flex-col gap-2 sm:shadow-sm ${
              isLightMode
                ? 'bg-white border-slate-200'
                : 'bg-[#08102d] border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                {round === 1 ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold shrink-0">
                    <ListOrdered size={13} />
                    Câu {currentIndex + 1} / {queue.length}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold shrink-0">
                    <RotateCcw size={13} />
                    Ôn sai {currentIndex + 1} / {queue.length}
                  </span>
                )}

                {hasSectionPrep(currentItem.section) && (
                  <button
                    type="button"
                    onClick={() => setPrepModalOpen(true)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      isLightMode
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                        : 'bg-sky-950/70 border-sky-500/40 text-sky-300 hover:bg-sky-900/70'
                    }`}
                  >
                    <BookMarked size={13} />
                    <span>Xem kiến thức</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm font-bold shrink-0">
                <span
                  className={`inline-flex items-center gap-1 ${
                    isLightMode ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                >
                  <CheckCircle2 size={15} /> {roundCorrectCount}
                </span>
                <span
                  className={`inline-flex items-center gap-1 ${
                    isLightMode ? 'text-rose-600' : 'text-rose-400'
                  }`}
                >
                  <XCircle size={15} /> {nextRoundWrong.length}
                </span>
              </div>
            </div>

            <div
              className={`w-full h-1.5 rounded-full overflow-hidden ${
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
          </div>

          {/* Main Question Area (mobile edge-to-edge sticky passage + question; desktop 2-column) */}
          <div
            className={
              isReadingQuestion
                ? isCompactViewport
                  ? 'flex flex-col gap-0 sm:gap-3'
                  : 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start'
                : 'flex flex-col gap-0 sm:gap-4'
            }
          >
            {isReadingQuestion &&
              (isCompactViewport ? (
                renderReadingPassage()
              ) : (
                <div className="lg:col-span-6">{renderReadingPassage()}</div>
              ))}

            <div
              className={
                isReadingQuestion && !isCompactViewport
                  ? 'lg:col-span-6 flex flex-col gap-4'
                  : 'flex flex-col gap-2.5 sm:gap-4'
              }
            >
              {renderCurrentQuestionCard()}

              {!isSplitMcqLayout && renderHintPanel()}

              {!isSplitMcqLayout && renderActionFooter()}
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
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                isLightMode
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-amber-950/60 text-amber-300'
              }`}
            >
              <RotateCcw size={34} />
            </div>

            <div>
              <span
                className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-2 ${
                  isLightMode
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-amber-950/60 text-amber-300'
                }`}
              >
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
              Bạn đã đi qua toàn bộ câu hỏi của lượt này. Hãy làm lại{' '}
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
                  {firstAttemptHintCount > 0 && (
                    <>
                      {' '}• Tự lực: <strong>{firstAttemptSelfReliantCorrect}</strong> • Dùng gợi ý: <strong>{firstAttemptHintCount}</strong>
                    </>
                  )}
                  {firstAttemptWrong > 0 && ` • Đã ôn sửa đúng ${firstAttemptWrong} câu sai`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {firstAttemptHintCount > 0 && (
                <Button
                  icon={<Lightbulb size={15} />}
                  onClick={handleRetryHintedQuestions}
                  className="!h-10 !px-3.5 !rounded-xl !font-bold !border-amber-400 !text-amber-700 hover:!bg-amber-50"
                >
                  Làm lại {firstAttemptHintCount} câu từng dùng gợi ý
                </Button>
              )}
              {onReviewAttempt && (
                <>
                  {firstAttemptWrong > 0 && (
                    <Button
                      danger
                      type="primary"
                      icon={<XCircle size={15} />}
                      onClick={() =>
                        onReviewAttempt(
                          savedPracticeAttempt || {
                            mode: 'practice',
                            answers:
                              Object.keys(firstAttemptAnswers).length > 0
                                ? firstAttemptAnswers
                                : solvedAnswers,
                            elapsedSeconds,
                            submittedAt: new Date().toISOString(),
                          },
                          'wrong'
                        )
                      }
                      className="!h-10 !px-3.5 !rounded-xl !font-bold !bg-rose-600 hover:!bg-rose-500 !border-none"
                    >
                      Xem câu sai ({firstAttemptWrong})
                    </Button>
                  )}
                  <Button
                    icon={<Eye size={15} />}
                    onClick={() =>
                      onReviewAttempt(
                        savedPracticeAttempt || {
                          mode: 'practice',
                          answers:
                            Object.keys(firstAttemptAnswers).length > 0
                              ? firstAttemptAnswers
                              : solvedAnswers,
                          elapsedSeconds,
                          submittedAt: new Date().toISOString(),
                        },
                        'all'
                      )
                    }
                    className="!h-10 !px-3.5 !rounded-xl !font-bold"
                  >
                    Xem lại bài làm
                  </Button>
                </>
              )}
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
            practiceMode="practice"
            skipSave={isSubsetDrill}
            extraActions={
              onReviewAttempt ? (
                <Button
                  size="large"
                  icon={<Eye size={16} />}
                  onClick={() =>
                    onReviewAttempt(
                      savedPracticeAttempt || {
                        mode: 'practice',
                        answers:
                          Object.keys(firstAttemptAnswers).length > 0
                            ? firstAttemptAnswers
                            : solvedAnswers,
                        elapsedSeconds,
                        submittedAt: new Date().toISOString(),
                      },
                      'all'
                    )
                  }
                >
                  Xem lại bài làm
                </Button>
              ) : null
            }
          />
        </div>
      )}
        </div>
      </div>

      {/* Compact floating info button on narrow screens (< xl) — lifted above bottom Check/Next bar */}
      {phase !== 'section_intro' && !prepModalOpen && (
        <div className="fixed bottom-20 right-3 z-40 xl:hidden">
          <Badge count={`${masteredIds.size}/${totalQuestions}`} color="#059669" offset={[-6, 4]}>
            <Button
              type="primary"
              size="middle"
              icon={<LayoutGrid size={16} />}
              onClick={() => setInfoDrawerOpen(true)}
              className="!h-10 !px-3.5 !rounded-full !bg-emerald-600/95 hover:!bg-emerald-500 !border-2 !border-white shadow-xl font-bold"
            >
              Thông tin
            </Button>
          </Badge>
        </div>
      )}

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
              <div className="flex items-center gap-4 text-xs font-bold pt-1">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 size={14} /> {roundCorrectCount}
                </span>
                <span className="inline-flex items-center gap-1 text-rose-600">
                  <XCircle size={14} /> {nextRoundWrong.length}
                </span>
              </div>
            )}
          </div>

          {renderSectionNavigator(true)}
        </div>
      </Drawer>

      {/* FULLSCREEN KNOWLEDGE REVIEW OVERLAY */}
      {prepModalOpen && currentItem && hasSectionPrep(currentItem.section) && (
        <SectionPrepView
          section={currentItem.section}
          sectionIndex={currentItem.sectionIndex}
          isLightMode={isLightMode}
          onContinue={() => setPrepModalOpen(false)}
          isReviewMode
        />
      )}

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
