import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import RichFormattedText from '@/features/practice/learning/core/RichFormattedText';
import { checkEquationAtomBalance } from '../utils/chemFormulaParser';

/**
 * Parse a balanced equation string (e.g. "2Al + 6HCl -> 2AlCl3 + 3H2↑") into
 * { reactants, products, coefficients, arrow, condition } if not explicitly provided.
 */
export const getBalanceEquationConfig = (question) => {
  if (
    Array.isArray(question?.reactants) &&
    question.reactants.length > 0 &&
    Array.isArray(question?.products) &&
    question.products.length > 0
  ) {
    const total = question.reactants.length + question.products.length;
    const coeffs = Array.isArray(question.coefficients)
      ? question.coefficients.map((c) => Math.max(1, parseInt(c, 10) || 1))
      : new Array(total).fill(1);
    return {
      reactants: question.reactants,
      products: question.products,
      coefficients: coeffs,
      arrow: question.arrow || '→',
      condition: question.condition || '',
    };
  }

  const raw = String(question?.equation || question?.formula || '').trim();
  if (!raw) {
    return { reactants: [], products: [], coefficients: [], arrow: '→', condition: '' };
  }

  let arrow = '→';
  let condition = question?.condition || '';
  let leftStr = raw;
  let rightStr = '';

  const latexArrow = raw.match(/\\xrightarrow\{((?:[^{}]|\{[^{}]*\})*)\}|\\rightarrow|\\rightleftharpoons/);
  if (latexArrow) {
    const idx = latexArrow.index;
    leftStr = raw.slice(0, idx).trim();
    rightStr = raw.slice(idx + latexArrow[0].length).trim();
    if (latexArrow[0] === '\\rightleftharpoons') arrow = '⇌';
    if (latexArrow[1] && !condition) condition = latexArrow[1].replace(/\\text\{([^}]*)\}/g, '$1');
  } else {
    const plainArrow = raw.match(/(⇌|→|<->|->|=)/);
    if (plainArrow) {
      const idx = plainArrow.index;
      leftStr = raw.slice(0, idx).trim();
      rightStr = raw.slice(idx + plainArrow[0].length).trim();
      if (plainArrow[0] === '⇌' || plainArrow[0] === '<->') arrow = '⇌';
    }
  }

  const parseSide = (sideStr) =>
    sideStr
      .split(/\s*\+\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((term) => {
        const cleanTerm = term
          .replace(/\\uparrow/g, '↑')
          .replace(/\\downarrow/g, '↓')
          .replace(/_\{(\d+)\}/g, '$1')
          .replace(/_(\d+)/g, '$1')
          .replace(/\\text\{([^}]*)\}/g, '$1')
          .trim();
        const m = cleanTerm.match(/^(\d+)\s*(.+)$/);
        if (m) {
          return { coeff: parseInt(m[1], 10) || 1, formula: m[2].trim() };
        }
        return { coeff: 1, formula: cleanTerm };
      });

  const leftParsed = parseSide(leftStr);
  const rightParsed = parseSide(rightStr);

  return {
    reactants: leftParsed.map((x) => x.formula),
    products: rightParsed.map((x) => x.formula),
    coefficients: [...leftParsed.map((x) => x.coeff), ...rightParsed.map((x) => x.coeff)],
    arrow,
    condition,
  };
};

export const canSubmitBalanceEquation = (question, answer) => {
  const { reactants, products } = getBalanceEquationConfig(question);
  if (reactants.length === 0 || products.length === 0) return false;
  // Require at least one input touched (since empty means coefficient 1)
  if (!Array.isArray(answer)) return false;
  return answer.some((v) => String(v ?? '').trim() !== '');
};

export const gradeBalanceEquation = (question, answer) => {
  const { reactants, products, coefficients, arrow } = getBalanceEquationConfig(question);
  const total = reactants.length + products.length;
  const userCoeffs = Array.from({ length: total }, (_, idx) => {
    const raw = Array.isArray(answer) ? String(answer[idx] ?? '').trim() : '';
    const parsed = parseInt(raw, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  });

  const exactMatch = coefficients.every((exp, idx) => userCoeffs[idx] === exp);
  const atomCheck = checkEquationAtomBalance(reactants, products, userCoeffs);

  // Format clean display of expected balanced equation
  const fmtTerm = (c, f) => (c > 1 ? `${c}${f}` : f);
  const leftDisp = reactants.map((f, i) => fmtTerm(coefficients[i], f)).join(' + ');
  const rightDisp = products
    .map((f, i) => fmtTerm(coefficients[reactants.length + i], f))
    .join(' + ');

  return {
    isCorrect: exactMatch,
    userCoeffs,
    expectedCoeffs: coefficients,
    atomCheck,
    isProportionallyBalanced: !exactMatch && atomCheck.ok && atomCheck.isBalanced,
    correctDisplay: `${leftDisp} ${arrow} ${rightDisp}`,
  };
};

const BalanceEquationQuestion = ({
  question,
  answer,
  onChange,
  checked,
  gradeResult,
  onSubmitShortcut,
  isLightMode = true,
}) => {
  const { reactants, products, coefficients, arrow, condition } = getBalanceEquationConfig(question);
  const total = reactants.length + products.length;
  const values = Array.isArray(answer) ? answer : new Array(total).fill('');

  const handleChangeCoeff = (idx, nextVal) => {
    if (checked) return;
    const digitsOnly = nextVal.replace(/[^\d]/g, '').slice(0, 2);
    const next = Array.from({ length: total }, (_, i) => (i === idx ? digitsOnly : values[i] || ''));
    onChange(next);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !checked && onSubmitShortcut) {
      e.preventDefault();
      onSubmitShortcut();
    }
  };

  const renderCompoundSlot = (formula, globalIdx) => {
    const rawVal = values[globalIdx] || '';
    const effectiveVal = rawVal ? parseInt(rawVal, 10) : 1;
    const expected = coefficients[globalIdx] || 1;
    const isSlotCorrect = checked && effectiveVal === expected;
    const isSlotWrong = checked && effectiveVal !== expected;

    let boxCls = isLightMode
      ? 'bg-white border-cyan-300 text-slate-900 focus:border-cyan-600'
      : 'bg-[#05081f] border-cyan-500/40 text-white focus:border-cyan-400';

    if (isSlotCorrect) {
      boxCls = isLightMode
        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
        : 'bg-emerald-950/60 border-emerald-400 text-emerald-200';
    } else if (isSlotWrong) {
      boxCls = isLightMode
        ? 'bg-rose-50 border-rose-500 text-rose-800'
        : 'bg-rose-950/60 border-rose-500 text-rose-200';
    }

    return (
      <span key={globalIdx} className="inline-flex items-center gap-1">
        <input
          type="text"
          inputMode="numeric"
          disabled={checked}
          value={rawVal}
          placeholder="1"
          aria-label={`Hệ số của ${formula}`}
          onChange={(e) => handleChangeCoeff(globalIdx, e.target.value)}
          onKeyDown={handleKeyDown}
          className={`w-10 h-9 rounded-lg border-2 text-center text-sm sm:text-base font-extrabold outline-none transition-colors ${boxCls}`}
        />
        <span
          className={`text-sm sm:text-base font-extrabold ${
            isLightMode ? 'text-slate-900' : 'text-white'
          }`}
        >
          <RichFormattedText content={formula} isLightMode={isLightMode} />
        </span>
      </span>
    );
  };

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

      {/* Interactive Equation Row */}
      <div
        className={`p-3.5 sm:p-4 rounded-xl border flex flex-wrap items-center justify-center gap-x-2 gap-y-3 ${
          isLightMode
            ? 'bg-cyan-50/50 border-cyan-200/80'
            : 'bg-[#050a24] border-cyan-500/30'
        }`}
      >
        {reactants.map((formula, idx) => (
          <React.Fragment key={`r-${idx}`}>
            {idx > 0 && <span className="text-base font-black text-slate-400">+</span>}
            {renderCompoundSlot(formula, idx)}
          </React.Fragment>
        ))}

        {/* Arrow + optional condition */}
        <span className="inline-flex flex-col items-center justify-center px-1.5 leading-none">
          {condition && (
            <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mb-0.5">
              {condition}
            </span>
          )}
          <span className="text-lg font-black text-cyan-600 dark:text-cyan-400">{arrow}</span>
        </span>

        {products.map((formula, idx) => (
          <React.Fragment key={`p-${idx}`}>
            {idx > 0 && <span className="text-base font-black text-slate-400">+</span>}
            {renderCompoundSlot(formula, reactants.length + idx)}
          </React.Fragment>
        ))}
      </div>

      {!checked && (
        <div className={`text-[11px] sm:text-xs text-center ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
          Mẹo: Ô để trống được tính là hệ số <strong>1</strong>. Chọn bộ hệ số nguyên dương tối giản nhất.
        </div>
      )}

      {/* Post-check Atom Balance Diagnostics */}
      {checked && !gradeResult?.isCorrect && (
        <div className="flex flex-col gap-2">
          {gradeResult?.isProportionallyBalanced && (
            <div
              className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-semibold ${
                isLightMode
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-200'
              }`}
            >
              Phương trình của bạn đã cân bằng nguyên tử, nhưng chưa rút gọn về bộ hệ số nguyên dương nhỏ nhất!
            </div>
          )}

          {gradeResult?.atomCheck?.ok && gradeResult.atomCheck.elements.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-xs font-bold ${isLightMode ? 'text-slate-600' : 'text-slate-300'}`}>
                Kiểm tra nguyên tử:
              </span>
              {gradeResult.atomCheck.elements.map((el) => (
                <span
                  key={el.symbol}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-bold ${
                    el.balanced
                      ? isLightMode
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-300'
                      : isLightMode
                      ? 'bg-rose-50 border-rose-300 text-rose-800'
                      : 'bg-rose-950/50 border-rose-500/40 text-rose-300'
                  }`}
                >
                  {el.balanced ? <CheckCircle2 size={11} /> : <XCircle size={11} />}
                  <span>
                    {el.symbol}: {el.left} {el.balanced ? '=' : '≠'} {el.right}
                  </span>
                </span>
              ))}
            </div>
          )}

          <div
            className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            Phương trình đúng:{' '}
            <RichFormattedText content={gradeResult.correctDisplay} isLightMode={isLightMode} />
          </div>
        </div>
      )}
    </div>
  );
};

export default BalanceEquationQuestion;
