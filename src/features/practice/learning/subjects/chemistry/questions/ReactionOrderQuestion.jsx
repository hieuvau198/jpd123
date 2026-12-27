import React, { useMemo, useState } from 'react';
import { ArrowRight, RotateCcw, X } from 'lucide-react';
import RichFormattedText from '@/features/practice/learning/core/RichFormattedText';
import { shuffleDistinct } from '@/features/practice/learning/utils/learnUtils';
import { normalizeChemTerm } from '../grading/chemGrader';

export const getReactionOrderConfig = (question) => {
  const reactants = Array.isArray(question?.reactants) ? question.reactants.map(String) : [];
  const products = Array.isArray(question?.products) ? question.products.map(String) : [];
  const distractors = Array.isArray(question?.distractors) ? question.distractors.map(String) : [];
  return {
    reactants,
    products,
    distractors,
    arrow: question?.arrow || '→',
    condition: question?.condition || '',
  };
};

export const canSubmitReactionOrder = (question, answer) => {
  const { reactants, products } = getReactionOrderConfig(question);
  const left = Array.isArray(answer?.left) ? answer.left : [];
  const right = Array.isArray(answer?.right) ? answer.right : [];
  return left.length >= reactants.length && right.length >= products.length && left.length > 0 && right.length > 0;
};

export const gradeReactionOrder = (question, answer) => {
  const { reactants, products, arrow } = getReactionOrderConfig(question);
  const userLeft = (Array.isArray(answer?.left) ? answer.left : []).map((t) =>
    normalizeChemTerm(typeof t === 'string' ? t : t?.text || '')
  );
  const userRight = (Array.isArray(answer?.right) ? answer.right : []).map((t) =>
    normalizeChemTerm(typeof t === 'string' ? t : t?.text || '')
  );

  const expLeft = reactants.map((t) => normalizeChemTerm(t)).sort();
  const expRight = products.map((t) => normalizeChemTerm(t)).sort();

  const sortedUserLeft = [...userLeft].sort();
  const sortedUserRight = [...userRight].sort();

  const leftOk =
    sortedUserLeft.length === expLeft.length &&
    sortedUserLeft.every((v, i) => v === expLeft[i]);
  const rightOk =
    sortedUserRight.length === expRight.length &&
    sortedUserRight.every((v, i) => v === expRight[i]);

  return {
    isCorrect: leftOk && rightOk,
    leftOk,
    rightOk,
    correctDisplay: `${reactants.join(' + ')} ${arrow} ${products.join(' + ')}`,
  };
};

const ReactionOrderQuestion = ({
  question,
  answer,
  onChange,
  checked,
  gradeResult,
  isLightMode = true,
}) => {
  const { reactants, products, distractors, arrow, condition } = getReactionOrderConfig(question);
  const [activeSide, setActiveSide] = useState('left'); // 'left' | 'right'

  const allTokens = useMemo(() => {
    const raw = [...reactants, ...products, ...distractors];
    return shuffleDistinct(raw).map((text, idx) => ({
      id: `${question?.id || 'ro'}_${idx}_${text}`,
      text,
    }));
  }, [question?.id, reactants.length, products.length, distractors.length]);

  const leftTokens = Array.isArray(answer?.left) ? answer.left : [];
  const rightTokens = Array.isArray(answer?.right) ? answer.right : [];
  const usedIds = new Set([...leftTokens, ...rightTokens].map((t) => t.id));
  const poolTokens = allTokens.filter((t) => !usedIds.has(t.id));

  const handlePlaceToken = (token) => {
    if (checked) return;
    if (activeSide === 'left') {
      const nextLeft = [...leftTokens, token];
      onChange({ left: nextLeft, right: rightTokens });
      if (nextLeft.length >= reactants.length && rightTokens.length < products.length) {
        setActiveSide('right');
      }
    } else {
      const nextRight = [...rightTokens, token];
      onChange({ left: leftTokens, right: nextRight });
    }
  };

  const handleRemoveToken = (side, tokenId) => {
    if (checked) return;
    if (side === 'left') {
      onChange({ left: leftTokens.filter((t) => t.id !== tokenId), right: rightTokens });
      setActiveSide('left');
    } else {
      onChange({ left: leftTokens, right: rightTokens.filter((t) => t.id !== tokenId) });
      setActiveSide('right');
    }
  };

  const handleClear = () => {
    if (checked) return;
    onChange({ left: [], right: [] });
    setActiveSide('left');
  };

  const renderZone = (side, title, tokens, expectedCount, isOk) => {
    const isActive = !checked && activeSide === side;
    let zoneCls = isLightMode
      ? 'bg-slate-50 border-slate-200'
      : 'bg-[#05081f] border-slate-800';

    if (checked) {
      zoneCls = isOk
        ? isLightMode
          ? 'bg-emerald-50/70 border-emerald-400'
          : 'bg-emerald-950/35 border-emerald-500/60'
        : isLightMode
        ? 'bg-rose-50/70 border-rose-400'
        : 'bg-rose-950/35 border-rose-500/60';
    } else if (isActive) {
      zoneCls = isLightMode
        ? 'bg-cyan-50/70 border-cyan-500 ring-1 ring-cyan-300'
        : 'bg-cyan-950/35 border-cyan-400 ring-1 ring-cyan-500/40';
    }

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => !checked && setActiveSide(side)}
        onKeyDown={(e) => {
          if (!checked && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setActiveSide(side);
          }
        }}
        className={`flex-1 min-w-[140px] p-2.5 sm:p-3 rounded-xl border-2 transition-all cursor-pointer ${zoneCls}`}
      >
        <div className="flex items-center justify-between gap-1 mb-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
            {title} ({tokens.length}/{expectedCount})
          </span>
          {isActive && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-600 text-white">
              Đang chọn
            </span>
          )}
        </div>

        <div className="min-h-[42px] flex flex-wrap items-center gap-1.5">
          {tokens.length === 0 ? (
            <span className="text-xs opacity-55">Chạm chất bên dưới để thêm...</span>
          ) : (
            tokens.map((tok, idx) => (
              <React.Fragment key={tok.id}>
                {idx > 0 && <span className="font-black text-slate-400">+</span>}
                <button
                  type="button"
                  disabled={checked}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveToken(side, tok.id);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-extrabold ${
                    checked ? 'cursor-default' : 'cursor-pointer'
                  } ${
                    isLightMode
                      ? 'bg-white border-cyan-300 text-slate-900'
                      : 'bg-slate-900 border-cyan-500/40 text-white'
                  }`}
                >
                  <RichFormattedText content={tok.text} isLightMode={isLightMode} />
                  {!checked && <X size={12} className="text-slate-400" />}
                </button>
              </React.Fragment>
            ))
          )}
        </div>
      </div>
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

      {/* Two Equation Zones */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        {renderZone('left', 'Chất tham gia', leftTokens, reactants.length, gradeResult?.leftOk)}
        <div className="flex sm:flex-col items-center justify-center gap-1 py-0.5 text-cyan-600 dark:text-cyan-400 shrink-0">
          {condition && (
            <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
              {condition}
            </span>
          )}
          <span className="text-lg font-black">{arrow}</span>
        </div>
        {renderZone('right', 'Sản phẩm', rightTokens, products.length, gradeResult?.rightOk)}
      </div>

      {/* Pool Chips */}
      {!checked && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
              Ngân hàng chất (chạm để thêm vào {activeSide === 'left' ? 'Chất tham gia' : 'Sản phẩm'}):
            </span>
            {(leftTokens.length > 0 || rightTokens.length > 0) && (
              <button
                type="button"
                onClick={handleClear}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                  isLightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                <RotateCcw size={11} />
                <span>Xóa hết</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {poolTokens.map((tok) => (
              <button
                key={tok.id}
                type="button"
                onClick={() => handlePlaceToken(tok)}
                className={`px-3 py-2 rounded-xl border-2 text-xs sm:text-sm font-extrabold cursor-pointer transition-all active:scale-95 ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-900 hover:border-cyan-500'
                    : 'bg-[#0b1438] border-slate-700 text-white hover:border-cyan-400'
                }`}
              >
                <RichFormattedText content={tok.text} isLightMode={isLightMode} />
              </button>
            ))}
          </div>
        </div>
      )}

      {checked && !gradeResult?.isCorrect && (
        <div
          className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-2 ${
            isLightMode
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <ArrowRight size={15} className="text-emerald-500 shrink-0" />
          <span>
            Phương trình đúng:{' '}
            <RichFormattedText content={gradeResult?.correctDisplay} isLightMode={isLightMode} />
          </span>
        </div>
      )}
    </div>
  );
};

export default ReactionOrderQuestion;
