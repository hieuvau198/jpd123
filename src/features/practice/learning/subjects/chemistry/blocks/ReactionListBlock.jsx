import React, { useState } from 'react';
import { Eye, EyeOff, FlaskConical, Flame } from 'lucide-react';
import RichFormattedText, { SafeBlockMath } from '@/features/practice/learning/core/RichFormattedText';

/**
 * Split a chemical reaction string (either LaTeX or plain text) into { left, arrow, right }.
 */
const splitEquationSides = (raw = '') => {
  const str = String(raw || '').trim();
  if (!str) return { left: '', arrow: '→', right: '', isLatex: false };

  const isLatex = /\\(?:xrightarrow|rightarrow|rightleftharpoons|uparrow|downarrow|text|mathrm)/.test(str);

  if (isLatex) {
    const arrowMatch = str.match(/(\\xrightarrow(?:\{(?:[^{}]|\{[^{}]*\})*\})?|\\rightarrow|\\rightleftharpoons)/);
    if (!arrowMatch) return { left: str, arrow: '', right: '', isLatex: true };
    const idx = arrowMatch.index;
    const arrow = arrowMatch[0];
    return {
      left: str.slice(0, idx).trim(),
      arrow,
      right: str.slice(idx + arrow.length).trim(),
      isLatex: true,
    };
  }

  const plainMatch = str.match(/(⇌|→|<->|->)/);
  if (!plainMatch) return { left: str, arrow: '', right: '', isLatex: false };
  const idx = plainMatch.index;
  const arrow = plainMatch[0];
  return {
    left: str.slice(0, idx).trim(),
    arrow,
    right: str.slice(idx + arrow.length).trim(),
    isLatex: false,
  };
};

const ReactionListBlock = ({ block, isLightMode = true }) => {
  const items = Array.isArray(block.items)
    ? block.items
    : Array.isArray(block.reactions)
    ? block.reactions
    : [];

  const [hideProducts, setHideProducts] = useState(false);
  const [revealedIds, setRevealedIds] = useState(() => new Set());

  if (items.length === 0) return null;

  const toggleHideProducts = () => {
    setHideProducts((prev) => {
      if (!prev) setRevealedIds(new Set());
      return !prev;
    });
  };

  const toggleRevealItem = (key) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className={`flex items-center gap-1.5 text-xs sm:text-sm font-extrabold ${
            isLightMode ? 'text-cyan-800' : 'text-cyan-300'
          }`}
        >
          <FlaskConical size={15} />
          <span>{block.title || 'Phương trình phản ứng trọng tâm'}</span>
        </div>

        <button
          type="button"
          onClick={toggleHideProducts}
          className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
            hideProducts
              ? 'bg-cyan-600 border-cyan-600 text-white'
              : isLightMode
              ? 'bg-cyan-50 border-cyan-200 text-cyan-800 hover:bg-cyan-100'
              : 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300'
          }`}
        >
          {hideProducts ? <Eye size={12} /> : <EyeOff size={12} />}
          <span>{hideProducts ? 'Hiện tất cả sản phẩm' : 'Che sản phẩm để tự nhẩm'}</span>
        </button>
      </div>

      <div
        className={`rounded-xl border divide-y overflow-hidden ${
          isLightMode
            ? 'bg-white border-slate-200 divide-slate-100'
            : 'bg-[#070e29] border-slate-800 divide-slate-800'
        }`}
      >
        {items.map((item, idx) => {
          const itemKey = String(item.id ?? idx);
          const rawEq = item.equation || item.formula || '';
          const parsed = splitEquationSides(rawEq);
          const isMasked = hideProducts && Boolean(parsed.right) && !revealedIds.has(itemKey);

          return (
            <div
              key={itemKey}
              onClick={() => hideProducts && parsed.right && toggleRevealItem(itemKey)}
              className={`p-3 sm:p-3.5 flex flex-col gap-1.5 transition-colors ${
                hideProducts && parsed.right ? 'cursor-pointer active:bg-slate-50 dark:active:bg-slate-900/50' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                {item.name && (
                  <div
                    className={`text-xs sm:text-sm font-bold leading-snug ${
                      isLightMode ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {idx + 1}. <RichFormattedText content={item.name} isLightMode={isLightMode} />
                  </div>
                )}
                {item.condition && (
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold border ${
                      isLightMode
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                    }`}
                  >
                    <Flame size={10} />
                    {item.condition}
                  </span>
                )}
              </div>

              {/* Equation display */}
              {rawEq && (
                <div
                  className={`px-3 py-2 rounded-lg border text-sm sm:text-[15px] font-bold ${
                    isLightMode
                      ? 'bg-cyan-50/70 border-cyan-200/80 text-slate-900'
                      : 'bg-cyan-950/30 border-cyan-500/30 text-cyan-100'
                  }`}
                >
                  {isMasked ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {parsed.isLatex ? (
                        <SafeBlockMath math={`${parsed.left} ${parsed.arrow}`} />
                      ) : (
                        <span>
                          <RichFormattedText
                            content={`${parsed.left} ${parsed.arrow}`}
                            isLightMode={isLightMode}
                          />
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-0.5 rounded-md border border-dashed text-xs font-extrabold ${
                          isLightMode
                            ? 'bg-white border-cyan-400 text-cyan-700'
                            : 'bg-slate-900 border-cyan-500 text-cyan-300'
                        }`}
                      >
                        Chạm để xem sản phẩm ?
                      </span>
                    </div>
                  ) : parsed.isLatex ? (
                    <SafeBlockMath math={rawEq} />
                  ) : (
                    <RichFormattedText content={rawEq} isLightMode={isLightMode} />
                  )}
                </div>
              )}

              {(item.phenomenon || item.description || item.note) && (
                <div className="flex flex-col gap-1 text-xs sm:text-[13px] leading-relaxed">
                  {item.phenomenon && (
                    <div className="flex items-center gap-1.5">
                      {item.color_dot && (
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/20"
                          style={{ backgroundColor: item.color_dot }}
                        />
                      )}
                      <span className={isLightMode ? 'text-slate-700' : 'text-slate-300'}>
                        <strong className="text-emerald-700 dark:text-emerald-400">Hiện tượng:</strong>{' '}
                        <RichFormattedText content={item.phenomenon} isLightMode={isLightMode} />
                      </span>
                    </div>
                  )}
                  {(item.description || item.note) && (
                    <div className={isLightMode ? 'text-slate-600' : 'text-slate-400'}>
                      <RichFormattedText
                        content={item.description || item.note}
                        isLightMode={isLightMode}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ReactionListBlock;
