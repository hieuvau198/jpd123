// src/components/exam/questions/SentenceReorderQuestion.jsx
import React, { useMemo } from 'react';
import { RotateCcw, ArrowUp, ArrowDown, Brain } from 'lucide-react';
import { joinWordTokens, renderRichText } from '@/features/practice/exams/components/examUtils';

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
}) => {
  const isSentenceMode = question.mode === 'sentences';

  const cardBg = isLightMode
    ? 'bg-white border-slate-200 text-slate-800'
    : 'bg-[#090f33] border-slate-800 text-slate-100';

  const statusBorder = submitted
    ? result?.isCorrect
      ? isLightMode
        ? 'border-emerald-400 ring-1 ring-emerald-200'
        : 'border-emerald-500/70'
      : isLightMode
      ? 'border-rose-400 ring-1 ring-rose-200'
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

  const hasAnswer = isSentenceMode
    ? Array.isArray(value) && value.length > 0
    : selectedTokens.length > 0;

  return (
    <div
      id={embedded ? undefined : `exam-q-${qNumber}`}
      className={
        embedded
          ? 'transition-all'
          : `rounded-xl border p-4 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`
      }
    >
      <div className="flex items-start gap-3">
        {!embedded && (
          <span
            className={`shrink-0 inline-flex items-center justify-center min-w-[32px] h-8 px-2 rounded-lg text-sm font-bold ${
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
            {qNumber}
          </span>
        )}

        <div className="flex-1 flex flex-col gap-3">
          {question.prompt && (
            <div className="text-base sm:text-[17px] font-medium leading-relaxed">
              {renderRichText(question.prompt)}
            </div>
          )}

          {question.meaning && (
            <div
              className={`text-sm px-3 py-2 rounded-lg border ${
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
            /* SENTENCE / DIALOGUE ORDERING MODE */
            <div className="flex flex-col gap-2.5">
              <div className="text-xs text-slate-400">
                Dùng mũi tên lên/xuống để sắp xếp đúng thứ tự (sau khi đổi vị trí, đáp án được tự động lưu).
              </div>
              {currentSentenceOrder.map((itemId, idx) => {
                const item = sentenceMap[itemId];
                if (!item) return null;
                return (
                  <div
                    key={itemId}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border transition-all ${
                      isLightMode
                        ? 'bg-slate-50 border-slate-200 text-slate-800'
                        : 'bg-[#05081f] border-slate-800 text-slate-100'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="flex-1 text-sm sm:text-base leading-relaxed">
                      <strong className="mr-1.5 text-indigo-500">{item.id}.</strong>
                      {renderRichText(item.text)}
                    </div>
                    {!submitted && (
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSentence(idx, -1)}
                          className={`p-1.5 rounded-lg border transition-all disabled:opacity-30 ${
                            isLightMode
                              ? 'bg-white border-slate-300 hover:border-indigo-500 text-slate-700'
                              : 'bg-slate-900 border-slate-700 hover:border-cyan-400 text-slate-200'
                          }`}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === currentSentenceOrder.length - 1}
                          onClick={() => handleMoveSentence(idx, 1)}
                          className={`p-1.5 rounded-lg border transition-all disabled:opacity-30 ${
                            isLightMode
                              ? 'bg-white border-slate-300 hover:border-indigo-500 text-slate-700'
                              : 'bg-slate-900 border-slate-700 hover:border-cyan-400 text-slate-200'
                          }`}
                        >
                          <ArrowDown size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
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
                      className="text-xs font-semibold text-indigo-500 hover:text-indigo-700 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw size={12} /> Xếp lại
                    </button>
                  )}
                </div>

                <div
                  className={`min-h-[64px] p-3 rounded-xl border-2 flex flex-wrap items-center gap-2 transition-all ${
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
                    <span className="text-sm italic text-slate-400 mx-auto">
                      Bấm các từ bên dưới theo đúng thứ tự để ghép câu
                    </span>
                  ) : (
                    selectedTokens.map((tok) => (
                      <button
                        key={tok.id}
                        type="button"
                        disabled={submitted}
                        onClick={() => handleRemoveWord(tok)}
                        className={`px-3 py-1.5 rounded-lg text-sm sm:text-base font-semibold border transition-all ${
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
                  <div className="mt-1.5 text-xs text-slate-500">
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
                  className={`p-3 rounded-xl border min-h-[58px] flex flex-wrap items-center gap-2 ${
                    isLightMode
                      ? 'bg-slate-100/70 border-slate-200'
                      : 'bg-[#04071a] border-slate-800'
                  }`}
                >
                  {availableTokens.length === 0 ? (
                    <span className="text-xs italic text-slate-400 mx-auto">
                      Đã chọn hết tất cả các từ
                    </span>
                  ) : (
                    availableTokens.map((tok) => (
                      <button
                        key={tok.id}
                        type="button"
                        disabled={submitted}
                        onClick={() => handleAddWord(tok)}
                        className={`px-3 py-1.5 rounded-lg text-sm sm:text-base font-medium border border-b-2 transition-all ${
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

          {/* Post-submission result & explanation */}
          {submitted && (
            <div className="flex flex-col gap-2 mt-1">
              {!result?.isCorrect && (
                <div
                  className={`p-3 rounded-lg border text-sm ${
                    isLightMode
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-[#063024] border-emerald-500/50 text-emerald-100'
                  }`}
                >
                  <span
                    className={`font-bold text-xs uppercase tracking-wider block mb-1 ${
                      isLightMode ? 'text-emerald-700' : 'text-emerald-300'
                    }`}
                  >
                    Đáp án đúng:
                  </span>
                  {isSentenceMode ? (
                    <div className="flex flex-col gap-1">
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
                  className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
                    isLightMode
                      ? 'bg-blue-50/70 border-blue-200 text-slate-800'
                      : 'bg-[#101c42] border-sky-500/35 text-slate-200'
                  }`}
                >
                  <Brain
                    size={16}
                    className={`shrink-0 mt-0.5 ${isLightMode ? 'text-blue-600' : 'text-sky-400'}`}
                  />
                  <div className="leading-relaxed">
                    <span
                      className={`font-bold mr-1 ${isLightMode ? 'text-blue-700' : 'text-sky-300'}`}
                    >
                      Giải thích:
                    </span>
                    {renderRichText(question.explanation)}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SentenceReorderQuestion;
