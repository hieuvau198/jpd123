import React, { useRef } from 'react';
import { CheckCircle2 } from 'lucide-react';
import RichFormattedText from '@/features/practice/learning/core/RichFormattedText';
import ChemQuickKeyBar from '../components/ChemQuickKeyBar';
import { matchesChemAnswer } from '../grading/chemGrader';

export const getReactionCompleteAccepted = (question) => {
  if (Array.isArray(question?.accepted_answers) && question.accepted_answers.length > 0) {
    return question.accepted_answers;
  }
  if (Array.isArray(question?.blanks) && question.blanks[0]?.accepted_answers) {
    return question.blanks[0].accepted_answers;
  }
  if (question?.correct_answer) return [question.correct_answer];
  return [];
};

export const canSubmitReactionComplete = (question, answer) => {
  return String(answer ?? '').trim().length > 0;
};

export const gradeReactionComplete = (question, answer) => {
  const accepted = getReactionCompleteAccepted(question);
  const isCorrect = matchesChemAnswer(answer, accepted, {
    caseSensitive: Boolean(question.case_sensitive),
  });
  return {
    isCorrect,
    acceptedAnswers: accepted,
    correctDisplay: accepted[0] || '',
  };
};

const ReactionCompleteQuestion = ({
  question,
  answer,
  onChange,
  checked,
  gradeResult,
  onSubmitShortcut,
  isLightMode = true,
}) => {
  const inputRef = useRef(null);
  const arrow = question.arrow || '→';
  const missingSide = question.missing_side || (question.left && !question.right ? 'right' : 'right');
  const wordBank = Array.isArray(question.word_bank) ? question.word_bank : [];

  const handleInsertSymbol = (sym) => {
    if (checked) return;
    const current = String(answer ?? '');
    const inputEl = inputRef.current;
    if (inputEl && typeof inputEl.selectionStart === 'number') {
      const start = inputEl.selectionStart;
      const end = inputEl.selectionEnd;
      const next = current.slice(0, start) + sym + current.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        inputEl.focus();
        inputEl.setSelectionRange(start + sym.length, start + sym.length);
      });
    } else {
      onChange(current + sym);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !checked && onSubmitShortcut) {
      e.preventDefault();
      onSubmitShortcut();
    }
  };

  let inputCls = isLightMode
    ? 'bg-white border-cyan-300 text-slate-900 focus:border-cyan-600'
    : 'bg-[#05081f] border-cyan-500/40 text-white focus:border-cyan-400';

  if (checked) {
    inputCls = gradeResult?.isCorrect
      ? isLightMode
        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold'
        : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold'
      : isLightMode
      ? 'bg-rose-50 border-rose-500 text-rose-900 font-bold'
      : 'bg-rose-950/60 border-rose-500 text-rose-200 font-bold';
  }

  return (
    <div className="flex flex-col gap-3">
      {question.prompt && (
        <div
          className={`text-sm sm:text-[15px] font-semibold leading-relaxed ${
            isLightMode ? 'text-slate-700' : 'text-slate-200'
          }`}
        >
          <RichFormattedText content={question.prompt} isLightMode={isLightMode} />
        </div>
      )}

      {/* Visual Equation Shell */}
      <div
        className={`p-3.5 sm:p-4 rounded-xl border flex flex-wrap items-center justify-center gap-2 text-sm sm:text-base font-extrabold ${
          isLightMode
            ? 'bg-cyan-50/50 border-cyan-200/80 text-slate-900'
            : 'bg-[#050a24] border-cyan-500/30 text-white'
        }`}
      >
        {missingSide === 'left' ? (
          <span className="px-2.5 py-1 rounded-lg border border-dashed border-cyan-500 text-cyan-700 dark:text-cyan-300 text-xs sm:text-sm">
            {answer?.trim() ? (
              <RichFormattedText content={answer} isLightMode={isLightMode} />
            ) : (
              '?'
            )}
          </span>
        ) : (
          question.left && <RichFormattedText content={question.left} isLightMode={isLightMode} />
        )}

        <span className="inline-flex flex-col items-center px-1 leading-none">
          {question.condition && (
            <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mb-0.5">
              {question.condition}
            </span>
          )}
          <span className="text-lg font-black text-cyan-600 dark:text-cyan-400">{arrow}</span>
        </span>

        {missingSide === 'right' ? (
          question.right && question.right.includes('___') ? (
            <span>
              <RichFormattedText
                content={question.right.replace(/_{3,}/, answer?.trim() || '___')}
                isLightMode={isLightMode}
              />
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-lg border border-dashed border-cyan-500 text-cyan-700 dark:text-cyan-300 text-xs sm:text-sm">
              {answer?.trim() ? (
                <RichFormattedText content={answer} isLightMode={isLightMode} />
              ) : (
                '?'
              )}
            </span>
          )
        ) : (
          question.right && <RichFormattedText content={question.right} isLightMode={isLightMode} />
        )}
      </div>

      {/* Optional 1-tap Word Bank */}
      {wordBank.length > 0 && !checked && (
        <div className="flex flex-wrap gap-1.5">
          {wordBank.map((chip, idx) => {
            const isSelected = String(answer || '').trim() === String(chip).trim();
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onChange(chip)}
                className={`px-3 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-cyan-600 border-cyan-600 text-white'
                    : isLightMode
                    ? 'bg-white border-slate-200 text-slate-800 hover:border-cyan-400'
                    : 'bg-slate-900 border-slate-700 text-slate-100 hover:border-cyan-400'
                }`}
              >
                <RichFormattedText content={chip} isLightMode={isLightMode} />
              </button>
            );
          })}
        </div>
      )}

      {/* Text Input + Quick Keys */}
      <div className="flex flex-col gap-1">
        <input
          ref={inputRef}
          type="text"
          disabled={checked}
          value={answer ?? ''}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={question.placeholder || 'Nhập công thức hoặc sản phẩm (VD: CuSO4 + H2O)...'}
          className={`w-full h-11 px-3.5 rounded-xl border-2 text-sm sm:text-base font-bold outline-none transition-colors ${inputCls}`}
        />
        <ChemQuickKeyBar
          onInsert={handleInsertSymbol}
          extraKeys={question.quick_keys}
          isLightMode={isLightMode}
          disabled={checked}
        />
      </div>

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
            Đáp án đúng:{' '}
            <RichFormattedText content={gradeResult?.correctDisplay} isLightMode={isLightMode} />
          </span>
        </div>
      )}
    </div>
  );
};

export default ReactionCompleteQuestion;
