import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Button, Tag } from 'antd';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lightbulb,
  CheckCircle2,
  BookOpen,
  Sun,
  Moon,
  Edit3,
  ZoomIn,
  ZoomOut,
  Filter,
} from 'lucide-react';
import { flattenExamQuestions, renderRichText, SECTION_TYPE_LABELS } from '../examUtils';

const getCorrectAnswerDisplay = (q) => {
  if (!q) return '';
  if (Array.isArray(q.options) && q.correct_answer !== undefined) {
    const found = q.options.find((o) => String(o.id) === String(q.correct_answer));
    if (found) return `${found.id}. ${found.text}`;
  }
  if (Array.isArray(q.accepted_answers) && q.accepted_answers.length > 0) {
    return q.accepted_answers.join(' / ');
  }
  if (Array.isArray(q.correct_order) && q.correct_order.length > 0) {
    return q.correct_order.join(' → ');
  }
  return String(q.correct_answer ?? '');
};

const ExamProjectorView = ({
  data,
  focusQuestionIds = null,
  onClose,
  onQuickEditQuestion = null,
}) => {
  const allQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const focusSet = useMemo(
    () =>
      Array.isArray(focusQuestionIds) && focusQuestionIds.length > 0
        ? new Set(focusQuestionIds.map(String))
        : null,
    [focusQuestionIds]
  );

  const [onlyFocused, setOnlyFocused] = useState(() => Boolean(focusSet && focusSet.size > 0));
  const [index, setIndex] = useState(0);
  // revealStage: 0 = question only, 1 = hint, 2 = answer, 3 = explanation
  const [revealStage, setRevealStage] = useState(0);
  const [fontScale, setFontScale] = useState(1); // 0.9 | 1 | 1.15 | 1.3
  const [isLightMode, setIsLightMode] = useState(true);

  const list = useMemo(() => {
    if (onlyFocused && focusSet) {
      const filtered = allQuestions.filter((q) => focusSet.has(String(q.qId)));
      if (filtered.length > 0) return filtered;
    }
    return allQuestions;
  }, [allQuestions, onlyFocused, focusSet]);

  const current = list[index] || list[0] || null;

  useEffect(() => {
    document.body.setAttribute('data-hide-navbar', 'true');
    window.dispatchEvent(new Event('navbarVisibilityChange'));
    return () => {
      document.body.removeAttribute('data-hide-navbar');
      window.dispatchEvent(new Event('navbarVisibilityChange'));
    };
  }, []);

  useEffect(() => {
    setIndex(0);
    setRevealStage(0);
  }, [onlyFocused]);

  const goPrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1));
    setRevealStage(0);
  }, []);

  const goNext = useCallback(() => {
    setIndex((prev) => Math.min(list.length - 1, prev + 1));
    setRevealStage(0);
  }, [list.length]);

  const advanceReveal = useCallback(() => {
    setRevealStage((prev) => (prev < 3 ? prev + 1 : 0));
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        advanceReveal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goNext, goPrev, advanceReveal]);

  if (!current) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-white">
        <p className="text-slate-600 mb-4">Đề thi này chưa có câu hỏi.</p>
        <Button type="primary" onClick={onClose}>
          Quay lại
        </Button>
      </div>
    );
  }

  const q = current.question || {};
  const promptText =
    q.prompt || q.sentence || q.question || q.original_sentence || '';
  const hints = Array.isArray(q.hints) ? q.hints.filter(Boolean) : [];
  const showHint = revealStage >= 1;
  const showAnswer = revealStage >= 2;
  const showExplanation = revealStage >= 3;

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        isLightMode ? 'bg-slate-50 text-slate-900' : 'bg-[#020617] text-slate-100'
      }`}
    >
      {/* Top Projector Control Bar */}
      <div
        className={`sticky top-0 z-30 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
          isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Button icon={<ArrowLeft size={15} />} onClick={onClose}>
            Thoát chiếu
          </Button>
          <Tag color="purple" style={{ margin: 0, fontWeight: 700 }}>
            CHẾ ĐỘ CHIẾU CHỮA ĐỀ
          </Tag>
          <span className="text-sm font-bold truncate hidden md:inline">
            {data?.shortTitle || data?.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {focusSet && focusSet.size > 0 && (
            <Button
              size="small"
              type={onlyFocused ? 'primary' : 'default'}
              icon={<Filter size={13} />}
              onClick={() => setOnlyFocused((prev) => !prev)}
            >
              {onlyFocused ? `Câu lớp sai (${focusSet.size})` : 'Đang xem tất cả'}
            </Button>
          )}
          <Button
            size="small"
            icon={<ZoomOut size={14} />}
            onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.1).toFixed(2))))}
          />
          <Button
            size="small"
            icon={<ZoomIn size={14} />}
            onClick={() => setFontScale((s) => Math.min(1.4, Number((s + 0.1).toFixed(2))))}
          />
          <Button
            size="small"
            icon={isLightMode ? <Moon size={14} /> : <Sun size={14} />}
            onClick={() => setIsLightMode((v) => !v)}
          />
          {onQuickEditQuestion && (
            <Button
              size="small"
              icon={<Edit3 size={13} />}
              onClick={() => onQuickEditQuestion(current)}
            >
              Sửa câu này
            </Button>
          )}
        </div>
      </div>

      {/* Main Slide Body */}
      <div className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-10 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-black text-base">
              Câu {current.number}
            </span>
            <Tag color="blue" style={{ margin: 0 }}>
              {SECTION_TYPE_LABELS[current.type] || current.sectionTitle}
            </Tag>
          </div>
          <span className="text-sm font-bold opacity-70">
            {index + 1} / {list.length}
          </span>
        </div>

        {/* Reading Passage if any */}
        {current.section?.passage && (
          <div
            className={`p-4 sm:p-5 rounded-2xl border max-h-[30vh] overflow-y-auto leading-relaxed ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-800'
                : 'bg-slate-900 border-slate-800 text-slate-200'
            }`}
            style={{ fontSize: `${Math.round(16 * fontScale)}px` }}
          >
            {renderRichText(current.section.passage)}
          </div>
        )}

        {/* Question Prompt */}
        <div
          className={`p-5 sm:p-8 rounded-2xl border shadow-sm leading-relaxed font-semibold ${
            isLightMode
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-slate-900 border-slate-800 text-white'
          }`}
          style={{ fontSize: `${Math.round(22 * fontScale)}px` }}
        >
          {renderRichText(promptText)}
          {q.prefix && (
            <div className="mt-3 text-indigo-600 font-bold">
              → {q.prefix} ...
            </div>
          )}
          {showExplanation && q.prompt_vi && (
            <div
              className="mt-3 pt-3 border-t border-slate-200/70 text-slate-500 font-normal"
              style={{ fontSize: `${Math.round(16 * fontScale)}px` }}
            >
              Dịch: {q.prompt_vi}
            </div>
          )}
        </div>

        {/* Options Grid (for MCQ / Find Error / Reading) */}
        {Array.isArray(q.options) && q.options.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {q.options.map((opt) => {
              const isRight = showAnswer && String(opt.id) === String(q.correct_answer);
              return (
                <div
                  key={opt.id}
                  className={`p-4 sm:p-5 rounded-2xl border-2 transition-all font-semibold flex items-start gap-3 ${
                    isRight
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-md'
                      : isLightMode
                        ? 'bg-white border-slate-200 text-slate-800'
                        : 'bg-slate-900 border-slate-700 text-slate-200'
                  }`}
                  style={{ fontSize: `${Math.round(19 * fontScale)}px` }}
                >
                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-black shrink-0 text-base ${
                      isRight
                        ? 'bg-emerald-600 text-white'
                        : isLightMode
                          ? 'bg-slate-100 text-slate-700'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {opt.id}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div>{renderRichText(opt.text)}</div>
                    {showExplanation && opt.vi && (
                      <div className="text-sm font-normal opacity-75 mt-1">{opt.vi}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Revealable Teaching Layers */}
        {showHint && hints.length > 0 && (
          <div
            className="p-4 rounded-2xl border bg-amber-50 border-amber-300 text-amber-950"
            style={{ fontSize: `${Math.round(17 * fontScale)}px` }}
          >
            <div className="font-extrabold inline-flex items-center gap-1.5 text-amber-700 mb-1">
              <Lightbulb size={18} /> Gợi ý cho lớp:
            </div>
            <ul className="m-0 pl-5 space-y-1">
              {hints.map((h, i) => (
                <li key={i}>{renderRichText(h)}</li>
              ))}
            </ul>
          </div>
        )}

        {showAnswer && (
          <div
            className="p-4 rounded-2xl border bg-emerald-50 border-emerald-400 text-emerald-950"
            style={{ fontSize: `${Math.round(18 * fontScale)}px` }}
          >
            <div className="font-extrabold inline-flex items-center gap-1.5 text-emerald-700">
              <CheckCircle2 size={18} /> Đáp án đúng: {getCorrectAnswerDisplay(q)}
            </div>
          </div>
        )}

        {showExplanation && q.explanation && (
          <div
            className="p-5 rounded-2xl border bg-indigo-50 border-indigo-200 text-slate-800 whitespace-pre-line leading-relaxed"
            style={{ fontSize: `${Math.round(17 * fontScale)}px` }}
          >
            <div className="font-extrabold inline-flex items-center gap-1.5 text-indigo-700 mb-1.5">
              <BookOpen size={18} /> Giải thích chi tiết:
            </div>
            <div>{renderRichText(q.explanation)}</div>
          </div>
        )}
      </div>

      {/* Sticky Bottom Presenter Controls */}
      <div
        className={`sticky bottom-0 z-30 px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 ${
          isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
        }`}
      >
        <Button size="large" icon={<ChevronLeft size={18} />} disabled={index === 0} onClick={goPrev}>
          Câu trước
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="large"
            type={revealStage === 1 ? 'primary' : 'default'}
            icon={<Lightbulb size={16} />}
            onClick={() => setRevealStage((s) => (s >= 1 ? 0 : 1))}
          >
            Gợi ý
          </Button>
          <Button
            size="large"
            type={revealStage === 2 ? 'primary' : 'default'}
            icon={<Eye size={16} />}
            onClick={() => setRevealStage((s) => (s >= 2 ? 1 : 2))}
            className={revealStage >= 2 ? '!bg-emerald-600 !border-none !text-white' : ''}
          >
            Đáp án
          </Button>
          <Button
            size="large"
            type={revealStage === 3 ? 'primary' : 'default'}
            icon={<BookOpen size={16} />}
            onClick={() => setRevealStage((s) => (s >= 3 ? 2 : 3))}
          >
            Giải thích (Space)
          </Button>
        </div>

        <Button
          size="large"
          type="primary"
          disabled={index >= list.length - 1}
          onClick={goNext}
        >
          Câu sau <ChevronRight size={18} className="inline ml-1" />
        </Button>
      </div>
    </div>
  );
};

export default ExamProjectorView;
