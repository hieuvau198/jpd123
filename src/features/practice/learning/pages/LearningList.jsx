// src/features/practice/learning/pages/LearningList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, RefreshCw, Search, X } from 'lucide-react';
import { Input } from 'antd';
import { getLearningCatalog } from '@/features/practice/learning/services/learningService';
import {
  clearChemReactionCache,
  getChemReactionCatalog,
} from '@/features/practice/chemistry/reactions/services/chemReactionService';
import { getUserHistory } from '@/shared/services/historyService';
import {
  getTagsByType,
  itemMatchesDynamicTag,
  itemMatchesGrade,
} from '@/shared/services/tagService';
import {
  itemMatchesSubject,
  normalizeSubjectName,
} from '@/shared/services/subjectService';
import { normalizeText, sortItemsByTitle } from '@/shared/utils/textUtils';
import PracticeCard from '@/shared/components/practice/PracticeCard';
import ListPagination, {
  PRACTICE_LIST_PAGE_SIZE,
  STUDENT_ORDERED_GRADES,
} from '@/shared/components/practice/ListPagination';
import gradesData from '@/shared/data/grades.json';
import { safeLocalStorageGet } from '@/shared/utils/storageUtils';

const lastPageByFilter = {};

const mergeLearningCatalogs = (learningItems = [], reactionItems = []) => {
  const seen = new Set();
  const merged = [];

  (learningItems || []).forEach((item) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    merged.push({
      ...item,
      subject: normalizeSubjectName(item.subject, 'quizzes'),
      _source: 'quizzes',
    });
  });

  (reactionItems || []).forEach((item) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    merged.push({
      ...item,
      subject: normalizeSubjectName(item.subject, 'chem_reaction'),
      _source: 'chem_reaction',
    });
  });

  return sortItemsByTitle(merged);
};

const LearningList = () => {
  const [allItems, setAllItems] = useState([]);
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

  const selectedTag = searchParams.get('tag') || '';
  const selectedSubject = searchParams.get('subject') || 'all';
  const gradeParam = searchParams.get('grade');
  // When filtering by topic (Chủ đề), ignore grade filter by default and take all grades.
  const selectedGrade = selectedTag ? 'all' : gradeParam || defaultGrade;
  const filterKey = `${selectedGrade}__${selectedSubject}__${selectedTag}`;
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const fetchAll = async () => {
      setLoading(true);
      try {
        const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
        const [historyMap, tags, learningItems, reactionItems] = await Promise.all([
          storedUser?.id ? getUserHistory(storedUser.id) : Promise.resolve({}),
          getTagsByType('quiz'),
          getLearningCatalog(),
          getChemReactionCatalog(),
        ]);
        if (cancelled) return;
        setUserHistory(historyMap || {});
        setDynamicTags(tags || []);
        setAllItems(mergeLearningCatalogs(learningItems, reactionItems));
      } catch (err) {
        console.error('Failed to load LearningList data:', err);
        if (!cancelled) setAllItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  const tagLabelMap = useMemo(() => {
    const map = {};
    dynamicTags.forEach((t) => {
      if (t.id) map[normalizeText(t.id)] = t.name;
      if (t.tagKey) map[normalizeText(t.tagKey)] = t.name;
    });
    return map;
  }, [dynamicTags]);

  const availableSubjects = useMemo(() => {
    const map = new Map();
    allItems.forEach((item) => {
      const subj = normalizeSubjectName(item.subject, item._source || item.type || '');
      if (!subj) return;
      const key = normalizeText(subj);
      if (!map.has(key)) {
        map.set(key, subj);
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.localeCompare(b, 'vi', { sensitivity: 'base' })
    );
  }, [allItems]);

  const filteredData = useMemo(() => {
    let list = allItems;

    // Topic (Chủ đề) does not filter by grade; Grade only filters when no topic is selected.
    if (selectedTag && selectedTag !== 'all') {
      const tagObj =
        dynamicTags.find((t) => t.id === selectedTag || t.tagKey === selectedTag) || selectedTag;
      list = list.filter((item) => itemMatchesDynamicTag(item, tagObj));
    } else if (selectedGrade && selectedGrade !== 'all') {
      list = list.filter((item) => itemMatchesGrade(item, selectedGrade));
    }

    // Subject (Môn học) can be combined with either Grade or Topic.
    if (selectedSubject && selectedSubject !== 'all') {
      list = list.filter((item) => itemMatchesSubject(item, selectedSubject));
    }

    return list;
  }, [allItems, selectedGrade, selectedSubject, selectedTag, dynamicTags]);

  const displayedData = useMemo(() => {
    const q = normalizeText(searchText);
    if (!q) return filteredData;
    return filteredData.filter((item) =>
      normalizeText(`${item.title || ''} ${item.shortTitle || ''} ${item.subject || ''}`).includes(q)
    );
  }, [filteredData, searchText]);

  const totalPages = Math.max(1, Math.ceil(displayedData.length / PRACTICE_LIST_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = useMemo(() => {
    const startIdx = (safePage - 1) * PRACTICE_LIST_PAGE_SIZE;
    return displayedData.slice(startIdx, startIdx + PRACTICE_LIST_PAGE_SIZE);
  }, [displayedData, safePage]);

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

  const hasSubjectItemsInOtherGrades = useMemo(() => {
    if (displayedData.length > 0 || selectedTag || selectedGrade === 'all' || selectedSubject === 'all') {
      return false;
    }
    return allItems.some((item) => itemMatchesSubject(item, selectedSubject));
  }, [allItems, displayedData.length, selectedTag, selectedGrade, selectedSubject]);

  const updateFilters = ({ grade, subject, tag }) => {
    const nextParams = {};
    if (grade) nextParams.grade = grade;
    if (subject && subject !== 'all') nextParams.subject = subject;
    if (tag) nextParams.tag = tag;
    setCurrentPage(1);
    setSearchParams(nextParams, { replace: true });
  };

  const handleSelectGrade = (grade) => {
    // Selecting a grade clears topic, preserves selected subject.
    updateFilters({
      grade,
      subject: selectedSubject,
      tag: '',
    });
  };

  const handleSelectSubject = (subject) => {
    // Subject combines with either active topic or active grade.
    updateFilters({
      grade: selectedTag ? 'all' : selectedGrade,
      subject,
      tag: selectedTag,
    });
  };

  const handleSelectTag = (tagId) => {
    // Selecting a topic ignores grade (defaults to 'all'), preserves selected subject.
    updateFilters({
      grade: 'all',
      subject: selectedSubject,
      tag: tagId || '',
    });
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      clearChemReactionCache();
      const [freshTags, freshLearnings, freshReactions] = await Promise.all([
        getTagsByType('quiz', true),
        getLearningCatalog(true),
        getChemReactionCatalog(true),
      ]);
      setDynamicTags(freshTags || []);
      setAllItems(mergeLearningCatalogs(freshLearnings, freshReactions));
    } catch (error) {
      console.error('Error refreshing learnings:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const buildDetailQuery = (item) => {
    const qs = new URLSearchParams();
    if (selectedGrade) qs.set('grade', selectedGrade);
    if (selectedSubject && selectedSubject !== 'all') qs.set('subject', selectedSubject);
    if (selectedTag) qs.set('tag', selectedTag);
    if (item?._source === 'chem_reaction' || item?.type === 'chemReaction') {
      qs.set('source', 'chem_reaction');
    }
    const str = qs.toString();
    return str ? `?${str}` : '';
  };

  return (
    <div className="min-h-screen max-w-6xl mx-auto px-3 sm:px-6 pt-16 pb-12">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h1 className="text-[20px] sm:text-2xl font-bold text-white m-0">Bài Học</h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchText('');
                return !prev;
              });
            }}
            aria-label="Tìm bài học"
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
            placeholder="Tìm bài học..."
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
              !selectedTag && selectedGrade === grade
                ? 'bg-yellow-400 border-yellow-300 text-slate-950 shadow-xs'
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
            !selectedTag && selectedGrade === 'all'
              ? 'bg-yellow-400 border-yellow-300 text-slate-950 shadow-xs'
              : 'bg-white/15 border-white/25 text-white'
          }`}
        >
          Tất cả khối
        </button>
      </div>

      {/* Horizontal Subject Chips (combinable with Grade or Topic) */}
      {availableSubjects.length > 0 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-2"
          style={{ scrollbarWidth: 'none' }}
        >
          {availableSubjects.map((subjectName) => (
            <button
              key={subjectName}
              type="button"
              onClick={() => handleSelectSubject(subjectName)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
                normalizeText(selectedSubject) === normalizeText(subjectName)
                  ? 'bg-sky-400 border-sky-300 text-slate-950 shadow-xs'
                  : 'bg-white/12 border-white/20 text-white/90'
              }`}
            >
              {subjectName}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleSelectSubject('all')}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
              selectedSubject === 'all'
                ? 'bg-sky-400 border-sky-300 text-slate-950 shadow-xs'
                : 'bg-white/12 border-white/20 text-white/90'
            }`}
          >
            Tất cả môn
          </button>
        </div>
      )}

      {/* Horizontal Topic Chips (independent of Grade — selecting a topic fetches all grades) */}
      {dynamicTags.length > 0 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-3"
          style={{ scrollbarWidth: 'none' }}
        >
          {dynamicTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => handleSelectTag(tag.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-all ${
                selectedTag === tag.id
                  ? 'bg-emerald-400 border-emerald-300 text-slate-950'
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
                ? 'bg-emerald-400 border-emerald-300 text-slate-950'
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
      ) : paginatedData.length === 0 ? (
        <div className="rounded-2xl bg-white/95 p-8 text-center text-slate-500 text-sm shadow-sm mt-1 flex flex-col items-center gap-3">
          <span>Chưa có bài học nào cho mục này.</span>
          {hasSubjectItemsInOtherGrades && (
            <button
              type="button"
              onClick={() => handleSelectGrade('all')}
              className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-bold border-none cursor-pointer"
            >
              Xem môn {selectedSubject} ở tất cả khối
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Flat Full-Row List */}
          <div className="sm:hidden rounded-2xl bg-white shadow-md overflow-hidden divide-y divide-slate-100 mt-1">
            {paginatedData.map((item) => (
              <PracticeCard
                key={item.id}
                variant="row"
                practice={item}
                showSubject={true}
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/learning/${item.id}${buildDetailQuery(item)}`)}
              />
            ))}
          </div>

          {/* Desktop Card Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mt-2">
            {paginatedData.map((item) => (
              <PracticeCard
                key={item.id}
                practice={item}
                showSubject={true}
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/learning/${item.id}${buildDetailQuery(item)}`)}
              />
            ))}
          </div>

          <ListPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  );
};

export default LearningList;
