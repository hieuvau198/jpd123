import React, { useState } from 'react';
import 'katex/dist/katex.min.css';
import { InlineMath } from 'react-katex';

const ANIONS = ['OH⁻', 'Cl⁻', 'SO₄²⁻', 'CO₃²⁻', 'NO₃⁻', 'S²⁻', 'PO₄³⁻'];

// T: Tan, I: Ít tan, K: Không tan (↓), -: Không tồn tại / bị thủy phân
const SOLUBILITY_ROWS = [
  { cation: 'Na⁺, K⁺, NH₄⁺', cells: ['T', 'T', 'T', 'T', 'T', 'T', 'T'] },
  { cation: 'Ba²⁺', cells: ['T', 'T', 'K', 'K', 'T', 'T', 'K'] },
  { cation: 'Ca²⁺', cells: ['I', 'T', 'I', 'K', 'T', 'T', 'K'] },
  { cation: 'Mg²⁺', cells: ['K', 'T', 'T', 'K', 'T', '-', 'K'] },
  { cation: 'Al³⁺', cells: ['K', 'T', 'T', '-', 'T', '-', 'K'] },
  { cation: 'Zn²⁺', cells: ['K', 'T', 'T', 'K', 'T', 'K', 'K'] },
  { cation: 'Fe²⁺', cells: ['K', 'T', 'T', 'K', 'T', 'K', 'K'] },
  { cation: 'Fe³⁺', cells: ['K', 'T', 'T', '-', 'T', '-', 'K'] },
  { cation: 'Cu²⁺', cells: ['K', 'T', 'T', 'K', 'T', 'K', 'K'] },
  { cation: 'Ag⁺', cells: ['-', 'K', 'I', 'K', 'T', 'K', 'K'] },
  { cation: 'Pb²⁺', cells: ['K', 'I', 'K', 'K', 'T', 'K', 'K'] },
];

const PRECIPITATE_COLORS = [
  { formula: 'BaSO₄, AgCl, CaCO₃, Al(OH)₃, Mg(OH)₂', desc: 'Kết tủa trắng', dot: 'bg-white border border-slate-400' },
  { formula: 'Cu(OH)₂', desc: 'Kết tủa xanh lam', dot: 'bg-sky-500' },
  { formula: 'Fe(OH)₃', desc: 'Kết tủa nâu đỏ', dot: 'bg-amber-800' },
  { formula: 'Fe(OH)₂', desc: 'Trắng xanh (hóa nâu đỏ ngoài KK)', dot: 'bg-emerald-200 border border-emerald-500' },
  { formula: 'AgBr', desc: 'Vàng nhạt', dot: 'bg-yellow-200 border border-yellow-400' },
  { formula: 'AgI, Ag₃PO₄', desc: 'Vàng đậm', dot: 'bg-yellow-400' },
  { formula: 'CuS, FeS, Ag₂S, PbS', desc: 'Kết tủa đen', dot: 'bg-slate-900' },
  { formula: 'Dung dịch Cu²⁺ / Fe²⁺ / Fe³⁺', desc: 'Xanh lam / Lục nhạt / Vàng nâu', dot: 'bg-gradient-to-r from-sky-500 via-emerald-400 to-amber-500' },
];

const REACTIVITY_METALS = [
  { sym: 'K', group: 'water' },
  { sym: 'Na', group: 'water' },
  { sym: 'Ba', group: 'water' },
  { sym: 'Ca', group: 'water' },
  { sym: 'Mg', group: 'acid' },
  { sym: 'Al', group: 'acid' },
  { sym: 'Zn', group: 'acid' },
  { sym: 'Fe', group: 'acid' },
  { sym: 'Ni', group: 'acid' },
  { sym: 'Sn', group: 'acid' },
  { sym: 'Pb', group: 'acid' },
  { sym: '(H)', group: 'h' },
  { sym: 'Cu', group: 'noble' },
  { sym: 'Hg', group: 'noble' },
  { sym: 'Ag', group: 'noble' },
  { sym: 'Pt', group: 'noble' },
  { sym: 'Au', group: 'noble' },
];

const QUICK_FORMULAS = [
  { label: 'Số mol theo khối lượng', math: 'n = \\dfrac{m}{M}' },
  { label: 'Thể tích khí ở ĐKC (25°C, 1 bar)', math: 'n = \\dfrac{V}{24{,}79} \\quad (V\\text{ tính bằng L})' },
  { label: 'Nồng độ mol (M)', math: 'C_M = \\dfrac{n}{V_{\\text{dd}}}' },
  { label: 'Nồng độ phần trăm (%)', math: 'C\\% = \\dfrac{m_{\\text{ct}}}{m_{\\text{dd}}} \\times 100\\%' },
  { label: 'Liên hệ C% và C_M', math: 'C_M = \\dfrac{10 \\cdot D \\cdot C\\%}{M}' },
  { label: 'Tỉ khối chất khí', math: 'd_{A/B} = \\dfrac{M_A}{M_B} \\quad ; \\quad d_{A/\\text{kk}} = \\dfrac{M_A}{29}' },
];

const CELL_STYLES = {
  T: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  I: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  K: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  '-': 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500',
};

const SolubilityAndSeriesTool = ({ isLightMode = true }) => {
  const [subTab, setSubTab] = useState('solubility'); // 'solubility' | 'series' | 'formulas'

  return (
    <div className="flex flex-col gap-3">
      {/* Sub-tab Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {[
          { key: 'solubility', label: 'Tính tan & Màu' },
          { key: 'series', label: 'Dãy HĐHH' },
          { key: 'formulas', label: 'Công thức nhanh' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setSubTab(t.key)}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold border cursor-pointer transition-colors ${
              subTab === t.key
                ? 'bg-cyan-600 border-cyan-600 text-white'
                : isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-600'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SOLUBILITY + COLORS */}
      {subTab === 'solubility' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className={`px-1.5 py-0.5 rounded ${CELL_STYLES.T}`}>T: Tan</span>
            <span className={`px-1.5 py-0.5 rounded ${CELL_STYLES.I}`}>I: Ít tan</span>
            <span className={`px-1.5 py-0.5 rounded ${CELL_STYLES.K}`}>K: Kết tủa ↓</span>
            <span className={`px-1.5 py-0.5 rounded ${CELL_STYLES['-']}`}>—: Không tồn tại</span>
          </div>

          <div
            className={`rounded-xl border overflow-x-auto ${
              isLightMode ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/60'
            }`}
          >
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className={isLightMode ? 'bg-slate-50 text-slate-700' : 'bg-slate-800/80 text-slate-200'}>
                  <th className="text-left px-2 py-1.5 font-extrabold sticky left-0 bg-inherit">Ion</th>
                  {ANIONS.map((an) => (
                    <th key={an} className="px-1.5 py-1.5 font-extrabold text-center whitespace-nowrap">
                      {an}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {SOLUBILITY_ROWS.map((row) => (
                  <tr key={row.cation}>
                    <td className="px-2 py-1.5 font-bold whitespace-nowrap">{row.cation}</td>
                    {row.cells.map((val, cIdx) => (
                      <td key={cIdx} className="p-1 text-center">
                        <span
                          className={`inline-block w-6 py-0.5 rounded font-extrabold text-[10px] ${CELL_STYLES[val]}`}
                        >
                          {val}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <div className="text-xs font-extrabold mb-1.5">Màu sắc kết tủa & dung dịch hay gặp</div>
            <div className="flex flex-col gap-1.5">
              {PRECIPITATE_COLORS.map((item) => (
                <div
                  key={item.formula}
                  className={`px-2.5 py-2 rounded-xl border flex items-center gap-2.5 text-xs ${
                    isLightMode
                      ? 'bg-slate-50 border-slate-200 text-slate-800'
                      : 'bg-slate-900/70 border-slate-800 text-slate-200'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full shrink-0 ${item.dot}`} />
                  <div className="min-w-0">
                    <span className="font-extrabold">{item.formula}:</span>{' '}
                    <span className="opacity-85">{item.desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REACTIVITY SERIES */}
      {subTab === 'series' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {REACTIVITY_METALS.map((m) => {
              let cls = '';
              if (m.group === 'water') {
                cls = isLightMode
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200';
              } else if (m.group === 'acid') {
                cls = isLightMode
                  ? 'bg-sky-50 border-sky-200 text-sky-900'
                  : 'bg-sky-950/50 border-sky-500/40 text-sky-200';
              } else if (m.group === 'h') {
                cls = 'bg-amber-500 border-amber-500 text-white';
              } else {
                cls = isLightMode
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-rose-950/50 border-rose-500/40 text-rose-200';
              }
              return (
                <span
                  key={m.sym}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-extrabold ${cls}`}
                >
                  {m.sym}
                </span>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 text-xs leading-relaxed">
            <div className={`p-2.5 rounded-xl border ${isLightMode ? 'bg-emerald-50/70 border-emerald-200' : 'bg-emerald-950/30 border-emerald-500/30'}`}>
              <strong>Khi Nào Bạn Cần (K, Na, Ba, Ca):</strong> Tác dụng với H₂O ở nhiệt độ thường → dung dịch kiềm + H₂↑.
            </div>
            <div className={`p-2.5 rounded-xl border ${isLightMode ? 'bg-sky-50/70 border-sky-200' : 'bg-sky-950/30 border-sky-500/30'}`}>
              <strong>Kim loại trước (H):</strong> Đẩy được H₂ ra khỏi dung dịch axit loãng (HCl, H₂SO₄ loãng).
            </div>
            <div className={`p-2.5 rounded-xl border ${isLightMode ? 'bg-amber-50/70 border-amber-200' : 'bg-amber-950/30 border-amber-500/30'}`}>
              <strong>Đẩy kim loại khỏi muối:</strong> Từ <strong>Mg trở đi</strong>, kim loại đứng trước đẩy kim loại đứng sau ra khỏi dung dịch muối.
            </div>
            <div className={`p-2.5 rounded-xl border ${isLightMode ? 'bg-rose-50/70 border-rose-200' : 'bg-rose-950/30 border-rose-500/30'}`}>
              <strong>Sau (H) (Cu, Hg, Ag, Pt, Au):</strong> Không tác dụng với HCl, H₂SO₄ loãng (nhưng Cu, Ag phản ứng với HNO₃, H₂SO₄ đặc nóng).
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: QUICK FORMULAS */}
      {subTab === 'formulas' && (
        <div className="flex flex-col gap-2">
          {QUICK_FORMULAS.map((f) => (
            <div
              key={f.label}
              className={`p-3 rounded-xl border flex flex-col gap-1 ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-900'
                  : 'bg-slate-900/70 border-slate-800 text-slate-100'
              }`}
            >
              <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300">
                {f.label}
              </span>
              <div className="text-sm sm:text-base">
                <InlineMath math={f.math} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SolubilityAndSeriesTool;
