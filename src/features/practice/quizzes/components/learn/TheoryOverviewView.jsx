import React, { useState } from 'react';
import {
  BookOpen,
  Play,
  Layers,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import TheoryBlockRenderer from './TheoryBlockRenderer';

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

  const totalQuestions = stages.reduce((sum, s) => sum + (s?.questions?.length || 0), 0);
  const hasProgress = completedStageIds.length > 0 && stages.length > 0;

  return (
    <div className="max-w-5xl mx-auto px-4 py-4 sm:py-6 flex flex-col gap-5">
      {/* Compact utility row (no top navbar) */}
      <div className="flex items-center justify-between gap-2">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              isLightMode
                ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
          >
            <ArrowLeft size={15} />
            <span>Thoát</span>
          </button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-1.5">
          {canFullscreen && onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                isLightMode
                  ? 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  : 'bg-slate-900 border-slate-700 text-cyan-300 hover:border-cyan-400'
              }`}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          )}
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              title={isLightMode ? 'Chuyển sang nền tối' : 'Chuyển sang nền sáng'}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                isLightMode
                  ? 'bg-amber-50 border-amber-300 text-amber-700 hover:bg-amber-100'
                  : 'bg-slate-900 border-cyan-500/40 text-yellow-300 hover:border-cyan-400'
              }`}
            >
              {isLightMode ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          )}
        </div>
      </div>

      {/* Hero Banner */}
      <div
        className={`rounded-2xl border p-6 sm:p-8 shadow-sm ${
          isLightMode
            ? 'bg-gradient-to-br from-white via-indigo-50/40 to-emerald-50/40 border-indigo-100'
            : 'bg-gradient-to-br from-[#0b1336] via-[#0e1742] to-[#081d2c] border-indigo-900/60'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-indigo-600 text-white mb-3">
              <BookOpen size={13} />
              <span>Toàn bộ lý thuyết</span>
            </div>

            <h1
              className={`text-2xl sm:text-3xl font-extrabold leading-tight m-0 ${
                isLightMode ? 'text-slate-900' : 'text-white'
              }`}
            >
              {theory?.title || title}
            </h1>

            {(theory?.subtitle || description) && (
              <p
                className={`mt-2 mb-0 text-sm sm:text-base leading-relaxed ${
                  isLightMode ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                {theory?.subtitle || description}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 mt-4 text-xs sm:text-sm font-semibold">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border ${
                  isLightMode
                    ? 'bg-white border-slate-200 text-slate-700'
                    : 'bg-slate-900/70 border-slate-700 text-slate-200'
                }`}
              >
                <BookOpen size={14} className="text-indigo-500" />
                {sections.length} mục lý thuyết
              </span>
              {stages.length > 0 && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border ${
                    isLightMode
                      ? 'bg-white border-slate-200 text-slate-700'
                      : 'bg-slate-900/70 border-slate-700 text-slate-200'
                  }`}
                >
                  <Layers size={14} className="text-emerald-500" />
                  {stages.length} trạm học ({totalQuestions} câu hỏi)
                </span>
              )}
              {hasProgress && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 size={14} />
                  Đã đạt {completedStageIds.length}/{stages.length} trạm
                </span>
              )}
            </div>
          </div>

          {stages.length > 0 && (
            <div className="shrink-0">
              <button
                type="button"
                onClick={onStartLearn}
                className="w-full md:w-auto px-7 py-3.5 rounded-xl bg-indigo-600 bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white font-bold text-base shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2.5 cursor-pointer border-none"
              >
                <Play size={18} className="fill-current" />
                <span>{hasProgress ? 'Tiếp tục Học' : 'Bắt đầu Học'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Section Filter / Quick Jump Pills */}
      {sections.length > 1 && (
        <div
          className={`p-3 rounded-xl border flex items-center gap-2 overflow-x-auto scrollbar-none ${
            isLightMode
              ? 'bg-white border-slate-200 shadow-2xs'
              : 'bg-[#08102d] border-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={() => setSelectedSectionIdx('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer border ${
              selectedSectionIdx === 'all'
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                : isLightMode
                ? 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
            }`}
          >
            Xem tất cả ({sections.length} mục)
          </button>

          {sections.map((sec, idx) => (
            <button
              key={sec.id || idx}
              type="button"
              onClick={() => setSelectedSectionIdx(idx)}
              className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                selectedSectionIdx === idx
                  ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                  : isLightMode
                  ? 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-700'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-cyan-500/50'
              }`}
            >
              Mục {idx + 1}
            </button>
          ))}
        </div>
      )}

      {/* Theory Sections */}
      {visibleSections.length === 0 ? (
        <div
          className={`rounded-2xl border p-10 text-center ${
            isLightMode
              ? 'bg-white border-slate-200 text-slate-500'
              : 'bg-[#08102d] border-slate-800 text-slate-400'
          }`}
        >
          Bài học này chưa có phần tổng hợp lý thuyết. Bạn có thể bấm bắt đầu học ngay bên trên.
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {visibleSections.map(({ sec, idx }) => (
            <section
              key={sec.id || idx}
              className={`rounded-2xl border p-5 sm:p-7 shadow-xs flex flex-col gap-4 ${
                isLightMode
                  ? 'bg-white border-slate-200'
                  : 'bg-[#08102d] border-slate-800'
              }`}
            >
              <div
                className={`flex items-start gap-3 pb-3 border-b ${
                  isLightMode ? 'border-slate-100' : 'border-slate-800'
                }`}
              >
                <span className="shrink-0 w-9 h-9 rounded-xl bg-indigo-600 text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
                  {idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <h2
                    className={`text-lg sm:text-xl font-extrabold m-0 leading-snug ${
                      isLightMode ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    {sec.title}
                  </h2>
                  {sec.summary && (
                    <p
                      className={`mt-1 mb-0 text-xs sm:text-sm ${
                        isLightMode ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {sec.summary}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-4">
                {(sec.blocks || []).map((block, bIdx) => (
                  <TheoryBlockRenderer key={bIdx} block={block} isLightMode={isLightMode} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Bottom CTA to start guided learning */}
      {stages.length > 0 && (
        <div
          className={`rounded-2xl border p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 ${
            isLightMode
              ? 'bg-indigo-600 bg-gradient-to-r from-indigo-600 to-emerald-600 border-transparent text-white shadow-lg'
              : 'bg-indigo-900 bg-gradient-to-r from-indigo-900 to-emerald-900 border-indigo-500/40 text-white shadow-lg'
          }`}
        >
          <div className="flex items-start gap-3">
            <Sparkles size={26} className="text-yellow-300 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white m-0">
                Sẵn sàng bước vào quá trình học chính?
              </h3>
              <p className="text-sm text-white/85 m-0 mt-1">
                Kiến thức được chia nhỏ thành {stages.length} trạm ngắn gọn kèm câu hỏi áp dụng trực
                tiếp để bạn nắm chắc từng phần.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartLearn}
            className="w-full sm:w-auto shrink-0 px-7 py-3 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 font-extrabold text-base shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <Play size={17} className="fill-current" />
            <span>{hasProgress ? 'Tiếp tục Học' : 'Học ngay'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default TheoryOverviewView;
