import React from 'react';
import {
  Sparkles,
  Lightbulb,
  AlertTriangle,
  Info,
  CheckCircle2,
  Quote,
  ListChecks,
  Table2,
  LayoutGrid,
} from 'lucide-react';
import { parseHighlightMarkup } from '@/features/practice/quizzes/utils/learnUtils';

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

const renderWithNewlines = (str) => {
  if (typeof str !== 'string') return str;
  return str.split('\n').map((line, idx, arr) => (
    <React.Fragment key={idx}>
      {line}
      {idx < arr.length - 1 && <br />}
    </React.Fragment>
  ));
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
                className={`inline-block px-1.5 py-0.5 mx-0.5 rounded-md border font-bold ${segTone}`}
              >
                {renderWithNewlines(seg.text)}
              </span>
            );
          }
          return (
            <span key={idx} className={seg.bold ? 'font-bold' : ''}>
              {renderWithNewlines(seg.text)}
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
            className={`inline-block px-1.5 py-0.5 mx-0.5 rounded-md border font-bold ${badgeStyle}`}
          >
            {renderWithNewlines(part.text)}
          </span>
        ) : (
          <React.Fragment key={idx}>{renderWithNewlines(part.text)}</React.Fragment>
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
          className={`rounded-xl border-l-4 border p-4 sm:p-5 shadow-xs ${
            isLightMode ? variantCfg.light : variantCfg.dark
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                isLightMode ? variantCfg.badgeLight : variantCfg.badgeDark
              }`}
            >
              <IconComp size={13} />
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
              className={`mt-2 text-xs sm:text-sm opacity-85 ${
                isLightMode ? 'text-slate-600' : 'text-slate-300'
              }`}
            >
              {block.note}
            </div>
          )}
        </div>
      );
    }

    case 'list':
      return (
        <div
          className={`rounded-xl border p-4 sm:p-5 ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200 text-slate-700'
              : 'bg-slate-900/60 border-slate-800 text-slate-200'
          }`}
        >
          {block.title && (
            <div
              className={`flex items-center gap-2 font-bold text-sm sm:text-base mb-3 ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <ListChecks size={17} className="text-indigo-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}
          <ul className="space-y-2.5 m-0 p-0 list-none">
            {(block.items || []).map((item, idx) => {
              const isObj = item && typeof item === 'object';
              return (
                <li key={idx} className="flex items-start gap-2.5 text-sm sm:text-base leading-relaxed">
                  <span
                    className={`mt-2 w-2 h-2 rounded-full shrink-0 ${
                      isLightMode ? 'bg-indigo-500' : 'bg-cyan-400'
                    }`}
                  />
                  <div className="flex-1">
                    {isObj ? (
                      <>
                        {item.lead && (
                          <strong
                            className={`mr-1.5 ${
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
              className={`px-4 py-2.5 border-b flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider ${
                isLightMode
                  ? 'bg-slate-100/90 border-slate-200 text-slate-700'
                  : 'bg-slate-800/80 border-slate-700 text-cyan-300'
              }`}
            >
              <Table2 size={15} className="shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm sm:text-base">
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
                        className="px-4 py-3 font-bold text-xs sm:text-sm uppercase tracking-wide whitespace-nowrap"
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
                            className={`px-4 py-3 align-top leading-relaxed ${
                              isLightMode ? 'text-slate-700' : 'text-slate-200'
                            }`}
                          >
                            {isObj && cell.highlight ? (
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md border font-bold ${badgeClass}`}
                              >
                                {renderWithNewlines(cellText)}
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
          className={`rounded-xl border p-4 sm:p-5 ${
            isLightMode
              ? 'bg-emerald-50/50 border-emerald-200'
              : 'bg-emerald-950/25 border-emerald-800/50'
          }`}
        >
          <div className="flex items-center gap-2 mb-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                isLightMode
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              <Quote size={12} />
              <span>{block.title || 'Ví dụ minh họa'}</span>
            </span>
          </div>

          <div className="flex flex-col gap-3">
            {items.map((ex, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-3.5 ${
                  isLightMode
                    ? 'bg-white border-emerald-200/80 shadow-2xs'
                    : 'bg-[#081229] border-emerald-800/40'
                }`}
              >
                <div
                  className={`text-base sm:text-lg font-semibold leading-relaxed ${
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
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                    {ex.translation && (
                      <span className={isLightMode ? 'text-slate-600 italic' : 'text-slate-400 italic'}>
                        → {ex.translation}
                      </span>
                    )}
                    {ex.note && (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold border ${
                          isLightMode
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        {ex.note}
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
        <div className="flex flex-col gap-3">
          {block.title && (
            <div
              className={`flex items-center gap-2 font-bold text-sm sm:text-base ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              <LayoutGrid size={17} className="text-indigo-500 shrink-0" />
              <span>
                <InlineFormattedText content={block.title} isLightMode={isLightMode} />
              </span>
            </div>
          )}
          <div className={`grid ${gridClass} gap-3.5`}>
            {items.map((card, idx) => {
              const tStyle = CARD_TONE_STYLES[card.tone] || CARD_TONE_STYLES.indigo;
              return (
                <div
                  key={idx}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 shadow-2xs ${
                    isLightMode ? tStyle.light : tStyle.dark
                  }`}
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {card.badge && (
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-extrabold tracking-wide shadow-2xs ${tStyle.badge}`}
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
                      <ul className="space-y-1.5 m-0 p-0 list-none">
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
                      className={`mt-1 px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold leading-relaxed ${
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

    default:
      return null;
  }
};

export default TheoryBlockRenderer;
