// src/components/flashcard/studying/WordStudyingPracticeStep.jsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, Button, Typography, Progress, Tag, Flex } from 'antd';
import { Volume2, RotateCcw, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import { speakText } from '@/shared/utils/speechUtils';
import { buildSubPhaseQuestions, shuffleArray } from './wordStudyingUtils';

const { Title, Text } = Typography;

const SUB_PHASES = [
  {
    key: 'origin_to_def',
    shortTitle: '1. Từ gốc → Nghĩa',
    title: 'Nhớ định nghĩa — Giai đoạn 1',
    instruction: 'Chọn định nghĩa đúng cho từ dưới đây:',
  },
  {
    key: 'def_to_origin',
    shortTitle: '2. Nghĩa → Từ gốc',
    title: 'Nhớ định nghĩa — Giai đoạn 2',
    instruction: 'Chọn từ tiếng Anh tương ứng với định nghĩa sau:',
  },
  {
    key: 'context',
    shortTitle: '3. Ngữ cảnh',
    title: 'Áp dụng trong ngữ cảnh',
    instruction: 'Chọn từ phù hợp nhất để hoàn thành ngữ cảnh sau:',
  },
];

const BLANK_REGEX = /(_{2,})/;

const WordStudyingPracticeStep = ({
  group,
  groupIndex,
  allItems,
  onComplete,
  onReviewWords,
}) => {
  // Determine active sub-phases for this group (skip context phase only if no word has contexts)
  const hasContextWords = group.items.some((w) => w.contexts && w.contexts.length > 0);
  const activePhases = hasContextWords
    ? SUB_PHASES
    : SUB_PHASES.filter((p) => p.key !== 'context');

  const [subPhaseIdx, setSubPhaseIdx] = useState(0);
  const [queue, setQueue] = useState(() =>
    buildSubPhaseQuestions(group.items, allItems, activePhases[0].key, groupIndex)
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);

  // Track unique questions & first-attempt mistakes cleanly via refs to avoid stale closures
  const wrongKeysRef = useRef(new Set());
  const totalUniqueRef = useRef(
    group.items.length * 2 +
      group.items.filter((w) => w.contexts && w.contexts.length > 0).length
  );
  const timerRef = useRef(null);
  const advancingRef = useRef(false);

  const currentPhase = activePhases[subPhaseIdx];
  const currentQ = queue[currentIndex];

  // Clear timers & speech on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Auto-speak English word when entering an origin_to_def question
  useEffect(() => {
    if (currentQ && currentQ.subPhase === 'origin_to_def') {
      speakText(currentQ.word.origin, 'en-US');
    }
  }, [currentIndex, subPhaseIdx, currentQ]);

  const advanceQuestion = useCallback(
    (wasCorrect) => {
      if (advancingRef.current) return;
      advancingRef.current = true;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      if (!wasCorrect) {
        // Re-append the missed question to the END of the current sub-phase queue
        const retryQuestion = {
          ...currentQ,
          options: shuffleArray(currentQ.options),
          isRetry: true,
        };
        setQueue((prev) => [...prev, retryQuestion]);
        setCurrentIndex((prev) => prev + 1);
        setSelectedAnswer(null);
        advancingRef.current = false;
        return;
      }

      // Answered correctly: move forward in current sub-phase or advance to next sub-phase
      if (currentIndex + 1 < queue.length) {
        setCurrentIndex((prev) => prev + 1);
        setSelectedAnswer(null);
        advancingRef.current = false;
        return;
      }

      // Finished current sub-phase -> move to next sub-phase
      const nextSubPhaseIdx = subPhaseIdx + 1;
      if (nextSubPhaseIdx < activePhases.length) {
        const nextPhaseKey = activePhases[nextSubPhaseIdx].key;
        const nextQueue = buildSubPhaseQuestions(group.items, allItems, nextPhaseKey, groupIndex);
        setSubPhaseIdx(nextSubPhaseIdx);
        setQueue(nextQueue);
        setCurrentIndex(0);
        setSelectedAnswer(null);
        advancingRef.current = false;
        return;
      }

      // All sub-phases completed for this group
      onComplete({
        totalQuestions: totalUniqueRef.current,
        wrongKeys: new Set(wrongKeysRef.current),
      });
    },
    [currentQ, currentIndex, queue.length, subPhaseIdx, activePhases, group.items, allItems, groupIndex, onComplete]
  );

  const handleSelectOption = (option) => {
    if (selectedAnswer !== null || !currentQ) return;
    setSelectedAnswer(option);

    const isCorrect = option === currentQ.correctAnswer;
    if (!isCorrect) {
      wrongKeysRef.current.add(currentQ.questionKey);
    }

    // Pronounce the target English word upon answering
    if (currentQ.subPhase === 'def_to_origin' || currentQ.subPhase === 'context') {
      speakText(currentQ.word.origin, 'en-US');
    }

    if (isCorrect) {
      timerRef.current = setTimeout(() => {
        advanceQuestion(true);
      }, 750);
    }
  };

  useEffect(() => {
    if (selectedAnswer === null || !currentQ) return;
    const isCorrectNow = selectedAnswer === currentQ.correctAnswer;
    if (isCorrectNow) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advanceQuestion(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAnswer, currentQ, advanceQuestion]);

  if (!currentQ) return null;

  const isAnswered = selectedAnswer !== null;
  const isCorrectSelected = isAnswered && selectedAnswer === currentQ.correctAnswer;
  const isWrongSelected = isAnswered && !isCorrectSelected;
  const isContextWrong = currentQ.subPhase === 'context' && isWrongSelected;
  const correctMeaning = currentQ.optionDefs?.[currentQ.correctAnswer] || currentQ.word?.def || '';
  const wrongMeaning = selectedAnswer ? currentQ.optionDefs?.[selectedAnswer] || '' : '';
  const progressPercent = Math.round((currentIndex / Math.max(1, queue.length)) * 100);

  const renderContextPrompt = (text) => {
    const parts = text.split(BLANK_REGEX);
    if (parts.length === 1) {
      return <span>{text}</span>;
    }

    return parts.map((part, idx) => {
      if (BLANK_REGEX.test(part)) {
        return (
          <span
            key={idx}
            className={`inline-block mx-1.5 px-3 py-0.5 rounded-lg border-2 font-bold align-baseline transition-all ${
              isAnswered
                ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                : 'bg-indigo-50 border-dashed border-indigo-400 text-indigo-400'
            }`}
          >
            {isAnswered ? currentQ.correctAnswer : '________'}
          </span>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div translate="no" className="notranslate flex flex-col gap-5">
      {/* Sub-phase Stepper & Progress Bar */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-white/60 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            {activePhases.map((phase, idx) => {
              const isDone = idx < subPhaseIdx;
              const isActive = idx === subPhaseIdx;
              return (
                <span
                  key={phase.key}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : isDone
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {isDone ? '✓ ' : ''}
                  {phase.shortTitle}
                </span>
              );
            })}
          </div>

          <Button
            size="small"
            type="text"
            onClick={onReviewWords}
            className="text-slate-500 hover:text-indigo-600 text-xs"
          >
            Xem lại từ vựng
          </Button>
        </div>

        <Flex justify="space-between" align="center" className="mb-1">
          <Text strong className="text-slate-700 text-sm">
            {currentPhase.title}
          </Text>
          <Flex align="center" gap="small">
            {currentQ.isRetry && (
              <Tag color="warning" icon={<RotateCcw size={11} className="inline mr-1" />}>
                Lặp lại câu sai
              </Tag>
            )}
            <Text type="secondary" className="text-xs font-semibold">
              Câu {currentIndex + 1} / {queue.length}
            </Text>
          </Flex>
        </Flex>
        <Progress
          percent={progressPercent}
          showInfo={false}
          size="small"
          strokeColor="#4f46e5"
          status="active"
        />
      </div>

      {/* Question Card */}
      <Card
        className="rounded-2xl shadow-lg border border-white/60 bg-white/95 backdrop-blur-md text-center"
        styles={{ body: { padding: '32px 24px' } }}
      >
        <Text type="secondary" className="block mb-3 text-sm font-medium">
          {currentPhase.instruction}
        </Text>

        {currentQ.subPhase === 'origin_to_def' && (
          <div className="flex flex-col items-center gap-2">
            <Title level={2} style={{ margin: 0, color: '#0f172a' }}>
              {currentQ.prompt}
            </Title>
            {currentQ.word.pos && (
              <Tag color="blue" style={{ margin: 0 }}>
                {currentQ.word.pos}
              </Tag>
            )}
            <Button
              type="dashed"
              shape="round"
              icon={<Volume2 size={16} />}
              onClick={() => speakText(currentQ.word.origin, 'en-US')}
              className="mt-2 flex items-center gap-1.5"
            >
              Nghe phát âm
            </Button>
          </div>
        )}

        {currentQ.subPhase === 'def_to_origin' && (
          <div className="flex flex-col items-center gap-2">
            <Title level={2} style={{ margin: 0, color: '#0f172a' }}>
              {currentQ.prompt}
            </Title>
            {currentQ.word.pos && (
              <Tag color="geekblue" style={{ margin: 0 }}>
                Loại từ: {currentQ.word.pos}
              </Tag>
            )}
          </div>
        )}

        {currentQ.subPhase === 'context' && (
          <div className="flex flex-col items-center gap-2 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full mb-1">
              <Sparkles size={13} />
              <span>Ngữ cảnh áp dụng</span>
            </div>
            <div className="text-xl sm:text-2xl font-semibold text-slate-800 leading-relaxed">
              {renderContextPrompt(currentQ.prompt)}
            </div>
            {currentQ.promptMeaning && (
              <Text type="secondary" className="text-sm mt-1">
                {currentQ.promptMeaning}
              </Text>
            )}
          </div>
        )}
      </Card>

      {/* 4 Multiple Choice Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {currentQ.options.map((opt, idx) => {
          let cardClass =
            'bg-white/95 border-slate-200 hover:border-indigo-400 hover:shadow-md text-slate-800';
          if (isAnswered) {
            if (opt === currentQ.correctAnswer) {
              cardClass = 'bg-emerald-50 border-emerald-500 text-emerald-700 shadow-sm';
            } else if (opt === selectedAnswer) {
              cardClass = 'bg-rose-50 border-rose-500 text-rose-700 shadow-sm';
            } else {
              cardClass = 'bg-white/70 border-slate-200 text-slate-400';
            }
          }

          const optionMeaning =
            isContextWrong && (opt === currentQ.correctAnswer || opt === selectedAnswer)
              ? currentQ.optionDefs?.[opt] || (opt === currentQ.correctAnswer ? currentQ.word?.def : '')
              : '';

          return (
            <button
              key={`${idx}-${opt}`}
              type="button"
              disabled={isAnswered}
              onClick={() => handleSelectOption(opt)}
              className={`min-h-[88px] p-4 sm:p-5 rounded-xl border-2 text-center font-semibold text-base sm:text-lg transition-all flex flex-col items-center justify-center gap-1 ${
                isAnswered ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
              } ${cardClass}`}
            >
              <span>{opt}</span>
              {optionMeaning && (
                <span className="text-xs sm:text-sm font-medium opacity-90 leading-snug">
                  {optionMeaning}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback Bar */}
      {isAnswered && isCorrectSelected && (
        <div className="rounded-xl p-4 border flex items-center gap-2.5 bg-emerald-50 border-emerald-200 text-emerald-800">
          <CheckCircle2 size={22} className="text-emerald-600 shrink-0" />
          <div className="text-sm sm:text-base font-medium">
            <span>Chính xác!</span>
          </div>
        </div>
      )}

      {isWrongSelected && (
        <div className="rounded-xl p-3.5 sm:p-4 border bg-rose-50/90 border-rose-200 text-slate-800 flex flex-col gap-2.5">
          <div className="flex flex-col gap-1.5 text-sm sm:text-base">
            <div className="flex items-start gap-2 text-emerald-800">
              <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Đáp án đúng: <strong>{currentQ.correctAnswer}</strong>
                {isContextWrong && correctMeaning ? ` — ${correctMeaning}` : ''}
                {!isContextWrong && currentQ.subPhase === 'origin_to_def' && currentQ.word?.origin
                  ? ` (${currentQ.word.origin})`
                  : ''}
                {!isContextWrong && currentQ.subPhase === 'def_to_origin' && currentQ.word?.def
                  ? ` — ${currentQ.word.def}`
                  : ''}
              </span>
            </div>
            <div className="flex items-start gap-2 text-rose-800">
              <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <span>
                Bạn chọn: <strong>{selectedAnswer}</strong>
                {isContextWrong && wrongMeaning ? ` — ${wrongMeaning}` : ''}
              </span>
            </div>
          </div>
          <div className="flex justify-end">
            <Button size="middle" type="primary" onClick={() => advanceQuestion(false)}>
              Đã hiểu → Tiếp theo
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WordStudyingPracticeStep;
