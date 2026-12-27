import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import RichFormattedText, { SafeBlockMath } from '../RichFormattedText';

const LABELS = ['a', 'b', 'c', 'd', 'e', 'f'];

export const getTrueFalseStatements = (question) => {
  const raw = Array.isArray(question?.statements)
    ? question.statements
    : Array.isArray(question?.items)
    ? question.items
    : Array.isArray(question?.sub_questions)
    ? question.sub_questions
    : [];

  return raw.map((st, idx) => {
    let correctBool = false;
    if (typeof st.correct === 'boolean') {
      correctBool = st.correct;
    } else if (typeof st.is_true === 'boolean') {
      correctBool = st.is_true;
    } else {
      const rawAns = String(st.correct_answer ?? st.answer ?? '').trim().toLowerCase();
      correctBool = rawAns === 'true' || rawAns === 'đ' || rawAns === 'đúng' || rawAns === 'd' || rawAns === '1';
    }

    return {
      id: String(st.id || LABELS[idx] || `s_${idx + 1}`),
      label: st.label || LABELS[idx] || `${idx + 1}`,
      text: String(st.text ?? st.prompt ?? st.statement ?? ''),
      correct: correctBool,
      explanation: st.explanation ? String(st.explanation) : '',
    };
  });
};

export const canSubmitTrueFalseGroup = (question, answer) => {
  const statements = getTrueFalseStatements(question);
  if (statements.length === 0) return false;
  const map = answer && typeof answer === 'object' ? answer : {};
  return statements.every((st) => typeof map[st.id] === 'boolean');
};

export const gradeTrueFalseGroup = (question, answer) => {
  const statements = getTrueFalseStatements(question);
  const map = answer && typeof answer === 'object' ? answer : {};

  const statementResults = statements.map((st) => {
    const userVal = typeof map[st.id] === 'boolean' ? map[st.id] : null;
    const isCorrect = userVal !== null && userVal === st.correct;
    return {
      id: st.id,
      label: st.label,
      userVal,
      expected: st.correct,
      isCorrect,
    };
  });

  const correctSubCount = statementResults.filter((r) => r.isCorrect).length;
  const totalSubCount = statementResults.length;
  const isCorrect = totalSubCount > 0 && correctSubCount === totalSubCount;

  return {
    isCorrect,
    correctSubCount,
    totalSubCount,
    statementResults,
    correctDisplay: statementResults
      .map((r) => `${r.label}) ${r.expected ? 'Đúng' : 'Sai'}`)
      .join(' · '),
  };
};

const TrueFalseGroupQuestion = ({
  question,
  answer,
  onChange,
  checked,
  gradeResult,
  isLightMode = true,
}) => {
  const statements = getTrueFalseStatements(question);
  const ansMap = answer && typeof answer === 'object' ? answer : {};

  const handlePick = (stId, val) => {
    if (checked) return;
    onChange({
      ...ansMap,
      [stId]: val,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {(question.prompt || question.context || question.formula || question.svgCode) && (
        <div
          className={`px-3 py-2.5 sm:p-4 rounded-xl border flex flex-col gap-2 ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
              : 'bg-[#05081f] border-slate-800 text-slate-100'
          }`}
        >
          {(question.prompt || question.context) && (
            <div className="text-[14px] sm:text-[16px] font-semibold leading-relaxed">
              <RichFormattedText
                content={question.prompt || question.context}
                isLightMode={isLightMode}
              />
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

      {/* Flat divided list of True / False statements (Mobile-First) */}
      <div
        className={`rounded-xl border divide-y overflow-hidden ${
          isLightMode
            ? 'bg-white border-slate-200 divide-slate-100'
            : 'bg-[#070e29] border-slate-800 divide-slate-800'
        }`}
      >
        {statements.map((st, idx) => {
          const picked = typeof ansMap[st.id] === 'boolean' ? ansMap[st.id] : null;
          const res = gradeResult?.statementResults?.[idx];
          const isStCorrect = res?.isCorrect;

          return (
            <div key={st.id} className="p-3 sm:p-3.5 flex flex-col gap-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-start gap-2 flex-1 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-md text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                      checked
                        ? isStCorrect
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                        : isLightMode
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {st.label}
                  </span>
                  <span
                    className={`text-[13px] sm:text-[15px] font-medium leading-relaxed break-words ${
                      isLightMode ? 'text-slate-800' : 'text-slate-100'
                    }`}
                  >
                    <RichFormattedText content={st.text} isLightMode={isLightMode} />
                  </span>
                </div>

                {/* 1-tap True / False toggle buttons */}
                <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                  {[
                    { val: true, text: 'Đúng' },
                    { val: false, text: 'Sai' },
                  ].map((opt) => {
                    const isSelected = picked === opt.val;
                    const isExpected = st.correct === opt.val;

                    let btnCls = isLightMode
                      ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-400'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400';

                    if (checked) {
                      if (isExpected) {
                        btnCls = 'bg-emerald-600 border-emerald-600 text-white font-extrabold';
                      } else if (isSelected && !isExpected) {
                        btnCls = 'bg-rose-600 border-rose-600 text-white font-extrabold';
                      } else {
                        btnCls = isLightMode
                          ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                          : 'bg-slate-950 border-slate-800 text-slate-500 opacity-55';
                      }
                    } else if (isSelected) {
                      btnCls = opt.val
                        ? 'bg-emerald-600 border-emerald-600 text-white font-extrabold'
                        : 'bg-rose-600 border-rose-600 text-white font-extrabold';
                    }

                    return (
                      <button
                        key={String(opt.val)}
                        type="button"
                        disabled={checked}
                        onClick={() => handlePick(st.id, opt.val)}
                        className={`flex-1 sm:flex-none min-w-[74px] h-9 px-3 rounded-lg border-2 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1 transition-all ${
                          checked ? 'cursor-default' : 'cursor-pointer'
                        } ${btnCls}`}
                      >
                        {checked && isExpected && <CheckCircle2 size={13} />}
                        {checked && isSelected && !isExpected && <XCircle size={13} />}
                        <span>{opt.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {checked && st.explanation && (
                <div
                  className={`ml-8 px-2.5 py-1.5 rounded-lg text-xs sm:text-[13px] leading-relaxed border ${
                    isStCorrect
                      ? isLightMode
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-emerald-950/35 border-emerald-500/35 text-emerald-200'
                      : isLightMode
                      ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                      : 'bg-amber-950/35 border-amber-500/35 text-amber-200'
                  }`}
                >
                  <RichFormattedText content={st.explanation} isLightMode={isLightMode} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TrueFalseGroupQuestion;
