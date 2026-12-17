// src/components/flashcard/studying/wordStudyingUtils.js

export const WORD_STUDYING_MODE_TYPE = 'word-studying-mode';

export const shuffleArray = (array) => {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
};

/**
 * Verify that the dataset is compatible with Word Studying Mode.
 */
export const isWordStudyingModeData = (data) => {
  return Boolean(
    data &&
      data.type === WORD_STUDYING_MODE_TYPE &&
      Array.isArray(data.words) &&
      data.words.length > 0
  );
};

/**
 * Normalize a single sentence entry into { text, meaning }.
 */
const normalizeSentence = (sentence) => {
  if (!sentence) return null;
  if (typeof sentence === 'string') {
    return { text: sentence, meaning: '' };
  }
  const text = sentence.text || sentence.en || sentence.sentence || '';
  const meaning = sentence.meaning || sentence.vi || sentence.m || sentence.translation || '';
  if (!text) return null;
  return { text, meaning };
};

/**
 * Normalize a single context entry into { text, meaning }.
 */
const normalizeContext = (ctx) => {
  if (!ctx) return null;
  if (typeof ctx === 'string') {
    return { text: ctx, meaning: '' };
  }
  const text = ctx.text || ctx.en || ctx.context || '';
  const meaning = ctx.meaning || ctx.vi || ctx.m || '';
  if (!text) return null;
  return { text, meaning };
};

/**
 * Normalize data.words into structured groups:
 * [{ groupIndex, groupTitle, items: [{ id, origin, def, pos, spell, hint, contexts, sentences }] }]
 */
export const normalizeWordStudyingGroups = (data) => {
  if (!isWordStudyingModeData(data)) return [];

  return data.words
    .map((group, groupIndex) => {
      const rawItems = Array.isArray(group)
        ? group
        : Array.isArray(group?.items)
          ? group.items
          : Array.isArray(group?.words)
            ? group.words
            : [];

      const items = rawItems
        .filter((item) => item && item.origin && item.def)
        .map((item, wordIndex) => ({
          id: item.id || `g${groupIndex}-w${wordIndex}-${item.origin}`,
          origin: String(item.origin).trim(),
          def: String(item.def).trim(),
          pos: item.pos ? String(item.pos).trim() : '',
          spell: item.spell ? String(item.spell).trim() : '',
          hint: item.hint ? String(item.hint).trim() : '',
          contexts: Array.isArray(item.contexts)
            ? item.contexts.map(normalizeContext).filter(Boolean)
            : [],
          sentences: Array.isArray(item.sentences)
            ? item.sentences.map(normalizeSentence).filter(Boolean)
            : [],
        }));

      return {
        groupIndex,
        groupTitle:
          (!Array.isArray(group) && (group?.groupTitle || group?.title)) ||
          `Nhóm ${groupIndex + 1}`,
        items,
      };
    })
    .filter((group) => group.items.length > 0);
};

/**
 * Flatten word-studying-mode groups into standard questions so Flashcard and Multiple Choice
 * modes continue to work cleanly on this dataset as well.
 */
export const flattenWordStudyingToQuestions = (data) => {
  const groups = normalizeWordStudyingGroups(data);
  const questions = [];
  let counter = 1;

  groups.forEach((group) => {
    group.items.forEach((item) => {
      questions.push({
        id: counter++,
        question: item.origin,
        speak: item.origin,
        answer: item.def,
        ipa: item.spell,
        pos: item.pos,
        hint: item.hint,
      });
    });
  });

  return questions;
};

/**
 * Build 4 multiple-choice options for a question using other words in the same group first,
 * falling back to other groups only if the current group has fewer than 4 words.
 */
const buildOptions = (targetItem, groupItems, allItems, field) => {
  const correctValue = targetItem[field];
  const sameGroupDistractors = Array.from(
    new Set(
      groupItems
        .filter((w) => w.id !== targetItem.id && w[field] && w[field] !== correctValue)
        .map((w) => w[field])
    )
  );

  let distractors = shuffleArray(sameGroupDistractors).slice(0, 3);

  if (distractors.length < 3 && Array.isArray(allItems)) {
    const fallbackPool = Array.from(
      new Set(
        allItems
          .filter(
            (w) =>
              w.id !== targetItem.id &&
              w[field] &&
              w[field] !== correctValue &&
              !distractors.includes(w[field])
          )
          .map((w) => w[field])
      )
    );
    distractors = [...distractors, ...shuffleArray(fallbackPool).slice(0, 3 - distractors.length)];
  }

  return shuffleArray([correctValue, ...distractors]);
};

/**
 * Map each option word (origin) to its definition (def) so UI can display
 * meanings of the correct and wrong answers on context questions.
 */
const buildOptionMeanings = (targetItem, options, groupItems, allItems) => {
  const meanings = {};
  const pool = [...(groupItems || []), ...(allItems || [])];

  options.forEach((opt) => {
    if (opt === targetItem.origin) {
      meanings[opt] = targetItem.def;
    } else {
      const found = pool.find((w) => w.origin === opt && w.def);
      if (found) {
        meanings[opt] = found.def;
      }
    }
  });

  return meanings;
};

/**
 * Generate the question queue for a practice sub-phase:
 * - 'origin_to_def': show origin -> choose def
 * - 'def_to_origin': show def -> choose origin
 * - 'context': show contexts[0] -> choose origin
 */
export const buildSubPhaseQuestions = (groupItems, allItems, subPhase, groupIndex = 0) => {
  if (!Array.isArray(groupItems) || groupItems.length === 0) return [];

  if (subPhase === 'origin_to_def') {
    return shuffleArray(groupItems).map((item) => ({
      questionKey: `g${groupIndex}_origin_to_def_${item.id}`,
      wordId: item.id,
      subPhase,
      word: item,
      prompt: item.origin,
      correctAnswer: item.def,
      options: buildOptions(item, groupItems, allItems, 'def'),
      isRetry: false,
    }));
  }

  if (subPhase === 'def_to_origin') {
    return shuffleArray(groupItems).map((item) => ({
      questionKey: `g${groupIndex}_def_to_origin_${item.id}`,
      wordId: item.id,
      subPhase,
      word: item,
      prompt: item.def,
      correctAnswer: item.origin,
      options: buildOptions(item, groupItems, allItems, 'origin'),
      isRetry: false,
    }));
  }

  if (subPhase === 'context') {
    // Only use the first context (contexts[0]) per word
    const itemsWithContext = groupItems.filter((item) => item.contexts && item.contexts.length > 0);
    return shuffleArray(itemsWithContext).map((item) => {
      const firstContext = item.contexts[0];
      const options = buildOptions(item, groupItems, allItems, 'origin');
      return {
        questionKey: `g${groupIndex}_context_${item.id}`,
        wordId: item.id,
        subPhase,
        word: item,
        prompt: firstContext.text,
        promptMeaning: firstContext.meaning || '',
        correctAnswer: item.origin,
        options,
        optionDefs: buildOptionMeanings(item, options, groupItems, allItems),
        isRetry: false,
      };
    });
  }

  return [];
};

/**
 * Build test questions for 'Kiểm tra' mode:
 * - ~75% of words (15 for a 20-word set) shuffled randomly using their 1st context (contexts[0])
 * - followed by the remaining ~25% (5 for a 20-word set) shuffled randomly using their 2nd context (contexts[1], falling back to contexts[0] if absent)
 */
export const buildWordTestQuestions = (data) => {
  const groups = normalizeWordStudyingGroups(data);
  const allItems = groups.flatMap((g) => g.items);
  const itemsWithContext = allItems.filter((item) => item.contexts && item.contexts.length > 0);
  if (itemsWithContext.length === 0) return [];

  const total = itemsWithContext.length;
  const secondCount = Math.round(total * 0.25);

  const withSecondContext = shuffleArray(
    itemsWithContext.filter((item) => item.contexts.length >= 2)
  );
  const withoutSecondContext = shuffleArray(
    itemsWithContext.filter((item) => item.contexts.length < 2)
  );

  const secondBatchItems = [
    ...withSecondContext.slice(0, secondCount),
    ...withoutSecondContext.slice(0, Math.max(0, secondCount - withSecondContext.length)),
  ];
  const secondBatchIds = new Set(secondBatchItems.map((item) => item.id));
  const firstBatchItems = shuffleArray(
    itemsWithContext.filter((item) => !secondBatchIds.has(item.id))
  );
  const shuffledSecondBatch = shuffleArray(secondBatchItems);

  const buildContextQuestion = (item, ctxIndex, stage) => {
    const ctx = item.contexts[ctxIndex] || item.contexts[0];
    const options = buildOptions(item, allItems, allItems, 'origin');
    return {
      questionKey: `test_s${stage}_${item.id}`,
      wordId: item.id,
      word: item,
      contextStage: stage,
      prompt: ctx.text,
      promptMeaning: ctx.meaning || '',
      correctAnswer: item.origin,
      options,
      optionDefs: buildOptionMeanings(item, options, allItems, allItems),
    };
  };

  return [
    ...firstBatchItems.map((item) => buildContextQuestion(item, 0, 1)),
    ...shuffledSecondBatch.map((item) => buildContextQuestion(item, 1, 2)),
  ];
};
