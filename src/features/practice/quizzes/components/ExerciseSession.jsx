import React, { useState, useEffect, useMemo } from 'react';
import { Button, Modal } from 'antd';
import { ArrowLeft, BookOpen, Dumbbell, Sun, Moon, Layers, CheckCircle2 } from 'lucide-react';
import { detectQuizModes } from '@/features/practice/quizzes/services/quizService';
import {
  useStudyingExitGuard,
  requestFullscreenSafe,
  exitFullscreenSafe,
  isFullscreenSupported,
} from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';
import { safeLocalStorageGet, safeLocalStorageSet } from '@/shared/utils/storageUtils';
import LearnModeView from './learn/LearnModeView';
import PracticeModeView from './practice/PracticeModeView';

const ExerciseSession = ({ data, onHome }) => {
  const { hasLearn, hasPractice } = detectQuizModes(data);
  // null = Mode selection screen right when opening the exercise
  const [activeMode, setActiveMode] = useState(null);

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = safeLocalStorageGet('exercise_theme');
    return saved !== 'dark';
  });

  const canFullscreen = isFullscreenSupported();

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
    setActiveMode(null);
  }, [data?.id]);

  useEffect(() => {
    return () => {
      exitFullscreenSafe();
    };
  }, []);

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const next = !prev;
      safeLocalStorageSet('exercise_theme', next ? 'light' : 'dark');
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

  // MODE SELECTION SCREEN (shown immediately when clicking an exercise)
  if (!activeMode) {
    return (
      <div
        className={`w-full min-h-screen min-h-[100dvh] font-sans pb-16 pt-16 px-4 transition-colors duration-300 ${
          isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#030719] text-slate-100'
        }`}
      >
        <div className="max-w-3xl mx-auto flex flex-col gap-6">
          {/* Top compact back & theme row */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onHome}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                isLightMode
                  ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
              }`}
            >
              <ArrowLeft size={16} />
              <span>Danh sách bài tập</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                isLightMode
                  ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                  : 'bg-slate-900 border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
              }`}
            >
              {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>

          {/* Exercise Info */}
          <div className="text-center flex flex-col items-center gap-2 pt-2">
            {data?.subject && (
              <span
                className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border ${
                  isLightMode
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-indigo-950/60 border-indigo-500/40 text-cyan-300'
                }`}
              >
                {data.subject}
              </span>
            )}
            <h1
              className={`text-2xl sm:text-3xl font-extrabold m-0 leading-snug ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {data?.title || 'Bài tập'}
            </h1>
            {data?.description && (
              <p
                className={`text-sm sm:text-base m-0 max-w-xl leading-relaxed ${
                  isLightMode ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                {data.description}
              </p>
            )}
            <p
              className={`text-xs sm:text-sm font-semibold m-0 mt-1 ${
                isLightMode ? 'text-indigo-600' : 'text-cyan-300'
              }`}
            >
              Chọn chế độ để bắt đầu (tự động mở toàn màn hình)
            </p>
          </div>

          {/* 2 Mode Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 pt-2">
            {/* Learn Mode Card */}
            <button
              type="button"
              disabled={!hasLearn}
              onClick={() => hasLearn && handleSelectMode('learn')}
              className={`p-6 rounded-2xl border-2 text-left transition-all flex flex-col gap-4 ${
                hasLearn
                  ? isLightMode
                    ? 'bg-white border-indigo-200 hover:border-indigo-500 hover:shadow-lg cursor-pointer'
                    : 'bg-[#08102d] border-indigo-500/40 hover:border-cyan-400 hover:shadow-lg cursor-pointer'
                  : isLightMode
                  ? 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                  : 'bg-[#060b21] border-slate-800 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    hasLearn
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : isLightMode
                      ? 'bg-slate-200 text-slate-400'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <BookOpen size={24} />
                </div>
                {hasLearn ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 size={13} />
                    Sẵn sàng
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-500">
                    Chưa có dữ liệu
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <div
                  className={`text-lg sm:text-xl font-extrabold ${
                    isLightMode ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  Chế độ Học
                </div>
                <p
                  className={`text-xs sm:text-sm m-0 leading-relaxed ${
                    isLightMode ? 'text-slate-600' : 'text-slate-300'
                  }`}
                >
                  Học lý thuyết trực quan theo từng trạm kiến thức nhỏ và làm câu hỏi củng cố ngay.
                </p>
              </div>

              {hasLearn && learnSummary && (
                <div
                  className={`mt-auto pt-3 border-t text-xs font-bold flex items-center gap-1.5 ${
                    isLightMode
                      ? 'border-slate-100 text-indigo-700'
                      : 'border-slate-800 text-cyan-300'
                  }`}
                >
                  <Layers size={14} />
                  <span>
                    {learnSummary.stages} trạm học • {learnSummary.questions} câu hỏi
                  </span>
                </div>
              )}
            </button>

            {/* Practice Mode Card */}
            <button
              type="button"
              disabled={!hasPractice}
              onClick={() => hasPractice && handleSelectMode('practice')}
              className={`p-6 rounded-2xl border-2 text-left transition-all flex flex-col gap-4 ${
                hasPractice
                  ? isLightMode
                    ? 'bg-white border-amber-200 hover:border-amber-500 hover:shadow-lg cursor-pointer'
                    : 'bg-[#08102d] border-amber-500/40 hover:border-amber-400 hover:shadow-lg cursor-pointer'
                  : isLightMode
                  ? 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                  : 'bg-[#060b21] border-slate-800 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                    hasPractice
                      ? 'bg-amber-500 text-white shadow-sm'
                      : isLightMode
                      ? 'bg-slate-200 text-slate-400'
                      : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Dumbbell size={24} />
                </div>
                {hasPractice ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                    <CheckCircle2 size={13} />
                    Sẵn sàng
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-500">
                    Chưa có dữ liệu
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <div
                  className={`text-lg sm:text-xl font-extrabold ${
                    isLightMode ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  Chế độ Thực hành
                </div>
                <p
                  className={`text-xs sm:text-sm m-0 leading-relaxed ${
                    isLightMode ? 'text-slate-600' : 'text-slate-300'
                  }`}
                >
                  Làm bài vận dụng tổng hợp, theo dõi đúng/sai từng câu và ôn lại các câu làm sai
                  trước khi chốt điểm.
                </p>
              </div>

              {hasPractice && practiceCount > 0 && (
                <div
                  className={`mt-auto pt-3 border-t text-xs font-bold flex items-center gap-1.5 ${
                    isLightMode
                      ? 'border-slate-100 text-amber-700'
                      : 'border-slate-800 text-amber-300'
                  }`}
                >
                  <Dumbbell size={14} />
                  <span>{practiceCount} câu hỏi thực hành</span>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // FULLSCREEN DISTRACTION-FREE EXERCISE VIEW (NO TOP TASKBAR/HEADER)
  return (
    <div
      className={`fixed inset-0 z-[60] overflow-y-auto font-sans pb-12 pt-3 sm:pt-4 transition-colors duration-300 ${
        isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#030719] text-slate-100'
      }`}
    >
      <div className="w-full">
        {activeMode === 'learn' ? (
          <LearnModeView
            data={data}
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
        title="Thoát chế độ làm bài?"
        onCancel={handleContinue}
        centered
        footer={[
          <Button key="exit" danger onClick={confirmExit}>
            Quay lại chọn chế độ
          </Button>,
          <Button key="continue" type="primary" onClick={handleContinue}>
            Tiếp tục làm bài
          </Button>,
        ]}
      >
        <p className="text-slate-600 mb-0">
          Nếu thoát bây giờ, tiến độ làm bài hiện tại có thể không được lưu.
        </p>
      </Modal>
    </div>
  );
};

export default ExerciseSession;
