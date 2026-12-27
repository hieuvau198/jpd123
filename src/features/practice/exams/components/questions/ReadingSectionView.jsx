// src/features/practice/exams/components/questions/ReadingSectionView.jsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  ChevronsUpDown,
} from 'lucide-react';
import {
  renderRichText,
  isQuestionAnswered,
} from '@/features/practice/exams/components/examUtils';
import useIsMobile from '@/shared/hooks/useIsMobile';
import MultipleChoiceQuestion from './MultipleChoiceQuestion';
import FillBlankQuestion from './FillBlankQuestion';
import SentenceRewriteQuestion from './SentenceRewriteQuestion';
import CollapsibleQuestionItem from './CollapsibleQuestionItem';

/**
 * Renders both reading_cloze (inline numbered blanks in passage)
 * and reading_comprehension (split sticky passage + questions).
 *
 * Desktop (>= 1024px): 2-column sticky passage + expanded questions list.
 * Mobile (< 1024px): Resizable/collapsible sticky passage + flat dropdown question rows.
 */
const ReadingSectionView = ({
  section,
  sectionQuestions, // array of { qId, number, type, question }
  answers,
  onAnswerChange,
  submitted,
  resultsById,
  reviewFilter = 'all',
  isLightMode = true,
  focusRequest = null, // { qId, number, seq }
  mobileStickyTopClass = 'top-[96px]',
}) => {
  const isCloze = section.type === 'reading_cloze';
  const isCompactViewport = useIsMobile(1024);

  // Mobile passage height state: 'split' (default) | 'expanded' | 'collapsed'
  const [passageMode, setPassageMode] = useState('split');
  // Set of expanded question IDs on mobile (collapsed by default for compact overview)
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const visibleQuestions = useMemo(
    () =>
      sectionQuestions.filter((item) => {
        if (!submitted || reviewFilter !== 'wrong') return true;
        return !resultsById[item.qId]?.isCorrect;
      }),
    [sectionQuestions, submitted, reviewFilter, resultsById]
  );

  // Reset mobile accordion when switching section
  useEffect(() => {
    setExpandedIds(new Set());
    setPassageMode('split');
  }, [section?.id]);

  // Respond to external jump-to-question requests (e.g. from Question Navigator)
  useEffect(() => {
    if (!focusRequest?.qId || !isCompactViewport) return;
    const match = visibleQuestions.find((q) => q.qId === focusRequest.qId);
    if (!match) return;

    setExpandedIds(new Set([match.qId]));
    setPassageMode((prev) => (prev === 'expanded' ? 'split' : prev));

    requestAnimationFrame(() => {
      const el = document.getElementById(`exam-q-${match.number}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }, [focusRequest, isCompactViewport, visibleQuestions]);

  const answeredInSection = useMemo(
    () =>
      visibleQuestions.reduce(
        (acc, item) =>
          acc + (isQuestionAnswered(item.question, item.type, answers[item.qId]) ? 1 : 0),
        0
      ),
    [visibleQuestions, answers]
  );

  const allExpanded =
    visibleQuestions.length > 0 && expandedIds.size >= visibleQuestions.length;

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
      setExpandedIds(new Set(visibleQuestions.map((q) => q.qId)));
    }
  };

  const handleOpenQuestionAtIndex = (targetIdx) => {
    const target = visibleQuestions[targetIdx];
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

  // Render cloze passage with interactive blank pills showing chosen option/text
  const renderPassage = () => {
    const passageText = section.passage || '';
    if (!isCloze) {
      return (
        <div className="space-y-3 text-[15.5px] sm:text-base lg:text-[17px] leading-relaxed text-left sm:text-justify">
          {passageText.split(/\n\s*\n/).map((para, idx) => (
            <p key={idx} className="m-0">
              {renderRichText(para)}
            </p>
          ))}
        </div>
      );
    }

    // Replace [1], [2], ... or [blank_1] with live filled badges
    const parts = passageText.split(/(\[(?:blank_)?\d+\])/g);

    return (
      <div className="text-[15.5px] sm:text-base lg:text-[17px] leading-[2.05] text-left sm:text-justify whitespace-pre-wrap">
        {parts.map((part, idx) => {
          const match = part.match(/^\[(?:blank_)?(\d+)\]$/);
          if (!match) {
            return <React.Fragment key={idx}>{renderRichText(part)}</React.Fragment>;
          }

          const localIdx = parseInt(match[1], 10) - 1;
          const qItem = sectionQuestions[localIdx];
          if (!qItem) return <span key={idx}>{part}</span>;

          const chosenVal = answers[qItem.qId];
          const chosenOpt = (qItem.question.options || []).find((o) => o.id === chosenVal);
          const displayText = chosenOpt ? chosenOpt.text : chosenVal ? String(chosenVal) : null;
          const res = resultsById[qItem.qId];
          const isFocused = isCompactViewport && expandedIds.has(qItem.qId);

          let pillStyle = isLightMode
            ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
            : 'bg-indigo-950/70 border-cyan-500/50 text-cyan-200';

          if (submitted) {
            pillStyle = res?.isCorrect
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

  const passageBoxClass = isLightMode
    ? 'bg-amber-50 border-amber-200 text-slate-800'
    : 'bg-[#08102e] border-cyan-900/60 text-slate-100';

  const renderQuestionContent = (item, embedded = false) => {
    const qType = item.question.type || (item.question.options ? 'multiple_choice' : 'fill_blank');
    if (qType === 'fill_blank') {
      return (
        <FillBlankQuestion
          key={item.qId}
          question={item.question}
          qNumber={item.number}
          value={answers[item.qId] || ''}
          onChange={(val) => onAnswerChange(item.qId, val)}
          submitted={submitted}
          result={resultsById[item.qId]}
          isLightMode={isLightMode}
          embedded={embedded}
        />
      );
    }
    if (qType === 'sentence_rewrite') {
      return (
        <SentenceRewriteQuestion
          key={item.qId}
          question={item.question}
          qNumber={item.number}
          value={answers[item.qId] || ''}
          onChange={(val) => onAnswerChange(item.qId, val)}
          submitted={submitted}
          result={resultsById[item.qId]}
          isLightMode={isLightMode}
          embedded={embedded}
          answerLabel="Câu trả lời của bạn"
          answerPlaceholder="Nhập câu trả lời của bạn..."
        />
      );
    }
    return (
      <MultipleChoiceQuestion
        key={item.qId}
        question={item.question}
        qNumber={item.number}
        value={answers[item.qId]}
        onChange={(val) => onAnswerChange(item.qId, val)}
        submitted={submitted}
        result={resultsById[item.qId]}
        isLightMode={isLightMode}
        embedded={embedded}
      />
    );
  };

  if (visibleQuestions.length === 0 && submitted && reviewFilter === 'wrong') {
    return null;
  }

  const passageTitle =
    section.passage_title || (isCloze ? 'Đoạn văn điền từ' : 'Đoạn văn đọc hiểu');

  // --- MOBILE / TABLET (< 1024px) LAYOUT ---
  if (isCompactViewport) {
    const passageBodyMaxHeight =
      passageMode === 'expanded' ? 'max-h-[68vh]' : 'max-h-[38vh]';

    return (
      <div className="flex flex-col">
        {/* Sticky resizable/collapsible Passage Pane (fully opaque) */}
        <div
          className={`sticky ${mobileStickyTopClass} z-20 border-b sm:border sm:rounded-xl overflow-hidden shadow-sm transition-all ${passageBoxClass}`}
        >
          {/* Compact Passage Header Bar */}
          <div
            className={`px-3 py-2 flex items-center justify-between gap-2 ${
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
                {passageTitle}
              </span>
            </button>

            <div className="shrink-0 flex items-center gap-1">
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
              className={`px-3 py-2.5 overflow-y-auto overscroll-contain ${passageBodyMaxHeight}`}
            >
              {renderPassage()}
            </div>
          )}
        </div>

        {/* Questions List Strip */}
        <div
          className={`px-3 py-2 flex items-center justify-between gap-2 text-xs font-semibold ${
            isLightMode ? 'text-slate-600' : 'text-slate-400'
          }`}
        >
          <span>
            Câu hỏi ({answeredInSection}/{visibleQuestions.length})
          </span>

          {visibleQuestions.length > 1 && (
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
          {visibleQuestions.map((item, idx) => {
            const isOpen = expandedIds.has(item.qId);
            return (
              <CollapsibleQuestionItem
                key={item.qId}
                item={item}
                value={answers[item.qId]}
                submitted={submitted}
                result={resultsById[item.qId]}
                isLightMode={isLightMode}
                isOpen={isOpen}
                onToggle={() => handleToggleQuestion(item.qId)}
                hasPrev={idx > 0}
                hasNext={idx < visibleQuestions.length - 1}
                onPrev={() => handleOpenQuestionAtIndex(idx - 1)}
                onNext={() => handleOpenQuestionAtIndex(idx + 1)}
                fallbackLabel={isCloze ? `Chỗ trống (${item.number})` : `Câu hỏi ${item.number}`}
                scrollMarginClass="scroll-mt-44"
              >
                {renderQuestionContent(item, true)}
              </CollapsibleQuestionItem>
            );
          })}
        </div>
      </div>
    );
  }

  // --- DESKTOP (>= 1024px) LAYOUT ---
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Passage Column (sticky on desktop) */}
      <div
        className={`lg:col-span-6 rounded-2xl border p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto ${passageBoxClass}`}
      >
        <div
          className={`flex items-center gap-2 mb-3 pb-2.5 border-b ${
            isLightMode ? 'border-amber-200/80' : 'border-slate-700/70'
          }`}
        >
          <BookOpen
            size={18}
            className={`shrink-0 ${isLightMode ? 'text-amber-700' : 'text-amber-400'}`}
          />
          <span
            className={`font-bold text-sm sm:text-base uppercase tracking-wide ${
              isLightMode ? 'text-amber-900' : 'text-amber-300'
            }`}
          >
            {passageTitle}
          </span>
        </div>
        {renderPassage()}
      </div>

      {/* Questions Column */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        {visibleQuestions.map((item) => renderQuestionContent(item, false))}
      </div>
    </div>
  );
};

export default ReadingSectionView;
