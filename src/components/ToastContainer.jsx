import React from 'react';

export default function ToastContainer({ toasts }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto border rounded-xl px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md ${
            t.type === 'success'
              ? 'border-emerald-500/30 bg-stone-900/95 text-emerald-200'
              : 'border-amber-500/30 bg-stone-900/95 text-stone-100'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
