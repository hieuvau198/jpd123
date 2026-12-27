// Curated periodic table dataset covering Z=1..36 and all key school Chemistry elements (GDPT 2018)
export const ELEMENTS_DATA = [
  { z: 1, symbol: 'H', nameVi: 'Hiđro', nameIupac: 'Hydrogen', mass: 1, exactMass: 1.008, group: 'IA', period: 1, category: 'nonmetal', valency: 'I', ox: '+1, -1', en: 2.2, config: '1s¹' },
  { z: 2, symbol: 'He', nameVi: 'Heli', nameIupac: 'Helium', mass: 4, exactMass: 4.003, group: 'VIIIA', period: 1, category: 'noble', valency: '0', ox: '0', en: null, config: '1s²' },
  { z: 3, symbol: 'Li', nameVi: 'Liti', nameIupac: 'Lithium', mass: 7, exactMass: 6.94, group: 'IA', period: 2, category: 'metal', valency: 'I', ox: '+1', en: 0.98, config: '[He] 2s¹' },
  { z: 4, symbol: 'Be', nameVi: 'Beri', nameIupac: 'Beryllium', mass: 9, exactMass: 9.012, group: 'IIA', period: 2, category: 'metal', valency: 'II', ox: '+2', en: 1.57, config: '[He] 2s²' },
  { z: 5, symbol: 'B', nameVi: 'Bo', nameIupac: 'Boron', mass: 11, exactMass: 10.81, group: 'IIIA', period: 2, category: 'metalloid', valency: 'III', ox: '+3', en: 2.04, config: '[He] 2s² 2p¹' },
  { z: 6, symbol: 'C', nameVi: 'Cacbon', nameIupac: 'Carbon', mass: 12, exactMass: 12.011, group: 'IVA', period: 2, category: 'nonmetal', valency: 'II, IV', ox: '-4, +2, +4', en: 2.55, config: '[He] 2s² 2p²' },
  { z: 7, symbol: 'N', nameVi: 'Nitơ', nameIupac: 'Nitrogen', mass: 14, exactMass: 14.007, group: 'VA', period: 2, category: 'nonmetal', valency: 'III, IV', ox: '-3, +1..+5', en: 3.04, config: '[He] 2s² 2p³' },
  { z: 8, symbol: 'O', nameVi: 'Oxi', nameIupac: 'Oxygen', mass: 16, exactMass: 15.999, group: 'VIA', period: 2, category: 'nonmetal', valency: 'II', ox: '-2, -1', en: 3.44, config: '[He] 2s² 2p⁴' },
  { z: 9, symbol: 'F', nameVi: 'Flo', nameIupac: 'Fluorine', mass: 19, exactMass: 18.998, group: 'VIIA', period: 2, category: 'nonmetal', valency: 'I', ox: '-1', en: 3.98, config: '[He] 2s² 2p⁵' },
  { z: 10, symbol: 'Ne', nameVi: 'Neon', nameIupac: 'Neon', mass: 20, exactMass: 20.18, group: 'VIIIA', period: 2, category: 'noble', valency: '0', ox: '0', en: null, config: '[He] 2s² 2p⁶' },
  { z: 11, symbol: 'Na', nameVi: 'Natri', nameIupac: 'Sodium', mass: 23, exactMass: 22.99, group: 'IA', period: 3, category: 'metal', valency: 'I', ox: '+1', en: 0.93, config: '[Ne] 3s¹' },
  { z: 12, symbol: 'Mg', nameVi: 'Magie', nameIupac: 'Magnesium', mass: 24, exactMass: 24.305, group: 'IIA', period: 3, category: 'metal', valency: 'II', ox: '+2', en: 1.31, config: '[Ne] 3s²' },
  { z: 13, symbol: 'Al', nameVi: 'Nhôm', nameIupac: 'Aluminium', mass: 27, exactMass: 26.982, group: 'IIIA', period: 3, category: 'metal', valency: 'III', ox: '+3', en: 1.61, config: '[Ne] 3s² 3p¹' },
  { z: 14, symbol: 'Si', nameVi: 'Silic', nameIupac: 'Silicon', mass: 28, exactMass: 28.085, group: 'IVA', period: 3, category: 'metalloid', valency: 'IV', ox: '-4, +4', en: 1.9, config: '[Ne] 3s² 3p²' },
  { z: 15, symbol: 'P', nameVi: 'Photpho', nameIupac: 'Phosphorus', mass: 31, exactMass: 30.974, group: 'VA', period: 3, category: 'nonmetal', valency: 'III, V', ox: '-3, +3, +5', en: 2.19, config: '[Ne] 3s² 3p³' },
  { z: 16, symbol: 'S', nameVi: 'Lưu huỳnh', nameIupac: 'Sulfur', mass: 32, exactMass: 32.06, group: 'VIA', period: 3, category: 'nonmetal', valency: 'II, IV, VI', ox: '-2, +4, +6', en: 2.58, config: '[Ne] 3s² 3p⁴' },
  { z: 17, symbol: 'Cl', nameVi: 'Clo', nameIupac: 'Chlorine', mass: 35.5, exactMass: 35.45, group: 'VIIA', period: 3, category: 'nonmetal', valency: 'I, III, V, VII', ox: '-1, +1, +3, +5, +7', en: 3.16, config: '[Ne] 3s² 3p⁵' },
  { z: 18, symbol: 'Ar', nameVi: 'Argon', nameIupac: 'Argon', mass: 40, exactMass: 39.948, group: 'VIIIA', period: 3, category: 'noble', valency: '0', ox: '0', en: null, config: '[Ne] 3s² 3p⁶' },
  { z: 19, symbol: 'K', nameVi: 'Kali', nameIupac: 'Potassium', mass: 39, exactMass: 39.098, group: 'IA', period: 4, category: 'metal', valency: 'I', ox: '+1', en: 0.82, config: '[Ar] 4s¹' },
  { z: 20, symbol: 'Ca', nameVi: 'Canxi', nameIupac: 'Calcium', mass: 40, exactMass: 40.078, group: 'IIA', period: 4, category: 'metal', valency: 'II', ox: '+2', en: 1.0, config: '[Ar] 4s²' },
  { z: 21, symbol: 'Sc', nameVi: 'Scandi', nameIupac: 'Scandium', mass: 45, exactMass: 44.956, group: 'IIIB', period: 4, category: 'metal', valency: 'III', ox: '+3', en: 1.36, config: '[Ar] 3d¹ 4s²' },
  { z: 22, symbol: 'Ti', nameVi: 'Titan', nameIupac: 'Titanium', mass: 48, exactMass: 47.867, group: 'IVB', period: 4, category: 'metal', valency: 'IV', ox: '+2, +3, +4', en: 1.54, config: '[Ar] 3d² 4s²' },
  { z: 23, symbol: 'V', nameVi: 'Vanadi', nameIupac: 'Vanadium', mass: 51, exactMass: 50.942, group: 'VB', period: 4, category: 'metal', valency: 'III, V', ox: '+2..+5', en: 1.63, config: '[Ar] 3d³ 4s²' },
  { z: 24, symbol: 'Cr', nameVi: 'Crom', nameIupac: 'Chromium', mass: 52, exactMass: 51.996, group: 'VIB', period: 4, category: 'metal', valency: 'II, III, VI', ox: '+2, +3, +6', en: 1.66, config: '[Ar] 3d⁵ 4s¹' },
  { z: 25, symbol: 'Mn', nameVi: 'Mangan', nameIupac: 'Manganese', mass: 55, exactMass: 54.938, group: 'VIIB', period: 4, category: 'metal', valency: 'II, IV, VII', ox: '+2, +4, +6, +7', en: 1.55, config: '[Ar] 3d⁵ 4s²' },
  { z: 26, symbol: 'Fe', nameVi: 'Sắt', nameIupac: 'Iron', mass: 56, exactMass: 55.845, group: 'VIIIB', period: 4, category: 'metal', valency: 'II, III', ox: '+2, +3', en: 1.83, config: '[Ar] 3d⁶ 4s²' },
  { z: 27, symbol: 'Co', nameVi: 'Coban', nameIupac: 'Cobalt', mass: 59, exactMass: 58.933, group: 'VIIIB', period: 4, category: 'metal', valency: 'II, III', ox: '+2, +3', en: 1.88, config: '[Ar] 3d⁷ 4s²' },
  { z: 28, symbol: 'Ni', nameVi: 'Niken', nameIupac: 'Nickel', mass: 59, exactMass: 58.693, group: 'VIIIB', period: 4, category: 'metal', valency: 'II', ox: '+2', en: 1.91, config: '[Ar] 3d⁸ 4s²' },
  { z: 29, symbol: 'Cu', nameVi: 'Đồng', nameIupac: 'Copper', mass: 64, exactMass: 63.546, group: 'IB', period: 4, category: 'metal', valency: 'I, II', ox: '+1, +2', en: 1.9, config: '[Ar] 3d¹⁰ 4s¹' },
  { z: 30, symbol: 'Zn', nameVi: 'Kẽm', nameIupac: 'Zinc', mass: 65, exactMass: 65.38, group: 'IIB', period: 4, category: 'metal', valency: 'II', ox: '+2', en: 1.65, config: '[Ar] 3d¹⁰ 4s²' },
  { z: 31, symbol: 'Ga', nameVi: 'Gali', nameIupac: 'Gallium', mass: 70, exactMass: 69.723, group: 'IIIA', period: 4, category: 'metal', valency: 'III', ox: '+3', en: 1.81, config: '[Ar] 3d¹⁰ 4s² 4p¹' },
  { z: 32, symbol: 'Ge', nameVi: 'Gecmani', nameIupac: 'Germanium', mass: 73, exactMass: 72.63, group: 'IVA', period: 4, category: 'metalloid', valency: 'IV', ox: '+4', en: 2.01, config: '[Ar] 3d¹⁰ 4s² 4p²' },
  { z: 33, symbol: 'As', nameVi: 'Asen', nameIupac: 'Arsenic', mass: 75, exactMass: 74.922, group: 'VA', period: 4, category: 'metalloid', valency: 'III, V', ox: '-3, +3, +5', en: 2.18, config: '[Ar] 3d¹⁰ 4s² 4p³' },
  { z: 34, symbol: 'Se', nameVi: 'Selen', nameIupac: 'Selenium', mass: 79, exactMass: 78.971, group: 'VIA', period: 4, category: 'nonmetal', valency: 'II, IV, VI', ox: '-2, +4, +6', en: 2.55, config: '[Ar] 3d¹⁰ 4s² 4p⁴' },
  { z: 35, symbol: 'Br', nameVi: 'Brom', nameIupac: 'Bromine', mass: 80, exactMass: 79.904, group: 'VIIA', period: 4, category: 'nonmetal', valency: 'I', ox: '-1, +1, +5', en: 2.96, config: '[Ar] 3d¹⁰ 4s² 4p⁵' },
  { z: 36, symbol: 'Kr', nameVi: 'Kripton', nameIupac: 'Krypton', mass: 84, exactMass: 83.798, group: 'VIIIA', period: 4, category: 'noble', valency: '0', ox: '0', en: null, config: '[Ar] 3d¹⁰ 4s² 4p⁶' },
  { z: 37, symbol: 'Rb', nameVi: 'Rubiđi', nameIupac: 'Rubidium', mass: 85.5, exactMass: 85.468, group: 'IA', period: 5, category: 'metal', valency: 'I', ox: '+1', en: 0.82, config: '[Kr] 5s¹' },
  { z: 38, symbol: 'Sr', nameVi: 'Stronti', nameIupac: 'Strontium', mass: 88, exactMass: 87.62, group: 'IIA', period: 5, category: 'metal', valency: 'II', ox: '+2', en: 0.95, config: '[Kr] 5s²' },
  { z: 47, symbol: 'Ag', nameVi: 'Bạc', nameIupac: 'Silver', mass: 108, exactMass: 107.87, group: 'IB', period: 5, category: 'metal', valency: 'I', ox: '+1', en: 1.93, config: '[Kr] 4d¹⁰ 5s¹' },
  { z: 48, symbol: 'Cd', nameVi: 'Cađimi', nameIupac: 'Cadmium', mass: 112, exactMass: 112.41, group: 'IIB', period: 5, category: 'metal', valency: 'II', ox: '+2', en: 1.69, config: '[Kr] 4d¹⁰ 5s²' },
  { z: 50, symbol: 'Sn', nameVi: 'Thiếc', nameIupac: 'Tin', mass: 119, exactMass: 118.71, group: 'IVA', period: 5, category: 'metal', valency: 'II, IV', ox: '+2, +4', en: 1.96, config: '[Kr] 4d¹⁰ 5s² 5p²' },
  { z: 51, symbol: 'Sb', nameVi: 'Antimon', nameIupac: 'Antimony', mass: 122, exactMass: 121.76, group: 'VA', period: 5, category: 'metalloid', valency: 'III, V', ox: '-3, +3, +5', en: 2.05, config: '[Kr] 4d¹⁰ 5s² 5p³' },
  { z: 53, symbol: 'I', nameVi: 'Iot', nameIupac: 'Iodine', mass: 127, exactMass: 126.9, group: 'VIIA', period: 5, category: 'nonmetal', valency: 'I', ox: '-1, +5', en: 2.66, config: '[Kr] 4d¹⁰ 5s² 5p⁵' },
  { z: 54, symbol: 'Xe', nameVi: 'Xenon', nameIupac: 'Xenon', mass: 131, exactMass: 131.29, group: 'VIIIA', period: 5, category: 'noble', valency: '0', ox: '0', en: null, config: '[Kr] 4d¹⁰ 5s² 5p⁶' },
  { z: 55, symbol: 'Cs', nameVi: 'Xesi', nameIupac: 'Caesium', mass: 133, exactMass: 132.91, group: 'IA', period: 6, category: 'metal', valency: 'I', ox: '+1', en: 0.79, config: '[Xe] 6s¹' },
  { z: 56, symbol: 'Ba', nameVi: 'Bari', nameIupac: 'Barium', mass: 137, exactMass: 137.33, group: 'IIA', period: 6, category: 'metal', valency: 'II', ox: '+2', en: 0.89, config: '[Xe] 6s²' },
  { z: 78, symbol: 'Pt', nameVi: 'Platin', nameIupac: 'Platinum', mass: 195, exactMass: 195.08, group: 'VIIIB', period: 6, category: 'metal', valency: 'II, IV', ox: '+2, +4', en: 2.28, config: '[Xe] 4f¹⁴ 5d⁹ 6s¹' },
  { z: 79, symbol: 'Au', nameVi: 'Vàng', nameIupac: 'Gold', mass: 197, exactMass: 196.97, group: 'IB', period: 6, category: 'metal', valency: 'I, III', ox: '+1, +3', en: 2.54, config: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹' },
  { z: 80, symbol: 'Hg', nameVi: 'Thủy ngân', nameIupac: 'Mercury', mass: 201, exactMass: 200.59, group: 'IIB', period: 6, category: 'metal', valency: 'I, II', ox: '+1, +2', en: 2.0, config: '[Xe] 4f¹⁴ 5d¹⁰ 6s²' },
  { z: 82, symbol: 'Pb', nameVi: 'Chì', nameIupac: 'Lead', mass: 207, exactMass: 207.2, group: 'IVA', period: 6, category: 'metal', valency: 'II, IV', ox: '+2, +4', en: 2.33, config: '[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²' },
  { z: 88, symbol: 'Ra', nameVi: 'Rađi', nameIupac: 'Radium', mass: 226, exactMass: 226, group: 'IIA', period: 7, category: 'metal', valency: 'II', ox: '+2', en: 0.9, config: '[Rn] 7s²' },
  { z: 92, symbol: 'U', nameVi: 'Urani', nameIupac: 'Uranium', mass: 238, exactMass: 238.03, group: 'IIIB', period: 7, category: 'metal', valency: 'IV, VI', ox: '+4, +6', en: 1.38, config: '[Rn] 5f³ 6d¹ 7s²' },
];

export const ELEMENT_BY_SYMBOL = ELEMENTS_DATA.reduce((acc, el) => {
  acc[el.symbol] = el;
  return acc;
}, {});

export const KNOWN_ELEMENT_SYMBOLS = new Set(ELEMENTS_DATA.map((e) => e.symbol));

// Convert Unicode subscripts/superscripts into plain ASCII digits/signs
const SUBSCRIPT_MAP = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
};

const SUPERSCRIPT_MAP = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
};

export const normalizeUnicodeSubscripts = (str = '') =>
  String(str).replace(/[₀-₉]/g, (ch) => SUBSCRIPT_MAP[ch] || ch);

export const normalizeUnicodeSuperscripts = (str = '') =>
  String(str).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]/g, (ch) => SUPERSCRIPT_MAP[ch] || ch);

/**
 * Strip LaTeX wrappers, state labels (s)/(l)/(g)/(aq), arrows ↓/↑, and trailing ionic charges
 * so a chemical formula string can be parsed into element counts.
 */
const cleanFormulaForParsing = (raw = '') => {
  let s = normalizeUnicodeSubscripts(String(raw || ''));
  s = s
    .replace(/\$/g, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\(?:uparrow|downarrow)/g, '')
    .replace(/[↓↑]/g, '')
    .replace(/\((?:s|l|g|aq)\)/gi, '')
    .replace(/_\{(\d+)\}/g, '$1')
    .replace(/_(\d+)/g, '$1')
    .replace(/\^\{?[\d+-]+\}?/g, '')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, '')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')')
    .replace(/\s+/g, '')
    .trim();
  return s;
};

/**
 * Parse a single chemical formula (supporting parentheses & hydrates like CuSO4.5H2O)
 * into `{ ok, atoms: { Element: count }, error? }`.
 */
export const parseFormulaAtoms = (rawFormula) => {
  const cleaned = cleanFormulaForParsing(rawFormula);
  if (!cleaned) return { ok: false, atoms: {}, error: 'Công thức trống.' };

  // Split hydrate parts by '.' or '·' or '*'
  const parts = cleaned.split(/[.·*]/).filter(Boolean);
  const totalAtoms = {};

  for (const part of parts) {
    let idx = 0;
    // Optional leading stoichiometric multiplier for hydrate part (e.g. 5H2O)
    let partMultiplier = 1;
    const leadNumMatch = part.match(/^(\d+)/);
    if (leadNumMatch) {
      partMultiplier = parseInt(leadNumMatch[1], 10) || 1;
      idx = leadNumMatch[1].length;
    }

    const stack = [{}];

    while (idx < part.length) {
      const ch = part[idx];

      if (ch === '(') {
        stack.push({});
        idx += 1;
      } else if (ch === ')') {
        if (stack.length <= 1) {
          return { ok: false, atoms: {}, error: 'Dấu ngoặc đóng không hợp lệ.' };
        }
        idx += 1;
        let numStr = '';
        while (idx < part.length && /\d/.test(part[idx])) {
          numStr += part[idx];
          idx += 1;
        }
        const mult = numStr ? parseInt(numStr, 10) : 1;
        const popped = stack.pop();
        const top = stack[stack.length - 1];
        Object.entries(popped).forEach(([el, cnt]) => {
          top[el] = (top[el] || 0) + cnt * mult;
        });
      } else if (/[A-Z]/.test(ch)) {
        let symbol = ch;
        idx += 1;
        if (idx < part.length && /[a-z]/.test(part[idx])) {
          const twoChar = symbol + part[idx];
          if (ELEMENT_BY_SYMBOL[twoChar]) {
            symbol = twoChar;
            idx += 1;
          }
        }

        if (!ELEMENT_BY_SYMBOL[symbol]) {
          return {
            ok: false,
            atoms: {},
            error: `Không nhận diện được nguyên tố "${symbol}".`,
          };
        }

        let numStr = '';
        while (idx < part.length && /\d/.test(part[idx])) {
          numStr += part[idx];
          idx += 1;
        }
        const count = numStr ? parseInt(numStr, 10) : 1;
        const top = stack[stack.length - 1];
        top[symbol] = (top[symbol] || 0) + count;
      } else {
        return {
          ok: false,
          atoms: {},
          error: `Ký tự không hợp lệ "${ch}" trong công thức.`,
        };
      }
    }

    if (stack.length !== 1) {
      return { ok: false, atoms: {}, error: 'Thiếu dấu ngoặc đóng ")".' };
    }

    Object.entries(stack[0]).forEach(([el, cnt]) => {
      totalAtoms[el] = (totalAtoms[el] || 0) + cnt * partMultiplier;
    });
  }

  if (Object.keys(totalAtoms).length === 0) {
    return { ok: false, atoms: {}, error: 'Không tìm thấy nguyên tố nào.' };
  }

  return { ok: true, atoms: totalAtoms };
};

/**
 * Calculate molar mass M (g/mol) and elemental mass percentage breakdown.
 */
export const calculateMolarMass = (rawFormula) => {
  const parsed = parseFormulaAtoms(rawFormula);
  if (!parsed.ok) {
    return { ok: false, error: parsed.error };
  }

  let totalMass = 0;
  const breakdown = Object.entries(parsed.atoms).map(([symbol, count]) => {
    const el = ELEMENT_BY_SYMBOL[symbol];
    const subtotal = el.mass * count;
    totalMass += subtotal;
    return {
      symbol,
      nameVi: el.nameVi,
      nameIupac: el.nameIupac,
      atomicMass: el.mass,
      count,
      subtotal,
    };
  });

  const roundedTotal = Math.round(totalMass * 100) / 100;
  const breakdownWithPct = breakdown.map((item) => ({
    ...item,
    subtotal: Math.round(item.subtotal * 100) / 100,
    percent: totalMass > 0 ? Math.round((item.subtotal / totalMass) * 1000) / 10 : 0,
  }));

  return {
    ok: true,
    formula: String(rawFormula).trim(),
    totalMass: roundedTotal,
    breakdown: breakdownWithPct,
  };
};

/**
 * Compute atom counts for each side of a chemical equation given reactants, products, and coefficients.
 */
export const checkEquationAtomBalance = (reactants = [], products = [], coeffs = []) => {
  const leftAtoms = {};
  const rightAtoms = {};
  let allParsed = true;

  reactants.forEach((formula, idx) => {
    const c = Number(coeffs[idx]) || 1;
    const res = parseFormulaAtoms(formula);
    if (!res.ok) {
      allParsed = false;
      return;
    }
    Object.entries(res.atoms).forEach(([el, cnt]) => {
      leftAtoms[el] = (leftAtoms[el] || 0) + cnt * c;
    });
  });

  products.forEach((formula, idx) => {
    const c = Number(coeffs[reactants.length + idx]) || 1;
    const res = parseFormulaAtoms(formula);
    if (!res.ok) {
      allParsed = false;
      return;
    }
    Object.entries(res.atoms).forEach(([el, cnt]) => {
      rightAtoms[el] = (rightAtoms[el] || 0) + cnt * c;
    });
  });

  if (!allParsed) return { ok: false, elements: [], isBalanced: false };

  const allElements = Array.from(new Set([...Object.keys(leftAtoms), ...Object.keys(rightAtoms)]));
  const elements = allElements.map((el) => {
    const left = leftAtoms[el] || 0;
    const right = rightAtoms[el] || 0;
    return { symbol: el, left, right, balanced: left === right };
  });

  return {
    ok: true,
    elements,
    isBalanced: elements.length > 0 && elements.every((e) => e.balanced),
  };
};
