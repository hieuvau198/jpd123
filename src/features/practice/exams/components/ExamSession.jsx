import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Button, Drawer, Badge, Modal } from 'antd';
import {
  ArrowLeft,
  Clock,
  Send,
  LayoutGrid,
  CheckCircle2,
  XCircle,
  FileCheck2,
  BookOpen,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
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
import ExamHeaderBar from './ExamHeaderBar';
import ExamQuestionNavigator from './ExamQuestionNavigator';
import ExamActionModals from './ExamActionModals';
import {
  useStudyingExitGuard,
  requestFullscreenSafe,
  exitFullscreenSafe,
} from '@/features/practice/flashcards/components/studying/useStudyingExitGuard';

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
  const [reviewFilter, setReviewFilter] = useState('all');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const timeoutTriggeredRef = useRef(false);

  const {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue,
    toggleFullscreen,
  } = useStudyingExitGuard({
    isGuardEnabled: !submitted,
    onBack: onHome,
  });

  useEffect(() => {
    requestFullscreenSafe();
    return () => {
      exitFullscreenSafe();
    };
  }, []);

  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const totalQuestions = flatQuestions.length;

  const questionsBySection = useMemo(() => {
    const map = {};
    flatQuestions.forEach((item) => {
      if (!map[item.sectionIndex]) map[item.sectionIndex] = [];
      map[item.sectionIndex].push(item);
    });
    return map;
  }, [flatQuestions]);

  const answeredCount = useMemo(
    () =>
      flatQuestions.reduce(
        (acc, item) =>
          acc + (isQuestionAnswered(item.question, item.type, answers[item.qId]) ? 1 : 0),
        0
      ),
    [flatQuestions, answers]
  );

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
    setElapsedSeconds(0);
    timeoutTriggeredRef.current = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToQuestion = (item) => {
    setNavDrawerOpen(false);
    if (!item) return;
    const el = document.getElementById(`exam-q-${item.number}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const remainingSeconds =
    totalDurationSeconds > 0 ? Math.max(0, totalDurationSeconds - elapsedSeconds) : null;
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

  const visibleSections = sections.map((sec, idx) => ({ sec, idx }));

  const navigatorProps = {
    sections,
    questionsBySection,
    sectionTypeLabels: SECTION_TYPE_LABELS,
    answers,
    answeredCount,
    totalQuestions,
    submitted,
    gradeResult,
    isLightMode,
    onJumpToQuestion: scrollToQuestion,
    onRequestSubmit: () => setShowSubmitConfirm(true),
    onOpenResult: () => setShowResultModal(true),
    onReset: handleReset,
  };

  const headerBarProps = {
    title: data?.title,
    answeredCount,
    totalQuestions,
    submitted,
    gradeResult,
    isLightMode,
    totalDurationSeconds,
    elapsedSeconds,
    remainingSeconds,
    isTimeLow,
    isTimeExpired,
    formatTimer,
    onHome: handleBack,
    onToggleTheme: toggleTheme,
    isFullscreen,
    onToggleFullscreen: toggleFullscreen,
    onRequestSubmit: () => setShowSubmitConfirm(true),
    onOpenResult: () => setShowResultModal(true),
    onReset: handleReset,
  };

  return (
    <div
      className={`w-full min-h-screen pb-24 pt-14 transition-colors duration-300 ${
        isLightMode ? 'bg-slate-100 text-slate-800' : 'bg-[#020617] text-slate-100'
      }`}
    >
      <div className="xl:flex xl:items-start">
        <ExamHeaderBar {...headerBarProps} />

        <div className="flex-1 min-w-0 max-w-7xl mx-auto px-4 pt-4 xl:pt-6">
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

        {!submitted && data?.description && (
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
                    <div className="flex flex-col gap-4">{filteredItems.map(renderSingleQuestion)}</div>
                  )}
                </section>
              );
            })}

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

          <aside className="hidden xl:block xl:col-span-3 sticky top-20">
            <div
              className={`rounded-2xl border p-4 shadow-sm ${
                isLightMode ? 'bg-white border-slate-200' : 'bg-[#05081f] border-slate-800'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm mb-3 pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                <LayoutGrid size={16} className="text-indigo-500" />
                <span>Phiếu câu hỏi</span>
              </div>
              <ExamQuestionNavigator {...navigatorProps} />
            </div>
          </aside>
        </div>
        </div>
      </div>

      <div className="fixed bottom-5 right-5 z-40 xl:hidden">
        <Badge count={`${answeredCount}/${totalQuestions}`} color="#4f46e5" offset={[-6, 4]}>
          <Button
            type="primary"
            size="large"
            icon={<LayoutGrid size={18} />}
            onClick={() => setNavDrawerOpen(true)}
            className="!h-12 !px-4 !rounded-full !bg-indigo-600 hover:!bg-indigo-500 !border-2 !border-white shadow-2xl font-bold"
          >
            Thông tin & Phiếu câu hỏi
          </Button>
        </Badge>
      </div>

      <Drawer
        title="Thông tin bài thi & Phiếu câu hỏi"
        placement="right"
        width={330}
        open={navDrawerOpen}
        onClose={() => setNavDrawerOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setNavDrawerOpen(false);
                handleBack();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Quay lại</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className="w-8 h-8 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 flex items-center justify-center cursor-pointer"
              >
                {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className="w-8 h-8 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 flex items-center justify-center cursor-pointer"
              >
                {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
              </button>
            </div>
          </div>

          <div>
            <div className="font-bold text-sm text-slate-800 leading-snug">
              {data?.title || 'Đề thi'}
            </div>
            <div
              className={`mt-2 flex items-center justify-between px-3 py-2 rounded-xl border font-mono font-bold text-sm ${
                submitted
                  ? 'bg-slate-100 border-slate-300 text-slate-600'
                  : isTimeExpired
                  ? 'bg-rose-100 border-rose-400 text-rose-700'
                  : isTimeLow
                  ? 'bg-amber-100 border-amber-400 text-amber-800'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold">
                <Clock size={14} />
                {totalDurationSeconds > 0 && !submitted ? 'Thời gian còn lại' : 'Thời gian đã làm'}
              </span>
              <span>
                {submitted
                  ? formatTimer(elapsedSeconds)
                  : remainingSeconds !== null
                  ? formatTimer(remainingSeconds)
                  : formatTimer(elapsedSeconds)}
              </span>
            </div>
          </div>

          <ExamQuestionNavigator {...navigatorProps} isLightMode={true} />
        </div>
      </Drawer>

      <ExamActionModals
        data={data}
        answeredCount={answeredCount}
        totalQuestions={totalQuestions}
        durationMinutes={durationMinutes}
        elapsedSeconds={elapsedSeconds}
        formatTimer={formatTimer}
        gradeResult={gradeResult}
        showSubmitConfirm={showSubmitConfirm}
        onCloseSubmitConfirm={() => setShowSubmitConfirm(false)}
        showTimeoutModal={showTimeoutModal}
        onCloseTimeoutModal={() => setShowTimeoutModal(false)}
        showResultModal={showResultModal}
        onCloseResultModal={() => setShowResultModal(false)}
        onSubmit={executeSubmit}
        onHome={confirmExit}
        onReset={handleReset}
      />

      <Modal
        open={exitModalOpen}
        title="Thoát chế độ Thi?"
        onCancel={handleContinue}
        centered
        footer={[
          <Button key="exit" danger onClick={confirmExit}>
            Thoát bài thi
          </Button>,
          <Button key="continue" type="primary" onClick={handleContinue}>
            Tiếp tục làm bài
          </Button>,
        ]}
      >
        <p className="text-slate-600 mb-0">
          Nếu thoát bây giờ, bài làm hiện tại của bạn sẽ không được lưu.
        </p>
      </Modal>
    </div>
  );
};

export default ExamSession;
