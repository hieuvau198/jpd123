import {
  normalizeUnicodeSubscripts,
  normalizeUnicodeSuperscripts,
} from '../utils/chemFormulaParser';

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

/**
 * Normalize a single chemical term (formula or coefficient + formula) for tolerant grading:
 * - Converts Unicode subscripts/superscripts (H₂SO₄ -> H2SO4, Fe³⁺ -> Fe3+)
 * - Strips state/precipitate/gas symbols (↓, ↑, (s), (l), (g), (aq))
 * - Removes whitespace inside the compound (2 H2O -> 2H2O)
 */
export const normalizeChemTerm = (raw = '', { caseSensitive = false } = {}) => {
  let s = String(raw ?? '')
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/\\(?:uparrow|downarrow)/g, '')
    .replace(/[↓↑]/g, '')
    .replace(/\((?:s|l|g|aq)\)/gi, '')
    .replace(/_\{(\d+)\}/g, '$1')
    .replace(/_(\d+)/g, '$1')
    .replace(/\^\{?([^}\s]+)\}?/g, '$1')
    .replace(/\$/g, '');

  s = normalizeUnicodeSubscripts(s);
  s = normalizeUnicodeSuperscripts(s);
  s = s.replace(/\s+/g, '').trim();

  if (!caseSensitive) {
    s = s.toLowerCase();
  }
  return s;
};

/**
 * Normalize one side of a chemical reaction (e.g. "H2 + FeCl2") into a sorted canonical key
 * so commutative order ("FeCl2 + H2" === "H2 + FeCl2") is accepted automatically.
 */
const canonicalizeReactionSide = (sideStr = '', { caseSensitive = false } = {}) => {
  const terms = String(sideStr)
    .split(/\s*\+\s*/)
    .map((t) => normalizeChemTerm(t, { caseSensitive }))
    .filter(Boolean)
    .sort();
  return terms.join('+');
};

/**
 * Normalize a chemical formula, reaction expression, or equation into a canonical string.
 */
export const normalizeChemExpression = (raw = '', { caseSensitive = false } = {}) => {
  let s = String(raw ?? '')
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(/\\xrightarrow(?:\{[^}]*\})?/g, '->')
    .replace(/\\rightarrow/g, '->')
    .replace(/\\rightleftharpoons/g, '<->')
    .replace(/⇌/g, '<->')
    .replace(/→|⟶|=>/g, '->')
    .replace(/=/g, '->')
    .trim();

  // Equation with arrow
  const arrowMatch = s.match(/(<->|->)/);
  if (arrowMatch) {
    const arrow = arrowMatch[1];
    const [left, right] = s.split(arrow);
    const normLeft = canonicalizeReactionSide(left || '', { caseSensitive });
    const normRight = canonicalizeReactionSide(right || '', { caseSensitive });
    return `${normLeft}${arrow}${normRight}`;
  }

  // Sum of substances without arrow (e.g. product list "CuSO4 + H2O")
  if (/\s*\+\s*/.test(s) && !/[+-]$/.test(s.trim())) {
    return canonicalizeReactionSide(s, { caseSensitive });
  }

  return normalizeChemTerm(s, { caseSensitive });
};

/**
 * Chemistry-aware answer matcher used by SubjectModule.gradeTextAnswer.
 */
export const matchesChemAnswer = (
  userText,
  acceptedAnswers = [],
  { caseSensitive = false } = {}
) => {
  const raw = String(userText ?? '').trim();
  if (!raw) return false;

  const list = (Array.isArray(acceptedAnswers) ? acceptedAnswers : [acceptedAnswers]).filter(
    (a) => a !== undefined && a !== null && String(a).trim() !== ''
  );
  if (list.length === 0) return false;

  const normUser = normalizeChemExpression(raw, { caseSensitive });
  const normUserCompact = normalizeChemTerm(raw, { caseSensitive });

  return list.some((ans) => {
    const normAns = normalizeChemExpression(ans, { caseSensitive });
    if (normUser && normUser === normAns) return true;
    const normAnsCompact = normalizeChemTerm(ans, { caseSensitive });
    return Boolean(normUserCompact && normUserCompact === normAnsCompact);
  });
};

/**
 * Parse a student numeric response (accepts Vietnamese comma decimals "2,24",
 * optional negative sign, and optional trailing unit text like "2,24 L" or "12.7g").
 */
export const parseNumericAnswer = (raw) => {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw)
    .trim()
    .replace(/,/g, '.')
    .replace(/−/g, '-');
  const match = cleaned.match(/^[+-]?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
};

export const matchesNumericAnswer = (userText, expectedValue, tolerance = 0.01) => {
  const userNum = parseNumericAnswer(userText);
  if (userNum === null) return false;

  const expectedList = Array.isArray(expectedValue) ? expectedValue : [expectedValue];
  const tol = Number.isFinite(Number(tolerance)) ? Math.abs(Number(tolerance)) : 0.01;

  return expectedList.some((exp) => {
    const expNum = typeof exp === 'number' ? exp : parseNumericAnswer(exp);
    if (expNum === null) return false;
    return Math.abs(userNum - expNum) <= tol + 1e-9;
  });
};
