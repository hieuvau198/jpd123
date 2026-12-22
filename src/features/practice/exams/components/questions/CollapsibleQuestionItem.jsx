import React from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, CheckCircle2, XCircle } from 'lucide-react';
import { isQuestionAnswered } from '@/features/practice/exams/components/examUtils';

const getPlainPreview = (question, qNumber, fallbackLabel) => {
  const raw =
    question?.prompt ||
    question?.original_sentence ||
    question?.meaning ||
    (Array.isArray(question?.words) && question.words.length > 0
      ? question.words.join(' / ')
      : Array.isArray(question?.items) && question.items.length > 0
      ? question.items.map((it) => it?.text || '').filter(Boolean).join(' · ')
      : '');
  const cleaned = String(raw)
    .replace(/\\n|\n/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*/g, '')
    .replace(/\[\[(.*?)\]\]/g, '$1')
    .replace(/\[([A-D]):([^\]]+)\]/g, '$2')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned) return cleaned;
  return fallbackLabel || `Câu hỏi số ${qNumber}`;
};

const getCompactAnswerBadge = (question, type, value) => {
  if (!isQuestionAnswered(question, type, value)) return null;

  if (Array.isArray(value)) {
    return 'Đã xếp';
  }

  const str = String(value).trim();
  if (!str) return null;

  // If it's a single option ID like A/B/C/D, return as-is
  if (/^[A-Za-z0-9]{1,3}$/.test(str)) {
    return str.toUpperCase();
  }

  return str.length > 12 ? `${str.slice(0, 12)}…` : str;
};

/**
 * Compact, flat, full-row-tap collapsible question row for mobile view.
 * Avoids nested cards by separating items with thin hairlines.
 */
const CollapsibleQuestionItem = ({
  item,
  value,
  submitted,
  result,
  isLightMode = true,
  isOpen = false,
  onToggle,
  hasPrev = false,
  hasNext = false,
  onPrev,
  onNext,
  fallbackLabel,
  scrollMarginClass = 'scroll-mt-36',
  children,
}) => {
  const answered = isQuestionAnswered(item.question, item.type, value);
  const answerBadge = getCompactAnswerBadge(item.question, item.type, value);
  const previewText = getPlainPreview(item.question, item.number, fallbackLabel);

  const badgeClass = submitted
    ? result?.isCorrect
      ? 'bg-emerald-500 text-white'
      : 'bg-rose-500 text-white'
    : answered
    ? 'bg-indigo-600 text-white'
    : isOpen
    ? isLightMode
      ? 'bg-indigo-100 text-indigo-700'
      : 'bg-indigo-900/80 text-cyan-300'
    : isLightMode
    ? 'bg-slate-100 text-slate-600'
    : 'bg-slate-800 text-slate-300';

  const rowBgClass = isOpen
    ? isLightMode
      ? 'bg-indigo-50/40'
      : 'bg-[#0b133d]/80'
    : isLightMode
    ? 'bg-white active:bg-slate-50'
    : 'bg-[#060b26] active:bg-[#0b133d]/60';

  return (
    <div
      id={`exam-q-${item.number}`}
      className={`${scrollMarginClass} transition-colors ${rowBgClass}`}
    >
      {/* Full-row tap header */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-3.5 py-3 flex items-center gap-2.5 text-left bg-transparent border-none cursor-pointer select-none"
      >
        <span
          className={`shrink-0 inline-flex items-center justify-center min-w-[28px] h-7 px-1.5 rounded-lg text-xs font-bold transition-colors ${badgeClass}`}
        >
          {item.number}
        </span>

        <span
          className={`flex-1 min-w-0 text-sm leading-snug truncate ${
            isOpen
              ? isLightMode
                ? 'font-semibold text-indigo-950'
                : 'font-semibold text-white'
              : isLightMode
              ? 'font-medium text-slate-700'
              : 'font-medium text-slate-200'
          }`}
        >
          {previewText}
        </span>

        <div className="shrink-0 flex items-center gap-1.5">
          {submitted ? (
            result?.isCorrect ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                {answerBadge && <span>{answerBadge}</span>}
                <CheckCircle2 size={13} />
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                <span>{answerBadge || 'Trống'}</span>
                <XCircle size={13} />
              </span>
            )
          ) : answerBadge ? (
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold max-w-[84px] truncate ${
                isLightMode
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-cyan-500/20 text-cyan-300'
              }`}
            >
              {answerBadge}
            </span>
          ) : null}

          <ChevronDown
            size={16}
            className={`transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            } ${isLightMode ? 'text-slate-400' : 'text-slate-500'}`}
          />
        </div>
      </button>

      {/* Dropdown content */}
      {isOpen && (
        <div className="px-3.5 pb-3.5 pt-0.5">
          {children}

          {(hasPrev || hasNext) && (
            <div
              className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 ${
                isLightMode ? 'border-slate-200/80' : 'border-slate-800/80'
              }`}
            >
              <button
                type="button"
                disabled={!hasPrev}
                onClick={onPrev}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  !hasPrev
                    ? 'opacity-35 cursor-not-allowed border-transparent'
                    : isLightMode
                    ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100 cursor-pointer'
                    : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800 cursor-pointer'
                }`}
              >
                <ChevronLeft size={14} />
                <span>Câu trước</span>
              </button>

              <button
                type="button"
                disabled={!hasNext}
                onClick={onNext}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  !hasNext
                    ? 'opacity-35 cursor-not-allowed border-transparent'
                    : isLightMode
                    ? 'bg-indigo-600 border-indigo-600 text-white active:bg-indigo-700 cursor-pointer'
                    : 'bg-cyan-600 border-cyan-500 text-white active:bg-cyan-700 cursor-pointer'
                }`}
              >
                <span>Câu tiếp</span>
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CollapsibleQuestionItem;
