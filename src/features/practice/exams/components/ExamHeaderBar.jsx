import React from 'react';
import { Button } from 'antd';
import { ArrowLeft, Clock, Send, Sun, Moon, Trophy, RotateCcw, Maximize2, Minimize2 } from 'lucide-react';
import { isQuestionAnswered } from './examUtils';

const ExamHeaderBar = ({
  title,
  sections,
  questionsBySection,
  answers,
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
  activeSectionFilter,
  onSelectSectionFilter,
  onHome,
  onToggleTheme,
  isFullscreen,
  onToggleFullscreen,
  onRequestSubmit,
  onOpenResult,
  onReset,
}) => (
  <div
    className={`sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors ${
      isLightMode
        ? 'bg-white/95 border-slate-200 shadow-sm'
        : 'bg-[#070b24]/95 border-cyan-950/80 shadow-lg'
    }`}
  >
    <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onHome}
          title="Quay lại danh sách đề thi"
          className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
            isLightMode
              ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              : 'border-cyan-500/30 bg-[#0c1236] text-cyan-400 hover:border-cyan-400'
          }`}
        >
          <ArrowLeft size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-lg font-bold m-0 truncate">
            {title || 'Đề thi luyện tập'}
          </h1>
          <div className={`text-xs flex items-center gap-2 ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
            <span>{totalQuestions} câu</span>
            <span>•</span>
            <span>Đã làm {answeredCount}/{totalQuestions}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-mono font-bold ${
            submitted
              ? isLightMode
                ? 'bg-slate-100 border-slate-300 text-slate-600'
                : 'bg-slate-900 border-slate-700 text-slate-300'
              : isTimeExpired
              ? 'bg-rose-100 border-rose-400 text-rose-700 animate-pulse'
              : isTimeLow
              ? 'bg-amber-100 border-amber-400 text-amber-800'
              : isLightMode
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-[#0c1236] border-cyan-500/40 text-cyan-300'
          }`}
          title={totalDurationSeconds > 0 ? 'Thời gian còn lại' : 'Thời gian đã làm'}
        >
          <Clock size={15} />
          <span>
            {submitted
              ? formatTimer(elapsedSeconds)
              : remainingSeconds !== null
              ? formatTimer(remainingSeconds)
              : formatTimer(elapsedSeconds)}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleFullscreen}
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
          onClick={onToggleTheme}
          title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
          className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
            isLightMode
              ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
              : 'bg-[#0c1236] border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
          }`}
        >
          {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        {!submitted ? (
          <Button
            type="primary"
            icon={<Send size={15} />}
            onClick={onRequestSubmit}
            className="!h-9 !px-4 !rounded-xl !font-bold !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-sm"
          >
            Nộp bài
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              type="primary"
              icon={<Trophy size={15} />}
              onClick={onOpenResult}
              className="!h-9 !rounded-xl !font-semibold !bg-amber-500 hover:!bg-amber-400 !border-none"
            >
              <span className="hidden sm:inline">Kết quả</span> ({gradeResult?.scoreOutOf10}đ)
            </Button>
            <Button
              icon={<RotateCcw size={15} />}
              onClick={onReset}
              className="!h-9 !rounded-xl"
            >
              <span className="hidden sm:inline">Làm lại</span>
            </Button>
          </div>
        )}
      </div>
    </div>

    <div className="max-w-7xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
      <button
        type="button"
        onClick={() => onSelectSectionFilter('all')}
        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
          activeSectionFilter === 'all'
            ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
            : isLightMode
            ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
            : 'bg-[#090f33] border-slate-800 text-slate-400 hover:text-slate-200'
        }`}
      >
        Tất cả ({sections.length} phần)
      </button>

      {sections.map((sec, idx) => {
        const secItems = questionsBySection[idx] || [];
        const secAnswered = secItems.filter((it) =>
          isQuestionAnswered(it.question, it.type, answers[it.qId])
        ).length;

        return (
          <button
            key={sec.id || idx}
            type="button"
            onClick={() => onSelectSectionFilter(idx)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer flex items-center gap-1.5 ${
              activeSectionFilter === idx
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                : isLightMode
                ? 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
                : 'bg-[#090f33] border-slate-800 text-slate-300 hover:border-cyan-500/50'
            }`}
          >
            <span>Phần {idx + 1}</span>
            <span className="opacity-75 text-[11px]">
              ({secAnswered}/{secItems.length})
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

export default ExamHeaderBar;
