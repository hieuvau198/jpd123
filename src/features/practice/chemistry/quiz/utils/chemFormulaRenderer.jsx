import React from 'react';
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';

/**
 * Dedicated chemical symbol & KaTeX renderer for Chemistry Quiz.
 * Supports:
 * - Block math: $$...$$
 * - Inline math: $...$
 * - Automatic visual formatting of common chemical formulas / ions / arrows
 *   in plain text segments (e.g., H2SO4, Fe2(SO4)3, Ca(OH)2, Fe3+, SO4^2-, ->, <->).
 */

const SafeInlineMath = ({ math }) => {
  if (!math) return null;
  return (
    <span className="math-inline">
      <InlineMath
        math={String(math)}
        renderError={() => <span className="font-mono text-rose-600">{math}</span>}
      />
    </span>
  );
};

export const SafeBlockMath = ({ math }) => {
  if (!math) return null;
  return (
    <BlockMath
      math={String(math)}
      renderError={() => <span className="font-mono text-rose-600">{math}</span>}
    />
  );
};

// Matches common chemical formulas / ions in plain Vietnamese text outside $...$
// Examples: H2O, H2SO4, Fe2O3, Ca(OH)2, Fe(NO3)3, SO4^2-, Fe^3+, NH4^+, ->, <->
const AUTO_CHEM_TOKEN_RE =
  /((?:[A-Z][a-z]?(?:\d+)?|\([A-Z][a-zA-Z0-9]*\)\d+){1,}(?:\^\d*[+-])?|<->|->)/g;

const KNOWN_ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Ag', 'Cd',
  'Sn', 'Sb', 'I', 'Xe', 'Cs', 'Ba', 'Pt', 'Au', 'Hg', 'Pb',
]);

const isLikelyChemFormula = (token) => {
  if (token === '->' || token === '<->') return true;
  // Must contain a digit, parenthesis, or charge caret to avoid touching normal words (e.g., "In", "No", "As")
  if (!/[\d()^]/.test(token)) return false;
  const clean = token.replace(/\^\d*[+-]$/, '');
  const parts = clean.match(/[A-Z][a-z]?/g);
  if (!parts || parts.length === 0) return false;
  return parts.every((el) => KNOWN_ELEMENTS.has(el));
};

const renderChemToken = (token, key) => {
  if (token === '->') return <span key={key}>→</span>;
  if (token === '<->') return <span key={key}>⇌</span>;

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
    <span key={key} className="whitespace-nowrap font-medium">
      {pieces}
      {charge && <sup className="text-[0.72em] leading-none ml-0.5">{charge}</sup>}
    </span>
  );
};

const renderPlainSegment = (segment, keyPrefix) => {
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

export const renderChemText = (text) => {
  if (text === null || text === undefined) return null;
  if (typeof text !== 'string') return text;

  // Split $$...$$ first, then $...$
  const blockParts = text.split(/\$\$([\s\S]*?)\$\$/g);
  return blockParts.map((blockPart, bIdx) => {
    if (bIdx % 2 === 1) {
      return (
        <div key={`b-${bIdx}`} className="my-2 math-block">
          <SafeBlockMath math={blockPart.trim()} />
        </div>
      );
    }

    const inlineParts = blockPart.split(/\$([^$\n]+?)\$/g);
    return inlineParts.map((part, iIdx) => {
      if (iIdx % 2 === 1) {
        return <SafeInlineMath key={`i-${bIdx}-${iIdx}`} math={part} />;
      }
      return (
        <React.Fragment key={`p-${bIdx}-${iIdx}`}>
          {renderPlainSegment(part, `p-${bIdx}-${iIdx}`)}
        </React.Fragment>
      );
    });
  });
};
