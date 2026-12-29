import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Spin, Empty, Tag, message } from 'antd';
import {
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  BookOpen,
  ChevronDown,
  ChevronUp,
  RotateCcw,
} from 'lucide-react';
import {
  getUserMistakes,
  getActiveMistakesList,
  resolveUserMistakes,
} from '@/shared/services/mistakeService';

const MistakeBankPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [mistakesMap, setMistakesMap] = useState({});
  const [filterType, setFilterType] = useState('all'); // 'all' | 'exam' | 'learning'
  const [expandedKey, setExpandedKey] = useState(null);
  const [resolvingKey, setResolvingKey] = useState(null);

  const loadMistakes = useCallback(async () => {
    setLoading(true);
    try {
      const map = await getUserMistakes(null, false);
      setMistakesMap(map || {});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMistakes();
  }, [loadMistakes]);

  const activeList = useMemo(() => getActiveMistakesList(mistakesMap), [mistakesMap]);

  const filteredList = useMemo(() => {
    if (filterType === 'all') return activeList;
    return activeList.filter((m) => m.sourceType === filterType);
  }, [activeList, filterType]);

  // Group by sourceId so students can 1-tap drill all active mistakes of an exam
  const groupedBySource = useMemo(() => {
    const groups = new Map();
    filteredList.forEach((item) => {
      const gKey = `${item.sourceType}::${item.sourceId}`;
      if (!groups.has(gKey)) {
        groups.set(gKey, {
          key: gKey,
          sourceType: item.sourceType,
          sourceId: item.sourceId,
          sourceTitle: item.sourceTitle || item.sourceId,
          items: [],
        });
      }
      groups.get(gKey).items.push(item);
    });
    return Array.from(groups.values());
  }, [filteredList]);

  const handleMarkResolved = async (item) => {
    setResolvingKey(item.key);
    try {
      const updated = await resolveUserMistakes([item.key], { forceResolve: true });
      setMistakesMap(updated);
      message.success('Đã đánh dấu nắm vững câu này');
    } finally {
      setResolvingKey(null);
    }
  };

  const handleDrillExamMistakes = (group) => {
    if (group.sourceType === 'exam') {
      const qIds = group.items.map((it) => it.questionId).filter(Boolean);
      const qs = new URLSearchParams();
      qs.set('practiceWrong', qIds.join(','));
      navigate(`/exam/${encodeURIComponent(group.sourceId)}?${qs.toString()}`);
      return;
    }
    navigate(`/learning/${encodeURIComponent(group.sourceId)}?mode=practice`);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-3.5 pt-16 pb-12">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 cursor-pointer"
        >
          <ArrowLeft size={14} />
          <span>Trang chủ</span>
        </button>

        <span className="text-xs font-bold text-white/90">
          Sổ tay lỗi sai · {activeList.length} câu cần chữa
        </span>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1">
        {[
          { key: 'all', label: `Tất cả (${activeList.length})` },
          {
            key: 'exam',
            label: `Đề thi (${activeList.filter((i) => i.sourceType === 'exam').length})`,
          },
          {
            key: 'learning',
            label: `Bài Học (${activeList.filter((i) => i.sourceType === 'learning').length})`,
          },
        ].map((chip) => {
          const active = filterType === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilterType(chip.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer shrink-0 transition-all ${
                active
                  ? 'bg-white text-indigo-700 border-white shadow-sm'
                  : 'bg-white/15 text-white border-white/25 hover:bg-white/25'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {groupedBySource.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center shadow-md">
          <Empty
            description={
              <span className="text-slate-600">
                Tuyệt vời! Hiện không còn câu sai nào tồn đọng. Các câu làm sai trong đề thi hoặc bài
                học sẽ tự động được gom về đây để bạn ôn sửa.
              </span>
            }
          />
          <Button type="primary" className="mt-4" onClick={() => navigate('/')}>
            Quay về học tiếp
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {groupedBySource.map((group) => (
            <div
              key={group.key}
              className="bg-white rounded-2xl shadow-md overflow-hidden border border-slate-200/80"
            >
              {/* Source Group Header */}
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Tag
                      color={group.sourceType === 'exam' ? 'gold' : 'green'}
                      style={{ margin: 0, fontSize: 11 }}
                    >
                      {group.sourceType === 'exam' ? 'Đề thi' : 'Bài Học'}
                    </Tag>
                    <span className="text-xs font-bold text-rose-600">
                      {group.items.length} câu sai
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate mt-1">
                    {group.sourceTitle}
                  </div>
                </div>

                <Button
                  type="primary"
                  size="small"
                  icon={<Sparkles size={13} />}
                  onClick={() => handleDrillExamMistakes(group)}
                  className="!rounded-lg !font-bold !bg-indigo-600 hover:!bg-indigo-500 !border-none shrink-0"
                >
                  Luyện lại
                </Button>
              </div>

              {/* Flat Divider List of Mistakes */}
              <div className="divide-y divide-slate-100">
                {group.items.map((item) => {
                  const isOpen = expandedKey === item.key;
                  return (
                    <div key={item.key} className="px-4 py-3">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setExpandedKey(isOpen ? null : item.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setExpandedKey(isOpen ? null : item.key);
                          }
                        }}
                        className="flex items-start justify-between gap-2.5 cursor-pointer select-none"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-0.5">
                            {item.questionNumber && (
                              <span className="font-bold text-slate-600">
                                Câu {item.questionNumber}
                              </span>
                            )}
                            {item.sectionTitle && (
                              <span className="truncate">· {item.sectionTitle}</span>
                            )}
                            <span className="text-rose-500 font-semibold">
                              · Sai {item.wrongCount || 1} lần
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-slate-800 leading-snug line-clamp-2">
                            {item.prompt || 'Câu hỏi trong bài'}
                          </div>
                        </div>
                        <span className="text-slate-400 mt-1 shrink-0">
                          {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </span>
                      </div>

                      {isOpen && (
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-col gap-2 text-xs sm:text-sm">
                          {item.userDisplay && (
                            <div className="text-rose-700">
                              <span className="font-semibold">Bạn đã chọn: </span>
                              <span>{item.userDisplay}</span>
                            </div>
                          )}
                          {item.correctDisplay && (
                            <div className="text-emerald-700">
                              <span className="font-semibold">Đáp án đúng: </span>
                              <strong>{item.correctDisplay}</strong>
                            </div>
                          )}
                          {item.explanation && (
                            <div className="p-2.5 rounded-xl bg-indigo-50/70 text-slate-700 whitespace-pre-line text-xs leading-relaxed">
                              <span className="font-bold text-indigo-700 inline-flex items-center gap-1 mb-0.5">
                                <BookOpen size={12} /> Giải thích:
                              </span>
                              <div>{item.explanation}</div>
                            </div>
                          )}
                          <div className="flex justify-end gap-2 pt-1">
                            <Button
                              size="small"
                              loading={resolvingKey === item.key}
                              icon={<CheckCircle2 size={13} />}
                              onClick={() => handleMarkResolved(item)}
                              className="!rounded-lg !text-emerald-700 !border-emerald-300 hover:!bg-emerald-50"
                            >
                              Đã nắm vững
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MistakeBankPage;
