import React, { useMemo, useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  Lightbulb,
  Brain,
  RotateCcw,
  ArrowRight,
  PenLine,
  MousePointerClick,
  Sparkles,
  ArrowUp,
  ArrowDown,
  X,
  BookOpen,
  HelpCircle,
  ListOrdered,
  BookMarked,
} from 'lucide-react';
import {
  getQuestionBlanks,
  getSentenceOrderItems,
  getReadingSubQuestions,
  joinWordTokens,
  shuffleDistinct,
} from '@/features/practice/learning/utils/learnUtils';
import { InlineFormattedText } from './TheoryBlockRenderer';

const QUESTION_TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  fill_blank: 'Điền từ',
  error_correction: 'Sửa lỗi sai tự luận',
  write_sentence: 'Viết câu',
  word_order: 'Sắp xếp từ',
  sentence_order: 'Sắp xếp câu',
  reading_comprehension: 'Đọc hiểu',
};

const LearnQuestionCard = ({
  question,
  questionIndex,
  totalQuestions,
  answer,
  onChange,
  checked,
  gradeResult,
  onSubmitShortcut,
  isLightMode = true,
  hideQuestionNumber = false,
  isUnanswered = false,
}) => {
  const [showHint, setShowHint] = useState(false);
  const [readingMobileTab, setReadingMobileTab] = useState(checked ? 'questions' : 'passage');
  const [showGlossary, setShowGlossary] = useState(false);

  useEffect(() => {
    setShowHint(false);
    setReadingMobileTab(checked ? 'questions' : 'passage');
    setShowGlossary(false);
  }, [question?.id, questionIndex]);

  // Shuffled tokens for word_order
  const wordTokens = useMemo(() => {
    if (question?.type !== 'word_order') return [];
    const rawWords = Array.isArray(question.words) ? question.words : [];
    const shuffled = shuffleDistinct(rawWords);
    return shuffled.map((word, idx) => ({ id: `${question.id || 'wo'}_${idx}_${word}`, word }));
  }, [question?.id, question?.type, question?.words]);

  // Shuffled sentences for sentence_order
  const sentenceOrderItems = useMemo(() => {
    if (question?.type !== 'sentence_order') return [];
    const normalized = getSentenceOrderItems(question);
    return shuffleDistinct(normalized);
  }, [question?.id, question?.type, question?.sentences, question?.items]);

  const cardSurface = isLightMode
    ? 'bg-white sm:border-slate-200 text-slate-800'
    : 'bg-[#08102d] sm:border-slate-800 text-slate-100';

  const inputBase = isLightMode
    ? 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500 focus:bg-white'
    : 'bg-[#05081f] border-slate-700 text-white focus:border-cyan-400';

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !checked && onSubmitShortcut) {
      e.preventDefault();
      onSubmitShortcut();
    }
  };

  const renderMultipleChoice = () => {
    const rawOptions = question.options || [];
    const options = rawOptions.map((opt, idx) =>
      typeof opt === 'object'
        ? opt
        : { id: String.fromCharCode(65 + idx), text: String(opt) }
    );
    const correctId = String(question.correct_answer || question.correct_option_id || '')
      .trim()
      .toUpperCase();

    return (
      <div className="flex flex-col gap-2.5 sm:gap-3">
        {question.prompt && (
          <div
            className={`text-[15px] sm:text-lg font-semibold leading-relaxed px-3 py-2.5 sm:p-4 rounded-xl border ${
              isLightMode
                ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
                : 'bg-[#05081f] border-slate-800 text-slate-100'
            }`}
          >
            <InlineFormattedText content={question.prompt} isLightMode={isLightMode} />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
          {options.map((opt) => {
            const optId = String(opt.id).trim().toUpperCase();
            const isSelected = String(answer || '').trim().toUpperCase() === optId;
            const isCorrectOpt = optId === correctId;

            let btnStyle = isLightMode
              ? 'bg-white border-slate-200 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/40'
              : 'bg-[#0b1438] border-slate-700 text-slate-200 hover:border-cyan-400/70';

            if (checked) {
              if (isCorrectOpt) {
                btnStyle = isLightMode
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold ring-1 ring-emerald-300'
                  : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold';
              } else if (isSelected && !isCorrectOpt) {
                btnStyle = isLightMode
                  ? 'bg-rose-50 border-rose-500 text-rose-900 ring-1 ring-rose-300'
                  : 'bg-rose-950/60 border-rose-500 text-rose-200';
              } else {
                btnStyle = isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-400'
                  : 'bg-[#060b21] border-slate-800 text-slate-500';
              }
            } else if (isSelected) {
              btnStyle = isLightMode
                ? 'bg-indigo-50 border-indigo-600 text-indigo-950 font-semibold ring-1 ring-indigo-200'
                : 'bg-indigo-950/70 border-cyan-400 text-cyan-100 font-semibold ring-1 ring-cyan-400/40';
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={checked}
                onClick={() => onChange(opt.id)}
                className={`px-3 py-2.5 sm:p-3.5 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-2.5 text-sm sm:text-[15px] ${
                  checked ? 'cursor-default' : 'cursor-pointer'
                } ${btnStyle}`}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
                      checked && isCorrectOpt
                        ? 'bg-emerald-600 text-white'
                        : checked && isSelected && !isCorrectOpt
                        ? 'bg-rose-600 text-white'
                        : isSelected
                        ? 'bg-indigo-600 text-white'
                        : isLightMode
                        ? 'bg-slate-100 text-slate-600'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {opt.id}
                  </span>
                  <span className="leading-snug pt-0.5 break-words">
                    <InlineFormattedText content={opt.text} isLightMode={isLightMode} />
                  </span>
                </div>

                {checked && isCorrectOpt && (
                  <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
                )}
                {checked && isSelected && !isCorrectOpt && (
                  <XCircle size={18} className="text-rose-500 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderFillBlank = () => {
    const blanks = getQuestionBlanks(question);
    const values = Array.isArray(answer) ? answer : blanks.map(() => '');
    const prompt = question.prompt || '';
    const blankTokens = prompt.split(/_{3,}/);
    const inlineCount = blankTokens.length - 1;
    const useInline = inlineCount > 0 && inlineCount === blanks.length;

    const handleBlankChange = (idx, nextVal) => {
      const next = blanks.map((_, i) => (i === idx ? nextVal : values[i] || ''));
      onChange(next);
    };

    const getBlankInputClass = (idx) => {
      if (!checked) return inputBase;
      const ok = gradeResult?.blankResults?.[idx]?.isCorrect;
      if (ok) {
        return isLightMode
          ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold'
          : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold';
      }
      return isLightMode
        ? 'bg-rose-50 border-rose-500 text-rose-900 font-semibold'
        : 'bg-rose-950/60 border-rose-500 text-rose-200 font-semibold';
    };

    return (
      <div className="flex flex-col gap-3">
        <div
          className={`p-3 sm:p-4 rounded-xl border text-[15px] sm:text-lg font-medium leading-[2.1] sm:leading-[2.3] ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
              : 'bg-[#05081f] border-slate-800 text-slate-100'
          }`}
        >
          {useInline ? (
            <div>
              {blankTokens.map((chunk, idx) => (
                <React.Fragment key={idx}>
                  <InlineFormattedText content={chunk} isLightMode={isLightMode} />
                  {idx < blanks.length && (
                    <input
                      type="text"
                      disabled={checked}
                      value={values[idx] || ''}
                      onChange={(e) => handleBlankChange(idx, e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={blanks[idx].placeholder}
                      autoComplete="off"
                      spellCheck={false}
                      className={`inline-block mx-1 px-2.5 py-0.5 rounded-lg border-2 text-center text-sm sm:text-base min-w-[96px] w-[126px] sm:w-[160px] max-w-full outline-none transition-all align-baseline leading-normal ${getBlankInputClass(
                        idx
                      )}`}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <div>
                <InlineFormattedText content={prompt} isLightMode={isLightMode} />
              </div>
              <div className="flex flex-col gap-2">
                {blanks.map((blank, idx) => (
                  <div key={blank.id} className="flex items-center gap-2">
                    {blanks.length > 1 && (
                      <span className="text-xs font-bold uppercase text-indigo-500 w-14 shrink-0">
                        Ô {idx + 1}
                      </span>
                    )}
                    <input
                      type="text"
                      disabled={checked}
                      value={values[idx] || ''}
                      onChange={(e) => handleBlankChange(idx, e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={blank.placeholder}
                      autoComplete="off"
                      spellCheck={false}
                      className={`w-full sm:max-w-md px-3 py-2 rounded-xl border-2 text-sm sm:text-base outline-none transition-all ${getBlankInputClass(
                        idx
                      )}`}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {checked && !gradeResult?.isCorrect && (
          <div
            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="font-bold text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
              Đáp án đúng:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {blanks.map((b, idx) => (
                <span
                  key={b.id}
                  className={`px-2 py-0.5 rounded-lg font-bold border ${
                    isLightMode
                      ? 'bg-white border-emerald-300 text-emerald-800'
                      : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-200'
                  }`}
                >
                  {blanks.length > 1 ? `(${idx + 1}) ` : ''}
                  {b.accepted_answers.join(' / ')}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderErrorCorrection = () => {
    const parts = question.sentence_parts || [];
    const selectedPartId = answer?.partId || '';
    const typedCorrection = answer?.correction || '';
    const selectedPart = parts.find((p) => p.id === selectedPartId);
    const correctPartId = question.error_part_id;

    const handleSelectPart = (partId) => {
      if (checked) return;
      onChange({
        partId,
        correction: partId === selectedPartId ? typedCorrection : '',
      });
    };

    const handleCorrectionChange = (val) => {
      if (checked) return;
      onChange({
        partId: selectedPartId,
        correction: val,
      });
    };

    return (
      <div className="flex flex-col gap-2.5 sm:gap-3">
        <div
          className={`flex items-center gap-1.5 text-xs font-medium ${
            isLightMode ? 'text-indigo-700' : 'text-cyan-300'
          }`}
        >
          <MousePointerClick size={14} className="shrink-0" />
          <span>Chạm phần highlight bị sai rồi nhập cách sửa đúng.</span>
        </div>

        {/* Interactive Sentence */}
        <div
          className={`p-3 sm:p-4 rounded-xl border text-[15px] sm:text-lg font-medium leading-[2.1] sm:leading-[2.3] ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
              : 'bg-[#05081f] border-slate-800 text-slate-100'
          }`}
        >
          {parts.map((part, idx) => {
            if (!part.selectable) {
              return <React.Fragment key={idx}>{part.text}</React.Fragment>;
            }

            const isSelected = selectedPartId === part.id;
            const isRealError = part.id === correctPartId;

            let chipClass = isLightMode
              ? 'bg-amber-100/80 border-amber-400 text-slate-900 hover:bg-indigo-100 hover:border-indigo-500'
              : 'bg-amber-500/20 border-amber-400/70 text-amber-100 hover:bg-cyan-500/25 hover:border-cyan-400';

            if (checked) {
              if (isRealError) {
                chipClass = isLightMode
                  ? 'bg-emerald-100 border-emerald-600 text-emerald-950 font-bold ring-1 ring-emerald-300'
                  : 'bg-emerald-900/70 border-emerald-400 text-emerald-100 font-bold';
              } else if (isSelected && !isRealError) {
                chipClass = isLightMode
                  ? 'bg-rose-100 border-rose-500 text-rose-900 font-bold line-through'
                  : 'bg-rose-900/70 border-rose-400 text-rose-200 font-bold line-through';
              } else {
                chipClass = isLightMode
                  ? 'bg-slate-100 border-slate-300 text-slate-500'
                  : 'bg-slate-800/60 border-slate-700 text-slate-400';
              }
            } else if (isSelected) {
              chipClass = isLightMode
                ? 'bg-indigo-600 border-indigo-700 text-white font-bold shadow-xs'
                : 'bg-cyan-500 border-cyan-300 text-slate-950 font-bold shadow-xs';
            }

            return (
              <button
                key={part.id || idx}
                type="button"
                disabled={checked}
                onClick={() => handleSelectPart(part.id)}
                className={`inline-block mx-0.5 px-2 py-0.5 rounded-lg border-b-2 border transition-all align-baseline leading-snug ${
                  checked ? 'cursor-default' : 'cursor-pointer'
                } ${chipClass}`}
              >
                {part.text}
              </button>
            );
          })}
        </div>

        {/* Correction Input Area */}
        {selectedPart ? (
          <div
            className={`p-3 sm:p-3.5 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 transition-all ${
              checked
                ? gradeResult?.isCorrect
                  ? isLightMode
                    ? 'bg-emerald-50 border-emerald-400'
                    : 'bg-emerald-950/40 border-emerald-500'
                  : isLightMode
                  ? 'bg-rose-50 border-rose-400'
                  : 'bg-rose-950/40 border-rose-500'
                : isLightMode
                ? 'bg-indigo-50/70 border-indigo-300'
                : 'bg-indigo-950/40 border-cyan-500/50'
            }`}
          >
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-wider opacity-75">Sửa:</span>
              <span
                className={`px-2 py-0.5 rounded-lg text-xs sm:text-sm font-bold border ${
                  isLightMode
                    ? 'bg-white border-rose-300 text-rose-700 line-through'
                    : 'bg-rose-950/70 border-rose-500/50 text-rose-300 line-through'
                }`}
              >
                {selectedPart.text}
              </span>
              <ArrowRight size={14} className="text-indigo-500 shrink-0" />
            </div>

            <input
              type="text"
              disabled={checked}
              value={typedCorrection}
              onChange={(e) => handleCorrectionChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhập từ / cụm từ đúng..."
              autoComplete="off"
              spellCheck={false}
              autoFocus
              className={`flex-1 px-3 py-1.5 sm:py-2 rounded-xl border-2 text-sm sm:text-base font-semibold outline-none transition-all ${inputBase}`}
            />
          </div>
        ) : !checked ? (
          <div
            className={`p-2.5 rounded-xl border border-dashed text-center text-xs italic ${
              isLightMode
                ? 'border-slate-300 text-slate-500 bg-slate-50/60'
                : 'border-slate-700 text-slate-400 bg-slate-900/40'
            }`}
          >
            Bấm vào cụm từ được highlight phía trên để nhập phần sửa lỗi.
          </div>
        ) : null}

        {/* Detailed error correction feedback */}
        {checked && !gradeResult?.isCorrect && (
          <div
            className={`p-3 rounded-xl border text-xs sm:text-sm flex flex-col gap-1.5 ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
            }`}
          >
            {!isUnanswered && (
              <div className="font-semibold text-rose-600 dark:text-rose-400">
                {gradeResult?.isPartCorrect
                  ? 'Đúng vị trí lỗi sai, nhưng phần sửa chưa chính xác.'
                  : 'Chưa chọn đúng vị trí lỗi sai trong câu.'}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Sửa đúng:
              </span>
              <span className="line-through text-rose-600 font-semibold">
                {gradeResult?.errorText}
              </span>
              <ArrowRight size={13} />
              <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold">
                {(gradeResult?.acceptedCorrections || []).join(' / ')}
              </span>
            </div>
            {gradeResult?.correctSentence && (
              <div className="text-xs sm:text-sm opacity-90">
                <strong>Câu đúng:</strong> {gradeResult.correctSentence}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderWriteSentence = () => {
    const inputClass = checked
      ? gradeResult?.isCorrect
        ? isLightMode
          ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
          : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-semibold'
        : isLightMode
        ? 'bg-rose-50 border-rose-500 text-rose-900'
        : 'bg-rose-950/60 border-rose-500 text-rose-200'
      : inputBase;

    return (
      <div className="flex flex-col gap-2.5 sm:gap-3">
        <div
          className={`p-3 sm:p-4 rounded-xl border ${
            isLightMode
              ? 'bg-slate-50/90 border-slate-200/80 text-slate-900'
              : 'bg-[#05081f] border-slate-800 text-slate-100'
          }`}
        >
          <div className="text-[15px] sm:text-lg font-semibold leading-relaxed flex flex-wrap items-center gap-2">
            <InlineFormattedText content={question.prompt} isLightMode={isLightMode} />
            {question.keyword && (
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-extrabold uppercase border ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-amber-950/60 border-amber-500/50 text-amber-300'
                }`}
              >
                ({question.keyword})
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-indigo-600 dark:text-cyan-400 shrink-0">
            <PenLine size={15} />
            <span>→</span>
            {question.prefix && (
              <span
                className={`px-2.5 py-1 rounded-lg border text-sm sm:text-base font-bold ${
                  isLightMode
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                    : 'bg-indigo-950/60 border-indigo-500/40 text-indigo-200'
                }`}
              >
                {question.prefix}
              </span>
            )}
          </div>

          <div className="flex-1 flex items-center gap-1.5">
            <input
              type="text"
              disabled={checked}
              value={answer || ''}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                question.prefix
                  ? 'Viết tiếp phần còn lại...'
                  : 'Nhập câu hoàn chỉnh...'
              }
              autoComplete="off"
              spellCheck={false}
              className={`w-full px-3 py-2.5 rounded-xl border-2 text-sm sm:text-base outline-none transition-all ${inputClass}`}
            />
            {question.suffix && (
              <span className="font-bold text-base text-slate-500 shrink-0">{question.suffix}</span>
            )}
          </div>
        </div>

        {checked && !gradeResult?.isCorrect && (gradeResult?.acceptedAnswers || []).length > 0 && (
          <div
            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="font-bold text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-0.5">
              Đáp án chuẩn:
            </div>
            <div className="font-bold text-sm sm:text-base">{gradeResult.acceptedAnswers[0]}</div>
            {gradeResult.acceptedAnswers.length > 1 && (
              <div className="text-xs opacity-80 mt-1">
                Cũng chấp nhận: {gradeResult.acceptedAnswers.slice(1).join(' | ')}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderWordOrder = () => {
    const selectedTokens = Array.isArray(answer) ? answer : [];
    const selectedIds = new Set(selectedTokens.map((t) => t.id));
    const availableTokens = wordTokens.filter((t) => !selectedIds.has(t.id));

    const handleAdd = (tok) => {
      if (checked) return;
      onChange([...selectedTokens, tok]);
    };

    const handleRemove = (tok) => {
      if (checked) return;
      onChange(selectedTokens.filter((t) => t.id !== tok.id));
    };

    const handleReset = () => {
      if (checked) return;
      onChange([]);
    };

    return (
      <div className="flex flex-col gap-3">
        {question.prompt && (
          <div
            className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium ${
              isLightMode
                ? 'bg-indigo-50/70 border-indigo-100 text-indigo-950'
                : 'bg-indigo-950/40 border-indigo-800/60 text-indigo-200'
            }`}
          >
            <span className="font-bold mr-1">Gợi ý:</span>
            <InlineFormattedText content={question.prompt} isLightMode={isLightMode} />
          </div>
        )}

        {/* Assembled sentence zone */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Câu của bạn
            </span>
            {!checked && selectedTokens.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-500 cursor-pointer bg-transparent border-none p-0"
              >
                <RotateCcw size={12} />
                <span>Xếp lại</span>
              </button>
            )}
          </div>

          <div
            className={`min-h-[54px] p-2.5 sm:p-3 rounded-xl border-2 flex flex-wrap items-center gap-1.5 sm:gap-2 transition-all ${
              checked
                ? gradeResult?.isCorrect
                  ? isLightMode
                    ? 'bg-emerald-50 border-emerald-400'
                    : 'bg-emerald-950/40 border-emerald-500'
                  : isLightMode
                  ? 'bg-rose-50 border-rose-400'
                  : 'bg-rose-950/40 border-rose-500'
                : isLightMode
                ? 'bg-slate-50 border-dashed border-slate-300'
                : 'bg-[#05081f] border-dashed border-slate-700'
            }`}
          >
            {selectedTokens.length === 0 ? (
              <span className="text-xs sm:text-sm italic text-slate-400 mx-auto">
                Chạm các từ bên dưới theo đúng thứ tự
              </span>
            ) : (
              selectedTokens.map((tok) => (
                <button
                  key={tok.id}
                  type="button"
                  disabled={checked}
                  onClick={() => handleRemove(tok)}
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-sm font-bold border transition-all ${
                    checked
                      ? gradeResult?.isCorrect
                        ? 'bg-emerald-600 border-emerald-600 text-white cursor-default'
                        : 'bg-rose-600 border-rose-600 text-white cursor-default'
                      : 'bg-indigo-600 border-indigo-600 text-white hover:bg-rose-500 hover:border-rose-500 cursor-pointer shadow-xs'
                  }`}
                >
                  {tok.word}
                </button>
              ))
            )}
          </div>

          {selectedTokens.length > 0 && (
            <div className={`mt-1.5 text-xs ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
              <strong className={isLightMode ? 'text-slate-800' : 'text-slate-200'}>
                {joinWordTokens(selectedTokens)}
              </strong>
            </div>
          )}
        </div>

        {/* Word Bank */}
        {!checked && (
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Kho từ
            </span>
            <div
              className={`p-2.5 sm:p-3 rounded-xl border min-h-[48px] flex flex-wrap items-center gap-1.5 sm:gap-2 ${
                isLightMode
                  ? 'bg-slate-100/80 border-slate-200'
                  : 'bg-[#04081a] border-slate-800'
              }`}
            >
              {availableTokens.length === 0 ? (
                <span className="text-xs italic text-slate-400 mx-auto">Đã chọn hết các từ</span>
              ) : (
                availableTokens.map((tok) => (
                  <button
                    key={tok.id}
                    type="button"
                    disabled={checked}
                    onClick={() => handleAdd(tok)}
                    className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg text-sm font-semibold border border-b-2 transition-all ${
                      isLightMode
                        ? 'bg-white border-slate-300 text-slate-800 hover:border-indigo-500 hover:text-indigo-700 cursor-pointer shadow-2xs'
                        : 'bg-[#0d1642] border-slate-700 text-slate-100 hover:border-cyan-400 hover:text-cyan-300 cursor-pointer'
                    }`}
                  >
                    {tok.word}
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {checked && !gradeResult?.isCorrect && (gradeResult?.acceptedAnswers || []).length > 0 && (
          <div
            className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="font-bold text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-0.5">
              Thứ tự đúng:
            </div>
            <div className="font-bold text-sm sm:text-base">{gradeResult.acceptedAnswers[0]}</div>
          </div>
        )}
      </div>
    );
  };

  const renderSentenceOrder = () => {
    const allItems = getSentenceOrderItems(question);
    const itemMap = allItems.reduce((acc, it) => {
      acc[it.id] = it;
      return acc;
    }, {});

    const selectedIds = Array.isArray(answer) ? answer.map((id) => String(id)) : [];
    const selectedSet = new Set(selectedIds);
    const availableItems = sentenceOrderItems.filter((it) => !selectedSet.has(it.id));

    const handleAddSentence = (id) => {
      if (checked) return;
      onChange([...selectedIds, id]);
    };

    const handleRemoveSentence = (id) => {
      if (checked) return;
      onChange(selectedIds.filter((sId) => sId !== id));
    };

    const handleMoveSentence = (idx, direction) => {
      if (checked) return;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= selectedIds.length) return;
      const next = [...selectedIds];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      onChange(next);
    };

    const handleResetOrder = () => {
      if (checked) return;
      onChange([]);
    };

    const showSideBySideCorrect = checked && !gradeResult?.isCorrect;
    const correctOrderIds = gradeResult?.correctOrder || question.correct_order || [];

    return (
      <div className="flex flex-col gap-3">
        {question.context && (
          <div
            className={`px-3 py-2 rounded-xl border text-xs sm:text-sm font-medium ${
              isLightMode
                ? 'bg-indigo-50/70 border-indigo-100 text-indigo-950'
                : 'bg-indigo-950/40 border-indigo-800/60 text-indigo-200'
            }`}
          >
            <span className="font-bold mr-1">Ngữ cảnh:</span>
            <InlineFormattedText content={question.context} isLightMode={isLightMode} />
          </div>
        )}

        <div
          className={`grid grid-cols-1 ${
            !checked || showSideBySideCorrect ? 'lg:grid-cols-2' : ''
          } gap-3 sm:gap-4 items-start`}
        >
          {/* Assembled Sentence Sequence */}
          <div className={`flex flex-col gap-1.5 ${!checked ? 'order-1 lg:order-2' : 'order-1'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <ListOrdered size={13} className="text-indigo-500" />
                <span>
                  Thứ tự của bạn ({selectedIds.length}/{allItems.length})
                </span>
              </span>
              {!checked && selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetOrder}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-cyan-400 hover:text-indigo-500 cursor-pointer bg-transparent border-none p-0"
                >
                  <RotateCcw size={12} />
                  <span>Xếp lại</span>
                </button>
              )}
            </div>

            <div
              className={`min-h-[84px] p-2.5 sm:p-3.5 rounded-xl border-2 flex flex-col gap-2 transition-all ${
                checked
                  ? gradeResult?.isCorrect
                    ? isLightMode
                      ? 'bg-emerald-50/60 border-emerald-400'
                      : 'bg-emerald-950/30 border-emerald-500'
                    : isLightMode
                    ? 'bg-rose-50/50 border-rose-300'
                    : 'bg-rose-950/25 border-rose-500/70'
                  : isLightMode
                  ? 'bg-slate-50 border-dashed border-slate-300'
                  : 'bg-[#05081f] border-dashed border-slate-700'
              }`}
            >
              {selectedIds.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center py-4 text-center text-xs sm:text-sm italic text-slate-400">
                  <span>Chạm từng câu bên dưới theo thứ tự đúng.</span>
                </div>
              ) : (
                selectedIds.map((id, idx) => {
                  const item = itemMap[id];
                  if (!item) return null;
                  const posRes = gradeResult?.positionResults?.[idx];
                  const isPosCorrect = checked && posRes?.isCorrect;
                  const isPosWrong = checked && posRes && !posRes.isCorrect;

                  const rowClass = checked
                    ? isPosCorrect
                      ? isLightMode
                        ? 'bg-white border-emerald-400 text-slate-900'
                        : 'bg-emerald-950/50 border-emerald-500/70 text-emerald-100'
                      : isLightMode
                      ? 'bg-white border-rose-400 text-slate-900'
                      : 'bg-rose-950/50 border-rose-500/70 text-rose-100'
                    : isLightMode
                    ? 'bg-white border-indigo-200 text-slate-900 shadow-2xs'
                    : 'bg-[#0d1642] border-indigo-500/40 text-slate-100';

                  return (
                    <div
                      key={id}
                      className={`p-2.5 sm:p-3 rounded-xl border-2 flex items-start gap-2 transition-all ${rowClass}`}
                    >
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${
                          isPosCorrect
                            ? 'bg-emerald-600 text-white'
                            : isPosWrong
                            ? 'bg-rose-600 text-white'
                            : 'bg-indigo-600 text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>

                      <div className="flex-1 min-w-0 text-[13px] sm:text-[15px] leading-relaxed">
                        {item.speaker && (
                          <span
                            className={`inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold align-middle ${
                              isLightMode
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-indigo-900/70 text-cyan-200'
                            }`}
                          >
                            {item.speaker}
                          </span>
                        )}
                        <InlineFormattedText content={item.text} isLightMode={isLightMode} />
                        {isPosWrong && posRes.correctPosition > 0 && (
                          <div className="mt-1">
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                                isLightMode
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-rose-900/60 text-rose-300'
                              }`}
                            >
                              Vị trí đúng: #{posRes.correctPosition}
                            </span>
                          </div>
                        )}
                      </div>

                      {!checked ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSentence(idx, -1)}
                            title="Di chuyển lên"
                            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                              isLightMode
                                ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-400 hover:text-indigo-600'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400'
                            }`}
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedIds.length - 1}
                            onClick={() => handleMoveSentence(idx, 1)}
                            title="Di chuyển xuống"
                            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                              isLightMode
                                ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-400 hover:text-indigo-600'
                                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400'
                            }`}
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveSentence(id)}
                            title="Bỏ chọn câu này"
                            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                              isLightMode
                                ? 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-500 hover:text-white'
                                : 'bg-rose-950/60 border-rose-500/40 text-rose-300 hover:bg-rose-600 hover:text-white'
                            }`}
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <div className="shrink-0 mt-0.5">
                          {isPosCorrect ? (
                            <CheckCircle2 size={17} className="text-emerald-500" />
                          ) : (
                            <XCircle size={17} className="text-rose-500" />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Available Sentences Bank (while doing) */}
          {!checked && (
            <div className="flex flex-col gap-1.5 order-2 lg:order-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Kho câu ({availableItems.length} còn lại)
              </span>
              <div
                className={`p-2.5 sm:p-3.5 rounded-xl border min-h-[84px] flex flex-col gap-2 ${
                  isLightMode
                    ? 'bg-slate-100/80 border-slate-200'
                    : 'bg-[#04081a] border-slate-800'
                }`}
              >
                {availableItems.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center py-4 text-center text-xs italic text-emerald-600 dark:text-emerald-400 font-medium">
                    Đã chọn đủ các câu! Dùng ↑ ↓ để chỉnh hoặc bấm Kiểm tra.
                  </div>
                ) : (
                  availableItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAddSentence(item.id)}
                      className={`w-full p-2.5 sm:p-3 rounded-xl border-2 text-left transition-all flex items-start gap-2 cursor-pointer ${
                        isLightMode
                          ? 'bg-white border-slate-200 text-slate-800 hover:border-indigo-500 hover:bg-indigo-50/40 shadow-2xs'
                          : 'bg-[#0b1438] border-slate-700 text-slate-100 hover:border-cyan-400'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-xs font-extrabold uppercase shrink-0 mt-0.5 ${
                          isLightMode
                            ? 'bg-slate-100 text-slate-600'
                            : 'bg-slate-800 text-cyan-300'
                        }`}
                      >
                        {item.label || item.id}
                      </span>
                      <div className="flex-1 min-w-0 text-[13px] sm:text-[15px] leading-relaxed">
                        {item.speaker && (
                          <span
                            className={`inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold align-middle ${
                              isLightMode
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-amber-950/70 text-amber-300'
                            }`}
                          >
                            {item.speaker}
                          </span>
                        )}
                        <InlineFormattedText content={item.text} isLightMode={isLightMode} />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Side-by-side Correct Order (when checked & wrong) */}
          {showSideBySideCorrect && correctOrderIds.length > 0 && (
            <div className="flex flex-col gap-1.5 order-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <CheckCircle2 size={13} />
                <span>Thứ tự đúng</span>
              </span>
              <div
                className={`p-2.5 sm:p-3.5 rounded-xl border-2 flex flex-col gap-2 ${
                  isLightMode
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-emerald-950/30 border-emerald-500/50'
                }`}
              >
                {correctOrderIds.map((id, idx) => {
                  const item = itemMap[id];
                  if (!item) return null;
                  return (
                    <div
                      key={id}
                      className={`p-2.5 rounded-xl border flex items-start gap-2 ${
                        isLightMode
                          ? 'bg-white border-emerald-200 text-slate-900'
                          : 'bg-[#081b2a] border-emerald-500/40 text-emerald-100'
                      }`}
                    >
                      <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="flex-1 min-w-0 text-[13px] sm:text-[15px] leading-relaxed">
                        {item.speaker && (
                          <span
                            className={`inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold align-middle ${
                              isLightMode
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-emerald-900/70 text-emerald-200'
                            }`}
                          >
                            {item.speaker}
                          </span>
                        )}
                        <InlineFormattedText content={item.text} isLightMode={isLightMode} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderReadingComprehension = () => {
    const subQuestions = getReadingSubQuestions(question);
    const ansMap = answer && typeof answer === 'object' ? answer : {};
    const answeredCount = subQuestions.filter(
      (sq) => ansMap[sq.id] && String(ansMap[sq.id]).trim() !== ''
    ).length;
    const paragraphs = String(question.passage || '')
      .replace(/\\n/g, '\n')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const glossary = Array.isArray(question.glossary) ? question.glossary : [];

    const handleSelectSubOption = (sqId, optId) => {
      if (checked) return;
      onChange({
        ...ansMap,
        [sqId]: optId,
      });
    };

    const passagePanel = (
      <div
        className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3 lg:sticky lg:top-20 lg:max-h-[calc(100vh-11rem)] lg:overflow-y-auto ${
          isLightMode
            ? 'bg-amber-50/55 border-amber-200/90 text-slate-800'
            : 'bg-[#0b1335] border-amber-500/30 text-slate-100'
        }`}
      >
        {(question.passage_title || glossary.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200/70 dark:border-slate-700">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <BookOpen size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
              {question.passage_title ? (
                <h3
                  className={`text-sm sm:text-base font-extrabold m-0 leading-snug ${
                    isLightMode ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  <InlineFormattedText content={question.passage_title} isLightMode={isLightMode} />
                </h3>
              ) : (
                <span
                  className={`text-xs font-extrabold uppercase tracking-wider ${
                    isLightMode ? 'text-amber-800' : 'text-amber-300'
                  }`}
                >
                  Bài đọc
                </span>
              )}
            </div>
            {glossary.length > 0 && (
              <button
                type="button"
                onClick={() => setShowGlossary((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                  showGlossary
                    ? 'bg-amber-500 text-white border-amber-500'
                    : isLightMode
                    ? 'bg-white border-amber-300 text-amber-800 hover:bg-amber-100'
                    : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
                }`}
              >
                <BookMarked size={12} />
                <span>Từ vựng ({glossary.length})</span>
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-2.5 text-sm sm:text-[15px] leading-[1.75]">
          {paragraphs.map((para, pIdx) => (
            <p key={pIdx} className="m-0">
              <InlineFormattedText content={para} isLightMode={isLightMode} />
            </p>
          ))}
        </div>

        {showGlossary && glossary.length > 0 && (
          <div
            className={`pt-2.5 border-t flex flex-col gap-1.5 ${
              isLightMode ? 'border-amber-200' : 'border-slate-700'
            }`}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Từ vựng
            </div>
            <div className="flex flex-wrap gap-1.5">
              {glossary.map((g, gIdx) => (
                <div
                  key={gIdx}
                  className={`px-2 py-0.5 rounded-lg text-xs border ${
                    isLightMode
                      ? 'bg-white border-amber-200 text-slate-700'
                      : 'bg-slate-900/70 border-slate-700 text-slate-200'
                  }`}
                >
                  <strong className={isLightMode ? 'text-indigo-700' : 'text-cyan-300'}>
                    {g.word}
                  </strong>
                  <span className="mx-1 opacity-60">:</span>
                  <span>{g.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mobile quick button to jump to questions */}
        <div className="lg:hidden pt-1">
          <button
            type="button"
            onClick={() => setReadingMobileTab('questions')}
            className="w-full py-2 px-3 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer border-none"
          >
            <span>Trả lời câu hỏi ({answeredCount}/{subQuestions.length})</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );

    const questionsPanel = (
      <div className="flex flex-col gap-3">
        {subQuestions.map((sq, sqIdx) => {
          const selectedOptId = String(ansMap[sq.id] || '').trim().toUpperCase();
          const subRes = gradeResult?.subResults?.[sqIdx];

          return (
            <div
              key={sq.id}
              className={`p-3 sm:p-4 rounded-xl border flex flex-col gap-2.5 transition-all ${
                checked
                  ? subRes?.isCorrect
                    ? isLightMode
                      ? 'bg-emerald-50/40 border-emerald-300'
                      : 'bg-emerald-950/20 border-emerald-500/50'
                    : isLightMode
                    ? 'bg-rose-50/40 border-rose-300'
                    : 'bg-rose-950/20 border-rose-500/50'
                  : isLightMode
                  ? 'bg-slate-50/70 border-slate-200'
                  : 'bg-[#05081f] border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`text-[13px] sm:text-[15px] font-bold leading-snug ${
                    isLightMode ? 'text-slate-900' : 'text-slate-100'
                  }`}
                >
                  <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold bg-indigo-600 text-white align-middle">
                    {subQuestions.length > 1 ? `Câu ${sqIdx + 1}` : 'Câu hỏi'}
                  </span>
                  <InlineFormattedText content={sq.prompt} isLightMode={isLightMode} />
                </div>

                {checked && (
                  <span className="shrink-0 mt-0.5">
                    {subRes?.isCorrect ? (
                      <CheckCircle2 size={17} className="text-emerald-500" />
                    ) : (
                      <XCircle size={17} className="text-rose-500" />
                    )}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                {sq.options.map((opt) => {
                  const optId = String(opt.id).trim().toUpperCase();
                  const isSelected = selectedOptId === optId;
                  const isCorrectOpt = optId === sq.correct_answer;

                  let btnStyle = isLightMode
                    ? 'bg-white border-slate-200 text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/40'
                    : 'bg-[#0b1438] border-slate-700 text-slate-200 hover:border-cyan-400/70';

                  if (checked) {
                    if (isCorrectOpt) {
                      btnStyle = isLightMode
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold ring-1 ring-emerald-300'
                        : 'bg-emerald-950/60 border-emerald-400 text-emerald-200 font-bold';
                    } else if (isSelected && !isCorrectOpt) {
                      btnStyle = isLightMode
                        ? 'bg-rose-50 border-rose-500 text-rose-900 ring-1 ring-rose-300'
                        : 'bg-rose-950/60 border-rose-500 text-rose-200';
                    } else {
                      btnStyle = isLightMode
                        ? 'bg-slate-50 border-slate-200 text-slate-400'
                        : 'bg-[#060b21] border-slate-800 text-slate-500';
                    }
                  } else if (isSelected) {
                    btnStyle = isLightMode
                      ? 'bg-indigo-50 border-indigo-600 text-indigo-950 font-semibold ring-1 ring-indigo-200'
                      : 'bg-indigo-950/70 border-cyan-400 text-cyan-100 font-semibold ring-1 ring-cyan-400/40';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={checked}
                      onClick={() => handleSelectSubOption(sq.id, opt.id)}
                      className={`w-full px-2.5 py-2 sm:p-2.5 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-2 text-[13px] sm:text-sm ${
                        checked ? 'cursor-default' : 'cursor-pointer'
                      } ${btnStyle}`}
                    >
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-extrabold shrink-0 ${
                            checked && isCorrectOpt
                              ? 'bg-emerald-600 text-white'
                              : checked && isSelected && !isCorrectOpt
                              ? 'bg-rose-600 text-white'
                              : isSelected
                              ? 'bg-indigo-600 text-white'
                              : isLightMode
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {opt.id}
                        </span>
                        <span className="leading-snug pt-0.5 break-words">
                          <InlineFormattedText content={opt.text} isLightMode={isLightMode} />
                        </span>
                      </div>

                      {checked && isCorrectOpt && (
                        <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                      )}
                      {checked && isSelected && !isCorrectOpt && (
                        <XCircle size={16} className="text-rose-500 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {checked && sq.explanation && (
                <div
                  className={`p-2.5 rounded-lg border text-xs sm:text-sm leading-relaxed flex items-start gap-2 ${
                    isLightMode
                      ? 'bg-sky-50 border-sky-200 text-slate-700'
                      : 'bg-[#0b1742] border-cyan-500/30 text-slate-200'
                  }`}
                >
                  <Brain size={14} className="text-sky-500 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-sky-600 dark:text-cyan-300 mr-1">Giải thích:</strong>
                    <InlineFormattedText content={sq.explanation} isLightMode={isLightMode} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );

    return (
      <div className="flex flex-col gap-3">
        {/* Sticky Narrow-screen Tab Switcher */}
        <div
          className={`lg:hidden sticky top-[84px] z-20 grid grid-cols-2 p-1 rounded-xl border shadow-xs ${
            isLightMode ? 'bg-slate-100/95 border-slate-200' : 'bg-[#060d29]/95 border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={() => setReadingMobileTab('passage')}
            className={`py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border-none ${
              readingMobileTab === 'passage'
                ? 'bg-amber-500 text-white shadow-xs'
                : isLightMode
                ? 'bg-transparent text-slate-600'
                : 'bg-transparent text-slate-400'
            }`}
          >
            <BookOpen size={14} />
            <span>Bài đọc</span>
          </button>
          <button
            type="button"
            onClick={() => setReadingMobileTab('questions')}
            className={`py-1.5 px-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer border-none ${
              readingMobileTab === 'questions'
                ? 'bg-indigo-600 text-white shadow-xs'
                : isLightMode
                ? 'bg-transparent text-slate-600'
                : 'bg-transparent text-slate-400'
            }`}
          >
            <HelpCircle size={14} />
            <span>
              Câu hỏi ({answeredCount}/{subQuestions.length})
            </span>
          </button>
        </div>

        {/* Wide-screen split layout / Narrow-screen active tab */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div
            className={`lg:col-span-6 ${
              readingMobileTab === 'passage' ? 'block' : 'hidden lg:block'
            }`}
          >
            {passagePanel}
          </div>
          <div
            className={`lg:col-span-6 ${
              readingMobileTab === 'questions' ? 'block' : 'hidden lg:block'
            }`}
          >
            {questionsPanel}
          </div>
        </div>
      </div>
    );
  };

  const renderBody = () => {
    switch (question.type) {
      case 'multiple_choice':
        return renderMultipleChoice();
      case 'fill_blank':
        return renderFillBlank();
      case 'error_correction':
        return renderErrorCorrection();
      case 'write_sentence':
        return renderWriteSentence();
      case 'word_order':
        return renderWordOrder();
      case 'sentence_order':
        return renderSentenceOrder();
      case 'reading_comprehension':
        return renderReadingComprehension();
      default:
        return <div className="text-rose-500">Không hỗ trợ dạng câu hỏi: {question.type}</div>;
    }
  };

  return (
    <div
      className={`px-3 py-3 sm:p-6 sm:rounded-2xl sm:border sm:shadow-sm flex flex-col gap-3 sm:gap-4 ${cardSurface}`}
    >
      {/* Compact Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {!hideQuestionNumber && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-extrabold">
              Câu {questionIndex + 1}/{totalQuestions}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
              isLightMode
                ? 'bg-slate-100 border-slate-200 text-slate-600'
                : 'bg-slate-800 border-slate-700 text-cyan-300'
            }`}
          >
            {QUESTION_TYPE_LABELS[question.type] || question.type}
          </span>
          {question.review_tag && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                isLightMode
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
              }`}
            >
              <Sparkles size={11} />
              {question.review_tag}
            </span>
          )}
        </div>

        {question.hint && !checked && (
          <button
            type="button"
            onClick={() => setShowHint((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              showHint
                ? 'bg-amber-500 text-white border-amber-500'
                : isLightMode
                ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                : 'bg-amber-950/40 border-amber-500/40 text-amber-300 hover:border-amber-400'
            }`}
          >
            <Lightbulb size={13} />
            <span>{showHint ? 'Ẩn gợi ý' : 'Gợi ý'}</span>
          </button>
        )}
      </div>

      {/* Instruction */}
      {question.instruction && (
        <div
          className={`text-[13px] sm:text-[15px] font-bold leading-snug ${
            isLightMode ? 'text-indigo-700' : 'text-cyan-300'
          }`}
        >
          <InlineFormattedText content={question.instruction} isLightMode={isLightMode} />
        </div>
      )}

      {/* Optional Hint */}
      {showHint && question.hint && !checked && (
        <div
          className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2 ${
            isLightMode
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-amber-950/40 border-amber-500/40 text-amber-100'
          }`}
        >
          <Lightbulb size={15} className="text-amber-500 shrink-0 mt-0.5" />
          <div>
            <strong className="mr-1">Gợi ý:</strong>
            <InlineFormattedText content={question.hint} isLightMode={isLightMode} />
          </div>
        </div>
      )}

      {/* Main Question Widget */}
      {renderBody()}

      {/* Post-check Result Banner & Explanation */}
      {checked && (
        <div className="flex flex-col gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <div
            className={`px-3 py-2 rounded-xl border flex items-center gap-2 font-bold text-xs sm:text-sm ${
              gradeResult?.isCorrect
                ? isLightMode
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                  : 'bg-emerald-950/50 border-emerald-500 text-emerald-300'
                : isUnanswered
                ? isLightMode
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-amber-950/50 border-amber-500 text-amber-300'
                : isLightMode
                ? 'bg-rose-50 border-rose-400 text-rose-800'
                : 'bg-rose-950/50 border-rose-500 text-rose-300'
            }`}
          >
            {gradeResult?.isCorrect ? (
              <>
                <CheckCircle2 size={17} className="shrink-0" />
                <span>Chính xác!</span>
              </>
            ) : isUnanswered ? (
              <>
                <XCircle size={17} className="shrink-0" />
                <span>Bạn chưa trả lời câu này. Xem đáp án và giải thích bên dưới.</span>
              </>
            ) : (
              <>
                <XCircle size={17} className="shrink-0" />
                <span>
                  {question.type === 'reading_comprehension' &&
                  typeof gradeResult?.correctSubCount === 'number'
                    ? `Đúng ${gradeResult.correctSubCount}/${gradeResult.totalSubCount} câu đọc hiểu.`
                    : 'Chưa chính xác. Xem đáp án và giải thích bên dưới.'}
                </span>
              </>
            )}
          </div>

          {question.explanation && (
            <div
              className={`px-3 py-2.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2 leading-relaxed ${
                isLightMode
                  ? 'bg-sky-50 border-sky-200 text-slate-700'
                  : 'bg-[#0b1742] border-cyan-500/40 text-slate-200'
              }`}
            >
              <Brain size={16} className="text-sky-500 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-sky-600 dark:text-cyan-300 mr-1">Giải thích:</span>
                <InlineFormattedText content={question.explanation} isLightMode={isLightMode} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default LearnQuestionCard;
