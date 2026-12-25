import React, { useState, useEffect } from 'react';
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';
import {
  Sparkles,
  Lightbulb,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  Quote,
  ListChecks,
  Table2,
  LayoutGrid,
  Scale,
  Puzzle,
  ListOrdered,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import {
  getMultipleChoiceCorrectId,
  getMultipleChoiceOptions,
  parseHighlightMarkup,
} from '@/features/practice/learning/utils/learnUtils';

const TONE_BADGE_CLASSES = {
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
  violet: {
    light: 'bg-violet-100 text-violet-800 border-violet-200',
    dark: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
  },
};

const CARD_TONE_STYLES = {
  indigo: {
    light: 'bg-indigo-50/70 border-indigo-200 text-slate-800',
    dark: 'bg-indigo-950/35 border-indigo-500/40 text-slate-100',
    badge: 'bg-indigo-600 text-white',
    dot: 'bg-indigo-500',
    exampleLight: 'bg-white/90 border-indigo-200/80',
    exampleDark: 'bg-[#08122b] border-indigo-800/60',
  },
  emerald: {
    light: 'bg-emerald-50/70 border-emerald-200 text-slate-800',
    dark: 'bg-emerald-950/35 border-emerald-500/40 text-slate-100',
    badge: 'bg-emerald-600 text-white',
    dot: 'bg-emerald-500',
    exampleLight: 'bg-white/90 border-emerald-200/80',
    exampleDark: 'bg-[#08122b] border-emerald-800/60',
  },
  amber: {
    light: 'bg-amber-50/80 border-amber-200 text-slate-800',
    dark: 'bg-amber-950/35 border-amber-500/40 text-slate-100',
    badge: 'bg-amber-500 text-white',
    dot: 'bg-amber-500',
    exampleLight: 'bg-white/90 border-amber-200/80',
    exampleDark: 'bg-[#08122b] border-amber-800/60',
  },
  rose: {
    light: 'bg-rose-50/70 border-rose-200 text-slate-800',
    dark: 'bg-rose-950/35 border-rose-500/40 text-slate-100',
    badge: 'bg-rose-600 text-white',
    dot: 'bg-rose-500',
    exampleLight: 'bg-white/90 border-rose-200/80',
    exampleDark: 'bg-[#08122b] border-rose-800/60',
  },
  sky: {
    light: 'bg-sky-50/70 border-sky-200 text-slate-800',
    dark: 'bg-sky-950/35 border-sky-500/40 text-slate-100',
    badge: 'bg-sky-600 text-white',
    dot: 'bg-sky-500',
    exampleLight: 'bg-white/90 border-sky-200/80',
    exampleDark: 'bg-[#08122b] border-sky-800/60',
  },
  violet: {
    light: 'bg-violet-50/70 border-violet-200 text-slate-800',
    dark: 'bg-violet-950/35 border-violet-500/40 text-slate-100',
    badge: 'bg-violet-600 text-white',
    dot: 'bg-violet-500',
    exampleLight: 'bg-white/90 border-violet-200/80',
    exampleDark: 'bg-[#08122b] border-violet-800/60',
  },
};

const HIGHLIGHT_VARIANTS = {
  formula: {
    icon: Sparkles,
    defaultLabel: 'Công thức',
    light: 'bg-gradient-to-r from-indigo-50 via-violet-50 to-sky-50 border-indigo-300 text-indigo-950',
    dark: 'bg-gradient-to-r from-indigo-950/80 via-violet-950/70 to-slate-900 border-indigo-500/50 text-indigo-100',
    badgeLight: 'bg-indigo-600 text-white',
    badgeDark: 'bg-indigo-500 text-white',
    contentClass: 'text-base sm:text-lg font-bold tracking-wide',
  },
  tip: {
    icon: Lightbulb,
    defaultLabel: 'Mẹo nhớ',
    light: 'bg-emerald-50/90 border-emerald-300 text-emerald-950',
    dark: 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100',
    badgeLight: 'bg-emerald-600 text-white',
    badgeDark: 'bg-emerald-500 text-slate-950',
    contentClass: 'text-sm sm:text-base font-medium',
  },
  warning: {
    icon: AlertTriangle,
    defaultLabel: 'Lưu ý quan trọng',
    light: 'bg-amber-50/95 border-amber-300 text-amber-950',
    dark: 'bg-amber-950/40 border-amber-500/40 text-amber-100',
    badgeLight: 'bg-amber-500 text-white',
    badgeDark: 'bg-amber-400 text-slate-950',
    contentClass: 'text-sm sm:text-base font-medium',
  },
  success: {
    icon: CheckCircle2,
    defaultLabel: 'Ghi nhớ',
    light: 'bg-teal-50/90 border-teal-300 text-teal-950',
    dark: 'bg-teal-950/40 border-teal-500/40 text-teal-100',
    badgeLight: 'bg-teal-600 text-white',
    badgeDark: 'bg-teal-500 text-slate-950',
    contentClass: 'text-sm sm:text-base font-medium',
  },
  info: {
    icon: Info,
    defaultLabel: 'Điểm trọng tâm',
    light: 'bg-sky-50/90 border-sky-300 text-sky-950',
    dark: 'bg-sky-950/40 border-sky-500/40 text-sky-100',
    badgeLight: 'bg-sky-600 text-white',
    badgeDark: 'bg-sky-500 text-slate-950',
    contentClass: 'text-sm sm:text-base font-medium',
  },
};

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

const SafeBlockMath = ({ math }) => {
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

const renderTextWithMath = (str) => {
  if (typeof str !== 'string' || !str.includes('$')) {
    return renderWithNewlines(str);
  }

  const blockParts = str.split(/\$\$([\s\S]*?)\$\$/g);
  return blockParts.map((blockPart, bIdx) => {
    if (bIdx % 2 === 1) {
      return <SafeBlockMath key={`bm-${bIdx}`} math={blockPart.trim()} />;
    }
    if (!blockPart.includes('$')) {
      return <React.Fragment key={`bt-${bIdx}`}>{renderWithNewlines(blockPart)}</React.Fragment>;
    }

    const pieces = [];
    let lastIndex = 0;
    let match;
    INLINE_MATH_RE.lastIndex = 0;
    let mIdx = 0;
    while ((match = INLINE_MATH_RE.exec(blockPart)) !== null) {
      if (match.index > lastIndex) {
        pieces.push(
          <React.Fragment key={`t-${bIdx}-${mIdx}`}>
            {renderWithNewlines(blockPart.slice(lastIndex, match.index))}
          </React.Fragment>
        );
      }
      pieces.push(<SafeInlineMath key={`m-${bIdx}-${mIdx}`} math={match[1]} />);
      lastIndex = INLINE_MATH_RE.lastIndex;
      mIdx += 1;
    }
    if (lastIndex < blockPart.length) {
      pieces.push(
        <React.Fragment key={`t-${bIdx}-end`}>
          {renderWithNewlines(blockPart.slice(lastIndex))}
        </React.Fragment>
      );
    }
    return <React.Fragment key={`bp-${bIdx}`}>{pieces}</React.Fragment>;
  });
};

export const InlineFormattedText = ({ content, segments, isLightMode = true, tone = 'indigo' }) => {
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
                className={`inline-block align-middle px-2 py-1 mx-0.5 my-0.5 rounded-md border font-bold leading-normal ${segTone}`}
              >
                {renderTextWithMath(seg.text)}
              </span>
            );
          }
          return (
            <span key={idx} className={seg.bold ? 'font-bold' : ''}>
              {renderTextWithMath(seg.text)}
            </span>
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
            className={`inline-block align-middle px-2 py-1 mx-0.5 my-0.5 rounded-md border font-bold leading-normal ${badgeStyle}`}
          >
            {renderTextWithMath(part.text)}
          </span>
        ) : (
          <React.Fragment key={idx}>{renderTextWithMath(part.text)}</React.Fragment>
        )
      )}
    </>
  );
};

const TheoryBlockRenderer = ({ block, isLightMode = true }) => {
  if (!block || !block.type) return null;

  switch (block.type) {
    case 'text':
      return (
        <div
          className={`text-sm sm:text-base leading-relaxed ${
            isLightMode ? 'text-slate-700' : 'text-slate-200'
          }`}
        >
          {block.title && (
            <div
              className={`font-bold text-base mb-1 ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {block.title}
            </div>
          )}
          <InlineFormattedText
            content={block.content}
            segments={block.segments}
            isLightMode={isLightMode}
            tone={block.tone || 'indigo'}
          />
        </div>
      );

    case 'highlight': {
      const variantCfg = HIGHLIGHT_VARIANTS[block.variant] || HIGHLIGHT_VARIANTS.info;
      const IconComp = variantCfg.icon;
      const label = block.label || variantCfg.defaultLabel;
      return (
        <div
          className={`rounded-xl border-l-4 border p-3 sm:p-4 shadow-xs ${
            isLightMode ? variantCfg.light : variantCfg.dark
          }`}
        >
          <div className="flex items-center gap-1.5 mb-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                isLightMode ? variantCfg.badgeLight : variantCfg.badgeDark
              }`}
            >
              <IconComp size={12} />
              <span>{label}</span>
            </span>
          </div>
          <div className={`leading-relaxed ${variantCfg.contentClass}`}>
            <InlineFormattedText
              content={block.content}
              segments={block.segments}
              isLightMode={isLightMode}
              tone={block.variant === 'warning' ? 'amber' : block.variant === 'tip' ? 'emerald' : 'indigo'}
            />
          </div>
          {block.note && (
            <div
              className={`mt-1.5 text-xs sm:text-sm leading-relaxed opacity-90 ${
                isLightMode ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              <InlineFormattedText
                content={block.note}
                isLightMode={isLightMode}
                tone={block.variant === 'warning' ? 'amber' : block.variant === 'tip' ? 'emerald' : 'indigo'}
              />
            </div>
          )}
        </div>
      );
    }

    case 'list':
      return (
        <div
          className={`rounded-xl border p-3 sm:p-4 ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200 text-slate-700'
              : 'bg-slate-900/60 border-slate-800 text-slate-200'
          }`}
        >
          {block.title && (
            <div
              className={`flex items-center gap-1.5 font-bold text-sm sm:text-base mb-2 ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <ListChecks size={15} className="text-indigo-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}
          <ul className="space-y-1.5 sm:space-y-2 m-0 p-0 list-none">
            {(block.items || []).map((item, idx) => {
              const isObj = item && typeof item === 'object';
              return (
                <li key={idx} className="flex items-start gap-2 text-[13px] sm:text-base leading-relaxed">
                  <span
                    className={`mt-2 w-1.5 h-1.5 rounded-full shrink-0 ${
                      isLightMode ? 'bg-indigo-500' : 'bg-cyan-400'
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    {isObj ? (
                      <>
                        {item.lead && (
                          <strong
                            className={`mr-1 ${
                              isLightMode ? 'text-slate-900' : 'text-white'
                            }`}
                          >
                            {item.lead}:
                          </strong>
                        )}
                        <InlineFormattedText
                          content={item.text || item.content || ''}
                          segments={item.segments}
                          isLightMode={isLightMode}
                          tone={item.tone || 'indigo'}
                        />
                      </>
                    ) : (
                      <InlineFormattedText content={String(item)} isLightMode={isLightMode} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      );

    case 'table': {
      const headers = block.headers || [];
      const rows = block.rows || [];
      return (
        <div
          className={`rounded-xl border overflow-hidden ${
            isLightMode ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/70'
          }`}
        >
          {block.title && (
            <div
              className={`px-3 py-2 border-b flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${
                isLightMode
                  ? 'bg-slate-100/90 border-slate-200 text-slate-700'
                  : 'bg-slate-800/80 border-slate-700 text-cyan-300'
              }`}
            >
              <Table2 size={14} className="shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              {headers.length > 0 && (
                <thead>
                  <tr
                    className={
                      isLightMode
                        ? 'bg-indigo-50/80 text-indigo-950 border-b border-slate-200'
                        : 'bg-indigo-950/60 text-indigo-200 border-b border-slate-800'
                    }
                  >
                    {headers.map((head, hIdx) => (
                      <th
                        key={hIdx}
                        className="px-2.5 py-2 sm:px-4 sm:py-2.5 font-bold text-[11px] sm:text-xs uppercase tracking-wide whitespace-nowrap"
                      >
                        {typeof head === 'object' ? head.text : head}
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {rows.map((row, rIdx) => {
                  const cells = Array.isArray(row) ? row : row?.cells || [];
                  const rowStripe =
                    rIdx % 2 === 1
                      ? isLightMode
                        ? 'bg-slate-50/70'
                        : 'bg-slate-900/40'
                      : '';
                  return (
                    <tr
                      key={rIdx}
                      className={`border-b last:border-b-0 ${
                        isLightMode ? 'border-slate-200/80' : 'border-slate-800/80'
                      } ${rowStripe}`}
                    >
                      {cells.map((cell, cIdx) => {
                        const isObj = cell && typeof cell === 'object';
                        const cellText = isObj ? cell.text : String(cell ?? '');
                        const tone = isObj ? cell.tone || 'indigo' : 'indigo';
                        const badgeClass =
                          (TONE_BADGE_CLASSES[tone] || TONE_BADGE_CLASSES.indigo)[
                            isLightMode ? 'light' : 'dark'
                          ];

                        return (
                          <td
                            key={cIdx}
                            className={`px-2.5 py-2 sm:px-4 sm:py-2.5 align-top leading-relaxed ${
                              isLightMode ? 'text-slate-700' : 'text-slate-200'
                            }`}
                          >
                            {isObj && cell.highlight ? (
                              <span
                                className={`inline-block align-middle px-2 py-0.5 rounded-md border font-bold leading-normal ${badgeClass}`}
                              >
                                {renderTextWithMath(cellText)}
                              </span>
                            ) : (
                              <span className={isObj && cell.bold ? 'font-bold' : ''}>
                                <InlineFormattedText
                                  content={cellText}
                                  isLightMode={isLightMode}
                                  tone={tone}
                                />
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    case 'example': {
      const items = Array.isArray(block.items)
        ? block.items
        : block.sentence
        ? [{ sentence: block.sentence, translation: block.translation, note: block.note }]
        : [];

      return (
        <div
          className={`rounded-xl border p-3 sm:p-4 ${
            isLightMode
              ? 'bg-emerald-50/50 border-emerald-200'
              : 'bg-emerald-950/25 border-emerald-800/50'
          }`}
        >
          <div className="flex items-center gap-1.5 mb-2">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                isLightMode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              <Quote size={11} />
              <span>{block.title || 'Ví dụ'}</span>
            </span>
          </div>

          <div
            className={`rounded-lg border divide-y overflow-hidden ${
              isLightMode
                ? 'bg-white border-emerald-200/80 divide-emerald-100'
                : 'bg-[#081229] border-emerald-800/40 divide-emerald-900/50'
            }`}
          >
            {items.map((ex, idx) => (
              <div key={idx} className="px-3 py-2.5 sm:p-3">
                <div
                  className={`text-sm sm:text-base font-semibold leading-relaxed ${
                    isLightMode ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  <InlineFormattedText
                    content={ex.sentence}
                    segments={ex.segments}
                    isLightMode={isLightMode}
                    tone="emerald"
                  />
                </div>
                {(ex.translation || ex.note) && (
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm leading-relaxed">
                    {ex.translation && (
                      <span className={isLightMode ? 'text-slate-600 italic' : 'text-slate-400 italic'}>
                        → <InlineFormattedText content={ex.translation} isLightMode={isLightMode} tone="emerald" />
                      </span>
                    )}
                    {ex.note && (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                          isLightMode
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        <InlineFormattedText content={ex.note} isLightMode={isLightMode} tone="amber" />
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'cards': {
      const items = Array.isArray(block.items) ? block.items : [];
      const cols = block.columns || (items.length === 2 ? 2 : items.length >= 3 ? 3 : 1);
      const gridClass =
        cols === 3
          ? 'grid-cols-1 md:grid-cols-3'
          : cols === 2
          ? 'grid-cols-1 sm:grid-cols-2'
          : 'grid-cols-1';

      return (
        <div className="flex flex-col gap-2">
          {block.title && (
            <div
              className={`flex items-center gap-1.5 font-bold text-sm sm:text-base ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <LayoutGrid size={15} className="text-indigo-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}
          <div className={`grid ${gridClass} gap-2 sm:gap-3`}>
            {items.map((card, idx) => {
              const tStyle = CARD_TONE_STYLES[card.tone] || CARD_TONE_STYLES.indigo;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 sm:p-4 flex flex-col justify-between gap-2 shadow-2xs ${
                    isLightMode ? tStyle.light : tStyle.dark
                  }`}
                >
                  <div className="flex flex-col gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {card.badge && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-xs font-extrabold tracking-wide shadow-2xs ${tStyle.badge}`}
                        >
                          {card.badge}
                        </span>
                      )}
                      {card.title && (
                        <span
                          className={`font-extrabold text-sm sm:text-base ${
                            isLightMode ? 'text-slate-900' : 'text-white'
                          }`}
                        >
                          <InlineFormattedText
                            content={card.title}
                            isLightMode={isLightMode}
                            tone={card.tone || 'indigo'}
                          />
                        </span>
                      )}
                    </div>

                    {card.subtitle && (
                      <div
                        className={`text-xs sm:text-sm ${
                          isLightMode ? 'text-slate-600' : 'text-slate-300'
                        }`}
                      >
                        <InlineFormattedText
                          content={card.subtitle}
                          isLightMode={isLightMode}
                          tone={card.tone || 'indigo'}
                        />
                      </div>
                    )}

                    {Array.isArray(card.points) && card.points.length > 0 && (
                      <ul className="space-y-1 m-0 p-0 list-none">
                        {card.points.map((pt, pIdx) => (
                          <li
                            key={pIdx}
                            className="flex items-start gap-2 text-xs sm:text-sm leading-relaxed"
                          >
                            <span
                              className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${tStyle.dot}`}
                            />
                            <span className="flex-1">
                              <InlineFormattedText
                                content={String(pt)}
                                isLightMode={isLightMode}
                                tone={card.tone || 'indigo'}
                              />
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {card.example && (
                    <div
                      className={`mt-0.5 px-2.5 py-1.5 rounded-lg border text-xs sm:text-sm font-semibold leading-relaxed ${
                        isLightMode ? tStyle.exampleLight : tStyle.exampleDark
                      }`}
                    >
                      <InlineFormattedText
                        content={card.example}
                        isLightMode={isLightMode}
                        tone={card.tone || 'indigo'}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'compare': {
      const items = Array.isArray(block.items)
        ? block.items
        : block.wrong || block.right
        ? [
            {
              wrong: block.wrong,
              right: block.right,
              wrongLabel: block.wrongLabel,
              rightLabel: block.rightLabel,
              reason: block.reason,
            },
          ]
        : [];

      return (
        <div className="flex flex-col gap-2">
          {block.title && (
            <div
              className={`flex items-center gap-1.5 font-bold text-sm sm:text-base ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <Scale size={15} className="text-rose-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:gap-2.5">
            {items.map((item, idx) => (
              <div
                key={idx}
                className={`rounded-xl border overflow-hidden ${
                  isLightMode ? 'border-slate-200 bg-white' : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                  {/* WRONG SIDE */}
                  <div
                    className={`p-2.5 sm:p-3.5 flex flex-col gap-1 ${
                      isLightMode ? 'bg-rose-50/75 text-rose-950' : 'bg-rose-950/30 text-rose-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      <XCircle size={13} className="shrink-0" />
                      <span>{item.wrongLabel || 'Sai'}</span>
                    </span>
                    <div className="text-[13px] sm:text-[15px] font-semibold leading-relaxed">
                      <InlineFormattedText
                        content={item.wrong || ''}
                        isLightMode={isLightMode}
                        tone="rose"
                      />
                    </div>
                  </div>

                  {/* RIGHT SIDE */}
                  <div
                    className={`p-2.5 sm:p-3.5 flex flex-col gap-1 ${
                      isLightMode
                        ? 'bg-emerald-50/75 text-emerald-950'
                        : 'bg-emerald-950/30 text-emerald-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={13} className="shrink-0" />
                      <span>{item.rightLabel || 'Đúng'}</span>
                    </span>
                    <div className="text-[13px] sm:text-[15px] font-semibold leading-relaxed">
                      <InlineFormattedText
                        content={item.right || ''}
                        isLightMode={isLightMode}
                        tone="emerald"
                      />
                    </div>
                  </div>
                </div>

                {item.reason && (
                  <div
                    className={`px-3 py-2 border-t text-xs sm:text-sm leading-relaxed ${
                      isLightMode
                        ? 'bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-[#070e28] border-slate-800 text-slate-300'
                    }`}
                  >
                    <strong className={isLightMode ? 'text-slate-900 mr-1' : 'text-white mr-1'}>
                      Vì sao?
                    </strong>
                    <InlineFormattedText content={item.reason} isLightMode={isLightMode} tone="indigo" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'anatomy': {
      const parts = Array.isArray(block.parts) ? block.parts : [];
      return (
        <div
          className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-2.5 ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200 text-slate-800'
              : 'bg-slate-900/60 border-slate-800 text-slate-100'
          }`}
        >
          {block.title && (
            <div
              className={`flex items-center gap-1.5 font-bold text-sm sm:text-base ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <Puzzle size={15} className="text-indigo-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-stretch gap-1.5 sm:gap-2">
            {parts.map((part, idx) => {
              const tone = part.tone || 'indigo';
              const badgeCls =
                (TONE_BADGE_CLASSES[tone] || TONE_BADGE_CLASSES.indigo)[
                  isLightMode ? 'light' : 'dark'
                ];
              const cardStyle = CARD_TONE_STYLES[tone] || CARD_TONE_STYLES.indigo;
              const isFocus = Boolean(part.highlight);

              return (
                <div
                  key={idx}
                  className={`rounded-lg border px-2.5 py-1.5 flex flex-col items-center justify-center text-center gap-0.5 min-w-[56px] ${
                    isFocus
                      ? isLightMode
                        ? `${cardStyle.light} ring-1 ring-indigo-300/70 shadow-xs`
                        : `${cardStyle.dark} ring-1 ring-cyan-400/50`
                      : isLightMode
                      ? 'bg-white border-slate-200'
                      : 'bg-[#08122b] border-slate-700/80'
                  }`}
                >
                  <span
                    className={`text-xs sm:text-sm font-extrabold leading-tight ${
                      isLightMode ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    <InlineFormattedText content={part.text} isLightMode={isLightMode} />
                  </span>
                  {part.label && (
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] sm:text-[11px] font-bold leading-tight ${badgeCls}`}
                    >
                      {part.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {block.translation && (
            <div
              className={`text-xs sm:text-sm italic leading-relaxed ${
                isLightMode ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              → <InlineFormattedText content={block.translation} isLightMode={isLightMode} />
            </div>
          )}

          {block.note && (
            <div
              className={`px-2.5 py-1.5 rounded-lg border text-xs sm:text-sm leading-relaxed ${
                isLightMode
                  ? 'bg-indigo-50/80 border-indigo-200 text-indigo-950'
                  : 'bg-indigo-950/40 border-indigo-500/40 text-indigo-100'
              }`}
            >
              <InlineFormattedText content={block.note} isLightMode={isLightMode} tone="indigo" />
            </div>
          )}
        </div>
      );
    }

    case 'steps': {
      const items = Array.isArray(block.items) ? block.items : [];
      return (
        <div
          className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-2.5 ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200 text-slate-800'
              : 'bg-slate-900/60 border-slate-800 text-slate-100'
          }`}
        >
          {block.title && (
            <div
              className={`flex items-center gap-1.5 font-bold text-sm sm:text-base ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <ListOrdered size={15} className="text-indigo-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}

          <div className="flex flex-col">
            {items.map((st, idx) => {
              const tStyle = CARD_TONE_STYLES[st.tone] || CARD_TONE_STYLES.indigo;
              const isLast = idx === items.length - 1;
              return (
                <div key={idx} className="flex items-stretch gap-2.5">
                  <div className="flex flex-col items-center shrink-0">
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs font-extrabold shadow-2xs ${tStyle.badge}`}
                    >
                      {st.step || idx + 1}
                    </span>
                    {!isLast && (
                      <div
                        className={`w-0.5 flex-1 my-1 ${
                          isLightMode ? 'bg-slate-200' : 'bg-slate-700'
                        }`}
                      />
                    )}
                  </div>
                  <div className={`flex-1 min-w-0 ${isLast ? 'pb-0' : 'pb-2.5 sm:pb-3'}`}>
                    {st.title && (
                      <div
                        className={`font-extrabold text-[13px] sm:text-base leading-snug ${
                          isLightMode ? 'text-slate-900' : 'text-white'
                        }`}
                      >
                        <InlineFormattedText
                          content={st.title}
                          isLightMode={isLightMode}
                          tone={st.tone || 'indigo'}
                        />
                      </div>
                    )}
                    {st.content && (
                      <div
                        className={`mt-0.5 text-xs sm:text-sm leading-relaxed ${
                          isLightMode ? 'text-slate-600' : 'text-slate-300'
                        }`}
                      >
                        <InlineFormattedText
                          content={st.content}
                          isLightMode={isLightMode}
                          tone={st.tone || 'indigo'}
                        />
                      </div>
                    )}
                    {st.example && (
                      <div
                        className={`mt-1 px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-semibold leading-relaxed ${
                          isLightMode
                            ? 'bg-white border-slate-200 text-slate-800'
                            : 'bg-[#08122b] border-slate-700 text-slate-100'
                        }`}
                      >
                        <InlineFormattedText
                          content={st.example}
                          isLightMode={isLightMode}
                          tone={st.tone || 'indigo'}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'quick_check':
      return <QuickCheckBlock block={block} isLightMode={isLightMode} />;

    default:
      return null;
  }
};

const QuickCheckBlock = ({ block, isLightMode = true }) => {
  const [selectedId, setSelectedId] = useState(null);

  const options = getMultipleChoiceOptions(block);
  const correctId = getMultipleChoiceCorrectId(block);

  useEffect(() => {
    setSelectedId(null);
  }, [block?.prompt, correctId]);

  const hasAnswered = selectedId !== null;
  const isCorrect = hasAnswered && String(selectedId).trim().toUpperCase() === correctId;

  return (
    <div
      className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-2 sm:gap-2.5 ${
        isLightMode
          ? 'bg-indigo-50/60 border-indigo-200 text-slate-800'
          : 'bg-indigo-950/35 border-indigo-500/40 text-slate-100'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider ${
            isLightMode ? 'bg-indigo-600 text-white' : 'bg-indigo-500 text-white'
          }`}
        >
          <HelpCircle size={12} />
          <span>{block.title || 'CHỌN NHANH'}</span>
        </span>
        {hasAnswered && (
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md border cursor-pointer ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-600'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            <RotateCcw size={11} />
            <span>Thử lại</span>
          </button>
        )}
      </div>

      {block.prompt && (
        <div
          className={`text-[13px] sm:text-[15px] font-semibold leading-relaxed ${
            isLightMode ? 'text-slate-900' : 'text-white'
          }`}
        >
          <InlineFormattedText
            content={block.prompt}
            isLightMode={isLightMode}
            tone={block.tone || 'indigo'}
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
        {options.map((opt) => {
          const optId = String(opt.id).trim().toUpperCase();
          const isPicked = selectedId === optId;
          const isRightOpt = optId === correctId;

          let btnCls = isLightMode
            ? 'bg-white border-slate-200 text-slate-800 active:bg-indigo-50'
            : 'bg-[#08122b] border-slate-700 text-slate-100 active:bg-indigo-950';

          if (hasAnswered) {
            if (isRightOpt) {
              btnCls = isLightMode
                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold'
                : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold';
            } else if (isPicked && !isRightOpt) {
              btnCls = isLightMode
                ? 'bg-rose-50 border-rose-500 text-rose-900'
                : 'bg-rose-950/60 border-rose-500 text-rose-200';
            } else {
              btnCls = isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-400'
                : 'bg-slate-900/50 border-slate-800 text-slate-500';
            }
          }

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => !hasAnswered && setSelectedId(optId)}
              className={`px-2.5 py-2 rounded-xl border text-left text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                hasAnswered ? 'cursor-default' : 'cursor-pointer'
              } ${btnCls}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-md text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                    hasAnswered && isRightOpt
                      ? 'bg-emerald-600 text-white'
                      : hasAnswered && isPicked && !isRightOpt
                      ? 'bg-rose-600 text-white'
                      : isLightMode
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {optId}
                </span>
                <span className="leading-snug">
                  <InlineFormattedText content={opt.text} isLightMode={isLightMode} />
                </span>
              </span>
              {hasAnswered && isRightOpt && <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />}
              {hasAnswered && isPicked && !isRightOpt && <XCircle size={15} className="text-rose-500 shrink-0" />}
            </button>
          );
        })}
      </div>

      {hasAnswered && (
        <div
          className={`px-2.5 py-2 rounded-lg border text-xs sm:text-sm leading-relaxed ${
            isCorrect
              ? isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/50 text-emerald-100'
              : isLightMode
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-amber-950/40 border-amber-500/50 text-amber-100'
          }`}
        >
          <strong className="mr-1">
            {isCorrect ? 'Đúng.' : 'Chưa đúng.'}
          </strong>
          {block.explanation && (
            <InlineFormattedText
              content={block.explanation}
              isLightMode={isLightMode}
              tone={isCorrect ? 'emerald' : 'amber'}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default TheoryBlockRenderer;
