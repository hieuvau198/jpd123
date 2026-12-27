import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Button, Modal } from 'antd';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Dumbbell,
  Sun,
  Moon,
  ChevronRight,
} from 'lucide-react';
import { detectLearningModes } from '@/features/practice/learning/services/learningService';
import { getUserHistory } from '@/shared/services/historyService';
import {
  useStudyingExitGuard,
  requestFullscreenSafe,
  exitFullscreenSafe,
  isFullscreenSupported,
} from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';
import { safeLocalStorageGet, safeLocalStorageSet } from '@/shared/utils/storageUtils';
import { SubjectProvider } from '@/features/practice/learning/core/SubjectContext';
import {
  SubjectToolbarButton,
  SubjectToolkitHost,
} from '@/features/practice/learning/core/SubjectToolbar';
import { resolveSubjectModule } from '@/features/practice/learning/subjects/registry';
import LearnModeView from './learn/LearnModeView';
import PracticeModeView from './practice/PracticeModeView';

const LearningSession = ({ data, subjectModule: propSubjectModule = null, initialMode = null, onHome }) => {
  const subjectModule = useMemo(
    () => propSubjectModule || resolveSubjectModule(data),
    [propSubjectModule, data]
  );
  const isChem = subjectModule?.id === 'chemistry';
  const { hasLearn, hasPractice, modes: availableModes } = detectLearningModes(data);

  const resolveInitialMode = useCallback(() => {
    if (initialMode === 'learn' && hasLearn) return 'learn';
    if (initialMode === 'practice' && hasPractice) return 'practice';
    return null;
  }, [initialMode, hasLearn, hasPractice]);

  const [activeMode, setActiveMode] = useState(resolveInitialMode);
  const [learningHistory, setLearningHistory] = useState(null);

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = safeLocalStorageGet('learning_theme') || safeLocalStorageGet('exercise_theme');
    return saved !== 'dark';
  });

  const canFullscreen = isFullscreenSupported();

  const loadLearningHistory = useCallback(async () => {
    if (!data?.id) return;
    try {
      const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
      if (!storedUser?.id) return;
      const historyMap = await getUserHistory(storedUser.id);
      setLearningHistory(historyMap?.[data.id] || null);
    } catch {
      setLearningHistory(null);
    }
  }, [data?.id]);

  const handleExitToPicker = () => {
    setActiveMode(null);
  };

  const {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue,
    toggleFullscreen,
  } = useStudyingExitGuard({
    isGuardEnabled: Boolean(activeMode),
    onBack: handleExitToPicker,
  });

  useEffect(() => {
    setActiveMode(resolveInitialMode());
  }, [data?.id, resolveInitialMode]);

  useEffect(() => {
    if (!activeMode) {
      loadLearningHistory();
    }
  }, [activeMode, loadLearningHistory]);

  // Hide global NavBar while actively doing Learn / Practice mode to prevent scroll jitter
  useEffect(() => {
    if (!activeMode) return undefined;
    document.body.setAttribute('data-hide-navbar', 'true');
    window.dispatchEvent(new Event('navbarVisibilityChange'));
    return () => {
      document.body.removeAttribute('data-hide-navbar');
      window.dispatchEvent(new Event('navbarVisibilityChange'));
    };
  }, [activeMode]);

  useEffect(() => {
    return () => {
      exitFullscreenSafe();
    };
  }, []);

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const next = !prev;
      safeLocalStorageSet('learning_theme', next ? 'light' : 'dark');
      return next;
    });
  };

  const handleSelectMode = (targetMode) => {
    requestFullscreenSafe();
    setActiveMode(targetMode);
  };

  const learnSummary = useMemo(() => {
    const learn = data?.learn ?? data?.modes?.learn;
    if (!learn) return null;
    const stages = Array.isArray(learn.stages) ? learn.stages.length : 0;
    const questions = (learn.stages || []).reduce(
      (sum, st) => sum + (st?.questions?.length || 0),
      0
    );
    return { stages, questions };
  }, [data]);

  const practiceCount = useMemo(() => {
    const practice = data?.practice ?? data?.modes?.practice;
    if (!practice) return 0;
    if (Array.isArray(practice)) return practice.length;
    if (Array.isArray(practice.questions)) return practice.questions.length;
    return 0;
  }, [data]);

  const learnProgress = learningHistory?.modes?.learn || null;
  const practiceProgress = learningHistory?.modes?.practice || null;

  const renderContent = () => {
    // MODE SELECTION SCREEN (compact, mobile-first, 1-tap full-row cards)
    if (!activeMode) {
      const displayTitle = data?.shortTitle || data?.title || 'Bài Học';

      return (
        <div
          className={`w-full min-h-screen min-h-[100dvh] font-sans pb-8 pt-14 px-3 sm:px-6 transition-colors duration-300 ${
            isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#030719] text-slate-100'
          }`}
        >
          <div className="max-w-2xl mx-auto flex flex-col gap-3">
            {/* Compact Top Bar */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onHome}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
                }`}
              >
                <ArrowLeft size={15} />
                <span>Quay lại</span>
              </button>

              <div className="flex items-center gap-1.5">
                <SubjectToolbarButton isLightMode={isLightMode} />

                <button
                  type="button"
                  onClick={toggleTheme}
                  title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                    isLightMode
                      ? 'bg-amber-50 border-amber-300 text-amber-700'
                      : 'bg-slate-900 border-cyan-500/40 text-yellow-300'
                  }`}
                >
                  {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
                </button>
              </div>
            </div>

            {/* Compact Title Block */}
            <div className="px-0.5">
              {(data?.subject || isChem) && (
                <span
                  className={`inline-block mb-1 px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider ${
                    isChem
                      ? isLightMode
                        ? 'bg-cyan-100 text-cyan-800'
                        : 'bg-cyan-950/80 text-cyan-300'
                      : isLightMode
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-indigo-950/80 text-cyan-300'
                  }`}
                >
                  {data?.subject || subjectModule.label}
                  {data?.grade ? ` · ${data.grade}` : ''}
                </span>
              )}
              <h1
                className={`text-lg sm:text-2xl font-extrabold m-0 leading-snug ${
                  isLightMode ? 'text-slate-900' : 'text-white'
                }`}
              >
                {displayTitle}
              </h1>
              {data?.description && (
                <p
                  className={`text-xs sm:text-sm m-0 mt-1 leading-relaxed line-clamp-2 ${
                    isLightMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  {data.description}
                </p>
              )}
            </div>

            {/* 2 Compact Full-Row Action Cards */}
            <div className="flex flex-col gap-2.5 mt-0.5">
              {/* Learn Mode */}
              <button
                type="button"
                disabled={!hasLearn}
                onClick={() => hasLearn && handleSelectMode('learn')}
                className={`w-full p-3.5 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center gap-3 ${
                  hasLearn
                    ? isLightMode
                      ? isChem
                        ? 'bg-white border-cyan-200 hover:border-cyan-500 active:scale-[0.99] shadow-xs cursor-pointer'
                        : 'bg-white border-indigo-200 hover:border-indigo-500 active:scale-[0.99] shadow-xs cursor-pointer'
                      : isChem
                      ? 'bg-[#08102d] border-cyan-500/40 hover:border-cyan-400 active:scale-[0.99] cursor-pointer'
                      : 'bg-[#08102d] border-indigo-500/40 hover:border-cyan-400 active:scale-[0.99] cursor-pointer'
                    : isLightMode
                    ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                    : 'bg-[#060b21] border-slate-800 opacity-45 cursor-not-allowed'
                }`}
              >
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    hasLearn
                      ? isChem
                        ? 'bg-cyan-600 text-white shadow-xs'
                        : 'bg-indigo-600 text-white shadow-xs'
                      : isLightMode
                      ? 'bg-slate-200 text-slate-400'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <BookOpen size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[15px] sm:text-lg font-extrabold leading-tight ${
                        isLightMode ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      Chế độ Học
                    </span>
                    {learnProgress && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          (learnProgress.completion || 0) >= 60
                            ? isLightMode
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                            : isLightMode
                            ? 'bg-amber-50 border-amber-200 text-amber-700'
                            : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        <CheckCircle2 size={11} />
                        {learnProgress.completion || 0}%
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs sm:text-sm mt-0.5 truncate ${
                      isLightMode ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {hasLearn && learnSummary
                      ? `${learnSummary.stages} trạm kiến thức · ${learnSummary.questions} câu hỏi`
                      : 'Chưa có dữ liệu'}
                  </div>
                </div>

                {hasLearn && (
                  <ChevronRight
                    size={18}
                    className={
                      isChem
                        ? 'text-cyan-500 shrink-0'
                        : isLightMode
                        ? 'text-indigo-500 shrink-0'
                        : 'text-cyan-400 shrink-0'
                    }
                  />
                )}
              </button>

              {/* Practice Mode */}
              <button
                type="button"
                disabled={!hasPractice}
                onClick={() => hasPractice && handleSelectMode('practice')}
                className={`w-full p-3.5 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center gap-3 ${
                  hasPractice
                    ? isLightMode
                      ? 'bg-white border-amber-200 hover:border-amber-500 active:scale-[0.99] shadow-xs cursor-pointer'
                      : 'bg-[#08102d] border-amber-500/40 hover:border-amber-400 active:scale-[0.99] cursor-pointer'
                    : isLightMode
                    ? 'bg-slate-50 border-slate-200 opacity-50 cursor-not-allowed'
                    : 'bg-[#060b21] border-slate-800 opacity-45 cursor-not-allowed'
                }`}
              >
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    hasPractice
                      ? 'bg-amber-500 text-white shadow-xs'
                      : isLightMode
                      ? 'bg-slate-200 text-slate-400'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Dumbbell size={20} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[15px] sm:text-lg font-extrabold leading-tight ${
                        isLightMode ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      Chế độ Thực hành
                    </span>
                    {practiceProgress && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                          (practiceProgress.completion || 0) >= 60
                            ? isLightMode
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                            : isLightMode
                            ? 'bg-amber-50 border-amber-200 text-amber-700'
                            : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        <CheckCircle2 size={11} />
                        {practiceProgress.completion || 0}%
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-xs sm:text-sm mt-0.5 truncate ${
                      isLightMode ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {hasPractice && practiceCount > 0
                      ? `${practiceCount} câu hỏi vận dụng · xem lại bài làm`
                      : 'Chưa có dữ liệu'}
                  </div>
                </div>

                {hasPractice && (
                  <ChevronRight
                    size={18}
                    className={isLightMode ? 'text-amber-500 shrink-0' : 'text-amber-400 shrink-0'}
                  />
                )}
              </button>
            </div>
          </div>
        </div>
      );
    }

    // FULLSCREEN DISTRACTION-FREE LEARNING VIEW
    return (
      <div
        className={`fixed inset-0 z-[60] overflow-y-auto font-sans transition-colors duration-300 ${
          isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#030719] text-slate-100'
        }`}
      >
        <div className="w-full min-h-full flex flex-col">
          {activeMode === 'learn' ? (
            <LearnModeView
              data={data}
              availableModes={availableModes}
              onHome={handleBack}
              isLightMode={isLightMode}
              onToggleTheme={toggleTheme}
              isFullscreen={isFullscreen}
              canFullscreen={canFullscreen}
              onToggleFullscreen={toggleFullscreen}
            />
          ) : (
            <PracticeModeView
              data={data}
              availableModes={availableModes}
              hasLearn={hasLearn}
              onGoToLearn={() => handleSelectMode('learn')}
              onHome={onHome}
              onBack={handleBack}
              isLightMode={isLightMode}
              onToggleTheme={toggleTheme}
              isFullscreen={isFullscreen}
              canFullscreen={canFullscreen}
              onToggleFullscreen={toggleFullscreen}
            />
          )}
        </div>

        <Modal
          open={exitModalOpen}
          title="Thoát chế độ học bài?"
          onCancel={handleContinue}
          centered
          footer={[
            <Button key="exit" danger onClick={confirmExit}>
              Quay lại chọn chế độ
            </Button>,
            <Button key="continue" type="primary" onClick={handleContinue}>
              Tiếp tục học
            </Button>,
          ]}
        >
          <p className="text-slate-600 mb-0">
            Nếu thoát bây giờ, tiến độ học hiện tại có thể không được lưu.
          </p>
        </Modal>
      </div>
    );
  };

  return (
    <SubjectProvider subjectModule={subjectModule} lessonData={data}>
      {renderContent()}
      <SubjectToolkitHost isLightMode={isLightMode} />
    </SubjectProvider>
  );
};

export default LearningSession;
