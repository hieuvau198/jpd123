// src/pages/ExamList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Modal } from 'antd';
import {
  Loader2,
  ClipboardCheck,
  Filter,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import { getExamCatalog } from '@/features/practice/exams/services/examService';
import { getUserHistory } from '@/shared/services/historyService';
import {
  getTagsByType,
  itemMatchesDynamicTag,
  itemMatchesGrade,
} from '@/shared/services/tagService';
import { normalizeText, sortItemsByTitle } from '@/shared/utils/textUtils';
import PracticeCard from '@/shared/components/practice/PracticeCard';
import gradesData from '@/shared/data/grades.json';
import { safeLocalStorageGet } from '@/shared/utils/storageUtils';

const countQuestions = (exam) => {
  if (typeof exam?.questionCount === 'number') return exam.questionCount;
  return (exam?.sections || []).reduce((acc, s) => acc + (s.questions?.length || 0), 0);
};

const countSections = (exam) => {
  if (typeof exam?.sectionCount === 'number') return exam.sectionCount;
  return (exam?.sections || []).length;
};

const deriveGroupTitle = (groupId, items) => {
  const explicit = (items || []).find((it) => String(it?.groupTitle || '').trim() !== '')?.groupTitle;
  if (explicit) return String(explicit).trim();

  const firstTitle = String(items?.[0]?.title || '').trim();
  if (firstTitle) {
    const stripped = firstTitle
      .replace(/\s*[-–—:]\s*(?:Đề(?:\s+(?:thi|kiểm\s*tra))?(?:\s+số)?|Test)\s*\d+$/i, '')
      .replace(/\s*\((?:Đề|Test)\s*\d+\)$/i, '')
      .trim();
    if (stripped) return stripped;
    return firstTitle;
  }

  return groupId;
};

const getScoreBadgeClass = (pts) => {
  if (pts >= 80) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  if (pts >= 50) return 'text-amber-700 bg-amber-50 border-amber-200';
  return 'text-rose-700 bg-rose-50 border-rose-200';
};

const ExamList = () => {
  const [data, setData] = useState([]);
  const [dynamicTags, setDynamicTags] = useState([]);
  const [userHistory, setUserHistory] = useState({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedGrade = searchParams.get('grade') || '';
  const selectedTag = searchParams.get('tag') || '';
  const selectedGroupId = searchParams.get('group') || '';
  const navigate = useNavigate();

  // 1. Load user history & dynamic tags for exams
  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
        const [historyMap, tags] = await Promise.all([
          storedUser?.id ? getUserHistory(storedUser.id) : Promise.resolve({}),
          getTagsByType('exam'),
        ]);
        setUserHistory(historyMap || {});
        setDynamicTags(tags || []);
      } catch (err) {
        console.error('Failed to load initial ExamList metadata:', err);
      }
    };
    fetchInitial();
  }, []);

  const visibleTags = useMemo(() => {
    if (!selectedGrade || selectedGrade === 'all') return dynamicTags;
    return dynamicTags.filter((t) => !t.grade || t.grade === selectedGrade);
  }, [dynamicTags, selectedGrade]);

  const tagLabelMap = useMemo(() => {
    const map = {};
    dynamicTags.forEach((t) => {
      if (t.id) map[normalizeText(t.id)] = t.name;
      if (t.tagKey) map[normalizeText(t.tagKey)] = t.name;
    });
    return map;
  }, [dynamicTags]);

  // 2. Load exams filtered by selected grade & dynamic tag
  useEffect(() => {
    let cancelled = false;

    const fetchExams = async () => {
      if (!selectedGrade && !selectedTag) {
        setData([]);
        return;
      }

      setLoading(true);
      try {
        const allItems = await getExamCatalog();
        if (cancelled) return;

        let filtered = allItems || [];
        if (selectedGrade && selectedGrade !== 'all') {
          filtered = filtered.filter((item) => itemMatchesGrade(item, selectedGrade));
        }
        if (selectedTag && selectedTag !== 'all') {
          const tagObj =
            dynamicTags.find((t) => t.id === selectedTag || t.tagKey === selectedTag) ||
            selectedTag;
          filtered = filtered.filter((item) => itemMatchesDynamicTag(item, tagObj));
        }

        const sortedRes = sortItemsByTitle(filtered);
        setData(sortedRes);
      } catch (error) {
        console.error('Error fetching exams:', error);
        if (!cancelled) setData([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchExams();
    return () => {
      cancelled = true;
    };
  }, [selectedGrade, selectedTag, dynamicTags]);

  const handleSelectGrade = (grade) => {
    setSearchParams({ grade });
  };

  const handleSelectTag = (tagId) => {
    const nextParams = {};
    if (selectedGrade) nextParams.grade = selectedGrade;
    if (tagId) nextParams.tag = tagId;
    setSearchParams(nextParams);
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const [freshTags, freshItems] = await Promise.all([
        getTagsByType('exam', true),
        getExamCatalog(true),
      ]);
      const nextTags = freshTags || [];
      setDynamicTags(nextTags);

      if (selectedGrade || selectedTag) {
        let filtered = freshItems || [];
        if (selectedGrade && selectedGrade !== 'all') {
          filtered = filtered.filter((item) => itemMatchesGrade(item, selectedGrade));
        }
        if (selectedTag && selectedTag !== 'all') {
          const tagObj =
            nextTags.find((t) => t.id === selectedTag || t.tagKey === selectedTag) ||
            selectedTag;
          filtered = filtered.filter((item) => itemMatchesDynamicTag(item, tagObj));
        }
        setData(sortItemsByTitle(filtered));
      }
    } catch (error) {
      console.error('Error refreshing exams:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const buildDetailQuery = (groupId = '') => {
    const qs = new URLSearchParams();
    if (selectedGrade) qs.set('grade', selectedGrade);
    if (selectedTag) qs.set('tag', selectedTag);
    if (groupId) qs.set('group', groupId);
    const str = qs.toString();
    return str ? `?${str}` : '';
  };

  const handleOpenGroup = (groupId) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('group', groupId);
    setSearchParams(nextParams);
  };

  const handleCloseGroup = () => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('group');
    setSearchParams(nextParams, { replace: true });
  };

  const displayItems = useMemo(() => {
    const groupsMap = new Map();
    const singles = [];

    (data || []).forEach((item) => {
      const gid = String(item?.groupId || '').trim();
      if (!gid) {
        singles.push({
          kind: 'single',
          id: item.id,
          title: item.title || item.id,
          item,
        });
        return;
      }
      if (!groupsMap.has(gid)) {
        groupsMap.set(gid, []);
      }
      groupsMap.get(gid).push(item);
    });

    const groups = Array.from(groupsMap.entries()).map(([groupId, rawItems]) => {
      const sortedExams = sortItemsByTitle(rawItems);
      const completedCount = sortedExams.filter(
        (ex) => userHistory[ex.id] !== undefined && userHistory[ex.id] !== null
      ).length;
      const mergedTags = Array.from(
        new Set(sortedExams.flatMap((ex) => (Array.isArray(ex.tags) ? ex.tags : [])))
      );
      const grade = sortedExams.find((ex) => ex.grade)?.grade || '';

      return {
        kind: 'group',
        id: groupId,
        groupId,
        title: deriveGroupTitle(groupId, sortedExams),
        grade,
        tags: mergedTags,
        items: sortedExams,
        completedCount,
      };
    });

    return sortItemsByTitle([...singles, ...groups]);
  }, [data, userHistory]);

  const activeGroup = useMemo(() => {
    if (!selectedGroupId) return null;
    return (
      displayItems.find(
        (entry) => entry.kind === 'group' && entry.groupId === selectedGroupId
      ) || null
    );
  }, [displayItems, selectedGroupId]);

  return (
    <div className="min-h-screen p-4 sm:p-8 max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="flex flex-col gap-5 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="mt-8 text-3xl sm:text-4xl font-bold text-white drop-shadow-md flex items-center gap-3">
              <ClipboardCheck className="text-amber-300" size={36} />
              Thi
            </h2>
          </div>
        </div>

        {/* Grade Filter Area */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-white/80 mr-2">
            <GraduationCap size={18} />
            <span className="text-sm font-medium">Khối:</span>
          </div>

          <button
            type="button"
            onClick={() => handleSelectGrade('all')}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer border ${
              selectedGrade === 'all'
                ? 'bg-amber-400 border-amber-300 text-black shadow-lg scale-105 font-bold'
                : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
            }`}
          >
            Tất cả
          </button>

          {gradesData.map((grade) => (
            <button
              key={grade}
              type="button"
              onClick={() => handleSelectGrade(grade)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer border ${
                selectedGrade === grade
                  ? 'bg-amber-400 border-amber-300 text-black shadow-lg scale-105 font-bold'
                  : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
              }`}
            >
              {grade}
            </button>
          ))}

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            title="Làm mới dữ liệu"
            aria-label="Làm mới dữ liệu"
            className="p-2 rounded-full transition-all cursor-pointer border bg-white/10 border-white/20 text-white hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>

        {/* Dynamic Tag Filter Area */}
        {visibleTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-white/80 mr-2">
              <Filter size={16} />
              <span className="text-sm font-medium">Tag:</span>
            </div>
            <button
              type="button"
              onClick={() => handleSelectTag('')}
              className={`px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border ${
                !selectedTag
                  ? 'bg-amber-300 border-amber-200 text-slate-950 shadow-md font-semibold'
                  : 'bg-white/10 border-white/20 text-white/90 hover:bg-white/20'
              }`}
            >
              Tất cả tag
            </button>
            {visibleTags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => handleSelectTag(tag.id)}
                className={`px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border ${
                  selectedTag === tag.id
                    ? 'bg-amber-300 border-amber-200 text-slate-950 shadow-md scale-105 font-semibold'
                    : 'bg-white/10 border-white/20 text-white/90 hover:bg-white/20'
                }`}
              >
                {tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="w-12 h-12 text-white animate-spin opacity-80" />
        </div>
      ) : !selectedGrade && !selectedTag ? (
        <div className="flex justify-center items-center h-64 text-white/70 text-lg text-center">
          Hãy chọn khối lớp ở trên để xem danh sách đề thi.
        </div>
      ) : data.length === 0 ? (
        <div className="bg-white/90 rounded-2xl p-10 text-center max-w-md mx-auto shadow-lg">
          <ClipboardCheck size={40} className="mx-auto text-amber-500 mb-3" />
          <h3 className="text-lg font-bold text-slate-800 mb-1">Chưa có đề thi cho mục này</h3>
          <p className="text-slate-500 text-sm m-0">
            Hãy chọn khối lớp khác hoặc vào Quản lý Dữ liệu (Admin) để nhập đề thi JSON.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {displayItems.map((entry) => {
            if (entry.kind === 'group') {
              return (
                <div key={`group-${entry.groupId}`} className="flex flex-col h-full">
                  <PracticeCard
                    practice={{
                      id: entry.groupId,
                      title: entry.title,
                      grade: entry.grade,
                      tags: entry.tags,
                    }}
                    tagLabelMap={tagLabelMap}
                    onClick={() => handleOpenGroup(entry.groupId)}
                  />
                  <div className="flex items-center justify-between px-3 py-1.5 -mt-2 bg-slate-900/80 text-white/90 text-xs rounded-b-xl backdrop-blur-sm">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Layers size={12} className="text-amber-300" />
                      {entry.items.length} đề thi
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 ${
                        entry.completedCount === entry.items.length && entry.items.length > 0
                          ? 'text-emerald-300 font-semibold'
                          : 'text-sky-200'
                      }`}
                    >
                      <CheckCircle2 size={12} />
                      Đã làm {entry.completedCount}/{entry.items.length}
                    </span>
                  </div>
                </div>
              );
            }

            const item = entry.item;
            const totalQ = countQuestions(item);
            return (
              <div key={item.id} className="flex flex-col h-full">
                <PracticeCard
                  practice={item}
                  tagLabelMap={tagLabelMap}
                  userProgress={userHistory[item.id]}
                  onClick={() => navigate(`/exam/${item.id}${buildDetailQuery()}`)}
                />
                {(totalQ > 0 || item.duration_minutes) && (
                  <div className="flex items-center justify-between px-3 py-1.5 -mt-2 bg-slate-900/75 text-white/90 text-xs rounded-b-xl backdrop-blur-sm">
                    <span className="inline-flex items-center gap-1">
                      <FileText size={12} className="text-amber-300" />
                      {totalQ} câu • {countSections(item)} phần
                    </span>
                    {item.duration_minutes && (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} className="text-sky-300" />
                        {item.duration_minutes} phút
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(activeGroup)}
        onCancel={handleCloseGroup}
        footer={null}
        width={640}
        centered
        destroyOnHidden
        title={
          activeGroup ? (
            <div className="pr-6">
              <div className="flex items-center gap-2 text-lg font-bold text-slate-800">
                <Layers size={20} className="text-amber-500 shrink-0" />
                <span>{activeGroup.title}</span>
              </div>
              <div className="text-xs font-normal text-slate-500 mt-1">
                Chọn đề thi bên dưới để bắt đầu ({activeGroup.items.length} đề • Đã làm{' '}
                {activeGroup.completedCount}/{activeGroup.items.length})
              </div>
            </div>
          ) : null
        }
      >
        {activeGroup && (
          <div className="flex flex-col gap-2.5 max-h-[65vh] overflow-y-auto pt-2 pr-1">
            {activeGroup.items.map((exam) => {
              const totalQ = countQuestions(exam);
              const progress = userHistory[exam.id];
              const isCompleted = progress !== undefined && progress !== null;
              const score = isCompleted ? (progress.completion ?? 0) : null;

              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() =>
                    navigate(`/exam/${exam.id}${buildDetailQuery(activeGroup.groupId)}`)
                  }
                  className="w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white hover:border-amber-400 hover:bg-amber-50/40 transition-all cursor-pointer group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-800 group-hover:text-amber-700 truncate">
                      {exam.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <FileText size={12} className="text-amber-500" />
                        {totalQ} câu • {countSections(exam)} phần
                      </span>
                      {exam.duration_minutes && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} className="text-sky-500" />
                          {exam.duration_minutes} phút
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isCompleted ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${getScoreBadgeClass(
                          score
                        )}`}
                      >
                        <CheckCircle2 size={13} />
                        {score}%
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-500 border border-slate-200">
                        Chưa làm
                      </span>
                    )}
                    <ChevronRight
                      size={18}
                      className="text-slate-400 group-hover:text-amber-600 group-hover:translate-x-0.5 transition-all"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default ExamList;
