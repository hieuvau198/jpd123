import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Clock,
  FileText,
  Layers,
  ClipboardCheck,
  Dumbbell,
  ChevronRight,
} from 'lucide-react';
import { flattenExamQuestions, SECTION_TYPE_LABELS } from './examUtils';

const ExamModeSelector = ({ data, onSelectMode, onHome }) => {
  const sections = data?.sections || [];
  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const totalQuestions = flatQuestions.length;
  const durationMinutes = Number(data?.duration_minutes) || 0;

  return (
    <div className="min-h-screen pt-16 pb-12 px-3.5 sm:px-6 max-w-2xl mx-auto">
      {/* Compact Back button */}
      <div className="mb-4">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold border border-white/20 backdrop-blur-md transition-all cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Quay lại</span>
        </button>
      </div>

      {/* Compact Exam Header */}
      <div className="mb-4 px-0.5">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white m-0 leading-snug">
          {data?.shortTitle || data?.title || 'Đề thi'}
        </h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs sm:text-sm text-white/85 font-semibold">
          <span className="inline-flex items-center gap-1">
            <FileText size={13} />
            {totalQuestions} câu
          </span>
          <span className="inline-flex items-center gap-1">
            <Layers size={13} />
            {sections.length} phần
          </span>
          {durationMinutes > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock size={13} />
              {durationMinutes} phút
            </span>
          )}
        </div>
      </div>

      {/* Primary Mode Action Cards (immediately above the fold on mobile) */}
      <div className="flex flex-col gap-3 mb-5">
        <button
          type="button"
          onClick={() => onSelectMode('real')}
          className="w-full p-4 rounded-2xl bg-white border-2 border-indigo-200 hover:border-indigo-500 active:scale-[0.99] shadow-md text-left flex items-center gap-3.5 transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ClipboardCheck size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-base font-extrabold text-slate-900">Thi thực tế</div>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              Làm trọn đề có bấm giờ và chấm điểm cuối bài
            </div>
          </div>
          <ChevronRight size={20} className="text-indigo-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('practice')}
          className="w-full p-4 rounded-2xl bg-white border-2 border-sky-200 hover:border-sky-500 active:scale-[0.99] shadow-md text-left flex items-center gap-3.5 transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Dumbbell size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-base font-extrabold text-slate-900">Luyện tập</div>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              Làm từng câu, xem giải thích ngay và ôn lại câu sai
            </div>
          </div>
          <ChevronRight size={20} className="text-sky-500 shrink-0" />
        </button>
      </div>

      {/* Compact Exam Structure Overview */}
      {sections.length > 0 && (
        <div className="rounded-2xl bg-white/95 border border-white/70 shadow-sm overflow-hidden divide-y divide-slate-100">
          {sections.map((sec, idx) => (
            <div
              key={sec.id || idx}
              className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm"
            >
              <span className="font-semibold text-slate-700 truncate">
                P{idx + 1}: {sec.shortTitle || SECTION_TYPE_LABELS[sec.type] || sec.title}
              </span>
              <span className="shrink-0 text-xs font-bold text-slate-500">
                {sec.questions?.length || 0} câu
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ExamModeSelector;
