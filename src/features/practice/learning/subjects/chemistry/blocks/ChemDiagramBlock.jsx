import React from 'react';
import { Image as ImageIcon } from 'lucide-react';
import RichFormattedText from '@/features/practice/learning/core/RichFormattedText';

const ChemDiagramBlock = ({ block, isLightMode = true }) => {
  const hasVisual = Boolean(block.svgCode || block.imageUrl);
  if (!hasVisual) return null;

  return (
    <div
      className={`rounded-xl border p-3 sm:p-4 flex flex-col gap-2.5 ${
        isLightMode
          ? 'bg-white border-slate-200 text-slate-900'
          : 'bg-[#070e29] border-slate-800 text-slate-100'
      }`}
    >
      {block.title && (
        <div
          className={`flex items-center gap-1.5 text-xs sm:text-sm font-extrabold ${
            isLightMode ? 'text-cyan-800' : 'text-cyan-300'
          }`}
        >
          <ImageIcon size={15} />
          <span>
            <RichFormattedText content={block.title} isLightMode={isLightMode} />
          </span>
        </div>
      )}

      <div
        className={`rounded-xl p-2 sm:p-3 flex justify-center overflow-x-auto ${
          isLightMode ? 'bg-slate-50' : 'bg-white/95'
        }`}
      >
        {block.svgCode ? (
          <div
            className="max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: block.svgCode }}
          />
        ) : (
          <img
            src={block.imageUrl}
            alt={block.title || 'Sơ đồ hóa học'}
            className="max-w-full max-h-[360px] object-contain rounded-lg"
            loading="lazy"
          />
        )}
      </div>

      {Array.isArray(block.legend) && block.legend.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {block.legend.map((item, idx) => (
            <span
              key={idx}
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                isLightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-slate-900 border-slate-700 text-slate-200'
              }`}
            >
              {item.color && (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                  style={{ backgroundColor: item.color }}
                />
              )}
              <span>{item.label}</span>
            </span>
          ))}
        </div>
      )}

      {block.caption && (
        <div
          className={`text-xs leading-relaxed text-center ${
            isLightMode ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          <RichFormattedText content={block.caption} isLightMode={isLightMode} />
        </div>
      )}
    </div>
  );
};

export default ChemDiagramBlock;
