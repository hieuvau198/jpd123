// src/components/exam/questions/SentenceReorderQuestion.jsx
import React, { useMemo, useState, useEffect } from 'react';
import { RotateCcw, ArrowUp, ArrowDown, Brain, Languages, Sparkles, ArrowUpToLine } from 'lucide-react';
import { joinWordTokens, renderRichText } from '@/features/practice/exams/components/examUtils';
import { splitTextByClueWords } from './practiceHintUtils';

/**
 * Supports two modes:
 * 1. mode: "words" (default) - Click words/chunks from the bank to assemble a sentence.
 * 2. mode: "sentences" - Order sentences (a, b, c, d...) to form a logical dialogue/paragraph.
 */
const SentenceReorderQuestion = ({
  question,
  qNumber,
  value,
  onChange,
  submitted,
  result,
  isLightMode = true,
  embedded = false,
  practiceMode = false,
  showClueWords = false,
  anchoredFirstId = null,
  onHintUsed = null,
}) => {
  const isSentenceMode = question.mode === 'sentences';

  const [translatedIds, setTranslatedIds] = useState(() => new Set());
  const [localShowClues, setLocalShowClues] = useState(false);

  useEffect(() => {
    setTranslatedIds(new Set());
    setLocalShowClues(false);
  }, [question?.id]);

  const effectiveShowClues = practiceMode && (showClueWords || localShowClues);

  const cardBg = isLightMode
    ? 'bg-white border-slate-200 text-slate-800'
    : 'bg-[#090f33] border-slate-800 text-slate-100';

  const statusBorder = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'border-emerald-400 sm:ring-1 sm:ring-emerald-200'
        : 'border-emerald-500/70'
      : isLightMode
      ? 'border-rose-400 sm:ring-1 sm:ring-rose-200'
      : 'border-rose-500/70'
    : '';

  // --- WORD MODE TOKENS ---
  const wordTokens = useMemo(() => {
    const raw = question.words || [];
    return raw.map((word, idx) => ({ id: `${idx}_${word}`, word }));
  }, [question.words]);

  const selectedTokens = Array.isArray(value) ? value : [];
  const selectedIds = new Set(selectedTokens.map((t) => (typeof t === 'object' ? t.id : t)));

  const availableTokens = wordTokens.filter((t) => !selectedIds.has(t.id));

  const handleAddWord = (token) => {
    if (submitted) return;
    onChange([...selectedTokens, token]);
  };

  const handleRemoveWord = (token) => {
    if (submitted) return;
    onChange(selectedTokens.filter((t) => t.id !== token.id));
  };

  const handleResetWords = () => {
    if (submitted) return;
    onChange([]);
  };

  // --- SENTENCE ORDERING MODE ---
  const sentenceItems = question.items || [];
  const sentenceMap = useMemo(() => {
    const map = {};
    sentenceItems.forEach((it) => {
      map[it.id] = it;
    });
    return map;
  }, [sentenceItems]);

  const translatableItems = useMemo(
    () => sentenceItems.filter((it) => Boolean(String(it?.vi || '').trim())),
    [sentenceItems]
  );
  const hasAnyClueWords = useMemo(
    () => sentenceItems.some((it) => Array.isArray(it?.clue_words) && it.clue_words.length > 0),
    [sentenceItems]
  );
  const allTranslated =
    translatableItems.length > 0 &&
    translatableItems.every((it) => translatedIds.has(it.id));

  const handleToggleItemTranslation = (itemId) => {
    setTranslatedIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
        if (!submitted && onHintUsed) onHintUsed();
      }
      return next;
    });
  };

  const handleToggleAllTranslations = () => {
    if (allTranslated) {
      setTranslatedIds(new Set());
    } else {
      setTranslatedIds(new Set(translatableItems.map((it) => it.id)));
      if (!submitted && onHintUsed) onHintUsed();
    }
  };

  const handleToggleClues = () => {
    setLocalShowClues((prev) => {
      const next = !prev;
      if (next && !submitted && onHintUsed) onHintUsed();
      return next;
    });
  };

  const currentSentenceOrder =
    isSentenceMode && Array.isArray(value) && value.length > 0
      ? value
      : sentenceItems.map((it) => it.id);

  const handleMoveSentence = (index, direction) => {
    if (submitted) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= currentSentenceOrder.length) return;
    const next = [...currentSentenceOrder];
    [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
    onChange(next);
  };

  const handleMoveSentenceToTop = (index) => {
    if (submitted || index <= 0 || index >= currentSentenceOrder.length) return;
    const next = [...currentSentenceOrder];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    onChange(next);
  };

  const renderSentenceText = (item) => {
    if (!effectiveShowClues || !Array.isArray(item.clue_words) || item.clue_words.length === 0) {
      return renderRichText(item.text);
    }
    const parts = splitTextByClueWords(item.text, item.clue_words);
    return parts.map((part, pIdx) =>
      part.isClue ? (
        <mark
          key={pIdx}
          className={`px-1 py-0.5 rounded font-bold ${
            isLightMode
              ? 'bg-violet-200/80 text-violet-950'
              : 'bg-violet-500/35 text-violet-100'
          }`}
        >
          {part.text}
        </mark>
      ) : (
        <React.Fragment key={pIdx}>{renderRichText(part.text)}</React.Fragment>
      )
    );
  };

  const hasAnswer = isSentenceMode
    ? Array.isArray(value) && value.length > 0
    : selectedTokens.length > 0;

  const hasSentenceTools =
    isSentenceMode && practiceMode && (translatableItems.length > 0 || hasAnyClueWords);

  return (
    <div
      id={embedded ? undefined : `exam-q-${qNumber}`}
      className={
        embedded
          ? 'transition-all'
          : `rounded-none sm:rounded-xl border-x-0 border-y sm:border px-3 py-3 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`
      }
    >
      <div className="flex flex-col gap-2.5 sm:gap-3">
        {/* Unified Top Meta Bar: Câu {qNumber} on left; Từ nối & Dịch tất cả on right */}
        {(!embedded || hasSentenceTools) && (
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {!embedded ? (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wide ${
                  submitted
                    ? result?.isCorrect
                      ? 'bg-emerald-500 text-white'
                      : 'bg-rose-500 text-white'
                    : hasAnswer
                    ? 'bg-indigo-600 text-white'
                    : isLightMode
                    ? 'bg-slate-100 text-slate-700'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                Câu {qNumber}
              </span>
            ) : (
              <span />
            )}

            {hasSentenceTools && (
              <div className="flex items-center gap-1.5">
                {hasAnyClueWords && (
                  <button
                    type="button"
                    onClick={handleToggleClues}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                      effectiveShowClues
                        ? isLightMode
                          ? 'bg-violet-100 border-violet-400 text-violet-900'
                          : 'bg-violet-900/60 border-violet-500/70 text-violet-200'
                        : isLightMode
                        ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-violet-300 hover:text-violet-700'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-violet-500/60'
                    }`}
                  >
                    <Sparkles size={13} />
                    <span>{effectiveShowClues ? 'Ẩn từ nối' : 'Từ nối'}</span>
                  </button>
                )}
                {translatableItems.length > 0 && (
                  <button
                    type="button"
                    onClick={handleToggleAllTranslations}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                      allTranslated
                        ? isLightMode
                          ? 'bg-sky-100 border-sky-400 text-sky-900'
                          : 'bg-sky-900/60 border-sky-500/70 text-sky-200'
                        : isLightMode
                        ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500/60'
                    }`}
                  >
                    <Languages size={13} />
                    <span>{allTranslated ? 'Ẩn dịch' : 'Dịch hết'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Full-width Prompt */}
        {question.prompt && (
          <div className="text-[15.5px] sm:text-[17px] font-medium leading-relaxed">
            {renderRichText(question.prompt)}
          </div>
        )}

        {question.meaning && (
          <div
            className={`text-[15px] sm:text-base leading-relaxed px-3 py-2 rounded-lg border ${
              isLightMode
                ? 'bg-indigo-50/70 border-indigo-100 text-indigo-900'
                : 'bg-indigo-950/40 border-indigo-800/60 text-indigo-200'
            }`}
          >
            <span className="font-semibold">Gợi ý nghĩa: </span>
            {question.meaning}
          </div>
        )}

        {isSentenceMode ? (
          /* SENTENCE / DIALOGUE ORDERING MODE — Edge-to-edge hairline-divided rows on mobile */
          <div className="flex flex-col gap-2">
            {!submitted && (
              <div className="text-xs sm:text-sm text-slate-500">
                Dùng mũi tên ↑ ↓ để sắp xếp thứ tự.
              </div>
            )}

            <div
              className={`-mx-3 border-y divide-y sm:mx-0 sm:border-0 sm:divide-y-0 sm:flex sm:flex-col sm:gap-2.5 ${
                isLightMode
                  ? 'border-slate-200 divide-slate-200/80'
                  : 'border-slate-800 divide-slate-800/80'
              }`}
            >
              {currentSentenceOrder.map((itemId, idx) => {
                const item = sentenceMap[itemId];
                if (!item) return null;
                const hasItemVi = practiceMode && Boolean(String(item.vi || '').trim());
                const isItemTranslated = translatedIds.has(item.id);
                const isAnchoredFirst = practiceMode && anchoredFirstId === item.id;

                return (
                  <div
                    key={itemId}
                    className={`flex flex-col gap-1.5 px-3 py-3 sm:p-3.5 sm:rounded-xl sm:border transition-all ${
                      isAnchoredFirst
                        ? isLightMode
                          ? 'bg-emerald-50/80 shadow-[inset_3px_0_0_0_#10b981] sm:shadow-none sm:border-emerald-400 text-slate-800'
                          : 'bg-emerald-950/35 shadow-[inset_3px_0_0_0_#34d399] sm:shadow-none sm:border-emerald-500/60 text-slate-100'
                        : isLightMode
                        ? 'bg-white sm:bg-slate-50 sm:border-slate-200 text-slate-800'
                        : 'bg-[#090f33] sm:bg-[#05081f] sm:border-slate-800 text-slate-100'
                    }`}
                  >
                    {/* Top Control Strip: Position + Label + Anchor on left; Dịch + Up + Down on right */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center flex-wrap gap-1.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                            isAnchoredFirst && idx === 0
                              ? 'bg-emerald-600 text-white'
                              : 'bg-indigo-600 text-white'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <strong className="text-sm sm:text-base text-indigo-500">
                          Câu {item.id}.
                        </strong>
                        {isAnchoredFirst && (
                          <>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wide ${
                                isLightMode
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-emerald-900/70 text-emerald-200'
                              }`}
                            >
                              Mở đầu (#1)
                            </span>
                            {!submitted && idx !== 0 && (
                              <button
                                type="button"
                                onClick={() => handleMoveSentenceToTop(idx)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                                  isLightMode
                                    ? 'bg-white border-emerald-400 text-emerald-800 hover:bg-emerald-100'
                                    : 'bg-slate-900 border-emerald-500/60 text-emerald-300 hover:bg-emerald-900/50'
                                }`}
                              >
                                <ArrowUpToLine size={12} />
                                <span>Đưa lên #1</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {hasItemVi && (
                          <button
                            type="button"
                            onClick={() => handleToggleItemTranslation(item.id)}
                            title={isItemTranslated ? 'Ẩn nghĩa câu này' : 'Dịch câu này'}
                            aria-label={isItemTranslated ? 'Ẩn nghĩa' : 'Dịch câu'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                              isItemTranslated
                                ? isLightMode
                                  ? 'bg-sky-100 border-sky-400 text-sky-800'
                                  : 'bg-sky-900/70 border-sky-400 text-sky-200'
                                : isLightMode
                                ? 'bg-slate-50 border-slate-200 hover:border-sky-400 text-slate-600 hover:text-sky-700'
                                : 'bg-slate-900 border-slate-700 hover:border-sky-400 text-slate-300 hover:text-sky-300'
                            }`}
                          >
                            <Languages size={13} />
                            <span>{isItemTranslated ? 'Ẩn' : 'Dịch'}</span>
                          </button>
                        )}
                        {!submitted && (
                          <>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveSentence(idx, -1)}
                              aria-label="Chuyển lên"
                              className={`p-1.5 rounded-lg border transition-all disabled:opacity-30 cursor-pointer ${
                                isLightMode
                                  ? 'bg-white border-slate-300 hover:border-indigo-500 text-slate-700'
                                  : 'bg-slate-900 border-slate-700 hover:border-cyan-400 text-slate-200'
                              }`}
                            >
                              <ArrowUp size={15} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === currentSentenceOrder.length - 1}
                              onClick={() => handleMoveSentence(idx, 1)}
                              aria-label="Chuyển xuống"
                              className={`p-1.5 rounded-lg border transition-all disabled:opacity-30 cursor-pointer ${
                                isLightMode
                                  ? 'bg-white border-slate-300 hover:border-indigo-500 text-slate-700'
                                  : 'bg-slate-900 border-slate-700 hover:border-cyan-400 text-slate-200'
                              }`}
                            >
                              <ArrowDown size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Full-width Sentence Content */}
                    <div className="text-[15.5px] sm:text-base leading-relaxed">
                      {renderSentenceText(item)}
                    </div>

                    {/* Full-width Vietnamese Translation (same size as main text) */}
                    {hasItemVi && isItemTranslated && (
                      <div
                        className={`mt-0.5 text-[15px] sm:text-base leading-relaxed px-3 py-2 rounded-lg border-l-3 ${
                          isLightMode
                            ? 'bg-sky-50/90 border-sky-400 text-sky-950'
                            : 'bg-sky-950/50 border-sky-400 text-sky-100'
                        }`}
                      >
                        {renderRichText(item.vi)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* WORD / PHRASE ORDERING MODE */
          <div className="flex flex-col gap-3">
            {/* Answer drop zone */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Câu của bạn
                </span>
                {!submitted && selectedTokens.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetWords}
                    className="text-xs sm:text-sm font-semibold text-indigo-500 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={13} /> Xếp lại
                  </button>
                )}
              </div>

              <div
                className={`min-h-[64px] p-2.5 sm:p-3 rounded-xl border-2 flex flex-wrap items-center gap-2 transition-all ${
                  submitted
                    ? result?.isCorrect
                      ? isLightMode
                        ? 'bg-emerald-50 border-emerald-400'
                        : 'bg-[#063024] border-emerald-500'
                      : isLightMode
                      ? 'bg-rose-50 border-rose-400'
                      : 'bg-[#3b0f1d] border-rose-500'
                    : isLightMode
                    ? 'bg-slate-50 border-dashed border-slate-300'
                    : 'bg-[#05081f] border-dashed border-slate-700'
                }`}
              >
                {selectedTokens.length === 0 ? (
                  <span className="text-sm sm:text-[15px] italic text-slate-400 mx-auto">
                    Bấm các từ bên dưới theo đúng thứ tự để ghép câu
                  </span>
                ) : (
                  selectedTokens.map((tok) => (
                    <button
                      key={tok.id}
                      type="button"
                      disabled={submitted}
                      onClick={() => handleRemoveWord(tok)}
                      className={`px-3 py-1.5 rounded-lg text-[15px] sm:text-base font-semibold border transition-all ${
                        submitted
                          ? result?.isCorrect
                            ? isLightMode
                              ? 'bg-emerald-100 border-emerald-500 text-emerald-900 cursor-default'
                              : 'bg-emerald-950/70 border-emerald-500 text-emerald-200 cursor-default'
                            : isLightMode
                            ? 'bg-rose-100 border-rose-500 text-rose-900 cursor-default'
                            : 'bg-rose-950/70 border-rose-500 text-rose-200 cursor-default'
                          : 'bg-indigo-600 border-indigo-600 text-white hover:bg-rose-500 hover:border-rose-500 cursor-pointer shadow-sm'
                      }`}
                      title={!submitted ? 'Bấm để trả từ về kho' : ''}
                    >
                      {tok.word}
                    </button>
                  ))
                )}
              </div>

              {selectedTokens.length > 0 && (
                <div className="mt-1.5 text-sm text-slate-500">
                  Xem trước: <span className="font-semibold">{joinWordTokens(selectedTokens)}</span>
                </div>
              )}
            </div>

            {/* Available word chips */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Các từ / cụm từ cho sẵn
              </span>
              <div
                className={`p-2.5 sm:p-3 rounded-xl border min-h-[58px] flex flex-wrap items-center gap-2 ${
                  isLightMode
                    ? 'bg-slate-100/70 border-slate-200'
                    : 'bg-[#04071a] border-slate-800'
                }`}
              >
                {availableTokens.length === 0 ? (
                  <span className="text-sm italic text-slate-400 mx-auto">
                    Đã chọn hết tất cả các từ
                  </span>
                ) : (
                  availableTokens.map((tok) => (
                    <button
                      key={tok.id}
                      type="button"
                      disabled={submitted}
                      onClick={() => handleAddWord(tok)}
                      className={`px-3 py-1.5 rounded-lg text-[15px] sm:text-base font-medium border border-b-2 transition-all ${
                        submitted
                          ? 'opacity-40 cursor-not-allowed bg-slate-200 border-slate-300 text-slate-500'
                          : isLightMode
                          ? 'bg-white border-slate-300 text-slate-800 hover:border-indigo-500 hover:text-indigo-600 cursor-pointer shadow-sm'
                          : 'bg-[#0c133b] border-slate-700 text-slate-100 hover:border-cyan-400 hover:text-cyan-300 cursor-pointer'
                      }`}
                    >
                      {tok.word}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Post-submission result & explanation — Full width & equal font size */}
        {submitted && (
          <div className="flex flex-col gap-2 mt-1">
            {!result?.isCorrect && (
              <div
                className={`-mx-3 px-3 py-2.5 border-y sm:mx-0 sm:p-3 sm:rounded-lg sm:border text-[15px] sm:text-base leading-relaxed ${
                  isLightMode
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : 'bg-[#063024] border-emerald-500/50 text-emerald-100'
                }`}
              >
                <span
                  className={`font-bold text-xs sm:text-sm uppercase tracking-wider block mb-1 ${
                    isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                  }`}
                >
                  Đáp án đúng:
                </span>
                {isSentenceMode ? (
                  <div className="flex flex-col gap-1.5">
                    {(question.correct_order || []).map((id, i) => (
                      <div key={id}>
                        <strong>
                          {i + 1}. ({id})
                        </strong>{' '}
                        {sentenceMap[id]?.text}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="font-semibold">
                    {(question.accepted_answers && question.accepted_answers[0]) ||
                      question.correct_answer}
                  </div>
                )}
              </div>
            )}

            {question.explanation && (
              <div
                className={`-mx-3 px-3 py-2.5 border-y sm:mx-0 sm:p-3.5 sm:rounded-lg sm:border text-[15px] sm:text-base leading-relaxed ${
                  isLightMode
                    ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                    : 'bg-[#101c42] border-sky-500/35 text-slate-200'
                }`}
              >
                <span
                  className={`font-bold mr-1.5 inline-flex items-center gap-1 align-baseline ${
                    isLightMode ? 'text-blue-700' : 'text-sky-300'
                  }`}
                >
                  <Brain size={16} className="shrink-0 inline" />
                  Giải thích:
                </span>
                {renderRichText(question.explanation)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SentenceReorderQuestion;
