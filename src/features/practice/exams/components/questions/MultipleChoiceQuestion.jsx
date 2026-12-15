// src/components/exam/questions/MultipleChoiceQuestion.jsx
import React from 'react';
import { CheckCircle2, XCircle, Brain } from 'lucide-react';
import { renderRichText } from '@/features/practice/exams/components/examUtils';

const MultipleChoiceQuestion = ({
  question,
  qNumber,
  value,
  onChange,
  submitted,
  result,
  isLightMode = true,
  embedded = false,
}) => {
  const options = question.options || [];
  const correctId = question.correct_answer || question.correct_option_id;
  const isShortOptions = options.every((o) => String(o.text || '').replace(/<[^>]*>/g, '').length <= 32);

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

  const hasPrompt = Boolean(String(question.prompt || '').trim());

  return (
    <div
      id={embedded ? undefined : `exam-q-${qNumber}`}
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
                submitted
                  ? result?.isCorrect
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                  : value
                  ? 'bg-indigo-600 text-white'
                  : isLightMode
                  ? 'bg-slate-100 text-slate-700'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {qNumber}
            </span>
          )}
          <div className={`flex-1 font-medium leading-relaxed ${embedded ? 'text-[15px]' : 'text-base sm:text-[17px]'}`}>
            {renderRichText(question.prompt)}
          </div>
        </div>
      )}

      {/* Options */}
      <div className={`grid ${embedded ? 'gap-2' : 'gap-2.5'} ${isShortOptions ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
        {options.map((opt) => {
          const isSelected = value === opt.id;
          const isCorrectOpt = opt.id === correctId;

          let btnStyle = isLightMode
            ? 'bg-slate-50/70 border-slate-200 text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40'
            : 'bg-[#05081f] border-slate-800 text-slate-200 hover:border-cyan-500/60 hover:bg-[#0d1646]';

          if (submitted) {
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
              disabled={submitted}
              onClick={() => onChange(opt.id)}
              className={`w-full px-4 py-3 rounded-xl border text-left transition-all flex items-center justify-between gap-3 text-sm sm:text-base ${
                submitted ? 'cursor-default' : 'cursor-pointer'
              } ${btnStyle}`}
            >
              <div className="flex items-start gap-2.5 flex-1">
                <span
                  className={`shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center border mt-0.5 ${
                    submitted && isCorrectOpt
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : submitted && isSelected && !isCorrectOpt
                      ? 'bg-rose-500 border-rose-500 text-white'
                      : !submitted && isSelected
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : isLightMode
                      ? 'bg-white border-slate-300 text-slate-600'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {opt.id}
                </span>
                <span className="leading-snug">{renderRichText(opt.text)}</span>
              </div>

              {submitted && isCorrectOpt && (
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
              )}
              {submitted && isSelected && !isCorrectOpt && (
                <XCircle size={18} className="text-rose-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Explanation after submit */}
      {submitted && question.explanation && (
        <div
          className={`mt-4 p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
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
  );
};

export default MultipleChoiceQuestion;
