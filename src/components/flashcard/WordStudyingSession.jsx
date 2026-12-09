// src/components/flashcard/WordStudyingSession.jsx
import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { Button, Typography, Progress, Result, Flex, Modal } from 'antd';
import { ArrowLeft, BookOpenCheck, Maximize2, Minimize2 } from 'lucide-react';
import SessionResult from '../SessionResult';
import WordStudyingShowStep from './studying/WordStudyingShowStep';
import WordStudyingPracticeStep from './studying/WordStudyingPracticeStep';
import WordStudyingGroupComplete from './studying/WordStudyingGroupComplete';
import {
  isWordStudyingModeData,
  normalizeWordStudyingGroups,
} from './studying/wordStudyingUtils';

const { Title, Text } = Typography;

const getFullscreenElement = () => {
  if (typeof document === 'undefined') return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
};

const requestFullscreenSafe = () => {
  if (typeof document === 'undefined' || getFullscreenElement()) return;
  const el = document.documentElement;
  const requestFs =
    el.requestFullscreen ||
    el.webkitRequestFullscreen ||
    el.mozRequestFullScreen ||
    el.msRequestFullscreen;
  if (requestFs) {
    try {
      const res = requestFs.call(el);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Ignore unsupported browsers
    }
  }
};

const exitFullscreenSafe = () => {
  if (typeof document === 'undefined' || !getFullscreenElement()) return;
  const exitFs =
    document.exitFullscreen ||
    document.webkitExitFullscreen ||
    document.mozCancelFullScreen ||
    document.msExitFullscreen;
  if (exitFs) {
    try {
      const res = exitFs.call(document);
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Ignore
    }
  }
};

const WordStudyingSession = ({ data, onBack }) => {
  const isValidData = useMemo(() => isWordStudyingModeData(data), [data]);
  const groups = useMemo(() => normalizeWordStudyingGroups(data), [data]);
  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const [groupIndex, setGroupIndex] = useState(0);
  const [step, setStep] = useState('show'); // 'show' | 'practice' | 'group_complete' | 'session_complete'
  const [practiceRunId, setPracticeRunId] = useState(0);
  const [groupResults, setGroupResults] = useState({});
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(getFullscreenElement()));
  const [exitModalOpen, setExitModalOpen] = useState(false);

  const guardActiveRef = useRef(true);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Track fullscreen changes
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(getFullscreenElement()));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Guard against accidental mobile Back button & tab close while studying
  const isGuardEnabled = isValidData && groups.length > 0 && step !== 'session_complete';

  useEffect(() => {
    if (!isGuardEnabled) return undefined;

    guardActiveRef.current = true;
    if (!window.history.state?.wordStudyingGuard) {
      window.history.pushState({ wordStudyingGuard: true }, '', window.location.href);
    }

    const handlePopState = () => {
      if (!guardActiveRef.current) return;
      // Re-push sentinel state so the user stays in Học Từ and must confirm via modal
      window.history.pushState({ wordStudyingGuard: true }, '', window.location.href);
      setExitModalOpen(true);
    };

    const handleBeforeUnload = (e) => {
      if (!guardActiveRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isGuardEnabled]);

  const confirmExit = useCallback(() => {
    guardActiveRef.current = false;
    setExitModalOpen(false);
    stopSpeech();
    exitFullscreenSafe();
    if (onBack) onBack();
  }, [onBack, stopSpeech]);

  const handleContinueStudying = () => {
    setExitModalOpen(false);
    requestFullscreenSafe();
  };

  const handleBack = () => {
    if (isGuardEnabled) {
      setExitModalOpen(true);
      return;
    }
    confirmExit();
  };

  const handleStartPractice = () => {
    stopSpeech();
    setPracticeRunId((prev) => prev + 1);
    setStep('practice');
  };

  const handleGroupPracticeComplete = useCallback(
    ({ totalQuestions, wrongKeys }) => {
      stopSpeech();
      setGroupResults((prev) => ({
        ...prev,
        [groupIndex]: {
          totalQuestions,
          wrongCount: wrongKeys.size,
        },
      }));
      setStep('group_complete');
    },
    [groupIndex, stopSpeech]
  );

  const handlePracticeAgain = () => {
    stopSpeech();
    setPracticeRunId((prev) => prev + 1);
    setStep('practice');
  };

  const handleReviewWords = () => {
    stopSpeech();
    setStep('show');
  };

  const handleNextGroup = () => {
    stopSpeech();
    if (groupIndex + 1 < groups.length) {
      setGroupIndex((prev) => prev + 1);
      setStep('show');
    } else {
      setStep('session_complete');
    }
  };

  const handleRestartSession = () => {
    stopSpeech();
    setGroupIndex(0);
    setGroupResults({});
    setPracticeRunId((prev) => prev + 1);
    setStep('show');
  };

  // Guard: verify type === 'word-studying-mode' and non-empty groups
  if (!isValidData || groups.length === 0) {
    return (
      <div className="max-w-xl mx-auto my-20 px-4">
        <div className="bg-white/95 rounded-2xl shadow-lg p-6">
          <Result
            status="warning"
            title="Dữ liệu chưa phù hợp với Chế độ Học Từ"
            subTitle="Chế độ này yêu cầu dữ liệu có type = 'word-studying-mode' và danh sách nhóm từ hợp lệ."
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

  if (step === 'session_complete') {
    const summary = Object.values(groupResults).reduce(
      (acc, curr) => ({
        total: acc.total + (curr.totalQuestions || 0),
        wrong: acc.wrong + (curr.wrongCount || 0),
      }),
      { total: 0, wrong: 0 }
    );

    const finalScore =
      summary.total > 0
        ? Math.max(0, Math.round(((summary.total - summary.wrong) / summary.total) * 100))
        : 100;

    return (
      <SessionResult
        score={finalScore}
        resultMessage={`Hoàn thành "${data.title}" (${groups.length} nhóm • ${allItems.length} từ vựng)!`}
        onBack={handleBack}
        onRestart={handleRestartSession}
        backText="Quay lại"
        restartText="Học lại từ đầu"
        practiceId={data.id}
        practiceType="Flashcard"
        practiceName={data.title}
      />
    );
  }

  const currentGroup = groups[groupIndex];
  const completedGroupsCount = step === 'group_complete' ? groupIndex + 1 : groupIndex;
  const overallPercent = Math.round((completedGroupsCount / groups.length) * 100);

  return (
    <div className="max-w-4xl mx-auto px-4 pt-16 pb-16 overscroll-none">
      {/* Top Session Header */}
      <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-sm border border-white/60 px-4 py-3.5 mb-6">
        <Flex justify="space-between" align="center" gap="middle" wrap="wrap">
          <Flex align="center" gap="small">
            <Button
              shape="circle"
              icon={<ArrowLeft size={18} />}
              onClick={handleBack}
              aria-label="Quay lại"
            />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 uppercase tracking-wide">
                <BookOpenCheck size={14} />
                <span>Học Từ</span>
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
                  Tiến độ bài học
                </Text>
                <Text strong className="text-xs text-indigo-600">
                  Nhóm {groupIndex + 1} / {groups.length}
                </Text>
              </Flex>
              <Progress
                percent={overallPercent}
                showInfo={false}
                size="small"
                strokeColor="#4f46e5"
              />
            </div>

            <Button
              shape="circle"
              size="small"
              icon={isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              onClick={() => (isFullscreen ? exitFullscreenSafe() : requestFullscreenSafe())}
              aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            />
          </Flex>
        </Flex>
      </div>

      {/* Step Content */}
      {step === 'show' && (
        <WordStudyingShowStep
          key={`show-${groupIndex}`}
          group={currentGroup}
          groupIndex={groupIndex}
          totalGroups={groups.length}
          onStartPractice={handleStartPractice}
        />
      )}

      {step === 'practice' && (
        <WordStudyingPracticeStep
          key={`practice-${groupIndex}-${practiceRunId}`}
          group={currentGroup}
          groupIndex={groupIndex}
          allItems={allItems}
          onComplete={handleGroupPracticeComplete}
          onReviewWords={handleReviewWords}
        />
      )}

      {step === 'group_complete' && (
        <WordStudyingGroupComplete
          group={currentGroup}
          groupIndex={groupIndex}
          totalGroups={groups.length}
          groupStats={groupResults[groupIndex]}
          onPracticeAgain={handlePracticeAgain}
          onNextGroup={handleNextGroup}
          onReviewWords={handleReviewWords}
        />
      )}

      {/* Exit Confirmation Modal to prevent accidental mobile Back button exits */}
      <Modal
        open={exitModalOpen}
        title="Thoát chế độ Học Từ?"
        onCancel={handleContinueStudying}
        centered
        footer={[
          <Button key="exit" danger onClick={confirmExit}>
            Thoát Học Từ
          </Button>,
          <Button key="continue" type="primary" onClick={handleContinueStudying}>
            Tiếp tục học
          </Button>,
        ]}
      >
        <p className="text-slate-600 mb-0">
          Nếu thoát bây giờ, tiến độ của nhóm từ hiện tại sẽ không được lưu.
        </p>
      </Modal>
    </div>
  );
};

export default WordStudyingSession;
