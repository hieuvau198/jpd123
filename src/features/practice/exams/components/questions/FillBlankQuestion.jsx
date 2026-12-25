// src/components/exam/questions/FillBlankQuestion.jsx
import React, { useState, useEffect } from 'react';
import { Brain, Languages } from 'lucide-react';
import { renderRichText } from '@/features/practice/exams/components/examUtils';

const FillBlankQuestion = ({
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
}) => {
  const prompt = question.prompt || '';
  const hasInlineBlank = /_{3,}/.test(prompt);
  const blankParts = hasInlineBlank ? prompt.split(/_{3,}/) : null;

  const [showTranslation, setShowTranslation] = useState(false);

  useEffect(() => {
    setShowTranslation(false);
  }, [question?.id]);

  const canTranslate = practiceMode && Boolean(String(question.prompt_vi || '').trim());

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

  const inputStateClass = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'bg-emerald-50 border-emerald-500 text-emerald-800 font-bold'
        : 'bg-[#063024] border-emerald-500 text-emerald-200 font-bold'
      : isLightMode
      ? 'bg-rose-50 border-rose-500 text-rose-800 font-semibold'
      : 'bg-[#3b0f1d] border-rose-500 text-rose-200 font-semibold'
    : isLightMode
    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
    : 'bg-[#05081f] border-slate-700 text-white focus:border-cyan-400';

  const acceptedAnswers = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
    ? question.accepted_answers
    : [question.correct_answer].filter(Boolean);

  return (
    <div
      id={embedded ? undefined : `exam-q-${qNumber}`}
      className={
        embedded
          ? 'transition-all'
          : `rounded-none sm:rounded-xl border-x-0 border-y sm:border px-3 py-3 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`
      }
    >
      <div className="flex flex-col gap-2.5 sm:gap-3">
        {/* Top Meta Bar: Câu {qNumber} + optional hint_word on left; Dịch button on right */}
        {(!embedded || question.hint_word || canTranslate) && (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {!embedded && (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wide ${
                    submitted
                      ? result?.isCorrect
                        ? 'bg-emerald-500 text-white'
                        : 'bg-rose-500 text-white'
                      : String(value || '').trim()
                      ? 'bg-indigo-600 text-white'
                      : isLightMode
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Câu {qNumber}
                </span>
              )}

              {question.hint_word && (
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wide uppercase border ${
                    isLightMode
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                  }`}
                >
                  {question.hint_word}
                </span>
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
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500/60 hover:text-sky-300'
                }`}
              >
                <Languages size={13} />
                <span>{showTranslation ? 'Ẩn dịch' : 'Dịch'}</span>
              </button>
            )}
          </div>
        )}

        {/* Full-width Prompt */}
        <div className="text-[15.5px] sm:text-[17px] font-medium leading-loose">
          {hasInlineBlank && blankParts ? (
            <span>
              {renderRichText(blankParts[0])}
              <input
                type="text"
                disabled={submitted}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="Nhập từ..."
                autoComplete="off"
                spellCheck={false}
                className={`inline-block mx-1.5 px-2.5 sm:px-3 py-1 rounded-lg border-2 text-center text-[15px] sm:text-base min-w-[130px] max-w-full sm:max-w-[260px] outline-none transition-all ${inputStateClass}`}
              />
              {renderRichText(blankParts.slice(1).join('___'))}
            </span>
          ) : (
            <div>{renderRichText(prompt)}</div>
          )}
        </div>

        {showTranslation && question.prompt_vi && (
          <div
            className={`-mt-0.5 text-[15px] sm:text-base leading-relaxed px-3 py-2 rounded-lg border-l-3 ${
              isLightMode
                ? 'bg-sky-50/90 border-sky-400 text-sky-950'
                : 'bg-sky-950/50 border-sky-400 text-sky-100'
            }`}
          >
            {renderRichText(question.prompt_vi)}
          </div>
        )}

        {/* Standalone input when prompt has no ___ */}
        {!hasInlineBlank && (
          <input
            type="text"
            disabled={submitted}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Nhập đáp án của bạn..."
            autoComplete="off"
            spellCheck={false}
            className={`w-full sm:max-w-md px-3.5 py-2.5 rounded-xl border-2 text-[15px] sm:text-base outline-none transition-all ${inputStateClass}`}
          />
        )}

        {/* Grading feedback */}
        {submitted && !result?.isCorrect && acceptedAnswers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[15px] sm:text-base">
            <span
              className={`px-3 py-1.5 rounded-lg border font-semibold ${
                isLightMode
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-[#063024] border-emerald-500/50 text-emerald-200'
              }`}
            >
              Đáp án đúng: {acceptedAnswers.join(' / ')}
            </span>
          </div>
        )}

        {submitted && question.explanation && (
          <div
            className={`-mx-3 px-3 py-2.5 border-y sm:mx-0 sm:p-3.5 sm:rounded-lg sm:border text-[15px] sm:text-base leading-relaxed ${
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
    </div>
  );
};

export default FillBlankQuestion;
