import React, { useMemo } from 'react';
import dayjs from 'dayjs';
import {
  ArrowLeft,
  Clock,
  FileText,
  Layers,
  ClipboardCheck,
  Dumbbell,
  ChevronRight,
  Eye,
  Presentation,
  Printer,
  Edit3,
} from 'lucide-react';
import { flattenExamQuestions, SECTION_TYPE_LABELS } from './examUtils';

const formatAttemptMeta = (attempt) => {
  if (!attempt) return '';
  const score = `${attempt.scoreOutOf10 ?? 0}/10đ`;
  const time = attempt.submittedAt ? dayjs(attempt.submittedAt).format('DD/MM HH:mm') : '';
  return time ? `${score} • ${time}` : score;
};

const ExamModeSelector = ({
  data,
  savedAttempts = {},
  onSelectMode,
  onReviewAttempt,
  onHome,
  isAdmin = false,
  onOpenProjector = null,
  onOpenPrint = null,
  onOpenQuickEdit = null,
}) => {
  const sections = data?.sections || [];
  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const totalQuestions = flatQuestions.length;
  const durationMinutes = Number(data?.duration_minutes) || 0;

  const realAttempt = savedAttempts?.real || null;
  const practiceAttempt = savedAttempts?.practice || null;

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

      {/* Admin-only Teaching Toolbar */}
      {isAdmin && (
        <div className="mb-4 p-3 rounded-2xl bg-purple-950/55 border border-purple-300/35 backdrop-blur-md flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-purple-200 mr-1">
            Giảng dạy (Admin):
          </span>
          {onOpenProjector && (
            <button
              type="button"
              onClick={onOpenProjector}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold border-none cursor-pointer shadow-xs"
            >
              <Presentation size={14} />
              <span>Chiếu chữa đề</span>
            </button>
          )}
          {onOpenPrint && (
            <button
              type="button"
              onClick={onOpenPrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 text-slate-800 hover:bg-white text-xs font-bold border-none cursor-pointer shadow-xs"
            >
              <Printer size={14} />
              <span>In / PDF</span>
            </button>
          )}
          {onOpenQuickEdit && (
            <button
              type="button"
              onClick={onOpenQuickEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-400/95 text-slate-900 hover:bg-amber-300 text-xs font-bold border-none cursor-pointer shadow-xs"
            >
              <Edit3 size={14} />
              <span>Sửa nhanh câu</span>
            </button>
          )}
        </div>
      )}

      {/* Primary Mode Action Cards (immediately above the fold on mobile) */}
      <div className="flex flex-col gap-3 mb-5">
        <div className="rounded-2xl bg-white border-2 border-indigo-200 hover:border-indigo-500 shadow-md overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => onSelectMode('real')}
            className="w-full p-4 bg-transparent border-none text-left flex items-center gap-3.5 active:bg-indigo-50/40 transition-colors cursor-pointer"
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

          {realAttempt && onReviewAttempt && (
            <div className="px-4 py-2 border-t border-indigo-100 bg-indigo-50/50 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 truncate">
                Gần nhất: <strong className="text-indigo-700">{formatAttemptMeta(realAttempt)}</strong>
              </span>
              <button
                type="button"
                onClick={() => onReviewAttempt(realAttempt, 'all')}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <Eye size={13} />
                <span>Xem lại bài làm</span>
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border-2 border-sky-200 hover:border-sky-500 shadow-md overflow-hidden transition-all">
          <button
            type="button"
            onClick={() => onSelectMode('practice')}
            className="w-full p-4 bg-transparent border-none text-left flex items-center gap-3.5 active:bg-sky-50/40 transition-colors cursor-pointer"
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

          {practiceAttempt && onReviewAttempt && (
            <div className="px-4 py-2 border-t border-sky-100 bg-sky-50/50 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600 truncate">
                Gần nhất: <strong className="text-sky-700">{formatAttemptMeta(practiceAttempt)}</strong>
              </span>
              <button
                type="button"
                onClick={() => onReviewAttempt(practiceAttempt, 'all')}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <Eye size={13} />
                <span>Xem lại bài làm</span>
              </button>
            </div>
          )}
        </div>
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
