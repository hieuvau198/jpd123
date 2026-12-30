// src/components/SessionResult.jsx
import React, { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Typography, Flex, Card, Spin, Modal, Result, Progress, Tag } from 'antd';
import { Award, ArrowRight, Map as MapIcon } from 'lucide-react';
import { ALL_LEVELS, getRatingInfo } from '@/features/practice/flashcards/components/wordConstants';
import { getUserMissions, updateMission } from '@/shared/services/missionService';
import { awardUserCoins } from '@/shared/services/userService';
import {
  getEffectiveUserHistory,
  updateGuestHistory,
  updateUserHistory,
} from '@/shared/services/historyService';
import { recordStudyActivity } from '@/shared/services/streakService';
import {
  getRoadmapById,
  getEffectiveRoadmapProgress,
  loadContentAvailabilityMap,
} from '@/features/roadmaps/services/roadmapService';
import {
  collectReferencedCatalogTypes,
  evaluateRoadmapTree,
} from '@/features/roadmaps/utils/roadmapUtils';

const { Title, Text } = Typography;

const SessionResult = ({
  score,
  onBack,
  onRestart,
  backText = "Trang chính",
  restartText = "Làm lại",
  resultMessage,
  practiceId,
  practiceType,
  practiceName,
  practiceMode = null,
  availableModes = null,
  extraActions = null,
  skipSave = false,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const roadmapId = searchParams.get('roadmapId') || null;

  const rating = getRatingInfo(score);
  const [isCheckingMission, setIsCheckingMission] = useState(false);
  const [showMissionModal, setShowMissionModal] = useState(false);
  const [showRankModal, setShowRankModal] = useState(false);
  const [missionResult, setMissionResult] = useState(null);
  const [practiceCoinsEarned, setPracticeCoinsEarned] = useState(0);
  const [nextRoadmapTask, setNextRoadmapTask] = useState(null);
  const [roadmapTitle, setRoadmapTitle] = useState('');
  const processedKeyRef = useRef(null);

  // Retrieve user information for display
  const [userFullName, setUserFullName] = useState('');
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    try {
      const storageKey = localStorage.getItem('userSession') ? 'userSession' : 'user';
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.id) {
          setUserFullName(parsed.name || parsed.username || '');
          setIsGuest(false);
          return;
        }
      }
      setUserFullName('');
      setIsGuest(true);
    } catch (e) {
      console.error("Failed to read user name", e);
      setIsGuest(true);
    }
  }, []);

  const loadNextRoadmapStep = async (userId = null) => {
    if (!roadmapId) return;
    try {
      const [rm, history, progress] = await Promise.all([
        getRoadmapById(roadmapId, false),
        getEffectiveUserHistory(userId, false),
        getEffectiveRoadmapProgress(userId, false),
      ]);
      if (!rm) return;
      setRoadmapTitle(rm.shortTitle || rm.title || '');
      const catalogTypes = collectReferencedCatalogTypes(rm);
      const avail = await loadContentAvailabilityMap(catalogTypes, false);
      const manualIds = progress?.[roadmapId]?.completedTaskIds || [];
      const evaluated = evaluateRoadmapTree(rm, history || {}, manualIds, avail || {});
      if (evaluated?.nextTask?.route) {
        setNextRoadmapTask(evaluated.nextTask);
      } else {
        setNextRoadmapTask(null);
      }
    } catch {
      // Non-critical convenience link
    }
  };

  useEffect(() => {
    if (skipSave || !practiceId || !practiceType) {
      if (roadmapId) {
        try {
          const storageKey = localStorage.getItem('userSession') ? 'userSession' : 'user';
          const user = JSON.parse(localStorage.getItem(storageKey) || 'null');
          loadNextRoadmapStep(user?.id || null);
        } catch {
          loadNextRoadmapStep(null);
        }
      }
      return;
    }
    const runKey = `${practiceId}::${practiceType}::${practiceMode || ''}::${score}`;
    if (processedKeyRef.current === runKey) return;
    processedKeyRef.current = runKey;

    const processResults = async () => {
      setIsCheckingMission(true);
      try {
        const storageKey = localStorage.getItem('userSession') ? 'userSession' : 'user';
        const userStr = localStorage.getItem(storageKey);
        const user = userStr ? JSON.parse(userStr) : null;

        if (!user?.id) {
          // Guest mode: persist completion and study streak locally on device without Firestore writes
          updateGuestHistory({
            id: practiceId,
            name: practiceName || `${practiceType} Practice`,
            type: practiceType,
            score: score,
            mode: practiceMode,
            availableModes: availableModes,
          });
          recordStudyActivity(null);
          if (roadmapId) {
            await loadNextRoadmapStep(null);
          }
          setIsCheckingMission(false);
          return;
        }

        // 1. Process History & Practice Coins
        const historyResult = await updateUserHistory(user.id, {
          id: practiceId,
          name: practiceName || `${practiceType} Practice`,
          type: practiceType,
          score: score,
          mode: practiceMode,
          availableModes: availableModes,
        });

        let historyEarned = 0;
        if (historyResult && historyResult.newlyEarnedCoins > 0) {
          historyEarned = historyResult.newlyEarnedCoins;
          setPracticeCoinsEarned(historyEarned);
        }

        // 2. Process Mission Coins (case-insensitive check for 'đã chinh phục')
        let missionEarned = 0;
        let missionResultData = null;
        let updatePayload = null;
        let pendingMission = null;

        if (['Flashcard', 'Quiz', 'Exam', 'Phonetic', 'Repair', 'Chem Quiz', 'Reading'].includes(practiceType)) {
          const missions = await getUserMissions(user.id, false);
          pendingMission = missions.find((m) => {
            const matchesId = m.practiceId === practiceId || m.readingId === practiceId;
            const normalizedStatus = String(m.status || '').trim().toLowerCase();
            const isPending = normalizedStatus !== 'đã chinh phục';
            return matchesId && isPending;
          });

          if (pendingMission) {
            const newPercentage =
              typeof historyResult?.overallCompletion === 'number'
                ? historyResult.overallCompletion
                : score;
            const currentPercentage = Number(pendingMission.percentage) || 0;

            if (newPercentage > currentPercentage) {
              const isCompleted = newPercentage >= 100;
              const maxCoins = Number(pendingMission.max_coins) || 0;
              const currentEarningCoins = Number(pendingMission.earning_coins) || 0;
              const expectedCoins = Math.floor(maxCoins * (newPercentage / 100));
              const newlyEarnedCoins = Math.max(0, expectedCoins - currentEarningCoins);

              missionEarned = newlyEarnedCoins;
              const newTotalEarningCoins = currentEarningCoins + newlyEarnedCoins;
              updatePayload = {
                percentage: newPercentage,
                earning_coins: newTotalEarningCoins,
                userId: user.id,
              };

              if (isCompleted) {
                updatePayload.status = 'Đã chinh phục';
                updatePayload.completedAt = new Date();
                if (newTotalEarningCoins < maxCoins) {
                  updatePayload.earning_coins = maxCoins;
                }
              } else {
                updatePayload.status = 'Đang làm';
              }

              missionResultData = {
                isCompleted,
                missionName: pendingMission.title || 'nhiệm vụ này',
                previousPercent: Math.round(currentPercentage),
                newPercent: Math.round(newPercentage),
                gainedPercent: Math.round(newPercentage) - Math.round(currentPercentage),
                newlyEarnedCoins: newlyEarnedCoins,
                hasNewTitle: false,
                newTitle: user.title,
              };
            }
          }
        }

        // 3. Atomically Update User Total Coins via Firestore transaction
        const totalNewlyEarnedCoins = historyEarned + missionEarned;
        if (totalNewlyEarnedCoins > 0) {
          const awarded = await awardUserCoins(user.id, totalNewlyEarnedCoins);
          if (awarded) {
            if (awarded.hasNewTitle && missionResultData) {
              missionResultData.hasNewTitle = true;
              missionResultData.newTitle = awarded.title;
            }
            user.personal_coins = awarded.personal_coins;
            user.level = awarded.level;
            user.title = awarded.title;
            localStorage.setItem(storageKey, JSON.stringify(user));
          }
        }

        // 4. Update Mission Doc & Trigger Modal
        if (pendingMission && updatePayload) {
          await updateMission(pendingMission.id, updatePayload);
          setMissionResult(missionResultData);
          setShowMissionModal(true);
        }

        // 5. Record daily study streak
        recordStudyActivity(user.id);

        // 6. Compute next roadmap step if launched from a roadmap
        if (roadmapId) {
          await loadNextRoadmapStep(user.id);
        }
      } catch (error) {
        console.error("Error processing session results:", error);
      } finally {
        setIsCheckingMission(false);
      }
    };

    processResults();
  }, [practiceId, practiceType, practiceName, score, practiceMode, availableModes, skipSave, roadmapId]);

  // Formatted header string: "[User Name] - [Practice Name]"
  const formattedPracticeHeader = [userFullName, practiceName || 'Bài luyện tập']
    .filter(Boolean)
    .join(' - ');

  return (
    <Spin spinning={isCheckingMission} tip="Đang lưu tiến độ..." size="large">
      <div className="min-h-[65vh] flex items-center justify-center p-2.5 sm:p-6">
        {/* Compact Mobile-First Session Result Card */}
        <div
          className="w-full max-w-[560px] p-5 sm:p-7 rounded-2xl sm:rounded-3xl"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.97)',
            backdropFilter: 'blur(16px)',
            boxShadow: '0 16px 36px rgba(0, 0, 0, 0.12)',
            border: '1px solid rgba(255, 255, 255, 0.7)',
          }}
        >
          <Flex vertical align="center" gap="middle">
            <img
              src={rating.img}
              alt={rating.title}
              className="w-32 h-32 sm:w-44 sm:h-44 object-cover rounded-2xl shadow-md"
            />
            {formattedPracticeHeader && (
              <Title level={5} style={{ margin: 0, color: '#2563eb', textAlign: 'center' }}>
                {formattedPracticeHeader}
              </Title>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Title level={2} style={{ margin: 0, color: '#0f172a' }}>
                {rating.title}: {score}/100
              </Title>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {practiceCoinsEarned > 0 && (
                <Tag color="gold" style={{ fontSize: 14, padding: '2px 12px', margin: 0, borderRadius: 20 }}>
                  +{practiceCoinsEarned} Xu
                </Tag>
              )}
              <Button
                size="small"
                type="text"
                icon={<Award size={14} />}
                onClick={() => setShowRankModal(true)}
                className="!text-slate-500 hover:!text-indigo-600 !font-medium"
              >
                Bảng cấp bậc
              </Button>
            </div>
            {resultMessage && (
              <Text style={{ fontSize: 14, textAlign: 'center', maxWidth: 440, color: '#475569' }}>
                {resultMessage}
              </Text>
            )}
            {isGuest && (
              <div className="text-xs text-slate-500 text-center">
                Chế độ vãng lai · Tiến độ được lưu tạm trên máy này.{' '}
                <button
                  type="button"
                  onClick={() => navigate('/login', { state: { from: location } })}
                  className="text-indigo-600 font-semibold underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  Đăng nhập
                </button>{' '}
                để đồng bộ & tích Xu.
              </div>
            )}

            {/* Next Roadmap Task Primary CTA */}
            {roadmapId && nextRoadmapTask?.route && (
              <button
                type="button"
                disabled={isCheckingMission}
                onClick={() => navigate(nextRoadmapTask.route)}
                className="w-full mt-1 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white font-bold text-sm sm:text-base flex items-center justify-between gap-2 shadow-md border-none cursor-pointer transition-all"
              >
                <span className="min-w-0 text-left truncate">
                  <span className="block text-[11px] font-semibold text-indigo-100 uppercase tracking-wide">
                    Bài tiếp theo trong lộ trình
                  </span>
                  <span className="truncate block">{nextRoadmapTask.displayTitle}</span>
                </span>
                <ArrowRight size={18} className="shrink-0" />
              </button>
            )}

            <Flex gap="small" wrap="wrap" justify="center" style={{ marginTop: 4, width: '100%' }}>
              {extraActions}
              {roadmapId && (
                <Button
                  size="large"
                  icon={<MapIcon size={16} />}
                  onClick={() => navigate(`/roadmap/${encodeURIComponent(roadmapId)}`)}
                  disabled={isCheckingMission}
                >
                  {roadmapTitle ? `Về ${roadmapTitle}` : 'Về lộ trình'}
                </Button>
              )}
              <Button size="large" onClick={onBack} disabled={isCheckingMission}>
                {backText}
              </Button>
              <Button
                size="large"
                type={roadmapId && nextRoadmapTask?.route ? 'default' : 'primary'}
                onClick={onRestart}
                disabled={isCheckingMission}
              >
                {restartText}
              </Button>
            </Flex>
          </Flex>
        </div>
      </div>

      {/* On-demand Ranking Levels Modal */}
      <Modal
        open={showRankModal}
        onCancel={() => setShowRankModal(false)}
        footer={null}
        centered
        width={380}
        title="Bảng xếp hạng cấp bậc"
      >
        <div className="flex flex-col gap-2 max-h-[65vh] overflow-y-auto pr-1 pt-1">
          {ALL_LEVELS.map((lvl) => (
            <Card
              key={lvl.title}
              size="small"
              style={{
                opacity: rating.title === lvl.title ? 1 : 0.65,
                borderColor: rating.title === lvl.title ? '#2563eb' : '#e2e8f0',
                backgroundColor: rating.title === lvl.title ? '#eff6ff' : '#ffffff',
                borderRadius: 12,
              }}
            >
              <Flex align="center" gap="middle">
                <img
                  src={lvl.img}
                  alt={lvl.title}
                  style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 8 }}
                />
                <Flex vertical>
                  <Text strong style={{ color: '#0f172a' }}>{lvl.title}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {lvl.min === lvl.max ? '100' : `${lvl.min}-${lvl.max}`} điểm
                  </Text>
                </Flex>
              </Flex>
            </Card>
          ))}
        </div>
      </Modal>

      <Modal
        open={showMissionModal}
        centered
        width={520}
        closable={false}
        maskClosable={false}
        footer={[
          <Button key="awesome" type="primary" size="large" onClick={() => setShowMissionModal(false)}>
            Tuyệt vời!
          </Button>,
        ]}
      >
        <Result
          status="success"
          title={missionResult?.isCompleted ? "Hoàn thành nhiệm vụ!" : "Tiến trình nhiệm vụ"}
          subTitle={
            <div style={{ marginTop: 16 }}>
              {missionResult?.hasNewTitle && (
                <div style={{ padding: '12px', background: '#fffbe6', border: '1px solid #ffe58f', borderRadius: '8px', marginBottom: '16px' }}>
                  <Text style={{ fontSize: 16, display: 'block', color: '#d48806', fontWeight: 'bold' }}>
                    Chúc mừng! Bạn vừa thăng hạng danh hiệu: {missionResult.newTitle}!
                  </Text>
                </div>
              )}
              {missionResult?.gainedPercent > 0 && (
                <Text style={{ fontSize: 16, display: 'block', marginBottom: 8, color: '#16a34a', fontWeight: 'bold' }}>
                  +{missionResult.gainedPercent}% tiến độ!
                </Text>
              )}
              {missionResult?.newlyEarnedCoins > 0 && (
                <Text style={{ fontSize: 16, display: 'block', marginBottom: 16, color: '#d97706', fontWeight: 'bold' }}>
                  Nhận thêm {missionResult.newlyEarnedCoins} Xu từ nhiệm vụ này!
                </Text>
              )}
              <Flex vertical gap="small">
                <Text type="secondary">Tiến độ hiện tại:</Text>
                <Progress
                  percent={missionResult?.newPercent}
                  success={{ percent: missionResult?.previousPercent }}
                  status={missionResult?.isCompleted ? "success" : "active"}
                  size={['100%', 18]}
                />
              </Flex>
            </div>
          }
        />
      </Modal>
    </Spin>
  );
};

export default SessionResult;