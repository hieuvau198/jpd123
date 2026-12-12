import React, { useState, useMemo } from 'react';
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
  Target,
  Sparkles,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import TheoryBlockRenderer from './TheoryBlockRenderer';
import LearnQuestionCard from './LearnQuestionCard';
import SessionResult from '@/shared/components/practice/SessionResult';
import {
  canSubmitLearnQuestion,
  gradeLearnQuestion,
} from '@/features/practice/quizzes/utils/learnUtils';

const LearnStageRunner = ({
  quizId,
  quizTitle,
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
  // Start at first uncompleted stage, or stage 0
  const initialStageIndex = useMemo(() => {
    const idx = stages.findIndex((s) => !completedStageIds.includes(s.id));
    return idx >= 0 ? idx : 0;
  }, []);

  const [stageIdx, setStageIdx] = useState(initialStageIndex);
  // phase: 'theory' | 'questions' | 'stage_result' | 'completed'
  const [phase, setPhase] = useState('theory');
  const [theoryPageIdx, setTheoryPageIdx] = useState(0);
  const [peekPageIdx, setPeekPageIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState(null);
  const [checked, setChecked] = useState(false);
  const [currentGrade, setCurrentGrade] = useState(null);
  const [stageRecords, setStageRecords] = useState([]); // [{ question, gradeResult }]
  const [stageScoreMap, setStageScoreMap] = useState({}); // { [stageId]: { correct, total } }
  const [showTheoryPeek, setShowTheoryPeek] = useState(false);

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
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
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
      <div className="w-full">
        <SessionResult
          score={overallScore}
          practiceId={quizId}
          practiceType="Quiz"
          practiceName={quizTitle}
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

  return (
    <div
      className={`${
        isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
      } mx-auto px-4 py-6 flex flex-col gap-6 transition-all`}
    >
      {/* Top Bar: Roadmap Stepper + Back to Theory */}
      <div
        className={`rounded-2xl border p-4 flex flex-col gap-3 ${
          isLightMode
            ? 'bg-white border-slate-200 shadow-2xs'
            : 'bg-[#08102d] border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-600 dark:text-cyan-400">
            <Sparkles size={16} />
            <span>
              Lộ trình học: Trạm {stageIdx + 1} / {stages.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onBackToTheory}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-400 hover:text-indigo-700'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-300'
              }`}
            >
              <BookOpen size={14} />
              <span>Lý thuyết</span>
            </button>
            {canFullscreen && onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-cyan-300 hover:border-cyan-400'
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
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                    : 'bg-slate-900 border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
                }`}
              >
                {isLightMode ? <Moon size={14} /> : <Sun size={14} />}
              </button>
            )}
            {onHome && (
              <button
                type="button"
                onClick={onHome}
                title="Thoát"
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <ArrowLeft size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Stage Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {stages.map((st, idx) => {
            const isCompleted = completedStageIds.includes(st.id);
            const isCurrent = idx === stageIdx;
            const isUnlocked = idx <= highestUnlockedIdx || isCompleted || isCurrent;

            let pillClass = isLightMode
              ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              : 'bg-slate-900/60 border-slate-800 text-slate-600 cursor-not-allowed';

            if (isCurrent) {
              pillClass =
                'bg-indigo-600 border-indigo-600 text-white font-bold shadow-sm cursor-pointer';
            } else if (isCompleted) {
              pillClass = isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold hover:bg-emerald-100 cursor-pointer'
                : 'bg-emerald-950/50 border-emerald-500/50 text-emerald-300 font-semibold hover:bg-emerald-900/50 cursor-pointer';
            } else if (isUnlocked) {
              pillClass = isLightMode
                ? 'bg-white border-indigo-300 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer'
                : 'bg-[#0c1642] border-cyan-500/40 text-cyan-200 font-semibold cursor-pointer';
            }

            return (
              <button
                key={st.id || idx}
                type="button"
                disabled={!isUnlocked}
                onClick={() => isUnlocked && enterStage(idx, 'theory')}
                className={`shrink-0 px-3.5 py-2 rounded-xl border text-xs sm:text-sm flex items-center gap-1.5 transition-all ${pillClass}`}
              >
                {isCompleted ? (
                  <CheckCircle2 size={14} className={isCurrent ? 'text-emerald-300' : 'text-emerald-500'} />
                ) : !isUnlocked ? (
                  <Lock size={13} />
                ) : null}
                <span>Trạm {idx + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PHASE 1: STAGE THEORY */}
      {phase === 'theory' && currentStage && (
        <div
          className={`rounded-2xl border p-6 sm:p-8 shadow-sm flex flex-col gap-5 ${
            isLightMode
              ? 'bg-white border-slate-200'
              : 'bg-[#08102d] border-slate-800'
          }`}
        >
          <div className="flex flex-col gap-2 pb-4 border-b border-slate-200/70 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-indigo-600 text-white">
                Giai đoạn {stageIdx + 1} / {stages.length}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                  isLightMode
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                }`}
              >
                <Target size={13} />
                Chốt trạm: ≥ {passThreshold}%
              </span>
            </div>

            <h2
              className={`text-xl sm:text-2xl font-extrabold m-0 mt-1 ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {currentStage.title}
            </h2>

            {currentStage.goal && (
              <p
                className={`text-sm sm:text-base m-0 ${
                  isLightMode ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                <strong>Mục tiêu:</strong> {currentStage.goal}
              </p>
            )}
          </div>

          {/* Multi-page theory stepper (shown only when stage has > 1 theory page) */}
          {hasMultipleTheoryPages && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {theoryPages.map((pg, pIdx) => {
                  const isActive = pIdx === theoryPageIdx;
                  const isVisited = pIdx < theoryPageIdx;
                  return (
                    <button
                      key={pg.id || pIdx}
                      type="button"
                      onClick={() => setTheoryPageIdx(pIdx)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                          : isVisited
                          ? isLightMode
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                          : isLightMode
                          ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      Trang {pIdx + 1}
                    </button>
                  );
                })}
              </div>
              <span
                className={`text-xs font-semibold ${
                  isLightMode ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Lý thuyết {theoryPageIdx + 1} / {theoryPages.length}
              </span>
            </div>
          )}

          {/* Optional page title / subtitle */}
          {activeTheoryPage && (activeTheoryPage.title || activeTheoryPage.subtitle) && (
            <div className="flex flex-col gap-1">
              {activeTheoryPage.title && (
                <h3
                  className={`text-base sm:text-lg font-extrabold m-0 ${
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

          <div className="flex flex-col gap-4">
            {(activeTheoryPage?.blocks || []).map((block, bIdx) => (
              <TheoryBlockRenderer key={bIdx} block={block} isLightMode={isLightMode} />
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              {hasMultipleTheoryPages && theoryPageIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setTheoryPageIdx((prev) => Math.max(0, prev - 1))}
                  className={`px-5 py-3 rounded-xl border font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer transition-all ${
                    isLightMode
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
                  }`}
                >
                  <ArrowLeft size={17} />
                  <span>Trang trước</span>
                </button>
              )}
            </div>

            {!isLastTheoryPage ? (
              <button
                type="button"
                onClick={() => setTheoryPageIdx((prev) => Math.min(theoryPages.length - 1, prev + 1))}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span>Kế tiếp ({theoryPageIdx + 2}/{theoryPages.length})</span>
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartStageQuestions}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-indigo-600 bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white font-extrabold text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span>Bắt đầu câu hỏi Trạm {stageIdx + 1} ({questions.length} câu)</span>
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 2: STAGE QUESTIONS */}
      {phase === 'questions' && currentStage && currentQuestion && (
        <div className="flex flex-col gap-4">
          {/* Progress Bar + Peek Theory Toggle */}
          <div
            className={`rounded-xl border p-4 flex flex-col gap-2.5 ${
              isLightMode
                ? 'bg-white border-slate-200'
                : 'bg-[#08102d] border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-sm sm:text-base truncate">
                {currentStage.title}
              </div>

              {theoryPages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTheoryPeek((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    showTheoryPeek
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : isLightMode
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                      : 'bg-indigo-950/60 border-indigo-500/40 text-cyan-300'
                  }`}
                >
                  {showTheoryPeek ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{showTheoryPeek ? 'Ẩn lý thuyết trạm' : 'Xem lại lý thuyết trạm'}</span>
                </button>
              )}
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                style={{
                  width: `${Math.round(((questionIdx + (checked ? 1 : 0)) / questions.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          {/* Collapsible Theory Peek */}
          {showTheoryPeek && theoryPages.length > 0 && (
            <div
              className={`rounded-2xl border p-5 flex flex-col gap-3 ${
                isLightMode
                  ? 'bg-indigo-50/40 border-indigo-200'
                  : 'bg-[#0b153c] border-indigo-700/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-cyan-300">
                  Lý thuyết cần nhớ — Trạm {stageIdx + 1}
                </div>
                {hasMultipleTheoryPages && (
                  <div className="flex items-center gap-1.5">
                    {theoryPages.map((pg, pIdx) => (
                      <button
                        key={pg.id || pIdx}
                        type="button"
                        onClick={() => setPeekPageIdx(pIdx)}
                        className={`px-2.5 py-1 rounded-md text-xs font-bold border cursor-pointer transition-all ${
                          peekPageIdx === pIdx
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : isLightMode
                            ? 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300'
                        }`}
                      >
                        Trang {pIdx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {activePeekPage?.title && (
                <div className="text-sm font-bold text-indigo-700 dark:text-cyan-200">
                  {activePeekPage.title}
                </div>
              )}
              {(activePeekPage?.blocks || []).map((block, bIdx) => (
                <TheoryBlockRenderer key={bIdx} block={block} isLightMode={isLightMode} />
              ))}
            </div>
          )}

          {/* Question Card */}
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

          {/* Action Footer */}
          <div className="flex justify-end">
            {!checked ? (
              <button
                type="button"
                disabled={!canSubmitLearnQuestion(currentQuestion, currentAnswer)}
                onClick={handleCheckAnswer}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-base shadow-md transition-all cursor-pointer border-none"
              >
                Kiểm tra đáp án
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
              >
                <span>
                  {questionIdx + 1 < questions.length
                    ? 'Câu tiếp theo'
                    : `Xem kết quả Trạm ${stageIdx + 1}`}
                </span>
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 3: MASTERY GATE (STAGE RESULT) */}
      {phase === 'stage_result' && currentStage && (
        <div
          className={`rounded-2xl border p-6 sm:p-8 shadow-sm flex flex-col gap-6 ${
            isLightMode
              ? 'bg-white border-slate-200'
              : 'bg-[#08102d] border-slate-800'
          }`}
        >
          <div className="text-center flex flex-col items-center gap-3">
            <div
              className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                stagePassed
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400'
                  : 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400'
              }`}
            >
              {stagePassed ? <Trophy size={34} /> : <AlertCircle size={34} />}
            </div>

            <h2
              className={`text-2xl sm:text-3xl font-extrabold m-0 ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {stagePassed
                ? `Xuất sắc! Bạn đã chốt Trạm ${stageIdx + 1}`
                : `Chưa đạt mốc chốt Trạm ${stageIdx + 1}`}
            </h2>

            <div className="flex items-center gap-3 text-base sm:text-lg font-bold">
              <span
                className={
                  stagePassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                }
              >
                Đúng {stageCorrectCount} / {stageTotalCount} câu ({stagePercent}%)
              </span>
              <span className="text-slate-400">•</span>
              <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
                Yêu cầu: ≥ {passThreshold}%
              </span>
            </div>

            <p
              className={`text-sm sm:text-base max-w-xl m-0 ${
                isLightMode ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              {stagePassed
                ? stageIdx + 1 < stages.length
                  ? 'Bạn đã nắm vững kiến thức trạm này và mở khóa trạm tiếp theo!'
                  : 'Bạn đã chinh phục thành công toàn bộ các trạm trong bài học này!'
                : 'Đừng lo! Hãy xem lại các câu làm sai bên dưới, ôn lại lý thuyết ngắn và thử lại để nắm chắc kiến thức trước khi sang trạm mới.'}
            </p>
          </div>

          {/* Wrong Questions Review */}
          {wrongStageRecords.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="text-sm font-bold uppercase tracking-wider text-rose-500">
                Các câu cần lưu ý ({wrongStageRecords.length} câu):
              </div>
              {wrongStageRecords.map((rec, idx) => (
                <div
                  key={rec.question.id || idx}
                  className={`p-4 rounded-xl border text-sm flex flex-col gap-1.5 ${
                    isLightMode
                      ? 'bg-rose-50/50 border-rose-200 text-slate-800'
                      : 'bg-rose-950/20 border-rose-900/60 text-slate-200'
                  }`}
                >
                  <div className="font-semibold">
                    {rec.question.instruction || rec.question.prompt || 'Câu hỏi'}
                  </div>
                  {rec.gradeResult?.correctDisplay && (
                    <div className="text-emerald-700 dark:text-emerald-300 font-bold">
                      Đáp án đúng: {rec.gradeResult.correctDisplay}
                    </div>
                  )}
                  {rec.question.explanation && (
                    <div className="text-xs sm:text-sm opacity-85">{rec.question.explanation}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => enterStage(stageIdx, 'theory')}
              className={`px-5 py-3 rounded-xl border font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer transition-all ${
                isLightMode
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              <BookOpen size={17} />
              <span>Xem lại lý thuyết trạm</span>
            </button>

            <button
              type="button"
              onClick={handleStartStageQuestions}
              className={`px-5 py-3 rounded-xl border font-bold text-sm sm:text-base flex items-center gap-2 cursor-pointer transition-all ${
                stagePassed
                  ? isLightMode
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700 hover:bg-indigo-100'
                    : 'bg-indigo-950/60 border-indigo-500/50 text-indigo-200'
                  : 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-500 shadow-md'
              }`}
            >
              <RotateCcw size={17} />
              <span>Làm lại Trạm {stageIdx + 1}</span>
            </button>

            {stagePassed && (
              <button
                type="button"
                onClick={handleProceedNextStage}
                className="px-7 py-3 rounded-xl bg-indigo-600 bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white font-extrabold text-sm sm:text-base shadow-md flex items-center gap-2 cursor-pointer border-none"
              >
                <span>
                  {stageIdx + 1 < stages.length
                    ? `Sang Trạm ${stageIdx + 2}`
                    : 'Hoàn thành bài học'}
                </span>
                <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LearnStageRunner;
