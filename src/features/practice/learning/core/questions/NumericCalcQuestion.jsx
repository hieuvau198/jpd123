import React from 'react';
import { Calculator, CheckCircle2, XCircle } from 'lucide-react';
import RichFormattedText, { SafeBlockMath } from '../RichFormattedText';
import { useSubjectModule } from '../SubjectContext';
import {
  matchesNumericAnswer,
  parseNumericAnswer,
} from '@/features/practice/learning/subjects/chemistry/grading/chemGrader';

export const canSubmitNumericCalc = (question, answer) => {
  return parseNumericAnswer(answer) !== null;
};

export const gradeNumericCalc = (question, answer) => {
  const expected =
    question.accepted_answers !== undefined
      ? question.accepted_answers
      : question.correct_answer ?? question.answer;
  const tolerance = question.tolerance ?? 0.01;
  const isCorrect = matchesNumericAnswer(answer, expected, tolerance);
  const displayVal = Array.isArray(expected) ? expected[0] : expected;
  const unit = question.unit ? ` ${question.unit}` : '';

  return {
    isCorrect,
    expected: displayVal,
    unit: question.unit || '',
    correctDisplay: `${displayVal}${unit}`,
  };
};

const NumericCalcQuestion = ({
  question,
  answer,
  onChange,
  checked,
  gradeResult,
  onSubmitShortcut,
  isLightMode = true,
}) => {
  const { subjectModule, openToolkit } = useSubjectModule();
  const isChem = subjectModule?.id === 'chemistry';

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !checked && onSubmitShortcut) {
      e.preventDefault();
      onSubmitShortcut();
    }
  };

  let inputCls = isLightMode
    ? 'bg-white border-slate-300 text-slate-900 focus:border-cyan-500'
    : 'bg-[#05081f] border-slate-700 text-white focus:border-cyan-400';

  if (checked) {
    inputCls = gradeResult?.isCorrect
      ? isLightMode
        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-extrabold'
        : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-extrabold'
      : isLightMode
      ? 'bg-rose-50 border-rose-500 text-rose-900 font-extrabold'
      : 'bg-rose-950/60 border-rose-500 text-rose-200 font-extrabold';
  }

  return (
    <div className="flex flex-col gap-3">
      {(question.prompt || question.formula || question.svgCode) && (
        <div
          className={`px-3 py-2.5 sm:p-4 rounded-xl border flex flex-col gap-2 ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
              : 'bg-[#05081f] border-slate-800 text-slate-100'
          }`}
        >
          {question.prompt && (
            <div className="text-[15px] sm:text-[17px] font-semibold leading-relaxed">
              <RichFormattedText content={question.prompt} isLightMode={isLightMode} />
            </div>
          )}
          {question.formula && (
            <div className="p-2.5 rounded-lg bg-cyan-50/80 dark:bg-cyan-950/40 border-l-4 border-cyan-500 text-center">
              <SafeBlockMath math={question.formula} />
            </div>
          )}
          {question.svgCode && (
            <div
              className="flex justify-center overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: question.svgCode }}
            />
          )}
        </div>
      )}

      {/* Numeric Input + Unit + Optional Molar Mass Shortcut */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center flex-1 min-w-[200px] max-w-sm">
          <input
            type="text"
            inputMode="decimal"
            disabled={checked}
            value={answer ?? ''}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={question.placeholder || 'Nhập số (VD: 12,5)...'}
            className={`w-full h-11 px-3.5 text-base font-bold border-2 outline-none transition-colors ${
              question.unit ? 'rounded-l-xl border-r-0' : 'rounded-xl'
            } ${inputCls}`}
          />
          {question.unit && (
            <span
              className={`h-11 px-3.5 rounded-r-xl border-2 border-l-0 flex items-center justify-center text-sm font-extrabold shrink-0 ${
                isLightMode
                  ? 'bg-slate-100 border-slate-300 text-slate-700'
                  : 'bg-slate-800 border-slate-700 text-cyan-300'
              }`}
            >
              {question.unit}
            </span>
          )}
        </div>

        {isChem && !checked && (
          <button
            type="button"
            onClick={() => openToolkit('molar')}
            className={`h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isLightMode
                ? 'bg-cyan-50 border-cyan-300 text-cyan-800 hover:bg-cyan-100'
                : 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300 hover:border-cyan-400'
            }`}
          >
            <Calculator size={15} />
            <span>Tính M</span>
          </button>
        )}
      </div>

      {!checked && question.rounding_note && (
        <div className={`text-xs ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
          {question.rounding_note}
        </div>
      )}

      {checked && !gradeResult?.isCorrect && (
        <div
          className={`px-3 py-2 rounded-xl border text-xs sm:text-sm flex items-center gap-2 font-bold ${
            isLightMode
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
          <span>
            Đáp án đúng: <strong>{gradeResult?.correctDisplay}</strong>
            {question.tolerance ? ` (sai số ±${question.tolerance})` : ''}
          </span>
        </div>
      )}
    </div>
  );
};

export default NumericCalcQuestion;
