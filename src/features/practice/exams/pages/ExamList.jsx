// src/pages/ExamList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, ClipboardCheck, Filter, Clock, FileText, GraduationCap } from 'lucide-react';
import { getAllExams } from '@/features/practice/exams/services/examService';
import { getUserHistory } from '@/shared/services/historyService';
import {
  getTagsByType,
  itemMatchesDynamicTag,
  itemMatchesGrade,
} from '@/shared/services/tagService';
import { normalizeText } from '@/shared/utils/textUtils';
import PracticeCard from '@/shared/components/practice/PracticeCard';
import gradesData from '@/shared/data/grades.json';
import { safeLocalStorageGet } from '@/shared/utils/storageUtils';

const countQuestions = (exam) => {
  return (exam?.sections || []).reduce((acc, s) => acc + (s.questions?.length || 0), 0);
};

const getTimestampMs = (item) => {
  const raw = item?.createdAt ?? item?.created_at ?? item?.updatedAt;
  if (!raw) return 0;
  if (typeof raw === 'number') return raw;
  if (typeof raw?.toMillis === 'function') return raw.toMillis();
  if (typeof raw?.seconds === 'number') return raw.seconds * 1000;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
};

const ExamList = () => {
  const [data, setData] = useState([]);
  const [dynamicTags, setDynamicTags] = useState([]);
  const [userHistory, setUserHistory] = useState({});
  const [loading, setLoading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedGrade = searchParams.get('grade') || '';
  const selectedTag = searchParams.get('tag') || '';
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
        const allItems = await getAllExams();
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

        const sortedRes = [...filtered].sort((a, b) => {
          const timeDiff = getTimestampMs(b) - getTimestampMs(a);
          if (timeDiff !== 0) return timeDiff;
          const textA = a.id || a.title || '';
          const textB = b.id || b.title || '';
          return textA.localeCompare(textB, undefined, { numeric: true, sensitivity: 'base' });
        });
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
          {data.map((item) => {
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
                      {totalQ} câu • {(item.sections || []).length} phần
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
    </div>
  );
};

export default ExamList;
