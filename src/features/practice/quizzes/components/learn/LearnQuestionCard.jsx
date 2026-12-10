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
} from 'lucide-react';
import {
  getQuestionBlanks,
  joinWordTokens,
  shuffleDistinct,
} from '@/features/practice/quizzes/utils/learnUtils';
import { InlineFormattedText } from './TheoryBlockRenderer';

const QUESTION_TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  fill_blank: 'Điền từ',
  error_correction: 'Sửa lỗi sai tự luận',
  write_sentence: 'Viết câu',
  word_order: 'Sắp xếp từ',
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
}) => {
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    setShowHint(false);
  }, [question?.id, questionIndex]);

  // Shuffled tokens for word_order
  const wordTokens = useMemo(() => {
    if (question?.type !== 'word_order') return [];
    const rawWords = Array.isArray(question.words) ? question.words : [];
    const shuffled = shuffleDistinct(rawWords);
    return shuffled.map((word, idx) => ({ id: `${question.id || 'wo'}_${idx}_${word}`, word }));
  }, [question?.id, question?.type, question?.words]);

  const cardSurface = isLightMode
    ? 'bg-white border-slate-200 text-slate-800'
    : 'bg-[#08102d] border-slate-800 text-slate-100';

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
      <div className="flex flex-col gap-3">
        {question.prompt && (
          <div
            className={`text-base sm:text-lg font-semibold leading-relaxed p-4 rounded-xl border ${
              isLightMode
                ? 'bg-slate-50 border-slate-200 text-slate-900'
                : 'bg-[#05081f] border-slate-800 text-slate-100'
            }`}
          >
            <InlineFormattedText content={question.prompt} isLightMode={isLightMode} />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                ? 'bg-indigo-50 border-indigo-600 text-indigo-950 font-semibold ring-2 ring-indigo-200'
                : 'bg-indigo-950/70 border-cyan-400 text-cyan-100 font-semibold ring-1 ring-cyan-400/40';
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={checked}
                onClick={() => onChange(opt.id)}
                className={`p-4 rounded-xl border-2 text-left transition-all flex items-center justify-between gap-3 text-sm sm:text-base ${
                  checked ? 'cursor-default' : 'cursor-pointer'
                } ${btnStyle}`}
              >
                <div className="flex items-start gap-2.5 flex-1">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 ${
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
                  <span className="leading-snug pt-0.5">
                    <InlineFormattedText content={opt.text} isLightMode={isLightMode} />
                  </span>
                </div>

                {checked && isCorrectOpt && (
                  <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                )}
                {checked && isSelected && !isCorrectOpt && (
                  <XCircle size={20} className="text-rose-500 shrink-0" />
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
      <div className="flex flex-col gap-4">
        <div
          className={`p-5 rounded-xl border text-base sm:text-lg font-medium leading-[2.4] ${
            isLightMode
              ? 'bg-slate-50 border-slate-200 text-slate-900'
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
                      className={`inline-block mx-1.5 px-3 py-1 rounded-lg border-2 text-center text-base min-w-[140px] max-w-[260px] outline-none transition-all align-baseline leading-normal ${getBlankInputClass(
                        idx
                      )}`}
                    />
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div>
                <InlineFormattedText content={prompt} isLightMode={isLightMode} />
              </div>
              <div className="flex flex-col gap-2.5">
                {blanks.map((blank, idx) => (
                  <div key={blank.id} className="flex items-center gap-2">
                    {blanks.length > 1 && (
                      <span className="text-xs font-bold uppercase text-indigo-500 w-16 shrink-0">
                        Chỗ trống {idx + 1}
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
                      className={`w-full sm:max-w-md px-4 py-2.5 rounded-xl border-2 text-base outline-none transition-all ${getBlankInputClass(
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
            className={`p-3.5 rounded-xl border text-sm ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="font-bold text-xs uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
              Đáp án đúng:
            </div>
            <div className="flex flex-wrap gap-2">
              {blanks.map((b, idx) => (
                <span
                  key={b.id}
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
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
      <div className="flex flex-col gap-4">
        <div
          className={`flex items-center gap-2 text-xs sm:text-sm font-medium ${
            isLightMode ? 'text-indigo-700' : 'text-cyan-300'
          }`}
        >
          <MousePointerClick size={16} className="shrink-0" />
          <span>
            Bước 1: Bấm vào từ/cụm từ được highlight bị sai trong câu → Bước 2: Nhập giá trị đúng.
          </span>
        </div>

        {/* Interactive Sentence */}
        <div
          className={`p-5 rounded-xl border text-lg sm:text-xl font-medium leading-[2.4] ${
            isLightMode
              ? 'bg-slate-50 border-slate-200 text-slate-900'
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
                  ? 'bg-emerald-100 border-emerald-600 text-emerald-950 font-bold ring-2 ring-emerald-300'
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
                ? 'bg-indigo-600 border-indigo-700 text-white font-bold shadow-md scale-[1.03]'
                : 'bg-cyan-500 border-cyan-300 text-slate-950 font-bold shadow-md';
            }

            return (
              <button
                key={part.id || idx}
                type="button"
                disabled={checked}
                onClick={() => handleSelectPart(part.id)}
                className={`inline-block mx-0.5 px-2.5 py-0.5 rounded-lg border-b-2 border transition-all align-baseline leading-snug ${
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
            className={`p-4 rounded-xl border-2 flex flex-col sm:flex-row sm:items-center gap-3 transition-all ${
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
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider opacity-75">Sửa:</span>
              <span
                className={`px-2.5 py-1 rounded-lg text-sm font-bold border ${
                  isLightMode
                    ? 'bg-white border-rose-300 text-rose-700 line-through'
                    : 'bg-rose-950/70 border-rose-500/50 text-rose-300 line-through'
                }`}
              >
                {selectedPart.text}
              </span>
              <ArrowRight size={16} className="text-indigo-500 shrink-0" />
            </div>

            <input
              type="text"
              disabled={checked}
              value={typedCorrection}
              onChange={(e) => handleCorrectionChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhập từ / cụm từ đúng để thay thế..."
              autoComplete="off"
              spellCheck={false}
              autoFocus
              className={`flex-1 px-3.5 py-2 rounded-xl border-2 text-base font-semibold outline-none transition-all ${inputBase}`}
            />
          </div>
        ) : (
          <div
            className={`p-4 rounded-xl border border-dashed text-center text-sm italic ${
              isLightMode
                ? 'border-slate-300 text-slate-500 bg-slate-50/60'
                : 'border-slate-700 text-slate-400 bg-slate-900/40'
            }`}
          >
            Hãy bấm vào một trong các từ/cụm từ được highlight phía trên để nhập phần sửa lỗi.
          </div>
        )}

        {/* Detailed error correction feedback */}
        {checked && !gradeResult?.isCorrect && (
          <div
            className={`p-4 rounded-xl border text-sm flex flex-col gap-2 ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-100'
            }`}
          >
            <div className="font-semibold text-rose-600 dark:text-rose-400">
              {gradeResult?.isPartCorrect
                ? 'Bạn đã tìm đúng vị trí lỗi sai, nhưng giá trị sửa chưa chính xác!'
                : 'Bạn đã chọn chưa đúng vị trí lỗi sai trong câu.'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Cách sửa đúng:
              </span>
              <span className="line-through text-rose-600 font-semibold">
                {gradeResult?.errorText}
              </span>
              <ArrowRight size={14} />
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white font-bold">
                {(gradeResult?.acceptedCorrections || []).join(' / ')}
              </span>
            </div>
            {gradeResult?.correctSentence && (
              <div className="text-xs sm:text-sm opacity-90">
                <strong>Câu đúng hoàn chỉnh:</strong> {gradeResult.correctSentence}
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
      <div className="flex flex-col gap-4">
        <div
          className={`p-4 sm:p-5 rounded-xl border ${
            isLightMode
              ? 'bg-slate-50 border-slate-200 text-slate-900'
              : 'bg-[#05081f] border-slate-800 text-slate-100'
          }`}
        >
          <div className="text-base sm:text-lg font-semibold leading-relaxed flex flex-wrap items-center gap-2">
            <InlineFormattedText content={question.prompt} isLightMode={isLightMode} />
            {question.keyword && (
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-extrabold uppercase border ${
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
          <div className="flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-cyan-400 shrink-0">
            <PenLine size={16} />
            <span>→</span>
            {question.prefix && (
              <span
                className={`px-3 py-1.5 rounded-lg border text-sm sm:text-base font-bold ${
                  isLightMode
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                    : 'bg-indigo-950/60 border-indigo-500/40 text-indigo-200'
                }`}
              >
                {question.prefix}
              </span>
            )}
          </div>

          <div className="flex-1 flex items-center gap-2">
            <input
              type="text"
              disabled={checked}
              value={answer || ''}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                question.prefix
                  ? 'Viết tiếp phần còn lại của câu...'
                  : 'Nhập câu hoàn chỉnh của bạn...'
              }
              autoComplete="off"
              spellCheck={false}
              className={`w-full px-4 py-3 rounded-xl border-2 text-base outline-none transition-all ${inputClass}`}
            />
            {question.suffix && (
              <span className="font-bold text-lg text-slate-500 shrink-0">{question.suffix}</span>
            )}
          </div>
        </div>

        {checked && !gradeResult?.isCorrect && (gradeResult?.acceptedAnswers || []).length > 0 && (
          <div
            className={`p-3.5 rounded-xl border text-sm ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="font-bold text-xs uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
              Đáp án chuẩn:
            </div>
            <div className="font-bold text-base">{gradeResult.acceptedAnswers[0]}</div>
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
      <div className="flex flex-col gap-4">
        {question.prompt && (
          <div
            className={`px-4 py-3 rounded-xl border text-sm sm:text-base font-medium ${
              isLightMode
                ? 'bg-indigo-50/70 border-indigo-100 text-indigo-950'
                : 'bg-indigo-950/40 border-indigo-800/60 text-indigo-200'
            }`}
          >
            <span className="font-bold mr-1.5">Nghĩa gợi ý:</span>
            <InlineFormattedText content={question.prompt} isLightMode={isLightMode} />
          </div>
        )}

        {/* Assembled sentence zone */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Câu / cụm từ bạn sắp xếp
            </span>
            {!checked && selectedTokens.length > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-500 cursor-pointer bg-transparent border-none p-0"
              >
                <RotateCcw size={13} />
                <span>Xếp lại</span>
              </button>
            )}
          </div>

          <div
            className={`min-h-[72px] p-3.5 rounded-xl border-2 flex flex-wrap items-center gap-2 transition-all ${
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
              <span className="text-sm italic text-slate-400 mx-auto">
                Bấm từng từ bên dưới theo đúng thứ tự để ghép thành câu
              </span>
            ) : (
              selectedTokens.map((tok) => (
                <button
                  key={tok.id}
                  type="button"
                  disabled={checked}
                  onClick={() => handleRemove(tok)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm sm:text-base font-bold border transition-all ${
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
            <div className={`mt-2 text-xs sm:text-sm ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
              Xem trước:{' '}
              <strong className={isLightMode ? 'text-slate-800' : 'text-slate-200'}>
                {joinWordTokens(selectedTokens)}
              </strong>
            </div>
          )}
        </div>

        {/* Word Bank */}
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
            Kho từ cho sẵn
          </span>
          <div
            className={`p-3.5 rounded-xl border min-h-[60px] flex flex-wrap items-center gap-2 ${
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
                  className={`px-3.5 py-1.5 rounded-lg text-sm sm:text-base font-semibold border border-b-2 transition-all ${
                    checked
                      ? 'opacity-40 cursor-not-allowed'
                      : isLightMode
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

        {checked && !gradeResult?.isCorrect && (gradeResult?.acceptedAnswers || []).length > 0 && (
          <div
            className={`p-3.5 rounded-xl border text-sm ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
            }`}
          >
            <div className="font-bold text-xs uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
              Thứ tự đúng:
            </div>
            <div className="font-bold text-base">{gradeResult.acceptedAnswers[0]}</div>
          </div>
        )}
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
      default:
        return <div className="text-rose-500">Không hỗ trợ dạng câu hỏi: {question.type}</div>;
    }
  };

  return (
    <div className={`rounded-2xl border p-5 sm:p-7 shadow-sm flex flex-col gap-5 ${cardSurface}`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-extrabold">
            Câu {questionIndex + 1} / {totalQuestions}
          </span>
          <span
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
              isLightMode
                ? 'bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-slate-800 border-slate-700 text-cyan-300'
            }`}
          >
            {QUESTION_TYPE_LABELS[question.type] || question.type}
          </span>
          {question.review_tag && (
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                isLightMode
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
              }`}
            >
              <Sparkles size={12} />
              {question.review_tag}
            </span>
          )}
        </div>

        {question.hint && !checked && (
          <button
            type="button"
            onClick={() => setShowHint((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              showHint
                ? 'bg-amber-500 text-white border-amber-500'
                : isLightMode
                ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                : 'bg-amber-950/40 border-amber-500/40 text-amber-300 hover:border-amber-400'
            }`}
          >
            <Lightbulb size={14} />
            <span>{showHint ? 'Ẩn gợi ý' : 'Gợi ý'}</span>
          </button>
        )}
      </div>

      {/* Instruction */}
      {question.instruction && (
        <div
          className={`text-sm sm:text-base font-bold ${
            isLightMode ? 'text-indigo-700' : 'text-cyan-300'
          }`}
        >
          <InlineFormattedText content={question.instruction} isLightMode={isLightMode} />
        </div>
      )}

      {/* Optional Hint */}
      {showHint && question.hint && !checked && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-start gap-2.5 ${
            isLightMode
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-amber-950/40 border-amber-500/40 text-amber-100'
          }`}
        >
          <Lightbulb size={16} className="text-amber-500 shrink-0 mt-0.5" />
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
        <div className="flex flex-col gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <div
            className={`p-3.5 rounded-xl border flex items-center gap-2.5 font-bold text-sm sm:text-base ${
              gradeResult?.isCorrect
                ? isLightMode
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                  : 'bg-emerald-950/50 border-emerald-500 text-emerald-300'
                : isLightMode
                ? 'bg-rose-50 border-rose-400 text-rose-800'
                : 'bg-rose-950/50 border-rose-500 text-rose-300'
            }`}
          >
            {gradeResult?.isCorrect ? (
              <>
                <CheckCircle2 size={20} className="shrink-0" />
                <span>Chính xác! Làm tốt lắm!</span>
              </>
            ) : (
              <>
                <XCircle size={20} className="shrink-0" />
                <span>Chưa chính xác. Hãy xem lại đáp án và giải thích bên dưới nhé.</span>
              </>
            )}
          </div>

          {question.explanation && (
            <div
              className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 leading-relaxed ${
                isLightMode
                  ? 'bg-sky-50 border-sky-200 text-slate-700'
                  : 'bg-[#0b1742] border-cyan-500/40 text-slate-200'
              }`}
            >
              <Brain size={18} className="text-sky-500 shrink-0 mt-0.5" />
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
