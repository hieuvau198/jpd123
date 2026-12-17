// src/pages/ReadingDetail.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Spin, Button, Typography, Tabs, Modal } from 'antd';
import { Eye } from 'lucide-react';
import { getReadingById } from '@/features/practice/reading/services/readingService';
import ReadingSessionHeader from '@/features/practice/reading/components/ReadingSessionHeader';
import { getSectionHandler } from '@/features/practice/reading/components/sections';
import SessionResult from '@/shared/components/practice/SessionResult';
import { useSmartBack } from '@/shared/hooks/useSmartBack';

const { Title } = Typography;

const ReadingDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const backTag = searchParams.get('tag');
  const handleBack = useSmartBack(backTag ? `/reading?tag=${backTag}` : '/reading');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Map lưu trữ đáp án: { [secId]: answers }
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [scoreResult, setScoreResult] = useState(null);
  const [activeTab, setActiveTab] = useState('0');

  // Trạng thái hiển thị Popup bảng kết quả SessionResult
  const [showResultModal, setShowResultModal] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await getReadingById(id);
        if (res) {
          setData(res);
          // Khởi tạo state câu trả lời mặc định nếu có sắp xếp câu
          const initial = {};
          (res.sections || []).forEach((sec) => {
            if (sec.type === 'sentence-ordering' && sec.scrambled_items) {
              initial[sec.id] = sec.scrambled_items.map((i) => i.id);
            }
          });
          setAnswers(initial);
        }
      } catch (err) {
        console.error("Error loading reading data:", err);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen flex justify-center items-center">
        <Spin size="large" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-8 text-center text-white">
        <Title level={3} style={{ color: '#fff' }}>Không tìm thấy bài đọc</Title>
        <Button onClick={handleBack}>Quay lại</Button>
      </div>
    );
  }

  const handleSectionAnswerChange = (secId, value) => {
    setAnswers((prev) => ({ ...prev, [secId]: value }));
  };

  const handleSubmit = () => {
    let totalQuestions = 0;
    let totalCorrect = 0;

    (data.sections || []).forEach((sec) => {
      const handler = getSectionHandler(sec.type);
      if (handler?.calculateScore) {
        const result = handler.calculateScore(sec, answers);
        totalQuestions += result.total;
        totalCorrect += result.correct;
      }
    });

    const score = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 100;
    setScoreResult({ score, totalCorrect, totalQuestions });
    setSubmitted(true);
    setShowResultModal(true); // Tự động mở popup kết quả khi nộp bài
  };

  const handleReset = () => {
    setSubmitted(false);
    setScoreResult(null);
    setShowResultModal(false);

    // Reset lại thứ tự mặc định cho sentence-ordering nếu có
    const initial = {};
    (data.sections || []).forEach((sec) => {
      if (sec.type === 'sentence-ordering' && sec.scrambled_items) {
        initial[sec.id] = sec.scrambled_items.map((i) => i.id);
      }
    });
    setAnswers(initial);
  };

  const sections = data.sections || [];

  return (
    <div className="min-h-screen p-4 sm:p-8 max-w-6xl mx-auto mt-6">
      <ReadingSessionHeader
        data={data}
        submitted={submitted}
        scoreResult={scoreResult}
        onBack={handleBack}
        onSubmit={handleSubmit}
        onReset={handleReset}
        onShowResult={() => setShowResultModal(true)}
      />

      <div className="bg-white/95 backdrop-blur-md p-6 rounded-2xl shadow-lg">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={sections.map((sec, idx) => {
            const handler = getSectionHandler(sec.type);
            const SectionComponent = handler?.component;
            return {
              key: String(idx),
              label: (
                <span className="font-semibold text-sm">
                  Phần {idx + 1}: {handler?.name || sec.title || 'Bài tập'}
                </span>
              ),
              children: (
                <div className="py-2">
                  <Title level={4} style={{ marginBottom: 16 }}>{sec.title}</Title>
                  {SectionComponent ? (
                    <SectionComponent
                      section={sec}
                      value={answers[sec.id]}
                      onChange={(newVal) => handleSectionAnswerChange(sec.id, newVal)}
                      submitted={submitted}
                      glossary={data.glossary}
                    />
                  ) : (
                    <div className="text-gray-400 py-6">
                      Dạng bài tập <code>{sec.type}</code> chưa được hỗ trợ.
                    </div>
                  )}
                </div>
              ),
            };
          })}
        />
      </div>

      {/* POPUP HIỂN THỊ SESSION RESULT */}
      <Modal
        open={showResultModal}
        onCancel={() => setShowResultModal(false)}
        footer={null}
        width="100%"
        style={{ maxWidth: 1050, top: 20 }}
        styles={{ body: { padding: 0, backgroundColor: 'transparent' } }}
        destroyOnClose={false}
      >
        {scoreResult && (
          <div className="relative">
            {/* Nút Xem lại bài làm nổi bật phía trên */}
            <div className="flex justify-end p-3 bg-white/80 rounded-t-2xl">
              <Button
                type="dashed"
                icon={<Eye size={16} />}
                onClick={() => setShowResultModal(false)}
                className="font-medium text-slate-700 hover:text-blue-600"
              >
                Xem lại chi tiết bài làm
              </Button>
            </div>

            <SessionResult
              score={scoreResult.score}
              onBack={handleBack}
              onRestart={handleReset}
              backText="Danh sách Bài"
              restartText="Làm lại bài"
              resultMessage={`Bạn đã hoàn thành bài đọc "${data.title}" với kết quả đúng ${scoreResult.totalCorrect}/${scoreResult.totalQuestions} câu!`}
              practiceId={data.id}
              practiceType="Reading"
              practiceName={data.title}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ReadingDetail;