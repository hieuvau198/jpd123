// src/components/chem_reaction/ChemReactionListContent.jsx
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Beaker, RefreshCw } from 'lucide-react';
import {
  clearChemReactionCache,
  getChemReactionCatalogByTag,
} from '@/features/practice/chemistry/reactions/services/chemReactionService';
import PracticeCard from '@/shared/components/practice/PracticeCard';
import chemTags from '@/shared/data/chem_tags.json';

const ChemReactionListContent = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  // Change: Remove the default 'all' fallback. It defaults to null.
  const selectedTag = searchParams.get('tag');

  const navigate = useNavigate();
  const availableTags = [...chemTags];

  const fetchReactions = useCallback(async (tag, forceRefresh = false) => {
    if (!tag) {
      setData([]);
      return;
    }

    const res = await getChemReactionCatalogByTag(
      tag === 'all' ? null : tag,
      forceRefresh
    );
    setData(res || []);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!selectedTag) {
        setData([]);
        return;
      }

      setLoading(true);
      try {
        const res = await getChemReactionCatalogByTag(
          selectedTag === 'all' ? null : selectedTag,
          false
        );
        if (!cancelled) setData(res || []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [selectedTag]);

  const handleRefresh = async () => {
    if (refreshing || loading) return;
    setRefreshing(true);
    try {
      clearChemReactionCache();
      await fetchReactions(selectedTag, true);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mt-12 min-h-screen p-4 sm:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col gap-6 mb-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl sm:text-4xl font-bold text-white drop-shadow-md flex items-center gap-2.5 min-w-0">
            <Beaker className="text-orange-400 shrink-0" />
            <span className="truncate">Chemistry Reactions</span>
          </h2>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loading}
            aria-label="Tải lại"
            title="Tải lại danh sách"
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 active:bg-white/30 text-white text-xs sm:text-sm font-medium border border-white/25 backdrop-blur-md transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span>Tải lại</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {availableTags.map((tag) => (
            <button
              key={tag.id}
              onClick={() => setSearchParams({ tag: tag.id }, { replace: true })}
              className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap
                ${selectedTag === tag.id 
                  ? 'bg-orange-400 text-black shadow-lg scale-105' 
                  : 'bg-white/10 text-white hover:bg-white/20'}`}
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
          Please select a category above to load reactions.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {data.length > 0 ? (
            data.map((item) => (
               <PracticeCard 
                 key={item.id}
                 practice={item} 
                 onClick={() => navigate(`/chem-reaction/${item.id}?tag=${selectedTag}`)} 
               />
            ))
          ) : (
            <div className="col-span-full text-center py-12 text-white/60">
              No chemistry reactions found for this category.
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ChemReactionListContent;