import React, { useMemo, useState } from 'react';
import { CheckCircle2, Link2, RotateCcw, XCircle } from 'lucide-react';
import RichFormattedText from '@/features/practice/learning/core/RichFormattedText';
import { shuffleDistinct } from '@/features/practice/learning/utils/learnUtils';

const PAIR_COLORS = [
  { badge: 'bg-cyan-600 text-white', border: 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-950/40' },
  { badge: 'bg-indigo-600 text-white', border: 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40' },
  { badge: 'bg-amber-500 text-white', border: 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40' },
  { badge: 'bg-violet-600 text-white', border: 'border-violet-500 bg-violet-50/70 dark:bg-violet-950/40' },
  { badge: 'bg-teal-600 text-white', border: 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40' },
  { badge: 'bg-pink-600 text-white', border: 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/40' },
];

export const getReactionMatchPairs = (question) => {
  const raw = Array.isArray(question?.pairs) ? question.pairs : [];
  return raw.map((p, idx) => ({
    id: String(p.id || `pair_${idx + 1}`),
    left: String(p.left ?? ''),
    right: String(p.right ?? ''),
  }));
};

export const canSubmitReactionMatch = (question, answer) => {
  const pairs = getReactionMatchPairs(question);
  if (pairs.length === 0) return false;
  const map = answer && typeof answer === 'object' ? answer : {};
  return pairs.every((p) => Boolean(map[p.id]));
};

export const gradeReactionMatch = (question, answer) => {
  const pairs = getReactionMatchPairs(question);
  const map = answer && typeof answer === 'object' ? answer : {};
  const rightById = pairs.reduce((acc, p) => {
    acc[p.id] = p.right;
    return acc;
  }, {});

  const pairResults = pairs.map((p) => {
    const pickedRightId = String(map[p.id] || '');
    // Match either by pair ID or identical right text (in case two reactions share identical product text)
    const isCorrect =
      Boolean(pickedRightId) &&
      (pickedRightId === p.id || rightById[pickedRightId] === p.right);
    return {
      id: p.id,
      pickedRightId,
      isCorrect,
    };
  });

  const correctSubCount = pairResults.filter((r) => r.isCorrect).length;
  const totalSubCount = pairResults.length;

  return {
    isCorrect: totalSubCount > 0 && correctSubCount === totalSubCount,
    correctSubCount,
    totalSubCount,
    pairResults,
    correctDisplay: pairs.map((p) => `${p.left} ↔ ${p.right}`).join(' ; '),
  };
};

const ReactionMatchQuestion = ({
  question,
  answer,
  onChange,
  checked,
  gradeResult,
  isLightMode = true,
}) => {
  const pairs = useMemo(() => getReactionMatchPairs(question), [question]);
  const shuffledRight = useMemo(() => shuffleDistinct(pairs), [question?.id, pairs.length]);
  const [activeLeftId, setActiveLeftId] = useState(null);

  const ansMap = answer && typeof answer === 'object' ? answer : {};

  // Reverse map: rightId -> leftId
  const rightToLeft = useMemo(() => {
    const rev = {};
    Object.entries(ansMap).forEach(([lId, rId]) => {
      if (rId) rev[rId] = lId;
    });
    return rev;
  }, [ansMap]);

  const leftIndexMap = useMemo(() => {
    const m = {};
    pairs.forEach((p, idx) => {
      m[p.id] = idx;
    });
    return m;
  }, [pairs]);

  const handleTapLeft = (leftId) => {
    if (checked) return;
    if (activeLeftId === leftId) {
      setActiveLeftId(null);
      return;
    }
    setActiveLeftId(leftId);
  };

  const handleTapRight = (rightId) => {
    if (checked) return;

    // If no left selected, allow unpairing an already paired right card
    if (!activeLeftId) {
      const existingLeft = rightToLeft[rightId];
      if (existingLeft) {
        const next = { ...ansMap };
        delete next[existingLeft];
        onChange(next);
      }
      return;
    }

    const next = { ...ansMap };
    // Remove any previous pairing using this rightId
    const prevLeft = rightToLeft[rightId];
    if (prevLeft && prevLeft !== activeLeftId) {
      delete next[prevLeft];
    }
    next[activeLeftId] = rightId;
    onChange(next);
    setActiveLeftId(null);
  };

  const handleReset = () => {
    if (checked) return;
    onChange({});
    setActiveLeftId(null);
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

      {!checked && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
            {activeLeftId
              ? 'Đang chọn 1 mục cột trái — chạm cột phải để ghép đôi.'
              : 'Chạm 1 mục bên trái, sau đó chạm mục tương ứng bên phải.'}
          </span>
          {Object.keys(ansMap).length > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-600'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              <RotateCcw size={11} />
              <span>Làm lại</span>
            </button>
          )}
        </div>
      )}

      {/* 2-Column Mobile-Friendly Tap Matching Grid */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {/* Left Column */}
        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-700 dark:text-cyan-300 px-1">
            {question.left_label || 'Chất / Phản ứng'}
          </div>
          {pairs.map((p, idx) => {
            const isSelected = activeLeftId === p.id;
            const pairedRightId = ansMap[p.id];
            const colorStyle = PAIR_COLORS[idx % PAIR_COLORS.length];
            const res = gradeResult?.pairResults?.[idx];

            let cls = isLightMode
              ? 'bg-white border-slate-200 text-slate-800'
              : 'bg-[#0b1438] border-slate-700 text-slate-100';

            if (checked) {
              cls = res?.isCorrect
                ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                : 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100';
            } else if (isSelected) {
              cls = 'border-cyan-500 ring-2 ring-cyan-300/70 bg-cyan-50/70 dark:bg-cyan-950/50';
            } else if (pairedRightId) {
              cls = colorStyle.border;
            }

            return (
              <button
                key={p.id}
                type="button"
                disabled={checked}
                onClick={() => handleTapLeft(p.id)}
                className={`p-2.5 sm:p-3 rounded-xl border-2 text-left text-xs sm:text-sm font-bold flex items-start gap-2 transition-all ${
                  checked ? 'cursor-default' : 'cursor-pointer'
                } ${cls}`}
              >
                <span
                  className={`w-5 h-5 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${
                    pairedRightId || isSelected
                      ? colorStyle.badge
                      : isLightMode
                      ? 'bg-slate-100 text-slate-600'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="flex-1 min-w-0 leading-snug break-words">
                  <RichFormattedText content={p.left} isLightMode={isLightMode} />
                </span>
                {checked && (res?.isCorrect ? (
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <XCircle size={14} className="text-rose-500 shrink-0 mt-0.5" />
                ))}
              </button>
            );
          })}
        </div>

        {/* Right Column */}
        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 px-1">
            {question.right_label || 'Sản phẩm / Hiện tượng'}
          </div>
          {shuffledRight.map((p) => {
            const pairedLeftId = rightToLeft[p.id];
            const pairedLeftIdx = pairedLeftId !== undefined ? leftIndexMap[pairedLeftId] : -1;
            const colorStyle =
              pairedLeftIdx >= 0 ? PAIR_COLORS[pairedLeftIdx % PAIR_COLORS.length] : null;
            const res =
              pairedLeftIdx >= 0 ? gradeResult?.pairResults?.[pairedLeftIdx] : null;

            let cls = isLightMode
              ? 'bg-white border-slate-200 text-slate-800'
              : 'bg-[#0b1438] border-slate-700 text-slate-100';

            if (checked && pairedLeftId) {
              cls = res?.isCorrect
                ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40'
                : 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40';
            } else if (colorStyle) {
              cls = colorStyle.border;
            } else if (activeLeftId && !checked) {
              cls = isLightMode
                ? 'bg-white border-dashed border-cyan-400 text-slate-800'
                : 'bg-[#0b1438] border-dashed border-cyan-400/70 text-slate-100';
            }

            return (
              <button
                key={p.id}
                type="button"
                disabled={checked}
                onClick={() => handleTapRight(p.id)}
                className={`p-2.5 sm:p-3 rounded-xl border-2 text-left text-xs sm:text-sm font-bold flex items-start gap-2 transition-all ${
                  checked ? 'cursor-default' : 'cursor-pointer'
                } ${cls}`}
              >
                {pairedLeftIdx >= 0 ? (
                  <span
                    className={`w-5 h-5 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 ${colorStyle.badge}`}
                  >
                    {pairedLeftIdx + 1}
                  </span>
                ) : (
                  <Link2 size={14} className="text-slate-400 shrink-0 mt-0.5" />
                )}
                <span className="flex-1 min-w-0 leading-snug break-words">
                  <RichFormattedText content={p.right} isLightMode={isLightMode} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Show correct pairs if wrong */}
      {checked && !gradeResult?.isCorrect && (
        <div
          className={`p-3 rounded-xl border flex flex-col gap-1.5 text-xs sm:text-sm ${
            isLightMode
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
          }`}
        >
          <div className="font-extrabold">Cặp ghép đúng:</div>
          {pairs.map((p, idx) => (
            <div key={p.id} className="leading-snug">
              <strong>{idx + 1}.</strong>{' '}
              <RichFormattedText content={p.left} isLightMode={isLightMode} /> ↔{' '}
              <RichFormattedText content={p.right} isLightMode={isLightMode} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ReactionMatchQuestion;
