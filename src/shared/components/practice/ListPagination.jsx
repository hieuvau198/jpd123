import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import gradesData from '@/shared/data/grades.json';

export const PRACTICE_LIST_PAGE_SIZE = 20;

export const STUDENT_ORDERED_GRADES = [...gradesData].sort((a, b) => {
  const numA = parseInt(String(a).match(/\d+/)?.[0] || '', 10);
  const numB = parseInt(String(b).match(/\d+/)?.[0] || '', 10);
  const hasA = !Number.isNaN(numA);
  const hasB = !Number.isNaN(numB);
  if (hasA && hasB) return numB - numA;
  if (hasA) return -1;
  if (hasB) return 1;
  return 0;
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

const ListPagination = ({
  currentPage,
  totalPages,
  onPageChange,
  activeClassName = 'bg-yellow-400 border-yellow-300 text-slate-950',
}) => {
  const pageNumbers = useMemo(
    () => getPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  if (totalPages <= 1) return null;

  return (
    <div className="mt-6 flex items-center justify-center gap-1.5 flex-wrap">
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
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
            onClick={() => onPageChange(page)}
            className={`min-w-8 h-8 px-2.5 rounded-full text-xs font-bold cursor-pointer border ${
              currentPage === page
                ? activeClassName
                : 'bg-white/15 border-white/25 text-white'
            }`}
          >
            {page}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/15 border border-white/25 text-white disabled:opacity-40 cursor-pointer"
      >
        <span>Sau</span>
        <ChevronRight size={14} />
      </button>
    </div>
  );
};

export default ListPagination;
