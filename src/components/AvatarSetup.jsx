import React, { useState, useRef, useCallback } from 'react';
import { Images, Video, UploadCloud, Upload, Wand2 } from 'lucide-react';
import { UNTUCKED_ASSETS } from '../data/untuckedAssets';

function extractFramesFromVideo(videoUrl, count = 8) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.src = videoUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';

    video.onerror = () => reject(new Error('Could not read video file.'));
    video.onloadedmetadata = async () => {
      const duration = video.duration;
      if (!duration || !Number.isFinite(duration)) {
        reject(new Error('Video duration could not be detected.'));
        return;
      }

      const canvas = document.createElement('canvas');
      const targetW = 600;
      const targetH = 800;
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      const frames = [];

      const seekTo = (time) =>
        new Promise((res) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            res();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = Math.min(Math.max(0, time), Math.max(0, duration - 0.05));
        });

      for (let i = 0; i < count; i += 1) {
        const t = (duration * i) / count;
        await seekTo(t);
        const vw = video.videoWidth || targetW;
        const vh = video.videoHeight || targetH;
        const scale = Math.max(targetW / vw, targetH / vh);
        const sw = vw * scale;
        const sh = vh * scale;
        ctx.fillStyle = '#181411';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(video, (targetW - sw) / 2, (targetH - sh) / 2, sw, sh);
        frames.push(canvas.toDataURL('image/jpeg', 0.82));
      }

      resolve(frames);
    };
  });
}

export default function AvatarSetup({ addToast, onAvatarBuilt }) {
  const [uploadMode, setUploadMode] = useState('images');
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [uploadedVideo, setUploadedVideo] = useState(null);
  const [avatarName, setAvatarName] = useState('My Casual Room Avatar');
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
      addToast(`Added ${valid.length} photo${valid.length > 1 ? 's' : ''} for 360° avatar.`, 'success');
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

  const handleBuild = async () => {
    if (!uploadedVideo && uploadedImages.length === 0) {
      onAvatarBuilt(avatarName, null);
      return;
    }

    try {
      let frames = [];
      let is360 = false;

      if (uploadedVideo) {
        setRecon({ active: true, percent: 25, label: 'Extracting 8 evenly spaced 360° frames from video…' });
        frames = await extractFramesFromVideo(uploadedVideo.url, 8);
        is360 = frames.length >= 2;
        setRecon({ active: true, percent: 85, label: 'Building smooth 360° turntable…' });
      } else if (uploadedImages.length > 0) {
        setRecon({ active: true, percent: 45, label: `Preparing ${uploadedImages.length} uploaded angle(s)…` });
        frames = uploadedImages.map((img) => img.url);
        is360 = frames.length >= 2;
        setRecon({ active: true, percent: 90, label: is360 ? 'Building smooth 360° turntable…' : 'Single photo loaded…' });
      }

      setRecon({ active: true, percent: 100, label: 'Ready to view in Trial Room!' });
      setTimeout(() => {
        setRecon({ active: false, percent: 0, label: '' });
        onAvatarBuilt(avatarName, { frames, is360, source: uploadedVideo ? 'video' : 'images' });
      }, 220);
    } catch (err) {
      setRecon({ active: false, percent: 0, label: '' });
      addToast(err?.message || 'Could not extract frames from upload.', 'warn');
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 bg-[#151311]/90 border border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white">Create Your Own 360° Avatar</h2>
          <p className="text-xs sm:text-sm text-stone-400 mt-1">
            Upload a 360° turnaround video (extracts 8 frames automatically) or multiple angle photos (front, side, back) to build a smooth spinning avatar immediately.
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
                ? 'Upload 2–8 ordered angles (JPEG, PNG, WebP) for smooth 360° blending'
                : 'MP4, MOV, WebM • Automatically extracts 8 evenly spaced angles'}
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
                {uploadedImages.length > 0 ? `${uploadedImages.length} photo(s) ready` : '360° video ready — will extract 8 frames'}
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
                  <span className="text-[11px] text-emerald-300 shrink-0 ml-2">Auto 8-angle extraction</span>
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
          Build 360° Avatar &amp; Open Trial Room
        </button>
      </div>

      <div className="lg:col-span-5 bg-[#151311]/90 border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Currently Active Avatar</h3>
        <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
          <img src={UNTUCKED_ASSETS.room_360[0]} alt="Active avatar" className="w-16 h-20 rounded-lg object-cover object-top border border-white/10" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{avatarName}</p>
            <p className="text-xs text-emerald-300 mt-0.5">8-angle 360° casual room turnaround</p>
            <p className="text-[11px] text-stone-400 mt-1">Uploaded videos &amp; multi-photo sets spin 360° live</p>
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
          <strong className="font-semibold">360° guarantee:</strong> Uploading a <strong>360° video</strong> extracts 8 evenly spaced frames automatically in your browser, and uploading <strong>2+ photos</strong> turns them straight into a smooth cross-faded 360° avatar. A single static photo only has 1 angle locally—synthesizing the other 7 angles requires a multi-view AI backend (<code className="text-white">POST /api/avatars</code>).
        </div>
      </div>
    </section>
  );
}
