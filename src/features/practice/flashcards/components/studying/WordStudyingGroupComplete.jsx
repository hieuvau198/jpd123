// src/components/flashcard/studying/WordStudyingGroupComplete.jsx
import React from 'react';
import { Button, Typography, Tag, Flex } from 'antd';
import { CheckCircle2, RotateCcw, ArrowRight, Trophy, Volume2, BookOpen } from 'lucide-react';
import { speakText } from '@/shared/utils/speechUtils';

const { Title, Text } = Typography;

const WordStudyingGroupComplete = ({
  group,
  groupIndex,
  totalGroups,
  groupStats,
  onPracticeAgain,
  onNextGroup,
  onReviewWords,
}) => {
  const isLastGroup = groupIndex >= totalGroups - 1;
  const totalQ = groupStats?.totalQuestions || 0;
  const wrongCount = groupStats?.wrongCount || 0;
  const accuracy =
    totalQ > 0 ? Math.max(0, Math.round(((totalQ - wrongCount) / totalQ) * 100)) : 100;

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/60 p-6 sm:p-10 text-center">
      <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
        {isLastGroup ? <Trophy size={34} /> : <CheckCircle2 size={34} />}
      </div>

      <Tag color="success" style={{ marginBottom: 12, fontSize: 13, padding: '2px 12px' }}>
        Nhóm {groupIndex + 1} / {totalGroups}
      </Tag>

      <Title level={2} style={{ margin: '0 0 8px 0', color: '#0f172a' }}>
        Hoàn thành luyện tập!
      </Title>

      <Text type="secondary" className="text-base block mb-6">
        Bạn đã hoàn thành <strong>{group.groupTitle}</strong> với độ chính xác{' '}
        <strong className="text-emerald-600">{accuracy}%</strong>.
      </Text>

      {/* Recap words in this group */}
      <div className="bg-slate-50 rounded-xl p-4 mb-7 border border-slate-200/80">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Các từ vừa luyện tập (bấm để nghe lại)
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          {group.items.map((word) => (
            <button
              key={word.id}
              type="button"
              onClick={() => speakText(word.origin, 'en-US')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-indigo-400 hover:shadow-sm transition-all cursor-pointer"
            >
              <Volume2 size={14} className="text-indigo-500" />
              <span className="font-bold text-slate-800">{word.origin}</span>
              <span className="text-slate-400">—</span>
              <span className="text-sm text-slate-600">{word.def}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 2 Primary Choices: Practice Again vs Next Word Group */}
      <Flex justify="center" wrap="wrap" gap="middle" className="mb-4">
        <Button
          size="large"
          icon={<RotateCcw size={17} />}
          onClick={onPracticeAgain}
          className="h-12 px-6 rounded-xl font-semibold flex items-center gap-2"
        >
          Luyện tập lại
        </Button>

        <Button
          type="primary"
          size="large"
          onClick={onNextGroup}
          className="h-12 px-7 rounded-xl font-semibold flex items-center gap-2 shadow-md"
        >
          <span>{isLastGroup ? 'Hoàn thành bài học' : 'Qua nhóm từ kế tiếp'}</span>
          <ArrowRight size={18} />
        </Button>
      </Flex>

      <div>
        <Button
          type="link"
          icon={<BookOpen size={14} />}
          onClick={onReviewWords}
          className="text-slate-500 inline-flex items-center gap-1.5"
        >
          Xem lại định nghĩa nhóm này
        </Button>
      </div>
    </div>
  );
};

export default WordStudyingGroupComplete;
