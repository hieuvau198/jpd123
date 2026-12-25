// Utility helpers for progressive scaffolding hints across all 7 exam question types
// in ExamPracticeSession (strictly practice mode only — never used in timed ExamSession).

import { normalizeAnswerText } from '../examUtils';

/**
 * Simple deterministic string hash so algorithmic hints (like 50/50 elimination)
 * stay consistent across re-renders for the same question.
 */
const hashString = (str = '') => {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
};

/**
 * Deterministically pick `count` wrong option IDs to eliminate (e.g., 50/50 hint).
 */
export const computeEliminatedOptionIds = (question, count = 2) => {
  if (!question) return [];
  const correctId = String(question.correct_answer || question.correct_option_id || '')
    .trim()
    .toUpperCase();

  let optionIds = [];
  if (Array.isArray(question.options) && question.options.length > 0) {
    optionIds = question.options.map((o) => String(o.id || '').trim());
  } else if (question.segments && typeof question.segments === 'object') {
    optionIds = Object.keys(question.segments);
  } else if (typeof question.prompt === 'string') {
    const matches = question.prompt.match(/\[([A-D]):/g) || [];
    optionIds = matches.map((m) => m.slice(1, 2));
  }

  const wrongIds = optionIds.filter((id) => id.toUpperCase() !== correctId);
  if (wrongIds.length <= 1) return [];

  const maxEliminate = Math.min(count, wrongIds.length - 1);
  const seed = hashString(question.id || question.prompt || 'q');
  const pool = [...wrongIds];
  const picked = [];
  let cursor = seed;

  while (picked.length < maxEliminate && pool.length > 0) {
    const idx = cursor % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
    cursor = Math.floor(cursor / 7) + 13;
  }

  return picked;
};

/**
 * Build a masked letter hint for fill_blank (e.g., "unaffordable" -> "u _ _ _ _ _ _ _ _ _ _ e (12 chữ cái)").
 */
export const buildFillBlankLetterMask = (question) => {
  const canonical = String(
    (Array.isArray(question?.accepted_answers) && question.accepted_answers[0]) ||
      question?.correct_answer ||
      ''
  ).trim();
  if (!canonical) return '';

  const words = canonical.split(/\s+/);
  const maskedWords = words.map((word) => {
    const clean = word.replace(/[^a-zA-Z0-9'-]/g, '');
    if (clean.length <= 2) {
      return `${word[0]}${'_'.repeat(Math.max(0, word.length - 1))}`;
    }
    const chars = Array.from(word);
    return chars
      .map((ch, idx) => {
        if (idx === 0 || idx === chars.length - 1 || ch === '-' || ch === "'") return ch;
        return '_';
      })
      .join(' ');
  });

  const letterCount = canonical.replace(/\s+/g, '').length;
  return `${maskedWords.join('   ')} (${letterCount} ký tự)`;
};

/**
 * Extract the target words the student needs to type for sentence_rewrite
 * (stripping question.prefix and trailing question.suffix if present).
 */
export const getRewriteTargetWords = (question) => {
  const canonical = String(
    (Array.isArray(question?.accepted_answers) && question.accepted_answers[0]) ||
      question?.correct_answer ||
      ''
  ).trim();
  if (!canonical) return [];

  let remainder = canonical;
  const prefix = String(question?.prefix || '').trim();
  if (prefix) {
    const lowerCanon = remainder.toLowerCase();
    const lowerPrefix = prefix.toLowerCase();
    if (lowerCanon.startsWith(lowerPrefix)) {
      remainder = remainder.slice(prefix.length).trim();
    }
  }

  const suffix = String(question?.suffix || '').trim();
  if (suffix && remainder.endsWith(suffix)) {
    remainder = remainder.slice(0, -suffix.length).trim();
  }

  return remainder.split(/\s+/).filter(Boolean);
};

/**
 * Compute the next expected word for sentence_reorder (mode: "words") given currently selected tokens.
 */
export const getNextReorderWordHint = (question, selectedTokens = []) => {
  const canonical = String(
    (Array.isArray(question?.accepted_answers) && question.accepted_answers[0]) ||
      question?.correct_answer ||
      ''
  ).trim();
  if (!canonical) return null;

  const rawWords = Array.isArray(question?.words) ? question.words : [];
  if (rawWords.length === 0) return null;

  const selectedWords = (Array.isArray(selectedTokens) ? selectedTokens : []).map((t) =>
    typeof t === 'string' ? t : t?.word || ''
  );

  // Build ordered target chunks greedily matching `rawWords` against `canonical`
  let remaining = canonical;
  const remainingPool = [...rawWords];
  const orderedChunks = [];

  while (remainingPool.length > 0 && remaining.length > 0) {
    const trimmed = remaining.trimStart();
    // Prefer longest matching chunk at start of remaining canonical string
    let bestIdx = -1;
    let bestLen = -1;
    for (let i = 0; i < remainingPool.length; i += 1) {
      const w = String(remainingPool[i] || '');
      if (!w) continue;
      if (trimmed.toLowerCase().startsWith(w.toLowerCase()) && w.length > bestLen) {
        bestIdx = i;
        bestLen = w.length;
      }
    }
    if (bestIdx === -1) break;
    const chosen = remainingPool.splice(bestIdx, 1)[0];
    orderedChunks.push(chosen);
    remaining = trimmed.slice(chosen.length);
  }

  if (orderedChunks.length === 0) return null;

  // Find first position where student's selection diverges or stops
  let matchIdx = 0;
  while (
    matchIdx < selectedWords.length &&
    matchIdx < orderedChunks.length &&
    normalizeAnswerText(selectedWords[matchIdx]) === normalizeAnswerText(orderedChunks[matchIdx])
  ) {
    matchIdx += 1;
  }

  if (matchIdx >= orderedChunks.length) return null;
  return {
    position: matchIdx + 1,
    word: orderedChunks[matchIdx],
    hasMismatchBefore: matchIdx < selectedWords.length,
  };
};

/**
 * Check whether a question has authored Vietnamese translation fields for prompt or options.
 */
export const hasMcqTranslations = (question) => {
  if (!question) return false;
  if (String(question.prompt_vi || '').trim()) return true;
  if (Array.isArray(question.options)) {
    return question.options.some((opt) => Boolean(String(opt?.vi || '').trim()));
  }
  return false;
};

/**
 * Build the ordered progressive Hint Ladder steps for any exam question type.
 * Each step is revealed one at a time when the student clicks "Gợi ý".
 */
export const buildQuestionHintSteps = (question, resolvedType) => {
  if (!question) return [];
  const steps = [];

  // 1. Authored progressive Vietnamese hints (`question.hints: string[]`)
  const authoredHints = Array.isArray(question.hints)
    ? question.hints.map((h) => String(h || '').trim()).filter(Boolean)
    : [];

  authoredHints.forEach((text, idx) => {
    steps.push({
      id: `authored_${idx}`,
      kind: 'text',
      title: authoredHints.length > 1 ? `Gợi ý ${idx + 1}` : 'Gợi ý cách làm',
      text,
    });
  });

  // 2. Type-specific interactive scaffolding steps
  if (resolvedType === 'sentence_reorder') {
    if (question.mode === 'sentences') {
      const hasClueWords =
        Array.isArray(question.items) &&
        question.items.some((it) => Array.isArray(it?.clue_words) && it.clue_words.length > 0);

      if (hasClueWords) {
        steps.push({
          id: 'discourse_clues',
          kind: 'discourse_clues',
          title: 'Từ khóa móc nối',
          text: 'Các từ nối và đại từ quy chiếu đã được tô sáng ngay trên từng câu — hãy ghép các cặp có từ móc nối với nhau.',
        });
      }

      if (Array.isArray(question.correct_order) && question.correct_order.length > 0) {
        const firstId = question.correct_order[0];
        steps.push({
          id: 'anchor_first',
          kind: 'anchor_first',
          title: 'Gợi ý câu mở đầu',
          firstId,
          text: `Câu mở đầu đúng là câu **(${firstId})**. Hãy dựa vào câu này để sắp xếp tiếp các câu còn lại.`,
        });
      }
    } else {
      steps.push({
        id: 'word_next',
        kind: 'word_next',
        title: 'Gợi ý từ tiếp theo',
        text: 'Bấm nút bên dưới để xem từ/cụm từ đúng kế tiếp cần đặt.',
      });
    }
    return steps;
  }

  if (resolvedType === 'find_error') {
    const eliminated = computeEliminatedOptionIds(question, 2);
    if (eliminated.length > 0) {
      steps.push({
        id: 'eliminate_error',
        kind: 'eliminate',
        title: 'Thu hẹp 50/50',
        eliminatedIds: eliminated,
        text: `Đã loại bỏ 2 cụm đúng ngữ pháp (**${eliminated.join('**, **')}**). Hãy kiểm tra kỹ 2 cụm còn lại!`,
      });
    }
    return steps;
  }

  if (resolvedType === 'fill_blank') {
    if (Array.isArray(question.word_family) && question.word_family.length > 0) {
      steps.push({
        id: 'word_family',
        kind: 'word_family',
        title: 'Họ từ (Word Family)',
        items: question.word_family,
        text: 'Chọn đúng từ loại phù hợp với vị trí chỗ trống:',
      });
    }
    const mask = buildFillBlankLetterMask(question);
    if (mask) {
      steps.push({
        id: 'letter_mask',
        kind: 'letter_mask',
        title: 'Gợi ý chữ cái & độ dài',
        mask,
        text: `Khung từ cần điền: **${mask}**`,
      });
    }
    return steps;
  }

  if (resolvedType === 'sentence_rewrite') {
    if (String(question.skeleton || '').trim()) {
      steps.push({
        id: 'skeleton',
        kind: 'skeleton',
        title: 'Khung cấu trúc câu',
        skeleton: String(question.skeleton).trim(),
        text: String(question.skeleton).trim(),
      });
    }
    const targetWords = getRewriteTargetWords(question);
    if (targetWords.length > 0) {
      steps.push({
        id: 'rewrite_words',
        kind: 'rewrite_words',
        title: 'Gợi ý từng từ (+1 từ)',
        targetWords,
        text: 'Nếu vẫn bí, bấm **+1 từ** để mở dần từng từ tiếp theo của đáp án chuẩn.',
      });
    }
    return steps;
  }

  // multiple_choice / reading_cloze / reading_comprehension
  const eliminated = computeEliminatedOptionIds(question, 2);
  if (eliminated.length > 0) {
    steps.push({
      id: 'eliminate_mcq',
      kind: 'eliminate',
      title: 'Loại bớt 2 đáp án sai (50/50)',
      eliminatedIds: eliminated,
      text: `Đã loại trừ 2 phương án sai (**${eliminated.join('**, **')}**). Hãy so sánh kỹ 2 phương án còn lại!`,
    });
  }

  return steps;
};

/**
 * Split a sentence into plain and highlighted segments for `clue_words`
 * inside SentenceReorderQuestion (mode: "sentences").
 */
export const splitTextByClueWords = (text = '', clueWords = []) => {
  const source = String(text || '');
  if (!source || !Array.isArray(clueWords) || clueWords.length === 0) {
    return [{ text: source, isClue: false }];
  }

  const cleaned = clueWords
    .map((w) => String(w || '').trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);

  if (cleaned.length === 0) return [{ text: source, isClue: false }];

  const escaped = cleaned.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');

  const parts = [];
  let lastIdx = 0;
  let match;

  while ((match = regex.exec(source)) !== null) {
    const start = match.index;
    const end = start + match[0].length;

    // Enforce word boundaries on alphanumeric edges so short clues like "it" don't match inside "city"
    const beforeChar = start > 0 ? source[start - 1] : '';
    const afterChar = end < source.length ? source[end] : '';
    const firstChar = match[0][0];
    const lastChar = match[0][match[0].length - 1];

    const leftOk = !/[a-zA-Z0-9]/.test(firstChar) || !/[a-zA-Z0-9]/.test(beforeChar);
    const rightOk = !/[a-zA-Z0-9]/.test(lastChar) || !/[a-zA-Z0-9]/.test(afterChar);

    if (!leftOk || !rightOk) continue;

    if (start > lastIdx) {
      parts.push({ text: source.slice(lastIdx, start), isClue: false });
    }
    parts.push({ text: match[0], isClue: true });
    lastIdx = end;
  }

  if (lastIdx < source.length) {
    parts.push({ text: source.slice(lastIdx), isClue: false });
  }

  return parts.length > 0 ? parts : [{ text: source, isClue: false }];
};
