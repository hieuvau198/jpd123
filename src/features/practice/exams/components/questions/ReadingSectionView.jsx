// src/components/exam/questions/ReadingSectionView.jsx
import React from 'react';
import { BookOpen } from 'lucide-react';
import { renderRichText } from '@/features/practice/exams/components/examUtils';
import MultipleChoiceQuestion from './MultipleChoiceQuestion';
import FillBlankQuestion from './FillBlankQuestion';

/**
 * Renders both reading_cloze (inline numbered blanks in passage)
 * and reading_comprehension (split sticky passage + questions).
 */
const ReadingSectionView = ({
  section,
  sectionQuestions, // array of { qId, number, type, question }
  answers,
  onAnswerChange,
  submitted,
  resultsById,
  reviewFilter = 'all',
  isLightMode = true,
}) => {
  const isCloze = section.type === 'reading_cloze';

  const visibleQuestions = sectionQuestions.filter((item) => {
    if (!submitted || reviewFilter !== 'wrong') return true;
    return !resultsById[item.qId]?.isCorrect;
  });

  // Render cloze passage with interactive blank pills showing chosen option/text
  const renderPassage = () => {
    const passageText = section.passage || '';
    if (!isCloze) {
      return (
        <div className="space-y-3 text-base sm:text-[17px] leading-relaxed text-justify">
          {passageText.split(/\n\s*\n/).map((para, idx) => (
            <p key={idx} className="m-0">
              {renderRichText(para)}
            </p>
          ))}
        </div>
      );
    }

    // Replace [1], [2], ... or [blank_1] with live filled badges
    const parts = passageText.split(/(\[(?:blank_)?\d+\])/g);

    return (
      <div className="text-base sm:text-[17px] leading-[2.1] text-justify whitespace-pre-wrap">
        {parts.map((part, idx) => {
          const match = part.match(/^\[(?:blank_)?(\d+)\]$/);
          if (!match) {
            return <React.Fragment key={idx}>{renderRichText(part)}</React.Fragment>;
          }

          const localIdx = parseInt(match[1], 10) - 1;
          const qItem = sectionQuestions[localIdx];
          if (!qItem) return <span key={idx}>{part}</span>;

          const chosenVal = answers[qItem.qId];
          const chosenOpt = (qItem.question.options || []).find((o) => o.id === chosenVal);
          const displayText = chosenOpt ? chosenOpt.text : chosenVal ? String(chosenVal) : null;
          const res = resultsById[qItem.qId];

          let pillStyle = isLightMode
            ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
            : 'bg-indigo-950/70 border-cyan-500/50 text-cyan-200';

          if (submitted) {
            pillStyle = res?.isCorrect
              ? isLightMode
                ? 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold'
                : 'bg-emerald-900/60 border-emerald-400 text-emerald-200 font-bold'
              : isLightMode
              ? 'bg-rose-100 border-rose-500 text-rose-900 font-bold'
              : 'bg-rose-900/60 border-rose-400 text-rose-200 font-bold';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                const el = document.getElementById(`exam-q-${qItem.number}`);
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className={`inline-flex items-center gap-1 mx-1 px-2.5 py-0.5 rounded-md border text-sm font-semibold align-baseline cursor-pointer transition-all hover:opacity-90 ${pillStyle}`}
            >
              <span className="opacity-70">({qItem.number})</span>
              <span>{displayText || '______'}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const passageBoxClass = isLightMode
    ? 'bg-amber-50/60 border-amber-200 text-slate-800'
    : 'bg-[#08102e] border-cyan-900/60 text-slate-100';

  const renderQuestionCard = (item) => {
    const qType = item.question.type || (item.question.options ? 'multiple_choice' : 'fill_blank');
    if (qType === 'fill_blank') {
      return (
        <FillBlankQuestion
          key={item.qId}
          question={item.question}
          qNumber={item.number}
          value={answers[item.qId] || ''}
          onChange={(val) => onAnswerChange(item.qId, val)}
          submitted={submitted}
          result={resultsById[item.qId]}
          isLightMode={isLightMode}
        />
      );
    }
    return (
      <MultipleChoiceQuestion
        key={item.qId}
        question={item.question}
        qNumber={item.number}
        value={answers[item.qId]}
        onChange={(val) => onAnswerChange(item.qId, val)}
        submitted={submitted}
        result={resultsById[item.qId]}
        isLightMode={isLightMode}
      />
    );
  };

  if (visibleQuestions.length === 0 && submitted && reviewFilter === 'wrong') {
    return null;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Passage Column (sticky on desktop) */}
      <div
        className={`lg:col-span-6 rounded-2xl border p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto ${passageBoxClass}`}
      >
        <div
          className={`flex items-center gap-2 mb-3 pb-2.5 border-b ${
            isLightMode ? 'border-amber-200/80' : 'border-slate-700/70'
          }`}
        >
          <BookOpen
            size={18}
            className={`shrink-0 ${isLightMode ? 'text-amber-700' : 'text-amber-400'}`}
          />
          <span
            className={`font-bold text-sm sm:text-base uppercase tracking-wide ${
              isLightMode ? 'text-amber-900' : 'text-amber-300'
            }`}
          >
            {section.passage_title || (isCloze ? 'Đoạn văn điền từ' : 'Đoạn văn đọc hiểu')}
          </span>
        </div>
        {renderPassage()}
      </div>

      {/* Questions Column */}
      <div className="lg:col-span-6 flex flex-col gap-4">
        {visibleQuestions.map(renderQuestionCard)}
      </div>
    </div>
  );
};

export default ReadingSectionView;
