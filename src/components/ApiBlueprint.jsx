import React from 'react';
import { Code2 } from 'lucide-react';

export default function ApiBlueprint() {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="bg-[#151311]/90 border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Code2 className="w-5 h-5 text-amber-400" />
          <h2 className="text-base font-semibold text-white">Production Pipeline (React + Spring Boot + FastAPI)</h2>
        </div>
        <ol className="space-y-3 text-xs sm:text-sm text-stone-300 list-decimal list-inside leading-relaxed">
          <li><strong className="text-white">POST /api/avatars</strong> (Spring Boot) — Accepts your photo/360° video, stores it in S3/R2, and saves your avatar profile.</li>
          <li><strong className="text-white">POST /api/garments/extract</strong> (FastAPI) — Scrapes product images from pasted Myntra/Zara/Amazon URLs and isolates the garment cutout.</li>
          <li><strong className="text-white">POST /api/try-on</strong> (FastAPI GPU Worker) — Generates photorealistic multi-angle turnaround frames inside your virtual dressing room using <strong>IDM-VTON / CatVTON / Google Virtual Try-On</strong>.</li>
          <li><strong className="text-white">GET /api/try-on/&#123;jobId&#125;</strong> (Spring Boot) — Polled by React until ready, then mounted into the smooth 60fps 360° turntable.</li>
        </ol>
      </div>

      <div className="bg-[#151311]/90 border border-white/10 rounded-2xl p-5 sm:p-6 space-y-3">
        <h3 className="text-sm font-semibold text-white">Sample Spring Boot Endpoint Contract</h3>
        <pre className="text-[11px] leading-relaxed bg-black/40 border border-white/10 rounded-xl p-4 overflow-x-auto text-amber-200">{`@PostMapping("/api/try-on")
public ResponseEntity<TryOnJobDto> createTryOn(
    @RequestBody TryOnRequest req
) {
    TryOnJob job = tryOnService.submitJob(
        req.avatarId(),
        req.garmentUrl(),
        req.category() // "SHIRT" | "TROUSER"
    );
    return ResponseEntity.accepted().body(TryOnJobDto.from(job));
}`}</pre>
      </div>
    </section>
  );
}
