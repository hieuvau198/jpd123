import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Select, Segmented, Spin, Empty, Button, Tag, Modal, message } from 'antd';
import {
  BarChart3,
  AlertTriangle,
  Eye,
  Presentation,
  Copy,
  Clock,
  CheckCircle2,
  XCircle,
  Lightbulb,
} from 'lucide-react';
import dayjs from 'dayjs';
import { getExamCatalog, getExamById } from '@/features/practice/exams/services/examService';
import { getExamAttemptsByExamId } from '@/features/practice/exams/services/examAttemptService';
import {
  flattenExamQuestions,
  gradeExam,
  formatTimer,
} from '@/features/practice/exams/components/examUtils';

const ClassExamAnalyticsPanel = ({ selectedClass, students = [] }) => {
  const navigate = useNavigate();
  const [examsCatalog, setExamsCatalog] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [modeFilter, setModeFilter] = useState('real'); // 'real' | 'practice'

  const [loadingAnalytics, setLoadingAnalytics] = useState(false);
  const [examData, setExamData] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [inspectStudent, setInspectStudent] = useState(null);

  const classStudents = useMemo(() => {
    const idSet = new Set(selectedClass?.studentIds || []);
    return students.filter((s) => idSet.has(s.id) && s.status !== 'inactive');
  }, [selectedClass, students]);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    getExamCatalog(false)
      .then((list) => {
        if (!active) return;
        const classGrade = String(selectedClass?.grade || '').trim().toLowerCase();
        const sorted = [...(list || [])].sort((a, b) => {
          const aMatch = classGrade && String(a.grade || '').toLowerCase() === classGrade ? 0 : 1;
          const bMatch = classGrade && String(b.grade || '').toLowerCase() === classGrade ? 0 : 1;
          if (aMatch !== bMatch) return aMatch - bMatch;
          return String(b.updatedAt || b.createdAt || '').localeCompare(
            String(a.updatedAt || a.createdAt || '')
          );
        });
        setExamsCatalog(sorted);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [selectedClass?.grade]);

  useEffect(() => {
    if (!selectedExamId) {
      setExamData(null);
      setAttempts([]);
      return;
    }
    let active = true;
    setLoadingAnalytics(true);
    Promise.all([getExamById(selectedExamId), getExamAttemptsByExamId(selectedExamId)])
      .then(([examDoc, attemptList]) => {
        if (!active) return;
        setExamData(examDoc || null);
        setAttempts(Array.isArray(attemptList) ? attemptList : []);
      })
      .finally(() => {
        if (active) setLoadingAnalytics(false);
      });
    return () => {
      active = false;
    };
  }, [selectedExamId]);

  const analytics = useMemo(() => {
    if (!examData) return null;
    const flatQuestions = flattenExamQuestions(examData);
    const studentMap = new Map(classStudents.map((s) => [String(s.id), s]));

    const modeAttempts = attempts.filter(
      (a) => studentMap.has(String(a.userId)) && (a.mode || 'real') === modeFilter
    );

    const submittedIds = new Set(modeAttempts.map((a) => String(a.userId)));
    const unsubmittedStudents = classStudents.filter((s) => !submittedIds.has(String(s.id)));

    const questionStats = new Map();
    flatQuestions.forEach((item) => {
      questionStats.set(item.qId, {
        qId: item.qId,
        number: item.number,
        sectionTitle: item.sectionTitle,
        type: item.type,
        prompt:
          item.question?.prompt ||
          item.question?.sentence ||
          item.question?.question ||
          item.question?.original_sentence ||
          `Câu ${item.number}`,
        correctCount: 0,
        wrongCount: 0,
        hintCount: 0,
        wrongChoices: {},
      });
    });

    const studentRows = modeAttempts.map((att) => {
      const stu = studentMap.get(String(att.userId));
      const graded = gradeExam(examData, att.answers || {});
      const hintUsedSet = new Set(Array.isArray(att.hintUsedIds) ? att.hintUsedIds : []);

      flatQuestions.forEach((item) => {
        const stat = questionStats.get(item.qId);
        if (!stat) return;
        const res = graded.resultsById?.[item.qId];
        if (hintUsedSet.has(item.qId)) stat.hintCount += 1;
        if (res?.isCorrect) {
          stat.correctCount += 1;
        } else {
          stat.wrongCount += 1;
          const choiceLabel = res?.userDisplay || 'Bỏ trống';
          stat.wrongChoices[choiceLabel] = (stat.wrongChoices[choiceLabel] || 0) + 1;
        }
      });

      const durationSec = (Number(examData.duration_minutes) || 0) * 60;
      const isSuspiciousFast =
        durationSec > 0 &&
        Number(att.elapsedSeconds) > 0 &&
        Number(att.elapsedSeconds) < durationSec * 0.2 &&
        graded.scorePercent < 60;

      return {
        studentId: String(att.userId),
        studentName: stu?.name || stu?.username || att.userId,
        scoreOutOf10: graded.scoreOutOf10,
        scorePercent: graded.scorePercent,
        totalCorrect: graded.totalCorrect,
        totalWrong: graded.totalWrong,
        totalQuestions: graded.totalQuestions,
        elapsedSeconds: Number(att.elapsedSeconds) || 0,
        hintUsageCount: Number(att.hintUsageCount) || 0,
        selfReliantCorrect:
          typeof att.selfReliantCorrect === 'number' ? att.selfReliantCorrect : null,
        submittedAt: att.submittedAt,
        isSuspiciousFast,
        graded,
        rawAttempt: att,
      };
    });

    studentRows.sort((a, b) => b.scorePercent - a.scorePercent);

    const submittedCount = studentRows.length;
    const avgScore10 =
      submittedCount > 0
        ? Number(
            (studentRows.reduce((s, r) => s + r.scoreOutOf10, 0) / submittedCount).toFixed(2)
          )
        : 0;
    const avgElapsed =
      submittedCount > 0
        ? Math.round(studentRows.reduce((s, r) => s + r.elapsedSeconds, 0) / submittedCount)
        : 0;

    const heatmap = Array.from(questionStats.values())
      .map((st) => {
        const total = st.correctCount + st.wrongCount;
        const wrongRate = total > 0 ? Math.round((st.wrongCount / total) * 100) : 0;
        const topDistractorEntry = Object.entries(st.wrongChoices).sort((a, b) => b[1] - a[1])[0];
        return {
          ...st,
          total,
          wrongRate,
          topDistractor: topDistractorEntry
            ? `${topDistractorEntry[0]} (${topDistractorEntry[1]} em)`
            : '',
        };
      })
      .sort((a, b) => b.wrongRate - a.wrongRate || a.number - b.number);

    return {
      submittedCount,
      totalStudents: classStudents.length,
      avgScore10,
      avgElapsed,
      unsubmittedStudents,
      studentRows,
      heatmap,
    };
  }, [examData, attempts, classStudents, modeFilter]);

  const handleCopyUnsubmitted = async () => {
    if (!analytics || analytics.unsubmittedStudents.length === 0) return;
    const examTitle = examData?.shortTitle || examData?.title || selectedExamId;
    const lines = [
      `📌 Nhắc nộp bài lớp ${selectedClass?.name || ''}`,
      `Đề: ${examTitle}`,
      `Các em chưa nộp bài (${analytics.unsubmittedStudents.length}/${analytics.totalStudents}):`,
      ...analytics.unsubmittedStudents.map((s, idx) => `${idx + 1}. ${s.name || s.username}`),
      `Các em tranh thủ hoàn thành sớm nhé!`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      message.success('Đã sao chép danh sách chưa nộp gửi Zalo');
    } catch {
      message.error('Không thể sao chép vào clipboard');
    }
  };

  const handleOpenProjectorForHotQuestions = () => {
    if (!selectedExamId || !analytics) return;
    const hotIds = analytics.heatmap
      .filter((q) => q.wrongRate >= 40)
      .map((q) => q.qId);
    const qs = new URLSearchParams();
    qs.set('projector', '1');
    if (hotIds.length > 0) {
      qs.set('focusQuestions', hotIds.join(','));
    }
    navigate(`/exam/${encodeURIComponent(selectedExamId)}?${qs.toString()}`);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Selector Row */}
      <div className="flex flex-wrap items-center gap-2">
        <Select
          showSearch
          allowClear
          loading={loadingCatalog}
          value={selectedExamId}
          onChange={setSelectedExamId}
          placeholder="Chọn đề thi để phân tích lỗi sai cả lớp..."
          optionFilterProp="label"
          className="flex-1 min-w-[240px]"
          options={examsCatalog.map((ex) => ({
            value: ex.id,
            label: `${ex.grade ? `[${ex.grade}] ` : ''}${ex.title || ex.id}`,
          }))}
        />

        <Segmented
          value={modeFilter}
          onChange={setModeFilter}
          options={[
            { label: 'Thi thật', value: 'real' },
            { label: 'Luyện đề', value: 'practice' },
          ]}
        />
      </div>

      {!selectedExamId ? (
        <div className="py-10 text-center bg-slate-50 rounded-xl border border-slate-200/80">
          <Empty
            description={
              <span className="text-slate-500 text-xs sm:text-sm">
                Chọn 1 đề thi ở trên để xem ngay Top câu cả lớp sai nhiều nhất, thời gian làm bài và
                chi tiết từng học sinh (dữ liệu từ <code>exam_attempts</code>).
              </span>
            }
          />
        </div>
      ) : loadingAnalytics ? (
        <div className="py-12 flex justify-center">
          <Spin size="large" />
        </div>
      ) : !analytics ? (
        <Empty description="Không tải được dữ liệu đề thi này." />
      ) : (
        <>
          {/* Summary Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
              <div className="text-[11px] font-semibold text-indigo-600">Đã nộp bài</div>
              <div className="text-lg font-extrabold text-indigo-900">
                {analytics.submittedCount}/{analytics.totalStudents} HS
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
              <div className="text-[11px] font-semibold text-emerald-700">Điểm trung bình</div>
              <div className="text-lg font-extrabold text-emerald-900">
                {analytics.submittedCount > 0 ? `${analytics.avgScore10}/10` : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500">Thời gian TB</div>
              <div className="text-lg font-extrabold text-slate-800">
                {analytics.submittedCount > 0 ? formatTimer(analytics.avgElapsed) : '—'}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/70">
              <div className="text-[11px] font-semibold text-rose-600">Câu lớp sai ≥ 40%</div>
              <div className="text-lg font-extrabold text-rose-800">
                {analytics.heatmap.filter((q) => q.wrongRate >= 40).length} câu
              </div>
            </div>
          </div>

          {/* Quick Teacher Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="primary"
              icon={<Presentation size={15} />}
              onClick={handleOpenProjectorForHotQuestions}
              className="!bg-indigo-600 hover:!bg-indigo-500 !border-none !font-bold !rounded-lg"
            >
              Chiếu chữa đề ({analytics.heatmap.filter((q) => q.wrongRate >= 40).length || analytics.heatmap.length} câu trọng tâm)
            </Button>
            {analytics.unsubmittedStudents.length > 0 && (
              <Button
                icon={<Copy size={14} />}
                onClick={handleCopyUnsubmitted}
                className="!rounded-lg !font-semibold"
              >
                Copy Zalo nhắc {analytics.unsubmittedStudents.length} HS chưa nộp
              </Button>
            )}
          </div>

          {analytics.submittedCount === 0 ? (
            <div className="py-8 text-center bg-slate-50 rounded-xl border border-slate-200/80 text-sm text-slate-500">
              Chưa có học sinh nào trong lớp nộp đề này ở chế độ{' '}
              <strong>{modeFilter === 'real' ? 'Thi thật' : 'Luyện đề'}</strong>.
            </div>
          ) : (
            <>
              {/* Question Error Heatmap */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700 inline-flex items-center gap-1.5">
                    <BarChart3 size={14} className="text-rose-600" />
                    Top câu cả lớp sai nhiều nhất
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Xếp giảm dần theo % sai
                  </span>
                </div>
                <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                  {analytics.heatmap
                    .filter((q) => q.wrongCount > 0)
                    .slice(0, 15)
                    .map((q) => {
                      const barCls =
                        q.wrongRate >= 60
                          ? 'bg-rose-500'
                          : q.wrongRate >= 40
                            ? 'bg-amber-500'
                            : 'bg-sky-500';
                      return (
                        <div key={q.qId} className="px-3.5 py-2.5 flex flex-col gap-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <span className="text-xs font-extrabold text-slate-800 mr-1.5">
                                Câu {q.number}
                              </span>
                              <span className="text-xs text-slate-600 line-clamp-1">
                                {q.prompt}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 text-xs font-extrabold ${
                                q.wrongRate >= 60
                                  ? 'text-rose-600'
                                  : q.wrongRate >= 40
                                    ? 'text-amber-700'
                                    : 'text-slate-600'
                              }`}
                            >
                              Sai {q.wrongRate}% ({q.wrongCount}/{q.total})
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${barCls}`}
                              style={{ width: `${q.wrongRate}%` }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                            {q.topDistractor && (
                              <span>
                                Hay chọn nhầm: <strong className="text-rose-700">{q.topDistractor}</strong>
                              </span>
                            )}
                            {q.hintCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-amber-700">
                                <Lightbulb size={11} /> {q.hintCount} em bật gợi ý
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Per-Student Breakdown */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  Kết quả từng học sinh ({analytics.submittedCount})
                </div>
                <div className="divide-y divide-slate-100">
                  {analytics.studentRows.map((row) => (
                    <div
                      key={row.studentId}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {row.studentName}
                          </span>
                          <Tag
                            color={
                              row.scorePercent >= 80
                                ? 'green'
                                : row.scorePercent >= 50
                                  ? 'orange'
                                  : 'red'
                            }
                            style={{ margin: 0, fontWeight: 700 }}
                          >
                            {row.scoreOutOf10}/10 ({row.totalCorrect}/{row.totalQuestions})
                          </Tag>
                          {row.isSuspiciousFast && (
                            <Tag
                              color="volcano"
                              icon={<AlertTriangle size={11} className="inline mr-1" />}
                              style={{ margin: 0 }}
                            >
                              Làm quá nhanh
                            </Tag>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={11} /> {formatTimer(row.elapsedSeconds)}
                          </span>
                          {row.hintUsageCount > 0 && (
                            <span className="text-amber-700 font-semibold">
                              Bật gợi ý: {row.hintUsageCount} câu
                            </span>
                          )}
                          {row.submittedAt && (
                            <span>Nộp: {dayjs(row.submittedAt).format('DD/MM HH:mm')}</span>
                          )}
                        </div>
                      </div>

                      <Button
                        size="small"
                        icon={<Eye size={13} />}
                        onClick={() => setInspectStudent(row)}
                      >
                        Xem bài
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* Inspect Individual Student Exam Answers Modal */}
      <Modal
        open={Boolean(inspectStudent)}
        onCancel={() => setInspectStudent(null)}
        footer={null}
        width={680}
        title={
          inspectStudent
            ? `Bài làm của ${inspectStudent.studentName} — ${inspectStudent.scoreOutOf10}/10đ`
            : 'Chi tiết bài làm'
        }
      >
        {inspectStudent && (
          <div className="max-h-[65vh] overflow-y-auto divide-y divide-slate-100 pr-1">
            {inspectStudent.graded.flatQuestions.map((item) => {
              const res = inspectStudent.graded.resultsById?.[item.qId];
              const ok = Boolean(res?.isCorrect);
              return (
                <div key={item.qId} className="py-2.5 flex items-start gap-2 text-xs sm:text-sm">
                  {ok ? (
                    <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-800">
                      Câu {item.number}:{' '}
                      <span className="font-normal text-slate-600">
                        {item.question?.prompt ||
                          item.question?.sentence ||
                          item.question?.question ||
                          item.question?.original_sentence ||
                          ''}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                      <span className={ok ? 'text-emerald-700 font-semibold' : 'text-rose-600 font-semibold'}>
                        HS chọn: {res?.userDisplay || 'Chưa làm'}
                      </span>
                      {!ok && (
                        <span className="text-emerald-700 font-semibold">
                          Đáp án: {res?.correctDisplay}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ClassExamAnalyticsPanel;
