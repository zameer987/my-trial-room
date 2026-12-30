import React from 'react';
import {
  Link2,
  Sparkles,
  ImagePlus,
  BookmarkPlus,
  Upload,
  Loader2,
  X,
  AlertCircle,
} from 'lucide-react';

export default function Sidebar({
  currentOutfit,
  linkCategory,
  setLinkCategory,
  tuckIn,
  setTuckIn,
  productUrl,
  setProductUrl,
  onTryLink,
  onGarmentUpload,
  onTryOnGarment,
  onClearGarment,
  garmentPreview,
  isTryingOn,
  tryOnError,
  linkQueue,
  onSaveCurrent,
  onOpenAvatarSetup,
}) {
  return (
    <aside className="lg:col-span-5 xl:col-span-4 flex flex-col gap-4">
      {/* Product Link / Photo Try-On */}
      <div className="bg-[#151311]/90 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Link2 className="w-4 h-4 text-amber-400" />
            Try On From Link or Photo
          </h2>
          <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/20">
            AI API
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setLinkCategory('shirt')}
            className={`py-1.5 rounded-lg text-xs font-medium ${
              linkCategory === 'shirt' ? 'bg-amber-600 text-white' : 'text-stone-300'
            }`}
          >
            Shirt / Top
          </button>
          <button
            onClick={() => setLinkCategory('trouser')}
            className={`py-1.5 rounded-lg text-xs font-medium ${
              linkCategory === 'trouser' ? 'bg-amber-600 text-white' : 'text-stone-300'
            }`}
          >
            Trousers / Bottom
          </button>
        </div>

        {linkCategory === 'shirt' && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <span className="text-xs text-stone-300">Fit style</span>
            <div className="flex items-center gap-1 bg-black/30 p-0.5 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setTuckIn(false)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  !tuckIn ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Untucked
              </button>
              <button
                type="button"
                onClick={() => setTuckIn(true)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  tuckIn ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Tucked In
              </button>
            </div>
          </div>
        )}

        <input
          type="url"
          value={productUrl}
          onChange={(e) => setProductUrl(e.target.value)}
          placeholder="https://example.com/navy-linen-shirt"
          className="w-full px-3 py-2.5 rounded-xl bg-black/30 border border-white/10 text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
        />

        <div className="flex items-center gap-2">
          <button
            onClick={onTryLink}
            disabled={isTryingOn}
            className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
          >
            {isTryingOn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Trying On...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Try On Link
              </>
            )}
          </button>
          <label className="relative overflow-hidden cursor-pointer py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-stone-200 text-xs font-medium flex items-center gap-1.5 shrink-0">
            <ImagePlus className="w-4 h-4" />
            <span className="hidden sm:inline">Photo</span>
            <input
              type="file"
              accept="image/*"
              onChange={onGarmentUpload}
              disabled={isTryingOn}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </label>
        </div>

        {garmentPreview && (
          <div className="p-2.5 rounded-xl bg-black/35 border border-amber-500/25 space-y-2.5">
            <div className="flex items-center gap-2.5">
              <img
                src={garmentPreview.url}
                alt={garmentPreview.name}
                className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white truncate">{garmentPreview.name}</p>
                <p className="text-[10px] text-stone-400 capitalize">
                  {garmentPreview.category} image ready to apply
                </p>
              </div>
              <button
                onClick={onClearGarment}
                disabled={isTryingOn}
                title="Remove garment"
                className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 disabled:opacity-50"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={onTryOnGarment}
              disabled={isTryingOn}
              className="w-full py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {isTryingOn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating Try-On (~10s)...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Wear This on Avatar
                </>
              )}
            </button>
          </div>
        )}

        {tryOnError && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-200 text-[11px] leading-relaxed">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{tryOnError}</span>
          </div>
        )}

        {linkQueue.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <p className="text-[10px] uppercase tracking-wider text-stone-500">Queued Try-On Links</p>
            {linkQueue.map((item) => (
              <div
                key={item.id}
                className="text-[11px] px-2.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-100"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{item.host}</span>
                  <span className="text-[10px] uppercase text-amber-300 shrink-0">{item.category}</span>
                </div>
                <p className="text-[10px] text-amber-200/75 mt-0.5 truncate">Previewing: {item.matchedLook}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Currently Wearing Card */}
      <div className="bg-[#151311]/90 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
        <h2 className="text-sm font-semibold text-white">Currently Wearing</h2>
        <div className="space-y-2.5">
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
            <span className="w-9 h-9 rounded-lg border border-white/15 shrink-0" style={{ background: currentOutfit.shirtColor }} />
            <div className="min-w-0">
              <p className="text-[11px] text-stone-400">Top / Shirt</p>
              <p className="text-xs sm:text-sm font-medium text-white truncate">{currentOutfit.shirtName}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
            <span className="w-9 h-9 rounded-lg border border-white/15 shrink-0" style={{ background: currentOutfit.trouserColor }} />
            <div className="min-w-0">
              <p className="text-[11px] text-stone-400">Bottom / Trousers</p>
              <p className="text-xs sm:text-sm font-medium text-white truncate">{currentOutfit.trouserName}</p>
            </div>
          </div>
        </div>

        <button
          onClick={onSaveCurrent}
          className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
        >
          <BookmarkPlus className="w-4 h-4" />
          Save This Look
        </button>

        <button
          onClick={onOpenAvatarSetup}
          className="w-full py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          Create New Avatar (Upload Photos / Video)
        </button>

        <p className="text-[11px] text-stone-400 leading-relaxed">
          Drag and <strong className="text-stone-200">flick</strong> across the room to spin with smooth momentum, tap{' '}
          <strong className="text-stone-200">Auto-Spin</strong>, or use your keyboard{' '}
          <strong className="text-stone-200">← / →</strong> arrow keys.
        </p>
      </div>
    </aside>
  );
}
