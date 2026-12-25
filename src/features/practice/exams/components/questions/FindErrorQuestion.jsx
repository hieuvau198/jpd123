// src/components/exam/questions/FindErrorQuestion.jsx
import React, { useMemo, useState, useEffect } from 'react';
import { CheckCircle2, XCircle, Brain, ArrowRight, Languages } from 'lucide-react';
import { parseErrorPrompt, renderRichText } from '@/features/practice/exams/components/examUtils';

const FindErrorQuestion = ({
  question,
  qNumber,
  value,
  onChange,
  submitted,
  result,
  isLightMode = true,
  practiceMode = false,
  eliminatedIds = [],
  onHintUsed = null,
}) => {
  const { parts, segmentsMap } = useMemo(
    () => parseErrorPrompt(question.prompt || ''),
    [question.prompt]
  );

  const [showTranslation, setShowTranslation] = useState(false);

  useEffect(() => {
    setShowTranslation(false);
  }, [question?.id]);

  const eliminatedSet = new Set(eliminatedIds || []);
  const canTranslate = practiceMode && Boolean(String(question.prompt_vi || '').trim());

  const options = useMemo(() => {
    if (Array.isArray(question.options) && question.options.length > 0) {
      return question.options;
    }
    const sourceMap = question.segments || segmentsMap;
    return ['A', 'B', 'C', 'D']
      .filter((key) => sourceMap[key] !== undefined)
      .map((key) => ({ id: key, text: sourceMap[key] }));
  }, [question.options, question.segments, segmentsMap]);

  const correctId = String(question.correct_answer || '').trim().toUpperCase();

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

  return (
    <div
      id={`exam-q-${qNumber}`}
      className={`rounded-xl border p-4 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`}
    >
      {/* Sentence with clickable underlined A/B/C/D segments */}
      <div className="flex items-start gap-3 mb-4">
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

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 text-base sm:text-[17px] leading-[2.3] font-medium">
              {parts.map((part, idx) => {
                if (part.type === 'text') {
                  return <React.Fragment key={idx}>{renderRichText(part.content)}</React.Fragment>;
                }

                const isSelected = value === part.label;
                const isCorrectSeg = part.label === correctId;
                const isEliminated = !submitted && eliminatedSet.has(part.label);

                let segClass = isLightMode
                  ? 'border-slate-500 hover:bg-indigo-50 text-slate-900'
                  : 'border-cyan-400/70 hover:bg-cyan-950/60 text-slate-100';

                if (submitted) {
                  if (isCorrectSeg) {
                    segClass = isLightMode
                      ? 'bg-emerald-100 border-emerald-600 text-emerald-900 font-bold'
                      : 'bg-emerald-900/60 border-emerald-400 text-emerald-200 font-bold';
                  } else if (isSelected && !isCorrectSeg) {
                    segClass = isLightMode
                      ? 'bg-rose-100 border-rose-600 text-rose-900 font-bold'
                      : 'bg-rose-900/60 border-rose-400 text-rose-200 font-bold';
                  }
                } else if (isSelected) {
                  segClass = isLightMode
                    ? 'bg-indigo-100 border-indigo-600 text-indigo-900 font-bold'
                    : 'bg-cyan-900/60 border-cyan-300 text-cyan-200 font-bold';
                } else if (isEliminated) {
                  segClass = isLightMode
                    ? 'border-slate-300 text-slate-400 opacity-45 line-through'
                    : 'border-slate-700 text-slate-500 opacity-45 line-through';
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={submitted}
                    onClick={() => onChange(part.label)}
                    className={`inline-flex items-baseline gap-1 mx-0.5 px-1.5 py-0.5 rounded-md border-b-2 transition-all align-baseline ${
                      submitted ? 'cursor-default' : 'cursor-pointer'
                    } ${segClass}`}
                  >
                    <span>{part.content}</span>
                    <sup
                      className={`text-[11px] font-extrabold px-1 rounded ${
                        submitted && isCorrectSeg
                          ? 'bg-emerald-600 text-white'
                          : submitted && isSelected && !isCorrectSeg
                          ? 'bg-rose-600 text-white'
                          : !submitted && isSelected
                          ? 'bg-indigo-600 text-white'
                          : isLightMode
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-slate-700 text-slate-200'
                      }`}
                    >
                      {part.label}
                    </sup>
                  </button>
                );
              })}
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
                    ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500/60 hover:text-sky-300'
                }`}
              >
                <Languages size={13} />
                <span>{showTranslation ? 'Ẩn dịch' : 'Dịch'}</span>
              </button>
            )}
          </div>
          {showTranslation && question.prompt_vi && (
            <div
              className={`mt-2 text-xs sm:text-sm leading-relaxed px-2.5 py-1.5 rounded-lg border-l-2 ${
                isLightMode
                  ? 'bg-sky-50/80 border-sky-400 text-sky-900'
                  : 'bg-sky-950/50 border-sky-400 text-sky-200'
              }`}
            >
              {renderRichText(question.prompt_vi)}
            </div>
          )}
        </div>
      </div>

      {/* Synced A/B/C/D option cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {options.map((opt) => {
          const isSelected = value === opt.id;
          const isCorrectOpt = opt.id === correctId;
          const isEliminated = !submitted && eliminatedSet.has(opt.id);

          let btnStyle = isLightMode
            ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40'
            : 'bg-[#05081f] border-slate-800 text-slate-200 hover:border-cyan-500/60';

          if (submitted) {
            if (isCorrectOpt) {
              btnStyle = isLightMode
                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                : 'bg-[#063024] border-emerald-500 text-emerald-200 font-semibold';
            } else if (isSelected && !isCorrectOpt) {
              btnStyle = isLightMode
                ? 'bg-rose-50 border-rose-500 text-rose-900'
                : 'bg-[#3b0f1d] border-rose-500 text-rose-200';
            } else {
              btnStyle = isLightMode
                ? 'bg-slate-50/40 border-slate-200/60 text-slate-400'
                : 'bg-[#05081f]/50 border-slate-800/60 text-slate-500';
            }
          } else if (isSelected) {
            btnStyle = isLightMode
              ? 'bg-indigo-50 border-indigo-500 text-indigo-900 font-semibold shadow-sm'
              : 'bg-[#121f5c] border-cyan-400 text-cyan-200 font-semibold';
          } else if (isEliminated) {
            btnStyle = isLightMode
              ? 'bg-slate-50/40 border-slate-200/60 text-slate-400 opacity-45 line-through'
              : 'bg-[#05081f]/40 border-slate-800/50 text-slate-500 opacity-45 line-through';
          }

          return (
            <button
              key={opt.id}
              type="button"
              disabled={submitted}
              onClick={() => onChange(opt.id)}
              className={`px-3 py-2.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 text-sm ${
                submitted ? 'cursor-default' : 'cursor-pointer'
              } ${btnStyle}`}
            >
              <span className="truncate">
                <strong className="mr-1.5">{opt.id}.</strong>
                {opt.text}
              </span>
              {submitted && isCorrectOpt && (
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
              )}
              {submitted && isSelected && !isCorrectOpt && (
                <XCircle size={16} className="text-rose-500 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Correction & explanation after submit */}
      {submitted && (question.correction || question.explanation) && (
        <div
          className={`mt-4 p-3.5 rounded-lg border text-sm flex flex-col gap-2 ${
            isLightMode
              ? 'bg-blue-50/70 border-blue-200 text-slate-800'
              : 'bg-[#101c42] border-sky-500/35 text-slate-200'
          }`}
        >
          {question.correction && (
            <div className="flex flex-wrap items-center gap-2 font-semibold">
              <span
                className={`text-xs uppercase tracking-wider font-bold ${
                  isLightMode ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                Sửa lỗi:
              </span>
              <span
                className={`line-through ${
                  isLightMode ? 'text-rose-700' : 'text-rose-400'
                }`}
              >
                {segmentsMap[correctId] || question.segments?.[correctId]}
              </span>
              <ArrowRight size={14} className="text-slate-400" />
              <span
                className={`px-2 py-0.5 rounded font-bold ${
                  isLightMode
                    ? 'text-emerald-900 bg-emerald-100'
                    : 'text-emerald-200 bg-emerald-900/60'
                }`}
              >
                {question.correction}
              </span>
            </div>
          )}
          {question.explanation && (
            <div className="flex items-start gap-2 leading-relaxed">
              <Brain
                size={16}
                className={`shrink-0 mt-0.5 ${isLightMode ? 'text-blue-600' : 'text-sky-400'}`}
              />
              <div>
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
  );
};

export default FindErrorQuestion;
