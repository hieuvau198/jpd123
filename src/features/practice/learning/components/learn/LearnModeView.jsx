import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen } from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/shared/services/firebase-config';
import TheoryOverviewView from './TheoryOverviewView';
import LearnStageRunner from './LearnStageRunner';

const getCurrentUserId = () => {
  try {
    const storedUser = JSON.parse(localStorage.getItem('userSession') || '{}');
    return storedUser?.id ? String(storedUser.id) : null;
  } catch {
    return null;
  }
};

const getProgressStorageKey = (learningId) => {
  const userPart = getCurrentUserId() || 'guest';
  return `learning_learn_progress_${userPart}_${learningId}`;
};

const getStageScoresStorageKey = (learningId) => {
  const userPart = getCurrentUserId() || 'guest';
  return `learning_learn_scores_${userPart}_${learningId}`;
};

const getLegacyProgressStorageKey = (learningId) => {
  const userPart = getCurrentUserId() || 'guest';
  return `exercise_learn_progress_${userPart}_${learningId}`;
};

const LearnModeView = ({
  data,
  availableModes = null,
  onHome,
  isLightMode = true,
  onToggleTheme,
  isFullscreen = false,
  canFullscreen = false,
  onToggleFullscreen,
}) => {
  const learn = data?.learn ?? data?.modes?.learn;
  const theory = learn?.theory || { sections: [] };
  const stages = Array.isArray(learn?.stages) ? learn.stages : [];

  const [subView, setSubView] = useState(() => (stages.length > 0 ? 'stages' : 'theory')); // 'theory' | 'stages'
  const [completedStageIds, setCompletedStageIds] = useState([]);
  const [persistedStageScores, setPersistedStageScores] = useState({});

  const syncProgressToFirestore = useCallback(
    async (nextIds, nextScores) => {
      const userId = getCurrentUserId();
      if (!userId || !data?.id) return;
      try {
        const ref = doc(db, 'learning_progress', `${userId}__${data.id}`);
        await setDoc(
          ref,
          {
            userId,
            learningId: String(data.id),
            completedStageIds: nextIds,
            stageScores: nextScores,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('Could not sync learning stage progress to Firestore:', err);
      }
    },
    [data?.id]
  );

  useEffect(() => {
    if (!data?.id) return;
    let active = true;

    let localIds = [];
    let localScores = {};
    try {
      const raw =
        localStorage.getItem(getProgressStorageKey(data.id)) ??
        localStorage.getItem(getLegacyProgressStorageKey(data.id));
      const parsed = raw ? JSON.parse(raw) : [];
      localIds = Array.isArray(parsed) ? parsed : [];

      const rawScores = localStorage.getItem(getStageScoresStorageKey(data.id));
      const parsedScores = rawScores ? JSON.parse(rawScores) : {};
      localScores = parsedScores && typeof parsedScores === 'object' ? parsedScores : {};
    } catch {
      localIds = [];
      localScores = {};
    }
    setCompletedStageIds(localIds);
    setPersistedStageScores(localScores);
    setSubView(stages.length > 0 ? 'stages' : 'theory');

    const userId = getCurrentUserId();
    if (userId) {
      getDoc(doc(db, 'learning_progress', `${userId}__${data.id}`))
        .then((snap) => {
          if (!active || !snap.exists()) return;
          const remote = snap.data() || {};
          const remoteIds = Array.isArray(remote.completedStageIds) ? remote.completedStageIds : [];
          const remoteScores =
            remote.stageScores && typeof remote.stageScores === 'object' ? remote.stageScores : {};
          const mergedIds = [...new Set([...localIds, ...remoteIds])];
          const mergedScores = { ...remoteScores, ...localScores };
          Object.entries(remoteScores).forEach(([k, val]) => {
            if (
              !mergedScores[k] ||
              (Number(val?.correct) || 0) > (Number(mergedScores[k]?.correct) || 0)
            ) {
              mergedScores[k] = val;
            }
          });
          setCompletedStageIds(mergedIds);
          setPersistedStageScores(mergedScores);
          try {
            localStorage.setItem(getProgressStorageKey(data.id), JSON.stringify(mergedIds));
            localStorage.setItem(getStageScoresStorageKey(data.id), JSON.stringify(mergedScores));
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [data?.id, stages.length]);

  const handleMarkStageCompleted = useCallback(
    (stageId, stageScoreEntry = null) => {
      if (!stageId || !data?.id) return;
      let nextIdsSnapshot = completedStageIds;
      let nextScoresSnapshot = persistedStageScores;

      setCompletedStageIds((prev) => {
        const next = prev.includes(stageId) ? prev : [...prev, stageId];
        nextIdsSnapshot = next;
        try {
          localStorage.setItem(getProgressStorageKey(data.id), JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });

      if (stageScoreEntry) {
        setPersistedStageScores((prev) => {
          const existing = prev[stageId];
          const bestEntry =
            existing && (Number(existing.correct) || 0) > (Number(stageScoreEntry.correct) || 0)
              ? existing
              : stageScoreEntry;
          const next = { ...prev, [stageId]: bestEntry };
          nextScoresSnapshot = next;
          try {
            localStorage.setItem(getStageScoresStorageKey(data.id), JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      }

      syncProgressToFirestore(nextIdsSnapshot, nextScoresSnapshot);
    },
    [data?.id, completedStageIds, persistedStageScores, syncProgressToFirestore]
  );

  const handleResetAllProgress = useCallback(() => {
    if (!data?.id) return;
    setCompletedStageIds([]);
    setPersistedStageScores({});
    try {
      localStorage.removeItem(getProgressStorageKey(data.id));
      localStorage.removeItem(getStageScoresStorageKey(data.id));
      localStorage.removeItem(getLegacyProgressStorageKey(data.id));
    } catch {
      // ignore
    }
    syncProgressToFirestore([], {});
  }, [data?.id, syncProgressToFirestore]);

  if (!learn || (!theory?.sections?.length && !stages.length)) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div
          className={`rounded-2xl border p-8 sm:p-10 text-center flex flex-col items-center gap-4 ${
            isLightMode
              ? 'bg-white border-slate-200 text-slate-700 shadow-sm'
              : 'bg-[#08102d] border-slate-800 text-slate-300'
          }`}
        >
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
            <BookOpen size={32} />
          </div>
          <h2 className={`text-xl font-extrabold m-0 ${isLightMode ? 'text-slate-900' : 'text-white'}`}>
            Chưa có dữ liệu Chế độ Học
          </h2>
          <p className="text-sm sm:text-base m-0 opacity-80 max-w-md">
            Bài học này hiện chưa được import dữ liệu cho chế độ Học. Quản trị viên có thể bổ sung
            file JSON chế độ Học với cùng mã bài học <code>{data?.id}</code>.
          </p>
        </div>
      </div>
    );
  }

  if (subView === 'stages') {
    return (
      <LearnStageRunner
        learningId={data.id}
        learningTitle={data.title}
        availableModes={availableModes}
        stages={stages}
        completedStageIds={completedStageIds}
        persistedStageScores={persistedStageScores}
        onMarkStageCompleted={handleMarkStageCompleted}
        onResetAllProgress={handleResetAllProgress}
        onBackToTheory={() => setSubView('theory')}
        onHome={onHome}
        isLightMode={isLightMode}
        onToggleTheme={onToggleTheme}
        isFullscreen={isFullscreen}
        canFullscreen={canFullscreen}
        onToggleFullscreen={onToggleFullscreen}
      />
    );
  }

  return (
    <TheoryOverviewView
      title={data.shortTitle || data.title}
      description={data.description}
      theory={theory}
      stages={stages}
      completedStageIds={completedStageIds}
      onStartLearn={() => setSubView('stages')}
      onBack={onHome}
      isLightMode={isLightMode}
      onToggleTheme={onToggleTheme}
      isFullscreen={isFullscreen}
      canFullscreen={canFullscreen}
      onToggleFullscreen={onToggleFullscreen}
    />
  );
};

export default LearnModeView;
