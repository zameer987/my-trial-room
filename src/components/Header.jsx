import React from 'react';
import { Shirt, CheckCircle2 } from 'lucide-react';

export default function Header({ activeTab, setActiveTab, savedCount, gender, setGender }) {
  const tabs = [
    { id: 'studio', label: 'Trial Room' },
    { id: 'avatar', label: 'Avatar Setup' },
    { id: 'saved', label: `Saved (${savedCount})` },
    { id: 'backend', label: 'API Blueprint' },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#141210]/85 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
            <Shirt className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold tracking-tight text-white truncate">
              My Trial Room
            </h1>
            <p className="text-[11px] text-stone-400 hidden sm:block">
              Casual Room • Smooth 360° Avatar
            </p>
          </div>
        </div>

        <nav className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10 shrink-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all ${
                activeTab === t.id
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Avatar gender filter"
            className="flex items-center gap-0.5 bg-white/5 p-1 rounded-xl border border-white/10"
          >
            <button
              type="button"
              onClick={() => setGender('male')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                gender === 'male'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Male
            </button>
            <button
              type="button"
              onClick={() => setGender('female')}
              className={`px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                gender === 'female'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-stone-300 hover:text-white hover:bg-white/5'
              }`}
            >
              Female
            </button>
          </div>

          <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            360° Room
          </span>
        </div>
      </div>
    </header>
  );
}
