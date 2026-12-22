// src/features/practice/learning/pages/LearningList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, RefreshCw, Search, X } from 'lucide-react';
import { Input } from 'antd';
import { getLearningCatalog } from '@/features/practice/learning/services/learningService';
import {
  clearChemistryCache,
  getChemistryCatalog,
} from '@/features/practice/chemistry/quiz/services/chemistryService';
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

const mergeLearningCatalogs = (learningItems = [], chemItems = []) => {
  const seen = new Set();
  const merged = [];

  (learningItems || []).forEach((item) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    merged.push({ ...item, _source: 'quizzes' });
  });

  (chemItems || []).forEach((item) => {
    if (!item?.id || seen.has(item.id)) return;
    seen.add(item.id);
    merged.push({ ...item, _source: 'chem_quiz' });
  });

  return merged;
};

const LearningList = () => {
  const [data, setData] = useState([]);
  const [dynamicTags, setDynamicTags] = useState([]);
  const [userHistory, setUserHistory] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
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
  const navigate = useNavigate();

  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
        const [historyMap, tags] = await Promise.all([
          storedUser?.id ? getUserHistory(storedUser.id) : Promise.resolve({}),
          getTagsByType('quiz'),
        ]);
        setUserHistory(historyMap || {});
        setDynamicTags(tags || []);
      } catch (err) {
        console.error('Failed to load initial LearningList metadata:', err);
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

    const fetchLearnings = async () => {
      setLoading(true);
      try {
        const [learningItems, chemItems] = await Promise.all([
          getLearningCatalog(),
          getChemistryCatalog(),
        ]);
        if (cancelled) return;

        let filtered = mergeLearningCatalogs(learningItems, chemItems);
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
        console.error('Error fetching learnings:', error);
        if (!cancelled) setData([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchLearnings();
    return () => {
      cancelled = true;
    };
  }, [selectedGrade, selectedTag, dynamicTags]);

  const displayedData = useMemo(() => {
    const q = normalizeText(searchText);
    if (!q) return data;
    return data.filter((item) =>
      normalizeText(`${item.title || ''} ${item.shortTitle || ''}`).includes(q)
    );
  }, [data, searchText]);

  const handleSelectGrade = (grade) => {
    setSearchParams({ grade }, { replace: true });
  };

  const handleSelectTag = (tagId) => {
    const nextParams = { grade: selectedGrade };
    if (tagId) nextParams.tag = tagId;
    setSearchParams(nextParams, { replace: true });
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      clearChemistryCache();
      const [freshTags, freshLearnings, freshChem] = await Promise.all([
        getTagsByType('quiz', true),
        getLearningCatalog(true),
        getChemistryCatalog(true),
      ]);
      const nextTags = freshTags || [];
      setDynamicTags(nextTags);

      let filtered = mergeLearningCatalogs(freshLearnings, freshChem);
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
      console.error('Error refreshing learnings:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const buildDetailQuery = (item) => {
    const qs = new URLSearchParams();
    if (selectedGrade) qs.set('grade', selectedGrade);
    if (selectedTag) qs.set('tag', selectedTag);
    if (item?._source === 'chem_quiz' || item?.type === 'chemistry') {
      qs.set('source', 'chem_quiz');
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
            onChange={(e) => setSearchText(e.target.value)}
            style={{ borderRadius: 14 }}
          />
        </div>
      )}

      {/* Horizontal Grade Chips */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto pb-2"
        style={{ scrollbarWidth: 'none' }}
      >
        <button
          type="button"
          onClick={() => handleSelectGrade('all')}
          className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${
            selectedGrade === 'all'
              ? 'bg-yellow-400 border-yellow-300 text-slate-950 shadow-xs'
              : 'bg-white/15 border-white/25 text-white'
          }`}
        >
          Tất cả
        </button>
        {gradesData.map((grade) => (
          <button
            key={grade}
            type="button"
            onClick={() => handleSelectGrade(grade)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-all ${
              selectedGrade === grade
                ? 'bg-yellow-400 border-yellow-300 text-slate-950 shadow-xs'
                : 'bg-white/15 border-white/25 text-white'
            }`}
          >
            {grade}
          </button>
        ))}
      </div>

      {/* Horizontal Tag Chips */}
      {visibleTags.length > 0 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-3"
          style={{ scrollbarWidth: 'none' }}
        >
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
          {visibleTags.map((tag) => (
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
        </div>
      )}

      {/* List Content */}
      {loading ? (
        <div className="flex justify-center items-center h-52">
          <Loader2 className="w-9 h-9 text-white animate-spin opacity-80" />
        </div>
      ) : displayedData.length === 0 ? (
        <div className="rounded-2xl bg-white/95 p-8 text-center text-slate-500 text-sm shadow-sm mt-1">
          Chưa có bài học nào cho mục này.
        </div>
      ) : (
        <>
          {/* Mobile Flat Full-Row List */}
          <div className="sm:hidden rounded-2xl bg-white shadow-md overflow-hidden divide-y divide-slate-100 mt-1">
            {displayedData.map((item) => (
              <PracticeCard
                key={item.id}
                variant="row"
                practice={item}
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/learning/${item.id}${buildDetailQuery(item)}`)}
              />
            ))}
          </div>

          {/* Desktop Card Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mt-2">
            {displayedData.map((item) => (
              <PracticeCard
                key={item.id}
                practice={item}
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/learning/${item.id}${buildDetailQuery(item)}`)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default LearningList;
