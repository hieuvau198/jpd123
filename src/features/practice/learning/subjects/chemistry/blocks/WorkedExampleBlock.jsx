import React, { useState } from 'react';
import { ChevronDown, Eye, RotateCcw, Sparkles } from 'lucide-react';
import RichFormattedText, { SafeBlockMath } from '@/features/practice/learning/core/RichFormattedText';

const WorkedExampleBlock = ({ block, isLightMode = true }) => {
  const steps = Array.isArray(block.steps) ? block.steps : [];
  const [visibleCount, setVisibleCount] = useState(steps.length > 0 ? 1 : 0);

  const allVisible = visibleCount >= steps.length;

  return (
    <div
      className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-3 ${
        isLightMode
          ? 'bg-sky-50/50 border-sky-200 text-slate-900'
          : 'bg-sky-950/25 border-sky-500/35 text-slate-100'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-600 text-white text-[11px] font-extrabold uppercase tracking-wide">
          <Sparkles size={11} />
          <span>{block.label || 'Ví dụ giải từng bước'}</span>
        </span>

        {steps.length > 1 && (
          <button
            type="button"
            onClick={() => setVisibleCount(allVisible ? 1 : steps.length)}
            className={`text-[11px] font-bold inline-flex items-center gap-1 border-none bg-transparent cursor-pointer ${
              isLightMode ? 'text-sky-700' : 'text-cyan-300'
            }`}
          >
            {allVisible ? (
              <>
                <RotateCcw size={11} />
                <span>Thu gọn</span>
              </>
            ) : (
              <>
                <Eye size={11} />
                <span>Hiện tất cả</span>
              </>
            )}
          </button>
        )}
      </div>

      {block.title && (
        <div className="text-sm sm:text-base font-extrabold leading-snug">
          <RichFormattedText content={block.title} isLightMode={isLightMode} />
        </div>
      )}

      {/* Problem Statement */}
      {block.problem && (
        <div
          className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold leading-relaxed ${
            isLightMode
              ? 'bg-white border-sky-200/80 text-slate-800'
              : 'bg-[#08122b] border-sky-500/30 text-slate-100'
          }`}
        >
          <span className="font-extrabold text-sky-700 dark:text-cyan-300 mr-1">Đề bài:</span>
          <RichFormattedText content={block.problem} isLightMode={isLightMode} />
        </div>
      )}

      {/* Revealed Steps */}
      {steps.length > 0 && (
        <div className="flex flex-col gap-2">
          {steps.slice(0, visibleCount).map((st, idx) => (
            <div
              key={idx}
              className={`p-2.5 sm:p-3 rounded-xl border flex items-start gap-2.5 ${
                isLightMode
                  ? 'bg-white border-slate-200 text-slate-800'
                  : 'bg-[#070e29] border-slate-800 text-slate-200'
              }`}
            >
              <span className="w-6 h-6 rounded-lg bg-cyan-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <div className="flex-1 min-w-0 flex flex-col gap-1 text-xs sm:text-sm leading-relaxed">
                {st.label && (
                  <div className="font-extrabold text-cyan-800 dark:text-cyan-300">
                    <RichFormattedText content={st.label} isLightMode={isLightMode} />
                  </div>
                )}
                {st.content && (
                  <div>
                    <RichFormattedText content={st.content} isLightMode={isLightMode} />
                  </div>
                )}
                {st.formula && (
                  <div className="py-1">
                    <SafeBlockMath math={st.formula} />
                  </div>
                )}
                {st.note && (
                  <div className="text-xs opacity-75 italic">
                    <RichFormattedText content={st.note} isLightMode={isLightMode} />
                  </div>
                )}
              </div>
            </div>
          ))}

          {!allVisible && (
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => Math.min(steps.length, prev + 1))}
              className={`h-9 px-3 rounded-xl border font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                isLightMode
                  ? 'bg-cyan-600 border-cyan-600 text-white active:bg-cyan-700'
                  : 'bg-cyan-500 border-cyan-500 text-slate-950 active:bg-cyan-400'
              }`}
            >
              <span>
                Xem bước tiếp theo ({visibleCount + 1}/{steps.length})
              </span>
              <ChevronDown size={15} />
            </button>
          )}
        </div>
      )}

      {/* Conclusion shown once all steps are revealed */}
      {allVisible && block.conclusion && (
        <div
          className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold ${
            isLightMode
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
          }`}
        >
          <span className="mr-1">Kết luận:</span>
          <RichFormattedText content={block.conclusion} isLightMode={isLightMode} />
        </div>
      )}
    </div>
  );
};

export default WorkedExampleBlock;
