// src/pages/ExamList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Modal, Input } from 'antd';
import {
  Loader2,
  Clock,
  FileText,
  Layers,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
  Search,
  X,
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
import ListPagination, {
  PRACTICE_LIST_PAGE_SIZE,
  STUDENT_ORDERED_GRADES,
} from '@/shared/components/practice/ListPagination';
import gradesData from '@/shared/data/grades.json';
import { safeLocalStorageGet } from '@/shared/utils/storageUtils';

const lastPageByFilter = {};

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
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();

  const defaultGrade = useMemo(() => {
    try {
      const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
      return storedUser?.grade && gradesData.includes(storedUser.grade)
        ? storedUser.grade
        : 'all';
    } catch {
      return 'all';
    }
  }, []);
  const selectedGrade = searchParams.get('grade') || defaultGrade;
  const selectedTag = searchParams.get('tag') || '';
  const selectedGroupId = searchParams.get('group') || '';
  const filterKey = `${selectedGrade}__${selectedTag}`;
  const navigate = useNavigate();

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

  useEffect(() => {
    let cancelled = false;

    const fetchExams = async () => {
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

        setData(sortItemsByTitle(filtered));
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
    setCurrentPage(1);
    setSearchParams({ grade }, { replace: true });
  };

  const handleSelectTag = (tagId) => {
    const nextParams = { grade: selectedGrade };
    if (tagId) nextParams.tag = tagId;
    setCurrentPage(1);
    setSearchParams(nextParams, { replace: true });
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

      let filtered = freshItems || [];
      if (selectedGrade && selectedGrade !== 'all') {
        filtered = filtered.filter((item) => itemMatchesGrade(item, selectedGrade));
      }
      if (selectedTag && selectedTag !== 'all') {
        const tagObj =
          nextTags.find((t) => t.id === selectedTag || t.tagKey === selectedTag) || selectedTag;
        filtered = filtered.filter((item) => itemMatchesDynamicTag(item, tagObj));
      }
      setData(sortItemsByTitle(filtered));
    } catch (error) {
      console.error('Error refreshing exams:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const buildDetailQuery = (groupIdOverride = null) => {
    const qs = new URLSearchParams();
    if (selectedGrade) qs.set('grade', selectedGrade);
    if (selectedTag) qs.set('tag', selectedTag);
    if (groupIdOverride) qs.set('group', groupIdOverride);
    const str = qs.toString();
    return str ? `?${str}` : '';
  };

  const handleOpenGroup = (groupId) => {
    const nextParams = { grade: selectedGrade, group: groupId };
    if (selectedTag) nextParams.tag = selectedTag;
    setSearchParams(nextParams, { replace: true });
  };

  const handleCloseGroup = () => {
    const nextParams = { grade: selectedGrade };
    if (selectedTag) nextParams.tag = selectedTag;
    setSearchParams(nextParams, { replace: true });
  };

  const displayItems = useMemo(() => {
    const q = normalizeText(searchText);
    const source = q
      ? data.filter((item) =>
          normalizeText(`${item.title || ''} ${item.shortTitle || ''} ${item.groupTitle || ''}`).includes(q)
        )
      : data;

    const groupsMap = new Map();
    const result = [];

    source.forEach((item) => {
      const rawGroupId = String(item?.groupId || '').trim();
      if (!rawGroupId) {
        result.push({ kind: 'single', item });
        return;
      }

      if (!groupsMap.has(rawGroupId)) {
        const entry = { kind: 'group', groupId: rawGroupId, items: [] };
        groupsMap.set(rawGroupId, entry);
        result.push(entry);
      }
      groupsMap.get(rawGroupId).items.push(item);
    });

    return result.map((entry) => {
      if (entry.kind !== 'group') return entry;
      const sortedGroupItems = sortItemsByTitle(entry.items);
      const completedCount = sortedGroupItems.filter(
        (it) => userHistory[it.id] !== undefined && userHistory[it.id] !== null
      ).length;
      const tagsSet = new Set();
      sortedGroupItems.forEach((it) => {
        if (Array.isArray(it.tags)) it.tags.forEach((t) => tagsSet.add(t));
      });
      return {
        ...entry,
        items: sortedGroupItems,
        title: deriveGroupTitle(entry.groupId, sortedGroupItems),
        grade: sortedGroupItems.find((it) => it.grade)?.grade || '',
        tags: Array.from(tagsSet),
        completedCount,
      };
    });
  }, [data, searchText, userHistory]);

  const totalPages = Math.max(1, Math.ceil(displayItems.length / PRACTICE_LIST_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const startIdx = (safePage - 1) * PRACTICE_LIST_PAGE_SIZE;
    return displayItems.slice(startIdx, startIdx + PRACTICE_LIST_PAGE_SIZE);
  }, [displayItems, safePage]);

  useEffect(() => {
    const restoredPage = Math.min(lastPageByFilter[filterKey] || 1, totalPages);
    setCurrentPage(restoredPage);
  }, [filterKey, totalPages]);

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === safePage) return;
    lastPageByFilter[filterKey] = page;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeGroup = useMemo(() => {
    if (!selectedGroupId) return null;
    return (
      displayItems.find(
        (entry) => entry.kind === 'group' && entry.groupId === selectedGroupId
      ) || null
    );
  }, [displayItems, selectedGroupId]);

  return (
    <div className="min-h-screen max-w-6xl mx-auto px-3 sm:px-6 pt-16 pb-12">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h1 className="text-[20px] sm:text-2xl font-bold text-white m-0">Đề thi</h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchText('');
                return !prev;
              });
            }}
            aria-label="Tìm đề thi"
            className={`w-9 h-9 rounded-full border backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors ${
              searchOpen || searchText
                ? 'bg-white text-slate-900 border-white'
                : 'bg-white/18 text-white border-white/25'
            }`}
          >
            {searchOpen ? <X size={15} /> : <Search size={15} />}
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Làm mới"
            className="w-9 h-9 rounded-full bg-white/18 text-white border border-white/25 backdrop-blur-md flex items-center justify-center cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Expandable Search */}
      {searchOpen && (
        <div className="mb-2.5">
          <Input
            autoFocus
            allowClear
            size="large"
            prefix={<Search size={15} className="text-slate-400" />}
            placeholder="Tìm đề thi..."
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setCurrentPage(1);
            }}
            style={{ borderRadius: 14 }}
          />
        </div>
      )}

      {/* Horizontal Grade Chips */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-2"
        style={{ scrollbarWidth: 'none' }}
      >
        {STUDENT_ORDERED_GRADES.map((grade) => (
          <button
            key={grade}
            type="button"
            onClick={() => handleSelectGrade(grade)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${
              selectedGrade === grade
                ? 'bg-amber-400 border-amber-300 text-slate-950 shadow-xs'
                : 'bg-white/15 border-white/25 text-white'
            }`}
          >
            {grade}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleSelectGrade('all')}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${
            selectedGrade === 'all'
              ? 'bg-amber-400 border-amber-300 text-slate-950 shadow-xs'
              : 'bg-white/15 border-white/25 text-white'
          }`}
        >
          Tất cả
        </button>
      </div>

      {/* Horizontal Tag Chips */}
      {visibleTags.length > 0 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-3"
          style={{ scrollbarWidth: 'none' }}
        >
          {visibleTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => handleSelectTag(tag.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
                selectedTag === tag.id
                  ? 'bg-amber-300 border-amber-200 text-slate-950'
                  : 'bg-white/12 border-white/20 text-white/90'
              }`}
            >
              {tag.name}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelectTag('')}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
              !selectedTag
                ? 'bg-amber-300 border-amber-200 text-slate-950'
                : 'bg-white/12 border-white/20 text-white/90'
            }`}
          >
            Tất cả chủ đề
          </button>
        </div>
      )}

      {/* List Content */}
      {loading ? (
        <div className="flex justify-center items-center h-52">
          <Loader2 className="w-9 h-9 text-white animate-spin opacity-80" />
        </div>
      ) : paginatedItems.length === 0 ? (
        <div className="rounded-2xl bg-white/95 p-8 text-center text-slate-500 text-sm shadow-sm mt-1">
          Chưa có đề thi nào cho mục này.
        </div>
      ) : (
        <>
          {/* Mobile Flat Full-Row List */}
          <div className="sm:hidden rounded-2xl bg-white shadow-md overflow-hidden divide-y divide-slate-100 mt-1">
            {paginatedItems.map((entry) => {
              if (entry.kind === 'group') {
                return (
                  <PracticeCard
                    key={`group-${entry.groupId}`}
                    variant="row"
                    practice={{
                      id: entry.groupId,
                      title: entry.title,
                      grade: entry.grade,
                      tags: entry.tags,
                    }}
                    metaText={`${entry.items.length} đề · Đã làm ${entry.completedCount}/${entry.items.length}`}
                    tagLabelMap={tagLabelMap}
                    onClick={() => handleOpenGroup(entry.groupId)}
                  />
                );
              }
              const item = entry.item;
              const totalQ = countQuestions(item);
              const metaParts = [];
              if (totalQ > 0) metaParts.push(`${totalQ} câu`);
              if (item.duration_minutes) metaParts.push(`${item.duration_minutes}p`);
              return (
                <PracticeCard
                  key={item.id}
                  variant="row"
                  practice={item}
                  metaText={metaParts.join(' · ') || null}
                  tagLabelMap={tagLabelMap}
                  userProgress={userHistory[item.id]}
                  onClick={() => navigate(`/exam/${item.id}${buildDetailQuery()}`)}
                />
              );
            })}
          </div>

          {/* Desktop Card Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mt-2">
            {paginatedItems.map((entry) => {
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

          <ListPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            activeClassName="bg-amber-400 border-amber-300 text-slate-950"
          />
        </>
      )}

      <Modal
        open={Boolean(activeGroup)}
        onCancel={handleCloseGroup}
        footer={null}
        width={600}
        centered
        destroyOnHidden
        title={
          activeGroup ? (
            <div className="pr-6">
              <div className="flex items-center gap-2 text-base font-bold text-slate-800">
                <Layers size={18} className="text-amber-500 shrink-0" />
                <span className="truncate">{activeGroup.title}</span>
              </div>
              <div className="text-xs font-normal text-slate-500 mt-0.5">
                {activeGroup.items.length} đề · Đã làm {activeGroup.completedCount}/
                {activeGroup.items.length}
              </div>
            </div>
          ) : null
        }
      >
        {activeGroup && (
          <div className="flex flex-col divide-y divide-slate-100 max-h-[65vh] overflow-y-auto -mx-2">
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
                  className="w-full text-left flex items-center justify-between gap-3 px-3 py-3 bg-white active:bg-slate-50 hover:bg-amber-50/40 transition-colors cursor-pointer border-none"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm text-slate-800 leading-snug break-words">
                      {exam.title || exam.shortTitle}
                    </div>
                    <div className="flex items-center gap-2.5 text-xs text-slate-500 mt-0.5">
                      <span>{totalQ} câu</span>
                      {exam.duration_minutes && <span>· {exam.duration_minutes} phút</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isCompleted && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border ${getScoreBadgeClass(
                          score
                        )}`}
                      >
                        <CheckCircle2 size={12} />
                        {score}%
                      </span>
                    )}
                    <ChevronRight size={17} className="text-slate-300" />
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
