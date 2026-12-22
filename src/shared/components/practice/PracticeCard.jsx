// src/components/PracticeCard.jsx
import React from 'react';
import { Tag as TagIcon, CheckCircle2, GraduationCap, ChevronRight, BookOpen } from 'lucide-react';
import { normalizeText } from '@/shared/utils/textUtils';

const resolveTagName = (tagValue, tagLabelMap) => {
  if (!tagLabelMap) return tagValue;
  return tagLabelMap[tagValue] || tagLabelMap[normalizeText(tagValue)] || tagValue;
};

const getScoreColor = (pts) => {
  if (pts >= 80) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  if (pts >= 50) return 'text-amber-700 bg-amber-50 border-amber-200';
  return 'text-rose-700 bg-rose-50 border-rose-200';
};

const PracticeCard = ({
  practice,
  onClick,
  userProgress,
  tagLabelMap,
  variant = 'card', // 'card' | 'row'
  metaText = null,
  showSubject = false,
}) => {
  const isCompleted = userProgress !== undefined && userProgress !== null;
  const score = isCompleted ? (userProgress.completion ?? 0) : null;
  const displayTitle = practice.shortTitle || practice.title;
  const displaySubject = showSubject && practice.subject ? practice.subject : '';

  if (variant === 'row') {
    const resolvedTags = (practice.tags || [])
      .slice(0, 2)
      .map((tagId) => resolveTagName(tagId, tagLabelMap))
      .filter(Boolean);
    const hasMetaLine = Boolean(
      practice.grade || displaySubject || resolvedTags.length > 0 || metaText
    );

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onClick(practice)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick(practice);
          }
        }}
        className="w-full px-3.5 py-3 flex items-center gap-3 bg-white active:bg-slate-50 transition-colors cursor-pointer select-none text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-bold text-slate-900 leading-snug line-clamp-2">
            {displayTitle}
          </div>

          {hasMetaLine && (
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 font-medium">
              {practice.grade && (
                <span className="text-indigo-600 font-semibold">{practice.grade}</span>
              )}
              {displaySubject && (
                <span className="text-sky-600 font-semibold">
                  {practice.grade ? '· ' : ''}
                  {displaySubject}
                </span>
              )}
              {metaText && (
                <span>
                  {practice.grade || displaySubject ? '· ' : ''}
                  {metaText}
                </span>
              )}
              {!metaText && resolvedTags.length > 0 && (
                <span className="truncate">
                  {practice.grade || displaySubject ? '· ' : ''}
                  {resolvedTags.join(' · ')}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-1.5">
          {isCompleted && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${getScoreColor(
                score
              )}`}
            >
              <CheckCircle2 size={11} className="stroke-[2.5]" />
              {score}%
            </span>
          )}
          <ChevronRight size={17} className="text-slate-300" />
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onClick(practice)}
      className="group relative bg-white/95 backdrop-blur-sm rounded-xl p-5 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer border border-white/20 h-full flex flex-col justify-between"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-yellow-500 rounded-t-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      <div className="mb-4">
        <div className="flex justify-between items-start gap-2 mb-2">
          <h3 className="font-bold text-gray-800 text-lg leading-tight line-clamp-2 group-hover:text-red-600 transition-colors">
            {displayTitle}
          </h3>

          {isCompleted && (
            <div
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border shrink-0 shadow-sm ${getScoreColor(
                score
              )}`}
            >
              <CheckCircle2 size={13} className="stroke-[2.5]" />
              <span>{score}%</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between items-end mt-auto">
        <div className="flex flex-col gap-3 w-full">
          {(practice.grade || displaySubject || (practice.tags && practice.tags.length > 0)) && (
            <div className="flex flex-wrap gap-1.5 border-t border-gray-100 pt-3 w-full">
              {practice.grade && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold border border-blue-200">
                  <GraduationCap size={10} />
                  {practice.grade}
                </span>
              )}
              {displaySubject && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-semibold border border-sky-200">
                  <BookOpen size={10} />
                  {displaySubject}
                </span>
              )}
              {practice.tags &&
                practice.tags.map((tagId) => (
                  <span
                    key={tagId}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[10px] font-medium border border-gray-200"
                  >
                    <TagIcon size={10} className="opacity-50" />
                    {resolveTagName(tagId, tagLabelMap)}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PracticeCard;