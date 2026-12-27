// src/components/exam/questions/SentenceRewriteQuestion.jsx
import React, { useState, useEffect, useRef } from 'react';
import { Brain, PenLine, Languages, RotateCcw } from 'lucide-react';
import { normalizeAnswerText, renderRichText } from '@/features/practice/exams/components/examUtils';

const escapeRegExp = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const stripLeadingPrefix = (text, trimmedPrefix) => {
  const str = String(text ?? '');
  if (!trimmedPrefix) return str;
  const re = new RegExp(`^${escapeRegExp(trimmedPrefix)}(?:[ \\t]+|$)`, 'i');
  return str.replace(re, '');
};

const SentenceRewriteQuestion = ({
  question,
  qNumber,
  value = '',
  onChange,
  submitted,
  result,
  isLightMode = true,
  embedded = false,
  practiceMode = false,
  onHintUsed = null,
  answerLabel = 'Câu viết lại của bạn',
  answerPlaceholder = 'Viết lại câu hoàn chỉnh...',
}) => {
  const acceptedAnswers = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
    ? question.accepted_answers
    : [question.correct_answer].filter(Boolean);

  const [showTranslation, setShowTranslation] = useState(false);
  const [showAllAlternatives, setShowAllAlternatives] = useState(false);
  const textareaRef = useRef(null);

  useEffect(() => {
    setShowTranslation(false);
    setShowAllAlternatives(false);
  }, [question?.id]);

  const translationText = String(question.prompt_vi || question.meaning || '').trim();
  const canTranslate = practiceMode && Boolean(translationText);
  const effectiveLabel = String(question.answer_label || answerLabel || 'Câu viết lại của bạn');
  const effectivePlaceholder = String(
    question.answer_placeholder || answerPlaceholder || 'Viết lại câu hoàn chỉnh...'
  );

  const trimmedPrefix = String(question.prefix || '').trim();
  const hasPrefix = Boolean(trimmedPrefix);
  const lockedPrefix = hasPrefix ? `${trimmedPrefix} ` : '';
  const suffix = String(question.suffix || '').trim();

  // Keep user remainder cleanly separated from lockedPrefix (even if saved attempt stored full sentence)
  const userRemainder = hasPrefix ? stripLeadingPrefix(value, trimmedPrefix) : String(value ?? '');
  const textareaValue = hasPrefix ? `${lockedPrefix}${userRemainder}` : userRemainder;
  const showTrailingSuffix =
    Boolean(suffix) &&
    Boolean(userRemainder.trim()) &&
    !userRemainder.trimEnd().endsWith(suffix);

  const snapCaretAfterPrefix = (el, toEnd = false) => {
    if (!el || !hasPrefix) return;
    const pos = toEnd ? el.value.length : lockedPrefix.length;
    requestAnimationFrame(() => {
      if (document.activeElement === el) {
        try {
          el.setSelectionRange(pos, pos);
        } catch {
          // ignore on unsupported selection states
        }
      }
    });
  };

  const handleFocus = (e) => {
    if (!hasPrefix || submitted) return;
    const el = e.target;
    if (!userRemainder) {
      snapCaretAfterPrefix(el, true);
    } else if (el.selectionStart < lockedPrefix.length && el.selectionEnd <= lockedPrefix.length) {
      snapCaretAfterPrefix(el, false);
    }
  };

  const handleKeyDown = (e) => {
    if (submitted) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      return;
    }
    if (!hasPrefix) return;
    const el = e.target;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;

    if (e.key === 'Backspace' && start <= lockedPrefix.length && end <= lockedPrefix.length) {
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && start <= lockedPrefix.length && end <= lockedPrefix.length) {
      e.preventDefault();
    } else if (e.key === 'Home') {
      e.preventDefault();
      el.setSelectionRange(lockedPrefix.length, lockedPrefix.length);
    }
  };

  const handleChange = (e) => {
    const raw = e.target.value.replace(/\r?\n/g, ' ');
    if (!hasPrefix) {
      onChange(raw);
      return;
    }

    if (!raw.trim()) {
      onChange('');
      snapCaretAfterPrefix(e.target, false);
      return;
    }

    if (raw.toLowerCase().startsWith(trimmedPrefix.toLowerCase())) {
      let nextRemainder = raw.slice(trimmedPrefix.length);
      if (nextRemainder.startsWith(' ')) {
        nextRemainder = nextRemainder.slice(1);
      }
      // Prevent accidental prefix duplication when pasting a full sentence
      if (nextRemainder.length - userRemainder.length > 2) {
        nextRemainder = stripLeadingPrefix(nextRemainder, trimmedPrefix);
      }
      onChange(nextRemainder);
      return;
    }

    // User tried to edit inside lockedPrefix (e.g. mobile keyboard backspace)
    if (!userRemainder && raw.length < lockedPrefix.length) {
      onChange('');
      snapCaretAfterPrefix(e.target, false);
      return;
    }

    // Preserve user's existing text and return caret right after lockedPrefix
    snapCaretAfterPrefix(e.target, false);
  };

  const handleClearInput = () => {
    if (submitted) return;
    onChange('');
    if (textareaRef.current) {
      textareaRef.current.focus();
      snapCaretAfterPrefix(textareaRef.current, false);
    }
  };

  const cardBg = isLightMode
    ? 'bg-white border-slate-200 text-slate-800'
    : 'bg-[#090f33] border-slate-800 text-slate-100';

  const statusBorder = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'border-emerald-400 sm:ring-1 sm:ring-emerald-200'
        : 'border-emerald-500/70'
      : isLightMode
      ? 'border-rose-400 sm:ring-1 sm:ring-rose-200'
      : 'border-rose-500/70'
    : '';

  const editorBoxStateClass = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
        : 'bg-[#063024] border-emerald-500 text-emerald-200'
      : isLightMode
      ? 'bg-rose-50 border-rose-500 text-rose-900'
      : 'bg-[#3b0f1d] border-rose-500 text-rose-200'
    : isLightMode
    ? 'bg-slate-50 border-slate-300 text-slate-900 focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-100'
    : 'bg-[#05081f] border-slate-700 text-white focus-within:border-cyan-400 focus-within:ring-2 focus-within:ring-cyan-500/20';

  // Exact shared typography between mirror layer and textarea to guarantee pixel-accurate caret alignment
  const sharedTypographyClass =
    'col-start-1 row-start-1 w-full min-h-[76px] sm:min-h-[64px] px-3 sm:px-3.5 py-2.5 text-[15.5px] sm:text-base font-medium leading-relaxed whitespace-pre-wrap break-words font-sans tracking-normal';

  return (
    <div
      id={embedded ? undefined : `exam-q-${qNumber}`}
      className={
        embedded
          ? 'transition-all'
          : `rounded-none sm:rounded-xl border-x-0 border-y sm:border px-3 py-3 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`
      }
    >
      <div className="flex flex-col gap-3">
        {/* Original sentence / prompt & optional keyword */}
        <div
          className={
            embedded
              ? `${isLightMode ? 'text-slate-800' : 'text-slate-100'}`
              : `-mx-3 -mt-3 px-3 py-3 border-b rounded-none sm:mx-0 sm:mt-0 sm:p-3.5 sm:rounded-xl sm:border ${
                  isLightMode
                    ? 'bg-slate-50/90 border-slate-200 text-slate-800'
                    : 'bg-[#05081f] border-slate-800 text-slate-100'
                }`
          }
        >
          {(!embedded || question.instruction || canTranslate) && (
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                {!embedded && (
                  <span
                    className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wide ${
                      submitted
                        ? result?.isCorrect
                          ? 'bg-emerald-500 text-white'
                          : 'bg-rose-500 text-white'
                        : String(userRemainder || '').trim()
                        ? 'bg-indigo-600 text-white'
                        : isLightMode
                        ? 'bg-slate-200/80 text-slate-700'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Câu {qNumber}
                  </span>
                )}
                {question.instruction && (
                  <div className="text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 leading-snug">
                    {question.instruction}
                  </div>
                )}
              </div>
              {canTranslate && (
                <button
                  type="button"
                  onClick={() => {
                    setShowTranslation((prev) => {
                      const next = !prev;
                      if (next && !submitted && onHintUsed) onHintUsed();
                      return next;
                    });
                  }}
                  className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                    showTranslation
                      ? isLightMode
                        ? 'bg-sky-100 border-sky-400 text-sky-900'
                        : 'bg-sky-900/60 border-sky-500/70 text-sky-200'
                      : isLightMode
                      ? 'bg-white border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500/60 hover:text-sky-300'
                  }`}
                >
                  <Languages size={13} />
                  <span>{showTranslation ? 'Ẩn dịch' : 'Dịch'}</span>
                </button>
              )}
            </div>
          )}

          <div className="text-[15.5px] sm:text-[17px] font-medium leading-relaxed flex flex-wrap items-center gap-2">
            <span>{renderRichText(question.original_sentence || question.prompt)}</span>
            {question.keyword && (
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold tracking-wide uppercase border ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                }`}
              >
                ({question.keyword})
              </span>
            )}
          </div>

          {showTranslation && translationText && (
            <div
              className={`mt-2 text-[15px] sm:text-base leading-relaxed px-3 py-2 rounded-lg border-l-3 ${
                isLightMode
                  ? 'bg-sky-50/90 border-sky-400 text-sky-950'
                  : 'bg-sky-950/50 border-sky-400 text-sky-100'
              }`}
            >
              {renderRichText(translationText)}
            </div>
          )}
        </div>

        {/* Unified Multi-line Full-Sentence Editor (inline locked prefix + auto-growing textarea + suffix) */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <div
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-semibold ${
                isLightMode ? 'text-indigo-700' : 'text-cyan-300'
              }`}
            >
              <PenLine size={14} className="shrink-0" />
              <span>{effectiveLabel}</span>
              {hasPrefix && !submitted && (
                <span
                  className={`font-normal ${
                    isLightMode ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  (đã có sẵn phần đầu)
                </span>
              )}
            </div>

            {!submitted && userRemainder.length > 0 && (
              <button
                type="button"
                onClick={handleClearInput}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  isLightMode
                    ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50'
                    : 'text-slate-400 hover:text-rose-300 hover:bg-rose-950/40'
                }`}
              >
                <RotateCcw size={12} />
                <span>Xóa</span>
              </button>
            )}
          </div>

          <div className={`rounded-xl border-2 transition-all overflow-hidden ${editorBoxStateClass}`}>
            {submitted ? (
              <div className={sharedTypographyClass}>
                {hasPrefix && (
                  <>
                    <span
                      className={
                        result?.isCorrect
                          ? isLightMode
                            ? 'bg-emerald-200/70 text-emerald-950 rounded-[3px]'
                            : 'bg-emerald-800/60 text-emerald-100 rounded-[3px]'
                          : isLightMode
                          ? 'bg-indigo-100/80 text-indigo-900 rounded-[3px]'
                          : 'bg-indigo-900/60 text-cyan-200 rounded-[3px]'
                      }
                    >
                      {trimmedPrefix}
                    </span>
                    <span> </span>
                  </>
                )}
                {userRemainder.trim() ? (
                  <>
                    <span>{userRemainder}</span>
                    {showTrailingSuffix && <span className="opacity-65">{suffix}</span>}
                  </>
                ) : (
                  <span className="italic opacity-60 font-normal">Chưa trả lời</span>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 grid-rows-1 relative">
                {/* Synchronized Mirror Layer: drives full auto-height & visually styles locked prefix + placeholder + suffix */}
                <div
                  aria-hidden="true"
                  className={`${sharedTypographyClass} pointer-events-none select-none ${
                    hasPrefix ? '' : 'invisible'
                  }`}
                >
                  {hasPrefix ? (
                    <>
                      <span
                        className={
                          isLightMode
                            ? 'bg-indigo-100/85 text-indigo-800 rounded-[3px]'
                            : 'bg-indigo-900/65 text-cyan-200 rounded-[3px]'
                        }
                      >
                        {trimmedPrefix}
                      </span>
                      <span> </span>
                      {userRemainder ? (
                        <>
                          <span>{userRemainder}</span>
                          {showTrailingSuffix && (
                            <span className={isLightMode ? 'text-slate-400' : 'text-slate-500'}>
                              {suffix}
                            </span>
                          )}
                        </>
                      ) : (
                        <span
                          className={
                            isLightMode
                              ? 'text-slate-400 font-normal'
                              : 'text-slate-500 font-normal'
                          }
                        >
                          viết tiếp phần còn lại...
                        </span>
                      )}
                    </>
                  ) : (
                    <span>{userRemainder || ' '}</span>
                  )}
                  {'\u200b'}
                </div>

                {/* Native Auto-Growing Multi-Line Textarea */}
                <textarea
                  ref={textareaRef}
                  rows={1}
                  disabled={submitted}
                  value={textareaValue}
                  onChange={handleChange}
                  onFocus={handleFocus}
                  onClick={handleFocus}
                  onKeyDown={handleKeyDown}
                  data-submit-on-enter="true"
                  enterKeyHint="done"
                  placeholder={hasPrefix ? undefined : effectivePlaceholder}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="sentences"
                  spellCheck={false}
                  className={`${sharedTypographyClass} resize-none overflow-hidden border-0 bg-transparent outline-none m-0 ${
                    hasPrefix
                      ? isLightMode
                        ? 'text-transparent [-webkit-text-fill-color:transparent] caret-indigo-600 selection:bg-indigo-200/60'
                        : 'text-transparent [-webkit-text-fill-color:transparent] caret-cyan-400 selection:bg-cyan-500/30'
                      : isLightMode
                      ? 'text-slate-900 placeholder:text-slate-400 placeholder:font-normal'
                      : 'text-white placeholder:text-slate-500 placeholder:font-normal'
                  }`}
                />
              </div>
            )}
          </div>
        </div>

        {/* Grading result */}
        {submitted && (
          <div className="flex flex-col gap-2">
            {!result?.isCorrect && acceptedAnswers.length > 0 && (() => {
              const altAnswers = acceptedAnswers.slice(1);
              const visibleAlts = showAllAlternatives ? altAnswers : altAnswers.slice(0, 3);
              const hiddenAltCount = altAnswers.length - visibleAlts.length;
              return (
                <div
                  className={`${
                    embedded
                      ? 'px-3 py-2.5 rounded-lg border'
                      : '-mx-3 px-3 py-2.5 border-y sm:mx-0 sm:p-3 sm:rounded-lg sm:border'
                  } text-[15px] sm:text-base leading-relaxed ${
                    isLightMode
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-[#063024] border-emerald-500/50 text-emerald-100'
                  }`}
                >
                  <span
                    className={`font-bold text-xs sm:text-sm uppercase tracking-wider block mb-1 ${
                      isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                    }`}
                  >
                    Đáp án chuẩn:
                  </span>
                  <div className="font-semibold">{acceptedAnswers[0]}</div>
                  {altAnswers.length > 0 && (
                    <div
                      className={`mt-2 pt-2 border-t ${
                        isLightMode ? 'border-emerald-200' : 'border-emerald-700/50'
                      }`}
                    >
                      <span
                        className={`font-bold text-xs sm:text-sm uppercase tracking-wider block mb-1 ${
                          isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                        }`}
                      >
                        Các đáp án khác cũng được chấp nhận:
                      </span>
                      <ul className="list-disc pl-5 m-0 space-y-0.5 text-[15px] sm:text-base">
                        {visibleAlts.map((ans, idx) => (
                          <li key={idx} className="font-medium">
                            {ans}
                          </li>
                        ))}
                      </ul>
                      {altAnswers.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowAllAlternatives((prev) => !prev)}
                          className={`mt-1.5 text-xs font-bold underline bg-transparent border-none p-0 cursor-pointer ${
                            isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                          }`}
                        >
                          {showAllAlternatives
                            ? 'Thu gọn'
                            : `Xem thêm ${hiddenAltCount} đáp án khác`}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {result?.isCorrect && acceptedAnswers.length > 1 && (() => {
              const ignoreCommas = Boolean(question.ignore_commas);
              const matchedNorm = normalizeAnswerText(
                result?.matchedAnswer || result?.userDisplay || '',
                { expandContractions: true, ignoreCommas }
              );
              const otherAnswers = acceptedAnswers.filter(
                (ans) =>
                  ans !== result?.matchedAnswer &&
                  normalizeAnswerText(ans, { expandContractions: true, ignoreCommas }) !== matchedNorm
              );
              if (otherAnswers.length === 0) return null;
              const visibleOthers = showAllAlternatives ? otherAnswers : otherAnswers.slice(0, 3);
              const hiddenOtherCount = otherAnswers.length - visibleOthers.length;
              return (
                <div
                  className={`${
                    embedded
                      ? 'px-3 py-2.5 rounded-lg border'
                      : '-mx-3 px-3 py-2.5 border-y sm:mx-0 sm:p-3 sm:rounded-lg sm:border'
                  } text-[15px] sm:text-base leading-relaxed ${
                    isLightMode
                      ? 'bg-teal-50/80 border-teal-200 text-teal-950'
                      : 'bg-[#062925] border-teal-500/40 text-teal-100'
                  }`}
                >
                  <span
                    className={`font-bold text-xs sm:text-sm uppercase tracking-wider block mb-1 ${
                      isLightMode ? 'text-teal-700' : 'text-teal-300'
                    }`}
                  >
                    Các cách viết khác cũng đúng:
                  </span>
                  <ul className="list-disc pl-5 m-0 space-y-0.5 text-[15px] sm:text-base">
                    {visibleOthers.map((ans, idx) => (
                      <li key={idx} className="font-medium">
                        {ans}
                      </li>
                    ))}
                  </ul>
                  {otherAnswers.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllAlternatives((prev) => !prev)}
                      className={`mt-1.5 text-xs font-bold underline bg-transparent border-none p-0 cursor-pointer ${
                        isLightMode ? 'text-teal-700' : 'text-teal-300'
                      }`}
                    >
                      {showAllAlternatives
                        ? 'Thu gọn'
                        : `Xem thêm ${hiddenOtherCount} cách viết khác`}
                    </button>
                  )}
                </div>
              );
            })()}

            {question.explanation && (
              <div
                className={`${
                  embedded
                    ? 'px-3 py-2.5 rounded-lg border'
                    : '-mx-3 px-3 py-2.5 border-y sm:mx-0 sm:p-3.5 sm:rounded-lg sm:border'
                } text-[15px] sm:text-base leading-relaxed ${
                  isLightMode
                    ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                    : 'bg-[#101c42] border-sky-500/35 text-slate-200'
                }`}
              >
                <span
                  className={`font-bold mr-1.5 inline-flex items-center gap-1 align-baseline ${
                    isLightMode ? 'text-blue-700' : 'text-sky-300'
                  }`}
                >
                  <Brain size={16} className="shrink-0 inline" />
                  Giải thích:
                </span>
                {renderRichText(question.explanation)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SentenceRewriteQuestion;
