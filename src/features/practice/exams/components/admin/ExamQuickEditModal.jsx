import React, { useState, useEffect, useMemo } from 'react';
import { Modal, Select, Input, Button, message } from 'antd';
import { Save } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/shared/services/firebase-config';
import { clearExamCache } from '../../services/examService';
import { flattenExamQuestions } from '../examUtils';

const ExamQuickEditModal = ({
  open,
  data,
  initialQuestionId = null,
  onClose,
  onSaved,
}) => {
  const flatQuestions = useMemo(() => flattenExamQuestions(data), [data]);
  const [selectedQId, setSelectedQId] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [promptVi, setPromptVi] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [acceptedText, setAcceptedText] = useState('');
  const [explanation, setExplanation] = useState('');
  const [options, setOptions] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const defaultId = initialQuestionId || flatQuestions[0]?.qId || null;
    setSelectedQId(defaultId);
  }, [open, initialQuestionId, flatQuestions]);

  const activeItem = useMemo(
    () => flatQuestions.find((it) => String(it.qId) === String(selectedQId)) || null,
    [flatQuestions, selectedQId]
  );

  useEffect(() => {
    if (!activeItem?.question) return;
    const q = activeItem.question;
    setPrompt(q.prompt ?? q.sentence ?? q.question ?? q.original_sentence ?? '');
    setPromptVi(q.prompt_vi || '');
    setCorrectAnswer(q.correct_answer !== undefined ? String(q.correct_answer) : '');
    setAcceptedText(Array.isArray(q.accepted_answers) ? q.accepted_answers.join('\n') : '');
    setExplanation(q.explanation || '');
    setOptions(Array.isArray(q.options) ? q.options.map((o) => ({ ...o })) : []);
  }, [activeItem]);

  const handleSave = async () => {
    if (!data?.id || !activeItem) return;
    setSaving(true);
    try {
      const nextSections = (data.sections || []).map((sec, sIdx) => {
        if (sIdx !== activeItem.sectionIndex) return sec;
        const nextQuestions = (sec.questions || []).map((q, qIdx) => {
          const itemMatch =
            q.id !== undefined
              ? String(q.id) === String(activeItem.question?.id)
              : qIdx === activeItem.questionIndex;
          if (!itemMatch) return q;

          const updatedQ = { ...q };
          if ('prompt' in q) updatedQ.prompt = prompt;
          else if ('sentence' in q) updatedQ.sentence = prompt;
          else if ('original_sentence' in q) updatedQ.original_sentence = prompt;
          else if ('question' in q) updatedQ.question = prompt;
          else updatedQ.prompt = prompt;

          if (promptVi.trim()) updatedQ.prompt_vi = promptVi.trim();
          else delete updatedQ.prompt_vi;

          if (options.length > 0) {
            updatedQ.options = options;
          }

          if (Array.isArray(q.accepted_answers)) {
            const parsedAccepted = acceptedText
              .split('\n')
              .map((s) => s.trim())
              .filter(Boolean);
            updatedQ.accepted_answers = parsedAccepted;
            if (parsedAccepted.length > 0 && 'correct_answer' in q) {
              updatedQ.correct_answer = parsedAccepted[0];
            }
          } else if (correctAnswer.trim() !== '') {
            updatedQ.correct_answer = correctAnswer.trim();
          }

          updatedQ.explanation = explanation;
          return updatedQ;
        });
        return { ...sec, questions: nextQuestions };
      });

      const updatedDoc = {
        ...data,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      };

      await updateDoc(doc(db, 'exams', String(data.id)), {
        sections: nextSections,
        updatedAt: updatedDoc.updatedAt,
      });

      await clearExamCache(data.id);
      message.success(`Đã lưu sửa nhanh Câu ${activeItem.number}`);
      onSaved?.(updatedDoc);
      onClose?.();
    } catch (err) {
      console.error('Quick edit save error:', err);
      message.error('Không thể lưu thay đổi lên Firestore');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={680}
      title="Sửa nhanh câu hỏi (Lưu thẳng Firestore)"
      footer={[
        <Button key="cancel" onClick={onClose}>
          Hủy
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={saving}
          icon={<Save size={15} />}
          onClick={handleSave}
        >
          Lưu thay đổi
        </Button>,
      ]}
    >
      <div className="flex flex-col gap-3.5 py-1 max-h-[70vh] overflow-y-auto pr-1">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Chọn câu hỏi</label>
          <Select
            showSearch
            value={selectedQId}
            onChange={setSelectedQId}
            optionFilterProp="label"
            className="w-full"
            options={flatQuestions.map((it) => ({
              value: it.qId,
              label: `Câu ${it.number} (${it.sectionTitle}): ${String(
                it.question?.prompt ||
                  it.question?.sentence ||
                  it.question?.question ||
                  it.question?.original_sentence ||
                  ''
              ).slice(0, 70)}`,
            }))}
          />
        </div>

        {activeItem && (
          <>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Nội dung câu hỏi</label>
              <Input.TextArea
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Dịch nghĩa câu hỏi (tùy chọn)</label>
              <Input
                value={promptVi}
                onChange={(e) => setPromptVi(e.target.value)}
                placeholder="Bản dịch tiếng Việt cho chế độ luyện tập..."
              />
            </div>

            {options.length > 0 && (
              <div className="flex flex-col gap-2">
                <label className="block text-xs font-bold text-slate-600">Các phương án</label>
                {options.map((opt, idx) => (
                  <div key={opt.id || idx} className="grid grid-cols-[44px_1fr] gap-2 items-center">
                    <span className="text-center font-extrabold text-sm bg-slate-100 py-1.5 rounded-lg">
                      {opt.id}
                    </span>
                    <Input
                      value={opt.text}
                      onChange={(e) => {
                        const next = [...options];
                        next[idx] = { ...next[idx], text: e.target.value };
                        setOptions(next);
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(activeItem.question?.accepted_answers) ? (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Các đáp án chấp nhận (mỗi đáp án 1 dòng)
                </label>
                <Input.TextArea
                  rows={3}
                  value={acceptedText}
                  onChange={(e) => setAcceptedText(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Đáp án đúng {options.length > 0 ? '(VD: A, B, C, D)' : ''}
                </label>
                <Input
                  value={correctAnswer}
                  onChange={(e) => setCorrectAnswer(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Giải thích chi tiết</label>
              <Input.TextArea
                rows={4}
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};

export default ExamQuickEditModal;
