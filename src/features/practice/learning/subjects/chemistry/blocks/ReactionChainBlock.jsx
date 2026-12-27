import React, { useState } from 'react';
import { ArrowRight, GitBranch } from 'lucide-react';
import RichFormattedText, { SafeBlockMath } from '@/features/practice/learning/core/RichFormattedText';

const ReactionChainBlock = ({ block, isLightMode = true }) => {
  const nodes = Array.isArray(block.nodes) ? block.nodes : [];
  const arrows = Array.isArray(block.arrows) ? block.arrows : [];
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (nodes.length < 2) return null;

  const activeArrow = arrows[selectedIdx] || null;

  return (
    <div
      className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-3 ${
        isLightMode
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#070e29] border-slate-800 text-slate-100'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div
          className={`flex items-center gap-1.5 text-xs sm:text-sm font-extrabold ${
            isLightMode ? 'text-cyan-800' : 'text-cyan-300'
          }`}
        >
          <GitBranch size={15} />
          <span>{block.title || 'Chuỗi chuyển hóa (chạm số để xem PTHH)'}</span>
        </div>
      </div>

      {/* Interactive Chain Flow */}
      <div className="flex flex-wrap items-center gap-y-2 gap-x-1">
        {nodes.map((node, idx) => (
          <React.Fragment key={idx}>
            <span
              className={`px-2.5 py-1.5 rounded-lg border text-xs sm:text-sm font-extrabold ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                  : 'bg-slate-900 border-slate-700 text-white'
              }`}
            >
              <RichFormattedText content={String(node)} isLightMode={isLightMode} />
            </span>

            {idx < nodes.length - 1 && (
              <button
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`inline-flex items-center gap-0.5 px-2 py-1 rounded-full border text-[11px] font-extrabold cursor-pointer transition-all ${
                  selectedIdx === idx
                    ? 'bg-cyan-600 border-cyan-600 text-white shadow-xs scale-105'
                    : isLightMode
                    ? 'bg-cyan-50 border-cyan-200 text-cyan-800 hover:border-cyan-500'
                    : 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300 hover:border-cyan-400'
                }`}
              >
                <span>({arrows[idx]?.label || idx + 1})</span>
                <ArrowRight size={11} />
              </button>
            )}
          </React.Fragment>
        ))}
      </div>

      {/* Selected Step Equation Detail */}
      {activeArrow && (
        <div
          className={`p-3 rounded-xl border flex flex-col gap-1.5 ${
            isLightMode
              ? 'bg-cyan-50/70 border-cyan-200 text-slate-900'
              : 'bg-cyan-950/35 border-cyan-500/35 text-cyan-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-xs font-bold">
            <span className="text-cyan-800 dark:text-cyan-300">
              Phản ứng ({activeArrow.label || selectedIdx + 1}): {nodes[selectedIdx]} →{' '}
              {nodes[selectedIdx + 1]}
            </span>
            {activeArrow.condition && (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px]">
                ĐK: {activeArrow.condition}
              </span>
            )}
          </div>
          {activeArrow.equation && (
            <div className="text-sm sm:text-[15px] font-bold">
              {/\\(?:xrightarrow|rightarrow|rightleftharpoons)/.test(activeArrow.equation) ? (
                <SafeBlockMath math={activeArrow.equation} />
              ) : (
                <RichFormattedText content={activeArrow.equation} isLightMode={isLightMode} />
              )}
            </div>
          )}
          {activeArrow.note && (
            <div className="text-xs opacity-80 leading-relaxed">
              <RichFormattedText content={activeArrow.note} isLightMode={isLightMode} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ReactionChainBlock;
