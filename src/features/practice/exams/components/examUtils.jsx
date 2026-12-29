// src/components/exam/examUtils.js
import React from 'react';
import 'katex/dist/katex.min.css';
import { BlockMath, InlineMath } from 'react-katex';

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
  "it'll": 'it will',
  "that'll": 'that will',
  "there'll": 'there will',
  "we'll": 'we will',
  "they'll": 'they will',
};

const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

/**
 * In sans-serif mobile fonts (e.g. Roboto), lowercase "l" and uppercase "I" are
 * nearly indistinguishable, so students often type "I wish l had..." by mistake.
 * Replace standalone lowercase "l" (or l'm / l've / l'll / l'd) with "I" as a fallback.
 */
const replaceStandaloneLowercaseLWithI = (text = '') =>
  String(text).replace(
    /(^|[\s"'(\[])l(?=$|[\s"')\].,?!;:]|[\u2018\u2019\u02BC'](?:m|ve|ll|d)\b)/g,
    '$1I'
  );

/**
 * Normalize text for flexible comparison (fill-in-the-blank, sentence rewrite, reorder).
 */
export const normalizeAnswerText = (
  text,
  { caseSensitive = false, expandContractions = false, ignoreCommas = false } = {}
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

  if (ignoreCommas) {
    result = result.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
  }

  if (!caseSensitive) {
    result = result.toLowerCase();
  }

  // Strip trailing punctuation for forgiving sentence comparison
  result = result.replace(/[.?!]+$/, '').trim();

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
 * Join ordered word tokens into a readable sentence with clean punctuation spacing.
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
 * Parse [A:text] error segments from a find_error prompt.
 * Returns { parts: [{ type: 'text' | 'segment', label?, content }], segmentsMap: { A: '...', ... } }
 */
export const parseErrorPrompt = (prompt = '') => {
  const regex = /\[([A-D]):([^\]]+)\]/g;
  const parts = [];
  const segmentsMap = {};
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(prompt)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: prompt.slice(lastIndex, match.index) });
    }
    const label = match[1];
    const content = match[2];
    segmentsMap[label] = content;
    parts.push({ type: 'segment', label, content });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < prompt.length) {
    parts.push({ type: 'text', content: prompt.slice(lastIndex) });
  }

  return { parts, segmentsMap };
};

const SafeExamInlineMath = ({ math }) => {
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

const SafeExamBlockMath = ({ math }) => {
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

const EXAM_INLINE_MATH_RE = /\$([^\s$][^$\n]*?[^\s$]|[^\s$])\$/g;

const renderPlainOrMath = (str, keyPrefix) => {
  if (typeof str !== 'string' || !str.includes('$')) {
    return str;
  }
  const pieces = [];
  let lastIndex = 0;
  let match;
  EXAM_INLINE_MATH_RE.lastIndex = 0;
  let mIdx = 0;
  while ((match = EXAM_INLINE_MATH_RE.exec(str)) !== null) {
    if (match.index > lastIndex) {
      pieces.push(
        <React.Fragment key={`${keyPrefix}-t${mIdx}`}>
          {str.slice(lastIndex, match.index)}
        </React.Fragment>
      );
    }
    pieces.push(<SafeExamInlineMath key={`${keyPrefix}-m${mIdx}`} math={match[1]} />);
    lastIndex = EXAM_INLINE_MATH_RE.lastIndex;
    mIdx += 1;
  }
  if (lastIndex < str.length) {
    pieces.push(
      <React.Fragment key={`${keyPrefix}-end`}>{str.slice(lastIndex)}</React.Fragment>
    );
  }
  return pieces;
};

/**
 * Render formatted text supporting:
 * - <u>...</u> for underlined characters/words (phonetics, grammar focus)
 * - **...** for bold emphasis
 * - $$...$$ and $...$ for KaTeX math formulas
 * - \n (and literal "\\n") for line breaks
 */
export const renderRichText = (content) => {
  if (typeof content !== 'string') return content;
  const normalized = content.replace(/\\n/g, '\n');

  const blockParts = normalized.split(/\$\$([\s\S]*?)\$\$/g);
  return blockParts.map((blockPart, bIdx) => {
    if (bIdx % 2 === 1) {
      return <SafeExamBlockMath key={`bm-${bIdx}`} math={blockPart.trim()} />;
    }

    return blockPart.split('\n').map((line, lineIdx, lineArr) => {
      const tokens = line.split(/(<u>.*?<\/u>|\*\*.*?\*\*)/g);
      return (
        <React.Fragment key={`b${bIdx}-l${lineIdx}`}>
          {tokens.map((tok, idx) => {
            if (tok.startsWith('<u>') && tok.endsWith('</u>')) {
              return (
                <u
                  key={idx}
                  className="underline decoration-2 underline-offset-2 font-bold"
                >
                  {renderPlainOrMath(tok.slice(3, -4), `u-${bIdx}-${lineIdx}-${idx}`)}
                </u>
              );
            }
            if (tok.startsWith('**') && tok.endsWith('**')) {
              return (
                <strong key={idx} className="font-bold">
                  {renderPlainOrMath(tok.slice(2, -2), `s-${bIdx}-${lineIdx}-${idx}`)}
                </strong>
              );
            }
            return (
              <React.Fragment key={idx}>
                {renderPlainOrMath(tok, `p-${bIdx}-${lineIdx}-${idx}`)}
              </React.Fragment>
            );
          })}
          {lineIdx < lineArr.length - 1 && <br />}
        </React.Fragment>
      );
    });
  });
};

const PHONETICS_PROMPT_REGEX =
  /underlined part.*pronounc|differs?.*in pronunciation|pronounced differently|(primary|main)\s+stress|stress\s+pattern|position of.*stress|stressed differently|(phát âm|trọng âm|ngữ âm|âm tiết).*(khác|đúng|chính|vị trí)|(chọn từ|tìm từ).*(phát âm|trọng âm|ngữ âm)/i;

const PHONETICS_SECTION_REGEX =
  /ngữ âm|phát âm|trọng âm|phonetic|pronunciation|stress/i;

/**
 * Strip rich-text markup (<u>, **, POS tags) to produce clean text for speech synthesis.
 */
export const stripRichTextForSpeech = (content = '') =>
  String(content || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\\n/g, ' ')
    .replace(/\s*\((?:n|v|adj|adv|prep|conj|pron|det)\.?\)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Detect whether a multiple-choice exam question is a phonetics (pronunciation / stress) question.
 */
export const isPhoneticsQuestion = (question, section) => {
  if (!question || !Array.isArray(question.options) || question.options.length === 0) {
    return false;
  }

  if (
    question.phonetics === true ||
    question.enableAudio === true ||
    question.type === 'phonetics'
  ) {
    return true;
  }

  const underlinedOptionsCount = question.options.filter((opt) =>
    /<u>/i.test(String(opt?.text || ''))
  ).length;
  if (underlinedOptionsCount >= 2) {
    return true;
  }

  const prompt = String(question.prompt || '').trim();
  if (prompt && PHONETICS_PROMPT_REGEX.test(prompt)) {
    return true;
  }

  if (!prompt && section) {
    const sectionMeta = `${section.id || ''} ${section.title || ''} ${section.instruction || ''}`;
    if (PHONETICS_SECTION_REGEX.test(sectionMeta)) {
      return true;
    }
  }

  return false;
};

export const SECTION_TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  fill_blank: 'Điền từ',
  find_error: 'Tìm lỗi sai',
  reading_cloze: 'Đọc điền từ',
  reading_comprehension: 'Đọc hiểu',
  sentence_rewrite: 'Viết lại câu',
  sentence_reorder: 'Sắp xếp câu',
};

export const formatTimer = (totalSeconds) => {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const shuffleArray = (list = []) => {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/**
 * Flatten all gradable questions in an exam with sequential 1-based global numbers.
 */
export const flattenExamQuestions = (examData, { shuffleWithinSection = false } = {}) => {
  const sections = examData?.sections || [];
  const items = [];
  let globalNumber = 1;

  sections.forEach((section, sectionIndex) => {
    const questions = section.questions || [];
    const sectionItems = questions.map((question, questionIndex) => {
      const effectiveType = question.type || section.type || 'multiple_choice';
      const qId = question.id || `${section.id || `sec_${sectionIndex}`}_q_${questionIndex + 1}`;
      return {
        qId,
        sectionId: section.id || `sec_${sectionIndex}`,
        sectionIndex,
        sectionTitle: section.title || `Phần ${sectionIndex + 1}`,
        sectionType: section.type || effectiveType,
        section,
        questionIndexInSection: questionIndex,
        type: effectiveType,
        question,
      };
    });

    const orderedSectionItems = shuffleWithinSection
      ? shuffleArray(sectionItems)
      : sectionItems;

    orderedSectionItems.forEach((item) => {
      items.push({
        ...item,
        number: globalNumber++,
      });
    });
  });

  return items;
};

/**
 * Check whether a question has been answered by the student.
 */
export const isQuestionAnswered = (question, type, userAnswer) => {
  if (userAnswer === undefined || userAnswer === null) return false;

  switch (type) {
    case 'multiple_choice':
    case 'find_error':
    case 'reading_cloze':
    case 'reading_comprehension':
      return String(userAnswer).trim() !== '';

    case 'fill_blank':
    case 'sentence_rewrite':
      return String(userAnswer).trim().length > 0;

    case 'sentence_reorder': {
      if (question?.mode === 'sentences') {
        return Array.isArray(userAnswer) && userAnswer.length > 0;
      }
      return Array.isArray(userAnswer) && userAnswer.length > 0;
    }

    default:
      return String(userAnswer).trim() !== '';
  }
};

/**
 * Grade a single question and return { isCorrect, userDisplay, correctDisplay }.
 */
export const gradeQuestion = (question, type, userAnswer) => {
  const answered = isQuestionAnswered(question, type, userAnswer);

  switch (type) {
    case 'multiple_choice':
    case 'reading_cloze':
    case 'reading_comprehension': {
      const correctId = question.correct_answer || question.correct_option_id;
      const isCorrect = answered && String(userAnswer).trim().toUpperCase() === String(correctId).trim().toUpperCase();
      const userOpt = (question.options || []).find((o) => o.id === userAnswer);
      const rightOpt = (question.options || []).find((o) => o.id === correctId);
      return {
        isCorrect,
        userDisplay: answered ? `${userAnswer}. ${userOpt?.text || ''}`.trim() : 'Chưa trả lời',
        correctDisplay: `${correctId}. ${rightOpt?.text || ''}`.trim(),
      };
    }

    case 'find_error': {
      const correctId = String(question.correct_answer || '').trim().toUpperCase();
      const isCorrect = answered && String(userAnswer).trim().toUpperCase() === correctId;
      const { segmentsMap } = parseErrorPrompt(question.prompt || '');
      const segments = question.segments || segmentsMap;
      const userSeg = segments[userAnswer] || '';
      const rightSeg = segments[correctId] || '';
      const correctionNote = question.correction ? ` → ${question.correction}` : '';
      return {
        isCorrect,
        userDisplay: answered ? `${userAnswer}. ${userSeg}`.trim() : 'Chưa trả lời',
        correctDisplay: `${correctId}. ${rightSeg}${correctionNote}`.trim(),
      };
    }

    case 'fill_blank': {
      const acceptedList = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
        ? question.accepted_answers
        : [question.correct_answer].filter(Boolean);
      const caseSensitive = Boolean(question.case_sensitive);

      const userVariants = [userAnswer];
      if (!caseSensitive) {
        const fixedL = replaceStandaloneLowercaseLWithI(userAnswer);
        if (fixedL !== String(userAnswer ?? '')) {
          userVariants.push(fixedL);
        }
      }

      const isCorrect =
        answered &&
        acceptedList.some((ans) => {
          const normAns = normalizeAnswerText(ans, { caseSensitive });
          const normAnsExpanded = normalizeAnswerText(ans, { caseSensitive, expandContractions: true });
          return userVariants.some((variant) => {
            const normUser = normalizeAnswerText(variant, { caseSensitive });
            const normUserExpanded = normalizeAnswerText(variant, { caseSensitive, expandContractions: true });
            return normUser === normAns || normUserExpanded === normAnsExpanded;
          });
        });

      return {
        isCorrect,
        userDisplay: answered ? String(userAnswer).trim() : 'Chưa trả lời',
        correctDisplay: acceptedList.join(' / '),
      };
    }

    case 'sentence_rewrite': {
      const acceptedList = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
        ? question.accepted_answers
        : [question.correct_answer].filter(Boolean);
      const prefix = (question.prefix || '').trim();
      const suffix = (question.suffix || '').trim();
      const rawUser = String(userAnswer || '').trim();

      // Build candidate interpretations of student's input:
      // 1) Raw input as typed
      // 2) Combinations with prefix and/or suffix (when displayed outside the input box)
      // 3) Fallback replacing standalone lowercase "l" with pronoun "I"
      const lowerRaw = rawUser.toLowerCase();
      const lowerPrefix = prefix.toLowerCase();
      const lowerSuffix = suffix.toLowerCase();
      const hasPrefix = Boolean(prefix) && !lowerRaw.startsWith(lowerPrefix);
      const hasSuffix = Boolean(suffix) && !lowerRaw.endsWith(lowerSuffix);

      const baseCandidates = [rawUser];
      if (hasPrefix) {
        baseCandidates.push(`${prefix} ${rawUser}`);
      }
      if (hasSuffix) {
        baseCandidates.push(`${rawUser} ${suffix}`);
        baseCandidates.push(`${rawUser}${suffix}`);
      }
      if (hasPrefix && hasSuffix) {
        baseCandidates.push(`${prefix} ${rawUser} ${suffix}`);
        baseCandidates.push(`${prefix} ${rawUser}${suffix}`);
      }

      const userCandidates = [...baseCandidates];
      for (const cand of baseCandidates) {
        const fixedL = replaceStandaloneLowercaseLWithI(cand);
        if (fixedL !== cand) {
          userCandidates.push(fixedL);
        }
      }

      const ignoreCommas = Boolean(question.ignore_commas);
      let matchedAnswer = null;
      if (answered) {
        for (const ans of acceptedList) {
          const normAns = normalizeAnswerText(ans, { ignoreCommas });
          const normAnsExpanded = normalizeAnswerText(ans, { expandContractions: true, ignoreCommas });
          const hit = userCandidates.some((cand) => {
            const normCand = normalizeAnswerText(cand, { ignoreCommas });
            const normCandExpanded = normalizeAnswerText(cand, { expandContractions: true, ignoreCommas });
            return normCand === normAns || normCandExpanded === normAnsExpanded;
          });
          if (hit) {
            matchedAnswer = ans;
            break;
          }
        }
      }

      const fullUserDisplay = answered
        ? hasPrefix
          ? `${prefix} ${rawUser}`
          : rawUser
        : 'Chưa trả lời';

      return {
        isCorrect: Boolean(matchedAnswer),
        matchedAnswer: matchedAnswer || null,
        acceptedAnswers: acceptedList,
        userDisplay: fullUserDisplay,
        correctDisplay: acceptedList[0] || '',
      };
    }

    case 'sentence_reorder': {
      if (question.mode === 'sentences') {
        const expectedOrder = question.correct_order || [];
        const userOrder = Array.isArray(userAnswer) ? userAnswer : [];
        const isCorrect =
          answered &&
          userOrder.length === expectedOrder.length &&
          expectedOrder.every((id, idx) => id === userOrder[idx]);

        const itemMap = (question.items || []).reduce((acc, it) => {
          acc[it.id] = it.text;
          return acc;
        }, {});

        return {
          isCorrect,
          userDisplay: answered ? userOrder.join(' → ') : 'Chưa sắp xếp',
          correctDisplay: expectedOrder
            .map((id) => `${id}${itemMap[id] ? ` (${itemMap[id].slice(0, 35)}${itemMap[id].length > 35 ? '...' : ''})` : ''}`)
            .join(' → '),
        };
      }

      // Word/phrase ordering mode
      const acceptedList = Array.isArray(question.accepted_answers) && question.accepted_answers.length > 0
        ? question.accepted_answers
        : [question.correct_answer].filter(Boolean);
      const userSentence = joinWordTokens(Array.isArray(userAnswer) ? userAnswer : []);
      const normUser = normalizeAnswerText(userSentence);

      const isCorrect =
        answered &&
        acceptedList.some((ans) => normalizeAnswerText(ans) === normUser);

      return {
        isCorrect,
        userDisplay: answered ? userSentence : 'Chưa sắp xếp',
        correctDisplay: acceptedList[0] || '',
      };
    }

    default:
      return {
        isCorrect: false,
        userDisplay: answered ? String(userAnswer) : 'Chưa trả lời',
        correctDisplay: String(question.correct_answer || ''),
      };
  }
};

/**
 * Grade the entire exam and return summary + per-question results map.
 */
export const gradeExam = (examData, answers = {}) => {
  const flatQuestions = flattenExamQuestions(examData);
  const sections = Array.isArray(examData?.sections) ? examData.sections : [];
  const resultsById = {};
  const wrongQuestionIds = [];
  const sectionStatsMap = new Map();
  let totalCorrect = 0;

  sections.forEach((sec, idx) => {
    sectionStatsMap.set(idx, {
      sectionIndex: idx,
      title: sec.shortTitle || sec.title || SECTION_TYPE_LABELS[sec.type] || `Phần ${idx + 1}`,
      type: sec.type || 'multiple_choice',
      typeLabel: SECTION_TYPE_LABELS[sec.type] || sec.type || 'Câu hỏi',
      correct: 0,
      total: 0,
      wrongQuestionIds: [],
    });
  });

  flatQuestions.forEach((item) => {
    const res = gradeQuestion(item.question, item.type, answers[item.qId]);
    resultsById[item.qId] = {
      ...res,
      number: item.number,
      qId: item.qId,
      sectionIndex: item.sectionIndex,
      sectionTitle: item.sectionTitle,
      type: item.type,
      question: item.question,
    };

    if (!sectionStatsMap.has(item.sectionIndex)) {
      sectionStatsMap.set(item.sectionIndex, {
        sectionIndex: item.sectionIndex,
        title: item.sectionTitle || SECTION_TYPE_LABELS[item.type] || `Phần ${item.sectionIndex + 1}`,
        type: item.type || 'multiple_choice',
        typeLabel: SECTION_TYPE_LABELS[item.type] || item.type || 'Câu hỏi',
        correct: 0,
        total: 0,
        wrongQuestionIds: [],
      });
    }
    const stat = sectionStatsMap.get(item.sectionIndex);
    stat.total += 1;

    if (res.isCorrect) {
      totalCorrect += 1;
      stat.correct += 1;
    } else {
      wrongQuestionIds.push(item.qId);
      stat.wrongQuestionIds.push(item.qId);
    }
  });

  const sectionBreakdown = Array.from(sectionStatsMap.values())
    .filter((s) => s.total > 0)
    .map((s) => ({
      ...s,
      percent: Math.round((s.correct / s.total) * 100),
    }));

  const totalQuestions = flatQuestions.length;
  const scorePercent = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 100;
  const scoreOutOf10 = totalQuestions > 0 ? Number(((totalCorrect / totalQuestions) * 10).toFixed(2)) : 10;

  return {
    totalQuestions,
    totalCorrect,
    totalWrong: totalQuestions - totalCorrect,
    scorePercent,
    scoreOutOf10,
    resultsById,
    flatQuestions,
    wrongQuestionIds,
    sectionBreakdown,
  };
};
