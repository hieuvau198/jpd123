import React from 'react';

const DEFAULT_CHEM_KEYS = ['→', '⇌', '↓', '↑', '+', '(', ')', '₂', '₃', '₄'];

/**
 * Compact mobile-first 1-row chemical symbol quick-insert bar.
 * Attaches below text inputs in Chemistry questions so students can insert arrows/symbols in 1 tap.
 */
const ChemQuickKeyBar = ({
  onInsert,
  extraKeys = [],
  isLightMode = true,
  disabled = false,
}) => {
  if (disabled || !onInsert) return null;

  const keys = Array.from(new Set([...(Array.isArray(extraKeys) ? extraKeys : []), ...DEFAULT_CHEM_KEYS]));

  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5"
      style={{ scrollbarWidth: 'none' }}
    >
      <span
        className={`text-[10px] font-bold uppercase tracking-wider shrink-0 ${
          isLightMode ? 'text-slate-400' : 'text-slate-500'
        }`}
      >
        Ký hiệu:
      </span>
      {keys.map((sym) => (
        <button
          key={sym}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(sym)}
          className={`shrink-0 min-w-[30px] h-7 px-2 rounded-lg border text-xs font-extrabold transition-colors cursor-pointer ${
            isLightMode
              ? 'bg-cyan-50/80 border-cyan-200 text-cyan-900 active:bg-cyan-200'
              : 'bg-cyan-950/50 border-cyan-500/35 text-cyan-200 active:bg-cyan-900'
          }`}
        >
          {sym}
        </button>
      ))}
    </div>
  );
};

export default ChemQuickKeyBar;
