import React, { useState, useMemo } from 'react';
import { X, Calculator } from 'lucide-react';
import { calculateMolarMass } from '../utils/chemFormulaParser';
import { formatChemPlainSegment } from '../formatters/chemTextFormatter';

const QUICK_EXAMPLES = ['H2SO4', 'NaOH', 'CaCO3', 'Fe2(SO4)3', 'CuSO4.5H2O', '(NH4)2SO4'];

const MolarMassCalculatorTool = ({ isLightMode = true }) => {
  const [formula, setFormula] = useState('Fe2(SO4)3');

  const result = useMemo(() => {
    if (!formula.trim()) return null;
    return calculateMolarMass(formula);
  }, [formula]);

  return (
    <div className="flex flex-col gap-3">
      {/* Formula Input */}
      <div className="flex flex-col gap-1.5">
        <label
          className={`text-xs font-bold ${isLightMode ? 'text-slate-700' : 'text-slate-300'}`}
        >
          Nhập công thức hóa học (hỗ trợ ngoặc & muối ngậm nước)
        </label>
        <div className="relative">
          <Calculator
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-cyan-600 dark:text-cyan-400"
          />
          <input
            type="text"
            value={formula}
            onChange={(e) => setFormula(e.target.value)}
            placeholder="VD: H2SO4, Fe2(SO4)3, CuSO4.5H2O"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className={`w-full h-10 pl-9 pr-9 rounded-xl border-2 text-sm sm:text-base font-bold outline-none ${
              isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white focus:border-cyan-500'
                : 'bg-slate-900 border-slate-700 text-white focus:border-cyan-400'
            }`}
          />
          {formula && (
            <button
              type="button"
              onClick={() => setFormula('')}
              aria-label="Xóa công thức"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer border-none bg-transparent p-0.5"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Quick Example Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
        {QUICK_EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => setFormula(ex)}
            className={`shrink-0 px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
              formula.trim() === ex
                ? 'bg-cyan-600 border-cyan-600 text-white'
                : isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-cyan-400'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
          >
            {formatChemPlainSegment(ex, `ex-${ex}`)}
          </button>
        ))}
      </div>

      {/* Result Card */}
      {!formula.trim() ? (
        <div
          className={`p-4 rounded-xl border text-center text-xs ${
            isLightMode
              ? 'bg-slate-50 border-slate-200 text-slate-500'
              : 'bg-slate-900/60 border-slate-800 text-slate-400'
          }`}
        >
          Nhập công thức đúng chữ hoa/thường nguyên tố (VD: <strong>Fe</strong>, <strong>Cl</strong>, <strong>Na</strong>) để tính nhanh phân tử khối <strong>M</strong>.
        </div>
      ) : !result?.ok ? (
        <div
          className={`p-3 rounded-xl border text-xs sm:text-sm font-medium ${
            isLightMode
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
          }`}
        >
          {result?.error || 'Công thức không hợp lệ.'}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
              isLightMode
                ? 'bg-cyan-50/90 border-cyan-200 text-cyan-950'
                : 'bg-cyan-950/40 border-cyan-500/40 text-cyan-100'
            }`}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider opacity-75">
                Phân tử khối (M)
              </div>
              <div className="text-base sm:text-lg font-extrabold truncate">
                {formatChemPlainSegment(result.formula, 'molar-res')}
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-2xl sm:text-3xl font-black text-cyan-700 dark:text-cyan-300 tabular-nums">
                {result.totalMass}
              </span>
              <span className="text-xs font-bold ml-1 opacity-80">g/mol</span>
            </div>
          </div>

          {/* Elemental Breakdown Table */}
          <div
            className={`rounded-xl border overflow-hidden ${
              isLightMode ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className={isLightMode ? 'bg-slate-50 text-slate-600' : 'bg-slate-800/80 text-slate-300'}>
                  <th className="text-left px-2.5 py-2 font-bold">Nguyên tố</th>
                  <th className="text-center px-2 py-2 font-bold">SL × M</th>
                  <th className="text-right px-2.5 py-2 font-bold">Tổng (%m)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {result.breakdown.map((row) => (
                  <tr key={row.symbol}>
                    <td className="px-2.5 py-2 font-bold">
                      {row.symbol}{' '}
                      <span className="font-normal opacity-70">({row.nameVi})</span>
                    </td>
                    <td className="px-2 py-2 text-center tabular-nums">
                      {row.count} × {row.atomicMass}
                    </td>
                    <td className="px-2.5 py-2 text-right font-bold tabular-nums">
                      {row.subtotal}{' '}
                      <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                        ({row.percent}%)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default MolarMassCalculatorTool;
