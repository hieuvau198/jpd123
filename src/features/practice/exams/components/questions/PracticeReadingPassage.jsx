import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Languages,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { renderRichText } from '../examUtils';
import {
  getHintColorTheme,
  getQuestionPassageHints,
  resolvePassageHighlights,
  splitSegmentsIntoParagraphs,
} from './readingHighlightUtils';

const HINTS_STORAGE_KEY = 'exam_practice_reading_hints';

const PracticeReadingPassage = ({
  currentItem,
  currentIndex,
  sectionQuestions = [],
  currentAnswer,
  checked,
  currentResult,
  masteredIds,
  solvedAnswers,
  isLightMode = true,
  isCompactViewport = false,
  getOptionDisplayText,
  onHintUsed = null,
}) => {
  const section = currentItem?.section;
  const passageText = section?.passage || '';
  const isCloze = currentItem?.sectionType === 'reading_cloze';
  const passageTitle =
    section?.passage_title || (isCloze ? 'Đoạn văn điền từ' : 'Đoạn văn đọc hiểu');

  // Mobile passage height state: 'split' (default) | 'expanded' | 'collapsed'
  const [passageMode, setPassageMode] = useState('split');
  // Toggle whether sentence highlights + tap-to-translate support are shown
  const [hintsEnabled, setHintsEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(HINTS_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  // null = collapsed dock, number = selected highlight displayIndex, 'all' = show all parts
  const [activeHintIndex, setActiveHintIndex] = useState(null);

  const passageScrollRef = useRef(null);
  const currentBlankRef = useRef(null);
  const hintSpanRefs = useRef({});

  const rawHints = useMemo(
    () => getQuestionPassageHints(currentItem?.question),
    [currentItem?.question]
  );

  const { hints: resolvedHints, segments } = useMemo(
    () => resolvePassageHighlights(passageText, rawHints),
    [passageText, rawHints]
  );

  const hasHints = resolvedHints.length > 0;
  const showHighlights = hasHints && hintsEnabled;

  // Reset mobile passage mode to split view when moving to a new reading section
  useEffect(() => {
    setPassageMode('split');
  }, [currentItem?.sectionId]);

  // Reset selected translation whenever switching question (never auto-open translation)
  useEffect(() => {
    setActiveHintIndex(null);
  }, [currentItem?.qId]);

  const toggleHintsEnabled = useCallback(() => {
    setHintsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HINTS_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (!next) {
        setActiveHintIndex(null);
      }
      return next;
    });
  }, []);

  const scrollElementIntoPassageCenter = useCallback((targetEl) => {
    const container = passageScrollRef.current;
    if (!container || !targetEl) return;
    const containerRect = container.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const relativeTop = targetRect.top - containerRect.top + container.scrollTop;
    const targetScrollTop = Math.max(
      0,
      relativeTop - container.clientHeight / 2 + targetRect.height / 2
    );
    container.scrollTo({ top: targetScrollTop, behavior: 'smooth' });
  }, []);

  // Auto-scroll to active cloze blank or first highlighted clue when question changes
  useEffect(() => {
    if (isCompactViewport && passageMode === 'collapsed') return;

    const rafId = requestAnimationFrame(() => {
      if (isCloze && currentBlankRef.current) {
        scrollElementIntoPassageCenter(currentBlankRef.current);
      } else if (showHighlights && hintSpanRefs.current[0]) {
        scrollElementIntoPassageCenter(hintSpanRefs.current[0]);
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [
    currentItem?.qId,
    isCloze,
    isCompactViewport,
    passageMode,
    showHighlights,
    scrollElementIntoPassageCenter,
  ]);

  const handleSelectHint = useCallback(
    (displayIndex, { scrollPassage = false } = {}) => {
      setActiveHintIndex((prev) => {
        const next = prev === displayIndex ? null : displayIndex;
        if (next !== null && !checked && onHintUsed) {
          onHintUsed();
        }
        return next;
      });
      if (scrollPassage && hintSpanRefs.current[displayIndex]) {
        requestAnimationFrame(() => {
          scrollElementIntoPassageCenter(hintSpanRefs.current[displayIndex]);
        });
      }
    },
    [scrollElementIntoPassageCenter, checked, onHintUsed]
  );

  // Render inline text with cloze blank pills when isCloze=true, otherwise renderRichText
  const renderSegmentInner = (text, keyPrefix) => {
    if (!isCloze) {
      return renderRichText(text);
    }

    const parts = text.split(/(\[(?:blank_)?\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(?:blank_)?(\d+)\]$/);
      if (!match) {
        return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{renderRichText(part)}</React.Fragment>;
      }

      const localIdx = parseInt(match[1], 10) - 1;
      const qItem =
        sectionQuestions.find((q) => q.questionIndexInSection === localIdx) ||
        sectionQuestions[localIdx];
      if (!qItem) return <span key={`${keyPrefix}-b-${idx}`}>{part}</span>;

      const isCurrentBlank = qItem.qId === currentItem.qId;

      if (isCurrentBlank) {
        const displayText = getOptionDisplayText(qItem.question, currentAnswer);
        const correctId = qItem.question.correct_answer || qItem.question.correct_option_id;
        const correctOptText = getOptionDisplayText(qItem.question, correctId);

        let pillStyle = isLightMode
          ? 'bg-indigo-100 border-indigo-500 text-indigo-900 ring-2 ring-indigo-300/70 font-bold'
          : 'bg-indigo-900/70 border-cyan-400 text-cyan-100 ring-2 ring-cyan-400/40 font-bold';

        if (checked) {
          pillStyle = currentResult?.isCorrect
            ? isLightMode
              ? 'bg-emerald-100 border-emerald-500 text-emerald-900 ring-2 ring-emerald-300/70 font-bold'
              : 'bg-emerald-900/70 border-emerald-400 text-emerald-200 ring-2 ring-emerald-400/40 font-bold'
            : isLightMode
            ? 'bg-rose-100 border-rose-500 text-rose-900 ring-2 ring-rose-300/70 font-bold'
            : 'bg-rose-900/70 border-rose-400 text-rose-200 ring-2 ring-rose-400/40 font-bold';
        }

        return (
          <span
            key={`${keyPrefix}-b-${idx}`}
            ref={currentBlankRef}
            className="inline-flex items-center flex-wrap gap-1 mx-1 align-baseline no-underline"
          >
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-sm no-underline ${pillStyle}`}
            >
              <span className="opacity-75">({currentIndex + 1})</span>
              <span>{displayText ? renderRichText(displayText) : '______'}</span>
            </span>
            {checked && !currentResult?.isCorrect && correctOptText && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-sm font-bold no-underline ${
                  isLightMode
                    ? 'bg-emerald-100 border-emerald-500 text-emerald-900'
                    : 'bg-emerald-900/70 border-emerald-400 text-emerald-200'
                }`}
              >
                → {renderRichText(correctOptText)}
              </span>
            )}
          </span>
        );
      }

      const isMasteredOther = masteredIds.has(qItem.qId);
      const solvedText = isMasteredOther
        ? getOptionDisplayText(qItem.question, solvedAnswers[qItem.qId])
        : null;

      return (
        <span
          key={`${keyPrefix}-b-${idx}`}
          className={`inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded-md border text-xs font-semibold align-baseline no-underline ${
            isMasteredOther
              ? isLightMode
                ? 'bg-emerald-50/80 border-emerald-300 text-emerald-800'
                : 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
              : isLightMode
              ? 'bg-white/80 border-slate-300 text-slate-500'
              : 'bg-slate-900/60 border-slate-700 text-slate-400'
          }`}
        >
          <span>{solvedText ? renderRichText(solvedText) : '___'}</span>
        </span>
      );
    });
  };

  const renderSegmentList = (segList, listKey) =>
    segList.map((seg, idx) => {
      const segKey = `${listKey}-${idx}`;
      if (seg.type !== 'hint' || !showHighlights) {
        return (
          <React.Fragment key={segKey}>
            {renderSegmentInner(seg.text, segKey)}
          </React.Fragment>
        );
      }

      const isSelected = activeHintIndex === seg.displayIndex || activeHintIndex === 'all';
      const theme = getHintColorTheme(seg.color, isLightMode);
      const showNumberBadge = resolvedHints.length > 1 && !seg.isContinuation;

      return (
        <span
          key={`${currentItem?.qId || 'q'}-${segKey}`}
          ref={(el) => {
            if (!seg.isContinuation) {
              if (el) {
                hintSpanRefs.current[seg.displayIndex] = el;
              } else if (hintSpanRefs.current[seg.displayIndex]) {
                delete hintSpanRefs.current[seg.displayIndex];
              }
            }
          }}
          role="button"
          tabIndex={0}
          title="Bấm để xem nghĩa tiếng Việt"
          onClick={() => handleSelectHint(seg.displayIndex)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              handleSelectHint(seg.displayIndex);
            }
          }}
          className={`rounded px-1 py-0.5 -mx-0.5 cursor-pointer transition-all underline decoration-dotted decoration-2 underline-offset-4 box-decoration-clone ${
            isSelected ? theme.spanActive : theme.span
          }`}
        >
          {showNumberBadge && (
            <span
              className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-extrabold mr-1 align-text-top select-none ${theme.badge}`}
            >
              {seg.displayIndex + 1}
            </span>
          )}
          {renderSegmentInner(seg.text, segKey)}
        </span>
      );
    });

  const renderBody = () => {
    if (!isCloze) {
      const paragraphs = showHighlights
        ? splitSegmentsIntoParagraphs(passageText, segments)
        : passageText
            .split(/\n\s*\n/)
            .map((para) => [{ type: 'plain', text: para }]);

      return (
        <div className="space-y-3 text-[15px] sm:text-base lg:text-[17px] leading-relaxed text-justify">
          {paragraphs.map((paraSegs, idx) => (
            <p key={idx} className="m-0">
              {renderSegmentList(paraSegs, `p${idx}`)}
            </p>
          ))}
        </div>
      );
    }

    const clozeSegments = showHighlights
      ? segments
      : [{ type: 'plain', text: passageText }];

    return (
      <div className="text-[15px] sm:text-base lg:text-[17px] leading-[2.05] text-justify whitespace-pre-wrap">
        {renderSegmentList(clozeSegments, 'cloze')}
      </div>
    );
  };

  // Translation dock pinned inside the bottom of the passage card
  const renderTranslationDock = () => {
    if (!showHighlights) return null;

    // Idle 1-line compact prompt bar
    if (activeHintIndex === null) {
      return (
        <div
          className={`shrink-0 px-3 py-1.5 border-t flex items-center justify-between gap-2 text-[11px] sm:text-xs ${
            isLightMode
              ? 'bg-white/90 border-amber-200/90 text-slate-600'
              : 'bg-[#0b153b] border-slate-700/80 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-0.5 shrink-0">
              {resolvedHints.slice(0, 4).map((h) => {
                const t = getHintColorTheme(h.color, isLightMode);
                return (
                  <span
                    key={h.displayIndex}
                    className={`w-2 h-2 rounded-full ${t.dot}`}
                  />
                );
              })}
            </span>
            <span className="truncate font-medium">
              Chạm phần tô màu để xem nghĩa
            </span>
          </div>

          <div className="shrink-0 flex items-center gap-1">
            {resolvedHints.length === 1 ? (
              <button
                type="button"
                onClick={() => handleSelectHint(0, { scrollPassage: true })}
                className={`px-2 py-0.5 rounded-md border text-[11px] font-bold cursor-pointer transition-colors ${
                  getHintColorTheme(resolvedHints[0].color, isLightMode).chip
                }`}
              >
                Xem nghĩa
              </button>
            ) : (
              resolvedHints.map((h) => {
                const t = getHintColorTheme(h.color, isLightMode);
                return (
                  <button
                    key={h.displayIndex}
                    type="button"
                    onClick={() => handleSelectHint(h.displayIndex, { scrollPassage: true })}
                    className={`w-6 h-5 rounded-md border text-[11px] font-extrabold cursor-pointer transition-colors flex items-center justify-center ${t.chip}`}
                    title={`Xem nghĩa phần ${h.displayIndex + 1}`}
                  >
                    {h.displayIndex + 1}
                  </button>
                );
              })
            )}
          </div>
        </div>
      );
    }

    // Expanded Translation Card (single part or 'all')
    const isAllView = activeHintIndex === 'all';
    const currentHint =
      !isAllView && typeof activeHintIndex === 'number'
        ? resolvedHints[activeHintIndex] || resolvedHints[0]
        : null;
    const activeTheme = currentHint
      ? getHintColorTheme(currentHint.color, isLightMode)
      : null;

    return (
      <div
        className={`shrink-0 border-t transition-all ${
          isAllView
            ? isLightMode
              ? 'border-indigo-200 bg-white'
              : 'border-slate-700 bg-[#0b153b]'
            : `${activeTheme.dockBorder} border-l-4 ${activeTheme.dockAccent}`
        }`}
      >
        {/* Dock Header */}
        <div
          className={`px-3 py-1.5 flex items-center justify-between gap-2 border-b ${
            isLightMode ? 'border-slate-200/70' : 'border-slate-700/60'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isAllView ? (
              <Languages
                size={14}
                className={`shrink-0 ${isLightMode ? 'text-indigo-600' : 'text-cyan-400'}`}
              />
            ) : (
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${activeTheme.dot}`} />
            )}
            <span
              className={`text-xs font-extrabold truncate ${
                isAllView
                  ? isLightMode
                    ? 'text-indigo-800'
                    : 'text-cyan-300'
                  : activeTheme.dockTitle
              }`}
            >
              {isAllView
                ? `Nghĩa cả ${resolvedHints.length} phần`
                : resolvedHints.length > 1
                ? `Nghĩa phần ${currentHint.displayIndex + 1}/${resolvedHints.length}`
                : 'Nghĩa câu liên quan'}
            </span>
          </div>

          <div className="shrink-0 flex items-center gap-1">
            {resolvedHints.length > 1 && (
              <>
                {resolvedHints.map((h) => {
                  const t = getHintColorTheme(h.color, isLightMode);
                  const isActiveChip = activeHintIndex === h.displayIndex;
                  return (
                    <button
                      key={h.displayIndex}
                      type="button"
                      onClick={() => {
                        setActiveHintIndex(h.displayIndex);
                        if (hintSpanRefs.current[h.displayIndex]) {
                          requestAnimationFrame(() => {
                            scrollElementIntoPassageCenter(
                              hintSpanRefs.current[h.displayIndex]
                            );
                          });
                        }
                      }}
                      className={`w-6 h-5 rounded-md border text-[11px] font-extrabold cursor-pointer transition-colors flex items-center justify-center ${
                        isActiveChip ? t.chipActive : t.chip
                      }`}
                    >
                      {h.displayIndex + 1}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setActiveHintIndex(isAllView ? 0 : 'all')}
                  className={`px-1.5 h-5 rounded-md border text-[10px] font-bold cursor-pointer transition-colors ${
                    isAllView
                      ? isLightMode
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-cyan-500 border-cyan-400 text-slate-950'
                      : isLightMode
                      ? 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
                      : 'bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Tất cả
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setActiveHintIndex(null)}
              aria-label="Đóng bản dịch"
              className={`w-6 h-5 rounded-md flex items-center justify-center cursor-pointer border-none transition-colors ${
                isLightMode
                  ? 'bg-black/5 hover:bg-black/10 text-slate-600'
                  : 'bg-white/10 hover:bg-white/20 text-slate-300'
              }`}
            >
              <X size={13} />
            </button>
          </div>
        </div>

        {/* Dock Body */}
        <div className="px-3 py-2 max-h-[24vh] sm:max-h-[28vh] overflow-y-auto overscroll-contain">
          {isAllView ? (
            <div
              className={`divide-y ${
                isLightMode ? 'divide-slate-200/80' : 'divide-slate-700/70'
              }`}
            >
              {resolvedHints.map((h) => {
                const t = getHintColorTheme(h.color, isLightMode);
                return (
                  <div
                    key={h.displayIndex}
                    onClick={() => {
                      if (hintSpanRefs.current[h.displayIndex]) {
                        scrollElementIntoPassageCenter(
                          hintSpanRefs.current[h.displayIndex]
                        );
                      }
                    }}
                    className="py-1.5 first:pt-0 last:pb-0 flex items-start gap-2 cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 shrink-0 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-extrabold ${t.badge}`}
                    >
                      {h.displayIndex + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-[13px] sm:text-sm leading-relaxed ${
                          isLightMode ? 'text-slate-800' : 'text-slate-100'
                        }`}
                      >
                        {renderRichText(h.vi)}
                      </div>
                      {h.note && (
                        <div
                          className={`mt-0.5 text-[11.5px] leading-snug ${
                            isLightMode ? 'text-slate-500' : 'text-slate-400'
                          }`}
                        >
                          {renderRichText(h.note)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              <div
                className={`text-[13.5px] sm:text-sm leading-relaxed ${
                  isLightMode ? 'text-slate-800' : 'text-slate-100'
                }`}
              >
                {renderRichText(currentHint.vi)}
              </div>
              {currentHint.note && (
                <div
                  className={`mt-1 pt-1 border-t text-xs leading-snug ${
                    isLightMode
                      ? 'border-black/10 text-slate-600'
                      : 'border-white/10 text-slate-300'
                  }`}
                >
                  {renderRichText(currentHint.note)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  const passageBoxClass = isLightMode
    ? 'bg-amber-50 border-amber-200 text-slate-800'
    : 'bg-[#08102e] border-cyan-900/60 text-slate-100';

  const renderHintToggleButton = (compact = false) => {
    if (!hasHints) return null;
    return (
      <button
        type="button"
        onClick={toggleHintsEnabled}
        title={hintsEnabled ? 'Ẩn highlight dịch câu liên quan' : 'Hiện highlight dịch câu liên quan'}
        className={`inline-flex items-center gap-1 rounded-md font-semibold border cursor-pointer transition-colors ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
        } ${
          hintsEnabled
            ? isLightMode
              ? 'bg-sky-100 border-sky-400 text-sky-900 hover:bg-sky-200/80'
              : 'bg-sky-900/60 border-sky-500/70 text-sky-200 hover:bg-sky-900'
            : isLightMode
            ? 'bg-white border-amber-300 text-slate-500 hover:text-slate-800'
            : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
        }`}
      >
        <Languages size={compact ? 12 : 14} />
        <span>{compact ? 'Dịch' : hintsEnabled ? 'Gợi ý dịch: Bật' : 'Gợi ý dịch: Tắt'}</span>
      </button>
    );
  };

  if (!currentItem || !passageText) return null;

  // --- MOBILE / TABLET (< 1024px) LAYOUT ---
  if (isCompactViewport) {
    const isDockOpen = showHighlights && activeHintIndex !== null;
    const passageBodyMaxHeight =
      passageMode === 'expanded'
        ? isDockOpen
          ? 'max-h-[48vh]'
          : 'max-h-[64vh]'
        : isDockOpen
        ? 'max-h-[27vh]'
        : 'max-h-[38vh]';

    return (
      <div
        className={`sticky top-0 z-20 -mx-4 sm:mx-0 border-y sm:border sm:rounded-xl overflow-hidden shadow-sm transition-all flex flex-col ${passageBoxClass}`}
      >
        {/* Compact Passage Header Bar */}
        <div
          className={`shrink-0 px-3 py-2 flex items-center justify-between gap-1.5 ${
            passageMode !== 'collapsed'
              ? `border-b ${isLightMode ? 'border-amber-200' : 'border-slate-700'}`
              : ''
          }`}
        >
          <button
            type="button"
            onClick={() =>
              setPassageMode((prev) => (prev === 'collapsed' ? 'split' : 'collapsed'))
            }
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left bg-transparent border-none p-0 cursor-pointer"
          >
            <BookOpen
              size={15}
              className={`shrink-0 ${isLightMode ? 'text-amber-700' : 'text-amber-400'}`}
            />
            <span
              className={`font-bold text-xs uppercase tracking-wide truncate ${
                isLightMode ? 'text-amber-900' : 'text-amber-300'
              }`}
            >
              {passageTitle}
            </span>
          </button>

          <div className="shrink-0 flex items-center gap-1">
            {passageMode !== 'collapsed' && renderHintToggleButton(true)}

            {passageMode !== 'collapsed' && (
              <button
                type="button"
                onClick={() =>
                  setPassageMode((prev) => (prev === 'expanded' ? 'split' : 'expanded'))
                }
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                  isLightMode
                    ? 'bg-white border-amber-300 text-amber-900 active:bg-amber-100'
                    : 'bg-slate-900 border-slate-700 text-amber-300 active:bg-slate-800'
                }`}
              >
                {passageMode === 'expanded' ? (
                  <>
                    <Minimize2 size={12} />
                    <span>Chia đôi</span>
                  </>
                ) : (
                  <>
                    <Maximize2 size={12} />
                    <span>Mở rộng</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setPassageMode((prev) => (prev === 'collapsed' ? 'split' : 'collapsed'))
              }
              aria-label={passageMode === 'collapsed' ? 'Mở bài đọc' : 'Thu gọn bài đọc'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                isLightMode
                  ? 'bg-white border-amber-300 text-amber-900 active:bg-amber-100'
                  : 'bg-slate-900 border-slate-700 text-amber-300 active:bg-slate-800'
              }`}
            >
              {passageMode === 'collapsed' ? (
                <>
                  <ChevronDown size={13} />
                  <span>Xem bài</span>
                </>
              ) : (
                <>
                  <ChevronUp size={13} />
                  <span>Thu gọn</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Scrollable Passage Content */}
        {passageMode !== 'collapsed' && (
          <>
            <div
              ref={passageScrollRef}
              className={`px-3.5 py-3 overflow-y-auto overscroll-contain transition-[max-height] duration-200 ${passageBodyMaxHeight}`}
            >
              {renderBody()}
            </div>
            {renderTranslationDock()}
          </>
        )}
      </div>
    );
  }

  // --- DESKTOP (>= 1024px) LAYOUT ---
  return (
    <div
      className={`rounded-2xl border overflow-hidden flex flex-col lg:sticky lg:top-24 lg:max-h-[calc(100vh-130px)] ${passageBoxClass}`}
    >
      <div
        className={`shrink-0 px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 border-b ${
          isLightMode ? 'border-amber-200/80' : 'border-slate-700/70'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen
            size={18}
            className={`shrink-0 ${isLightMode ? 'text-amber-700' : 'text-amber-400'}`}
          />
          <span
            className={`font-bold text-sm sm:text-base uppercase tracking-wide truncate ${
              isLightMode ? 'text-amber-900' : 'text-amber-300'
            }`}
          >
            {passageTitle}
          </span>
        </div>
        <div className="shrink-0">{renderHintToggleButton(false)}</div>
      </div>

      <div
        ref={passageScrollRef}
        className="flex-1 min-h-0 px-5 sm:px-6 py-4 overflow-y-auto overscroll-contain"
      >
        {renderBody()}
      </div>

      {renderTranslationDock()}
    </div>
  );
};

export default PracticeReadingPassage;
