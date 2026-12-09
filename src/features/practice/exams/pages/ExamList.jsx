// src/pages/ExamList.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, ClipboardCheck, Filter, Clock, FileText } from 'lucide-react';
import { getAllExams, getExamsByTag } from '@/features/practice/exams/services/examService';
import { getUserHistory } from '@/shared/services/historyService';
import PracticeCard from '@/shared/components/practice/PracticeCard';
import availableTags from '@/shared/data/tags.json';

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
  const [userHistory, setUserHistory] = useState({});
  const [loading, setLoading] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedTag = searchParams.get('tag');
  const navigate = useNavigate();

  // 1. Load user history for completion badges
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const storedUser = JSON.parse(localStorage.getItem('userSession') || '{}');
        if (storedUser?.id) {
          const historyMap = await getUserHistory(storedUser.id);
          setUserHistory(historyMap || {});
        }
      } catch (err) {
        console.error('Failed to load user history in ExamList:', err);
      }
    };
    fetchHistory();
  }, []);

  // 2. Load exam list by selected tag
  useEffect(() => {
    const fetchExams = async () => {
      if (!selectedTag) {
        setData([]);
        return;
      }
      setLoading(true);
      try {
        const res = selectedTag === 'all' ? await getAllExams() : await getExamsByTag(selectedTag);
        const sortedRes = [...(res || [])].sort((a, b) => {
          const timeDiff = getTimestampMs(b) - getTimestampMs(a);
          if (timeDiff !== 0) return timeDiff;
          const textA = a.id || a.title || '';
          const textB = b.id || b.title || '';
          return textA.localeCompare(textB, undefined, { numeric: true, sensitivity: 'base' });
        });
        setData(sortedRes);
      } catch (error) {
        console.error('Error fetching exams:', error);
        setData([]);
      } finally {
        setLoading(false);
      }
    };
    fetchExams();
  }, [selectedTag]);

  return (
    <div className="min-h-screen p-4 sm:p-8 max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="flex flex-col gap-6 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="mt-8 text-3xl sm:text-4xl font-bold text-white drop-shadow-md flex items-center gap-3">
              <ClipboardCheck className="text-amber-300" size={36} />
              Thi
            </h2>
          </div>
        </div>

        {/* Tag Filter Area */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-white/80 mr-2">
            <Filter size={18} />
            <span className="text-sm font-medium">Bậc:</span>
          </div>

          <button
            onClick={() => setSearchParams({ tag: 'all' })}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer ${
              selectedTag === 'all'
                ? 'bg-amber-400 text-black shadow-lg scale-105 font-bold'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Tất cả
          </button>

          {availableTags.map((tag) => (
            <button
              key={tag.id}
              onClick={() => setSearchParams({ tag: tag.id })}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer ${
                selectedTag === tag.id
                  ? 'bg-amber-400 text-black shadow-lg scale-105 font-bold'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {tag.name}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <Loader2 className="w-12 h-12 text-white animate-spin opacity-80" />
        </div>
      ) : !selectedTag ? (
        <div className="flex justify-center items-center h-64 text-white/70 text-lg text-center">
          Hãy chọn bậc ở trên để xem danh sách đề thi.
        </div>
      ) : data.length === 0 ? (
        <div className="bg-white/90 rounded-2xl p-10 text-center max-w-md mx-auto shadow-lg">
          <ClipboardCheck size={40} className="mx-auto text-amber-500 mb-3" />
          <h3 className="text-lg font-bold text-slate-800 mb-1">Chưa có đề thi cho mục này</h3>
          <p className="text-slate-500 text-sm m-0">
            Hãy chọn bậc khác hoặc vào Quản lý Dữ liệu (Admin) để nhập đề thi JSON.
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
                  userProgress={userHistory[item.id]}
                  onClick={() => navigate(`/exam/${item.id}${selectedTag ? `?tag=${selectedTag}` : ''}`)}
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
