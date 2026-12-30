import React, { useEffect, useRef } from 'react';
import {
  UserCheck,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Move3d,
} from 'lucide-react';
import { ANGLE_LABELS } from '../data/outfits';

export default function TurntableStage({
  currentOutfit,
  displayAngle,
  setDisplayAngle,
  autoSpin,
  setAutoSpin,
  zoom,
  setZoom,
  focusTop,
  setFocusTop,
  activeTab,
  onNearestFrameChange,
}) {
  const physicsRef = useRef({
    angle: displayAngle,
    targetAngle: null,
    velocity: 0,
    dragging: false,
    lastX: 0,
    lastTime: 0,
    autoSpin,
  });

  useEffect(() => {
    physicsRef.current.autoSpin = autoSpin;
  }, [autoSpin]);

  useEffect(() => {
    physicsRef.current.angle = 0;
    physicsRef.current.targetAngle = null;
    physicsRef.current.velocity = 0;
  }, [currentOutfit.id]);

  useEffect(() => {
    if (!currentOutfit.is360) return undefined;
    let rafId = null;
    let prevTs = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - prevTs) / 1000);
      prevTs = now;
      const p = physicsRef.current;

      if (!p.dragging) {
        if (p.targetAngle !== null) {
          const delta = ((p.targetAngle - p.angle + 540) % 360) - 180;
          if (Math.abs(delta) < 0.15) {
            p.angle = p.targetAngle;
            p.targetAngle = null;
          } else {
            p.angle += delta * Math.min(1, dt * 8.5);
          }
        } else if (p.autoSpin) {
          p.angle += 38 * dt;
          p.velocity = 0;
        } else if (Math.abs(p.velocity) > 0.04) {
          p.angle += p.velocity * dt * 60;
          p.velocity *= Math.pow(0.92, dt * 60);
        } else {
          p.velocity = 0;
        }
      }

      const norm = ((p.angle % 360) + 360) % 360;
      p.angle = norm;
      setDisplayAngle(norm);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [currentOutfit.is360, setDisplayAngle]);

  useEffect(() => {
    const onKey = (e) => {
      if (activeTab !== 'studio' || !currentOutfit.is360) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') {
        setAutoSpin(false);
        physicsRef.current.targetAngle = (physicsRef.current.angle + 45) % 360;
      } else if (e.key === 'ArrowLeft') {
        setAutoSpin(false);
        physicsRef.current.targetAngle = (physicsRef.current.angle - 45 + 360) % 360;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, currentOutfit.is360, setAutoSpin]);

  const frameCount = currentOutfit.frames.length;
  const stepDeg = 360 / Math.max(1, frameCount);
  const exactIndex = currentOutfit.is360 ? displayAngle / stepDeg : 0;
  const frameA = Math.floor(exactIndex) % frameCount;
  const frameB = (frameA + 1) % frameCount;
  const t = currentOutfit.is360 ? exactIndex - Math.floor(exactIndex) : 0;
  const smoothBlend = t * t * (3 - 2 * t);
  const nearestIdx = Math.round(exactIndex) % frameCount;

  useEffect(() => {
    onNearestFrameChange?.(nearestIdx);
  }, [nearestIdx, onNearestFrameChange]);

  const handlePointerDown = (e) => {
    if (!currentOutfit.is360) return;
    setAutoSpin(false);
    physicsRef.current.dragging = true;
    physicsRef.current.targetAngle = null;
    physicsRef.current.velocity = 0;
    physicsRef.current.lastX = e.clientX;
    physicsRef.current.lastTime = performance.now();
  };

  const handlePointerMove = (e) => {
    if (!physicsRef.current.dragging || !currentOutfit.is360) return;
    const now = performance.now();
    const dx = e.clientX - physicsRef.current.lastX;
    const dt = Math.max(1, now - physicsRef.current.lastTime);
    physicsRef.current.lastX = e.clientX;
    physicsRef.current.lastTime = now;
    const deltaDeg = -dx * 0.58;
    physicsRef.current.angle += deltaDeg;
    physicsRef.current.velocity = (deltaDeg / dt) * 16.6;
  };

  const handlePointerUp = () => {
    physicsRef.current.dragging = false;
  };

  const jumpToAngle = (deg) => {
    setAutoSpin(false);
    setFocusTop(false);
    setZoom(1);
    physicsRef.current.velocity = 0;
    physicsRef.current.targetAngle = deg;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#1a1613] shadow-2xl">
        {/* Top Overlay */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <div className="bg-[#12100e]/80 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 flex items-center gap-2 pointer-events-auto">
            <UserCheck className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-medium text-white truncate max-w-[170px] sm:max-w-[260px]">
              {currentOutfit.title}
            </span>
            {currentOutfit.is360 && (
              <>
                <span className="text-stone-600">•</span>
                <span className="text-xs text-amber-300 tabular-nums">{Math.round(displayAngle)}°</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            {currentOutfit.is360 && (
              <button
                onClick={() => {
                  physicsRef.current.targetAngle = null;
                  physicsRef.current.velocity = 0;
                  setAutoSpin((v) => !v);
                }}
                title="Smooth 360° Auto-Spin"
                className={`p-2 rounded-xl border border-white/10 backdrop-blur-md transition-colors ${
                  autoSpin ? 'bg-amber-600 text-white' : 'bg-[#12100e]/80 text-stone-200 hover:text-white'
                }`}
              >
                <RotateCw className={`w-4 h-4 ${autoSpin ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
              title="Zoom In"
              className="p-2 rounded-xl bg-[#12100e]/80 border border-white/10 text-stone-200 hover:text-white backdrop-blur-md"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))));
                if (zoom <= 1.25) setFocusTop(false);
              }}
              title="Zoom Out"
              className="p-2 rounded-xl bg-[#12100e]/80 border border-white/10 text-stone-200 hover:text-white backdrop-blur-md"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => jumpToAngle(0)}
              title="Reset Front"
              className="p-2 rounded-xl bg-[#12100e]/80 border border-white/10 text-stone-200 hover:text-white backdrop-blur-md"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={(e) => {
            e.preventDefault();
            setZoom((z) => Math.max(1, Math.min(2.2, Number((z - e.deltaY * 0.0012).toFixed(2)))));
          }}
          style={{ touchAction: 'none' }}
          className={`relative w-full h-[500px] sm:h-[600px] lg:h-[660px] flex items-center justify-center overflow-hidden select-none bg-[#181411] ${
            currentOutfit.is360 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        >
          <div
            className="relative h-full aspect-[3/4] max-w-full transition-transform duration-200 ease-out"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: focusTop ? '50% 15%' : '50% 45%',
            }}
          >
            <img
              src={currentOutfit.frames[frameA]}
              alt={ANGLE_LABELS[frameA] || 'Front'}
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
            {currentOutfit.is360 && smoothBlend > 0.005 && (
              <img
                src={currentOutfit.frames[frameB]}
                alt={ANGLE_LABELS[frameB] || 'Angle'}
                draggable={false}
                style={{ opacity: smoothBlend }}
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
              />
            )}
          </div>
        </div>

        {/* Bottom Overlay */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="bg-[#12100e]/80 backdrop-blur-md border border-white/10 rounded-xl p-1 flex items-center gap-1 pointer-events-auto">
            {currentOutfit.is360 ? (
              [
                { deg: 0, label: 'Front' },
                { deg: 45, label: '45°' },
                { deg: 90, label: 'Right' },
                { deg: 180, label: 'Back' },
                { deg: 270, label: 'Left' },
              ].map((preset) => (
                <button
                  key={preset.deg}
                  onClick={() => jumpToAngle(preset.deg)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    Math.abs(((displayAngle - preset.deg + 540) % 360) - 180) < 20
                      ? 'bg-amber-600 text-white'
                      : 'text-stone-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {preset.label}
                </button>
              ))
            ) : (
              <span className="px-2.5 py-1 text-[11px] text-stone-300">Front Studio View</span>
            )}
            <button
              onClick={() => { jumpToAngle(0); setFocusTop(true); setZoom(2.15); }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                focusTop && zoom > 1.5 ? 'bg-amber-600 text-white' : 'text-stone-300 hover:text-white hover:bg-white/10'
              }`}
            >
              Face
            </button>
          </div>

          {currentOutfit.is360 && (
            <div className="bg-[#12100e]/80 backdrop-blur-md border border-white/10 rounded-xl px-3 py-1.5 flex items-center gap-2 pointer-events-auto">
              <Move3d className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[11px] text-stone-200 hidden sm:inline">
                {ANGLE_LABELS[nearestIdx]}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Smooth 360° Turntable Slider */}
      {currentOutfit.is360 && (
        <div className="bg-[#151311]/90 border border-white/10 rounded-2xl px-4 py-3 flex items-center gap-3">
          <span className="text-xs font-medium text-stone-300 shrink-0 flex items-center gap-1.5">
            <Move3d className="w-3.5 h-3.5 text-amber-400" />
            Smooth 360°
          </span>
          <input
            type="range"
            min="0"
            max="359"
            value={Math.round(displayAngle)}
            onChange={(e) => {
              setAutoSpin(false);
              physicsRef.current.targetAngle = null;
              physicsRef.current.velocity = 0;
              physicsRef.current.angle = Number(e.target.value);
              setDisplayAngle(Number(e.target.value));
            }}
            className="flex-1 accent-amber-500"
          />
          <span className="text-xs text-amber-300 tabular-nums w-9 text-right">
            {Math.round(displayAngle)}°
          </span>
        </div>
      )}
    </div>
  );
}
