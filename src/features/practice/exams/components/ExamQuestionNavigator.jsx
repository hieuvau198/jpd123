import React, { useState } from 'react';
import { Button } from 'antd';
import { Send, Trophy, RotateCcw, Flag, Sparkles } from 'lucide-react';
import { isQuestionAnswered } from './examUtils';

const ExamQuestionNavigator = ({
  sections,
  questionsBySection,
  sectionTypeLabels,
  answers,
  answeredCount,
  totalQuestions,
  submitted,
  gradeResult,
  isLightMode,
  flaggedIds = null,
  onJumpToQuestion,
  onRequestSubmit,
  onOpenResult,
  onReset,
  onPracticeWrong = null,
}) => {
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const flaggedCount = flaggedIds instanceof Set ? flaggedIds.size : 0;
  const wrongCount = gradeResult?.totalWrong || 0;
  const showFlaggedOnly = !submitted && onlyFlagged && flaggedCount > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>Tiến độ làm bài</span>
        <span className="font-bold text-indigo-500">
          {answeredCount}/{totalQuestions} câu
        </span>
      </div>

      <div className={`w-full h-2 rounded-full overflow-hidden ${isLightMode ? 'bg-slate-200' : 'bg-slate-800'}`}>
        <div
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{
            width: `${totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0}%`,
          }}
        />
      </div>

      {!submitted && flaggedCount > 0 && (
        <button
          type="button"
          onClick={() => setOnlyFlagged((prev) => !prev)}
          className={`w-full px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
            showFlaggedOnly
              ? 'bg-amber-500 border-amber-500 text-white'
              : isLightMode
                ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                : 'bg-amber-950/50 border-amber-500/40 text-amber-300'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <Flag size={12} fill="currentColor" />
            <span>Câu đã cắm cờ ({flaggedCount})</span>
          </span>
          <span>{showFlaggedOnly ? 'Hiện tất cả' : 'Lọc'}</span>
        </button>
      )}

      <div className="flex flex-col gap-3 max-h-[55vh] overflow-y-auto pr-1">
        {sections.map((sec, sIdx) => {
          const allSecItems = questionsBySection[sIdx] || [];
          const secItems = showFlaggedOnly
            ? allSecItems.filter((it) => flaggedIds.has(it.qId))
            : allSecItems;
          if (secItems.length === 0) return null;
          return (
            <div key={sec.id || sIdx}>
              <button
                type="button"
                onClick={() => onJumpToQuestion(secItems[0])}
                className={`w-full text-left text-[11px] font-bold uppercase tracking-wider mb-1.5 truncate bg-transparent border-none p-0 cursor-pointer transition-colors ${
                  isLightMode
                    ? 'text-slate-500 hover:text-indigo-600'
                    : 'text-slate-400 hover:text-cyan-300'
                }`}
                title={`Chuyển tới Phần ${sIdx + 1}`}
              >
                P{sIdx + 1}: {sectionTypeLabels[sec.type] || sec.title}
              </button>
              <div className="grid grid-cols-5 gap-1.5">
                {secItems.map((item) => {
                  const answered = isQuestionAnswered(item.question, item.type, answers[item.qId]);
                  const isFlagged = !submitted && flaggedIds instanceof Set && flaggedIds.has(item.qId);
                  const res = gradeResult?.resultsById?.[item.qId];

                  let pillClass = isLightMode
                    ? 'bg-slate-100 border-slate-200 text-slate-600 hover:border-indigo-400'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-cyan-400';

                  if (submitted) {
                    pillClass = res?.isCorrect
                      ? 'bg-emerald-500 border-emerald-500 text-white font-bold'
                      : 'bg-rose-500 border-rose-500 text-white font-bold';
                  } else if (answered) {
                    pillClass = 'bg-indigo-600 border-indigo-600 text-white font-bold';
                  }

                  return (
                    <button
                      key={item.qId}
                      type="button"
                      onClick={() => onJumpToQuestion(item)}
                      className={`relative h-8 rounded-lg border text-xs transition-all cursor-pointer ${pillClass} ${
                        isFlagged ? 'ring-2 ring-amber-400 ring-offset-1' : ''
                      }`}
                    >
                      {item.number}
                      {isFlagged && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 border border-white" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
        {!submitted ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-600 inline-block" /> Đã làm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-3 h-3 rounded border inline-block ${
                  isLightMode ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-700'
                }`}
              />{' '}
              Chưa làm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" /> Cắm cờ
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Đúng ({gradeResult?.totalCorrect})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-rose-500 inline-block" /> Sai ({gradeResult?.totalWrong})
            </span>
          </>
        )}
      </div>

      {!submitted ? (
        <Button
          type="primary"
          size="large"
          block
          icon={<Send size={16} />}
          onClick={onRequestSubmit}
          className="!h-11 !font-bold !rounded-xl !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-md"
        >
          Nộp bài ({answeredCount}/{totalQuestions})
        </Button>
      ) : (
        <div className="flex flex-col gap-2">
          {wrongCount > 0 && onPracticeWrong && (
            <Button
              type="primary"
              block
              icon={<Sparkles size={16} />}
              onClick={onPracticeWrong}
              className="!h-10 !font-bold !rounded-xl !bg-indigo-600 hover:!bg-indigo-500 !border-none"
            >
              Luyện lại {wrongCount} câu sai
            </Button>
          )}
          <Button
            type="primary"
            block
            icon={<Trophy size={16} />}
            onClick={onOpenResult}
            className="!h-10 !font-semibold !rounded-xl !bg-amber-500 hover:!bg-amber-400 !border-none"
          >
            Xem bảng điểm
          </Button>
          <Button
            block
            icon={<RotateCcw size={16} />}
            onClick={onReset}
            className="!h-10 !font-semibold !rounded-xl"
          >
            Làm lại đề này
          </Button>
        </div>
      )}
    </div>
  );
};

export default ExamQuestionNavigator;
