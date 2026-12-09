import React from 'react';
import { Dumbbell, BookOpen, Wrench } from 'lucide-react';

const PracticeModePlaceholder = ({ hasLearn, hasPracticeData, onGoToLearn, isLightMode = true }) => (
  <div className="max-w-2xl mx-auto px-4 py-16">
    <div
      className={`rounded-2xl border p-8 sm:p-12 text-center flex flex-col items-center gap-4 shadow-sm ${
        isLightMode
          ? 'bg-white border-slate-200 text-slate-700'
          : 'bg-[#08102d] border-slate-800 text-slate-300'
      }`}
    >
      <div
        className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
          isLightMode
            ? 'bg-amber-50 border border-amber-200 text-amber-600'
            : 'bg-amber-950/50 border border-amber-500/40 text-amber-300'
        }`}
      >
        <Dumbbell size={32} />
      </div>

      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
        <Wrench size={12} />
        <span>Đang phát triển</span>
      </div>

      <h2
        className={`text-2xl font-extrabold m-0 ${
          isLightMode ? 'text-slate-900' : 'text-white'
        }`}
      >
        Chế độ Thực hành chưa được xây dựng
      </h2>

      <p className="text-sm sm:text-base m-0 opacity-85 max-w-md leading-relaxed">
        Tính năng Chế độ Thực hành hiện tạm thời để trống và sẽ được cập nhật trong phiên bản sắp
        tới.
        {hasPracticeData
          ? ' Dữ liệu Thực hành của bài tập này đã được lưu sẵn trong hệ thống.'
          : ''}
      </p>

      {hasLearn && (
        <button
          type="button"
          onClick={onGoToLearn}
          className="mt-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm sm:text-base shadow-md transition-all inline-flex items-center gap-2 cursor-pointer border-none"
        >
          <BookOpen size={17} />
          <span>Chuyển sang Chế độ Học</span>
        </button>
      )}
    </div>
  </div>
);

export default PracticeModePlaceholder;
