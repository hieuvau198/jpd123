// src/components/flashcard/WordStudyingSession.jsx
import React, { useState, useMemo, useCallback } from 'react';
import { Button, Typography, Progress, Result, Flex, Modal } from 'antd';
import { ArrowLeft, BookOpenCheck, Maximize2, Minimize2 } from 'lucide-react';
import SessionResult from '@/shared/components/practice/SessionResult';
import WordStudyingShowStep from './studying/WordStudyingShowStep';
import WordStudyingPracticeStep from './studying/WordStudyingPracticeStep';
import WordStudyingGroupComplete from './studying/WordStudyingGroupComplete';
import {
  isWordStudyingModeData,
  normalizeWordStudyingGroups,
} from './studying/wordStudyingUtils';
import { recordVocabSrsBatch } from '@/shared/services/vocabSrsService';
import { useStudyingExitGuard, isFullscreenSupported } from './studying/useStudyingExitGuard';

const { Title, Text } = Typography;

const getStudyingDraftKey = (deckId) => {
  try {
    const raw = localStorage.getItem('userSession') || localStorage.getItem('user');
    const userId = raw ? JSON.parse(raw)?.id : null;
    return `word_studying_progress_v1:${userId || 'guest'}:${deckId}`;
  } catch {
    return `word_studying_progress_v1:guest:${deckId}`;
  }
};

const readStudyingDraft = (deckId, maxGroups) => {
  if (!deckId || maxGroups <= 0) return null;
  try {
    const raw = localStorage.getItem(getStudyingDraftKey(deckId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const idx = Math.max(0, Math.min(maxGroups - 1, Number(parsed.groupIndex) || 0));
    const results = parsed.groupResults && typeof parsed.groupResults === 'object' ? parsed.groupResults : {};
    return { groupIndex: idx, groupResults: results };
  } catch {
    return null;
  }
};

const WordStudyingSession = ({ data, onBack }) => {
  const isValidData = useMemo(() => isWordStudyingModeData(data), [data]);
  const groups = useMemo(() => normalizeWordStudyingGroups(data), [data]);
  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const initialDraft = useMemo(
    () => readStudyingDraft(data?.id, groups.length),
    [data?.id, groups.length]
  );

  const [groupIndex, setGroupIndex] = useState(() => initialDraft?.groupIndex ?? 0);
  const [step, setStep] = useState('show'); // 'show' | 'practice' | 'group_complete' | 'session_complete'
  const [practiceRunId, setPracticeRunId] = useState(0);
  const [groupResults, setGroupResults] = useState(() => initialDraft?.groupResults ?? {});

  const clearDraft = useCallback(() => {
    if (!data?.id) return;
    try {
      localStorage.removeItem(getStudyingDraftKey(data.id));
    } catch {
      // ignore
    }
  }, [data?.id]);

  const saveDraft = useCallback(
    (nextGroupIndex, nextGroupResults) => {
      if (!data?.id) return;
      try {
        localStorage.setItem(
          getStudyingDraftKey(data.id),
          JSON.stringify({
            groupIndex: nextGroupIndex,
            groupResults: nextGroupResults,
            updatedAt: Date.now(),
          })
        );
      } catch {
        // ignore storage quota
      }
    },
    [data?.id]
  );

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore Safari speechSynthesis errors
      }
    }
  }, []);

  const canFullscreen = isFullscreenSupported();

  const isGuardEnabled = isValidData && groups.length > 0 && step !== 'session_complete';

  const {
    isFullscreen,
    exitModalOpen,
    handleBack,
    confirmExit,
    handleContinue: handleContinueStudying,
    toggleFullscreen,
  } = useStudyingExitGuard({
    isGuardEnabled,
    onBack,
    onCleanup: stopSpeech,
  });

  const handleStartPractice = () => {
    stopSpeech();
    setPracticeRunId((prev) => prev + 1);
    setStep('practice');
  };

  const handleGroupPracticeComplete = useCallback(
    ({ totalQuestions, wrongKeys }) => {
      stopSpeech();
      const finishedGroup = groups[groupIndex];
      if (finishedGroup?.items?.length > 0) {
        const wrongKeyArr = Array.from(wrongKeys || []);
        const srsEntries = finishedGroup.items
          .filter((w) => w?.origin)
          .map((w) => {
            const lowerOrigin = String(w.origin).trim().toLowerCase();
            const hadWrong = wrongKeyArr.some((k) =>
              String(k || '').toLowerCase().includes(lowerOrigin)
            );
            return {
              deckId: data?.id,
              deckTitle: data?.shortTitle || data?.title || '',
              origin: w.origin,
              def: w.def || '',
              pos: w.pos || '',
              ipa: w.spell || w.ipa || '',
              isCorrect: !hadWrong,
            };
          });
        recordVocabSrsBatch(srsEntries);
      }
      setGroupResults((prev) => {
        const nextResults = {
          ...prev,
          [groupIndex]: {
            totalQuestions,
            wrongCount: wrongKeys.size,
          },
        };
        const nextSavedIdx = groupIndex + 1 < groups.length ? groupIndex + 1 : groupIndex;
        saveDraft(nextSavedIdx, nextResults);
        return nextResults;
      });
      setStep('group_complete');
    },
    [groupIndex, groups, data?.id, data?.shortTitle, data?.title, saveDraft, stopSpeech]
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
      const nextIdx = groupIndex + 1;
      setGroupIndex(nextIdx);
      saveDraft(nextIdx, groupResults);
      setStep('show');
    } else {
      clearDraft();
      setStep('session_complete');
    }
  };

  const handleRestartSession = () => {
    stopSpeech();
    clearDraft();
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
        practiceMode="studying"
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
