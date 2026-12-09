// src/components/exam/ExamSession.jsx
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button, Modal, Drawer, Badge } from 'antd';
import {
  ArrowLeft,
  Clock,
  Send,
  Sun,
  Moon,
  LayoutGrid,
  Trophy,
  RotateCcw,
  Eye,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileCheck2,
  BookOpen,
} from 'lucide-react';
import SessionResult from '../SessionResult';
import {
  flattenExamQuestions,
  isQuestionAnswered,
  gradeExam,
  renderRichText,
} from './examUtils';
import MultipleChoiceQuestion from './questions/MultipleChoiceQuestion';
import FillBlankQuestion from './questions/FillBlankQuestion';
import FindErrorQuestion from './questions/FindErrorQuestion';
import SentenceRewriteQuestion from './questions/SentenceRewriteQuestion';
import SentenceReorderQuestion from './questions/SentenceReorderQuestion';
import ReadingSectionView from './questions/ReadingSectionView';

const SECTION_TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  fill_blank: 'Điền từ',
  find_error: 'Tìm lỗi sai',
  reading_cloze: 'Đọc điền từ',
  reading_comprehension: 'Đọc hiểu',
  sentence_rewrite: 'Viết lại câu',
  sentence_reorder: 'Sắp xếp câu',
};

const formatTimer = (totalSeconds) => {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const ExamSession = ({ data, onHome }) => {
  const sections = data?.sections || [];
  const durationMinutes = Number(data?.duration_minutes) || 0;
  const totalDurationSeconds = durationMinutes > 0 ? durationMinutes * 60 : 0;

  const [isLightMode, setIsLightMode] = useState(() => {
    const saved = localStorage.getItem('exam_theme');
    return saved ? saved === 'light' : true;
  });

  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [gradeResult, setGradeResult] = useState(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [showTimeoutModal, setShowTimeoutModal] = useState(false);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);

  // 'all' or sectionIndex (number)
  const [activeSectionFilter, setActiveSectionFilter] = useState('all');
  // 'all' or 'wrong' (available after submission)
  const [reviewFilter, setReviewFilter] = useState('all');

  // Timer state
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timeoutTriggeredRef = useRef(false);

  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const totalQuestions = flatQuestions.length;

  // Group flattened questions by sectionIndex for quick rendering
  const questionsBySection = useMemo(() => {
    const map = {};
    flatQuestions.forEach((item) => {
      if (!map[item.sectionIndex]) map[item.sectionIndex] = [];
      map[item.sectionIndex].push(item);
    });
    return map;
  }, [flatQuestions]);

  // Count answered questions
  const answeredCount = useMemo(() => {
    return flatQuestions.reduce((acc, item) => {
      return acc + (isQuestionAnswered(item.question, item.type, answers[item.qId]) ? 1 : 0);
    }, 0);
  }, [flatQuestions, answers]);

  // Live timer (ticks while exam is active)
  useEffect(() => {
    if (submitted) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (
          totalDurationSeconds > 0 &&
          next >= totalDurationSeconds &&
          !timeoutTriggeredRef.current
        ) {
          timeoutTriggeredRef.current = true;
          setShowTimeoutModal(true);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [submitted, totalDurationSeconds]);

  const toggleTheme = () => {
    setIsLightMode((prev) => {
      const next = !prev;
      localStorage.setItem('exam_theme', next ? 'light' : 'dark');
      return next;
    });
  };

  const handleAnswerChange = (qId, value) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [qId]: value }));
  };

  const executeSubmit = () => {
    const graded = gradeExam(data, answers);
    setGradeResult(graded);
    setSubmitted(true);
    setShowSubmitConfirm(false);
    setShowTimeoutModal(false);
    setShowResultModal(true);
  };

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
    setGradeResult(null);
    setShowResultModal(false);
    setShowSubmitConfirm(false);
    setShowTimeoutModal(false);
    setReviewFilter('all');
    setActiveSectionFilter('all');
    setElapsedSeconds(0);
    timeoutTriggeredRef.current = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToQuestion = (item) => {
    setNavDrawerOpen(false);
    if (activeSectionFilter !== 'all' && activeSectionFilter !== item.sectionIndex) {
      setActiveSectionFilter(item.sectionIndex);
      setTimeout(() => {
        const el = document.getElementById(`exam-q-${item.number}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    } else {
      const el = document.getElementById(`exam-q-${item.number}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const remainingSeconds = totalDurationSeconds > 0 ? Math.max(0, totalDurationSeconds - elapsedSeconds) : null;
  const isTimeLow = remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= 300;
  const isTimeExpired = remainingSeconds !== null && remainingSeconds === 0;

  const renderSingleQuestion = (item) => {
    const res = gradeResult?.resultsById?.[item.qId];
    const commonProps = {
      key: item.qId,
      question: item.question,
      qNumber: item.number,
      value: answers[item.qId],
      onChange: (val) => handleAnswerChange(item.qId, val),
      submitted,
      result: res,
      isLightMode,
    };

    switch (item.type) {
      case 'fill_blank':
        return <FillBlankQuestion {...commonProps} value={answers[item.qId] || ''} />;
      case 'find_error':
        return <FindErrorQuestion {...commonProps} />;
      case 'sentence_rewrite':
        return <SentenceRewriteQuestion {...commonProps} value={answers[item.qId] || ''} />;
      case 'sentence_reorder':
        return <SentenceReorderQuestion {...commonProps} />;
      case 'multiple_choice':
      default:
        return <MultipleChoiceQuestion {...commonProps} />;
    }
  };

  const renderQuestionNavigatorGrid = () => (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
          Tiến độ làm bài
        </span>
        <span className="font-bold text-indigo-500">
          {answeredCount}/{totalQuestions} câu
        </span>
      </div>

      {/* Progress bar */}
      <div className={`w-full h-2 rounded-full overflow-hidden ${isLightMode ? 'bg-slate-200' : 'bg-slate-800'}`}>
        <div
          className="h-full bg-indigo-500 transition-all duration-300"
          style={{ width: `${totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0}%` }}
        />
      </div>

      {/* Numbered pills grouped by section */}
      <div className="flex flex-col gap-3 max-h-[55vh] overflow-y-auto pr-1">
        {sections.map((sec, sIdx) => {
          const secItems = questionsBySection[sIdx] || [];
          if (secItems.length === 0) return null;
          return (
            <div key={sec.id || sIdx}>
              <div
                className={`text-[11px] font-bold uppercase tracking-wider mb-1.5 truncate ${
                  isLightMode ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                P{sIdx + 1}: {SECTION_TYPE_LABELS[sec.type] || sec.title}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {secItems.map((item) => {
                  const answered = isQuestionAnswered(item.question, item.type, answers[item.qId]);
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
                      onClick={() => scrollToQuestion(item)}
                      className={`h-8 rounded-lg border text-xs transition-all cursor-pointer ${pillClass}`}
                    >
                      {item.number}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
        {!submitted ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-600 inline-block" /> Đã làm
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={`w-3 h-3 rounded border inline-block ${isLightMode ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-700'}`} /> Chưa làm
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
          onClick={() => setShowSubmitConfirm(true)}
          className="!h-11 !font-bold !rounded-xl !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-md"
        >
          Nộp bài ({answeredCount}/{totalQuestions})
        </Button>
      ) : (
        <div className="flex flex-col gap-2">
          <Button
            type="primary"
            block
            icon={<Trophy size={16} />}
            onClick={() => setShowResultModal(true)}
            className="!h-10 !font-semibold !rounded-xl !bg-amber-500 hover:!bg-amber-400 !border-none"
          >
            Xem bảng điểm
          </Button>
          <Button
            block
            icon={<RotateCcw size={16} />}
            onClick={handleReset}
            className="!h-10 !font-semibold !rounded-xl"
          >
            Làm lại đề này
          </Button>
        </div>
      )}
    </div>
  );

  const visibleSections = sections
    .map((sec, idx) => ({ sec, idx }))
    .filter(({ idx }) => activeSectionFilter === 'all' || activeSectionFilter === idx);

  return (
    <div
      className={`w-full min-h-screen pb-24 pt-14 transition-colors duration-300 ${
        isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#020617] text-slate-100'
      }`}
    >
      {/* STICKY EXAM HEADER */}
      <div
        className={`sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors ${
          isLightMode
            ? 'bg-white/95 border-slate-200 shadow-sm'
            : 'bg-[#070b24]/95 border-cyan-950/80 shadow-lg'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Back + Title */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onHome}
              title="Quay lại danh sách đề thi"
              className={`shrink-0 w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                isLightMode
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  : 'border-cyan-500/30 bg-[#0c1236] text-cyan-400 hover:border-cyan-400'
              }`}
            >
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-bold m-0 truncate">
                {data?.title || 'Đề thi luyện tập'}
              </h1>
              <div className={`text-xs flex items-center gap-2 ${isLightMode ? 'text-slate-500' : 'text-slate-400'}`}>
                <span>{totalQuestions} câu</span>
                <span>•</span>
                <span>Đã làm {answeredCount}/{totalQuestions}</span>
              </div>
            </div>
          </div>

          {/* Right: Timer + Theme + Submit/Result */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Timer Pill */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-mono font-bold ${
                submitted
                  ? isLightMode
                    ? 'bg-slate-100 border-slate-300 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                  : isTimeExpired
                  ? 'bg-rose-100 border-rose-400 text-rose-700 animate-pulse'
                  : isTimeLow
                  ? 'bg-amber-100 border-amber-400 text-amber-800'
                  : isLightMode
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-[#0c1236] border-cyan-500/40 text-cyan-300'
              }`}
              title={totalDurationSeconds > 0 ? 'Thời gian còn lại' : 'Thời gian đã làm'}
            >
              <Clock size={15} />
              <span>
                {submitted
                  ? formatTimer(elapsedSeconds)
                  : remainingSeconds !== null
                  ? formatTimer(remainingSeconds)
                  : formatTimer(elapsedSeconds)}
              </span>
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
              className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                isLightMode
                  ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                  : 'bg-[#0c1236] border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
              }`}
            >
              {isLightMode ? <Moon size={16} /> : <Sun size={16} />}
            </button>

            {/* Primary Submit / Result button */}
            {!submitted ? (
              <Button
                type="primary"
                icon={<Send size={15} />}
                onClick={() => setShowSubmitConfirm(true)}
                className="!h-9 !px-4 !rounded-xl !font-bold !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-sm"
              >
                Nộp bài
              </Button>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="primary"
                  icon={<Trophy size={15} />}
                  onClick={() => setShowResultModal(true)}
                  className="!h-9 !rounded-xl !font-semibold !bg-amber-500 hover:!bg-amber-400 !border-none"
                >
                  <span className="hidden sm:inline">Kết quả</span> ({gradeResult?.scoreOutOf10}đ)
                </Button>
                <Button
                  icon={<RotateCcw size={15} />}
                  onClick={handleReset}
                  className="!h-9 !rounded-xl"
                >
                  <span className="hidden sm:inline">Làm lại</span>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* SECTION FILTER TABS */}
        <div className="max-w-7xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveSectionFilter('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap border transition-all cursor-pointer ${
              activeSectionFilter === 'all'
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                : isLightMode
                ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                : 'bg-[#090f33] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            Tất cả ({sections.length} phần)
          </button>

          {sections.map((sec, idx) => {
            const secItems = questionsBySection[idx] || [];
            const secAnswered = secItems.filter((it) =>
              isQuestionAnswered(it.question, it.type, answers[it.qId])
            ).length;

            return (
              <button
                key={sec.id || idx}
                type="button"
                onClick={() => setActiveSectionFilter(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeSectionFilter === idx
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                    : isLightMode
                    ? 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
                    : 'bg-[#090f33] border-slate-800 text-slate-300 hover:border-cyan-500/50'
                }`}
              >
                <span>Phần {idx + 1}</span>
                <span className="opacity-75 text-[11px]">
                  ({secAnswered}/{secItems.length})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN CONTENT + STICKY NAVIGATOR */}
      <div className="max-w-7xl mx-auto px-4 pt-6">
        {/* Post-submission Summary Banner */}
        {submitted && gradeResult && (
          <div
            className={`mb-6 p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
              isLightMode
                ? 'bg-white border-emerald-200 shadow-sm'
                : 'bg-[#070f2b] border-emerald-500/40'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex flex-col items-center justify-center text-emerald-600">
                <span className="text-xl font-black leading-none">{gradeResult.scoreOutOf10}</span>
                <span className="text-[10px] font-bold uppercase">/ 10 đ</span>
              </div>
              <div>
                <div className="font-bold text-base sm:text-lg flex items-center gap-2">
                  <FileCheck2 size={18} className="text-emerald-500" />
                  <span>Đã nộp bài • Đạt {gradeResult.scorePercent}%</span>
                </div>
                <div className="text-xs sm:text-sm text-slate-500 flex flex-wrap gap-3 mt-1">
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                    <CheckCircle2 size={14} /> Đúng: {gradeResult.totalCorrect}
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                    <XCircle size={14} /> Sai: {gradeResult.totalWrong}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={14} /> Thời gian: {formatTimer(elapsedSeconds)}
                  </span>
                </div>
              </div>
            </div>

            {/* Review filter */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReviewFilter('all')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  reviewFilter === 'all'
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : isLightMode
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Tất cả ({gradeResult.totalQuestions})
              </button>
              <button
                type="button"
                onClick={() => setReviewFilter('wrong')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                  reviewFilter === 'wrong'
                    ? 'bg-rose-600 border-rose-600 text-white'
                    : isLightMode
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Chỉ câu sai ({gradeResult.totalWrong})
              </button>
            </div>
          </div>
        )}

        {/* Exam description banner (before submit) */}
        {!submitted && data?.description && activeSectionFilter === 'all' && (
          <div
            className={`mb-6 p-4 rounded-2xl border text-sm leading-relaxed flex items-start gap-3 ${
              isLightMode
                ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                : 'bg-[#09123b] border-cyan-900/60 text-slate-200'
            }`}
          >
            <BookOpen size={18} className="text-indigo-500 shrink-0 mt-0.5" />
            <div>{renderRichText(data.description)}</div>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT: Exam Sections & Questions */}
          <div className="xl:col-span-9 flex flex-col gap-8">
            {visibleSections.map(({ sec, idx }) => {
              const secItems = questionsBySection[idx] || [];
              const filteredItems =
                submitted && reviewFilter === 'wrong'
                  ? secItems.filter((it) => !gradeResult?.resultsById?.[it.qId]?.isCorrect)
                  : secItems;

              if (submitted && reviewFilter === 'wrong' && filteredItems.length === 0) {
                return null;
              }

              const isReadingSection =
                sec.type === 'reading_cloze' || sec.type === 'reading_comprehension';

              return (
                <section
                  key={sec.id || idx}
                  className={`rounded-2xl border p-4 sm:p-6 shadow-sm ${
                    isLightMode
                      ? 'bg-white/80 border-slate-200'
                      : 'bg-[#05081f] border-slate-800/90'
                  }`}
                >
                  {/* Section header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-200/80 dark:border-slate-800">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-md bg-indigo-600 text-white text-xs font-bold uppercase tracking-wider">
                          Phần {idx + 1}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                            isLightMode
                              ? 'bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-slate-900 border-slate-700 text-cyan-300'
                          }`}
                        >
                          {SECTION_TYPE_LABELS[sec.type] || 'Bài tập'}
                        </span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-bold m-0">{sec.title}</h2>
                      {sec.instructions && (
                        <p className={`text-sm mt-1 mb-0 ${isLightMode ? 'text-slate-600' : 'text-slate-400'}`}>
                          {renderRichText(sec.instructions)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Section body */}
                  {isReadingSection ? (
                    <ReadingSectionView
                      section={sec}
                      sectionQuestions={secItems}
                      answers={answers}
                      onAnswerChange={handleAnswerChange}
                      submitted={submitted}
                      resultsById={gradeResult?.resultsById || {}}
                      reviewFilter={reviewFilter}
                      isLightMode={isLightMode}
                    />
                  ) : (
                    <div className="flex flex-col gap-4">
                      {filteredItems.map(renderSingleQuestion)}
                    </div>
                  )}
                </section>
              );
            })}

            {/* Empty state when filtering wrong answers and student got 100% */}
            {submitted && reviewFilter === 'wrong' && gradeResult?.totalWrong === 0 && (
              <div
                className={`p-10 rounded-2xl border text-center ${
                  isLightMode
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-[#063024] border-emerald-500/40 text-emerald-200'
                }`}
              >
                <CheckCircle2 size={40} className="mx-auto mb-3 text-emerald-500" />
                <div className="text-lg font-bold">Xuất sắc! Bạn không làm sai câu nào!</div>
              </div>
            )}

            {/* Bottom Submit Bar */}
            {!submitted && (
              <div
                className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
                  isLightMode
                    ? 'bg-white border-slate-200 shadow-sm'
                    : 'bg-[#070c26] border-slate-800'
                }`}
              >
                <div className="text-sm text-center sm:text-left">
                  <div className="font-bold text-base">Hoàn thành bài thi?</div>
                  <div className={isLightMode ? 'text-slate-500' : 'text-slate-400'}>
                    Bạn đã trả lời <strong>{answeredCount}/{totalQuestions}</strong> câu hỏi. Hãy kiểm tra kỹ trước khi nộp bài.
                  </div>
                </div>
                <Button
                  type="primary"
                  size="large"
                  icon={<Send size={16} />}
                  onClick={() => setShowSubmitConfirm(true)}
                  className="!h-12 !px-8 !rounded-xl !font-bold !bg-emerald-600 hover:!bg-emerald-500 !border-none shadow-md"
                >
                  Nộp bài ngay
                </Button>
              </div>
            )}
          </div>

          {/* RIGHT: Sticky Question Navigator (Desktop xl+) */}
          <aside className="hidden xl:block xl:col-span-3 sticky top-36">
            <div
              className={`rounded-2xl border p-4 shadow-sm ${
                isLightMode
                  ? 'bg-white border-slate-200'
                  : 'bg-[#05081f] border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm mb-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                <LayoutGrid size={16} className="text-indigo-500" />
                <span>Phiếu câu hỏi</span>
              </div>
              {renderQuestionNavigatorGrid()}
            </div>
          </aside>
        </div>
      </div>

      {/* FLOATING QUESTION NAVIGATOR BUTTON (Mobile & Tablet < xl) */}
      <div className="fixed bottom-5 right-5 z-40 xl:hidden">
        <Badge count={`${answeredCount}/${totalQuestions}`} color="#4f46e5" offset={[-8, 4]}>
          <Button
            type="primary"
            size="large"
            icon={<LayoutGrid size={18} />}
            onClick={() => setNavDrawerOpen(true)}
            className="!h-13 !px-5 !rounded-full !bg-indigo-600 hover:!bg-indigo-500 !border-2 !border-white shadow-2xl font-bold"
          >
            Phiếu câu hỏi
          </Button>
        </Badge>
      </div>

      <Drawer
        title="Phiếu câu hỏi"
        placement="right"
        width={320}
        open={navDrawerOpen}
        onClose={() => setNavDrawerOpen(false)}
      >
        {renderQuestionNavigatorGrid()}
      </Drawer>

      {/* SUBMIT CONFIRMATION MODAL */}
      <Modal
        open={showSubmitConfirm}
        onCancel={() => setShowSubmitConfirm(false)}
        onOk={executeSubmit}
        okText="Nộp bài ngay"
        cancelText="Tiếp tục làm"
        okButtonProps={{ className: '!bg-emerald-600 hover:!bg-emerald-500 !border-none !font-bold' }}
        centered
        title={
          <span className="flex items-center gap-2 font-bold">
            <Send size={18} className="text-emerald-600" />
            Xác nhận nộp bài thi
          </span>
        }
      >
        <div className="py-2 text-base">
          <p className="mb-2">
            Bạn đã trả lời <strong>{answeredCount} / {totalQuestions}</strong> câu hỏi.
          </p>
          {answeredCount < totalQuestions ? (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-sm flex items-start gap-2">
              <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-600" />
              <span>
                Vẫn còn <strong>{totalQuestions - answeredCount} câu chưa trả lời</strong>. Các câu bỏ trống sẽ tính 0 điểm. Bạn vẫn muốn nộp bài chứ?
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
              <span>Bạn đã làm đầy đủ tất cả các câu hỏi. Sẵn sàng chấm điểm!</span>
            </div>
          )}
        </div>
      </Modal>

      {/* TIME EXPIRED MODAL */}
      <Modal
        open={showTimeoutModal}
        onCancel={() => setShowTimeoutModal(false)}
        onOk={executeSubmit}
        okText="Nộp bài ngay"
        cancelText="Làm tiếp (Luyện tập)"
        centered
        title={
          <span className="flex items-center gap-2 font-bold text-rose-600">
            <Clock size={18} />
            Đã hết thời gian làm bài!
          </span>
        }
      >
        <p className="text-base">
          Thời gian {durationMinutes} phút cho đề thi đã kết thúc. Bạn đã trả lời{' '}
          <strong>{answeredCount}/{totalQuestions}</strong> câu. Bạn muốn nộp bài ngay hay tiếp tục luyện tập?
        </p>
      </Modal>

      {/* SESSION RESULT MODAL */}
      <Modal
        open={showResultModal}
        onCancel={() => setShowResultModal(false)}
        footer={null}
        width="100%"
        style={{ maxWidth: 1050, top: 20 }}
        styles={{ body: { padding: 0, backgroundColor: 'transparent' } }}
        destroyOnClose={false}
      >
        {gradeResult && (
          <div className="relative">
            <div className="flex justify-end p-3 bg-white/90 rounded-t-2xl">
              <Button
                type="dashed"
                icon={<Eye size={16} />}
                onClick={() => setShowResultModal(false)}
                className="font-semibold text-slate-700 hover:text-indigo-600"
              >
                Xem lại chi tiết đáp án & giải thích
              </Button>
            </div>

            <SessionResult
              score={gradeResult.scorePercent}
              onBack={onHome}
              onRestart={handleReset}
              backText="Danh sách Đề thi"
              restartText="Làm lại đề"
              resultMessage={`Đạt ${gradeResult.scoreOutOf10}/10 điểm — Đúng ${gradeResult.totalCorrect}/${gradeResult.totalQuestions} câu (Thời gian: ${formatTimer(elapsedSeconds)}).`}
              practiceId={data?.id}
              practiceType="Exam"
              practiceName={data?.title}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ExamSession;
