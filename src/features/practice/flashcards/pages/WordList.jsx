// src/pages/WordList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Layers, Filter, ChevronLeft, ChevronRight } from 'lucide-react';
import { getFlashcardsByTag } from '@/features/practice/flashcards/services/flashcardService';
import { getUserHistory } from '@/shared/services/historyService';
import PracticeCard from '@/shared/components/practice/PracticeCard';
import availableTags from '@/shared/data/tags.json';
import { safeLocalStorageGet } from '@/shared/utils/storageUtils';

const PAGE_SIZE = 10;

// Remember current page per tag during the session when returning from detail view
const lastPageByTag = {};

const sortFlashcardsNaturally = (list) =>
  [...(list || [])].sort((a, b) => {
    const titleA = String(a?.title || a?.id || '').trim();
    const titleB = String(b?.title || b?.id || '').trim();
    const cmp = titleA.localeCompare(titleB, undefined, { numeric: true, sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return String(a?.id || '').localeCompare(String(b?.id || ''), undefined, { numeric: true, sensitivity: 'base' });
  });

const getPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('...');
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);
  return pages;
};

const WordList = () => {
  const [data, setData] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [userHistory, setUserHistory] = useState({});
  const [loading, setLoading] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTag = searchParams.get('tag');
  const navigate = useNavigate();

  // 1. Tải lịch sử làm bài của User hiện tại
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
        if (storedUser?.id) {
          const historyMap = await getUserHistory(storedUser.id);
          setUserHistory(historyMap || {});
        }
      } catch (err) {
        console.error("Failed to load user history in WordList:", err);
      }
    };
    fetchHistory();
  }, []);

  // 2. Tải danh sách từ vựng theo tag (có dùng cache) để sort tự nhiên chính xác toàn bộ danh sách
  useEffect(() => {
    let cancelled = false;

    const fetchWords = async () => {
      if (!selectedTag) {
        setData([]);
        setCurrentPage(1);
        return;
      }

      setLoading(true);
      try {
        const items = await getFlashcardsByTag(selectedTag);
        if (cancelled) return;

        const sortedRes = sortFlashcardsNaturally(items || []);
        const totalPages = Math.max(1, Math.ceil(sortedRes.length / PAGE_SIZE));
        const restoredPage = Math.min(lastPageByTag[selectedTag] || 1, totalPages);

        setData(sortedRes);
        setCurrentPage(restoredPage);
      } catch (err) {
        console.error('Failed to fetch flashcards in WordList:', err);
        if (!cancelled) {
          setData([]);
          setCurrentPage(1);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchWords();

    return () => {
      cancelled = true;
    };
  }, [selectedTag]);

  const handleSelectTag = (tagId) => {
    if (tagId !== selectedTag) {
      lastPageByTag[tagId] = 1;
      setCurrentPage(1);
    }
    setSearchParams({ tag: tagId });
  };

  const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));

  const paginatedData = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return data.slice(startIndex, startIndex + PAGE_SIZE);
  }, [data, currentPage]);

  const handlePageChange = (page) => {
    const clamped = Math.max(1, Math.min(page, totalPages));
    setCurrentPage(clamped);
    if (selectedTag) {
      lastPageByTag[selectedTag] = clamped;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pageNumbers = getPageNumbers(currentPage, totalPages);

  return (
    <div className="mt-12 min-h-screen p-4 sm:p-8 max-w-7xl mx-auto">
      {/* Header Section */}
      <div className="flex flex-col gap-6 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white drop-shadow-md flex items-center gap-3">
              <Layers className="text-yellow-300" />
              Từ vựng
            </h2>
          </div>
        </div>

        {/* Tag Filter Area */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-white/80 mr-2">
            <Filter size={18} />
            <span className="text-sm font-medium">Filter by:</span>
          </div>
          {availableTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => handleSelectTag(tag.id)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all cursor-pointer border
                ${selectedTag === tag.id
                  ? 'bg-yellow-400 border-yellow-300 text-black shadow-lg scale-105'
                  : 'bg-white/15 border-white/25 text-white hover:bg-white/25'}`}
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
        <div className="flex justify-center items-center h-64 text-white/60 text-lg">
          Please select a tag above to load flashcards.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {paginatedData.length > 0 ? (
              paginatedData.map((item) => (
                <PracticeCard
                  key={item.id}
                  practice={item}
                  userProgress={userHistory[item.id]} // Truyền tiến độ của bài tập
                  onClick={() => navigate(`/flashcard/${item.id}${selectedTag ? `?tag=${selectedTag}` : ''}`)}
                />
              ))
            ) : (
              <div className="col-span-full text-center py-12 text-white/60">
                No flashcards found for this category.
              </div>
            )}
          </div>

          {data.length > 0 && totalPages > 1 && (
            <div className="mt-8 flex flex-col items-center gap-4">
              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium bg-white/15 border border-white/25 text-white hover:bg-white/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                    <span>Trước</span>
                  </button>

                  {pageNumbers.map((page, index) =>
                    page === '...' ? (
                      <span key={`ellipsis-${index}`} className="px-2 text-white/60 select-none">
                        ...
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        onClick={() => handlePageChange(page)}
                        className={`min-w-9 h-9 px-3 rounded-full text-sm font-medium transition-all cursor-pointer border
                          ${currentPage === page
                            ? 'bg-yellow-400 border-yellow-300 text-black font-bold shadow-lg scale-105'
                            : 'bg-white/15 border-white/25 text-white hover:bg-white/25'}`}
                      >
                        {page}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium bg-white/15 border border-white/25 text-white hover:bg-white/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <span>Sau</span>
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default WordList;