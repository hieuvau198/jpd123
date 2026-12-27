import React from 'react';
import { KNOWN_ELEMENT_SYMBOLS } from '../utils/chemFormulaParser';

// Matches chemical formulas, ions, arrows, and precipitate/gas symbols in plain text outside $...$
// Examples: H2O, H2SO4, Fe2(SO4)3, Ca(OH)2, SO4^2-, Fe^3+, NH4^+, ->, <->, ↓, ↑
const AUTO_CHEM_TOKEN_RE =
  /((?:[A-Z][a-z]?(?:\d+)?|\([A-Z][a-zA-Z0-9]*\)\d+){1,}(?:\^\d*[+-])?|<->|->|[↓↑])/g;

const isLikelyChemFormula = (token) => {
  if (token === '->' || token === '<->' || token === '↓' || token === '↑') return true;
  // Must contain a digit, parenthesis, or charge caret to avoid touching plain Vietnamese/English words
  if (!/[\d()^]/.test(token)) return false;
  const clean = token.replace(/\^\d*[+-]$/, '');
  const parts = clean.match(/[A-Z][a-z]?/g);
  if (!parts || parts.length === 0) return false;
  return parts.every((el) => KNOWN_ELEMENT_SYMBOLS.has(el));
};

const renderChemToken = (token, key) => {
  if (token === '->') return <span key={key} className="mx-0.5 font-bold">→</span>;
  if (token === '<->') return <span key={key} className="mx-0.5 font-bold">⇌</span>;
  if (token === '↓') {
    return (
      <span key={key} className="text-amber-600 dark:text-amber-400 font-bold">
        ↓
      </span>
    );
  }
  if (token === '↑') {
    return (
      <span key={key} className="text-sky-600 dark:text-sky-400 font-bold">
        ↑
      </span>
    );
  }

  const chargeMatch = token.match(/\^(\d*[+-])$/);
  const charge = chargeMatch ? chargeMatch[1] : null;
  const base = charge ? token.slice(0, -chargeMatch[0].length) : token;

  const pieces = [];
  const subRe = /([A-Za-z)]+)(\d+)|([A-Za-z()]+)/g;
  let m;
  let idx = 0;
  while ((m = subRe.exec(base)) !== null) {
    if (m[1] && m[2]) {
      pieces.push(
        <React.Fragment key={idx++}>
          {m[1]}
          <sub className="text-[0.75em] leading-none">{m[2]}</sub>
        </React.Fragment>
      );
    } else if (m[3]) {
      pieces.push(<React.Fragment key={idx++}>{m[3]}</React.Fragment>);
    }
  }

  return (
    <span key={key} className="whitespace-nowrap">
      {pieces}
      {charge && <sup className="text-[0.72em] leading-none ml-0.5">{charge}</sup>}
    </span>
  );
};

/**
 * Formats a plain text segment (outside KaTeX $...$) with automatic chemical formula
 * subscripts/superscripts, reaction arrows, and newline handling.
 */
export const formatChemPlainSegment = (segment, keyPrefix = 'chem') => {
  if (typeof segment !== 'string') return segment;
  const lines = segment.split('\n');
  return lines.map((line, lineIdx) => {
    const tokens = line.split(AUTO_CHEM_TOKEN_RE);
    return (
      <React.Fragment key={`${keyPrefix}-l${lineIdx}`}>
        {tokens.map((tok, tokIdx) => {
          if (!tok) return null;
          if (tokIdx % 2 === 1 && isLikelyChemFormula(tok)) {
            return renderChemToken(tok, `${keyPrefix}-l${lineIdx}-t${tokIdx}`);
          }
          return <React.Fragment key={`${keyPrefix}-l${lineIdx}-t${tokIdx}`}>{tok}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
};
