import React from 'react';
import { Button } from 'antd';
import { ArrowLeft, Clock, Send, Sun, Moon, Trophy, RotateCcw, Maximize2, Minimize2 } from 'lucide-react';

const ExamHeaderBar = ({
  title,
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
  onHome,
  onToggleTheme,
  isFullscreen,
  onToggleFullscreen,
  onRequestSubmit,
  onOpenResult,
  onReset,
}) => {
  const timerBoxClass = submitted
    ? isLightMode
      ? 'bg-slate-100 border-slate-300 text-slate-600'
      : 'bg-slate-900 border-slate-700 text-slate-300'
    : isTimeExpired
    ? 'bg-rose-100 border-rose-400 text-rose-700 animate-pulse'
    : isTimeLow
    ? 'bg-amber-100 border-amber-400 text-amber-800'
    : isLightMode
    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
    : 'bg-[#0c1236] border-cyan-500/40 text-cyan-300';

  const timerValue = submitted
    ? formatTimer(elapsedSeconds)
    : remainingSeconds !== null
    ? formatTimer(remainingSeconds)
    : formatTimer(elapsedSeconds);

  return (
    <aside
      className={`hidden xl:flex flex-col gap-4 w-64 2xl:w-72 shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto border-r p-4 backdrop-blur-md transition-colors ${
        isLightMode
          ? 'bg-white/95 border-slate-200 shadow-sm'
          : 'bg-[#070b24]/95 border-cyan-950/80 shadow-lg'
      }`}
    >
      {/* Top row: Back + Fullscreen + Theme */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onHome}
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
        </div>
      </div>

      {/* Title & progress */}
      <div className="pb-3 border-b border-slate-200/70 dark:border-slate-800">
        <h1 className="text-base font-extrabold m-0 leading-snug">
          {title || 'Đề thi luyện tập'}
        </h1>
        <div
          className={`text-xs mt-1.5 flex items-center gap-2 ${
            isLightMode ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          <span>{totalQuestions} câu</span>
          <span>•</span>
          <span>Đã làm {answeredCount}/{totalQuestions}</span>
        </div>
      </div>

      {/* Timer */}
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border font-mono font-bold ${timerBoxClass}`}
        title={totalDurationSeconds > 0 ? 'Thời gian còn lại' : 'Thời gian đã làm'}
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold opacity-80">
          <Clock size={15} /> {totalDurationSeconds > 0 && !submitted ? 'Còn lại' : 'Thời gian'}
        </span>
        <span className="text-base">{timerValue}</span>
      </div>

      {/* Submit / Result / Reset */}
      {!submitted ? (
        <Button
          type="primary"
          block
          icon={<Send size={15} />}
          onClick={onRequestSubmit}
          className="!h-10 !rounded-xl !font-bold !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-sm"
        >
          Nộp bài
        </Button>
      ) : (
        <div className="flex flex-col gap-2">
          <Button
            type="primary"
            block
            icon={<Trophy size={15} />}
            onClick={onOpenResult}
            className="!h-10 !rounded-xl !font-semibold !bg-amber-500 hover:!bg-amber-400 !border-none"
          >
            Kết quả ({gradeResult?.scoreOutOf10}đ)
          </Button>
          <Button
            block
            icon={<RotateCcw size={15} />}
            onClick={onReset}
            className="!h-9 !rounded-xl"
          >
            Làm lại
          </Button>
        </div>
      )}
    </aside>
  );
};

export default ExamHeaderBar;
