// src/components/flashcard/WordTestSession.jsx
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { Card, Button, Typography, Progress, Result, Flex, Modal } from 'antd';
import {
  ArrowLeft,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Sparkles,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import SessionResult from '@/shared/components/practice/SessionResult';
import { speakText } from '@/shared/utils/speechUtils';
import { recordVocabSrsBatch } from '@/shared/services/vocabSrsService';
import { buildWordTestQuestions } from './studying/wordStudyingUtils';
import { useStudyingExitGuard, isFullscreenSupported } from './studying/useStudyingExitGuard';

const { Title, Text } = Typography;
const BLANK_REGEX = /(_{2,})/;

const WordTestSession = ({ data, onBack }) => {
  const [runId, setRunId] = useState(0);
  const questions = useMemo(() => buildWordTestQuestions(data), [data, runId]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [wrongIds, setWrongIds] = useState(() => new Set());
  const [isFinished, setIsFinished] = useState(false);

  const timerRef = useRef(null);
  const advancingRef = useRef(false);

  const cleanupSession = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore Safari speechSynthesis errors
      }
    }
  }, []);

  const canFullscreen = isFullscreenSupported();

  useEffect(() => {
    return cleanupSession;
  }, [cleanupSession]);

  const isGuardEnabled = questions.length > 0 && !isFinished;

  const {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue,
    toggleFullscreen,
  } = useStudyingExitGuard({
    isGuardEnabled,
    onBack,
    onCleanup: cleanupSession,
  });

  const currentQ = questions[currentIndex];

  const srsRecordedRef = useRef(false);

  useEffect(() => {
    if (!isFinished || srsRecordedRef.current || questions.length === 0) return;
    srsRecordedRef.current = true;
    const entries = questions
      .filter((q) => q?.word?.origin)
      .map((q) => ({
        deckId: data?.id,
        deckTitle: data?.shortTitle || data?.title || '',
        origin: q.word.origin,
        def: q.word.def || '',
        pos: q.word.pos || '',
        ipa: q.word.spell || q.word.ipa || '',
        isCorrect: !wrongIds.has(q.questionKey),
      }));
    recordVocabSrsBatch(entries);
  }, [isFinished, questions, wrongIds, data?.id, data?.shortTitle, data?.title]);

  const advanceNext = useCallback(() => {
    if (advancingRef.current) return;
    advancingRef.current = true;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedAnswer(null);
      advancingRef.current = false;
    } else {
      setIsFinished(true);
      advancingRef.current = false;
    }
  }, [currentIndex, questions.length]);

  const handleSelectOption = (option) => {
    if (selectedAnswer !== null || !currentQ) return;
    setSelectedAnswer(option);

    const isCorrect = option === currentQ.correctAnswer;
    if (!isCorrect) {
      setWrongIds((prev) => {
        const next = new Set(prev);
        next.add(currentQ.questionKey);
        return next;
      });
    }

    speakText(currentQ.word.origin, 'en-US');

    if (isCorrect) {
      timerRef.current = setTimeout(() => {
        advanceNext();
      }, 750);
    }
  };

  useEffect(() => {
    if (selectedAnswer === null || !currentQ) return;
    if (selectedAnswer === currentQ.correctAnswer) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        advanceNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAnswer, currentQ, advanceNext]);

  const handleRestart = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    advancingRef.current = false;
    setCurrentIndex(0);
    setSelectedAnswer(null);
    setWrongIds(new Set());
    setIsFinished(false);
    setRunId((prev) => prev + 1);
  };

  if (questions.length === 0) {
    return (
      <div className="max-w-xl mx-auto my-20 px-4">
        <div className="bg-white/95 rounded-2xl shadow-lg p-6">
          <Result
            status="warning"
            title="Chưa có dữ liệu ngữ cảnh để kiểm tra"
            subTitle="Bài học này chưa có câu ngữ cảnh (contexts) cho các từ vựng."
            extra={
              <Button type="primary" onClick={handleBack}>
                Quay lại
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  if (isFinished) {
    const total = questions.length;
    const finalScore = Math.max(0, Math.round(((total - wrongIds.size) / total) * 100));

    return (
      <SessionResult
        score={finalScore}
        resultMessage={`Hoàn thành bài kiểm tra "${data.title}" (${total - wrongIds.size}/${total} câu đúng)!`}
        onBack={handleBack}
        onRestart={handleRestart}
        backText="Quay lại"
        restartText="Làm lại"
        practiceId={data.id}
        practiceType="Flashcard"
        practiceName={data.title}
        practiceMode="test"
      />
    );
  }

  if (!currentQ) return null;

  const isAnswered = selectedAnswer !== null;
  const isCorrectSelected = isAnswered && selectedAnswer === currentQ.correctAnswer;
  const isWrongSelected = isAnswered && !isCorrectSelected;
  const correctMeaning = currentQ.optionDefs?.[currentQ.correctAnswer] || currentQ.word?.def || '';
  const wrongMeaning = selectedAnswer ? currentQ.optionDefs?.[selectedAnswer] || '' : '';
  const progressPercent = Math.round((currentIndex / Math.max(1, questions.length)) * 100);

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
                : 'bg-teal-50 border-dashed border-teal-400 text-teal-400'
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
    <div className="max-w-4xl mx-auto px-4 pt-16 pb-16 overscroll-none">
      <div translate="no" className="notranslate flex flex-col gap-6">
        {/* Top Session Header */}
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-sm border border-white/60 px-4 py-3.5">
          <Flex justify="space-between" align="center" gap="middle" wrap="wrap">
            <Flex align="center" gap="small">
              <Button
                shape="circle"
                icon={<ArrowLeft size={18} />}
                onClick={handleBack}
                aria-label="Quay lại"
              />
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-600 uppercase tracking-wide">
                  <ClipboardCheck size={14} />
                  <span>Kiểm tra</span>
                </div>
                <Title level={5} style={{ margin: 0, color: '#0f172a' }}>
                  {data.title}
                </Title>
              </div>
            </Flex>

            <Flex align="center" gap="small" className="min-w-[200px] flex-1 sm:flex-initial justify-end">
              <div className="min-w-[160px] flex-1 sm:flex-initial">
                <Flex justify="space-between" align="center" className="mb-1">
                  <Text type="secondary" className="text-xs font-semibold">
                    Tiến độ
                  </Text>
                  <Text strong className="text-xs text-teal-600">
                    Câu {currentIndex + 1} / {questions.length}
                  </Text>
                </Flex>
                <Progress
                  percent={progressPercent}
                  showInfo={false}
                  size="small"
                  strokeColor="#0d9488"
                />
              </div>

              {canFullscreen && (
                <Button
                  shape="circle"
                  size="small"
                  icon={isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                  title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                />
              )}
            </Flex>
          </Flex>
        </div>

        {/* Question Card */}
        <Card
          className="rounded-2xl shadow-lg border border-white/60 bg-white/95 backdrop-blur-md text-center"
          style={{ margin: 0 }}
          styles={{ body: { padding: '32px 24px' } }}
        >
          <Text type="secondary" className="block mb-3 text-sm font-medium">
            Chọn từ phù hợp nhất để hoàn thành ngữ cảnh sau:
          </Text>

          <div className="flex flex-col items-center gap-2 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 bg-teal-50 px-3 py-1 rounded-full mb-1">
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
        </Card>

        {/* 4 Multiple Choice Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {currentQ.options.map((opt, idx) => {
            let cardClass =
              'bg-white/95 border-slate-200 hover:border-teal-400 hover:shadow-md text-slate-800';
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
              isWrongSelected && (opt === currentQ.correctAnswer || opt === selectedAnswer)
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
                  {correctMeaning ? ` — ${correctMeaning}` : ''}
                </span>
              </div>
              <div className="flex items-start gap-2 text-rose-800">
                <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <span>
                  Bạn chọn: <strong>{selectedAnswer}</strong>
                  {wrongMeaning ? ` — ${wrongMeaning}` : ''}
                </span>
              </div>
            </div>
            <div className="flex justify-end">
              <Button size="small" type="primary" onClick={advanceNext}>
                Tiếp theo
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Exit Confirmation Modal to prevent accidental Back button exits */}
      <Modal
        open={exitModalOpen}
        title="Thoát chế độ Kiểm tra?"
        onCancel={handleContinue}
        centered
        footer={[
          <Button key="exit" danger onClick={confirmExit}>
            Thoát Kiểm tra
          </Button>,
          <Button key="continue" type="primary" onClick={handleContinue}>
            Tiếp tục làm bài
          </Button>,
        ]}
      >
        <p className="text-slate-600 mb-0">
          Nếu thoát bây giờ, kết quả bài kiểm tra hiện tại sẽ không được lưu.
        </p>
      </Modal>
    </div>
  );
};

export default WordTestSession;
