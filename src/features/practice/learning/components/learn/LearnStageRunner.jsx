import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Button, Drawer } from 'antd';
import {
  BookOpen,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Trophy,
  AlertCircle,
  Eye,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  ClipboardCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import TheoryBlockRenderer from './TheoryBlockRenderer';
import LearnQuestionCard from './LearnQuestionCard';
import LearningReviewView from '@/features/practice/learning/components/LearningReviewView';
import SessionResult from '@/shared/components/practice/SessionResult';
import useIsMobile from '@/shared/hooks/useIsMobile';
import {
  canSubmitQuestion,
  gradeQuestion,
} from '@/features/practice/learning/core/questionEngine';
import { useSubjectModule } from '@/features/practice/learning/core/SubjectContext';
import { SubjectToolbarButton } from '@/features/practice/learning/core/SubjectToolbar';

const getStageKey = (stage, idx) => stage?.id || `stage_${idx}`;

const LearnStageRunner = ({
  learningId,
  learningTitle,
  availableModes = null,
  stages = [],
  completedStageIds = [],
  persistedStageScores = {},
  onMarkStageCompleted,
  onResetAllProgress,
  onBackToTheory,
  onHome,
  isLightMode = true,
  onToggleTheme,
  isFullscreen = false,
  canFullscreen = false,
  onToggleFullscreen,
}) => {
  const isMobile = useIsMobile(640);
  const { subjectModule } = useSubjectModule();

  const initialStageIndex = useMemo(() => {
    const idx = stages.findIndex((s) => !completedStageIds.includes(s.id));
    return idx >= 0 ? idx : 0;
  }, []);

  const topAnchorRef = useRef(null);
  const stageStripRef = useRef(null);

  const [stageIdx, setStageIdx] = useState(initialStageIndex);
  // phase: 'theory' | 'questions' | 'stage_result' | 'completed'
  const [phase, setPhase] = useState('theory');
  const [theoryPageIdx, setTheoryPageIdx] = useState(0);
  const [peekPageIdx, setPeekPageIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);

  // Per-stage persisted draft answers & graded records
  const [stageDraftAnswers, setStageDraftAnswers] = useState({});
  const [stageRecordsMap, setStageRecordsMap] = useState({});
  const [stageScoreMap, setStageScoreMap] = useState({});

  // On-demand theory peek drawer during questions
  const [showTheoryPeek, setShowTheoryPeek] = useState(false);

  // Review overlay state (used both in stage_result and completed phases)
  const [reviewConfig, setReviewConfig] = useState(null); // { scope: 'stage' | 'all', filter: 'all' | 'wrong' }

  // Auto-scroll active stage chip into view
  useEffect(() => {
    const container = stageStripRef.current;
    if (!container) return;
    const activeEl = container.querySelector('[data-active="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [stageIdx, phase]);

  useEffect(() => {
    const el = topAnchorRef.current;
    if (!el) return;
    const scrollParent = el.closest('.overflow-y-auto');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [phase, stageIdx, theoryPageIdx, questionIdx]);

  const currentStage = stages[stageIdx];
  const currentStageKey = getStageKey(currentStage, stageIdx);

  const theoryPages = useMemo(() => {
    if (!currentStage) return [];
    if (Array.isArray(currentStage.theory_pages) && currentStage.theory_pages.length > 0) {
      return currentStage.theory_pages;
    }
    if (Array.isArray(currentStage.theory_blocks) && currentStage.theory_blocks.length > 0) {
      return [{ id: 'default', blocks: currentStage.theory_blocks }];
    }
    return [];
  }, [currentStage]);

  const activeTheoryPage = theoryPages[theoryPageIdx] || theoryPages[0] || null;
  const activePeekPage = theoryPages[peekPageIdx] || theoryPages[0] || null;
  const hasMultipleTheoryPages = theoryPages.length > 1;
  const isLastTheoryPage = theoryPages.length === 0 || theoryPageIdx >= theoryPages.length - 1;

  const questions = currentStage?.questions || [];
  const currentQuestion = questions[questionIdx];
  const passThreshold = currentStage?.pass_threshold ?? 80;

  const currentStageRecords = stageRecordsMap[currentStageKey] || {};
  const currentStageDrafts = stageDraftAnswers[currentStageKey] || {};

  const activeRecord = currentStageRecords[questionIdx] || null;
  const checked = Boolean(activeRecord);
  const currentAnswer = checked ? activeRecord.userAnswer : currentStageDrafts[questionIdx] ?? null;
  const currentGrade = activeRecord?.gradeResult || null;

  const stageAnsweredCount = useMemo(
    () => Object.keys(currentStageRecords).length,
    [currentStageRecords]
  );

  const stageCorrectCount = useMemo(
    () =>
      Object.values(currentStageRecords).filter((r) => r?.gradeResult?.isCorrect).length,
    [currentStageRecords]
  );

  const enterStage = (idx, nextPhase = 'theory') => {
    if (idx < 0 || idx >= stages.length) return;
    setStageIdx(idx);
    setPhase(nextPhase);
    setTheoryPageIdx(0);
    setPeekPageIdx(0);
    setQuestionIdx(0);
    setShowTheoryPeek(false);
    setReviewConfig(null);
  };

  const handleStartStageQuestions = ({ resetStage = false } = {}) => {
    if (!questions.length) {
      onMarkStageCompleted?.(currentStage.id);
      if (stageIdx + 1 < stages.length) {
        enterStage(stageIdx + 1, 'theory');
      } else {
        setPhase('completed');
      }
      return;
    }

    if (resetStage) {
      setStageDraftAnswers((prev) => ({ ...prev, [currentStageKey]: {} }));
      setStageRecordsMap((prev) => ({ ...prev, [currentStageKey]: {} }));
    }

    setPhase('questions');
    setQuestionIdx(0);
    setShowTheoryPeek(false);
    setReviewConfig(null);
  };

  const handleAnswerChange = (nextVal) => {
    if (checked) return;
    setStageDraftAnswers((prev) => ({
      ...prev,
      [currentStageKey]: {
        ...(prev[currentStageKey] || {}),
        [questionIdx]: nextVal,
      },
    }));
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || checked) return;
    if (!canSubmitQuestion(currentQuestion, currentAnswer, subjectModule)) return;

    const result = gradeQuestion(currentQuestion, currentAnswer, subjectModule);
    setStageRecordsMap((prev) => ({
      ...prev,
      [currentStageKey]: {
        ...(prev[currentStageKey] || {}),
        [questionIdx]: {
          question: currentQuestion,
          questionIndex: questionIdx,
          userAnswer: currentAnswer,
          gradeResult: result,
        },
      },
    }));
  };

  const finalizeCurrentStage = (recordsOverride = null) => {
    const recs = recordsOverride || currentStageRecords;
    const correctCount = Object.values(recs).filter((r) => r?.gradeResult?.isCorrect).length;
    const totalCount = questions.length;
    const percent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;
    const stageScoreEntry = { correct: correctCount, total: totalCount, percent };

    setStageScoreMap((prev) => ({
      ...prev,
      [currentStageKey]: stageScoreEntry,
    }));

    if (percent >= passThreshold) {
      onMarkStageCompleted?.(currentStage.id, stageScoreEntry);
    }
    setShowTheoryPeek(false);
    setPhase('stage_result');
  };

  const handleNextQuestion = () => {
    if (questionIdx + 1 < questions.length) {
      setQuestionIdx(questionIdx + 1);
    } else {
      finalizeCurrentStage();
    }
  };

  const handleGoToQuestion = (targetIdx) => {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    setQuestionIdx(targetIdx);
  };

  const handleProceedNextStage = () => {
    if (stageIdx + 1 < stages.length) {
      enterStage(stageIdx + 1, 'theory');
    } else {
      setReviewConfig(null);
      setPhase('completed');
    }
  };

  const handleRestartAll = () => {
    onResetAllProgress?.();
    setStageDraftAnswers({});
    setStageRecordsMap({});
    setStageScoreMap({});
    setReviewConfig(null);
    enterStage(0, 'theory');
  };

  // Build review items for current stage
  const currentStageReviewItems = useMemo(() => {
    if (!currentStage) return [];
    const recs = stageRecordsMap[currentStageKey] || {};
    return questions.map((q, qIdx) => {
      const rec = recs[qIdx];
      if (rec) {
        return {
          id: `${currentStageKey}_${q.id || qIdx}`,
          question: q,
          questionIndex: qIdx,
          totalInGroup: questions.length,
          stageLabel: `Trạm ${stageIdx + 1}: ${currentStage.title || ''}`.trim(),
          shortLabel: `${qIdx + 1}`,
          userAnswer: rec.userAnswer,
          gradeResult: rec.gradeResult,
          isUnanswered: false,
        };
      }
      return {
        id: `${currentStageKey}_${q.id || qIdx}`,
        question: q,
        questionIndex: qIdx,
        totalInGroup: questions.length,
        stageLabel: `Trạm ${stageIdx + 1}: ${currentStage.title || ''}`.trim(),
        shortLabel: `${qIdx + 1}`,
        userAnswer: null,
        gradeResult: gradeQuestion(q, null, subjectModule),
        isUnanswered: true,
      };
    });
  }, [currentStage, currentStageKey, questions, stageRecordsMap, stageIdx, subjectModule]);

  // Build review items across ALL stages for final completion screen
  const allStagesReviewItems = useMemo(() => {
    const items = [];
    stages.forEach((st, sIdx) => {
      const sKey = getStageKey(st, sIdx);
      const recs = stageRecordsMap[sKey] || {};
      const stQuestions = st?.questions || [];
      stQuestions.forEach((q, qIdx) => {
        const rec = recs[qIdx];
        if (rec) {
          items.push({
            id: `${sKey}_${q.id || qIdx}`,
            question: q,
            questionIndex: qIdx,
            totalInGroup: stQuestions.length,
            stageLabel: `Trạm ${sIdx + 1}${st.title ? ` · ${st.title}` : ''}`,
            shortLabel: `T${sIdx + 1}.${qIdx + 1}`,
            userAnswer: rec.userAnswer,
            gradeResult: rec.gradeResult,
            isUnanswered: false,
          });
        } else {
          items.push({
            id: `${sKey}_${q.id || qIdx}`,
            question: q,
            questionIndex: qIdx,
            totalInGroup: stQuestions.length,
            stageLabel: `Trạm ${sIdx + 1}${st.title ? ` · ${st.title}` : ''}`,
            shortLabel: `T${sIdx + 1}.${qIdx + 1}`,
            userAnswer: null,
            gradeResult: gradeQuestion(q, null, subjectModule),
            isUnanswered: true,
          });
        }
      });
    });
    return items;
  }, [stages, stageRecordsMap, subjectModule]);

  if (!stages.length) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className={isLightMode ? 'text-slate-600' : 'text-slate-300'}>
          Chưa có trạm học nào trong dữ liệu bài học này.
        </p>
        <button
          type="button"
          onClick={onBackToTheory}
          className="mt-4 px-5 py-2.5 rounded-xl bg-indigo-600 text-white font-bold border-none cursor-pointer"
        >
          Quay lại lý thuyết
        </button>
      </div>
    );
  }

  // Final Lesson Completion Screen + Full Multi-Stage Review
  if (phase === 'completed') {
    let totalCorrect = 0;
    let totalQs = 0;
    stages.forEach((stage, idx) => {
      const sKey = getStageKey(stage, idx);
      const qCount = Array.isArray(stage?.questions) ? stage.questions.length : 0;
      totalQs += qCount;
      const sessionScore = stageScoreMap[sKey];
      const savedScore = persistedStageScores?.[stage?.id];
      if (sessionScore) {
        totalCorrect += Math.min(qCount, Number(sessionScore.correct) || 0);
      } else if (savedScore) {
        totalCorrect += Math.min(qCount, Number(savedScore.correct) || 0);
      } else if (stage?.id && completedStageIds.includes(stage.id) && qCount > 0) {
        // Legacy completed stage without detailed score stored
        totalCorrect += Math.round((qCount * (stage.pass_threshold ?? 80)) / 100);
      }
    });
    const overallScore = totalQs > 0 ? Math.round((totalCorrect / totalQs) * 100) : 100;
    const allWrongCount = allStagesReviewItems.filter((it) => !it.gradeResult?.isCorrect).length;
    const isReviewingAll = reviewConfig?.scope === 'all';

    return (
      <div className="w-full min-h-full flex flex-col">
        {isReviewingAll && (
          <LearningReviewView
            items={allStagesReviewItems}
            initialFilter={reviewConfig.filter}
            title="Xem lại bài học"
            backLabel="Kết quả"
            onClose={() => setReviewConfig(null)}
            isLightMode={isLightMode}
            onToggleTheme={onToggleTheme}
          />
        )}

        {/* Keep SessionResult mounted while reviewing so saving only runs once */}
        <div className={isReviewingAll ? 'hidden' : 'w-full'}>
          <SessionResult
            score={overallScore}
            practiceId={learningId}
            practiceType="Quiz"
            practiceName={learningTitle}
            practiceMode="learn"
            availableModes={availableModes}
            backText="Danh sách bài học"
            restartText="Học lại từ đầu"
            resultMessage={`Bạn đã hoàn thành tất cả ${stages.length} trạm kiến thức!${
              totalQs > 0 ? ` Đạt ${totalCorrect}/${totalQs} câu chính xác.` : ''
            }`}
            onBack={onHome}
            onRestart={handleRestartAll}
            extraActions={
              allStagesReviewItems.length > 0 ? (
                <>
                  <Button
                    size="large"
                    icon={<ClipboardCheck size={16} />}
                    onClick={() => setReviewConfig({ scope: 'all', filter: 'all' })}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    Xem lại bài làm
                  </Button>
                  {allWrongCount > 0 && (
                    <Button
                      size="large"
                      danger
                      icon={<AlertTriangle size={16} />}
                      onClick={() => setReviewConfig({ scope: 'all', filter: 'wrong' })}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      Xem {allWrongCount} câu sai
                    </Button>
                  )}
                </>
              ) : null
            }
          />
        </div>
      </div>
    );
  }

  // Stage-level interactive review overlay (from stage_result)
  if (phase === 'stage_result' && reviewConfig?.scope === 'stage') {
    return (
      <LearningReviewView
        items={currentStageReviewItems}
        initialFilter={reviewConfig.filter}
        initialIndex={reviewConfig.index || 0}
        title={`Xem lại Trạm ${stageIdx + 1}`}
        backLabel={`Trạm ${stageIdx + 1}`}
        onClose={() => setReviewConfig(null)}
        isLightMode={isLightMode}
        onToggleTheme={onToggleTheme}
      />
    );
  }

  const stageTotalCount = questions.length;
  const stagePercent =
    stageTotalCount > 0 ? Math.round((stageCorrectCount / stageTotalCount) * 100) : 100;
  const stagePassed = stagePercent >= passThreshold;
  const stageWrongCount = currentStageReviewItems.filter((it) => !it.gradeResult?.isCorrect).length;

  const isWideQuestion =
    phase === 'questions' &&
    (currentQuestion?.type === 'reading_comprehension' ||
      currentQuestion?.type === 'reading_cloze' ||
      currentQuestion?.type === 'sentence_order');

  const questionProgressPercent =
    questions.length > 0 ? Math.round((stageAnsweredCount / questions.length) * 100) : 0;

  const isLastQuestionInStage = questionIdx >= questions.length - 1;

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
        {/* Row 1: Back + Context + Theory Toggle + Theme */}
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-2.5 sm:px-4 h-11 flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {onHome && (
              <button
                type="button"
                onClick={onHome}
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

            <div className="min-w-0 flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-extrabold text-indigo-600 dark:text-cyan-400 shrink-0 tabular-nums">
                Trạm {stageIdx + 1}/{stages.length}
              </span>
              {phase === 'questions' && questions.length > 0 && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-md tabular-nums ${
                    isLightMode
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  Câu {questionIdx + 1}/{questions.length}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <SubjectToolbarButton isLightMode={isLightMode} compact />

            {phase === 'questions' && theoryPages.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowTheoryPeek(true)}
                className={`h-8 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  showTheoryPeek
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : isLightMode
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-indigo-950/70 border-indigo-500/40 text-cyan-300'
                }`}
              >
                <Eye size={13} />
                <span>Lý thuyết</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onBackToTheory}
                className={`h-8 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 cursor-pointer ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-700'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                <BookOpen size={13} />
                <span>Tổng quan</span>
              </button>
            )}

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

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-slate-900 border-cyan-500/40 text-yellow-300'
                }`}
              >
                {isLightMode ? <Moon size={14} /> : <Sun size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Horizontal Stage Chips (ALL UNLOCKED & CLICKABLE) */}
        {stages.length > 1 && (
          <div
            ref={stageStripRef}
            className={`${
              isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto px-2.5 sm:px-4 h-9 flex items-center gap-1.5 overflow-x-auto border-t ${
              isLightMode ? 'border-slate-100' : 'border-slate-800/80'
            }`}
            style={{ scrollbarWidth: 'none' }}
          >
            {stages.map((st, idx) => {
              const isCompleted = completedStageIds.includes(st.id);
              const isCurrent = idx === stageIdx;

              let pillClass = isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200';

              if (isCurrent) {
                pillClass = 'bg-indigo-600 border-indigo-600 text-white font-bold';
              } else if (isCompleted) {
                pillClass = isLightMode
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold'
                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 font-semibold';
              }

              return (
                <button
                  key={st.id || idx}
                  type="button"
                  data-active={isCurrent ? 'true' : 'false'}
                  onClick={() => enterStage(idx, 'theory')}
                  className={`shrink-0 h-6 px-2.5 rounded-full border text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer ${pillClass}`}
                >
                  {isCompleted && (
                    <CheckCircle2
                      size={11}
                      className={isCurrent ? 'text-emerald-300' : 'text-emerald-500'}
                    />
                  )}
                  <span>Trạm {idx + 1}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Thin Progress Line during Questions */}
        {phase === 'questions' && (
          <div className="w-full h-1 bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${questionProgressPercent}%` }}
            />
          </div>
        )}
      </div>

      {/* MAIN CONTENT (flat edge-to-edge on mobile, clean cards on desktop) */}
      <div
        className={`flex-1 w-full ${
          isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
        } mx-auto px-0 sm:px-4 py-0 sm:py-4`}
      >
        {/* PHASE 1: STAGE THEORY */}
        {phase === 'theory' && currentStage && (
          <div
            className={`px-3 py-3.5 sm:p-6 sm:rounded-2xl sm:border flex flex-col gap-3 sm:gap-4 ${
              isLightMode
                ? 'bg-white sm:border-slate-200 sm:shadow-xs'
                : 'bg-[#08102d] sm:border-slate-800'
            }`}
          >
            <div className="flex flex-col gap-0.5 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
              <h2
                className={`text-base sm:text-xl font-extrabold m-0 leading-snug ${
                  isLightMode ? 'text-slate-900' : 'text-white'
                }`}
              >
                {currentStage.title}
              </h2>
              {currentStage.goal && (
                <p
                  className={`text-xs sm:text-sm m-0 ${
                    isLightMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {currentStage.goal}
                </p>
              )}
            </div>

            {hasMultipleTheoryPages && (
              <div className="flex items-center gap-1.5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
                {theoryPages.map((pg, pIdx) => {
                  const isActive = pIdx === theoryPageIdx;
                  const isVisited = pIdx < theoryPageIdx;
                  return (
                    <button
                      key={pg.id || pIdx}
                      type="button"
                      onClick={() => setTheoryPageIdx(pIdx)}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : isVisited
                          ? isLightMode
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                          : isLightMode
                          ? 'bg-slate-50 border-slate-200 text-slate-600'
                          : 'bg-slate-900 border-slate-700 text-slate-400'
                      }`}
                    >
                      Trang {pIdx + 1}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTheoryPage && (activeTheoryPage.title || activeTheoryPage.subtitle) && (
              <div className="flex flex-col gap-0.5">
                {activeTheoryPage.title && (
                  <h3
                    className={`text-sm sm:text-base font-extrabold m-0 ${
                      isLightMode ? 'text-indigo-700' : 'text-cyan-300'
                    }`}
                  >
                    {activeTheoryPage.title}
                  </h3>
                )}
                {activeTheoryPage.subtitle && (
                  <p
                    className={`text-xs sm:text-sm m-0 ${
                      isLightMode ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {activeTheoryPage.subtitle}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:gap-3">
              {(activeTheoryPage?.blocks || []).map((block, bIdx) => (
                <TheoryBlockRenderer
                  key={`${currentStageKey}-${activeTheoryPage?.id || theoryPageIdx}-${bIdx}`}
                  block={block}
                  isLightMode={isLightMode}
                />
              ))}
            </div>
          </div>
        )}

        {/* PHASE 2: STAGE QUESTIONS */}
        {phase === 'questions' && currentStage && currentQuestion && (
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
            mobileStickyTopClass={stages.length > 1 ? 'top-[86px]' : 'top-[49px]'}
          />
        )}

        {/* PHASE 3: STAGE RESULT */}
        {phase === 'stage_result' && currentStage && (
          <div
            className={`px-3.5 py-5 sm:p-7 sm:rounded-2xl sm:border flex flex-col gap-4 ${
              isLightMode
                ? 'bg-white sm:border-slate-200 sm:shadow-xs'
                : 'bg-[#08102d] sm:border-slate-800'
            }`}
          >
            <div className="text-center flex flex-col items-center gap-2">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  stagePassed
                    ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400'
                    : 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400'
                }`}
              >
                {stagePassed ? <Trophy size={26} /> : <AlertCircle size={26} />}
              </div>

              <h2
                className={`text-lg sm:text-2xl font-extrabold m-0 ${
                  isLightMode ? 'text-slate-900' : 'text-white'
                }`}
              >
                {stagePassed
                  ? `Hoàn thành Trạm ${stageIdx + 1}!`
                  : `Chưa đạt mốc Trạm ${stageIdx + 1}`}
              </h2>

              <div className="flex items-center gap-2 text-sm font-bold">
                <span
                  className={
                    stagePassed
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }
                >
                  Đúng {stageCorrectCount}/{stageTotalCount} ({stagePercent}%)
                </span>
                <span className="text-slate-400">·</span>
                <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
                  Mốc ≥ {passThreshold}%
                </span>
              </div>
            </div>

            {/* Compact Question Status Strip for Stage */}
            {currentStageReviewItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 py-1">
                {currentStageReviewItems.map((it, idx) => (
                  <button
                    key={it.id || idx}
                    type="button"
                    onClick={() => setReviewConfig({ scope: 'stage', filter: 'all', index: idx })}
                    className={`min-w-[30px] h-7 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
                      it.gradeResult?.isCorrect
                        ? isLightMode
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                          : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                        : isLightMode
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            )}

            {/* Primary & Secondary Actions */}
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleProceedNextStage}
                className={`h-10 sm:h-11 px-5 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                  stagePassed
                    ? 'bg-indigo-600 active:bg-indigo-700 text-white shadow-sm border-none'
                    : isLightMode
                    ? 'bg-white border border-slate-300 text-slate-700'
                    : 'bg-slate-900 border border-slate-700 text-slate-200'
                }`}
              >
                <span>
                  {stageIdx + 1 < stages.length
                    ? `Sang Trạm ${stageIdx + 2}`
                    : 'Hoàn thành bài học'}
                </span>
                <ArrowRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => handleStartStageQuestions({ resetStage: true })}
                className={`h-10 sm:h-11 px-5 rounded-xl border font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                  stagePassed
                    ? isLightMode
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-slate-900 border-slate-700 text-slate-200'
                    : 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                }`}
              >
                <RotateCcw size={14} />
                <span>Làm lại Trạm {stageIdx + 1}</span>
              </button>

              {currentStageReviewItems.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setReviewConfig({
                      scope: 'stage',
                      filter: stageWrongCount > 0 ? 'wrong' : 'all',
                    })
                  }
                  className={`h-10 sm:h-11 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                    stageWrongCount > 0
                      ? isLightMode
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
                      : isLightMode
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-indigo-950/50 border-indigo-500/40 text-cyan-300'
                  }`}
                >
                  <ClipboardCheck size={15} />
                  <span>
                    {stageWrongCount > 0
                      ? `Xem lại bài làm (${stageWrongCount} sai)`
                      : 'Xem lại bài làm'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => enterStage(stageIdx, 'theory')}
                className={`h-10 sm:h-11 px-4 rounded-xl border font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                <BookOpen size={14} />
                <span>Lý thuyết</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ON-DEMAND THEORY PEEK DRAWER (keeps scroll position & question intact) */}
      <Drawer
        open={showTheoryPeek && phase === 'questions' && theoryPages.length > 0}
        onClose={() => setShowTheoryPeek(false)}
        placement={isMobile ? 'bottom' : 'right'}
        height={isMobile ? '78vh' : undefined}
        width={isMobile ? undefined : 520}
        zIndex={1050}
        closable={false}
        styles={{
          body: {
            padding: 0,
            backgroundColor: isLightMode ? '#ffffff' : '#08102d',
            color: isLightMode ? '#1e293b' : '#f1f5f9',
          },
        }}
      >
        <div className="h-full flex flex-col">
          <div
            className={`px-3.5 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
              isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs sm:text-sm font-extrabold text-indigo-600 dark:text-cyan-300 truncate">
                Lý thuyết Trạm {stageIdx + 1}
              </span>
              {hasMultipleTheoryPages && (
                <div className="flex items-center gap-1 shrink-0">
                  {theoryPages.map((pg, pIdx) => (
                    <button
                      key={pg.id || pIdx}
                      type="button"
                      onClick={() => setPeekPageIdx(pIdx)}
                      className={`w-6 h-6 rounded-md text-xs font-bold border cursor-pointer ${
                        peekPageIdx === pIdx
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : isLightMode
                          ? 'bg-slate-50 border-slate-200 text-slate-600'
                          : 'bg-slate-900 border-slate-700 text-slate-300'
                      }`}
                    >
                      {pIdx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowTheoryPeek(false)}
              aria-label="Đóng lý thuyết"
              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer shrink-0 ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-600'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <X size={15} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-3">
            {activePeekPage?.title && (
              <div className="text-sm sm:text-base font-extrabold text-indigo-700 dark:text-cyan-200">
                {activePeekPage.title}
              </div>
            )}
            {(activePeekPage?.blocks || []).map((block, bIdx) => (
              <TheoryBlockRenderer key={bIdx} block={block} isLightMode={isLightMode} />
            ))}
          </div>
        </div>
      </Drawer>

      {/* COMPACT STICKY BOTTOM ACTION BAR */}
      {(phase === 'theory' || phase === 'questions') && currentStage && (
        <div
          className={`sticky bottom-0 z-20 border-t px-2.5 sm:px-4 py-2 transition-colors ${
            isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
          }`}
        >
          <div
            className={`${
              isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto flex items-center justify-between gap-2`}
          >
            {phase === 'theory' ? (
              <>
                {hasMultipleTheoryPages && theoryPageIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTheoryPageIdx((prev) => Math.max(0, prev - 1))}
                    className={`h-10 sm:h-11 px-3.5 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm flex items-center gap-1 cursor-pointer shrink-0 ${
                      isLightMode
                        ? 'bg-white border-slate-200 text-slate-700'
                        : 'bg-slate-900 border-slate-700 text-slate-200'
                    }`}
                  >
                    <ArrowLeft size={15} />
                    <span>Trước</span>
                  </button>
                ) : null}

                {!isLastTheoryPage ? (
                  <button
                    type="button"
                    onClick={() =>
                      setTheoryPageIdx((prev) => Math.min(theoryPages.length - 1, prev + 1))
                    }
                    className="flex-1 sm:flex-none sm:ml-auto h-10 sm:h-11 px-5 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
                  >
                    <span>
                      Tiếp ({theoryPageIdx + 2}/{theoryPages.length})
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartStageQuestions({ resetStage: false })}
                    className="flex-1 sm:flex-none sm:ml-auto h-10 sm:h-11 px-5 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
                  >
                    <span>Làm câu hỏi ({questions.length} câu)</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              </>
            ) : (
              <>
                {/* Prev Question in Stage */}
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

                {/* Primary Check / Next */}
                {!checked ? (
                  <button
                    type="button"
                    disabled={!canSubmitQuestion(currentQuestion, currentAnswer, subjectModule)}
                    onClick={handleCheckAnswer}
                    className="flex-1 sm:flex-none sm:min-w-[180px] h-10 sm:h-11 px-5 rounded-xl bg-indigo-600 active:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm shadow-sm cursor-pointer border-none"
                  >
                    Kiểm tra đáp án
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="flex-1 sm:flex-none sm:min-w-[180px] h-10 sm:h-11 px-5 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
                  >
                    <span>
                      {!isLastQuestionInStage
                        ? 'Câu tiếp theo'
                        : `Kết quả Trạm ${stageIdx + 1}`}
                    </span>
                    <ArrowRight size={15} />
                  </button>
                )}

                {/* Right Skip/Next when unchecked */}
                {!checked &&
                  (!isLastQuestionInStage ? (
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
                  ) : stageAnsweredCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => finalizeCurrentStage()}
                      className={`h-10 sm:h-11 px-3 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                        isLightMode
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                          : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                      }`}
                    >
                      <Trophy size={14} />
                      <span>Kết quả</span>
                    </button>
                  ) : (
                    <div className="w-10 sm:w-20 shrink-0" />
                  ))}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LearnStageRunner;
