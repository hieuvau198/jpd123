import { getBalanceEquationConfig } from '../questions/BalanceEquationQuestion';

/**
 * Convert LaTeX chemical equation into clean readable plain formula string
 * for interactive question widgets (balance_equation, reaction_order, reaction_match, etc.).
 */
const latexToReadableFormula = (raw = '') =>
  String(raw || '')
    .replace(/\\xrightarrow\{((?:[^{}]|\{[^{}]*\})*)\}/g, ' → ')
    .replace(/\\rightarrow/g, ' → ')
    .replace(/\\rightleftharpoons/g, ' ⇌ ')
    .replace(/\\uparrow/g, '↑')
    .replace(/\\downarrow/g, '↓')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\mathrm\{([^}]*)\}/g, '$1')
    .replace(/_\{(\d+)\}/g, '$1')
    .replace(/_(\d+)/g, '$1')
    .replace(/\^\{([^}]*)\}/g, '^$1')
    .replace(/\s+/g, ' ')
    .trim();

const parseReactionParts = (reaction) => {
  const rawFormula = String(reaction?.formula || '').trim();
  const cfg = getBalanceEquationConfig({
    equation: rawFormula,
    condition: reaction?.condition || '',
  });
  const readable = latexToReadableFormula(rawFormula);
  const arrowMatch = readable.match(/(⇌|→)/);
  const arrow = arrowMatch ? arrowMatch[1] : cfg.arrow || '→';
  const [leftSide = '', rightSide = ''] = arrowMatch
    ? readable.split(arrow)
    : [readable, ''];

  const leftTermsWithCoeff = leftSide
    .split(/\s*\+\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const rightTermsWithCoeff = rightSide
    .split(/\s*\+\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const hasNonTrivialCoeffs = cfg.coefficients.some((c) => c > 1);

  return {
    rawFormula,
    readable,
    leftSide: leftSide.trim(),
    rightSide: rightSide.trim(),
    arrow,
    condition: reaction?.condition && reaction.condition !== 'Nhiệt độ thường' ? reaction.condition : '',
    reactants: cfg.reactants,
    products: cfg.products,
    coefficients: cfg.coefficients,
    leftTermsWithCoeff,
    rightTermsWithCoeff,
    hasNonTrivialCoeffs,
  };
};

const pickDistractorProducts = (allParsed, currentIdx) => {
  const currentRight = allParsed[currentIdx]?.rightSide;
  const pool = [];
  allParsed.forEach((p, idx) => {
    if (idx !== currentIdx && p.rightSide && p.rightSide !== currentRight && !pool.includes(p.rightSide)) {
      pool.push(p.rightSide);
    }
  });
  return pool.slice(0, 3);
};

const buildReactionQuestions = (reactions, allParsed, { idPrefix = 'rx', includeMatch = false } = {}) => {
  const questions = [];

  // Optional Matching batch questions (groups of 4-5)
  if (includeMatch && reactions.length >= 3) {
    const batchSize = 4;
    for (let i = 0; i < reactions.length; i += batchSize) {
      const slice = reactions.slice(i, i + batchSize);
      if (slice.length < 2) continue;
      const pairs = slice
        .map((r, sIdx) => {
          const parsed = parseReactionParts(r);
          if (!parsed.leftSide || !parsed.rightSide) return null;
          return {
            id: `${idPrefix}_m_${i}_${sIdx}`,
            left: parsed.leftSide,
            right: parsed.rightSide,
          };
        })
        .filter(Boolean);

      if (pairs.length >= 2) {
        questions.push({
          id: `${idPrefix}_match_${i}`,
          type: 'reaction_match',
          instruction: 'Ghép chất tham gia với sản phẩm phản ứng tương ứng:',
          left_label: 'Chất tham gia',
          right_label: 'Sản phẩm',
          pairs,
          explanation: pairs.map((p) => `${p.left} → ${p.right}`).join('\n'),
        });
      }
    }
  }

  reactions.forEach((reaction, idx) => {
    const parsed = parseReactionParts(reaction);
    if (!parsed.leftSide || !parsed.rightSide) return;

    const fullExpl = [
      `Phương trình: ${parsed.readable}`,
      reaction.condition ? `Điều kiện: ${reaction.condition}` : '',
      reaction.description || '',
    ]
      .filter(Boolean)
      .join('\n');

    const variant = idx % 4;

    if (variant === 0 && parsed.hasNonTrivialCoeffs && parsed.reactants.length > 0 && parsed.products.length > 0) {
      questions.push({
        id: `${idPrefix}_bal_${reaction.id ?? idx}`,
        type: 'balance_equation',
        instruction: 'Điền hệ số cân bằng nhỏ nhất (nguyên dương) cho phương trình:',
        prompt: reaction.name || 'Cân bằng phương trình hóa học sau:',
        reactants: parsed.reactants,
        products: parsed.products,
        coefficients: parsed.coefficients,
        arrow: parsed.arrow,
        condition: parsed.condition,
        hint: reaction.condition ? `Điều kiện phản ứng: ${reaction.condition}.` : undefined,
        explanation: fullExpl,
      });
    } else if (variant === 1 && parsed.leftTermsWithCoeff.length > 0 && parsed.rightTermsWithCoeff.length > 0) {
      questions.push({
        id: `${idPrefix}_ord_${reaction.id ?? idx}`,
        type: 'reaction_order',
        instruction: 'Sắp xếp các chất vào đúng vế Chất tham gia và Sản phẩm:',
        prompt: reaction.name || 'Hoàn thiện phương trình hóa học:',
        reactants: parsed.leftTermsWithCoeff,
        products: parsed.rightTermsWithCoeff,
        arrow: parsed.arrow,
        condition: parsed.condition,
        hint: reaction.description || undefined,
        explanation: fullExpl,
      });
    } else if (variant === 2) {
      const distractors = pickDistractorProducts(allParsed, idx);
      if (distractors.length >= 2) {
        const optionTexts = [parsed.rightSide, ...distractors];
        // Deterministic rotate based on index so A isn't always correct
        const shift = idx % optionTexts.length;
        const rotated = [...optionTexts.slice(shift), ...optionTexts.slice(0, shift)];
        const letters = ['A', 'B', 'C', 'D'];
        const correctIdx = rotated.indexOf(parsed.rightSide);

        questions.push({
          id: `${idPrefix}_mc_${reaction.id ?? idx}`,
          type: 'multiple_choice',
          instruction: 'Chọn sản phẩm đúng của phản ứng sau:',
          prompt: `${reaction.name ? `${reaction.name}:\n` : ''}${parsed.leftSide} ${parsed.arrow} ?`,
          options: rotated.map((txt, oIdx) => ({
            id: letters[oIdx],
            text: txt,
          })),
          correct_answer: letters[correctIdx >= 0 ? correctIdx : 0],
          hint: reaction.condition ? `Điều kiện: ${reaction.condition}` : undefined,
          explanation: fullExpl,
        });
        return;
      }
    }

    // Default / Variant 3: Reaction Complete (fill product with optional word bank)
    const distractors = pickDistractorProducts(allParsed, idx);
    const wordBank = distractors.length >= 2 ? [parsed.rightSide, ...distractors.slice(0, 3)].sort() : [];
    questions.push({
      id: `${idPrefix}_cmp_${reaction.id ?? idx}`,
      type: 'reaction_complete',
      instruction: 'Hoàn thành sản phẩm của phương trình phản ứng:',
      prompt: reaction.name || '',
      left: parsed.leftSide,
      arrow: parsed.arrow,
      condition: parsed.condition,
      accepted_answers: [parsed.rightSide],
      word_bank: wordBank,
      hint: reaction.description || undefined,
      explanation: fullExpl,
    });
  });

  return questions;
};

/**
 * Adapts a legacy `chem_reaction` Firestore document into a unified Chemistry Learning lesson
 * with both `learn` (ReactionList theory + progressive stages) and `practice` modes.
 */
export const adaptChemReactionToLesson = (rawDoc) => {
  if (!rawDoc || typeof rawDoc !== 'object') return null;

  // Already a standard learning lesson (has learn or practice)
  if (rawDoc.learn || rawDoc.practice || rawDoc.modes?.learn || rawDoc.modes?.practice) {
    return rawDoc;
  }

  const reactions = Array.isArray(rawDoc.reactions) ? rawDoc.reactions : [];
  if (reactions.length === 0) return rawDoc;

  const allParsed = reactions.map(parseReactionParts);

  const mapReactionItem = (r) => ({
    id: r.id,
    name: r.name || '',
    equation: r.formula || '',
    condition: r.condition || '',
    description: r.description || '',
  });

  // Chunk into manageable stages (4-5 reactions per stage)
  const chunkSize = reactions.length <= 6 ? reactions.length : 5;
  const stages = [];
  for (let i = 0; i < reactions.length; i += chunkSize) {
    const chunk = reactions.slice(i, i + chunkSize);
    const stageNum = Math.floor(i / chunkSize) + 1;
    stages.push({
      id: `stage-${stageNum}`,
      title:
        reactions.length <= chunkSize
          ? 'Làm chủ chuỗi phản ứng trọng tâm'
          : `Nhóm phản ứng ${stageNum} (PƯ ${i + 1}–${i + chunk.length})`,
      goal: `Ghi nhớ điều kiện, sản phẩm và cân bằng ${chunk.length} phương trình trọng tâm.`,
      pass_threshold: 75,
      theory_blocks: [
        {
          type: 'reaction_list',
          title: `Danh sách ${chunk.length} phương trình trong trạm`,
          items: chunk.map(mapReactionItem),
        },
      ],
      questions: buildReactionQuestions(chunk, allParsed, {
        idPrefix: `st${stageNum}`,
        includeMatch: chunk.length >= 3,
      }),
    });
  }

  const practiceQuestions = buildReactionQuestions(reactions, allParsed, {
    idPrefix: 'pr',
    includeMatch: true,
  });

  return {
    ...rawDoc,
    subject: 'Hóa',
    _source: 'chem_reaction',
    availableModes: ['learn', 'practice'],
    learn: {
      theory: {
        title: rawDoc.shortTitle || rawDoc.title || 'Hệ thống phương trình phản ứng',
        subtitle:
          rawDoc.description ||
          'Tra cứu nhanh toàn bộ phương trình, điều kiện phản ứng và luyện tự nhẩm sản phẩm.',
        sections: [
          {
            id: 'sec-reactions-all',
            title: `Tổng hợp ${reactions.length} phương trình hóa học`,
            subtitle: 'Bật nút "Che sản phẩm để tự nhẩm" để kiểm tra trí nhớ nhanh trước khi vào trạm.',
            blocks: [
              {
                type: 'reaction_list',
                title: rawDoc.shortTitle || rawDoc.title || 'Phương trình phản ứng',
                items: reactions.map(mapReactionItem),
              },
            ],
          },
        ],
      },
      stages,
    },
    practice: {
      title: `Thực hành: ${rawDoc.shortTitle || rawDoc.title || 'Phương trình hóa học'}`,
      description:
        'Luyện tập tổng hợp ghép cặp, điền sản phẩm, sắp xếp chất và cân bằng phương trình hóa học.',
      questions: practiceQuestions,
    },
  };
};
