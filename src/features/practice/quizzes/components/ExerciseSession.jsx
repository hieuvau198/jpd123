import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Dumbbell, Sun, Moon } from 'lucide-react';
import { detectQuizModes } from '@/features/practice/quizzes/services/quizService';
import LearnModeView from './learn/LearnModeView';
import PracticeModePlaceholder from './practice/PracticeModePlaceholder';

const ExerciseSession = ({ data, onHome }) => {
  const { hasLearn, hasPractice } = detectQuizModes(data);
  const [activeMode, setActiveMode] = useState(hasLearn ? 'learn' : 'practice');

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = localStorage.getItem('exercise_theme');
    return saved !== 'dark';
  });

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('exercise_theme', next ? 'light' : 'dark');
      return next;
    });
  };

  return (
    <div
      className={`w-full min-h-screen font-sans pb-20 pt-14 transition-colors duration-300 ${
        isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#030719] text-slate-100'
      }`}
    >
      {/* Sticky Top Mode Bar */}
      <div
        className={`sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors ${
          isLightMode
            ? 'bg-white/95 border-slate-200 shadow-2xs'
            : 'bg-[#070d29]/95 border-slate-800 shadow-md'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back + Title */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onHome}
              title="Quay lại danh sách bài tập"
              className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                isLightMode
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-slate-700 bg-slate-900 text-cyan-400 hover:border-cyan-400'
              }`}
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <div
                className={`text-sm sm:text-base font-extrabold truncate ${
                  isLightMode ? 'text-slate-900' : 'text-white'
                }`}
              >
                {data?.title || 'Bài tập'}
              </div>
              {data?.subject && (
                <div className={`text-xs ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                  {data.subject}
                </div>
              )}
            </div>
          </div>

          {/* Right: 2-Mode Switcher + Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`inline-flex p-1 rounded-xl border ${
                isLightMode
                  ? 'bg-slate-100 border-slate-200'
                  : 'bg-[#04081c] border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveMode('learn')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer border-none ${
                  activeMode === 'learn'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : isLightMode
                    ? 'bg-transparent text-slate-600 hover:text-slate-900'
                    : 'bg-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen size={15} />
                <span>Chế độ Học</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMode('practice')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer border-none ${
                  activeMode === 'practice'
                    ? 'bg-amber-500 text-white shadow-xs'
                    : isLightMode
                    ? 'bg-transparent text-slate-600 hover:text-slate-900'
                    : 'bg-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Dumbbell size={15} />
                <span>Thực hành</span>
              </button>
            </div>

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
        </div>
      </div>

      {/* Active Mode Content */}
      <div className="w-full">
        {activeMode === 'learn' ? (
          <LearnModeView data={data} onHome={onHome} isLightMode={isLightMode} />
        ) : (
          <PracticeModePlaceholder
            hasLearn={hasLearn}
            hasPracticeData={hasPractice}
            onGoToLearn={() => setActiveMode('learn')}
            isLightMode={isLightMode}
          />
        )}
      </div>
    </div>
  );
};

export default ExerciseSession;
