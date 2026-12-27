const CONTRACTIONS_MAP = {
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "won't": 'will not',
  "can't": 'cannot',
  "couldn't": 'could not',
  "wouldn't": 'would not',
  "shouldn't": 'should not',
  "mustn't": 'must not',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "haven't": 'have not',
  "hasn't": 'has not',
  "hadn't": 'had not',
  "i'm": 'i am',
  "you're": 'you are',
  "we're": 'we are',
  "they're": 'they are',
  "i've": 'i have',
  "you've": 'you have',
  "we've": 'we have',
  "they've": 'they have',
  "i'll": 'i will',
  "you'll": 'you will',
  "he'll": 'he will',
  "she'll": 'she will',
  "we'll": 'we will',
  "they'll": 'they will',
};

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

const replaceStandaloneLowercaseLWithI = (text = '') =>
  String(text).replace(
    /(^|[\s"'(\[])l(?=$|[\s"')\].,?!;:]|[\u2018\u2019\u02BC'](?:m|ve|ll|d)\b)/g,
    '$1I'
  );

/**
 * Normalize text for flexible English grammar answer grading.
 */
export const normalizeAnswer = (
  text,
  { caseSensitive = false, expandContractions = false, stripTrailingPunct = true } = {}
) => {
  if (text === null || text === undefined) return '';
  let result = String(text)
    .replace(INVISIBLE_CHARS_RE, '')
    .replace(/[\u2018\u2019\u02BC\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,?!;:])/g, '$1')
    .replace(/,(?=\S)/g, ', ')
    .trim();

  if (!caseSensitive) {
    result = result.toLowerCase();
  }

  if (stripTrailingPunct) {
    result = result.replace(/[.?!]+$/, '').trim();
  }

  if (expandContractions) {
    Object.entries(CONTRACTIONS_MAP).forEach(([shortForm, longForm]) => {
      const regex = new RegExp(`\\b${shortForm.replace("'", "\\'")}\\b`, 'gi');
      result = result.replace(regex, longForm);
    });
    result = result.replace(/\s+/g, ' ').trim();
  }

  return result;
};

/**
 * Check if a student's string matches any accepted answer (supporting contractions & spacing).
 */
export const matchesAcceptedAnswer = (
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

  const userVariants = [raw];
  if (!caseSensitive) {
    const fixedL = replaceStandaloneLowercaseLWithI(raw);
    if (fixedL !== raw) {
      userVariants.push(fixedL);
    }
  }

  return list.some((ans) => {
    const normAns = normalizeAnswer(ans, { caseSensitive });
    const normAnsExp = normalizeAnswer(ans, { caseSensitive, expandContractions: true });
    return userVariants.some((variant) => {
      const normUser = normalizeAnswer(variant, { caseSensitive });
      const normUserExp = normalizeAnswer(variant, { caseSensitive, expandContractions: true });
      return normUser === normAns || normUserExp === normAnsExp;
    });
  });
};

/**
 * Join ordered word tokens into a clean sentence with natural punctuation spacing.
 */
export const joinWordTokens = (tokens = []) => {
  if (!Array.isArray(tokens) || tokens.length === 0) return '';
  return tokens
    .map((t) => (typeof t === 'string' ? t : t?.word || ''))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+([.,?!;:])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .trim();
};

/**
 * Parse inline highlight syntax [[highlighted text]] into structured parts.
 */
export const parseHighlightMarkup = (text = '') => {
  if (typeof text !== 'string') return [{ text: String(text ?? ''), highlight: false }];
  const normalized = text.replace(/\\n/g, '\n');
  const regex = /\[\[(.*?)\]\]/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: normalized.slice(lastIndex, match.index), highlight: false });
    }
    parts.push({ text: match[1], highlight: true });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    parts.push({ text: normalized.slice(lastIndex), highlight: false });
  }

  return parts;
};

/**
 * Shuffle an array using Fisher-Yates, avoiding identical order to original when possible.
 */
export const shuffleDistinct = (items = []) => {
  if (!Array.isArray(items) || items.length <= 1) return [...(items || [])];
  const result = [...items];
  for (let attempt = 0; attempt < 6; attempt += 1) {
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    const isSame = result.every((val, idx) => val === items[idx]);
    if (!isSame) break;
  }
  return result;
};

/**
 * Extract normalized blanks config from a fill_blank question.
 */
export const getQuestionBlanks = (question) => {
  if (Array.isArray(question?.blanks) && question.blanks.length > 0) {
    return question.blanks.map((b, idx) => ({
      id: b.id || `blank_${idx}`,
      accepted_answers: Array.isArray(b.accepted_answers)
        ? b.accepted_answers
        : [b.correct_answer].filter(Boolean),
      placeholder: b.placeholder || 'Nhập từ...',
      case_sensitive: Boolean(b.case_sensitive),
    }));
  }

  const fallbackAccepted = Array.isArray(question?.accepted_answers)
    ? question.accepted_answers
    : [question?.correct_answer].filter(Boolean);

  return [
    {
      id: 'blank_0',
      accepted_answers: fallbackAccepted,
      placeholder: question?.placeholder || 'Nhập đáp án...',
      case_sensitive: Boolean(question?.case_sensitive),
    },
  ];
};

/**
 * Extract normalized sentence items for a sentence_order question.
 */
export const getSentenceOrderItems = (question) => {
  const raw = Array.isArray(question?.sentences)
    ? question.sentences
    : Array.isArray(question?.items)
    ? question.items
    : [];

  return raw.map((item, idx) => {
    if (typeof item === 'object' && item !== null) {
      return {
        id: String(item.id ?? String.fromCharCode(97 + idx)),
        text: String(item.text ?? item.content ?? ''),
        speaker: item.speaker ? String(item.speaker) : '',
        label: item.label ? String(item.label) : '',
      };
    }
    return {
      id: String.fromCharCode(97 + idx),
      text: String(item),
      speaker: '',
      label: '',
    };
  });
};

/**
 * Normalize multiple-choice options into [{ id, text }].
 */
export const getMultipleChoiceOptions = (question) => {
  const rawOptions = Array.isArray(question?.options) ? question.options : [];
  return rawOptions.map((opt, idx) =>
    typeof opt === 'object' && opt !== null
      ? {
          id: String(opt.id ?? opt.key ?? String.fromCharCode(65 + idx)),
          text: String(opt.text ?? opt.label ?? ''),
        }
      : {
          id: String.fromCharCode(65 + idx),
          text: String(opt),
        }
  );
};

/**
 * Resolve the normalized uppercase option ID for a multiple-choice question.
 * Supports: correct_answer, correct_option_id, correct_option, correct_id,
 * correct (letter or 0-based index), and correct_index (0-based index).
 */
export const getMultipleChoiceCorrectId = (question) => {
  if (!question) return '';
  const options = getMultipleChoiceOptions(question);
  const candidates = [
    question.correct_answer,
    question.correct_option_id,
    question.correct_option,
    question.correct_id,
    question.correct,
    question.correct_index,
  ];
  const raw = candidates.find(
    (v) => v !== undefined && v !== null && String(v).trim() !== ''
  );
  if (raw === undefined) return '';

  // Handle 0-based numeric index (e.g. correct: 0 or correct_index: 2)
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    const opt = options[raw];
    return String(opt?.id ?? String.fromCharCode(65 + raw))
      .trim()
      .toUpperCase();
  }

  const str = String(raw).trim();
  const upper = str.toUpperCase();

  // Direct match against option IDs
  if (options.some((o) => String(o.id).trim().toUpperCase() === upper)) {
    return upper;
  }

  // Numeric string index fallback (e.g. "0", "1", "2")
  if (/^\d+$/.test(str)) {
    const idx = Number(str);
    if (idx >= 0 && idx < options.length) {
      return String(options[idx].id).trim().toUpperCase();
    }
  }

  // Fallback match by exact option text
  const byText = options.find((o) => o.text.trim().toLowerCase() === str.toLowerCase());
  if (byText) {
    return String(byText.id).trim().toUpperCase();
  }

  return upper;
};

/**
 * Normalize error_correction question schema across data variants
 * (sentence_parts / parts / segments, error_part_id / error_part,
 * accepted_corrections / accepted_answers / correct_replacement / correct_answer).
 */
export const getErrorCorrectionConfig = (question) => {
  const rawParts = Array.isArray(question?.sentence_parts)
    ? question.sentence_parts
    : Array.isArray(question?.parts)
    ? question.parts
    : Array.isArray(question?.segments)
    ? question.segments
    : [];

  const parts = rawParts.map((part) => {
    const id = part?.id ?? part?.part_id ?? '';
    const selectable =
      typeof part?.selectable === 'boolean' ? part.selectable : Boolean(id);
    return {
      ...part,
      id: String(id),
      text: String(part?.text ?? ''),
      selectable,
    };
  });

  const errorPartId = String(question?.error_part_id ?? question?.error_part ?? '');

  const acceptedCorrections = Array.isArray(question?.accepted_corrections)
    ? question.accepted_corrections
    : Array.isArray(question?.accepted_answers)
    ? question.accepted_answers
    : [question?.correct_replacement, question?.correct_answer].filter(Boolean);

  return { parts, errorPartId, acceptedCorrections };
};

/**
 * Extract normalized sub-questions for a reading_comprehension question.
 */
export const getReadingSubQuestions = (question) => {
  const raw = Array.isArray(question?.sub_questions)
    ? question.sub_questions
    : Array.isArray(question?.questions)
    ? question.questions
    : [];

  return raw.map((sq, idx) => {
    const options = getMultipleChoiceOptions(sq);

    return {
      id: String(sq.id ?? sq.qid ?? `sq_${idx + 1}`),
      prompt: String(sq.prompt ?? sq.question ?? ''),
      options,
      correct_answer: getMultipleChoiceCorrectId(sq),
      explanation: sq.explanation ? String(sq.explanation) : '',
    };
  });
};

/**
 * Determine whether a question currently has a submittable answer.
 */
export const canSubmitLearnQuestion = (question, answer) => {
  if (!question) return false;
  switch (question.type) {
    case 'multiple_choice':
      return Boolean(answer && String(answer).trim() !== '');

    case 'fill_blank': {
      const blanks = getQuestionBlanks(question);
      const values = Array.isArray(answer) ? answer : [];
      return blanks.every((_, idx) => String(values[idx] || '').trim().length > 0);
    }

    case 'error_correction':
      return Boolean(answer?.partId && String(answer?.correction || '').trim().length > 0);

    case 'write_sentence':
      return String(answer || '').trim().length > 0;

    case 'word_order':
      return Array.isArray(answer) && answer.length > 0;

    case 'sentence_order': {
      const items = getSentenceOrderItems(question);
      return items.length > 0 && Array.isArray(answer) && answer.length === items.length;
    }

    case 'reading_comprehension':
    case 'reading_cloze': {
      const subQuestions = getReadingSubQuestions(question);
      if (subQuestions.length === 0) return false;
      const ansMap = answer && typeof answer === 'object' ? answer : {};
      return subQuestions.every((sq) => Boolean(ansMap[sq.id] && String(ansMap[sq.id]).trim() !== ''));
    }

    default:
      return false;
  }
};

/**
 * Grade any of the 5 Learn Mode question types.
 */
export const gradeLearnQuestion = (question, answer, { customTextMatcher = null } = {}) => {
  if (!question) {
    return { isCorrect: false, detail: {} };
  }

  const checkText = (userText, acceptedList, opts = {}) => {
    if (matchesAcceptedAnswer(userText, acceptedList, opts)) return true;
    if (typeof customTextMatcher === 'function') {
      return Boolean(customTextMatcher(userText, acceptedList, opts));
    }
    return false;
  };

  switch (question.type) {
    case 'multiple_choice': {
      const options = getMultipleChoiceOptions(question);
      const correctId = getMultipleChoiceCorrectId(question);
      const userId = String(answer || '').trim().toUpperCase();
      const isCorrect = Boolean(userId) && userId === correctId;
      const rightOpt = options.find(
        (o) => String(o.id).trim().toUpperCase() === correctId
      );
      return {
        isCorrect,
        correctDisplay: rightOpt ? `${rightOpt.id}. ${rightOpt.text}` : correctId,
      };
    }

    case 'fill_blank': {
      const blanks = getQuestionBlanks(question);
      const values = Array.isArray(answer) ? answer : [];
      const blankResults = blanks.map((blank, idx) => {
        const userVal = String(values[idx] || '').trim();
        const ok = checkText(userVal, blank.accepted_answers, {
          caseSensitive: blank.case_sensitive,
        });
        return {
          isCorrect: ok,
          userValue: userVal,
          expected: blank.accepted_answers,
        };
      });
      const isCorrect = blankResults.every((r) => r.isCorrect);
      return {
        isCorrect,
        blankResults,
        correctDisplay: blanks.map((b) => b.accepted_answers[0] || '').join('  /  '),
      };
    }

    case 'error_correction': {
      const selectedPartId = String(answer?.partId || '');
      const typedCorrection = String(answer?.correction || '').trim();
      const { parts, errorPartId: correctPartId, acceptedCorrections } =
        getErrorCorrectionConfig(question);

      const isPartCorrect = Boolean(correctPartId) && selectedPartId === correctPartId;
      const isReplacementCorrect = checkText(typedCorrection, acceptedCorrections, {
        caseSensitive: Boolean(question.case_sensitive),
      });
      const isCorrect = isPartCorrect && isReplacementCorrect;

      const errorPartObj = parts.find((p) => p.id === correctPartId);
      return {
        isCorrect,
        isPartCorrect,
        isReplacementCorrect,
        errorText: errorPartObj?.text || '',
        acceptedCorrections,
        correctSentence: question.correct_sentence || '',
        correctDisplay: `${errorPartObj?.text || ''} → ${acceptedCorrections[0] || ''}`,
      };
    }

    case 'write_sentence': {
      const acceptedList = Array.isArray(question.accepted_answers)
        ? question.accepted_answers
        : [question.correct_answer].filter(Boolean);
      const prefix = String(question.prefix || '').trim();
      const suffix = String(question.suffix || '').trim();
      const rawUser = String(answer || '').trim();

      const candidates = [rawUser];
      if (prefix && !rawUser.toLowerCase().startsWith(prefix.toLowerCase())) {
        candidates.push(`${prefix} ${rawUser}${suffix ? ` ${suffix}` : ''}`.trim());
      }

      const isCorrect = candidates.some((cand) =>
        checkText(cand, acceptedList, {
          caseSensitive: Boolean(question.case_sensitive),
        })
      );

      return {
        isCorrect,
        acceptedAnswers: acceptedList,
        correctDisplay: acceptedList[0] || '',
      };
    }

    case 'word_order': {
      const acceptedList = Array.isArray(question.accepted_answers)
        ? question.accepted_answers
        : [question.correct_answer].filter(Boolean);
      const userSentence = joinWordTokens(Array.isArray(answer) ? answer : []);
      const isCorrect = checkText(userSentence, acceptedList, {
        caseSensitive: false,
      });
      return {
        isCorrect,
        userSentence,
        acceptedAnswers: acceptedList,
        correctDisplay: acceptedList[0] || '',
      };
    }

    case 'sentence_order': {
      const items = getSentenceOrderItems(question);
      const itemMap = items.reduce((acc, it) => {
        acc[it.id] = it;
        return acc;
      }, {});
      const userOrder = (Array.isArray(answer) ? answer : []).map((id) => String(id));
      const primaryCorrectOrder = Array.isArray(question.correct_order)
        ? question.correct_order.map((id) => String(id))
        : items.map((it) => it.id);

      const acceptedOrders = [primaryCorrectOrder];
      if (Array.isArray(question.accepted_orders)) {
        question.accepted_orders.forEach((entry) => {
          const arr = Array.isArray(entry)
            ? entry
            : Array.isArray(entry?.order)
            ? entry.order
            : Array.isArray(entry?.cells)
            ? entry.cells
            : null;
          if (arr && arr.length === primaryCorrectOrder.length) {
            acceptedOrders.push(arr.map((id) => String(id)));
          }
        });
      }

      const matchedOrder = acceptedOrders.find(
        (ord) =>
          ord.length === userOrder.length && ord.every((id, idx) => id === userOrder[idx])
      );
      const isCorrect = Boolean(matchedOrder);
      const targetOrder = matchedOrder || primaryCorrectOrder;
      const positionResults = userOrder.map((id, idx) => ({
        id,
        isCorrect: targetOrder[idx] === id,
        correctPosition: targetOrder.indexOf(id) + 1,
      }));

      return {
        isCorrect,
        userOrder,
        correctOrder: primaryCorrectOrder,
        positionResults,
        correctDisplay: primaryCorrectOrder
          .map((id, idx) => `${idx + 1}. ${itemMap[id]?.text || id}`)
          .join(' → '),
      };
    }

    case 'reading_comprehension':
    case 'reading_cloze': {
      const subQuestions = getReadingSubQuestions(question);
      const ansMap = answer && typeof answer === 'object' ? answer : {};
      const subResults = subQuestions.map((sq) => {
        const selectedId = String(ansMap[sq.id] || '').trim().toUpperCase();
        const isSubCorrect = Boolean(selectedId) && selectedId === sq.correct_answer;
        const rightOpt = sq.options.find(
          (o) => String(o.id).trim().toUpperCase() === sq.correct_answer
        );
        return {
          id: sq.id,
          isCorrect: isSubCorrect,
          selectedId,
          correctId: sq.correct_answer,
          correctDisplay: rightOpt ? `${rightOpt.id}. ${rightOpt.text}` : sq.correct_answer,
        };
      });

      const correctSubCount = subResults.filter((r) => r.isCorrect).length;
      const totalSubCount = subResults.length;
      const isCorrect = totalSubCount > 0 && correctSubCount === totalSubCount;

      return {
        isCorrect,
        subResults,
        correctSubCount,
        totalSubCount,
        correctDisplay: subResults
          .map((r, idx) => `Câu ${idx + 1}: ${r.correctDisplay}`)
          .join(' | '),
      };
    }

    default:
      return { isCorrect: false, correctDisplay: '' };
  }
};
