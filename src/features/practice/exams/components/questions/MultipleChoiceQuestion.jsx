// src/components/exam/questions/MultipleChoiceQuestion.jsx
import React, { useState, useEffect } from 'react';
import { CheckCircle2, XCircle, Brain, Volume2, Languages } from 'lucide-react';
import {
  renderRichText,
  stripRichTextForSpeech,
} from '@/features/practice/exams/components/examUtils';
import { speakText } from '@/shared/utils/speechUtils';
import { hasMcqTranslations } from './practiceHintUtils';

const MultipleChoiceQuestion = ({
  question,
  qNumber,
  value,
  onChange,
  submitted,
  result,
  isLightMode = true,
  embedded = false,
  enableOptionAudio = false,
  practiceMode = false,
  eliminatedIds = [],
  onHintUsed = null,
  splitLayout = false,
  hintSlot = null,
  footerSlot = null,
}) => {
  const options = question.options || [];
  const correctId = question.correct_answer || question.correct_option_id;
  const isShortOptions = options.every((o) => String(o.text || '').replace(/<[^>]*>/g, '').length <= 32);

  const [showTranslations, setShowTranslations] = useState(false);

  useEffect(() => {
    setShowTranslations(false);
  }, [question?.id]);

  const canTranslate = practiceMode && hasMcqTranslations(question);
  const eliminatedSet = new Set(eliminatedIds || []);

  const handleToggleTranslations = () => {
    setShowTranslations((prev) => {
      const next = !prev;
      if (next && !submitted && onHintUsed) onHintUsed();
      return next;
    });
  };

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

  const hasPrompt = Boolean(String(question.prompt || '').trim());

  const handleSpeakOption = (e, optText) => {
    e.stopPropagation();
    const cleanText = stripRichTextForSpeech(optText);
    if (cleanText) {
      speakText(cleanText, 'en-US');
    }
  };

  const renderPromptHeader = () => (
    <>
      {(!embedded || canTranslate) && (
        <div className="flex items-center justify-between gap-2 mb-2.5">
          {!embedded ? (
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wide ${
                submitted
                  ? result?.isCorrect
                    ? 'bg-emerald-500 text-white'
                    : 'bg-rose-500 text-white'
                  : value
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
          {canTranslate && (
            <button
              type="button"
              onClick={handleToggleTranslations}
              title={showTranslations ? 'Ẩn bản dịch tiếng Việt' : 'Xem nghĩa tiếng Việt câu hỏi / phương án'}
              className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                showTranslations
                  ? isLightMode
                    ? 'bg-sky-100 border-sky-400 text-sky-900'
                    : 'bg-sky-900/60 border-sky-500/70 text-sky-200'
                  : isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-sky-300 hover:text-sky-700'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-500/60 hover:text-sky-300'
              }`}
            >
              <Languages size={13} />
              <span>{showTranslations ? 'Ẩn dịch' : 'Dịch'}</span>
            </button>
          )}
        </div>
      )}

      {hasPrompt && (
        <div className={`font-medium leading-relaxed ${embedded ? 'text-[15px]' : 'text-[15.5px] sm:text-[17px]'}`}>
          {renderRichText(question.prompt)}
        </div>
      )}

      {showTranslations && question.prompt_vi && (
        <div
          className={`mt-2.5 text-[15px] sm:text-base leading-relaxed px-3 py-2 rounded-lg border-l-3 ${
            isLightMode
              ? 'bg-sky-50/90 border-sky-400 text-sky-950'
              : 'bg-sky-950/50 border-sky-400 text-sky-100'
          }`}
        >
          {renderRichText(question.prompt_vi)}
        </div>
      )}
    </>
  );

  const renderOptionButtons = (forceSingleColumn = false) => (
    <div
      className={
        forceSingleColumn
          ? 'grid grid-cols-1 gap-2.5'
          : `-mx-3 border-y divide-y sm:mx-0 sm:border-0 sm:divide-y-0 sm:grid ${
              isLightMode
                ? 'border-slate-200 divide-slate-200/80'
                : 'border-slate-800 divide-slate-800/80'
            } ${embedded ? 'sm:gap-2' : 'sm:gap-2.5'} ${
              isShortOptions && !showTranslations ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
            }`
      }
    >
      {options.map((opt) => {
        const isSelected = value === opt.id;
        const isCorrectOpt = opt.id === correctId;
        const isEliminated = !submitted && eliminatedSet.has(opt.id);
        const spokenText = enableOptionAudio ? stripRichTextForSpeech(opt.text) : '';

        let btnStyle = isLightMode
          ? 'bg-white sm:bg-slate-50/70 sm:border-slate-200 text-slate-800 hover:bg-indigo-50/40 sm:hover:border-indigo-400'
          : 'bg-[#090f33] sm:bg-[#05081f] sm:border-slate-800 text-slate-200 hover:bg-[#0d1646] sm:hover:border-cyan-500/60';

        if (submitted) {
          if (isCorrectOpt) {
            btnStyle = isLightMode
              ? 'bg-emerald-50 shadow-[inset_3px_0_0_0_#10b981] sm:shadow-none sm:border-emerald-500 text-emerald-900 font-semibold'
              : 'bg-[#063024] shadow-[inset_3px_0_0_0_#34d399] sm:shadow-none sm:border-emerald-500 text-emerald-200 font-semibold';
          } else if (isSelected && !isCorrectOpt) {
            btnStyle = isLightMode
              ? 'bg-rose-50 shadow-[inset_3px_0_0_0_#f43f5e] sm:shadow-none sm:border-rose-500 text-rose-900 font-medium'
              : 'bg-[#3b0f1d] shadow-[inset_3px_0_0_0_#fb7185] sm:shadow-none sm:border-rose-500 text-rose-200';
          } else {
            btnStyle = isLightMode
              ? 'bg-slate-50/40 sm:border-slate-200/70 text-slate-400'
              : 'bg-[#05081f]/50 sm:border-slate-800/60 text-slate-500';
          }
        } else if (isSelected) {
          btnStyle = isLightMode
            ? 'bg-indigo-50/90 shadow-[inset_3px_0_0_0_#4f46e5] sm:border-indigo-500 text-indigo-950 font-semibold sm:shadow-sm'
            : 'bg-[#121f5c] shadow-[inset_3px_0_0_0_#22d3ee] sm:border-cyan-400 text-cyan-200 font-semibold sm:shadow-[0_0_10px_rgba(34,211,238,0.18)]';
        } else if (isEliminated) {
          btnStyle = isLightMode
            ? 'bg-slate-50/40 sm:border-slate-200/60 text-slate-400 opacity-45 line-through'
            : 'bg-[#05081f]/40 sm:border-slate-800/50 text-slate-500 opacity-45 line-through';
        }

        const optionInner = (
          <div className="w-full min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0 leading-relaxed">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-extrabold border mr-2 align-[1px] ${
                    submitted && isCorrectOpt
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : submitted && isSelected && !isCorrectOpt
                      ? 'bg-rose-500 border-rose-500 text-white'
                      : !submitted && isSelected
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : isLightMode
                      ? 'bg-white border-slate-300 text-slate-600'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  {opt.id}
                </span>
                <span>{renderRichText(opt.text)}</span>
              </div>

              {(enableOptionAudio && spokenText) || (submitted && (isCorrectOpt || (isSelected && !isCorrectOpt))) ? (
                <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                  {enableOptionAudio && spokenText && (
                    <button
                      type="button"
                      onClick={(e) => handleSpeakOption(e, opt.text)}
                      title="Nghe phát âm"
                      aria-label={`Nghe ${spokenText}`}
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                        isLightMode
                          ? 'bg-white/90 border-slate-200/90 text-slate-600 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50'
                          : 'bg-slate-900/80 border-slate-700/80 text-slate-300 hover:border-cyan-400 hover:text-cyan-300 hover:bg-cyan-950/60'
                      }`}
                    >
                      <Volume2 size={15} />
                    </button>
                  )}

                  {submitted && isCorrectOpt && (
                    <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
                  )}
                  {submitted && isSelected && !isCorrectOpt && (
                    <XCircle size={18} className="text-rose-500 shrink-0" />
                  )}
                </div>
              ) : null}
            </div>

            {showTranslations && opt.vi && (
              <div
                className={`mt-1.5 pt-1.5 border-t text-[15px] sm:text-base leading-relaxed font-normal no-underline ${
                  isLightMode
                    ? 'border-sky-200/80 text-sky-800'
                    : 'border-sky-800/60 text-sky-200'
                }`}
              >
                → {renderRichText(opt.vi)}
              </div>
            )}
          </div>
        );

        const sharedClass = `w-full px-3 py-3 sm:px-4 sm:py-3 rounded-none sm:rounded-xl border-0 sm:border text-left transition-all flex items-center justify-between gap-2 text-[15.5px] sm:text-base ${
          submitted ? 'cursor-default' : 'cursor-pointer'
        } ${btnStyle}`;

        if (enableOptionAudio) {
          return (
            <div
              key={opt.id}
              role="button"
              tabIndex={submitted ? -1 : 0}
              aria-disabled={submitted}
              onClick={() => {
                if (!submitted) onChange(opt.id);
              }}
              onKeyDown={(e) => {
                if (submitted) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onChange(opt.id);
                }
              }}
              className={sharedClass}
            >
              {optionInner}
            </div>
          );
        }

        return (
          <button
            key={opt.id}
            type="button"
            disabled={submitted}
            onClick={() => onChange(opt.id)}
            className={sharedClass}
          >
            {optionInner}
          </button>
        );
      })}
    </div>
  );

  const renderExplanationBox = (standalone = false) => {
    if (!submitted || !question.explanation) return null;
    return (
      <div
        className={`${
          standalone
            ? 'p-4 rounded-xl border text-base'
            : 'mt-3 -mx-3 px-3 py-2.5 border-y sm:mx-0 sm:mt-3.5 sm:p-3.5 sm:rounded-lg sm:border text-[15px] sm:text-base'
        } leading-relaxed ${
          isLightMode
            ? 'bg-blue-50/80 border-blue-200 text-slate-800'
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
    );
  };

  if (splitLayout && !embedded) {
    return (
      <div
        id={`exam-q-${qNumber}`}
        className="grid grid-cols-12 gap-5 items-start scroll-mt-28"
      >
        {/* Left half: Question prompt, on-demand translation, progressive hints, and post-check explanation */}
        <div className="col-span-6 flex flex-col gap-4 min-w-0">
          <div className={`rounded-xl border p-5 transition-all ${cardBg} ${statusBorder}`}>
            {renderPromptHeader()}
          </div>
          {hintSlot}
          {renderExplanationBox(true)}
        </div>

        {/* Right half: Answer options and action footer */}
        <div className="col-span-6 flex flex-col gap-4 min-w-0">
          <div className={`rounded-xl border p-5 transition-all ${cardBg} ${statusBorder}`}>
            <div
              className={`text-xs font-extrabold uppercase tracking-wider mb-3 ${
                isLightMode ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              {submitted ? 'Kết quả trả lời' : 'Chọn đáp án đúng'}
            </div>
            {renderOptionButtons(true)}
          </div>
          {footerSlot}
        </div>
      </div>
    );
  }

  return (
    <div
      id={embedded ? undefined : `exam-q-${qNumber}`}
      className={
        embedded
          ? 'transition-all'
          : `rounded-none sm:rounded-xl border-x-0 border-y sm:border px-3 py-3 sm:p-5 transition-all scroll-mt-28 ${cardBg} ${statusBorder}`
      }
    >
      {/* Top Meta Bar + Full-width Prompt */}
      {(!embedded || hasPrompt || canTranslate) && (
        <div className={embedded ? 'mb-2.5' : 'mb-3'}>
          {renderPromptHeader()}
        </div>
      )}

      {/* Options: Full-bleed hairline-divided rows on mobile; rounded cards on sm+ */}
      {renderOptionButtons(false)}

      {/* Explanation after submit */}
      {renderExplanationBox(false)}
    </div>
  );
};

export default MultipleChoiceQuestion;
