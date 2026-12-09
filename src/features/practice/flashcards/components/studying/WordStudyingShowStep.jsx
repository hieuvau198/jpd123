// src/components/flashcard/studying/WordStudyingShowStep.jsx
import React, { useState } from 'react';
import { Button, Typography, Tag, Flex, Tooltip } from 'antd';
import { Volume2, BookOpen, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { speakText } from '@/shared/utils/speechUtils';

const { Title, Text } = Typography;

const getPosColor = (pos = '') => {
  const lower = pos.toLowerCase();
  if (lower.includes('adj')) return 'purple';
  if (lower.includes('adv')) return 'orange';
  if (lower.includes('n')) return 'blue';
  if (lower.includes('v')) return 'green';
  return 'cyan';
};

const WordStudyingShowStep = ({ group, groupIndex, totalGroups, onStartPractice }) => {
  const [expandedWordIds, setExpandedWordIds] = useState({});

  const toggleExamples = (wordId) => {
    setExpandedWordIds((prev) => ({
      ...prev,
      [wordId]: !prev[wordId],
    }));
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/60 p-5 sm:p-7">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100">
        <div>
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full mb-1.5">
            Bước 1 • Ghi nhớ từ vựng ({groupIndex + 1}/{totalGroups})
          </span>
          <Title level={3} style={{ margin: 0, color: '#1e293b' }}>
            {group.groupTitle}
          </Title>
        </div>
        <Text type="secondary" className="text-sm">
          {group.items.length} từ trong nhóm này
        </Text>
      </div>

      {/* Rows: 1 row per word */}
      <div className="flex flex-col gap-3">
        {group.items.map((word, idx) => {
          const hasSentences = Array.isArray(word.sentences) && word.sentences.length > 0;
          const isExpanded = Boolean(expandedWordIds[word.id]);

          return (
            <div
              key={word.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:bg-white transition-all overflow-hidden"
            >
              {/* Main Row */}
              <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Left: Index + Word + POS + Spell + Def */}
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                    {idx + 1}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="text-xl font-bold text-slate-900 tracking-tight">
                        {word.origin}
                      </span>
                      {word.pos && (
                        <Tag
                          color={getPosColor(word.pos)}
                          style={{ margin: 0, fontWeight: 600, borderRadius: 6 }}
                        >
                          {word.pos}
                        </Tag>
                      )}
                      {word.spell && (
                        <span className="text-sm font-mono text-slate-500">
                          {word.spell}
                        </span>
                      )}
                    </div>

                    <div className="text-base text-slate-700 font-medium leading-snug">
                      {word.def}
                    </div>
                  </div>
                </div>

                {/* Right: Audio + Example Buttons */}
                <Flex align="center" gap="small" className="shrink-0">
                  <Tooltip title="Nghe phát âm">
                    <Button
                      shape="round"
                      icon={<Volume2 size={16} />}
                      onClick={() => speakText(word.origin, 'en-US')}
                      className="flex items-center gap-1.5 border-indigo-200 text-indigo-600 hover:border-indigo-400"
                    >
                      Đọc
                    </Button>
                  </Tooltip>

                  <Button
                    shape="round"
                    type={isExpanded ? 'primary' : 'default'}
                    ghost={isExpanded}
                    disabled={!hasSentences}
                    icon={<BookOpen size={15} />}
                    onClick={() => toggleExamples(word.id)}
                    className="flex items-center gap-1.5"
                  >
                    <span>Ví dụ{hasSentences ? ` (${word.sentences.length})` : ''}</span>
                    {hasSentences && (isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                  </Button>
                </Flex>
              </div>

              {/* Expandable Examples Panel */}
              {hasSentences && isExpanded && (
                <div className="px-4 pb-4 pt-2 bg-indigo-50/50 border-t border-indigo-100">
                  <div className="text-xs font-semibold uppercase tracking-wider text-indigo-500 mb-2">
                    Câu ví dụ
                  </div>
                  <div className="flex flex-col gap-2">
                    {word.sentences.map((sent, sIdx) => (
                      <div
                        key={sIdx}
                        className="flex items-start justify-between gap-3 bg-white rounded-lg p-3 border border-indigo-100/80"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm sm:text-base font-medium text-slate-800">
                            {sent.text}
                          </div>
                          {sent.meaning && (
                            <div className="text-xs sm:text-sm text-slate-500 mt-0.5">
                              {sent.meaning}
                            </div>
                          )}
                        </div>
                        <Tooltip title="Nghe câu ví dụ">
                          <Button
                            size="small"
                            type="text"
                            shape="circle"
                            icon={<Volume2 size={15} className="text-indigo-500" />}
                            onClick={() => speakText(sent.text, 'en-US')}
                          />
                        </Tooltip>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer CTA */}
      <div className="mt-7 flex justify-center">
        <Button
          type="primary"
          size="large"
          onClick={onStartPractice}
          className="h-12 px-8 rounded-xl font-semibold text-base flex items-center gap-2 shadow-md"
        >
          <span>Bắt đầu luyện tập</span>
          <ArrowRight size={18} />
        </Button>
      </div>
    </div>
  );
};

export default WordStudyingShowStep;
