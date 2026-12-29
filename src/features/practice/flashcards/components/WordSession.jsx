import React, { useState, useEffect } from 'react';
import {
  Layers,
  ClipboardCheck,
  ArrowLeft,
  BookOpenCheck,
  ChevronRight,
} from 'lucide-react';
import FlashcardSession from './FlashcardSession';
import WordStudyingSession from './WordStudyingSession';
import WordTestSession from './WordTestSession';
import { isWordStudyingModeData } from './studying/wordStudyingUtils';
import { requestFullscreenSafe } from './studying/useStudyingExitGuard';

const shuffleArray = (array) => {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
};

const WordSession = ({ data, onHome, initialNumbers, initialMode = null }) => {
  const canUseStudyingMode = isWordStudyingModeData(data);
  const resolvedInitialMode =
    initialMode === 'view'
      ? 'view'
      : (initialMode === 'studying' || initialMode === 'test') && canUseStudyingMode
        ? initialMode
        : null;
  const [mode, setMode] = useState(resolvedInitialMode);
  const [sessionData, setSessionData] = useState(null);

  useEffect(() => {
    setMode(resolvedInitialMode);
  }, [data?.id, resolvedInitialMode]);

  useEffect(() => {
    if (data && data.questions) {
      if (initialNumbers && !isNaN(initialNumbers) && initialNumbers > 0) {
        const limit = Math.min(initialNumbers, data.questions.length);
        const shuffled = shuffleArray([...data.questions]);
        const selectedQuestions = shuffled.slice(0, limit);
        setSessionData({ ...data, questions: selectedQuestions });
      } else {
        setSessionData(data);
      }
    } else if (isWordStudyingModeData(data)) {
      setSessionData(data);
    } else if (data) {
      setSessionData(data);
    }
  }, [data, initialNumbers]);

  if (!data || !sessionData) return null;

  const handleEnterGuardedMode = (targetMode) => {
    requestFullscreenSafe();
    setMode(targetMode);
  };

  if (mode === 'studying')
    return <WordStudyingSession data={data} onHome={onHome} onBack={() => setMode(null)} />;
  if (mode === 'view')
    return <FlashcardSession data={sessionData} onHome={onHome} onBack={() => setMode(null)} />;
  if (mode === 'test')
    return <WordTestSession data={data} onHome={onHome} onBack={() => setMode(null)} />;

  const wordCount = Array.isArray(sessionData.questions)
    ? sessionData.questions.length
    : Array.isArray(data.words)
    ? data.words.length
    : 0;

  return (
    <div className="min-h-screen max-w-xl mx-auto px-3.5 sm:px-6 pt-16 pb-12">
      <div className="mb-4">
        <button
          type="button"
          onClick={onHome}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold border border-white/20 backdrop-blur-md transition-all cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Quay lại</span>
        </button>
      </div>

      <div className="mb-5 px-0.5">
        <h1 className="text-xl sm:text-2xl font-extrabold text-white m-0 leading-snug">
          {sessionData.shortTitle || sessionData.title}
        </h1>
        {wordCount > 0 && (
          <div className="text-xs sm:text-sm text-white/80 font-medium mt-1">
            {wordCount} từ vựng
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {canUseStudyingMode && (
          <button
            type="button"
            onClick={() => handleEnterGuardedMode('studying')}
            className="w-full p-4 rounded-2xl bg-white border-2 border-indigo-200 hover:border-indigo-500 active:scale-[0.99] shadow-md text-left flex items-center gap-3.5 transition-all cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BookOpenCheck size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-extrabold text-slate-900">Học Từ</div>
              <div className="text-xs text-slate-500 mt-0.5 truncate">
                Học từng nhóm từ kèm luyện tập ngay
              </div>
            </div>
            <ChevronRight size={20} className="text-indigo-500 shrink-0" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setMode('view')}
          className="w-full p-4 rounded-2xl bg-white border-2 border-sky-200 hover:border-sky-500 active:scale-[0.99] shadow-md text-left flex items-center gap-3.5 transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Layers size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-base font-extrabold text-slate-900">Flashcard</div>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              Lật thẻ ôn nhanh nghĩa và phát âm
            </div>
          </div>
          <ChevronRight size={20} className="text-sky-500 shrink-0" />
        </button>

        {canUseStudyingMode && (
          <button
            type="button"
            onClick={() => handleEnterGuardedMode('test')}
            className="w-full p-4 rounded-2xl bg-white border-2 border-teal-200 hover:border-teal-500 active:scale-[0.99] shadow-md text-left flex items-center gap-3.5 transition-all cursor-pointer"
          >
            <div className="w-12 h-12 rounded-xl bg-teal-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ClipboardCheck size={22} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base font-extrabold text-slate-900">Kiểm tra</div>
              <div className="text-xs text-slate-500 mt-0.5 truncate">
                Điền từ vào câu ngữ cảnh
              </div>
            </div>
            <ChevronRight size={20} className="text-teal-500 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
};

export default WordSession;