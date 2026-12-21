import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  BookOpen,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  RotateCcw,
  Trophy,
  AlertCircle,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import TheoryBlockRenderer, { InlineFormattedText } from './TheoryBlockRenderer';
import LearnQuestionCard from './LearnQuestionCard';
import SessionResult from '@/shared/components/practice/SessionResult';
import {
  canSubmitLearnQuestion,
  gradeLearnQuestion,
} from '@/features/practice/quizzes/utils/learnUtils';

const LearnStageRunner = ({
  quizId,
  quizTitle,
  availableModes = null,
  stages = [],
  completedStageIds = [],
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
  const initialStageIndex = useMemo(() => {
    const idx = stages.findIndex((s) => !completedStageIds.includes(s.id));
    return idx >= 0 ? idx : 0;
  }, []);

  const topAnchorRef = useRef(null);
  const [stageIdx, setStageIdx] = useState(initialStageIndex);
  // phase: 'theory' | 'questions' | 'stage_result' | 'completed'
  const [phase, setPhase] = useState('theory');
  const [theoryPageIdx, setTheoryPageIdx] = useState(0);
  const [peekPageIdx, setPeekPageIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState(null);
  const [checked, setChecked] = useState(false);
  const [currentGrade, setCurrentGrade] = useState(null);
  const [stageRecords, setStageRecords] = useState([]);
  const [stageScoreMap, setStageScoreMap] = useState({});
  const [showTheoryPeek, setShowTheoryPeek] = useState(false);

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

  const highestUnlockedIdx = useMemo(() => {
    let unlocked = 0;
    for (let i = 0; i < stages.length; i += 1) {
      if (completedStageIds.includes(stages[i].id)) {
        unlocked = Math.min(i + 1, stages.length - 1);
      } else {
        break;
      }
    }
    return unlocked;
  }, [stages, completedStageIds]);

  const enterStage = (idx, nextPhase = 'theory') => {
    setStageIdx(idx);
    setPhase(nextPhase);
    setTheoryPageIdx(0);
    setPeekPageIdx(0);
    setQuestionIdx(0);
    setCurrentAnswer(null);
    setChecked(false);
    setCurrentGrade(null);
    setStageRecords([]);
    setShowTheoryPeek(false);
  };

  const handleStartStageQuestions = () => {
    if (!questions.length) {
      onMarkStageCompleted?.(currentStage.id);
      if (stageIdx + 1 < stages.length) {
        enterStage(stageIdx + 1, 'theory');
      } else {
        setPhase('completed');
      }
      return;
    }
    setPhase('questions');
    setQuestionIdx(0);
    setCurrentAnswer(null);
    setChecked(false);
    setCurrentGrade(null);
    setStageRecords([]);
    setShowTheoryPeek(false);
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || checked) return;
    if (!canSubmitLearnQuestion(currentQuestion, currentAnswer)) return;

    const result = gradeLearnQuestion(currentQuestion, currentAnswer);
    setCurrentGrade(result);
    setChecked(true);
    setStageRecords((prev) => [...prev, { question: currentQuestion, gradeResult: result }]);
  };

  const handleNextQuestion = () => {
    if (questionIdx + 1 < questions.length) {
      setQuestionIdx((prev) => prev + 1);
      setCurrentAnswer(null);
      setChecked(false);
      setCurrentGrade(null);
    } else {
      const correctCount = stageRecords.filter((r) => r.gradeResult.isCorrect).length;
      const totalCount = questions.length;
      const percent = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;

      setStageScoreMap((prev) => ({
        ...prev,
        [currentStage.id]: { correct: correctCount, total: totalCount, percent },
      }));

      if (percent >= passThreshold) {
        onMarkStageCompleted?.(currentStage.id);
      }
      setPhase('stage_result');
    }
  };

  const handleProceedNextStage = () => {
    if (stageIdx + 1 < stages.length) {
      enterStage(stageIdx + 1, 'theory');
    } else {
      setPhase('completed');
    }
  };

  const handleRestartAll = () => {
    onResetAllProgress?.();
    setStageScoreMap({});
    enterStage(0, 'theory');
  };

  if (!stages.length) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <p className={isLightMode ? 'text-slate-600' : 'text-slate-300'}>
          Chưa có trạm học nào trong dữ liệu bài tập này.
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

  // Final Lesson Completion Screen
  if (phase === 'completed') {
    const scoreEntries = Object.values(stageScoreMap);
    const totalCorrect = scoreEntries.reduce((s, r) => s + r.correct, 0);
    const totalQs = scoreEntries.reduce((s, r) => s + r.total, 0);
    const overallScore = totalQs > 0 ? Math.round((totalCorrect / totalQs) * 100) : 100;

    return (
      <div className="w-full py-6">
        <SessionResult
          score={overallScore}
          practiceId={quizId}
          practiceType="Quiz"
          practiceName={quizTitle}
          practiceMode="learn"
          availableModes={availableModes}
          backText="Danh sách bài tập"
          restartText="Học lại từ đầu"
          resultMessage={`Bạn đã hoàn thành tất cả ${stages.length} trạm kiến thức!${
            totalQs > 0 ? ` Đạt ${totalCorrect}/${totalQs} câu chính xác.` : ''
          }`}
          onBack={onHome}
          onRestart={handleRestartAll}
        />
      </div>
    );
  }

  const stageCorrectCount = stageRecords.filter((r) => r.gradeResult.isCorrect).length;
  const stageTotalCount = questions.length;
  const stagePercent =
    stageTotalCount > 0 ? Math.round((stageCorrectCount / stageTotalCount) * 100) : 100;
  const stagePassed = stagePercent >= passThreshold;
  const wrongStageRecords = stageRecords.filter((r) => !r.gradeResult.isCorrect);

  const isWideQuestion =
    phase === 'questions' &&
    (currentQuestion?.type === 'reading_comprehension' ||
      currentQuestion?.type === 'sentence_order');

  const questionProgressPercent =
    questions.length > 0
      ? Math.round(((questionIdx + (checked ? 1 : 0)) / questions.length) * 100)
      : 0;

  return (
    <div ref={topAnchorRef} className="w-full min-h-full flex flex-col">
      {/* SINGLE STICKY OPAQUE TOP BAR */}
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
          } mx-auto px-2.5 sm:px-4 h-[48px] flex items-center justify-between gap-2`}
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
              <span className="text-xs sm:text-sm font-extrabold text-indigo-600 dark:text-cyan-400 shrink-0">
                Trạm {stageIdx + 1}/{stages.length}
              </span>
              {phase === 'questions' && questions.length > 0 && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-md ${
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
            {phase === 'questions' && theoryPages.length > 0 ? (
              <button
                type="button"
                onClick={() => setShowTheoryPeek((prev) => !prev)}
                className={`h-8 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 cursor-pointer transition-colors ${
                  showTheoryPeek
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : isLightMode
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-indigo-950/70 border-indigo-500/40 text-cyan-300'
                }`}
              >
                {showTheoryPeek ? <EyeOff size={13} /> : <Eye size={13} />}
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

        {/* Row 2: Horizontal Stage Chips */}
        {stages.length > 1 && (
          <div
            className={`${
              isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto px-2.5 sm:px-4 h-[40px] flex items-center gap-1.5 overflow-x-auto border-t ${
              isLightMode ? 'border-slate-100' : 'border-slate-800/80'
            }`}
            style={{ scrollbarWidth: 'none' }}
          >
            {stages.map((st, idx) => {
              const isCompleted = completedStageIds.includes(st.id);
              const isCurrent = idx === stageIdx;
              const isUnlocked = idx <= highestUnlockedIdx || isCompleted || isCurrent;

              let pillClass = isLightMode
                ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed';

              if (isCurrent) {
                pillClass = 'bg-indigo-600 border-indigo-600 text-white font-bold cursor-pointer';
              } else if (isCompleted) {
                pillClass = isLightMode
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 font-semibold cursor-pointer'
                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer';
              } else if (isUnlocked) {
                pillClass = isLightMode
                  ? 'bg-white border-indigo-200 text-indigo-700 font-semibold cursor-pointer'
                  : 'bg-[#0c1642] border-cyan-500/40 text-cyan-200 font-semibold cursor-pointer';
              }

              return (
                <button
                  key={st.id || idx}
                  type="button"
                  disabled={!isUnlocked}
                  onClick={() => isUnlocked && enterStage(idx, 'theory')}
                  className={`shrink-0 h-7 px-2.5 rounded-full border text-xs inline-flex items-center gap-1 transition-all ${pillClass}`}
                >
                  {isCompleted ? (
                    <CheckCircle2
                      size={12}
                      className={isCurrent ? 'text-emerald-300' : 'text-emerald-500'}
                    />
                  ) : !isUnlocked ? (
                    <Lock size={11} />
                  ) : null}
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

      {/* MAIN CONTENT */}
      <div
        className={`flex-1 w-full ${
          isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
        } mx-auto px-3 sm:px-4 py-3 sm:py-5`}
      >
        {/* PHASE 1: STAGE THEORY */}
        {phase === 'theory' && currentStage && (
          <div
            className={`rounded-2xl border p-4 sm:p-7 flex flex-col gap-4 ${
              isLightMode
                ? 'bg-white border-slate-200 shadow-xs'
                : 'bg-[#08102d] border-slate-800'
            }`}
          >
            <div className="flex flex-col gap-1 pb-3 border-b border-slate-200/70 dark:border-slate-800">
              <h2
                className={`text-lg sm:text-xl font-extrabold m-0 leading-snug ${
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

            <div className="flex flex-col gap-3.5">
              {(activeTheoryPage?.blocks || []).map((block, bIdx) => (
                <TheoryBlockRenderer
                  key={`${currentStage.id || stageIdx}-${activeTheoryPage?.id || theoryPageIdx}-${bIdx}`}
                  block={block}
                  isLightMode={isLightMode}
                />
              ))}
            </div>
          </div>
        )}

        {/* PHASE 2: STAGE QUESTIONS */}
        {phase === 'questions' && currentStage && currentQuestion && (
          <div className="flex flex-col gap-3">
            {/* On-demand Collapsible Theory Peek */}
            {showTheoryPeek && theoryPages.length > 0 && (
              <div
                className={`rounded-2xl border p-4 flex flex-col gap-3 ${
                  isLightMode
                    ? 'bg-indigo-50 border-indigo-200'
                    : 'bg-[#0b153c] border-indigo-700/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-cyan-300">
                    Lý thuyết Trạm {stageIdx + 1}
                  </span>
                  {hasMultipleTheoryPages && (
                    <div className="flex items-center gap-1">
                      {theoryPages.map((pg, pIdx) => (
                        <button
                          key={pg.id || pIdx}
                          type="button"
                          onClick={() => setPeekPageIdx(pIdx)}
                          className={`px-2 py-0.5 rounded-md text-xs font-bold border cursor-pointer ${
                            peekPageIdx === pIdx
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : isLightMode
                              ? 'bg-white border-slate-200 text-slate-600'
                              : 'bg-slate-900 border-slate-700 text-slate-300'
                          }`}
                        >
                          {pIdx + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {activePeekPage?.title && (
                  <div className="text-sm font-bold text-indigo-800 dark:text-cyan-200">
                    {activePeekPage.title}
                  </div>
                )}
                {(activePeekPage?.blocks || []).map((block, bIdx) => (
                  <TheoryBlockRenderer key={bIdx} block={block} isLightMode={isLightMode} />
                ))}
              </div>
            )}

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
          </div>
        )}

        {/* PHASE 3: MASTERY GATE (STAGE RESULT) */}
        {phase === 'stage_result' && currentStage && (
          <div
            className={`rounded-2xl border p-5 sm:p-8 flex flex-col gap-5 ${
              isLightMode
                ? 'bg-white border-slate-200 shadow-xs'
                : 'bg-[#08102d] border-slate-800'
            }`}
          >
            <div className="text-center flex flex-col items-center gap-2.5">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center ${
                  stagePassed
                    ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400'
                    : 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400'
                }`}
              >
                {stagePassed ? <Trophy size={30} /> : <AlertCircle size={30} />}
              </div>

              <h2
                className={`text-xl sm:text-2xl font-extrabold m-0 ${
                  isLightMode ? 'text-slate-900' : 'text-white'
                }`}
              >
                {stagePassed
                  ? `Hoàn thành Trạm ${stageIdx + 1}!`
                  : `Chưa đạt mốc Trạm ${stageIdx + 1}`}
              </h2>

              <div className="flex items-center gap-2 text-sm sm:text-base font-bold">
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
                  Cần ≥ {passThreshold}%
                </span>
              </div>
            </div>

            {wrongStageRecords.length > 0 && (
              <div className="flex flex-col gap-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-rose-500">
                  Câu cần xem lại ({wrongStageRecords.length})
                </div>
                {wrongStageRecords.map((rec, idx) => (
                  <div
                    key={rec.question.id || idx}
                    className={`p-3.5 rounded-xl border text-sm flex flex-col gap-1.5 ${
                      isLightMode
                        ? 'bg-rose-50/70 border-rose-200 text-slate-800'
                        : 'bg-rose-950/25 border-rose-900/60 text-slate-200'
                    }`}
                  >
                    <div className="font-semibold leading-relaxed">
                      <InlineFormattedText
                        content={rec.question.prompt || rec.question.instruction || 'Câu hỏi'}
                        isLightMode={isLightMode}
                        tone="rose"
                      />
                    </div>
                    {rec.gradeResult?.correctDisplay && (
                      <div className="text-emerald-700 dark:text-emerald-300 font-bold text-xs sm:text-sm">
                        Đáp án: {rec.gradeResult.correctDisplay}
                      </div>
                    )}
                    {rec.question.explanation && (
                      <div className="text-xs sm:text-sm leading-relaxed opacity-90">
                        <InlineFormattedText
                          content={rec.question.explanation}
                          isLightMode={isLightMode}
                          tone="indigo"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
              {stagePassed && (
                <button
                  type="button"
                  onClick={handleProceedNextStage}
                  className="h-11 px-6 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none"
                >
                  <span>
                    {stageIdx + 1 < stages.length
                      ? `Sang Trạm ${stageIdx + 2}`
                      : 'Hoàn thành bài học'}
                  </span>
                  <ArrowRight size={16} />
                </button>
              )}

              <button
                type="button"
                onClick={handleStartStageQuestions}
                className={`h-11 px-5 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                  stagePassed
                    ? isLightMode
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : 'bg-slate-900 border-slate-700 text-slate-200'
                    : 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                }`}
              >
                <RotateCcw size={15} />
                <span>Làm lại Trạm {stageIdx + 1}</span>
              </button>

              <button
                type="button"
                onClick={() => enterStage(stageIdx, 'theory')}
                className={`h-11 px-5 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700'
                    : 'bg-slate-900 border-slate-700 text-slate-200'
                }`}
              >
                <BookOpen size={15} />
                <span>Xem lại lý thuyết</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* STICKY BOTTOM ACTION BAR (thumb-friendly on mobile) */}
      {(phase === 'theory' || phase === 'questions') && currentStage && (
        <div
          className={`sticky bottom-0 z-20 border-t px-3 sm:px-4 py-2.5 transition-colors ${
            isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
          }`}
        >
          <div
            className={`${
              isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto flex items-center justify-between gap-2.5`}
          >
            {phase === 'theory' ? (
              <>
                {hasMultipleTheoryPages && theoryPageIdx > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTheoryPageIdx((prev) => Math.max(0, prev - 1))}
                    className={`h-11 px-4 rounded-xl border font-bold text-sm flex items-center gap-1.5 cursor-pointer shrink-0 ${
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
                    className="flex-1 sm:flex-none sm:ml-auto h-11 px-6 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none"
                  >
                    <span>Tiếp ({theoryPageIdx + 2}/{theoryPages.length})</span>
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartStageQuestions}
                    className="flex-1 sm:flex-none sm:ml-auto h-11 px-6 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none"
                  >
                    <span>Làm câu hỏi ({questions.length} câu)</span>
                    <ArrowRight size={16} />
                  </button>
                )}
              </>
            ) : !checked ? (
              <button
                type="button"
                disabled={!canSubmitLearnQuestion(currentQuestion, currentAnswer)}
                onClick={handleCheckAnswer}
                className="w-full sm:w-auto sm:ml-auto h-11 px-7 rounded-xl bg-indigo-600 active:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm shadow-sm cursor-pointer border-none"
              >
                Kiểm tra đáp án
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="w-full sm:w-auto sm:ml-auto h-11 px-7 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span>
                  {questionIdx + 1 < questions.length
                    ? 'Câu tiếp theo'
                    : `Xem kết quả Trạm ${stageIdx + 1}`}
                </span>
                <ArrowRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LearnStageRunner;
