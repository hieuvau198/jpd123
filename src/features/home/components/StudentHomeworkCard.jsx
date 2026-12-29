import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, CheckCircle2, Clock, ChevronRight } from 'lucide-react';
import dayjs from 'dayjs';
import { getAllClasses } from '@/shared/services/classService';
import { getHomeworkForStudentClasses } from '@/shared/services/classHomeworkService';
import { getUserHistory } from '@/shared/services/historyService';
import { getPracticeRoute } from '@/shared/utils/practiceRouteUtils';

const StudentHomeworkCard = ({ user }) => {
  const navigate = useNavigate();
  const isStudent = Boolean(user?.id && user.role !== 'Admin' && user.role !== 'Teacher');
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!isStudent) {
      setItems([]);
      return;
    }
    let active = true;

    const load = async () => {
      try {
        const [classes, history] = await Promise.all([
          getAllClasses(false),
          getUserHistory(user.id, false),
        ]);
        if (!active) return;

        const myClasses = (classes || []).filter(
          (c) =>
            c.status !== 'cancelled' &&
            Array.isArray(c.studentIds) &&
            c.studentIds.includes(user.id)
        );
        if (myClasses.length === 0) {
          setItems([]);
          return;
        }

        const hwList = await getHomeworkForStudentClasses(myClasses.map((c) => c.id));
        if (!active) return;

        const todayStr = dayjs().format('YYYY-MM-DD');
        const cutoffStr = dayjs().subtract(14, 'day').format('YYYY-MM-DD');

        const enriched = hwList
          .filter((hw) => !hw.dueDate || hw.dueDate >= cutoffStr)
          .map((hw) => {
            const hist = history?.[hw.targetId] || null;
            const score = hist ? Number(hist.completion) || 0 : null;
            const minScore = Number(hw.minScore) || 70;
            const isDone = score !== null && score >= minScore;
            const isOverdue = !isDone && Boolean(hw.dueDate) && hw.dueDate < todayStr;
            const modeQuery = hw.targetMode ? `?mode=${encodeURIComponent(hw.targetMode)}` : '';
            const route = getPracticeRoute(hw.targetType, hw.targetId, modeQuery);
            return { ...hw, score, minScore, isDone, isOverdue, route };
          })
          .filter((hw) => !hw.isDone || (hw.dueDate && hw.dueDate >= todayStr));

        setItems(enriched.slice(0, 5));
      } catch {
        // non-blocking
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [isStudent, user?.id]);

  if (!isStudent || items.length === 0) return null;

  const pendingCount = items.filter((i) => !i.isDone).length;

  return (
    <div className="mb-5 rounded-2xl bg-white border border-amber-300/90 shadow-sm overflow-hidden">
      <div className="px-4 py-2.5 bg-amber-50/90 border-b border-amber-200/70 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-amber-800">
          <ClipboardList size={15} className="text-amber-600" />
          <span>Bài tập giáo viên giao</span>
        </div>
        {pendingCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-bold">
            Còn {pendingCount} bài
          </span>
        )}
      </div>

      <div className="divide-y divide-slate-100">
        {items.map((hw) => (
          <button
            key={hw.id}
            type="button"
            onClick={() => hw.route && navigate(hw.route)}
            className="w-full text-left px-4 py-3 bg-white hover:bg-slate-50 active:bg-slate-100 border-none flex items-center justify-between gap-3 cursor-pointer transition-colors"
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-slate-900 truncate">{hw.title}</div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                {hw.dueDate && (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      hw.isOverdue
                        ? 'text-rose-600'
                        : hw.isDone
                          ? 'text-emerald-600'
                          : 'text-slate-500'
                    }`}
                  >
                    <Clock size={12} />
                    {hw.isOverdue ? 'Quá hạn' : 'Hạn'} {dayjs(hw.dueDate).format('DD/MM')}
                  </span>
                )}
                <span className="text-slate-400">· Đạt ≥ {hw.minScore}%</span>
                {hw.score !== null && (
                  <span className={hw.isDone ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                    · Đã làm: {hw.score}%
                  </span>
                )}
              </div>
              {hw.note && (
                <div className="text-xs text-slate-500 mt-0.5 truncate">{hw.note}</div>
              )}
            </div>

            <div className="shrink-0 flex items-center gap-1">
              {hw.isDone ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                  <CheckCircle2 size={13} /> Đạt
                </span>
              ) : (
                <span className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  Làm ngay <ChevronRight size={13} />
                </span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default StudentHomeworkCard;
