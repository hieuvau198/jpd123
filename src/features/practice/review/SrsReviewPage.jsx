import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Spin, Tag, Empty } from 'antd';
import {
  ArrowLeft,
  Volume2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Headphones,
  Keyboard,
  ListChecks,
  Gauge,
} from 'lucide-react';
import {
  getUserVocabSrs,
  getDueVocabCards,
  getAllVocabSrsCards,
  recordVocabSrsBatch,
} from '@/shared/services/vocabSrsService';
import { recordStudyActivity } from '@/shared/services/streakService';
import { speakText } from '@/shared/utils/speechUtils';

const MAX_SESSION_CARDS = 20;

const shuffle = (arr = []) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const normalizeTyping = (str) =>
  String(str || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const SrsReviewPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [allCards, setAllCards] = useState([]);
  const [dueCards, setDueCards] = useState([]);
  const [queue, setQueue] = useState([]);
  const [mode, setMode] = useState('mc'); // 'mc' | 'typing' | 'listening'
  const [slowSpeech, setSlowSpeech] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [typedValue, setTypedValue] = useState('');
  const [checked, setChecked] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [results, setResults] = useState([]);
  const [finished, setFinished] = useState(false);

  const inputRef = useRef(null);

  const loadCards = useCallback(async () => {
    setLoading(true);
    try {
      const map = await getUserVocabSrs(null, false);
      const all = getAllVocabSrsCards(map);
      const due = getDueVocabCards(map);
      setAllCards(all);
      setDueCards(due);
      const initialQueue = (due.length > 0 ? due : all).slice(0, MAX_SESSION_CARDS);
      setQueue(shuffle(initialQueue));
      setCurrentIndex(0);
      setResults([]);
      setFinished(false);
      setChecked(false);
      setSelectedOption(null);
      setTypedValue('');
      setShowHint(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  const currentCard = queue[currentIndex] || null;
  const speechRate = slowSpeech ? 0.72 : 0.95;

  const mcOptions = useMemo(() => {
    if (!currentCard) return [];
    const pool = allCards.filter(
      (c) => c.key !== currentCard.key && c.def && c.def !== currentCard.def
    );
    const distractors = shuffle(pool)
      .slice(0, 3)
      .map((c) => (mode === 'listening' ? c.word : c.def));
    const correctVal = mode === 'listening' ? currentCard.word : currentCard.def;
    return shuffle([correctVal, ...distractors]);
  }, [currentCard, allCards, mode]);

  useEffect(() => {
    if (!currentCard || finished) return;
    if (mode === 'listening' || mode === 'mc') {
      speakText(currentCard.word, 'en-US', speechRate);
    }
    if (mode === 'typing') {
      setTimeout(() => inputRef.current?.focus(), 80);
    }
  }, [currentCard, mode, finished, speechRate]);

  const handleAnswerOutcome = useCallback(
    (correct) => {
      if (!currentCard) return;
      setChecked(true);
      setIsCorrect(correct);
      setResults((prev) => [...prev, { card: currentCard, isCorrect: correct }]);
      if (mode === 'typing') {
        speakText(currentCard.word, 'en-US', speechRate);
      }
    },
    [currentCard, mode, speechRate]
  );

  const handleSelectMc = (opt) => {
    if (checked || !currentCard) return;
    setSelectedOption(opt);
    const target = mode === 'listening' ? currentCard.word : currentCard.def;
    handleAnswerOutcome(opt === target);
  };

  const handleCheckTyping = () => {
    if (checked || !currentCard || !typedValue.trim()) return;
    const correct = normalizeTyping(typedValue) === normalizeTyping(currentCard.word);
    handleAnswerOutcome(correct);
  };

  const handleNext = useCallback(async () => {
    if (!checked) return;
    if (currentIndex + 1 < queue.length) {
      setCurrentIndex((prev) => prev + 1);
      setChecked(false);
      setIsCorrect(false);
      setSelectedOption(null);
      setTypedValue('');
      setShowHint(false);
      return;
    }

    setFinished(true);
    const batch = results.map((r) => ({
      key: r.card.key,
      deckId: r.card.deckId,
      deckTitle: r.card.deckTitle,
      origin: r.card.word,
      def: r.card.def,
      pos: r.card.pos,
      ipa: r.card.ipa,
      isCorrect: r.isCorrect,
    }));
    await Promise.all([recordVocabSrsBatch(batch), recordStudyActivity()]);
  }, [checked, currentIndex, queue.length, results]);

  useEffect(() => {
    if (!checked || finished) return;
    const onKey = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [checked, finished, handleNext]);

  const handleSwitchMode = (nextMode) => {
    setMode(nextMode);
    setChecked(false);
    setIsCorrect(false);
    setSelectedOption(null);
    setTypedValue('');
    setShowHint(false);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  if (allCards.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 pt-20 pb-12">
        <div className="bg-white rounded-2xl p-6 text-center shadow-md">
          <Empty
            description={
              <span className="text-slate-600">
                Chưa có từ vựng nào trong hàng đợi SRS. Hãy học ít nhất 1 bộ Từ vựng để hệ thống tự
                lên lịch ôn tập ngắt quãng cho bạn!
              </span>
            }
          />
          <div className="mt-4 flex justify-center gap-2">
            <Button onClick={() => navigate('/')}>Trang chủ</Button>
            <Button type="primary" onClick={() => navigate('/flashcards')}>
              Học Từ vựng ngay
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    const correctCount = results.filter((r) => r.isCorrect).length;
    const totalCount = results.length;
    const pct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;
    const wrongCards = results.filter((r) => !r.isCorrect).map((r) => r.card);

    return (
      <div className="max-w-lg mx-auto px-3.5 pt-20 pb-12">
        <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-lg text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <Sparkles size={28} />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 m-0">
            Hoàn thành phiên ôn SRS!
          </h2>
          <p className="text-sm text-slate-500 mt-1 mb-4">
            Đúng <strong className="text-emerald-600">{correctCount}/{totalCount}</strong> từ ({pct}%) · Lịch ôn lại các từ đã được tự động cập nhật.
          </p>

          {wrongCards.length > 0 && (
            <div className="text-left mb-4 p-3 rounded-xl bg-rose-50/70 border border-rose-200/80">
              <div className="text-xs font-bold text-rose-700 mb-1.5">
                {wrongCards.length} từ cần ôn lại vào ngày mai:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {wrongCards.map((c) => (
                  <Tag key={c.key} color="error" style={{ margin: 0 }}>
                    {c.word} ({c.def})
                  </Tag>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-2">
            <Button size="large" onClick={() => navigate('/')}>
              Về trang chủ
            </Button>
            <Button
              size="large"
              type="primary"
              icon={<RotateCcw size={15} />}
              onClick={loadCards}
            >
              Ôn thêm lượt mới
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const hintText = currentCard?.word
    ? `${currentCard.word.slice(0, Math.min(2, currentCard.word.length))}${'•'.repeat(
        Math.max(1, currentCard.word.length - 2)
      )} (${currentCard.word.length} ký tự)`
    : '';

  return (
    <div className="max-w-xl mx-auto px-3.5 pt-16 pb-12">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Trang chủ</span>
        </button>

        <div className="text-xs font-bold text-white/90">
          {dueCards.length > 0 ? `Đến hạn: ${dueCards.length} từ` : `Ôn tự do (${allCards.length} từ)`} · {currentIndex + 1}/{queue.length}
        </div>
      </div>

      {/* Mode Selector + Speech Speed */}
      <div className="flex items-center justify-between gap-2 mb-3 overflow-x-auto pb-1">
        <div className="flex items-center gap-1.5">
          {[
            { key: 'mc', label: 'Trắc nghiệm', icon: ListChecks },
            { key: 'typing', label: 'Gõ từ', icon: Keyboard },
            { key: 'listening', label: 'Nghe', icon: Headphones },
          ].map((item) => {
            const Icon = item.icon;
            const active = mode === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSwitchMode(item.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 border cursor-pointer transition-all shrink-0 ${
                  active
                    ? 'bg-white text-indigo-700 border-white shadow-sm'
                    : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
                }`}
              >
                <Icon size={13} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setSlowSpeech((prev) => !prev)}
          className={`px-2.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 border cursor-pointer shrink-0 ${
            slowSpeech
              ? 'bg-amber-400 text-slate-900 border-amber-300'
              : 'bg-white/15 text-white border-white/25'
          }`}
          title="Chỉnh tốc độ đọc"
        >
          <Gauge size={13} />
          <span>{slowSpeech ? '0.7x' : '1.0x'}</span>
        </button>
      </div>

      {/* Main Review Card */}
      {currentCard && (
        <div className="bg-white rounded-2xl shadow-lg p-5 sm:p-6">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
            <span className="truncate max-w-[70%]">{currentCard.deckTitle || 'Từ vựng SRS'}</span>
            <Tag color="blue" style={{ margin: 0 }}>
              Hộp {currentCard.box || 1}/5
            </Tag>
          </div>

          <div className="text-center py-3">
            {mode === 'mc' && (
              <>
                <div className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {currentCard.word}
                </div>
                {currentCard.ipa && (
                  <div className="text-xs font-mono text-slate-400 mt-1">
                    /{String(currentCard.ipa).trim().replace(/^\/+|\/+$/g, '')}/
                  </div>
                )}
                <div className="mt-2.5 flex justify-center gap-2">
                  {currentCard.pos && <Tag color="geekblue">{currentCard.pos}</Tag>}
                  <Button
                    size="small"
                    shape="round"
                    icon={<Volume2 size={14} />}
                    onClick={() => speakText(currentCard.word, 'en-US', speechRate)}
                  >
                    Nghe
                  </Button>
                </div>
              </>
            )}

            {mode === 'typing' && (
              <>
                <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600 mb-1">
                  Gõ từ tiếng Anh tương ứng
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {currentCard.def}
                </div>
                <div className="mt-2 flex items-center justify-center gap-2">
                  {currentCard.pos && <Tag color="geekblue">{currentCard.pos}</Tag>}
                  <Button
                    size="small"
                    type="dashed"
                    onClick={() => setShowHint(true)}
                    disabled={showHint || checked}
                  >
                    {showHint ? hintText : 'Gợi ý chữ cái'}
                  </Button>
                  <Button
                    size="small"
                    shape="circle"
                    icon={<Volume2 size={14} />}
                    onClick={() => speakText(currentCard.word, 'en-US', speechRate)}
                  />
                </div>
              </>
            )}

            {mode === 'listening' && (
              <div className="flex flex-col items-center gap-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  Nghe phát âm và chọn từ đúng
                </div>
                <button
                  type="button"
                  onClick={() => speakText(currentCard.word, 'en-US', speechRate)}
                  className="w-16 h-16 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white flex items-center justify-center shadow-md border-none cursor-pointer transition-all"
                >
                  <Volume2 size={30} />
                </button>
                <div className="text-xs text-slate-400">Chạm loa để nghe lại</div>
              </div>
            )}
          </div>

          {/* Answer Input Area */}
          {mode === 'typing' ? (
            <div className="mt-4 flex flex-col gap-3">
              <Input
                ref={inputRef}
                size="large"
                value={typedValue}
                disabled={checked}
                onChange={(e) => setTypedValue(e.target.value)}
                onPressEnter={handleCheckTyping}
                placeholder="Nhập từ tiếng Anh..."
                className="rounded-xl text-base font-semibold"
              />
              {!checked && (
                <Button
                  type="primary"
                  size="large"
                  block
                  disabled={!typedValue.trim()}
                  onClick={handleCheckTyping}
                  className="!rounded-xl !font-bold"
                >
                  Kiểm tra
                </Button>
              )}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {mcOptions.map((opt, idx) => {
                const target = mode === 'listening' ? currentCard.word : currentCard.def;
                let cls = 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-400';
                if (checked) {
                  if (opt === target) {
                    cls = 'bg-emerald-50 border-emerald-500 text-emerald-800';
                  } else if (opt === selectedOption) {
                    cls = 'bg-rose-50 border-rose-500 text-rose-800';
                  } else {
                    cls = 'bg-slate-50/50 border-slate-100 text-slate-400';
                  }
                }
                return (
                  <button
                    key={`${idx}-${opt}`}
                    type="button"
                    disabled={checked}
                    onClick={() => handleSelectMc(opt)}
                    className={`p-3.5 rounded-xl border-2 text-sm sm:text-base font-semibold text-center transition-all cursor-pointer ${cls}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          {/* Feedback + Next */}
          {checked && (
            <div
              className={`mt-4 p-3.5 rounded-xl border flex flex-col gap-2.5 ${
                isCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <div className="flex items-start gap-2 text-sm">
                {isCorrect ? (
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">
                    {isCorrect ? 'Chính xác!' : `Đáp án đúng: ${currentCard.word}`}
                  </div>
                  <div className="text-xs opacity-90 mt-0.5">
                    {currentCard.word} — {currentCard.def}
                  </div>
                </div>
              </div>
              <Button
                type="primary"
                size="middle"
                block
                onClick={handleNext}
                className="!rounded-xl !font-bold"
              >
                {currentIndex + 1 < queue.length ? 'Từ tiếp theo' : 'Hoàn thành phiên ôn'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SrsReviewPage;
