// src/components/exam/questions/SentenceRewriteQuestion.jsx
import React from 'react';
import { CheckCircle2, XCircle, Brain, PenLine } from 'lucide-react';
import { renderRichText } from '@/features/practice/exams/components/examUtils';

const SentenceRewriteQuestion = ({
  question,
  qNumber,
  value = '',
  onChange,
  submitted,
  result,
  isLightMode = true,
}) => {
  const acceptedAnswers = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
    ? question.accepted_answers
    : [question.correct_answer].filter(Boolean);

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

        <div className="flex-1 flex flex-col gap-3">
          {/* Original sentence & optional keyword */}
          <div
            className={`p-3.5 rounded-xl border ${
              isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-800'
                : 'bg-[#05081f] border-slate-800 text-slate-100'
            }`}
          >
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
              <div className="flex items-center gap-2 text-sm font-semibold">
                {result?.isCorrect ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600">
                    <CheckCircle2 size={16} /> Chính xác!
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-rose-600">
                    <XCircle size={16} /> Chưa chính xác
                  </span>
                )}
              </div>

              {!result?.isCorrect && acceptedAnswers.length > 0 && (
                <div
                  className={`p-3 rounded-lg border text-sm ${
                    isLightMode
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-[#063024] border-emerald-500/50 text-emerald-200'
                  }`}
                >
                  <span className="font-bold text-xs uppercase tracking-wider block mb-1 text-emerald-600">
                    Đáp án chuẩn:
                  </span>
                  <div className="font-semibold">{acceptedAnswers[0]}</div>
                </div>
              )}

              {question.explanation && (
                <div
                  className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
                    isLightMode
                      ? 'bg-sky-50 border-sky-200 text-slate-700'
                      : 'bg-[#0a133d] border-cyan-500/30 text-slate-300'
                  }`}
                >
                  <Brain size={16} className="text-sky-500 shrink-0 mt-0.5" />
                  <div className="leading-relaxed">
                    <span className="font-bold text-sky-600 mr-1">Giải thích:</span>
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
