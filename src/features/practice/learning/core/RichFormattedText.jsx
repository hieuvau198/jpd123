import React from 'react';
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';
import { parseHighlightMarkup } from '@/features/practice/learning/utils/learnUtils';
import { useSubjectModule } from './SubjectContext';

export const TONE_BADGE_CLASSES = {
  indigo: {
    light: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    dark: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40',
  },
  emerald: {
    light: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    dark: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  },
  amber: {
    light: 'bg-amber-100 text-amber-900 border-amber-300',
    dark: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  },
  rose: {
    light: 'bg-rose-100 text-rose-800 border-rose-200',
    dark: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  },
  sky: {
    light: 'bg-sky-100 text-sky-800 border-sky-200',
    dark: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  },
  cyan: {
    light: 'bg-cyan-100 text-cyan-800 border-cyan-200',
    dark: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  },
  violet: {
    light: 'bg-violet-100 text-violet-800 border-violet-200',
    dark: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
  },
};

export const SafeInlineMath = ({ math }) => {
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
    <div className="my-1.5 math-block">
      <BlockMath
        math={String(math)}
        renderError={() => <span className="font-mono text-rose-600">{math}</span>}
      />
    </div>
  );
};

const renderWithNewlines = (str) => {
  if (typeof str !== 'string') return str;
  return str.split('\n').map((line, idx, arr) => (
    <React.Fragment key={idx}>
      {line}
      {idx < arr.length - 1 && <br />}
    </React.Fragment>
  ));
};

// Matches inline math $...$ without matching currency like "$50" or "$50 to $100"
const INLINE_MATH_RE = /\$([^\s$][^$\n]*?[^\s$]|[^\s$])\$/g;

export const renderTextWithMath = (str, formatPlainSegment = null, keyPrefix = 'txt') => {
  const renderPlain = (seg, k) =>
    formatPlainSegment ? formatPlainSegment(seg, k) : renderWithNewlines(seg);

  if (typeof str !== 'string') return str;
  if (!str.includes('$')) {
    return renderPlain(str, keyPrefix);
  }

  const blockParts = str.split(/\$\$([\s\S]*?)\$\$/g);
  return blockParts.map((blockPart, bIdx) => {
    if (bIdx % 2 === 1) {
      return <SafeBlockMath key={`${keyPrefix}-bm-${bIdx}`} math={blockPart.trim()} />;
    }
    if (!blockPart.includes('$')) {
      return (
        <React.Fragment key={`${keyPrefix}-bt-${bIdx}`}>
          {renderPlain(blockPart, `${keyPrefix}-bt-${bIdx}`)}
        </React.Fragment>
      );
    }

    const pieces = [];
    let lastIndex = 0;
    let match;
    INLINE_MATH_RE.lastIndex = 0;
    let mIdx = 0;
    while ((match = INLINE_MATH_RE.exec(blockPart)) !== null) {
      if (match.index > lastIndex) {
        pieces.push(
          <React.Fragment key={`${keyPrefix}-t-${bIdx}-${mIdx}`}>
            {renderPlain(blockPart.slice(lastIndex, match.index), `${keyPrefix}-t-${bIdx}-${mIdx}`)}
          </React.Fragment>
        );
      }
      pieces.push(<SafeInlineMath key={`${keyPrefix}-m-${bIdx}-${mIdx}`} math={match[1]} />);
      lastIndex = INLINE_MATH_RE.lastIndex;
      mIdx += 1;
    }
    if (lastIndex < blockPart.length) {
      pieces.push(
        <React.Fragment key={`${keyPrefix}-t-${bIdx}-end`}>
          {renderPlain(blockPart.slice(lastIndex), `${keyPrefix}-t-${bIdx}-end`)}
        </React.Fragment>
      );
    }
    return <React.Fragment key={`${keyPrefix}-bp-${bIdx}`}>{pieces}</React.Fragment>;
  });
};

/**
 * Subject-aware rich text renderer supporting:
 * - [[highlighted chips]] and multi-tone `segments`
 * - KaTeX inline $...$ and block $$...$$ math
 * - Active subjectModule.formatPlainSegment (e.g., auto H2SO4/Fe3+/->/⇌ in Chemistry)
 */
export const RichFormattedText = ({
  content,
  segments,
  isLightMode = true,
  tone = 'indigo',
}) => {
  const { subjectModule } = useSubjectModule();
  const formatPlainSegment = subjectModule?.formatPlainSegment || null;

  const badgeStyle =
    (TONE_BADGE_CLASSES[tone] || TONE_BADGE_CLASSES.indigo)[isLightMode ? 'light' : 'dark'];

  if (Array.isArray(segments) && segments.length > 0) {
    return (
      <>
        {segments.map((seg, idx) => {
          const segTone =
            (TONE_BADGE_CLASSES[seg.tone || tone] || TONE_BADGE_CLASSES.indigo)[
              isLightMode ? 'light' : 'dark'
            ];
          if (seg.highlight) {
            return (
              <span
                key={idx}
                className={`inline-block align-middle px-2 py-0.5 mx-0.5 my-0.5 rounded-md border font-bold leading-normal ${segTone}`}
              >
                {renderTextWithMath(seg.text, formatPlainSegment, `seg-${idx}`)}
              </span>
            );
          }
          return (
            <React.Fragment key={idx}>
              {renderTextWithMath(seg.text, formatPlainSegment, `seg-${idx}`)}
            </React.Fragment>
          );
        })}
      </>
    );
  }

  const parts = parseHighlightMarkup(content || '');
  return (
    <>
      {parts.map((part, idx) =>
        part.highlight ? (
          <span
            key={idx}
            className={`inline-block align-middle px-2 py-0.5 mx-0.5 my-0.5 rounded-md border font-bold leading-normal ${badgeStyle}`}
          >
            {renderTextWithMath(part.text, formatPlainSegment, `hl-${idx}`)}
          </span>
        ) : (
          <React.Fragment key={idx}>
            {renderTextWithMath(part.text, formatPlainSegment, `pl-${idx}`)}
          </React.Fragment>
        )
      )}
    </>
  );
};

export default RichFormattedText;
