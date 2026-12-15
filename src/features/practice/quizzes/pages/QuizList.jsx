// src/pages/QuizList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Library, Filter, GraduationCap, RefreshCw } from 'lucide-react';
import { getQuizCatalog } from '@/features/practice/quizzes/services/quizService';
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

const QuizList = () => {
  const [data, setData] = useState([]);
  const [dynamicTags, setDynamicTags] = useState([]);
  const [userHistory, setUserHistory] = useState({});
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedGrade = searchParams.get('grade') || '';
  const selectedTag = searchParams.get('tag') || '';
  const navigate = useNavigate();

  // 1. Load user history & dynamic tags for quizzes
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
        console.error('Failed to load initial QuizList metadata:', err);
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

  // 2. Load quizzes filtered by selected grade & dynamic tag
  useEffect(() => {
    let cancelled = false;

    const fetchQuizzes = async () => {
      if (!selectedGrade && !selectedTag) {
        setData([]);
        return;
      }

      setLoading(true);
      try {
        const allItems = await getQuizCatalog();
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
        console.error('Error fetching quizzes:', error);
        if (!cancelled) setData([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchQuizzes();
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
        getTagsByType('quiz', true),
        getQuizCatalog(true),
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
      console.error('Error refreshing quizzes:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const buildDetailQuery = () => {
    const qs = new URLSearchParams();
    if (selectedGrade) qs.set('grade', selectedGrade);
    if (selectedTag) qs.set('tag', selectedTag);
    const str = qs.toString();
    return str ? `?${str}` : '';
  };

  return (
    <div className="min-h-screen p-4 sm:p-8 max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="flex flex-col gap-5 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="mt-8 text-3xl sm:text-4xl font-bold text-white drop-shadow-md flex items-center gap-3">
              <Library className="text-yellow-300" />
              Bài tập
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
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer border
              ${
                selectedGrade === 'all'
                  ? 'bg-yellow-400 border-yellow-300 text-black shadow-lg scale-105'
                  : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
              }`}
          >
            Tất cả
          </button>
          {gradesData.map((grade) => (
            <button
              key={grade}
              type="button"
              onClick={() => handleSelectGrade(grade)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer border
                ${
                  selectedGrade === grade
                    ? 'bg-yellow-400 border-yellow-300 text-black shadow-lg scale-105'
                    : 'bg-white/15 border-white/25 text-white hover:bg-white/25'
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
            className="p-2 rounded-full transition-all cursor-pointer border bg-white/15 border-white/25 text-white hover:bg-white/25 disabled:opacity-60"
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
              className={`px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border
                ${
                  !selectedTag
                    ? 'bg-emerald-400 border-emerald-300 text-slate-950 shadow-md'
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
                className={`px-3.5 py-1 rounded-full text-xs sm:text-sm font-medium transition-all cursor-pointer border
                  ${
                    selectedTag === tag.id
                      ? 'bg-emerald-400 border-emerald-300 text-slate-950 shadow-md scale-105'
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
          Hãy chọn khối lớp ở trên để xem danh sách bài tập.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {data.length > 0 ? (
            data.map((item) => (
              <PracticeCard
                key={item.id}
                practice={item}
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/practice/${item.id}${buildDetailQuery()}`)}
              />
            ))
          ) : (
            <div className="col-span-full text-center py-12 text-white/60">
              Chưa có bài tập nào cho mục này.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default QuizList;
