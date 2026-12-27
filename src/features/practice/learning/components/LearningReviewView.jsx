import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Sun,
  Moon,
  HelpCircle,
} from 'lucide-react';
import LearnQuestionCard from './learn/LearnQuestionCard';
import { SubjectToolbarButton } from '@/features/practice/learning/core/SubjectToolbar';

/**
 * Unified mobile-first review screen for completed Learning sessions
 * (used by both PracticeModeView and LearnStageRunner).
 *
 * Each item in `items` has shape:
 * {
 *   id: string,
 *   question: object,
 *   questionIndex: number,
 *   totalInGroup?: number,
 *   stageLabel?: string,
 *   userAnswer: any,
 *   gradeResult: object,
 *   isUnanswered?: boolean,
 * }
 */
const LearningReviewView = ({
  items = [],
  initialFilter = 'all', // 'all' | 'wrong' | 'correct'
  initialIndex = 0,
  title = 'Xem lại bài làm',
  backLabel = 'Kết quả',
  onClose,
  isLightMode = true,
  onToggleTheme,
}) => {
  const [filter, setFilter] = useState(initialFilter);
  const [currentIdx, setCurrentIdx] = useState(initialIndex);
  const stripRef = useRef(null);
  const topAnchorRef = useRef(null);

  const counts = useMemo(() => {
    const correct = items.filter((it) => it.gradeResult?.isCorrect).length;
    const wrong = items.length - correct;
    return { all: items.length, correct, wrong };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'wrong') return items.filter((it) => !it.gradeResult?.isCorrect);
    if (filter === 'correct') return items.filter((it) => it.gradeResult?.isCorrect);
    return items;
  }, [items, filter]);

  useEffect(() => {
    setFilter(initialFilter);
    setCurrentIdx(initialIndex);
  }, [initialFilter, initialIndex]);

  const handleSelectFilter = (nextFilter) => {
    setFilter(nextFilter);
    setCurrentIdx(0);
  };

  useEffect(() => {
    if (currentIdx >= filteredItems.length && filteredItems.length > 0) {
      setCurrentIdx(0);
    }
  }, [currentIdx, filteredItems.length]);

  // Auto-scroll active chip into view in horizontal strip
  useEffect(() => {
    const container = stripRef.current;
    if (!container) return;
    const activeEl = container.querySelector('[data-active="true"]');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentIdx, filter]);

  // Scroll content to top when changing reviewed question
  useEffect(() => {
    const el = topAnchorRef.current;
    if (!el) return;
    const scrollParent = el.closest('.overflow-y-auto');
    if (scrollParent) {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentIdx, filter]);

  const activeItem = filteredItems[currentIdx] || null;
  const isWideQuestion =
    activeItem?.question?.type === 'reading_comprehension' ||
    activeItem?.question?.type === 'reading_cloze' ||
    activeItem?.question?.type === 'sentence_order';

  return (
    <div ref={topAnchorRef} className="w-full min-h-full flex flex-col">
      {/* Compact Sticky Top Bar */}
      <div
        className={`sticky top-0 z-30 border-b transition-colors ${
          isLightMode
            ? 'bg-white border-slate-200 shadow-xs'
            : 'bg-[#070b24] border-slate-800 shadow-md'
        }`}
      >
        {/* Row 1: Back + Title + Filter Pills (desktop) + Theme */}
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto px-2.5 sm:px-4 h-11 flex items-center justify-between gap-2`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
                isLightMode
                  ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                  : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
              }`}
            >
              <ArrowLeft size={14} />
              <span>{backLabel}</span>
            </button>

            <span
              className={`text-xs sm:text-sm font-extrabold truncate ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {title}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact Filter Pills */}
            <div
              className={`flex items-center p-0.5 rounded-lg border text-[11px] font-bold ${
                isLightMode
                  ? 'bg-slate-100 border-slate-200'
                  : 'bg-slate-900 border-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => handleSelectFilter('all')}
                className={`px-2 py-1 rounded-md border-none cursor-pointer transition-colors ${
                  filter === 'all'
                    ? 'bg-indigo-600 text-white'
                    : isLightMode
                    ? 'bg-transparent text-slate-600'
                    : 'bg-transparent text-slate-300'
                }`}
              >
                Tất cả ({counts.all})
              </button>
              <button
                type="button"
                onClick={() => handleSelectFilter('wrong')}
                className={`px-2 py-1 rounded-md border-none cursor-pointer transition-colors ${
                  filter === 'wrong'
                    ? 'bg-rose-600 text-white'
                    : isLightMode
                    ? 'bg-transparent text-rose-600'
                    : 'bg-transparent text-rose-400'
                }`}
              >
                Sai ({counts.wrong})
              </button>
              <button
                type="button"
                onClick={() => handleSelectFilter('correct')}
                className={`hidden sm:inline-block px-2 py-1 rounded-md border-none cursor-pointer transition-colors ${
                  filter === 'correct'
                    ? 'bg-emerald-600 text-white'
                    : isLightMode
                    ? 'bg-transparent text-emerald-600'
                    : 'bg-transparent text-emerald-400'
                }`}
              >
                Đúng ({counts.correct})
              </button>
            </div>

            <SubjectToolbarButton isLightMode={isLightMode} compact />

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                aria-label={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-slate-900 border-cyan-500/40 text-yellow-300'
                }`}
              >
                {isLightMode ? <Moon size={14} /> : <Sun size={14} />}
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Horizontal Scrollable Question Chips */}
        {filteredItems.length > 0 && (
          <div
            ref={stripRef}
            className={`${
              isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
            } mx-auto px-2.5 sm:px-4 h-9 flex items-center gap-1.5 overflow-x-auto border-t ${
              isLightMode ? 'border-slate-100' : 'border-slate-800/80'
            }`}
            style={{ scrollbarWidth: 'none' }}
          >
            {filteredItems.map((item, idx) => {
              const isCurrent = idx === currentIdx;
              const isCorrect = Boolean(item.gradeResult?.isCorrect);
              const isUnanswered = Boolean(item.isUnanswered);

              let chipClass = '';
              if (isCorrect) {
                chipClass = isCurrent
                  ? 'bg-emerald-600 border-emerald-600 text-white ring-2 ring-emerald-300/80'
                  : isLightMode
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300';
              } else if (isUnanswered) {
                chipClass = isCurrent
                  ? 'bg-slate-600 border-slate-600 text-white ring-2 ring-slate-300/80'
                  : isLightMode
                  ? 'bg-slate-100 border-slate-300 text-slate-600'
                  : 'bg-slate-800 border-slate-700 text-slate-300';
              } else {
                chipClass = isCurrent
                  ? 'bg-rose-600 border-rose-600 text-white ring-2 ring-rose-300/80'
                  : isLightMode
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-300';
              }

              return (
                <button
                  key={item.id || idx}
                  type="button"
                  data-active={isCurrent ? 'true' : 'false'}
                  onClick={() => setCurrentIdx(idx)}
                  className={`shrink-0 min-w-[28px] h-6 px-2 rounded-md border text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-all ${chipClass}`}
                >
                  <span>{item.shortLabel || item.questionIndex + 1}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Reviewed Question Content */}
      <div
        className={`flex-1 w-full ${
          isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
        } mx-auto px-0 sm:px-4 py-0 sm:py-4`}
      >
        {!activeItem ? (
          <div
            className={`m-3 sm:m-0 rounded-2xl border p-8 text-center flex flex-col items-center gap-2 ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-600'
                : 'bg-[#08102d] border-slate-800 text-slate-300'
            }`}
          >
            {filter === 'wrong' ? (
              <>
                <CheckCircle2 size={28} className="text-emerald-500" />
                <div className="text-sm font-bold">Không có câu nào sai!</div>
              </>
            ) : (
              <>
                <HelpCircle size={28} className="text-slate-400" />
                <div className="text-sm font-bold">Không có câu hỏi nào trong mục này.</div>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Compact context bar if item belongs to a stage or was skipped */}
            {(activeItem.stageLabel || activeItem.isUnanswered) && (
              <div
                className={`px-3 py-1.5 sm:px-1 sm:pb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                  isLightMode ? 'bg-slate-50 sm:bg-transparent border-b sm:border-b-0 border-slate-200' : 'bg-[#060c24] sm:bg-transparent border-b sm:border-b-0 border-slate-800'
                }`}
              >
                {activeItem.stageLabel && (
                  <span className="text-indigo-600 dark:text-cyan-300">
                    {activeItem.stageLabel}
                  </span>
                )}
                {activeItem.isUnanswered && (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <XCircle size={13} />
                    <span>Chưa trả lời câu này</span>
                  </span>
                )}
              </div>
            )}

            <LearnQuestionCard
              key={`review_${activeItem.id || currentIdx}`}
              question={activeItem.question}
              questionIndex={activeItem.questionIndex}
              totalQuestions={activeItem.totalInGroup || items.length}
              answer={activeItem.userAnswer}
              onChange={() => {}}
              checked={true}
              gradeResult={activeItem.gradeResult}
              isUnanswered={activeItem.isUnanswered}
              isLightMode={isLightMode}
              mobileStickyTopClass={filteredItems.length > 0 ? 'top-[82px]' : 'top-[45px]'}
            />
          </div>
        )}
      </div>

      {/* Compact Sticky Bottom Bar */}
      <div
        className={`sticky bottom-0 z-20 border-t px-2.5 sm:px-4 py-2 ${
          isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
        }`}
      >
        <div
          className={`${
            isWideQuestion ? 'max-w-6xl' : 'max-w-4xl'
          } mx-auto flex items-center justify-between gap-2`}
        >
          <button
            type="button"
            disabled={currentIdx <= 0}
            onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
            className={`h-10 sm:h-11 px-3.5 sm:px-4 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0 ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-700'
                : 'bg-slate-900 border-slate-700 text-slate-200'
            }`}
          >
            <ArrowLeft size={15} />
            <span>Trước</span>
          </button>

          <span
            className={`text-xs font-bold tabular-nums ${
              isLightMode ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            {filteredItems.length > 0 ? `${currentIdx + 1} / ${filteredItems.length}` : '0 / 0'}
          </span>

          {currentIdx < filteredItems.length - 1 ? (
            <button
              type="button"
              onClick={() =>
                setCurrentIdx((prev) => Math.min(filteredItems.length - 1, prev + 1))
              }
              className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer border-none shrink-0"
            >
              <span>Tiếp</span>
              <ArrowRight size={15} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="h-10 sm:h-11 px-4 sm:px-5 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-1 cursor-pointer border-none shrink-0"
            >
              <span>Xong</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default LearningReviewView;
