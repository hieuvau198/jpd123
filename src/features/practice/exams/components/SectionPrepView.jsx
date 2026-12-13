import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from 'lucide-react';
import { renderRichText } from './examUtils';

const DEFAULT_ITEMS_PER_PAGE = {
  vocabulary: { mobile: 5, tablet: 8, desktop: 12 },
  guide: { mobile: 1, tablet: 2, desktop: 2 },
  mixed: { mobile: 3, tablet: 6, desktop: 8 },
};

const getBreakpoint = (width) => {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
};

const usePrepViewport = () => {
  const [breakpoint, setBreakpoint] = useState(() =>
    typeof window !== 'undefined' ? getBreakpoint(window.innerWidth) : 'desktop'
  );

  useEffect(() => {
    const handleResize = () => {
      setBreakpoint(getBreakpoint(window.innerWidth));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return breakpoint;
};

const resolvePerPage = (prep, breakpoint) => {
  const kind = DEFAULT_ITEMS_PER_PAGE[prep?.kind] ? prep.kind : 'mixed';
  const defaults = DEFAULT_ITEMS_PER_PAGE[kind];
  const custom = prep?.items_per_page || {};

  if (breakpoint === 'mobile') {
    return Math.max(1, Number(custom.mobile) || defaults.mobile);
  }
  if (breakpoint === 'tablet') {
    if (custom.tablet) return Math.max(1, Number(custom.tablet));
    if (custom.mobile && custom.desktop) {
      return Math.max(1, Math.ceil((Number(custom.mobile) + Number(custom.desktop)) / 2));
    }
    return Math.max(1, Number(custom.mobile) || defaults.tablet);
  }
  return Math.max(1, Number(custom.desktop) || defaults.desktop);
};

const SectionPrepView = ({
  section,
  sectionIndex,
  isLightMode = true,
  onContinue,
  isReviewMode = false,
}) => {
  const breakpoint = usePrepViewport();
  const prep = section?.practice_prep || {};
  const items = useMemo(
    () => (Array.isArray(prep.items) ? prep.items : []),
    [prep.items]
  );

  const perPage = useMemo(() => resolvePerPage(prep, breakpoint), [prep, breakpoint]);

  const pages = useMemo(() => {
    if (items.length === 0) return [[]];
    const result = [];
    for (let i = 0; i < items.length; i += perPage) {
      result.push(items.slice(i, i + perPage));
    }
    return result;
  }, [items, perPage]);

  const [pageIndex, setPageIndex] = useState(0);

  // Reset to page 0 when switching sections
  useEffect(() => {
    setPageIndex(0);
  }, [section?.id, sectionIndex]);

  // Clamp pageIndex when viewport resize changes total pages
  useEffect(() => {
    if (pageIndex >= pages.length) {
      setPageIndex(Math.max(0, pages.length - 1));
    }
  }, [pageIndex, pages.length]);

  // Lock background page scroll while fullscreen prep view is mounted
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const totalPages = pages.length;
  const currentItems = pages[pageIndex] || [];
  const isFirstPage = pageIndex === 0;
  const isLastPage = pageIndex >= totalPages - 1;

  // Keyboard navigation: ArrowLeft / ArrowRight / Enter / Escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.isComposing || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
      const tagName = e.target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA') return;

      if (e.key === 'ArrowRight') {
        if (!isLastPage) {
          e.preventDefault();
          setPageIndex((prev) => Math.min(totalPages - 1, prev + 1));
        }
      } else if (e.key === 'ArrowLeft') {
        if (!isFirstPage) {
          e.preventDefault();
          setPageIndex((prev) => Math.max(0, prev - 1));
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!isLastPage) {
          setPageIndex((prev) => Math.min(totalPages - 1, prev + 1));
        } else if (onContinue) {
          onContinue();
        }
      } else if (e.key === 'Escape' && isReviewMode && onContinue) {
        e.preventDefault();
        onContinue();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isReviewMode, isFirstPage, isLastPage, totalPages, onContinue]);

  const hasVocabItems = currentItems.some((it) => Boolean(it?.term));
  const hasGuideItems = currentItems.some((it) => Boolean(it?.heading));

  const gridClass = useMemo(() => {
    if (hasVocabItems && !hasGuideItems) {
      if (currentItems.length >= 9) {
        return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3';
      }
      return 'grid grid-cols-1 sm:grid-cols-2 gap-3';
    }
    if (currentItems.length <= 1) {
      return 'grid grid-cols-1 max-w-3xl mx-auto w-full gap-4';
    }
    if (currentItems.length === 2) {
      return 'grid grid-cols-1 lg:grid-cols-2 gap-4';
    }
    return 'grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4';
  }, [hasVocabItems, hasGuideItems, currentItems.length]);

  const rootBg = isLightMode
    ? 'bg-slate-50 text-slate-900'
    : 'bg-[#0b1120] text-slate-100';

  const barBg = isLightMode
    ? 'bg-white border-slate-200'
    : 'bg-[#111936] border-slate-800';

  const vocabCardSurface = isLightMode
    ? 'bg-white border-slate-200/90 shadow-xs'
    : 'bg-[#152042] border-slate-700/80';

  const guideCardSurface = isLightMode
    ? 'bg-white border-slate-200/90 shadow-xs'
    : 'bg-[#152042] border-slate-700/80';

  return (
    <div className={`fixed inset-0 z-[100] h-[100dvh] w-full flex flex-col ${rootBg}`}>
      {/* Minimal Header */}
      <header className={`shrink-0 border-b px-4 sm:px-6 lg:px-8 py-3 ${barBg}`}>
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-3">
          <h2
            className={`text-base sm:text-lg font-extrabold m-0 leading-snug truncate ${
              isLightMode ? 'text-slate-900' : 'text-slate-50'
            }`}
          >
            {prep.title || section?.title || `Phần ${sectionIndex + 1}`}
          </h2>

          {totalPages > 1 && (
            <div className="shrink-0 flex items-center gap-1.5">
              {pages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Trang ${idx + 1}`}
                  onClick={() => setPageIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer border-none p-0 ${
                    idx === pageIndex
                      ? isLightMode
                        ? 'w-6 bg-indigo-600'
                        : 'w-6 bg-sky-400'
                      : isLightMode
                      ? 'w-2 bg-slate-300 hover:bg-slate-400'
                      : 'w-2 bg-slate-600 hover:bg-slate-500'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Maximized Paginated Content Area */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
        <div className="max-w-6xl mx-auto w-full min-h-full flex flex-col justify-center">
          <div className={gridClass}>
            {currentItems.map((item, idx) => {
              if (item?.term) {
                return (
                  <div
                    key={`${pageIndex}-${idx}`}
                    className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col gap-1.5 transition-colors ${vocabCardSurface}`}
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span
                          className={`font-extrabold text-base sm:text-[17px] ${
                            isLightMode ? 'text-indigo-700' : 'text-sky-300'
                          }`}
                        >
                          {item.term}
                        </span>
                        {item.pos && (
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-bold uppercase ${
                              isLightMode
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200/70'
                                : 'bg-sky-950/80 text-sky-200 border border-sky-700/60'
                            }`}
                          >
                            {item.pos}
                          </span>
                        )}
                      </div>
                      {item.phonetic && (
                        <span
                          className={`text-xs sm:text-sm font-mono ${
                            isLightMode ? 'text-slate-600' : 'text-slate-300'
                          }`}
                        >
                          {item.phonetic}
                        </span>
                      )}
                    </div>
                    {item.meaning && (
                      <div
                        className={`text-sm sm:text-[15px] font-semibold leading-snug ${
                          isLightMode ? 'text-slate-800' : 'text-slate-100'
                        }`}
                      >
                        {renderRichText(item.meaning)}
                      </div>
                    )}
                    {item.note && (
                      <div
                        className={`text-xs sm:text-sm leading-snug pt-0.5 ${
                          isLightMode ? 'text-slate-600' : 'text-slate-300'
                        }`}
                      >
                        {renderRichText(item.note)}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div
                  key={`${pageIndex}-${idx}`}
                  className={`rounded-2xl border p-4 sm:p-5 flex flex-col gap-3 ${guideCardSurface}`}
                >
                  {item?.heading && (
                    <div className="flex items-start gap-2.5">
                      <BookMarked
                        size={18}
                        className={`shrink-0 mt-0.5 ${
                          isLightMode ? 'text-indigo-600' : 'text-sky-400'
                        }`}
                      />
                      <h3
                        className={`text-base sm:text-lg font-extrabold m-0 leading-snug ${
                          isLightMode ? 'text-slate-900' : 'text-slate-50'
                        }`}
                      >
                        {item.heading}
                      </h3>
                    </div>
                  )}

                  {item?.formula && (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl border font-mono text-xs sm:text-sm font-bold leading-relaxed ${
                        isLightMode
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-950'
                          : 'bg-[#0d1633] border-sky-500/40 text-sky-100'
                      }`}
                    >
                      {renderRichText(item.formula)}
                    </div>
                  )}

                  {item?.explanation && (
                    <div
                      className={`text-sm sm:text-[15px] leading-relaxed ${
                        isLightMode ? 'text-slate-700' : 'text-slate-200'
                      }`}
                    >
                      {renderRichText(item.explanation)}
                    </div>
                  )}

                  {item?.example && (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl border text-sm leading-relaxed flex items-start gap-2.5 ${
                        isLightMode
                          ? 'bg-amber-50 border-amber-300/80 text-amber-950'
                          : 'bg-amber-950/40 border-amber-500/40 text-amber-100'
                      }`}
                    >
                      <Lightbulb
                        size={16}
                        className={`shrink-0 mt-0.5 ${
                          isLightMode ? 'text-amber-600' : 'text-amber-400'
                        }`}
                      />
                      <div>{renderRichText(item.example)}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>

      {/* Clean Bottom Navigation Bar: Trang trước / Trang kế / Làm tiếp */}
      <footer className={`shrink-0 border-t px-4 sm:px-6 lg:px-8 py-3 ${barBg}`}>
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-2 sm:gap-3">
          {totalPages > 1 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isFirstPage}
                onClick={() => setPageIndex((prev) => Math.max(0, prev - 1))}
                className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  isLightMode
                    ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    : 'bg-[#172142] border-slate-700 text-slate-200 hover:border-sky-400/60'
                }`}
              >
                <ChevronLeft size={16} />
                <span>Trang trước</span>
              </button>

              <button
                type="button"
                disabled={isLastPage}
                onClick={() => setPageIndex((prev) => Math.min(totalPages - 1, prev + 1))}
                className={`inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  isLightMode
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-800 hover:bg-indigo-100'
                    : 'bg-sky-950/70 border-sky-500/50 text-sky-200 hover:bg-sky-900/70'
                }`}
              >
                <span>Trang kế</span>
                <ChevronRight size={16} />
              </button>
            </div>
          ) : (
            <div />
          )}

          {onContinue && (
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-extrabold shadow-sm transition-all cursor-pointer border-none"
            >
              <span>Làm tiếp</span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};

export default SectionPrepView;
