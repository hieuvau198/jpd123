import React, { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { ELEMENTS_DATA } from '../utils/chemFormulaParser';
import { normalizeText } from '@/shared/utils/textUtils';

const CATEGORY_FILTERS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'metal', label: 'Kim loại' },
  { key: 'nonmetal', label: 'Phi kim' },
  { key: 'metalloid', label: 'Á kim' },
  { key: 'noble', label: 'Khí hiếm' },
];

const CATEGORY_STYLES = {
  metal: {
    label: 'Kim loại',
    light: 'bg-sky-50 border-sky-200 text-sky-900',
    dark: 'bg-sky-950/45 border-sky-500/35 text-sky-100',
    badge: 'bg-sky-600 text-white',
  },
  nonmetal: {
    label: 'Phi kim',
    light: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    dark: 'bg-emerald-950/45 border-emerald-500/35 text-emerald-100',
    badge: 'bg-emerald-600 text-white',
  },
  metalloid: {
    label: 'Á kim',
    light: 'bg-amber-50 border-amber-200 text-amber-900',
    dark: 'bg-amber-950/45 border-amber-500/35 text-amber-100',
    badge: 'bg-amber-500 text-white',
  },
  noble: {
    label: 'Khí hiếm',
    light: 'bg-violet-50 border-violet-200 text-violet-900',
    dark: 'bg-violet-950/45 border-violet-500/35 text-violet-100',
    badge: 'bg-violet-600 text-white',
  },
};

const PeriodicTableTool = ({ isLightMode = true }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedSymbol, setSelectedSymbol] = useState('Fe');

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return ELEMENTS_DATA.filter((el) => {
      if (category !== 'all' && el.category !== category) return false;
      if (!q) return true;
      return (
        normalizeText(el.symbol) === q ||
        normalizeText(el.symbol).includes(q) ||
        normalizeText(el.nameVi).includes(q) ||
        normalizeText(el.nameIupac).includes(q) ||
        String(el.z) === q
      );
    });
  }, [query, category]);

  const selectedElement = useMemo(
    () => ELEMENTS_DATA.find((e) => e.symbol === selectedSymbol) || filtered[0] || ELEMENTS_DATA[0],
    [selectedSymbol, filtered]
  );

  const selStyle = CATEGORY_STYLES[selectedElement?.category] || CATEGORY_STYLES.metal;

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Selected Element Detail Card */}
      {selectedElement && (
        <div
          className={`p-3 rounded-xl border flex flex-col gap-2 ${
            isLightMode ? selStyle.light : selStyle.dark
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`w-13 h-13 rounded-xl flex flex-col items-center justify-center shrink-0 ${selStyle.badge}`}>
              <span className="text-[10px] leading-none opacity-90 font-bold">{selectedElement.z}</span>
              <span className="text-xl font-black leading-tight">{selectedElement.symbol}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-sm sm:text-base font-extrabold leading-tight">
                  {selectedElement.nameIupac} ({selectedElement.nameVi})
                </span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                  {selStyle.label}
                </span>
              </div>
              <div className="text-xs opacity-85 mt-0.5 font-semibold">
                M ≈ <strong>{selectedElement.mass}</strong> (chính xác: {selectedElement.exactMass}) · Chu kì {selectedElement.period} · Nhóm {selectedElement.group}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px]">
            <div className={`px-2 py-1.5 rounded-lg ${isLightMode ? 'bg-white/75' : 'bg-black/20'}`}>
              <span className="opacity-70 block">Hóa trị / Số oxi hóa</span>
              <strong className="font-bold">
                {selectedElement.valency} ({selectedElement.ox})
              </strong>
            </div>
            <div className={`px-2 py-1.5 rounded-lg ${isLightMode ? 'bg-white/75' : 'bg-black/20'}`}>
              <span className="opacity-70 block">Độ âm điện</span>
              <strong className="font-bold">{selectedElement.en ?? '—'}</strong>
            </div>
            <div className={`col-span-2 sm:col-span-1 px-2 py-1.5 rounded-lg ${isLightMode ? 'bg-white/75' : 'bg-black/20'}`}>
              <span className="opacity-70 block">Cấu hình e</span>
              <strong className="font-bold">{selectedElement.config}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="relative">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm ký hiệu (Fe), tên (Sắt, Iron) hoặc Z (26)..."
          className={`w-full h-9 pl-8 pr-8 rounded-xl border text-xs sm:text-sm font-medium outline-none ${
            isLightMode
              ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-cyan-500'
              : 'bg-slate-900 border-slate-700 text-white focus:border-cyan-400'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Xóa tìm kiếm"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer border-none bg-transparent p-0.5"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
        {CATEGORY_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setCategory(f.key)}
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
              category === f.key
                ? 'bg-cyan-600 border-cyan-600 text-white'
                : isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-600'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Compact Responsive Element Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-6 text-xs text-slate-400">
          Không tìm thấy nguyên tố khớp "{query}".
        </div>
      ) : (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {filtered.map((el) => {
            const st = CATEGORY_STYLES[el.category] || CATEGORY_STYLES.metal;
            const isSelected = selectedElement?.symbol === el.symbol;
            return (
              <button
                key={el.symbol}
                type="button"
                onClick={() => setSelectedSymbol(el.symbol)}
                className={`p-1.5 rounded-xl border text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
                  isLightMode ? st.light : st.dark
                } ${isSelected ? 'ring-2 ring-cyan-500 font-extrabold scale-[1.02]' : ''}`}
              >
                <span className="text-[9px] leading-none opacity-70">{el.z}</span>
                <span className="text-sm font-black leading-tight">{el.symbol}</span>
                <span className="text-[10px] leading-none opacity-80 font-semibold">{el.mass}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PeriodicTableTool;
