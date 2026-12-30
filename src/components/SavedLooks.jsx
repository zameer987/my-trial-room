import React from 'react';
import { Download, Trash2 } from 'lucide-react';

export default function SavedLooks({ savedOutfits, onOpenLook, onDeleteLook, onExportJson }) {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Saved Looks</h2>
          <p className="text-xs sm:text-sm text-stone-400">Your bookmarked dressing-room outfit try-ons.</p>
        </div>
        <button
          onClick={onExportJson}
          className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> Export JSON
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {savedOutfits.map((o) => (
          <div key={o.id} className="bg-[#151311]/90 border border-white/10 rounded-2xl overflow-hidden flex flex-col">
            <div className="aspect-[3/4] max-h-[340px] bg-[#1a1613] overflow-hidden">
              <img src={o.preview} alt={o.title} className="w-full h-full object-cover object-top" />
            </div>
            <div className="p-4 flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white truncate">{o.title}</h3>
                <p className="text-xs text-stone-400 mt-0.5 truncate">{o.shirtName} • {o.trouserName}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/10 text-stone-300">
                    {o.fit} fit
                  </span>
                  <span className="text-[10px] text-stone-500">{o.createdAt}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => onOpenLook(o)}
                  className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium"
                >
                  Open in Room
                </button>
                <button
                  onClick={() => onDeleteLook(o.id)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-stone-400 hover:text-rose-300"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
