import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Clock,
  FileText,
  Layers,
  BookOpen,
} from 'lucide-react';
import { flattenExamQuestions, renderRichText, SECTION_TYPE_LABELS } from './examUtils';

const ExamModeSelector = ({ data, onSelectMode, onHome }) => {
  const sections = data?.sections || [];
  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const totalQuestions = flatQuestions.length;
  const durationMinutes = Number(data?.duration_minutes) || 0;

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-6 max-w-5xl mx-auto">
      {/* Back button */}
      <div className="mb-6">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold border border-white/20 backdrop-blur-md transition-all cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Quay lại danh sách Đề thi</span>
        </button>
      </div>

      {/* Exam overview card */}
      <div className="rounded-3xl bg-white/95 backdrop-blur-md border border-white/70 shadow-2xl p-6 sm:p-8 mb-8">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
            <FileText size={13} />
            {totalQuestions} câu hỏi
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold">
            <Layers size={13} />
            {sections.length} phần
          </span>
          {durationMinutes > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Clock size={13} />
              {durationMinutes} phút
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 m-0 leading-tight">
          {data?.title || 'Đề thi'}
        </h1>

        {data?.description && (
          <div className="mt-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-600 text-sm leading-relaxed flex items-start gap-2.5">
            <BookOpen size={17} className="text-indigo-500 shrink-0 mt-0.5" />
            <div>{renderRichText(data.description)}</div>
          </div>
        )}

        {sections.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {sections.map((sec, idx) => (
              <span
                key={sec.id || idx}
                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
              >
                P{idx + 1}: {SECTION_TYPE_LABELS[sec.type] || sec.title} ({sec.questions?.length || 0})
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Mode Buttons */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl mx-auto">
        <button
          type="button"
          onClick={() => onSelectMode('real')}
          className="w-full py-3.5 px-4 sm:px-6 rounded-xl bg-white/95 hover:bg-white text-indigo-700 font-bold text-base sm:text-lg shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer border border-white/80 hover:-translate-y-0.5 whitespace-nowrap"
        >
          Thi thực tế
        </button>

        <button
          type="button"
          onClick={() => onSelectMode('practice')}
          className="w-full py-3.5 px-4 sm:px-6 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-bold text-base sm:text-lg shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer border border-sky-300/40 hover:-translate-y-0.5 whitespace-nowrap"
        >
          Luyện tập
        </button>
      </div>
    </div>
  );
};

export default ExamModeSelector;
