import React, { useState, useRef, useCallback } from 'react';
import { Images, Video, UploadCloud, Upload, Wand2 } from 'lucide-react';
import { ASSETS } from '../data/assets';

export default function AvatarSetup({ addToast, onAvatarBuilt }) {
  const [uploadMode, setUploadMode] = useState('images');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploadedVideo, setUploadedVideo] = useState(null);
  const [avatarName, setAvatarName] = useState('My Dressing Room Avatar');
  const [recon, setRecon] = useState({ active: false, percent: 0, label: '' });
  const videoRef = useRef(null);

  const processAvatarImages = useCallback((fileList) => {
    const files = Array.from(fileList || []).filter((f) =>
      f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name)
    );
    if (!files.length) {
      addToast('Select JPEG, JPG, PNG, or WebP images.', 'warn');
      return;
    }
    Promise.all(
      files.map(
        (file) =>
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ name: file.name, url: reader.result });
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
      )
    ).then((res) => {
      const valid = res.filter(Boolean);
      if (!valid.length) return;
      setUploadMode('images');
      setUploadedVideo(null);
      setUploadedImages((prev) => [...prev, ...valid]);
      addToast(`Added ${valid.length} photo${valid.length > 1 ? 's' : ''} for avatar creation.`, 'success');
    });
  }, [addToast]);

  const processAvatarVideo = useCallback((file) => {
    if (!file) return;
    const isVid = file.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|ogg)$/i.test(file.name);
    if (!isVid) {
      addToast('Select a valid video file (MP4, MOV, or WebM).', 'warn');
      return;
    }
    try {
      const url = URL.createObjectURL(file);
      setUploadMode('video');
      setUploadedImages([]);
      setUploadedVideo({ url, name: `${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)` });
      addToast(`Loaded 360° video: ${file.name}`, 'success');
    } catch (e) {
      addToast('Could not preview this video format.', 'warn');
    }
  }, [addToast]);

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (!files.length) return;
    const first = files[0];
    if (first.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|ogg)$/i.test(first.name)) {
      processAvatarVideo(first);
    } else {
      processAvatarImages(files);
    }
  };

  const handleBuild = () => {
    const steps = [
      { p: 25, label: 'Extracting angles & reference frames…' },
      { p: 52, label: 'Locking facial likeness (eyes, beard, glasses)…' },
      { p: 78, label: 'Preparing virtual dressing room turnaround…' },
      { p: 100, label: 'Ready to view in Trial Room!' },
    ];
    let i = 0;
    const run = () => {
      setRecon({ active: true, percent: steps[i].p, label: steps[i].label });
      i += 1;
      if (i < steps.length) {
        setTimeout(run, 360);
      } else {
        setTimeout(() => {
          setRecon({ active: false, percent: 0, label: '' });
          onAvatarBuilt(avatarName, uploadedImages.length > 0 || Boolean(uploadedVideo));
        }, 300);
      }
    };
    run();
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 bg-[#151311]/90 border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white">Create Your Own Avatar</h2>
          <p className="text-xs sm:text-sm text-stone-400 mt-1">
            Upload multiple clear photos (front, left, right, back) or a 360° turnaround video to generate your personalized avatar inside the virtual dressing room.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-white/5 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setUploadMode('images')}
            className={`py-2 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              uploadMode === 'images' ? 'bg-amber-600 text-white' : 'text-stone-300 hover:text-white'
            }`}
          >
            <Images className="w-4 h-4" />
            Multiple Images
          </button>
          <button
            onClick={() => setUploadMode('video')}
            className={`py-2 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center justify-center gap-2 ${
              uploadMode === 'video' ? 'bg-amber-600 text-white' : 'text-stone-300 hover:text-white'
            }`}
          >
            <Video className="w-4 h-4" />
            360° Video
          </button>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragOver(true); }}
          onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragOver(true); }}
          onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragOver(false); }}
          onDrop={handleDrop}
          className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors cursor-pointer ${
            isDragOver ? 'border-amber-400 bg-amber-500/15' : 'border-white/15 hover:border-amber-400/60 bg-black/20'
          }`}
        >
          {uploadMode === 'images' ? (
            <input
              key="av-img"
              type="file"
              accept="image/*,.png,.jpg,.jpeg,.webp"
              multiple
              onChange={(e) => { processAvatarImages(e.target.files); e.target.value = ''; }}
              aria-label="Upload multiple photos"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
          ) : (
            <input
              key="av-vid"
              type="file"
              accept="video/*,.mp4,.mov,.webm"
              onChange={(e) => { processAvatarVideo(e.target.files?.[0]); e.target.value = ''; }}
              aria-label="Upload 360 video"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
          )}
          <div className="pointer-events-none">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-300 flex items-center justify-center mx-auto mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <p className="text-sm font-medium text-white">
              {uploadMode === 'images'
                ? 'Drop front, side & back photos here, or click to browse'
                : 'Drop your 360° turnaround video here, or click to browse'}
            </p>
            <p className="text-xs text-stone-400 mt-1">
              {uploadMode === 'images'
                ? 'Accepts JPEG, JPG, PNG, WebP • Good lighting & plain background recommended'
                : 'MP4, MOV, WebM • Slowly turn 360° in front of the camera'}
            </p>
            <span className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-1.5 rounded-lg bg-amber-600/25 border border-amber-400/30 text-xs font-medium text-amber-200">
              <Upload className="w-3.5 h-3.5" />
              {uploadMode === 'images' ? 'Choose Photos' : 'Choose Video'}
            </span>
          </div>
        </div>

        {(uploadedImages.length > 0 || uploadedVideo) && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-300 font-medium">
                {uploadedImages.length > 0 ? `${uploadedImages.length} photo(s) ready` : '360° video ready'}
              </span>
              <button
                onClick={() => { setUploadedImages([]); setUploadedVideo(null); }}
                className="text-rose-400 hover:text-rose-300"
              >
                Clear
              </button>
            </div>

            {uploadedImages.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {uploadedImages.map((img, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-black/40">
                    <img src={img.url} alt={img.name} className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 left-1 right-1 text-[9px] text-center bg-black/65 text-white rounded px-1 py-0.5 truncate">
                      {i === 0 ? 'Primary' : `Angle ${i + 1}`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {uploadedVideo && (
              <div className="rounded-xl overflow-hidden border border-white/10 bg-black">
                <video ref={videoRef} src={uploadedVideo.url} controls playsInline preload="metadata" className="w-full max-h-60 object-contain" />
                <div className="p-2.5 flex items-center justify-between bg-white/5 text-xs text-stone-300">
                  <span className="truncate">{uploadedVideo.name}</span>
                  <button
                    onClick={() => {
                      const v = videoRef.current;
                      if (!v || !v.videoWidth) { addToast('Play/scrub the video briefly first.', 'warn'); return; }
                      const c = document.createElement('canvas');
                      c.width = 512; c.height = 512;
                      const s = Math.min(v.videoWidth, v.videoHeight);
                      c.getContext('2d').drawImage(v, (v.videoWidth - s) / 2, 0, s, s, 0, 0, 512, 512);
                      setUploadedImages([{ name: 'Video Frame', url: c.toDataURL('image/png') }]);
                      addToast('Captured frame from 360° video!', 'success');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium shrink-0"
                  >
                    Capture Frame
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {recon.active && (
          <div className="rounded-xl bg-black/30 border border-white/10 p-4 space-y-2.5">
            <div className="flex justify-between text-xs">
              <span className="text-amber-300 font-medium">{recon.label}</span>
              <span className="text-stone-400 tabular-nums">{recon.percent}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                style={{ width: `${recon.percent}%` }}
              />
            </div>
          </div>
        )}

        <button
          onClick={handleBuild}
          className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-amber-600/20"
        >
          <Wand2 className="w-4 h-4" />
          Build Avatar &amp; Open Trial Room
        </button>
      </div>

      <div className="lg:col-span-5 bg-[#151311]/90 border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Currently Active Avatar</h3>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
          <img src={ASSETS.room_360[0]} alt="Active avatar" className="w-16 h-20 rounded-lg object-cover object-top border border-white/10" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{avatarName}</p>
            <p className="text-xs text-emerald-300 mt-0.5">8-angle 360° room turnaround</p>
            <p className="text-[11px] text-stone-400 mt-1">Generated from your uploaded reference photo</p>
          </div>
        </div>
        <div>
          <label className="block text-xs text-stone-300 mb-1.5">Avatar Profile Name</label>
          <input
            type="text"
            value={avatarName}
            onChange={(e) => setAvatarName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-black/30 border border-white/10 text-sm text-white focus:outline-none focus:border-amber-500"
          />
        </div>
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3.5 text-xs text-amber-200 leading-relaxed">
          <strong className="font-semibold">How backend generation connects:</strong> When running with your{' '}
          <strong>Spring Boot + FastAPI</strong> backend, clicking <em>Build Avatar</em> posts your uploaded images/video to{' '}
          <code className="text-white">POST /api/avatars</code> to generate your new 360° room turnaround automatically.
        </div>
      </div>
    </section>
  );
}
