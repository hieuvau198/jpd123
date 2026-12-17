// src/pages/WordList.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, ChevronLeft, ChevronRight, RefreshCw, Search, X } from 'lucide-react';
import { Input } from 'antd';
import { getFlashcardCatalog } from '@/features/practice/flashcards/services/flashcardService';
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

const PAGE_SIZE = 12;
const lastPageByFilter = {};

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
  const [dynamicTags, setDynamicTags] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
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

  const filterKey = `${selectedGrade}__${selectedTag}`;

  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const storedUser = JSON.parse(safeLocalStorageGet('userSession', '{}') || '{}');
        const [historyMap, tags] = await Promise.all([
          storedUser?.id ? getUserHistory(storedUser.id) : Promise.resolve({}),
          getTagsByType('flashcard'),
        ]);
        setUserHistory(historyMap || {});
        setDynamicTags(tags || []);
      } catch (err) {
        console.error('Failed to load initial WordList metadata:', err);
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

    const fetchWords = async () => {
      setLoading(true);
      try {
        const allItems = await getFlashcardCatalog();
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
        const totalPages = Math.max(1, Math.ceil(sortedRes.length / PAGE_SIZE));
        const restoredPage = Math.min(lastPageByFilter[filterKey] || 1, totalPages);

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
  }, [selectedGrade, selectedTag, dynamicTags, filterKey]);

  const filteredBySearch = useMemo(() => {
    const q = normalizeText(searchText);
    if (!q) return data;
    return data.filter((item) =>
      normalizeText(`${item.title || ''} ${item.shortTitle || ''}`).includes(q)
    );
  }, [data, searchText]);

  const totalPages = Math.max(1, Math.ceil(filteredBySearch.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = useMemo(() => {
    const startIdx = (safePage - 1) * PAGE_SIZE;
    return filteredBySearch.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredBySearch, safePage]);

  const pageNumbers = useMemo(() => getPageNumbers(safePage, totalPages), [safePage, totalPages]);

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages || page === safePage) return;
    lastPageByFilter[filterKey] = page;
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
        getTagsByType('flashcard', true),
        getFlashcardCatalog(true),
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
      setCurrentPage(1);
    } catch (err) {
      console.error('Failed to refresh flashcards:', err);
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
    <div className="min-h-screen max-w-6xl mx-auto px-3 sm:px-6 pt-16 pb-12">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <h1 className="text-[20px] sm:text-2xl font-bold text-white m-0">Từ vựng</h1>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => {
                if (prev) setSearchText('');
                return !prev;
              });
            }}
            aria-label="Tìm bộ từ vựng"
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
            placeholder="Tìm bộ từ vựng..."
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
                ? 'bg-sky-400 border-sky-300 text-slate-950'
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
                  ? 'bg-sky-400 border-sky-300 text-slate-950'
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
      ) : paginatedData.length === 0 ? (
        <div className="rounded-2xl bg-white/95 p-8 text-center text-slate-500 text-sm shadow-sm mt-1">
          Chưa có bộ từ vựng nào cho mục này.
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
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/flashcard/${item.id}${buildDetailQuery()}`)}
              />
            ))}
          </div>

          {/* Desktop Card Grid */}
          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 mt-2">
            {paginatedData.map((item) => (
              <PracticeCard
                key={item.id}
                practice={item}
                tagLabelMap={tagLabelMap}
                userProgress={userHistory[item.id]}
                onClick={() => navigate(`/flashcard/${item.id}${buildDetailQuery()}`)}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => handlePageChange(safePage - 1)}
                disabled={safePage === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/15 border border-white/25 text-white disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={14} />
                <span>Trước</span>
              </button>

              {pageNumbers.map((page, index) =>
                page === '...' ? (
                  <span key={`ellipsis-${index}`} className="px-1.5 text-white/60 text-xs">
                    ...
                  </span>
                ) : (
                  <button
                    key={page}
                    type="button"
                    onClick={() => handlePageChange(page)}
                    className={`min-w-8 h-8 px-2.5 rounded-full text-xs font-bold cursor-pointer border ${
                      safePage === page
                        ? 'bg-yellow-400 border-yellow-300 text-slate-950'
                        : 'bg-white/15 border-white/25 text-white'
                    }`}
                  >
                    {page}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => handlePageChange(safePage + 1)}
                disabled={safePage === totalPages}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/15 border border-white/25 text-white disabled:opacity-40 cursor-pointer"
              >
                <span>Sau</span>
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default WordList;
