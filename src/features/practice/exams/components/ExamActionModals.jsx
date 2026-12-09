import React from 'react';
import { Button, Modal } from 'antd';
import { Clock, Send, Eye, CheckCircle2, AlertTriangle } from 'lucide-react';
import SessionResult from '@/shared/components/practice/SessionResult';

const ExamActionModals = ({
  data,
  answeredCount,
  totalQuestions,
  durationMinutes,
  elapsedSeconds,
  formatTimer,
  gradeResult,
  showSubmitConfirm,
  onCloseSubmitConfirm,
  showTimeoutModal,
  onCloseTimeoutModal,
  showResultModal,
  onCloseResultModal,
  onSubmit,
  onHome,
  onReset,
}) => (
  <>
    <Modal
      open={showSubmitConfirm}
      onCancel={onCloseSubmitConfirm}
      onOk={onSubmit}
      okText="Nộp bài ngay"
      cancelText="Tiếp tục làm"
      okButtonProps={{ className: '!bg-emerald-600 hover:!bg-emerald-500 !border-none !font-bold' }}
      centered
      title={
        <span className="flex items-center gap-2 font-bold">
          <Send size={18} className="text-emerald-600" />
          Xác nhận nộp bài thi
        </span>
      }
    >
      <div className="py-2 text-base">
        <p className="mb-2">
          Bạn đã trả lời <strong>{answeredCount} / {totalQuestions}</strong> câu hỏi.
        </p>
        {answeredCount < totalQuestions ? (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-sm flex items-start gap-2">
            <AlertTriangle size={18} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              Vẫn còn <strong>{totalQuestions - answeredCount} câu chưa trả lời</strong>. Các câu bỏ trống sẽ tính 0 điểm. Bạn vẫn muốn nộp bài chứ?
            </span>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-sm flex items-center gap-2">
            <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            <span>Bạn đã làm đầy đủ tất cả các câu hỏi. Sẵn sàng chấm điểm!</span>
          </div>
        )}
      </div>
    </Modal>

    <Modal
      open={showTimeoutModal}
      onCancel={onCloseTimeoutModal}
      onOk={onSubmit}
      okText="Nộp bài ngay"
      cancelText="Làm tiếp (Luyện tập)"
      centered
      title={
        <span className="flex items-center gap-2 font-bold text-rose-600">
          <Clock size={18} />
          Đã hết thời gian làm bài!
        </span>
      }
    >
      <p className="text-base">
        Thời gian {durationMinutes} phút cho đề thi đã kết thúc. Bạn đã trả lời{' '}
        <strong>{answeredCount}/{totalQuestions}</strong> câu. Bạn muốn nộp bài ngay hay tiếp tục luyện tập?
      </p>
    </Modal>

    <Modal
      open={showResultModal}
      onCancel={onCloseResultModal}
      footer={null}
      width="100%"
      style={{ maxWidth: 1050, top: 20 }}
      styles={{ body: { padding: 0, backgroundColor: 'transparent' } }}
      destroyOnClose={false}
    >
      {gradeResult && (
        <div className="relative">
          <div className="flex justify-end p-3 bg-white/90 rounded-t-2xl">
            <Button
              type="dashed"
              icon={<Eye size={16} />}
              onClick={onCloseResultModal}
              className="font-semibold text-slate-700 hover:text-indigo-600"
            >
              Xem lại chi tiết đáp án & giải thích
            </Button>
          </div>

          <SessionResult
            score={gradeResult.scorePercent}
            onBack={onHome}
            onRestart={onReset}
            backText="Danh sách Đề thi"
            restartText="Làm lại đề"
            resultMessage={`Đạt ${gradeResult.scoreOutOf10}/10 điểm — Đúng ${gradeResult.totalCorrect}/${gradeResult.totalQuestions} câu (Thời gian: ${formatTimer(elapsedSeconds)}).`}
            practiceId={data?.id}
            practiceType="Exam"
            practiceName={data?.title}
          />
        </div>
      )}
    </Modal>
  </>
);

export default ExamActionModals;
