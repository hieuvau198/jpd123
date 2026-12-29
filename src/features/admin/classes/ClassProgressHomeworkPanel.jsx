import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Button,
  Modal,
  Form,
  Select,
  DatePicker,
  InputNumber,
  Input,
  Tag,
  Spin,
  Popconfirm,
  Empty,
  message,
} from 'antd';
import {
  Plus,
  Copy,
  Trash2,
  ClipboardList,
  AlertTriangle,
  Users,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import dayjs from 'dayjs';
import { getCatalog } from '@/shared/services/catalogService';
import { getAllHistories } from '@/shared/services/historyService';
import {
  getHomeworkByClassId,
  createClassHomework,
  deleteClassHomework,
} from '@/shared/services/classHomeworkService';

const TARGET_TYPE_OPTIONS = [
  { value: 'exam', label: 'Đề thi / Kiểm tra', catalogType: 'exams' },
  { value: 'quiz', label: 'Bài Học / Ngữ pháp', catalogType: 'quizzes' },
  { value: 'flashcard', label: 'Từ vựng', catalogType: 'flashcards' },
  { value: 'reading', label: 'Đọc hiểu', catalogType: 'readings' },
];

const ClassProgressHomeworkPanel = ({ selectedClass, students = [], allSlots = [] }) => {
  const [loading, setLoading] = useState(true);
  const [homeworks, setHomeworks] = useState([]);
  const [historiesMap, setHistoriesMap] = useState({});

  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [catalogItems, setCatalogItems] = useState([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [form] = Form.useForm();
  const watchedType = Form.useWatch('targetType', form) || 'exam';

  const classStudents = useMemo(() => {
    const idSet = new Set(selectedClass?.studentIds || []);
    return students
      .filter((s) => idSet.has(s.id) && s.status !== 'inactive')
      .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
  }, [selectedClass, students]);

  const loadData = useCallback(async () => {
    if (!selectedClass?.id) return;
    setLoading(true);
    try {
      const [hwList, allHist] = await Promise.all([
        getHomeworkByClassId(selectedClass.id),
        getAllHistories(),
      ]);
      setHomeworks(hwList || []);
      setHistoriesMap(allHist || {});
    } finally {
      setLoading(false);
    }
  }, [selectedClass?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!modalOpen) return;
    const cfg = TARGET_TYPE_OPTIONS.find((t) => t.value === watchedType) || TARGET_TYPE_OPTIONS[0];
    let active = true;
    setLoadingCatalog(true);
    getCatalog(cfg.catalogType, { forceRefresh: false })
      .then((list) => {
        if (!active) return;
        const classGrade = String(selectedClass?.grade || '').trim().toLowerCase();
        const sorted = [...(list || [])].sort((a, b) => {
          const aMatch = classGrade && String(a.grade || '').toLowerCase() === classGrade ? 0 : 1;
          const bMatch = classGrade && String(b.grade || '').toLowerCase() === classGrade ? 0 : 1;
          if (aMatch !== bMatch) return aMatch - bMatch;
          return String(a.title || a.id).localeCompare(String(b.title || b.id), 'vi');
        });
        setCatalogItems(sorted);
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });
    return () => {
      active = false;
    };
  }, [modalOpen, watchedType, selectedClass?.grade]);

  const handleCreateHomework = async () => {
    try {
      const values = await form.validateFields();
      const targetItem = catalogItems.find((it) => it.id === values.targetId);
      setCreating(true);
      await createClassHomework({
        classId: selectedClass.id,
        className: selectedClass.name || '',
        courseId: selectedClass.courseId || '',
        title: values.title?.trim() || targetItem?.shortTitle || targetItem?.title || values.targetId,
        targetType: values.targetType,
        targetId: values.targetId,
        targetMode: values.targetMode || '',
        dueDate: values.dueDate ? values.dueDate.format('YYYY-MM-DD') : '',
        minScore: values.minScore ?? 70,
        note: values.note || '',
      });
      message.success('Đã giao bài tập về nhà cho cả lớp');
      setModalOpen(false);
      form.resetFields();
      await loadData();
    } catch (err) {
      if (err?.errorFields) return;
      message.error('Không thể giao bài tập');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteHomework = async (hwId) => {
    try {
      await deleteClassHomework(hwId);
      message.success('Đã xóa bài tập');
      await loadData();
    } catch {
      message.error('Không thể xóa bài tập');
    }
  };

  const homeworkEvaluations = useMemo(() => {
    return homeworks.map((hw) => {
      const minScore = Number(hw.minScore) || 70;
      const doneStudents = [];
      const lowScoreStudents = [];
      const pendingStudents = [];

      classStudents.forEach((stu) => {
        const hist = historiesMap?.[stu.id]?.[hw.targetId] || null;
        const score = hist ? Number(hist.completion) || 0 : null;
        if (score === null) {
          pendingStudents.push(stu);
        } else if (score >= minScore) {
          doneStudents.push({ ...stu, score });
        } else {
          lowScoreStudents.push({ ...stu, score });
        }
      });

      return { ...hw, minScore, doneStudents, lowScoreStudents, pendingStudents };
    });
  }, [homeworks, classStudents, historiesMap]);

  const studentOverviewRows = useMemo(() => {
    const nowMs = Date.now();
    const classSlots = (allSlots || []).filter((s) => s.classId === selectedClass?.id);

    return classStudents.map((stu) => {
      const practices = Object.values(historiesMap?.[stu.id] || {});
      let lastAccessedMs = 0;
      let totalScore = 0;
      let scoredCount = 0;
      let totalAttempts = 0;
      const weakItems = [];

      practices.forEach((p) => {
        const ts = Date.parse(p?.lastAccessed || '') || 0;
        if (ts > lastAccessedMs) lastAccessedMs = ts;
        totalAttempts += Number(p?.attempts) || 0;
        if (typeof p?.completion === 'number') {
          totalScore += p.completion;
          scoredCount += 1;
          if (p.completion < 70) {
            weakItems.push({ name: p.name || p.id, score: p.completion });
          }
        }
      });

      const daysInactive =
        lastAccessedMs > 0 ? Math.floor((nowMs - lastAccessedMs) / (24 * 60 * 60 * 1000)) : null;
      const avgScore = scoredCount > 0 ? Math.round(totalScore / scoredCount) : null;

      const stuSlots = classSlots.filter((s) => s.studentId === stu.id);
      const presentCount = stuSlots.filter((s) => s.status === 'present').length;
      const absentCount = stuSlots.filter((s) => s.status === 'absent').length;

      return {
        student: stu,
        totalPractices: practices.length,
        totalAttempts,
        avgScore,
        lastAccessedMs,
        daysInactive,
        isDroppingOff: daysInactive === null || daysInactive >= 5,
        presentCount,
        absentCount,
        weakItems: weakItems.sort((a, b) => a.score - b.score).slice(0, 3),
      };
    });
  }, [classStudents, historiesMap, allSlots, selectedClass?.id]);

  const handleCopyHomeworkReminder = async (hwEval) => {
    const missing = [...hwEval.pendingStudents, ...hwEval.lowScoreStudents];
    const lines = [
      `📌 Nhắc BTVN lớp ${selectedClass?.name || ''}`,
      `Bài tập: ${hwEval.title}${hwEval.dueDate ? ` (Hạn: ${dayjs(hwEval.dueDate).format('DD/MM')})` : ''}`,
      `Yêu cầu đạt từ ${hwEval.minScore}% trở lên.`,
      ...(hwEval.pendingStudents.length > 0
        ? [
            `Chưa làm (${hwEval.pendingStudents.length} em):`,
            ...hwEval.pendingStudents.map((s, i) => `  ${i + 1}. ${s.name || s.username}`),
          ]
        : []),
      ...(hwEval.lowScoreStudents.length > 0
        ? [
            `Chưa đạt ngưỡng (${hwEval.lowScoreStudents.length} em):`,
            ...hwEval.lowScoreStudents.map(
              (s, i) => `  ${i + 1}. ${s.name || s.username} (${s.score}%)`
            ),
          ]
        : []),
      missing.length === 0 ? '🎉 Cả lớp đã hoàn thành xuất sắc!' : 'Các em cố gắng hoàn thành đúng hạn nhé!',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      message.success('Đã sao chép thông báo nhắc BTVN gửi Zalo');
    } catch {
      message.error('Không thể sao chép');
    }
  };

  const handleCopyParentReport = async (row) => {
    const stuName = row.student.name || row.student.username;
    const hwDoneCount = homeworkEvaluations.filter((hw) =>
      hw.doneStudents.some((s) => s.id === row.student.id)
    ).length;

    const lines = [
      `📋 BÁO CÁO TÌNH HÌNH HỌC TẬP — ${stuName}`,
      `Lớp: ${selectedClass?.name || ''}`,
      `• Chuyên cần: Có mặt ${row.presentCount} buổi${row.absentCount > 0 ? `, vắng ${row.absentCount} buổi` : ''}`,
      `• Tự luyện trên hệ thống: Đã làm ${row.totalPractices} bài (${row.totalAttempts} lượt)${
        row.avgScore !== null ? `, điểm TB ${row.avgScore}%` : ''
      }`,
      ...(homeworkEvaluations.length > 0
        ? [`• Hoàn thành BTVN lớp: ${hwDoneCount}/${homeworkEvaluations.length} bài đạt yêu cầu`]
        : []),
      row.daysInactive === null
        ? '• Lưu ý: Con chưa luyện tập trên hệ thống, phụ huynh nhắc con vào làm bài nhé.'
        : row.daysInactive >= 5
          ? `• Lưu ý: Đã ${row.daysInactive} ngày con chưa vào hệ thống ôn tập, phụ huynh nhắc con duy trì thói quen học mỗi ngày ạ.`
          : '• Duy trì nhịp tự học tốt!',
      ...(row.weakItems.length > 0
        ? [
            `• Phần cần ôn củng cố thêm: ${row.weakItems
              .map((w) => `${w.name} (${w.score}%)`)
              .join(', ')}`,
          ]
        : []),
    ];

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      message.success(`Đã sao chép báo cáo học tập của ${stuName} gửi Zalo phụ huynh`);
    } catch {
      message.error('Không thể sao chép');
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Section A: Class Homework */}
      <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
        <div className="px-3.5 py-2.5 bg-amber-50/70 border-b border-amber-200/70 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-amber-900 inline-flex items-center gap-1.5">
            <ClipboardList size={14} className="text-amber-600" />
            Bài tập về nhà đã giao ({homeworkEvaluations.length})
          </span>
          <Button
            type="primary"
            size="small"
            icon={<Plus size={14} />}
            onClick={() => {
              form.setFieldsValue({
                targetType: 'exam',
                minScore: 70,
                dueDate: dayjs().add(3, 'day'),
              });
              setModalOpen(true);
            }}
            className="!bg-amber-600 hover:!bg-amber-500 !border-none !font-bold !rounded-lg"
          >
            Giao BTVN cho lớp
          </Button>
        </div>

        {homeworkEvaluations.length === 0 ? (
          <div className="p-5 text-center text-xs text-slate-500">
            Chưa giao bài tập nào cho lớp này. Bấm <strong>Giao BTVN cho lớp</strong> để đẩy thẳng
            lên trang chủ của học sinh.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {homeworkEvaluations.map((hw) => (
              <div
                key={hw.id}
                className="px-3.5 py-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-slate-900 truncate">{hw.title}</div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                    {hw.dueDate && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock size={12} /> Hạn {dayjs(hw.dueDate).format('DD/MM/YYYY')}
                      </span>
                    )}
                    <Tag color="green" style={{ margin: 0 }}>
                      Đạt: {hw.doneStudents.length}/{classStudents.length}
                    </Tag>
                    {hw.lowScoreStudents.length > 0 && (
                      <Tag color="orange" style={{ margin: 0 }}>
                        Dưới {hw.minScore}%: {hw.lowScoreStudents.length}
                      </Tag>
                    )}
                    {hw.pendingStudents.length > 0 && (
                      <Tag color="red" style={{ margin: 0 }}>
                        Chưa nộp: {hw.pendingStudents.length}
                      </Tag>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="small"
                    icon={<Copy size={13} />}
                    onClick={() => handleCopyHomeworkReminder(hw)}
                  >
                    Copy Zalo
                  </Button>
                  <Popconfirm
                    title="Xóa bài tập này?"
                    onConfirm={() => handleDeleteHomework(hw.id)}
                    okText="Xóa"
                    cancelText="Hủy"
                  >
                    <Button size="small" danger type="text" icon={<Trash2 size={14} />} />
                  </Popconfirm>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section B: Student Activity Matrix & Parent Report Copy */}
      <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700 inline-flex items-center gap-1.5">
            <Users size={14} className="text-indigo-600" />
            Tiến độ từng học sinh & Báo cáo phụ huynh ({studentOverviewRows.length})
          </span>
          <span className="text-[11px] text-rose-600 font-semibold">
            Cảnh báo nghỉ luyện ≥ 5 ngày:{' '}
            {studentOverviewRows.filter((r) => r.isDroppingOff).length}
          </span>
        </div>

        {studentOverviewRows.length === 0 ? (
          <Empty description="Lớp chưa có học sinh" style={{ padding: 24 }} />
        ) : (
          <div className="divide-y divide-slate-100">
            {studentOverviewRows.map((row) => (
              <div
                key={row.student.id}
                className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900">
                      {row.student.name || row.student.username}
                    </span>
                    {row.avgScore !== null && (
                      <Tag
                        color={row.avgScore >= 80 ? 'green' : row.avgScore >= 60 ? 'orange' : 'red'}
                        style={{ margin: 0, fontWeight: 700 }}
                      >
                        TB {row.avgScore}%
                      </Tag>
                    )}
                    {row.isDroppingOff ? (
                      <Tag
                        color="volcano"
                        icon={<AlertTriangle size={11} className="inline mr-1" />}
                        style={{ margin: 0 }}
                      >
                        {row.daysInactive === null
                          ? 'Chưa làm bài nào'
                          : `${row.daysInactive} ngày chưa học`}
                      </Tag>
                    ) : (
                      <Tag
                        color="cyan"
                        icon={<CheckCircle2 size={11} className="inline mr-1" />}
                        style={{ margin: 0 }}
                      >
                        Học đều
                      </Tag>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap gap-2.5">
                    <span>Đã làm: {row.totalPractices} bài ({row.totalAttempts} lượt)</span>
                    <span>
                      Điểm danh: {row.presentCount} có mặt
                      {row.absentCount > 0 ? ` · ${row.absentCount} vắng` : ''}
                    </span>
                  </div>
                </div>

                <Button
                  size="small"
                  icon={<Copy size={13} />}
                  onClick={() => handleCopyParentReport(row)}
                  className="!rounded-lg !font-semibold"
                >
                  Copy Zalo PH
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Homework Modal */}
      <Modal
        open={modalOpen}
        title={`Giao BTVN cho lớp ${selectedClass?.name || ''}`}
        onCancel={() => setModalOpen(false)}
        onOk={handleCreateHomework}
        confirmLoading={creating}
        okText="Giao bài ngay"
        cancelText="Hủy"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="targetType"
            label="Loại học liệu"
            rules={[{ required: true }]}
          >
            <Select
              options={TARGET_TYPE_OPTIONS}
              onChange={() => form.setFieldValue('targetId', undefined)}
            />
          </Form.Item>

          <Form.Item
            name="targetId"
            label="Chọn bài học / đề thi"
            rules={[{ required: true, message: 'Vui lòng chọn bài' }]}
          >
            <Select
              showSearch
              loading={loadingCatalog}
              optionFilterProp="label"
              placeholder="Tìm bài theo tên hoặc khối..."
              options={catalogItems.map((it) => ({
                value: it.id,
                label: `${it.grade ? `[${it.grade}] ` : ''}${it.shortTitle || it.title || it.id}`,
              }))}
            />
          </Form.Item>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Form.Item name="dueDate" label="Hạn nộp bài">
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="minScore" label="Điểm tối thiểu đạt (%)">
              <InputNumber min={0} max={100} step={5} style={{ width: '100%' }} />
            </Form.Item>
          </div>

          <Form.Item name="title" label="Tiêu đề hiển thị (để trống sẽ lấy tên bài)">
            <Input placeholder="VD: BTVN Buổi 12 — Ôn giữa kỳ 1" />
          </Form.Item>

          <Form.Item name="note" label="Lời dặn của giáo viên (tùy chọn)">
            <Input.TextArea rows={2} placeholder="VD: Làm chế độ Luyện đề trước rồi mới Thi thật nhé!" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ClassProgressHomeworkPanel;
