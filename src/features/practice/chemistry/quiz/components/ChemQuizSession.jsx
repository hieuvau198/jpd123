// src/features/practice/chemistry/quiz/components/ChemQuizSession.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { Button, Drawer } from 'antd';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  XCircle,
  Shuffle,
  Undo2,
  FlaskConical,
} from 'lucide-react';
import SessionResult from '@/shared/components/practice/SessionResult';
import { renderChemText, SafeBlockMath } from '../utils/chemFormulaRenderer';

const shuffleArray = (array) => {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const ChemQuizSession = ({ data, onHome, initialNumbers, practiceId }) => {
  const [queue, setQueue] = useState([]);
  const [score, setScore] = useState(0);
  const [totalAttempted, setTotalAttempted] = useState(0);
  const [finished, setFinished] = useState(false);

  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [answeredHistory, setAnsweredHistory] = useState([]);
  const [reviewIndex, setReviewIndex] = useState(null);
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);

  const knowledgeSections = useMemo(() => {
    if (!data?.knowledge) return [];
    if (Array.isArray(data.knowledge)) return data.knowledge;
    if (Array.isArray(data.knowledge.sections)) return data.knowledge.sections;
    return [];
  }, [data]);

  const hasKnowledge = knowledgeSections.length > 0;

  useEffect(() => {
    const questions = Array.isArray(data)
      ? data.flatMap((d) => d.questions || [])
      : data?.questions || [];
    const initialQuestions = initialNumbers ? questions.slice(0, initialNumbers) : questions;

    setQueue(initialQuestions);
    setTotalAttempted(initialQuestions.length);
    setScore(0);
    setFinished(false);
    setSelectedAnswer(null);
    setIsAnswered(false);
    setAnsweredHistory([]);
    setReviewIndex(null);
    setKnowledgeOpen(false);
  }, [data, initialNumbers]);

  const isReviewing = reviewIndex !== null && Boolean(answeredHistory[reviewIndex]);
  const currentQuestion = isReviewing ? answeredHistory[reviewIndex].question : queue[0];
  const correctAnswer = currentQuestion?.correctAnswer ?? currentQuestion?.answer;

  const activeSelectedAnswer = isReviewing
    ? answeredHistory[reviewIndex].selectedAnswer
    : selectedAnswer;
  const activeIsAnswered = isReviewing ? true : isAnswered;

  const handleSelectAnswer = (opt) => {
    if (activeIsAnswered || isReviewing) return;
    setSelectedAnswer(opt);
    setIsAnswered(true);
  };

  const handleNext = () => {
    const isCorrect = String(selectedAnswer).trim() === String(correctAnswer).trim();
    const newQueue = [...queue];
    const answeredQuestion = newQueue.shift();

    setAnsweredHistory((prev) => [
      ...prev,
      {
        question: answeredQuestion,
        selectedAnswer,
        isCorrect,
      },
    ]);

    if (!isCorrect) {
      const firstInsertIndex = Math.min(3, newQueue.length);
      newQueue.splice(firstInsertIndex, 0, { ...answeredQuestion, _isRetry: true });
      const secondInsertIndex = Math.min(6, newQueue.length);
      newQueue.splice(secondInsertIndex, 0, { ...answeredQuestion, _isRetry: true });
    } else if (!answeredQuestion._isRetry) {
      setScore((prev) => prev + 1);
    }

    setQueue(newQueue);
    setSelectedAnswer(null);
    setIsAnswered(false);
    setReviewIndex(null);

    if (newQueue.length === 0) {
      setFinished(true);
    }
  };

  const handleShuffle = () => {
    if (queue.length <= 1) return;
    setQueue((prevQueue) => {
      if (isAnswered) {
        const [current, ...rest] = prevQueue;
        return [current, ...shuffleArray(rest)];
      }
      return shuffleArray(prevQueue);
    });
  };

  const handleRestart = () => {
    const questions = Array.isArray(data)
      ? data.flatMap((d) => d.questions || [])
      : data?.questions || [];
    const initialQs = initialNumbers ? questions.slice(0, initialNumbers) : questions;

    setQueue(initialQs);
    setTotalAttempted(initialQs.length);
    setScore(0);
    setFinished(false);
    setSelectedAnswer(null);
    setIsAnswered(false);
    setAnsweredHistory([]);
    setReviewIndex(null);
  };

  if (finished) {
    const finalScore = totalAttempted > 0 ? Math.round((score / totalAttempted) * 100) : 0;
    return (
      <SessionResult
        score={finalScore}
        onBack={onHome}
        onRestart={handleRestart}
        backText="Về danh sách"
        restartText="Làm lại"
        resultMessage={`Bạn trả lời đúng ngay lần đầu ${score}/${totalAttempted} câu!`}
        practiceId={practiceId || data?.id}
        practiceType="Chem Quiz"
        practiceName={data?.title}
      />
    );
  }

  if (!currentQuestion) return null;

  const displayTitle = data?.shortTitle || data?.title || 'Bài tập Hóa học';
  const doneUnique = Math.min(score, totalAttempted);
  const progressPct = totalAttempted > 0 ? Math.round((doneUnique / totalAttempted) * 100) : 0;

  return (
    <div className="min-h-screen pt-16 pb-24 px-3 sm:px-6 max-w-3xl mx-auto">
      {/* Compact Top Bar */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-semibold border border-white/25 backdrop-blur-md cursor-pointer transition-colors"
        >
          <ArrowLeft size={14} />
          <span>Quay lại</span>
        </button>

        <div className="flex items-center gap-1.5">
          {hasKnowledge && (
            <button
              type="button"
              onClick={() => setKnowledgeOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-cyan-400/95 hover:bg-cyan-300 text-slate-950 text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-colors"
            >
              <BookOpen size={14} />
              <span>Kiến thức</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleShuffle}
            disabled={queue.length <= 1 || isReviewing}
            title="Trộn các câu còn lại"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-medium border border-white/25 backdrop-blur-md cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Shuffle size={14} />
            <span className="hidden sm:inline">Trộn</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-2xl shadow-lg p-4 sm:p-6">
        {/* Compact Header & Progress */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-cyan-700 mb-0.5">
              <FlaskConical size={12} />
              <span>{data?.grade ? `${data.grade} · Hóa học` : 'Hóa học'}</span>
            </div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 m-0 leading-snug">
              {displayTitle}
            </h1>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
            Còn {queue.length} câu
          </span>
        </div>

        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-4">
          <div
            className="h-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Review History Chips */}
        {answeredHistory.length > 0 && (
          <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
            {answeredHistory.map((item, idx) => {
              const isSelectedReview = reviewIndex === idx;
              const colorCls = item.isCorrect
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-rose-50 text-rose-700 border-rose-200';
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setReviewIndex(idx)}
                  className={`shrink-0 w-7 h-7 rounded-lg border text-xs font-bold flex items-center justify-center cursor-pointer transition-all ${colorCls} ${
                    isSelectedReview ? 'ring-2 ring-indigo-500' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setReviewIndex(null)}
              className={`shrink-0 px-2.5 h-7 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                reviewIndex === null
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Hiện tại
            </button>
          </div>
        )}

        {isReviewing && (
          <div className="mb-4 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-2 text-xs sm:text-sm text-amber-900">
            <span>
              Đang xem lại câu <b>#{reviewIndex + 1}</b> (
              {answeredHistory[reviewIndex].isCorrect ? 'Đúng' : 'Sai'})
            </span>
            <button
              type="button"
              onClick={() => setReviewIndex(null)}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
            >
              <Undo2 size={12} />
              Về câu hiện tại
            </button>
          </div>
        )}

        {/* Question Box */}
        <div className="mb-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="text-[15px] sm:text-base font-bold text-slate-900 leading-relaxed">
            {currentQuestion._isRetry && (
              <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[11px] font-bold align-middle">
                Làm lại
              </span>
            )}
            {renderChemText(currentQuestion.text || currentQuestion.question)}
          </div>

          {currentQuestion.formula && (
            <div className="mt-3 p-3 rounded-lg bg-sky-50 border-l-4 border-sky-500 text-center overflow-x-auto text-base sm:text-lg">
              <SafeBlockMath math={currentQuestion.formula} />
            </div>
          )}

          {currentQuestion.svgCode && (
            <div
              className="flex justify-center mt-3 overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: currentQuestion.svgCode }}
            />
          )}
        </div>

        {/* Options List (Full-row mobile-friendly tap targets) */}
        <div className="flex flex-col gap-2.5">
          {(currentQuestion.options || []).map((opt, idx) => {
            const isThisCorrect = String(opt).trim() === String(correctAnswer).trim();
            const isThisSelected = String(opt).trim() === String(activeSelectedAnswer).trim();

            let stateClass =
              'bg-white border-slate-200 text-slate-800 hover:border-indigo-400 active:bg-slate-50';
            if (activeIsAnswered) {
              if (isThisCorrect) {
                stateClass = 'bg-emerald-600 border-emerald-600 text-white';
              } else if (isThisSelected) {
                stateClass = 'bg-rose-500 border-rose-500 text-white';
              } else {
                stateClass = 'bg-slate-50 border-slate-200 text-slate-500 opacity-75';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={activeIsAnswered || isReviewing}
                onClick={() => handleSelectAnswer(opt)}
                className={`w-full text-left px-3.5 py-3 rounded-xl border-2 transition-all flex items-center gap-3 cursor-pointer disabled:cursor-default ${stateClass}`}
              >
                <span
                  className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold ${
                    activeIsAnswered && (isThisCorrect || isThisSelected)
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {OPTION_LETTERS[idx] || idx + 1}
                </span>

                <span className="flex-1 text-sm sm:text-[15px] font-medium leading-snug break-words">
                  {renderChemText(opt)}
                </span>

                {activeIsAnswered && isThisCorrect && (
                  <CheckCircle2 size={18} className="shrink-0" />
                )}
                {activeIsAnswered && isThisSelected && !isThisCorrect && (
                  <XCircle size={18} className="shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {/* Explanation (shown only after answering) */}
        {activeIsAnswered && currentQuestion.explanation && (
          <div className="mt-4 p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-slate-800 text-sm leading-relaxed">
            <div className="text-xs font-extrabold uppercase tracking-wide text-sky-700 mb-1">
              Giải thích
            </div>
            <div>{renderChemText(currentQuestion.explanation)}</div>
          </div>
        )}

        {/* Next Button */}
        {!isReviewing && isAnswered && (
          <div className="mt-4 flex justify-end">
            <Button
              type="primary"
              size="large"
              icon={<ArrowRight size={17} />}
              onClick={handleNext}
              className="w-full sm:w-auto font-bold"
            >
              Câu tiếp theo
            </Button>
          </div>
        )}
      </div>

      {/* Opt-in Knowledge Drawer (only opened when student clicks "Kiến thức") */}
      <Drawer
        title={
          <div className="flex items-center gap-2 text-slate-900 font-bold">
            <BookOpen size={17} className="text-cyan-600" />
            <span>Kiến thức trọng tâm</span>
          </div>
        }
        placement="right"
        width={Math.min(480, typeof window !== 'undefined' ? window.innerWidth : 480)}
        open={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
      >
        {data?.knowledge?.summary && (
          <p className="text-sm text-slate-600 mb-4 leading-relaxed">
            {renderChemText(data.knowledge.summary)}
          </p>
        )}

        <div className="flex flex-col gap-4">
          {knowledgeSections.map((sec, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80"
            >
              {sec.title && (
                <h3 className="text-sm font-extrabold text-slate-900 m-0 mb-2">
                  {renderChemText(sec.title)}
                </h3>
              )}
              {sec.formula && (
                <div className="my-2 p-2.5 rounded-lg bg-sky-50 border-l-4 border-sky-500 text-center overflow-x-auto">
                  <SafeBlockMath math={sec.formula} />
                </div>
              )}
              {sec.svgCode && (
                <div
                  className="flex justify-center my-2 overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: sec.svgCode }}
                />
              )}
              {Array.isArray(sec.points) && sec.points.length > 0 && (
                <ul className="m-0 pl-4 flex flex-col gap-1.5 text-sm text-slate-700 leading-relaxed">
                  {sec.points.map((pt, pIdx) => (
                    <li key={pIdx}>{renderChemText(pt)}</li>
                  ))}
                </ul>
              )}
              {sec.note && (
                <div className="mt-2.5 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                  <b>Lưu ý:</b> {renderChemText(sec.note)}
                </div>
              )}
            </div>
          ))}
        </div>
      </Drawer>
    </div>
  );
};

export default ChemQuizSession;