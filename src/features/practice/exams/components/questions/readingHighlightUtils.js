// Utility helpers for matching question-specific passage_hints inside reading passages
// and resolving non-overlapping highlight spans with distinct color themes.

export const HINT_COLOR_KEYS = ['sky', 'emerald', 'violet', 'rose', 'amber'];

export const HINT_COLOR_STYLES = {
  sky: {
    label: 'Xanh dương',
    light: {
      span: 'bg-sky-200/75 hover:bg-sky-200 text-slate-900 decoration-sky-500/80',
      spanActive: 'bg-sky-300/90 text-slate-950 ring-2 ring-sky-500/80 decoration-sky-700',
      badge: 'bg-sky-600 text-white',
      chip: 'bg-sky-100 border-sky-300 text-sky-800 hover:bg-sky-200',
      chipActive: 'bg-sky-600 border-sky-600 text-white',
      dockBorder: 'border-sky-300',
      dockAccent: 'border-l-sky-500 bg-sky-50/95',
      dockTitle: 'text-sky-800',
      dot: 'bg-sky-500',
    },
    dark: {
      span: 'bg-sky-500/25 hover:bg-sky-500/35 text-sky-50 decoration-sky-400/80',
      spanActive: 'bg-sky-500/45 text-white ring-2 ring-sky-400 decoration-sky-300',
      badge: 'bg-sky-400 text-slate-950',
      chip: 'bg-sky-950/80 border-sky-700 text-sky-200 hover:bg-sky-900',
      chipActive: 'bg-sky-500 border-sky-400 text-slate-950',
      dockBorder: 'border-sky-700/70',
      dockAccent: 'border-l-sky-400 bg-sky-950/70',
      dockTitle: 'text-sky-300',
      dot: 'bg-sky-400',
    },
  },
  emerald: {
    label: 'Xanh lá',
    light: {
      span: 'bg-emerald-200/75 hover:bg-emerald-200 text-slate-900 decoration-emerald-500/80',
      spanActive: 'bg-emerald-300/90 text-slate-950 ring-2 ring-emerald-500/80 decoration-emerald-700',
      badge: 'bg-emerald-600 text-white',
      chip: 'bg-emerald-100 border-emerald-300 text-emerald-800 hover:bg-emerald-200',
      chipActive: 'bg-emerald-600 border-emerald-600 text-white',
      dockBorder: 'border-emerald-300',
      dockAccent: 'border-l-emerald-500 bg-emerald-50/95',
      dockTitle: 'text-emerald-800',
      dot: 'bg-emerald-500',
    },
    dark: {
      span: 'bg-emerald-500/25 hover:bg-emerald-500/35 text-emerald-50 decoration-emerald-400/80',
      spanActive: 'bg-emerald-500/45 text-white ring-2 ring-emerald-400 decoration-emerald-300',
      badge: 'bg-emerald-400 text-slate-950',
      chip: 'bg-emerald-950/80 border-emerald-700 text-emerald-200 hover:bg-emerald-900',
      chipActive: 'bg-emerald-500 border-emerald-400 text-slate-950',
      dockBorder: 'border-emerald-700/70',
      dockAccent: 'border-l-emerald-400 bg-emerald-950/70',
      dockTitle: 'text-emerald-300',
      dot: 'bg-emerald-400',
    },
  },
  violet: {
    label: 'Tím',
    light: {
      span: 'bg-violet-200/75 hover:bg-violet-200 text-slate-900 decoration-violet-500/80',
      spanActive: 'bg-violet-300/90 text-slate-950 ring-2 ring-violet-500/80 decoration-violet-700',
      badge: 'bg-violet-600 text-white',
      chip: 'bg-violet-100 border-violet-300 text-violet-800 hover:bg-violet-200',
      chipActive: 'bg-violet-600 border-violet-600 text-white',
      dockBorder: 'border-violet-300',
      dockAccent: 'border-l-violet-500 bg-violet-50/95',
      dockTitle: 'text-violet-800',
      dot: 'bg-violet-500',
    },
    dark: {
      span: 'bg-violet-500/25 hover:bg-violet-500/35 text-violet-50 decoration-violet-400/80',
      spanActive: 'bg-violet-500/45 text-white ring-2 ring-violet-400 decoration-violet-300',
      badge: 'bg-violet-400 text-slate-950',
      chip: 'bg-violet-950/80 border-violet-700 text-violet-200 hover:bg-violet-900',
      chipActive: 'bg-violet-500 border-violet-400 text-slate-950',
      dockBorder: 'border-violet-700/70',
      dockAccent: 'border-l-violet-400 bg-violet-950/70',
      dockTitle: 'text-violet-300',
      dot: 'bg-violet-400',
    },
  },
  rose: {
    label: 'Hồng',
    light: {
      span: 'bg-rose-200/75 hover:bg-rose-200 text-slate-900 decoration-rose-500/80',
      spanActive: 'bg-rose-300/90 text-slate-950 ring-2 ring-rose-500/80 decoration-rose-700',
      badge: 'bg-rose-600 text-white',
      chip: 'bg-rose-100 border-rose-300 text-rose-800 hover:bg-rose-200',
      chipActive: 'bg-rose-600 border-rose-600 text-white',
      dockBorder: 'border-rose-300',
      dockAccent: 'border-l-rose-500 bg-rose-50/95',
      dockTitle: 'text-rose-800',
      dot: 'bg-rose-500',
    },
    dark: {
      span: 'bg-rose-500/25 hover:bg-rose-500/35 text-rose-50 decoration-rose-400/80',
      spanActive: 'bg-rose-500/45 text-white ring-2 ring-rose-400 decoration-rose-300',
      badge: 'bg-rose-400 text-slate-950',
      chip: 'bg-rose-950/80 border-rose-700 text-rose-200 hover:bg-rose-900',
      chipActive: 'bg-rose-500 border-rose-400 text-slate-950',
      dockBorder: 'border-rose-700/70',
      dockAccent: 'border-l-rose-400 bg-rose-950/70',
      dockTitle: 'text-rose-300',
      dot: 'bg-rose-400',
    },
  },
  amber: {
    label: 'Cam vàng',
    light: {
      span: 'bg-amber-300/75 hover:bg-amber-300/95 text-slate-900 decoration-amber-600/80',
      spanActive: 'bg-amber-400/80 text-slate-950 ring-2 ring-amber-600/80 decoration-amber-800',
      badge: 'bg-amber-600 text-white',
      chip: 'bg-amber-200/80 border-amber-400 text-amber-900 hover:bg-amber-300/80',
      chipActive: 'bg-amber-600 border-amber-600 text-white',
      dockBorder: 'border-amber-400',
      dockAccent: 'border-l-amber-500 bg-amber-100/90',
      dockTitle: 'text-amber-900',
      dot: 'bg-amber-500',
    },
    dark: {
      span: 'bg-amber-500/25 hover:bg-amber-500/35 text-amber-50 decoration-amber-400/80',
      spanActive: 'bg-amber-500/45 text-white ring-2 ring-amber-400 decoration-amber-300',
      badge: 'bg-amber-400 text-slate-950',
      chip: 'bg-amber-950/80 border-amber-700 text-amber-200 hover:bg-amber-900',
      chipActive: 'bg-amber-500 border-amber-400 text-slate-950',
      dockBorder: 'border-amber-700/70',
      dockAccent: 'border-l-amber-400 bg-amber-950/70',
      dockTitle: 'text-amber-300',
      dot: 'bg-amber-400',
    },
  },
};

export const getHintColorTheme = (colorKey, isLightMode = true) => {
  const safeKey = HINT_COLOR_STYLES[colorKey] ? colorKey : HINT_COLOR_KEYS[0];
  return isLightMode ? HINT_COLOR_STYLES[safeKey].light : HINT_COLOR_STYLES[safeKey].dark;
};

/**
 * Extract normalized hint objects from a question.
 * Supports `passage_hints` (canonical) as well as fallback aliases (`reading_hints`, `highlights`).
 */
export const getQuestionPassageHints = (question) => {
  if (!question) return [];
  const rawList =
    question.passage_hints || question.reading_hints || question.highlights || [];
  if (!Array.isArray(rawList) || rawList.length === 0) return [];

  return rawList
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const text = String(item.text ?? item.quote ?? item.en ?? '').trim();
      const vi = String(item.vi ?? item.translation ?? item.meaning ?? '').trim();
      if (!text || !vi) return null;

      const requestedColor =
        typeof item.color === 'string' && HINT_COLOR_STYLES[item.color]
          ? item.color
          : null;

      return {
        hintIndex: idx,
        text,
        vi,
        note: item.note ? String(item.note).trim() : '',
        color: requestedColor,
        occurrence: Number.isInteger(item.occurrence) && item.occurrence > 0 ? item.occurrence : null,
      };
    })
    .filter(Boolean);
};

/**
 * Build a searchable projection of `source` with a character-by-character index map
 * back to original string positions.
 * Optionally strips inline exam markup (`<u>`, `</u>`, `**`) and collapses whitespace.
 */
const buildSearchProjection = (source, { stripMarkup = false, lowerCase = false } = {}) => {
  const chars = [];
  const indexMap = [];
  let i = 0;
  let prevWasSpace = false;

  while (i < source.length) {
    if (stripMarkup) {
      if (source.startsWith('<u>', i)) {
        i += 3;
        continue;
      }
      if (source.startsWith('</u>', i)) {
        i += 4;
        continue;
      }
      if (source.startsWith('**', i)) {
        i += 2;
        continue;
      }
    }

    let ch = source[i];
    if (ch === '\u2018' || ch === '\u2019' || ch === '\u02BC') ch = "'";
    else if (ch === '\u201C' || ch === '\u201D') ch = '"';
    else if (ch === '\u2013' || ch === '\u2014') ch = '-';

    if (/\s/.test(ch)) {
      if (!prevWasSpace) {
        chars.push(' ');
        indexMap.push(i);
        prevWasSpace = true;
      }
      i += 1;
      continue;
    }

    prevWasSpace = false;
    chars.push(lowerCase ? ch.toLowerCase() : ch);
    indexMap.push(i);
    i += 1;
  }

  return {
    text: chars.join(''),
    indexMap,
  };
};

const normalizeNeedle = (needle, { stripMarkup = false, lowerCase = false } = {}) =>
  buildSearchProjection(needle, { stripMarkup, lowerCase }).text.trim();

const findNthOccurrence = (haystack, needle, occurrence, searchFrom = 0) => {
  if (!needle) return -1;
  if (occurrence && occurrence > 0) {
    let pos = -1;
    let from = 0;
    for (let k = 0; k < occurrence; k += 1) {
      pos = haystack.indexOf(needle, from);
      if (pos === -1) return -1;
      from = pos + needle.length;
    }
    return pos;
  }

  const forward = haystack.indexOf(needle, searchFrom);
  if (forward !== -1) return forward;
  return haystack.indexOf(needle, 0);
};

/**
 * Expand boundaries outward when a markup-stripped match sits tightly inside `<u>...</u>` or `**...**`
 * so `renderRichText` inside the highlight receives balanced tags.
 */
const snapToBalancedMarkup = (source, start, end) => {
  let s = start;
  let e = end;

  if (s >= 3 && source.slice(s - 3, s) === '<u>' && source.slice(e, e + 4) === '</u>') {
    s -= 3;
    e += 4;
  } else if (s >= 2 && source.slice(s - 2, s) === '**' && source.slice(e, e + 2) === '**') {
    s -= 2;
    e += 2;
  }

  return [s, e];
};

const findHintSpanInPassage = (passageText, hint, projections, searchFromOrig) => {
  const needle = hint.text;

  // 1. Fast exact match
  const exactIdx = findNthOccurrence(passageText, needle, hint.occurrence, searchFromOrig);
  if (exactIdx !== -1) {
    return [exactIdx, exactIdx + needle.length];
  }

  // 2. Normalized whitespace/punctuation match, then markup-stripped, then case-insensitive
  const passes = [
    { proj: projections.norm, opts: { stripMarkup: false, lowerCase: false } },
    { proj: projections.stripped, opts: { stripMarkup: true, lowerCase: false } },
    { proj: projections.strippedLower, opts: { stripMarkup: true, lowerCase: true } },
  ];

  for (const { proj, opts } of passes) {
    const normNeedle = normalizeNeedle(needle, opts);
    if (!normNeedle) continue;

    // Map original searchFromOrig into projection space
    let projSearchFrom = 0;
    if (searchFromOrig > 0) {
      const idxInProj = proj.indexMap.findIndex((origPos) => origPos >= searchFromOrig);
      projSearchFrom = idxInProj === -1 ? 0 : idxInProj;
    }

    const foundProjIdx = findNthOccurrence(
      proj.text,
      normNeedle,
      hint.occurrence,
      projSearchFrom
    );
    if (foundProjIdx === -1) continue;

    const origStart = proj.indexMap[foundProjIdx];
    const lastCharProjIdx = foundProjIdx + normNeedle.length - 1;
    const origEnd = (proj.indexMap[lastCharProjIdx] ?? passageText.length - 1) + 1;

    return opts.stripMarkup
      ? snapToBalancedMarkup(passageText, origStart, origEnd)
      : [origStart, origEnd];
  }

  return null;
};

/**
 * Resolve all question hints to non-overlapping character ranges and ordered text segments.
 * Returns { hints: resolvedHints[], segments: Segment[] }
 */
export const resolvePassageHighlights = (passageText = '', rawHints = []) => {
  const text = String(passageText || '');
  if (!text || !Array.isArray(rawHints) || rawHints.length === 0) {
    return {
      hints: [],
      segments: text ? [{ type: 'plain', start: 0, end: text.length, text }] : [],
    };
  }

  const projections = {
    norm: buildSearchProjection(text, { stripMarkup: false, lowerCase: false }),
    stripped: buildSearchProjection(text, { stripMarkup: true, lowerCase: false }),
    strippedLower: buildSearchProjection(text, { stripMarkup: true, lowerCase: true }),
  };

  const matched = [];
  let cursor = 0;

  rawHints.forEach((hint) => {
    const span = findHintSpanInPassage(text, hint, projections, cursor);
    if (span && span[1] > span[0]) {
      matched.push({
        ...hint,
        start: span[0],
        end: span[1],
      });
      cursor = span[1];
    }
  });

  if (matched.length === 0) {
    return {
      hints: [],
      segments: [{ type: 'plain', start: 0, end: text.length, text }],
    };
  }

  // Sort by passage order and eliminate any accidental overlaps
  matched.sort((a, b) => a.start - b.start || a.hintIndex - b.hintIndex);

  const cleanMatches = [];
  let lastEnd = 0;
  matched.forEach((m) => {
    const start = Math.max(m.start, lastEnd);
    if (start >= m.end) return;
    cleanMatches.push({ ...m, start, displayOrder: cleanMatches.length });
    lastEnd = m.end;
  });

  // Assign display numbers in passage reading order while keeping distinct colors
  const resolvedHints = cleanMatches.map((m, idx) => ({
    ...m,
    displayIndex: idx,
    color: m.color || HINT_COLOR_KEYS[idx % HINT_COLOR_KEYS.length],
  }));

  // Build flat segment list covering [0, text.length)
  const segments = [];
  let pos = 0;
  resolvedHints.forEach((hint) => {
    if (hint.start > pos) {
      segments.push({
        type: 'plain',
        start: pos,
        end: hint.start,
        text: text.slice(pos, hint.start),
      });
    }
    segments.push({
      type: 'hint',
      start: hint.start,
      end: hint.end,
      text: text.slice(hint.start, hint.end),
      displayIndex: hint.displayIndex,
      color: hint.color,
      vi: hint.vi,
      note: hint.note,
    });
    pos = hint.end;
  });

  if (pos < text.length) {
    segments.push({
      type: 'plain',
      start: pos,
      end: text.length,
      text: text.slice(pos),
    });
  }

  return { hints: resolvedHints, segments: rebalanceSegmentMarkup(text, segments) };
};

/**
 * If a passage contains `<u>...</u>` or `**...**` that spans across a highlight boundary
 * (for example, an underlined sentence split into two differently colored hint segments),
 * strip the orphaned delimiter tokens at the boundaries and wrap each covered segment slice
 * in balanced `<u>...</u>` or `**...**` so `renderRichText` never prints literal tags.
 */
const rebalanceSegmentMarkup = (source, segments) => {
  if (!source || segments.length <= 1) return segments;

  const tagRegex = /(<u>[\s\S]*?<\/u>|\*\*[\s\S]*?\*\*)/g;
  const spans = [];
  let m;
  while ((m = tagRegex.exec(source)) !== null) {
    const raw = m[0];
    const isUnderline = raw.startsWith('<u>');
    const open = isUnderline ? '<u>' : '**';
    const close = isUnderline ? '</u>' : '**';
    spans.push({
      open,
      close,
      start: m.index,
      end: m.index + raw.length,
      innerStart: m.index + open.length,
      innerEnd: m.index + raw.length - close.length,
    });
  }

  if (spans.length === 0) return segments;

  // Keep only spans that actually cross at least one segment boundary
  const crossingSpans = spans.filter((sp) =>
    segments.some(
      (seg) =>
        (seg.start > sp.start && seg.start < sp.end) ||
        (seg.end > sp.start && seg.end < sp.end)
    )
  );
  if (crossingSpans.length === 0) return segments;

  return segments.map((seg) => {
    let segText = '';
    let cursor = seg.start;

    for (const sp of crossingSpans) {
      if (sp.end <= cursor) continue;
      if (sp.start >= seg.end) break;

      // Text before this crossing span
      if (sp.start > cursor) {
        segText += source.slice(cursor, Math.min(sp.start, seg.end));
      }

      // Inner content overlapping [seg.start, seg.end)
      const overlapStart = Math.max(seg.start, sp.innerStart);
      const overlapEnd = Math.min(seg.end, sp.innerEnd);
      if (overlapEnd > overlapStart) {
        const innerSlice = source.slice(overlapStart, overlapEnd);
        if (innerSlice.trim()) {
          segText += `${sp.open}${innerSlice}${sp.close}`;
        } else {
          segText += innerSlice;
        }
      }

      cursor = Math.max(cursor, Math.min(sp.end, seg.end));
    }

    if (cursor < seg.end) {
      segText += source.slice(cursor, seg.end);
    }

    return { ...seg, text: segText };
  });
};

/**
 * Slice flat passage segments into paragraph buckets split on `\n\s*\n`
 * (used by reading_comprehension so `<p>` spacing is preserved cleanly).
 */
export const splitSegmentsIntoParagraphs = (passageText = '', segments = []) => {
  const text = String(passageText || '');
  if (!text) return [];

  const paragraphBounds = [];
  const sepRegex = /\n\s*\n/g;
  let lastStart = 0;
  let match;

  while ((match = sepRegex.exec(text)) !== null) {
    paragraphBounds.push([lastStart, match.index]);
    lastStart = match.index + match[0].length;
  }
  paragraphBounds.push([lastStart, text.length]);

  return paragraphBounds
    .map(([pStart, pEnd]) => {
      const paraSegs = [];
      segments.forEach((seg) => {
        if (seg.end <= pStart || seg.start >= pEnd) return;
        const s = Math.max(seg.start, pStart);
        const e = Math.min(seg.end, pEnd);
        if (e <= s) return;
        paraSegs.push({
          ...seg,
          start: s,
          end: e,
          text: s === seg.start && e === seg.end ? seg.text : text.slice(s, e),
          isContinuation: seg.type === 'hint' && s > seg.start,
        });
      });
      return rebalanceSegmentMarkup(text, paraSegs);
    })
    .filter((paraSegs) => paraSegs.length > 0);
};
