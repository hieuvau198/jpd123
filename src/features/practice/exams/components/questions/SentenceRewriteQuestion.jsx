// src/components/exam/questions/SentenceRewriteQuestion.jsx
import React, { useState, useEffect } from 'react';
import { Brain, PenLine, Languages } from 'lucide-react';
import { normalizeAnswerText, renderRichText } from '@/features/practice/exams/components/examUtils';

const SentenceRewriteQuestion = ({
  question,
  qNumber,
  value = '',
  onChange,
  submitted,
  result,
  isLightMode = true,
  practiceMode = false,
  onHintUsed = null,
}) => {
  const acceptedAnswers = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
    ? question.accepted_answers
    : [question.correct_answer].filter(Boolean);

  const [showTranslation, setShowTranslation] = useState(false);

  useEffect(() => {
    setShowTranslation(false);
  }, [question?.id]);

  const translationText = String(question.prompt_vi || question.meaning || '').trim();
  const canTranslate = practiceMode && Boolean(translationText);

  const cardBg = isLightMode
    ? 'bg-white border-slate-200 text-slate-800'
    : 'bg-[#090f33] border-slate-800 text-slate-100';

  const statusBorder = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'border-emerald-400 ring-1 ring-emerald-200'
        : 'border-emerald-500/70'
      : isLightMode
      ? 'border-rose-400 ring-1 ring-rose-200'
      : 'border-rose-500/70'
    : '';

  const inputStateClass = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-medium'
        : 'bg-[#063024] border-emerald-500 text-emerald-200'
      : isLightMode
      ? 'bg-rose-50 border-rose-500 text-rose-900'
      : 'bg-[#3b0f1d] border-rose-500 text-rose-200'
    : isLightMode
    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
    : 'bg-[#05081f] border-slate-700 text-white focus:border-cyan-400';

  return (
    <div
      id={`exam-q-${qNumber}`}
      className={`rounded-xl border p-4 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`shrink-0 inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-lg text-sm font-bold ${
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
          {qNumber}
        </span>

        <div className="flex-1 min-w-0 flex flex-col gap-3">
          {/* Original sentence & optional keyword */}
          <div
            className={`p-3.5 rounded-xl border ${
              isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-800'
                : 'bg-[#05081f] border-slate-800 text-slate-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                {question.instruction && (
                  <div className="text-xs uppercase font-bold tracking-wider text-indigo-500 mb-1">
                    {question.instruction}
                  </div>
                )}
                <div className="text-base sm:text-[17px] font-medium leading-relaxed flex flex-wrap items-center gap-2">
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
                  className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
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
            {showTranslation && translationText && (
              <div
                className={`mt-2 text-xs sm:text-sm leading-relaxed px-2.5 py-1.5 rounded-lg border-l-2 ${
                  isLightMode
                    ? 'bg-sky-50/90 border-sky-400 text-sky-900'
                    : 'bg-sky-950/50 border-sky-400 text-sky-200'
                }`}
              >
                {renderRichText(translationText)}
              </div>
            )}
          </div>

          {/* Rewrite input box with optional prefix */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-indigo-600 shrink-0">
              <PenLine size={15} />
              <span>→</span>
              {question.prefix && (
                <span
                  className={`px-2.5 py-1.5 rounded-lg border text-sm sm:text-base font-semibold ${
                    isLightMode
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                      : 'bg-indigo-950/60 border-indigo-500/40 text-indigo-200'
                  }`}
                >
                  {question.prefix}
                </span>
              )}
            </div>

            <div className="flex-1 flex items-center gap-1.5">
              <input
                type="text"
                disabled={submitted}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={
                  question.prefix
                    ? 'Viết tiếp phần còn lại của câu...'
                    : 'Viết lại câu hoàn chỉnh...'
                }
                autoComplete="off"
                spellCheck={false}
                className={`w-full px-3.5 py-2.5 rounded-xl border-2 text-sm sm:text-base outline-none transition-all ${inputStateClass}`}
              />
              {question.suffix && (
                <span className="font-bold text-lg text-slate-500 shrink-0">
                  {question.suffix}
                </span>
              )}
            </div>
          </div>

          {/* Grading result */}
          {submitted && (
            <div className="flex flex-col gap-2">
              {!result?.isCorrect && acceptedAnswers.length > 0 && (
                <div
                  className={`p-3 rounded-lg border text-sm ${
                    isLightMode
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-[#063024] border-emerald-500/50 text-emerald-100'
                  }`}
                >
                  <span
                    className={`font-bold text-xs uppercase tracking-wider block mb-1 ${
                      isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                    }`}
                  >
                    Đáp án chuẩn:
                  </span>
                  <div className="font-semibold">{acceptedAnswers[0]}</div>
                  {acceptedAnswers.length > 1 && (
                    <div
                      className={`mt-2 pt-2 border-t ${
                        isLightMode ? 'border-emerald-200' : 'border-emerald-700/50'
                      }`}
                    >
                      <span
                        className={`font-bold text-xs uppercase tracking-wider block mb-1 ${
                          isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                        }`}
                      >
                        Các đáp án khác cũng được chấp nhận:
                      </span>
                      <ul className="list-disc pl-5 m-0 space-y-0.5 text-xs sm:text-sm">
                        {acceptedAnswers.slice(1).map((ans, idx) => (
                          <li key={idx} className="font-medium">
                            {ans}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {result?.isCorrect && acceptedAnswers.length > 1 && (() => {
                const matchedNorm = normalizeAnswerText(
                  result?.matchedAnswer || result?.userDisplay || '',
                  { expandContractions: true }
                );
                const otherAnswers = acceptedAnswers.filter(
                  (ans) =>
                    ans !== result?.matchedAnswer &&
                    normalizeAnswerText(ans, { expandContractions: true }) !== matchedNorm
                );
                if (otherAnswers.length === 0) return null;
                return (
                  <div
                    className={`p-3 rounded-lg border text-sm ${
                      isLightMode
                        ? 'bg-teal-50/80 border-teal-200 text-teal-950'
                        : 'bg-[#062925] border-teal-500/40 text-teal-100'
                    }`}
                  >
                    <span
                      className={`font-bold text-xs uppercase tracking-wider block mb-1 ${
                        isLightMode ? 'text-teal-700' : 'text-teal-300'
                      }`}
                    >
                      Các cách viết khác cũng đúng:
                    </span>
                    <ul className="list-disc pl-5 m-0 space-y-0.5 text-xs sm:text-sm">
                      {otherAnswers.map((ans, idx) => (
                        <li key={idx} className="font-medium">
                          {ans}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })()}

              {question.explanation && (
                <div
                  className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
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
                    {renderRichText(question.explanation)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SentenceRewriteQuestion;
