import React from 'react';
import { Lightbulb, Plus, Sparkles, ChevronRight } from 'lucide-react';
import { renderRichText } from '../examUtils';
import { getNextReorderWordHint } from './practiceHintUtils';

/**
 * Compact Mobile-First Progressive Hint Ladder rendered inside ExamPracticeSession.
 * Never auto-opens; students tap "Gợi ý" to unlock 1 step at a time.
 */
const PracticeHintPanel = ({
  steps = [],
  revealedCount = 0,
  onRevealNext,
  question,
  resolvedType,
  currentAnswer,
  onUpdateAnswer,
  rewriteWordsShown = 0,
  onRevealRewriteWord,
  onHintUsed,
  checked = false,
  isLightMode = true,
}) => {
  if (checked || !Array.isArray(steps) || steps.length === 0) return null;

  const visibleSteps = steps.slice(0, revealedCount);
  const hasMoreSteps = revealedCount < steps.length;
  const nextStep = hasMoreSteps ? steps[revealedCount] : null;

  const nextReorderWord =
    resolvedType === 'sentence_reorder' && question?.mode !== 'sentences'
      ? getNextReorderWordHint(question, currentAnswer)
      : null;

  return (
    <div className="flex flex-col gap-2">
      {/* Compact Trigger Row */}
      <div className="px-3 sm:px-0 flex flex-wrap items-center justify-between gap-2">
        {hasMoreSteps ? (
          <button
            type="button"
            onClick={onRevealNext}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-sm sm:text-[15px] font-bold cursor-pointer transition-all active:scale-[0.98] ${
              isLightMode
                ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                : 'bg-amber-950/50 border-amber-500/40 text-amber-300 hover:bg-amber-900/60'
            }`}
          >
            <Lightbulb size={16} className="shrink-0" />
            <span>
              {revealedCount === 0
                ? 'Gợi ý'
                : nextStep?.title
                ? `Gợi ý tiếp: ${nextStep.title}`
                : `Gợi ý tiếp (${revealedCount + 1}/${steps.length})`}
            </span>
            {steps.length > 1 && (
              <span
                className={`text-xs font-extrabold px-1.5 py-0.2 rounded-full ${
                  isLightMode ? 'bg-amber-200/80 text-amber-900' : 'bg-amber-500/25 text-amber-200'
                }`}
              >
                {revealedCount}/{steps.length}
              </span>
            )}
          </button>
        ) : (
          <span
            className={`inline-flex items-center gap-1.5 text-sm font-semibold ${
              isLightMode ? 'text-amber-700' : 'text-amber-300'
            }`}
          >
            <Sparkles size={14} />
            Đã mở tất cả {steps.length} gợi ý
          </span>
        )}
      </div>

      {/* Revealed Hint Cards — Edge-to-edge on mobile; rounded card on sm+ */}
      {visibleSteps.length > 0 && (
        <div
          className={`rounded-none sm:rounded-xl border-x-0 border-y sm:border divide-y overflow-hidden ${
            isLightMode
              ? 'bg-amber-50/75 border-amber-200 divide-amber-200/70 text-slate-800'
              : 'bg-[#10183c] border-amber-500/35 divide-amber-500/25 text-slate-100'
          }`}
        >
          {visibleSteps.map((step, idx) => (
            <div key={step.id} className="px-3 sm:px-3.5 py-2.5 text-[15px] sm:text-base leading-relaxed">
              <div className="flex items-center gap-1.5 mb-1">
                <span
                  className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-extrabold shrink-0 ${
                    isLightMode ? 'bg-amber-500 text-white' : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={`font-bold text-sm ${
                    isLightMode ? 'text-amber-900' : 'text-amber-300'
                  }`}
                >
                  {step.title}
                </span>
              </div>

              {step.kind === 'word_family' ? (
                <div>
                  <div className="mb-1.5">{step.text}</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(step.items || []).map((wf, wIdx) => (
                      <span
                        key={wIdx}
                        className={`px-2.5 py-1 rounded-md border text-sm sm:text-[15px] font-semibold ${
                          isLightMode
                            ? 'bg-white border-amber-300 text-slate-800'
                            : 'bg-slate-900/80 border-amber-500/40 text-amber-100'
                        }`}
                      >
                        {wf}
                      </span>
                    ))}
                  </div>
                </div>
              ) : step.kind === 'skeleton' ? (
                <div
                  className={`mt-1 px-2.5 sm:px-3 py-2 rounded-lg border font-mono text-sm sm:text-base font-semibold break-words ${
                    isLightMode
                      ? 'bg-white border-amber-300 text-indigo-900'
                      : 'bg-slate-950/70 border-amber-500/40 text-cyan-200'
                  }`}
                >
                  {renderRichText(step.skeleton)}
                </div>
              ) : step.kind === 'rewrite_words' ? (
                <div className="flex flex-col gap-2">
                  <div>{renderRichText(step.text)}</div>
                  {rewriteWordsShown > 0 && (
                    <div
                      className={`px-2.5 sm:px-3 py-2 rounded-lg border text-[15px] sm:text-base font-semibold flex flex-wrap items-center justify-between gap-2 ${
                        isLightMode
                          ? 'bg-white border-amber-300 text-indigo-900'
                          : 'bg-slate-950/70 border-amber-500/40 text-cyan-200'
                      }`}
                    >
                      <span>
                        {step.targetWords.slice(0, rewriteWordsShown).join(' ')}
                        {rewriteWordsShown < step.targetWords.length ? ' ...' : ''}
                      </span>
                      {onUpdateAnswer && (
                        <button
                          type="button"
                          onClick={() => {
                            const snippet = step.targetWords.slice(0, rewriteWordsShown).join(' ');
                            onUpdateAnswer(snippet);
                            if (onHintUsed) onHintUsed();
                          }}
                          className={`px-2.5 py-1 rounded-md text-xs sm:text-sm font-bold border cursor-pointer ${
                            isLightMode
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700 hover:bg-indigo-100'
                              : 'bg-indigo-950 border-cyan-500/50 text-cyan-200 hover:bg-indigo-900'
                          }`}
                        >
                          Điền vào ô
                        </button>
                      )}
                    </div>
                  )}
                  {rewriteWordsShown < step.targetWords.length && (
                    <div>
                      <button
                        type="button"
                        onClick={onRevealRewriteWord}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-sm font-bold cursor-pointer transition-colors ${
                          isLightMode
                            ? 'bg-white border-amber-400 text-amber-900 hover:bg-amber-100'
                            : 'bg-amber-900/50 border-amber-500/50 text-amber-200 hover:bg-amber-900'
                        }`}
                      >
                        <Plus size={14} />
                        <span>
                          Mở thêm 1 từ ({rewriteWordsShown}/{step.targetWords.length})
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              ) : step.kind === 'word_next' ? (
                <div className="flex flex-col gap-1.5">
                  {nextReorderWord ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        {nextReorderWord.hasMismatchBefore
                          ? `Kiểm tra lại từ vị trí #${nextReorderWord.position}: từ đúng cần đặt là `
                          : `Từ/cụm đúng tiếp theo (vị trí #${nextReorderWord.position}): `}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border font-bold ${
                          isLightMode
                            ? 'bg-white border-indigo-300 text-indigo-800'
                            : 'bg-indigo-950 border-cyan-400/50 text-cyan-200'
                        }`}
                      >
                        <ChevronRight size={13} />
                        {nextReorderWord.word}
                      </span>
                    </div>
                  ) : (
                    <span>Thứ tự các từ bạn chọn đã khớp với đáp án chuẩn — hãy bấm Kiểm tra!</span>
                  )}
                </div>
              ) : (
                <div>{renderRichText(step.text)}</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PracticeHintPanel;
