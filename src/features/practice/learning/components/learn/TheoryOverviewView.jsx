import React, { useState } from 'react';
import {
  Play,
  ArrowLeft,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import TheoryBlockRenderer from './TheoryBlockRenderer';
import { SubjectToolbarButton } from '@/features/practice/learning/core/SubjectToolbar';

const TheoryOverviewView = ({
  title,
  description,
  theory,
  stages = [],
  completedStageIds = [],
  onStartLearn,
  onBack,
  isLightMode = true,
  onToggleTheme,
  isFullscreen = false,
  canFullscreen = false,
  onToggleFullscreen,
}) => {
  const sections = theory?.sections || [];
  const [selectedSectionIdx, setSelectedSectionIdx] = useState('all');

  const visibleSections =
    selectedSectionIdx === 'all'
      ? sections.map((sec, idx) => ({ sec, idx }))
      : sections[selectedSectionIdx]
      ? [{ sec: sections[selectedSectionIdx], idx: selectedSectionIdx }]
      : [];

  const hasProgress = completedStageIds.length > 0 && stages.length > 0;
  const displayTitle = theory?.title || title || 'Lý thuyết';

  return (
    <div className="w-full min-h-full flex flex-col">
      {/* Sticky Opaque Top Bar */}
      <div
        className={`sticky top-0 z-30 border-b transition-colors ${
          isLightMode
            ? 'bg-white border-slate-200 shadow-xs'
            : 'bg-[#070b24] border-slate-800 shadow-md'
        }`}
      >
        <div className="max-w-4xl mx-auto px-2.5 sm:px-4 h-11 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Quay lại"
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700 active:bg-slate-100'
                    : 'bg-slate-900 border-slate-700 text-slate-200 active:bg-slate-800'
                }`}
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <h1
              className={`text-sm sm:text-base font-extrabold m-0 truncate ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {displayTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <SubjectToolbarButton isLightMode={isLightMode} compact />
            {canFullscreen && onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
                className={`hidden sm:flex w-8 h-8 rounded-lg border items-center justify-center cursor-pointer ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-cyan-300'
                }`}
              >
                {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            )}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                  isLightMode
                    ? 'bg-amber-50 border-amber-300 text-amber-700'
                    : 'bg-slate-900 border-cyan-500/40 text-yellow-300'
                }`}
              >
                {isLightMode ? <Moon size={14} /> : <Sun size={14} />}
              </button>
            )}
            {stages.length > 0 && (
              <button
                type="button"
                onClick={onStartLearn}
                className="hidden sm:inline-flex h-8 px-3 rounded-lg bg-indigo-600 active:bg-indigo-700 text-white border-none text-xs font-bold items-center gap-1 cursor-pointer shadow-xs"
              >
                <Play size={12} className="fill-current" />
                <span>{hasProgress ? 'Học tiếp' : 'Học ngay'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Section Chips */}
        {sections.length > 1 && (
          <div
            className={`max-w-4xl mx-auto px-2.5 sm:px-4 h-9 flex items-center gap-1.5 overflow-x-auto border-t ${
              isLightMode ? 'border-slate-100' : 'border-slate-800/80'
            }`}
            style={{ scrollbarWidth: 'none' }}
          >
            <button
              type="button"
              onClick={() => setSelectedSectionIdx('all')}
              className={`shrink-0 h-6 px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-all ${
                selectedSectionIdx === 'all'
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : isLightMode
                  ? 'bg-slate-100 border-slate-200 text-slate-600'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Tất cả ({sections.length})
            </button>

            {sections.map((sec, idx) => (
              <button
                key={sec.id || idx}
                type="button"
                onClick={() => setSelectedSectionIdx(idx)}
                className={`shrink-0 h-6 px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer transition-all ${
                  selectedSectionIdx === idx
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : isLightMode
                    ? 'bg-slate-100 border-slate-200 text-slate-600'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                Mục {idx + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Theory Content (flat on mobile, clean cards on desktop) */}
      <div className="flex-1 max-w-4xl w-full mx-auto px-0 sm:px-4 py-0 sm:py-4 pb-6 sm:pb-12">
        {visibleSections.length === 0 ? (
          <div
            className={`m-3 sm:m-0 rounded-2xl border p-6 text-center text-sm ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-500'
                : 'bg-[#08102d] border-slate-800 text-slate-400'
            }`}
          >
            Chưa có phần tổng hợp lý thuyết. Bấm <strong>Học ngay</strong> để bắt đầu các trạm học.
          </div>
        ) : (
          <div
            className={`flex flex-col sm:gap-4 divide-y sm:divide-y-0 ${
              isLightMode ? 'divide-slate-200' : 'divide-slate-800'
            }`}
          >
            {visibleSections.map(({ sec, idx }) => (
              <section
                key={sec.id || idx}
                className={`px-3 py-3.5 sm:p-5 sm:rounded-2xl sm:border flex flex-col gap-2.5 sm:gap-3.5 ${
                  isLightMode
                    ? 'bg-white sm:border-slate-200 sm:shadow-xs'
                    : 'bg-[#08102d] sm:border-slate-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  <span className="shrink-0 w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-indigo-600 text-white font-bold text-xs flex items-center justify-center mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h2
                      className={`text-[15px] sm:text-lg font-extrabold m-0 leading-snug ${
                        isLightMode ? 'text-slate-900' : 'text-white'
                      }`}
                    >
                      {sec.title}
                    </h2>
                    {sec.summary && (
                      <p
                        className={`mt-0.5 mb-0 text-xs sm:text-sm ${
                          isLightMode ? 'text-slate-500' : 'text-slate-400'
                        }`}
                      >
                        {sec.summary}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  {(sec.blocks || []).map((block, bIdx) => (
                    <TheoryBlockRenderer key={bIdx} block={block} isLightMode={isLightMode} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Sticky Bottom CTA on Mobile */}
      {stages.length > 0 && (
        <div
          className={`sticky bottom-0 z-20 border-t px-3 py-2 sm:hidden ${
            isLightMode ? 'bg-white border-slate-200' : 'bg-[#070b24] border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={onStartLearn}
            className="w-full h-10 rounded-xl bg-indigo-600 active:bg-indigo-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <Play size={14} className="fill-current" />
            <span>
              {hasProgress
                ? `Tiếp tục học (${completedStageIds.length}/${stages.length} trạm)`
                : `Bắt đầu học (${stages.length} trạm)`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default TheoryOverviewView;
