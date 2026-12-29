import React, { useState } from 'react';
import { Modal, Radio, Button, Checkbox, message } from 'antd';
import { Printer } from 'lucide-react';
import { flattenExamQuestions, SECTION_TYPE_LABELS } from '../examUtils';

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');

const getAnswerText = (q) => {
  if (!q) return '';
  if (Array.isArray(q.options) && q.correct_answer !== undefined) {
    const opt = q.options.find((o) => String(o.id) === String(q.correct_answer));
    return opt ? `${opt.id}. ${opt.text}` : String(q.correct_answer);
  }
  if (Array.isArray(q.accepted_answers) && q.accepted_answers.length > 0) {
    return q.accepted_answers.join(' / ');
  }
  if (Array.isArray(q.correct_order) && q.correct_order.length > 0) {
    return q.correct_order.join(' → ');
  }
  return String(q.correct_answer ?? '');
};

const ExamPrintModal = ({ open, data, onClose }) => {
  const [variant, setVariant] = useState('student'); // 'student' | 'teacher'
  const [includeExplanation, setIncludeExplanation] = useState(true);

  const handlePrint = () => {
    if (!data) return;
    const flat = flattenExamQuestions(data);
    const bySection = new Map();
    flat.forEach((item) => {
      if (!bySection.has(item.sectionIndex)) bySection.set(item.sectionIndex, []);
      bySection.get(item.sectionIndex).push(item);
    });

    const isTeacher = variant === 'teacher';
    const sections = data.sections || [];

    const sectionsHtml = sections
      .map((sec, sIdx) => {
        const items = bySection.get(sIdx) || [];
        if (items.length === 0) return '';

        const passageHtml = sec.passage
          ? `<div class="passage">${escapeHtml(sec.passage)}</div>`
          : '';

        const questionsHtml = items
          .map((item) => {
            const q = item.question || {};
            const prompt =
              q.prompt || q.sentence || q.question || q.original_sentence || '';
            const optionsHtml =
              Array.isArray(q.options) && q.options.length > 0
                ? `<div class="options">${q.options
                    .map((o) => {
                      const right = isTeacher && String(o.id) === String(q.correct_answer);
                      return `<div class="opt ${right ? 'right' : ''}"><strong>${escapeHtml(o.id)}.</strong> ${escapeHtml(o.text)}</div>`;
                    })
                    .join('')}</div>`
                : !isTeacher
                  ? `<div class="write-line">${q.prefix ? `<strong>${escapeHtml(q.prefix)}</strong> ` : ''}________________________________________________________________</div>`
                  : '';

            const teacherKeyHtml = isTeacher
              ? `<div class="answer-key"><strong>Đáp án:</strong> ${escapeHtml(getAnswerText(q))}${
                  includeExplanation && q.explanation
                    ? `<div class="expl"><em>Giải thích:</em> ${escapeHtml(q.explanation)}</div>`
                    : ''
                }</div>`
              : '';

            return `
              <div class="question">
                <div class="q-prompt"><strong>Câu ${item.number}.</strong> ${escapeHtml(prompt)}</div>
                ${optionsHtml}
                ${teacherKeyHtml}
              </div>
            `;
          })
          .join('');

        return `
          <div class="section">
            <h3>Phần ${sIdx + 1}: ${escapeHtml(sec.title || SECTION_TYPE_LABELS[sec.type] || '')}</h3>
            ${sec.instructions ? `<div class="instr">${escapeHtml(sec.instructions)}</div>` : ''}
            ${passageHtml}
            ${questionsHtml}
          </div>
        `;
      })
      .join('');

    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(data.title || 'Đề thi')}</title>
  <style>
    @page { size: A4; margin: 14mm 16mm; }
    body { font-family: 'Times New Roman', Georgia, serif; font-size: 13pt; line-height: 1.45; color: #111; }
    .header { text-align: center; border-bottom: 1.5px solid #222; padding-bottom: 8px; margin-bottom: 14px; }
    .header h1 { font-size: 16pt; margin: 0 0 4px; text-transform: uppercase; }
    .meta { font-size: 11pt; color: #444; }
    .student-box { display: flex; justify-content: space-between; margin: 10px 0 14px; font-size: 12pt; }
    .section { margin-bottom: 16px; }
    .section h3 { font-size: 13pt; margin: 0 0 4px; }
    .instr { font-style: italic; font-size: 11.5pt; color: #333; margin-bottom: 8px; }
    .passage { border: 1px solid #bbb; padding: 10px 12px; margin-bottom: 10px; background: #fafafa; font-size: 12pt; }
    .question { margin-bottom: 10px; page-break-inside: avoid; }
    .options { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 16px; margin-top: 4px; padding-left: 14px; }
    .opt.right { font-weight: bold; text-decoration: underline; color: #065f46; }
    .write-line { margin-top: 6px; padding-left: 14px; color: #555; }
    .answer-key { margin-top: 4px; padding: 4px 8px; background: #f0fdf4; border-left: 3px solid #16a34a; font-size: 11.5pt; }
    .expl { margin-top: 2px; color: #334155; font-size: 11pt; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(data.title || 'ĐỀ KIỂM TRA')}</h1>
    <div class="meta">
      ${data.grade ? `Khối: ${escapeHtml(data.grade)} · ` : ''}
      ${flat.length} câu hỏi
      ${data.duration_minutes ? ` · Thời gian: ${data.duration_minutes} phút` : ''}
      ${isTeacher ? ' · <strong>BẢN ĐÁP ÁN GIÁO VIÊN</strong>' : ''}
    </div>
  </div>
  ${
    !isTeacher
      ? `<div class="student-box"><span>Họ và tên: ....................................................</span><span>Lớp: ..................</span><span>Điểm: ..........</span></div>`
      : ''
  }
  ${sectionsHtml}
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      message.warning('Trình duyệt đang chặn cửa sổ in. Hãy cho phép popup để xuất PDF.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 250);
    onClose?.();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      centered
      title="In / Xuất PDF đề thi (Khổ A4)"
      footer={[
        <Button key="cancel" onClick={onClose}>
          Hủy
        </Button>,
        <Button key="print" type="primary" icon={<Printer size={15} />} onClick={handlePrint}>
          Mở bản in / Lưu PDF
        </Button>,
      ]}
    >
      <div className="flex flex-col gap-4 py-2">
        <Radio.Group
          value={variant}
          onChange={(e) => setVariant(e.target.value)}
          className="flex flex-col gap-2.5"
        >
          <Radio value="student">
            <strong>Bản phát học sinh</strong> — Đề sạch, có dòng điền Họ tên & chừa chỗ viết câu
          </Radio>
          <Radio value="teacher">
            <strong>Bản đáp án giáo viên</strong> — In đậm đáp án đúng kèm lời giải
          </Radio>
        </Radio.Group>

        {variant === 'teacher' && (
          <Checkbox
            checked={includeExplanation}
            onChange={(e) => setIncludeExplanation(e.target.checked)}
          >
            Kèm giải thích chi tiết dưới mỗi câu
          </Checkbox>
        )}
      </div>
    </Modal>
  );
};

export default ExamPrintModal;
