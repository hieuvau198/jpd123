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

/**
 * Normalize text for flexible English grammar answer grading.
 */
export const normalizeAnswer = (
  text,
  { caseSensitive = false, expandContractions = false, stripTrailingPunct = true } = {}
) => {
  if (text === null || text === undefined) return '';
  let result = String(text)
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,?!;:])/g, '$1')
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

  const normUser = normalizeAnswer(raw, { caseSensitive });
  const normUserExp = normalizeAnswer(raw, { caseSensitive, expandContractions: true });

  return list.some((ans) => {
    const normAns = normalizeAnswer(ans, { caseSensitive });
    const normAnsExp = normalizeAnswer(ans, { caseSensitive, expandContractions: true });
    return normUser === normAns || normUserExp === normAnsExp;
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

    default:
      return false;
  }
};

/**
 * Grade any of the 5 Learn Mode question types.
 */
export const gradeLearnQuestion = (question, answer) => {
  if (!question) {
    return { isCorrect: false, detail: {} };
  }

  switch (question.type) {
    case 'multiple_choice': {
      const correctId = String(question.correct_answer || question.correct_option_id || '')
        .trim()
        .toUpperCase();
      const userId = String(answer || '').trim().toUpperCase();
      const isCorrect = Boolean(userId) && userId === correctId;
      const rightOpt = (question.options || []).find(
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
        const ok = matchesAcceptedAnswer(userVal, blank.accepted_answers, {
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
      const selectedPartId = answer?.partId || '';
      const typedCorrection = String(answer?.correction || '').trim();
      const correctPartId = question.error_part_id;
      const acceptedCorrections = Array.isArray(question.accepted_corrections)
        ? question.accepted_corrections
        : [question.correct_replacement].filter(Boolean);

      const isPartCorrect = selectedPartId === correctPartId;
      const isReplacementCorrect = matchesAcceptedAnswer(typedCorrection, acceptedCorrections, {
        caseSensitive: Boolean(question.case_sensitive),
      });
      const isCorrect = isPartCorrect && isReplacementCorrect;

      const errorPartObj = (question.sentence_parts || []).find((p) => p.id === correctPartId);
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
        matchesAcceptedAnswer(cand, acceptedList, {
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
      const isCorrect = matchesAcceptedAnswer(userSentence, acceptedList, {
        caseSensitive: false,
      });
      return {
        isCorrect,
        userSentence,
        acceptedAnswers: acceptedList,
        correctDisplay: acceptedList[0] || '',
      };
    }

    default:
      return { isCorrect: false, correctDisplay: '' };
  }
};
