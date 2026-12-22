import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  BookMarked,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  ChevronsUpDown,
  CheckCircle2,
  XCircle,
  Brain,
} from 'lucide-react';
import useIsMobile from '@/shared/hooks/useIsMobile';
import CollapsibleQuestionItem from '@/features/practice/exams/components/questions/CollapsibleQuestionItem';
import { getReadingSubQuestions } from '@/features/practice/learning/utils/learnUtils';
import { InlineFormattedText } from './TheoryBlockRenderer';

/**
 * Reading comprehension / cloze question view for Learn & Practice modes.
 * Matches Exam mode's ReadingSectionView behavior:
 * - Desktop (>= 1024px): 2-column sticky passage + expanded sub-questions list.
 * - Mobile (< 1024px): Sticky resizable/collapsible passage pane + flat
 *   hairline-separated collapsible dropdown sub-questions with Prev/Next navigation.
 */
const LearnReadingView = ({
  question,
  answer,
  onChange,
  checked = false,
  gradeResult = null,
  isLightMode = true,
  mobileStickyTopClass = 'top-[86px]',
}) => {
  const isCompactViewport = useIsMobile(1024);

  const subQuestions = useMemo(() => getReadingSubQuestions(question), [question]);
  const ansMap = answer && typeof answer === 'object' ? answer : {};
  const glossary = Array.isArray(question?.glossary) ? question.glossary : [];

  const rawPassage = String(question?.passage || '').replace(/\\n/g, '\n');
  const isCloze =
    question?.type === 'reading_cloze' || /\[(?:blank_)?\d+\]/.test(rawPassage);

  // Mobile passage height state: 'split' (default) | 'expanded' | 'collapsed'
  const [passageMode, setPassageMode] = useState('split');
  const [showGlossary, setShowGlossary] = useState(false);
  // Set of expanded sub-question IDs on mobile (collapsed by default for multi-question overview)
  const [expandedIds, setExpandedIds] = useState(() =>
    subQuestions.length === 1 ? new Set([subQuestions[0].id]) : new Set()
  );

  // Reset local UI state when switching to a different reading question
  useEffect(() => {
    setPassageMode('split');
    setShowGlossary(false);
    setExpandedIds(subQuestions.length === 1 ? new Set([subQuestions[0].id]) : new Set());
  }, [question?.id, subQuestions.length]);

  const sectionItems = useMemo(
    () =>
      subQuestions.map((sq, idx) => ({
        qId: sq.id,
        number: idx + 1,
        type: isCloze ? 'reading_cloze' : 'reading_comprehension',
        question: sq,
        subResult: gradeResult?.subResults?.[idx] || null,
      })),
    [subQuestions, isCloze, gradeResult]
  );

  const answeredCount = useMemo(
    () =>
      subQuestions.filter((sq) => ansMap[sq.id] && String(ansMap[sq.id]).trim() !== '').length,
    [subQuestions, ansMap]
  );

  const allExpanded =
    sectionItems.length > 0 && expandedIds.size >= sectionItems.length;

  const handleSelectSubOption = (sqId, optId) => {
    if (checked) return;
    onChange({
      ...ansMap,
      [sqId]: optId,
    });
  };

  const handleToggleQuestion = (qId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) {
        next.delete(qId);
      } else {
        // Single-accordion mode when not in expand-all state, keeps mobile tidy
        if (prev.size <= 1) {
          return new Set([qId]);
        }
        next.add(qId);
      }
      return next;
    });
  };

  const handleToggleAllQuestions = () => {
    if (allExpanded) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(sectionItems.map((it) => it.qId)));
    }
  };

  const handleOpenQuestionAtIndex = (targetIdx) => {
    const target = sectionItems[targetIdx];
    if (!target) return;
    setExpandedIds(new Set([target.qId]));
    requestAnimationFrame(() => {
      const el = document.getElementById(`exam-q-${target.number}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  const handleClozePillClick = (qItem) => {
    if (isCompactViewport) {
      setExpandedIds(new Set([qItem.qId]));
      setPassageMode((prev) => (prev === 'expanded' ? 'split' : prev));
      requestAnimationFrame(() => {
        const el = document.getElementById(`exam-q-${qItem.number}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } else {
      const el = document.getElementById(`exam-q-${qItem.number}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleToggleGlossary = () => {
    setShowGlossary((prev) => {
      const next = !prev;
      if (next && passageMode === 'collapsed') {
        setPassageMode('split');
      }
      return next;
    });
  };

  const passageBoxClass = isLightMode
    ? 'bg-amber-50 border-amber-200 text-slate-800'
    : 'bg-[#08102e] border-cyan-900/60 text-slate-100';

  const passageTitle =
    question?.passage_title || (isCloze ? 'Đoạn văn điền từ' : 'Đoạn văn đọc hiểu');

  const renderPassageContent = () => {
    if (!isCloze) {
      const paragraphs = rawPassage
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);

      return (
        <div className="space-y-3 text-[15px] sm:text-base lg:text-[17px] leading-relaxed text-justify">
          {paragraphs.map((para, idx) => (
            <p key={idx} className="m-0">
              <InlineFormattedText content={para} isLightMode={isLightMode} />
            </p>
          ))}
        </div>
      );
    }

    // Replace [1], [2], ... or [blank_1] with live interactive pills
    const parts = rawPassage.split(/(\[(?:blank_)?\d+\])/g);

    return (
      <div className="text-[15px] sm:text-base lg:text-[17px] leading-[2.05] text-justify whitespace-pre-wrap">
        {parts.map((part, idx) => {
          const match = part.match(/^\[(?:blank_)?(\d+)\]$/);
          if (!match) {
            return (
              <React.Fragment key={idx}>
                <InlineFormattedText content={part} isLightMode={isLightMode} />
              </React.Fragment>
            );
          }

          const localIdx = parseInt(match[1], 10) - 1;
          const qItem = sectionItems[localIdx];
          if (!qItem) return <span key={idx}>{part}</span>;

          const chosenVal = ansMap[qItem.qId];
          const chosenOpt = (qItem.question.options || []).find(
            (o) => String(o.id).trim().toUpperCase() === String(chosenVal || '').trim().toUpperCase()
          );
          const displayText = chosenOpt ? chosenOpt.text : chosenVal ? String(chosenVal) : null;
          const isFocused = isCompactViewport && expandedIds.has(qItem.qId);

          let pillStyle = isLightMode
            ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
            : 'bg-indigo-950/70 border-cyan-500/50 text-cyan-200';

          if (checked) {
            pillStyle = qItem.subResult?.isCorrect
              ? isLightMode
                ? 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold'
                : 'bg-emerald-900/60 border-emerald-400 text-emerald-200 font-bold'
              : isLightMode
              ? 'bg-rose-100 border-rose-500 text-rose-900 font-bold'
              : 'bg-rose-900/60 border-rose-400 text-rose-200 font-bold';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleClozePillClick(qItem)}
              className={`inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded-md border text-xs sm:text-sm font-semibold align-baseline cursor-pointer transition-all hover:opacity-90 ${pillStyle} ${
                isFocused ? 'ring-2 ring-indigo-500 ring-offset-1' : ''
              }`}
            >
              <span className="opacity-70">({qItem.number})</span>
              <span>{displayText || '____'}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderGlossaryBlock = () => {
    if (!showGlossary || glossary.length === 0) return null;
    return (
      <div
        className={`mt-3 pt-2.5 border-t flex flex-col gap-1.5 ${
          isLightMode ? 'border-amber-200' : 'border-slate-700'
        }`}
      >
        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          Từ vựng
        </div>
        <div className="flex flex-wrap gap-1.5">
          {glossary.map((g, gIdx) => (
            <div
              key={gIdx}
              className={`px-2 py-0.5 rounded-lg text-xs border ${
                isLightMode
                  ? 'bg-white border-amber-200 text-slate-700'
                  : 'bg-slate-900/70 border-slate-700 text-slate-200'
              }`}
            >
              <strong className={isLightMode ? 'text-indigo-700' : 'text-cyan-300'}>
                {g.word}
              </strong>
              <span className="mx-1 opacity-60">:</span>
              <span>{g.meaning}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderSubQuestionContent = (item, embedded = false) => {
    const sq = item.question;
    const selectedOptId = String(ansMap[sq.id] || '').trim().toUpperCase();
    const subRes = item.subResult;
    const options = sq.options || [];
    const isShortOptions = options.every(
      (o) => String(o.text || '').replace(/<[^>]*>/g, '').length <= 32
    );
    const hasPrompt = Boolean(String(sq.prompt || '').trim());

    const cardBg = isLightMode
      ? 'bg-white border-slate-200 text-slate-800'
      : 'bg-[#090f33] border-slate-800 text-slate-100';

    const statusBorder = checked
      ? subRes?.isCorrect
        ? isLightMode
          ? 'border-emerald-400 ring-1 ring-emerald-200'
          : 'border-emerald-500/70'
        : isLightMode
        ? 'border-rose-400 ring-1 ring-rose-200'
        : 'border-rose-500/70'
      : '';

    return (
      <div
        key={item.qId}
        id={embedded ? undefined : `exam-q-${item.number}`}
        className={
          embedded
            ? 'transition-all'
            : `rounded-xl border p-4 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`
        }
      >
        {/* Question prompt */}
        {(!embedded || hasPrompt) && (
          <div className={`flex items-start gap-3 ${embedded ? 'mb-3' : 'mb-4'}`}>
            {!embedded && (
              <span
                className={`shrink-0 inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-lg text-sm font-bold ${
                  checked
                    ? subRes?.isCorrect
                      ? 'bg-emerald-500 text-white'
                      : 'bg-rose-500 text-white'
                    : selectedOptId
                    ? 'bg-indigo-600 text-white'
                    : isLightMode
                    ? 'bg-slate-100 text-slate-700'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {item.number}
              </span>
            )}
            <div
              className={`flex-1 font-medium leading-relaxed ${
                embedded ? 'text-[15px]' : 'text-base sm:text-[17px]'
              }`}
            >
              <InlineFormattedText content={sq.prompt} isLightMode={isLightMode} />
            </div>
          </div>
        )}

        {/* Options */}
        <div
          className={`grid ${embedded ? 'gap-2' : 'gap-2.5'} ${
            isShortOptions ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {options.map((opt) => {
            const optId = String(opt.id).trim().toUpperCase();
            const isSelected = selectedOptId === optId;
            const isCorrectOpt = optId === sq.correct_answer;

            let btnStyle = isLightMode
              ? 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40'
              : 'bg-[#05081f] border-slate-800 text-slate-200 hover:border-cyan-500/60 hover:bg-[#0d1646]';

            if (checked) {
              if (isCorrectOpt) {
                btnStyle = isLightMode
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                  : 'bg-[#063024] border-emerald-500 text-emerald-200 font-semibold';
              } else if (isSelected && !isCorrectOpt) {
                btnStyle = isLightMode
                  ? 'bg-rose-50 border-rose-500 text-rose-900 font-medium'
                  : 'bg-[#3b0f1d] border-rose-500 text-rose-200';
              } else {
                btnStyle = isLightMode
                  ? 'bg-slate-50/40 border-slate-200/70 text-slate-400'
                  : 'bg-[#05081f]/50 border-slate-800/60 text-slate-500';
              }
            } else if (isSelected) {
              btnStyle = isLightMode
                ? 'bg-indigo-50 border-indigo-500 text-indigo-900 font-semibold shadow-sm'
                : 'bg-[#121f5c] border-cyan-400 text-cyan-200 font-semibold shadow-[0_0_10px_rgba(34,211,238,0.18)]';
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={checked}
                onClick={() => handleSelectSubOption(sq.id, opt.id)}
                className={`w-full px-4 py-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 text-sm sm:text-base ${
                  checked ? 'cursor-default' : 'cursor-pointer'
                } ${btnStyle}`}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <span
                    className={`shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center border mt-0.5 ${
                      checked && isCorrectOpt
                        ? 'bg-emerald-500 border-emerald-500 text-white'
                        : checked && isSelected && !isCorrectOpt
                        ? 'bg-rose-500 border-rose-500 text-white'
                        : !checked && isSelected
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : isLightMode
                        ? 'bg-white border-slate-300 text-slate-600'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {opt.id}
                  </span>
                  <span className="leading-snug break-words">
                    <InlineFormattedText content={opt.text} isLightMode={isLightMode} />
                  </span>
                </div>

                {checked && isCorrectOpt && (
                  <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
                )}
                {checked && isSelected && !isCorrectOpt && (
                  <XCircle size={18} className="text-rose-500 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Sub-question explanation after check */}
        {checked && sq.explanation && (
          <div
            className={`mt-3.5 p-3 rounded-lg border text-sm flex items-start gap-2.5 ${
              isLightMode
                ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                : 'bg-[#101c42] border-sky-500/35 text-slate-200'
            }`}
          >
            <Brain
              size={16}
              className={`shrink-0 mt-0.5 ${isLightMode ? 'text-blue-600' : 'text-sky-400'}`}
            />
            <div className="leading-relaxed">
              <span
                className={`font-bold mr-1 ${isLightMode ? 'text-blue-700' : 'text-sky-300'}`}
              >
                Giải thích:
              </span>
              <InlineFormattedText content={sq.explanation} isLightMode={isLightMode} />
            </div>
          </div>
        )}
      </div>
    );
  };

  // --- MOBILE / TABLET (< 1024px) LAYOUT (identical to Exam ReadingSectionView) ---
  if (isCompactViewport) {
    const passageBodyMaxHeight =
      passageMode === 'expanded' ? 'max-h-[68vh]' : 'max-h-[38vh]';

    return (
      <div className="flex flex-col -mx-3 sm:mx-0">
        {/* Sticky resizable/collapsible Passage Pane (fully opaque) */}
        <div
          className={`sticky ${mobileStickyTopClass} z-20 border-y sm:border sm:rounded-xl overflow-hidden shadow-sm transition-all ${passageBoxClass}`}
        >
          {/* Compact Passage Header Bar */}
          <div
            className={`px-3.5 py-2 flex items-center justify-between gap-2 ${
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
              className="flex items-center gap-2 min-w-0 flex-1 text-left bg-transparent border-none p-0 cursor-pointer"
            >
              <BookOpen
                size={16}
                className={`shrink-0 ${isLightMode ? 'text-amber-700' : 'text-amber-400'}`}
              />
              <span
                className={`font-bold text-xs uppercase tracking-wide truncate ${
                  isLightMode ? 'text-amber-900' : 'text-amber-300'
                }`}
              >
                <InlineFormattedText content={passageTitle} isLightMode={isLightMode} />
              </span>
            </button>

            <div className="shrink-0 flex items-center gap-1">
              {glossary.length > 0 && (
                <button
                  type="button"
                  onClick={handleToggleGlossary}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                    showGlossary
                      ? 'bg-amber-500 text-white border-amber-500'
                      : isLightMode
                      ? 'bg-white border-amber-300 text-amber-900 active:bg-amber-100'
                      : 'bg-slate-900 border-slate-700 text-amber-300 active:bg-slate-800'
                  }`}
                >
                  <BookMarked size={12} />
                  <span>{glossary.length}</span>
                </button>
              )}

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
            <div
              className={`px-3.5 py-3 overflow-y-auto overscroll-contain ${passageBodyMaxHeight}`}
            >
              {renderPassageContent()}
              {renderGlossaryBlock()}
            </div>
          )}
        </div>

        {/* Questions List Strip */}
        <div
          className={`px-3.5 py-2 flex items-center justify-between gap-2 text-xs font-semibold ${
            isLightMode ? 'text-slate-600' : 'text-slate-400'
          }`}
        >
          <span>
            Câu hỏi ({answeredCount}/{sectionItems.length})
          </span>

          {sectionItems.length > 1 && (
            <button
              type="button"
              onClick={handleToggleAllQuestions}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer bg-transparent ${
                isLightMode
                  ? 'border-slate-300 text-indigo-700 active:bg-indigo-50'
                  : 'border-slate-700 text-cyan-300 active:bg-slate-800'
              }`}
            >
              <ChevronsUpDown size={12} />
              <span>{allExpanded ? 'Thu gọn hết' : 'Mở tất cả'}</span>
            </button>
          )}
        </div>

        {/* Flat Hairline-Separated Dropdown Questions */}
        <div
          className={`border-y sm:border sm:rounded-xl overflow-hidden divide-y ${
            isLightMode
              ? 'border-slate-200 divide-slate-200/80 bg-white'
              : 'border-slate-800 divide-slate-800/80 bg-[#060b26]'
          }`}
        >
          {sectionItems.map((item, idx) => {
            const isOpen = expandedIds.has(item.qId);
            return (
              <CollapsibleQuestionItem
                key={item.qId}
                item={item}
                value={ansMap[item.qId]}
                submitted={checked}
                result={item.subResult}
                isLightMode={isLightMode}
                isOpen={isOpen}
                onToggle={() => handleToggleQuestion(item.qId)}
                hasPrev={idx > 0}
                hasNext={idx < sectionItems.length - 1}
                onPrev={() => handleOpenQuestionAtIndex(idx - 1)}
                onNext={() => handleOpenQuestionAtIndex(idx + 1)}
                fallbackLabel={
                  isCloze ? `Chỗ trống (${item.number})` : `Câu hỏi ${item.number}`
                }
                scrollMarginClass="scroll-mt-44"
              >
                {renderSubQuestionContent(item, true)}
              </CollapsibleQuestionItem>
            );
          })}
        </div>
      </div>
    );
  }

  // --- DESKTOP (>= 1024px) LAYOUT (identical to Exam ReadingSectionView) ---
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Passage Column (sticky on desktop) */}
      <div
        className={`lg:col-span-6 rounded-2xl border p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto ${passageBoxClass}`}
      >
        <div
          className={`flex items-center justify-between gap-2 mb-3 pb-2.5 border-b ${
            isLightMode ? 'border-amber-200/80' : 'border-slate-700/70'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BookOpen
              size={18}
              className={`shrink-0 ${isLightMode ? 'text-amber-700' : 'text-amber-400'}`}
            />
            <span
              className={`font-bold text-sm sm:text-base uppercase tracking-wide ${
                isLightMode ? 'text-amber-900' : 'text-amber-300'
              }`}
            >
              <InlineFormattedText content={passageTitle} isLightMode={isLightMode} />
            </span>
          </div>

          {glossary.length > 0 && (
            <button
              type="button"
              onClick={handleToggleGlossary}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                showGlossary
                  ? 'bg-amber-500 text-white border-amber-500'
                  : isLightMode
                  ? 'bg-white border-amber-300 text-amber-800 hover:bg-amber-100'
                  : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
              }`}
            >
              <BookMarked size={12} />
              <span>Từ vựng ({glossary.length})</span>
            </button>
          )}
        </div>

        {renderPassageContent()}
        {renderGlossaryBlock()}
      </div>

      {/* Questions Column */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        {sectionItems.map((item) => renderSubQuestionContent(item, false))}
      </div>
    </div>
  );
};

export default LearnReadingView;
