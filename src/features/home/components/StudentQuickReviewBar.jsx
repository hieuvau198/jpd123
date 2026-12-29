import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Repeat, AlertCircle } from 'lucide-react';
import { getUserVocabSrs, getDueVocabCards } from '@/shared/services/vocabSrsService';
import { getUserMistakes, getActiveMistakesList } from '@/shared/services/mistakeService';
import { getUserStreak } from '@/shared/services/streakService';

const StudentQuickReviewBar = ({ user }) => {
  const navigate = useNavigate();
  const isStaff = user?.role === 'Admin' || user?.role === 'Teacher';
  const isGuest = !user?.id;
  const isLoggedInStudent = Boolean(user?.id && !isStaff);

  const [dueCount, setDueCount] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (isStaff) {
      setLoaded(false);
      return;
    }
    let active = true;
    const targetUserId = user?.id || null;

    Promise.all([
      getUserVocabSrs(targetUserId, false),
      getUserMistakes(targetUserId, false),
      getUserStreak(targetUserId),
    ])
      .then(([srsMap, mistakesMap, streakInfo]) => {
        if (!active) return;
        setDueCount(getDueVocabCards(srsMap).length);
        setMistakeCount(getActiveMistakesList(mistakesMap).length);
        setStreak(streakInfo?.currentStreak || 0);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [isStaff, user?.id]);

  if (isStaff || !loaded) return null;
  if (isGuest && !isLoggedInStudent && streak === 0 && dueCount === 0 && mistakeCount === 0) {
    return null;
  }

  return (
    <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
      {/* Study Streak Pill */}
      <div
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shadow-xs ${
          streak > 0
            ? 'bg-amber-50 border-amber-200 text-amber-800'
            : 'bg-white/95 border-slate-200 text-slate-600'
        }`}
      >
        <Flame
          size={14}
          className={streak > 0 ? 'text-orange-500 fill-orange-500' : 'text-slate-400'}
        />
        <span>{streak > 0 ? `${streak} ngày liên tiếp` : 'Bắt đầu chuỗi học'}</span>
      </div>

      {/* SRS Due Review Pill */}
      <button
        type="button"
        onClick={() => navigate('/review/srs')}
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-[0.98] ${
          dueCount > 0
            ? 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-500'
            : 'bg-white/95 border-slate-200 text-slate-700 hover:border-indigo-300'
        }`}
      >
        <Repeat size={14} />
        <span>{dueCount > 0 ? `Ôn ${dueCount} từ SRS` : 'Ôn từ SRS'}</span>
      </button>

      {/* Mistake Bank Pill */}
      <button
        type="button"
        onClick={() => navigate('/review/mistakes')}
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-[0.98] ${
          mistakeCount > 0
            ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-500'
            : 'bg-white/95 border-slate-200 text-slate-700 hover:border-rose-300'
        }`}
      >
        <AlertCircle size={14} />
        <span>{mistakeCount > 0 ? `Sổ lỗi sai (${mistakeCount})` : 'Sổ lỗi sai'}</span>
      </button>
    </div>
  );
};

export default StudentQuickReviewBar;
