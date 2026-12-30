import React from 'react';
import { RotateCw } from 'lucide-react';

export default function OutfitStrip({ outfits, selectedId, onSelect }) {
  const gridCols =
    outfits.length === 1
      ? 'grid-cols-1 sm:grid-cols-2'
      : outfits.length === 2
      ? 'grid-cols-2'
      : 'grid-cols-3';

  return (
    <div className={`grid ${gridCols} gap-3`}>
      {outfits.map((outfit) => {
        const active = outfit.id === selectedId;
        return (
          <button
            key={outfit.id}
            onClick={() => onSelect(outfit)}
            className={`group flex items-center gap-3 p-2.5 rounded-2xl border text-left transition-all ${
              active
                ? 'bg-amber-600/15 border-amber-500/70 ring-1 ring-amber-500/30'
                : 'bg-[#151311]/85 border-white/10 hover:border-white/25'
            }`}
          >
            <img
              src={outfit.frames[0]}
              alt={outfit.title}
              className="w-12 h-16 sm:w-14 sm:h-[74px] rounded-xl object-cover object-top shrink-0 border border-white/10"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{outfit.title}</p>
              <p className="text-[11px] text-stone-400 truncate mt-0.5">{outfit.subtitle}</p>
              {outfit.is360 && (
                <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-medium text-emerald-300">
                  <RotateCw className="w-3 h-3" /> Smooth 360° Room
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
