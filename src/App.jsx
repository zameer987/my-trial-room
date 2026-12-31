import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { OUTFIT_PRESETS, resolveOutfitForTuck, loadSavedOutfits } from './data/outfits';
import { requestVirtualTryOn } from './services/tryOnApi';
import Header from './components/Header';
import TurntableStage from './components/TurntableStage';
import OutfitStrip from './components/OutfitStrip';
import Sidebar from './components/Sidebar';
import AvatarSetup from './components/AvatarSetup';
import SavedLooks from './components/SavedLooks';
import ApiBlueprint from './components/ApiBlueprint';
import ToastContainer from './components/ToastContainer';

export default function App() {
  const [activeTab, setActiveTab] = useState('studio');
  const [gender, setGender] = useState('male');
  const [customOutfits, setCustomOutfits] = useState([]);
  const [selectedOutfitId, setSelectedOutfitId] = useState(OUTFIT_PRESETS[0].id);

  const [displayAngle, setDisplayAngle] = useState(0);
  const [nearestFrameIdx, setNearestFrameIdx] = useState(0);
  const [autoSpin, setAutoSpin] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [focusTop, setFocusTop] = useState(false);

  const [linkCategory, setLinkCategory] = useState('shirt');
  const [tuckIn, setTuckIn] = useState(false);
  const [productUrl, setProductUrl] = useState('');
  const [linkQueue, setLinkQueue] = useState([]);
  const [garmentPreview, setGarmentPreview] = useState(null);
  const [isTryingOn, setIsTryingOn] = useState(false);
  const [tryOnError, setTryOnError] = useState('');
  const [savedOutfits, setSavedOutfits] = useState(loadSavedOutfits);
  const [toasts, setToasts] = useState([]);

  const allOutfits = useMemo(
    () =>
      [...customOutfits, ...OUTFIT_PRESETS]
        .filter((o) => (o.gender || 'male') === gender)
        .map((o) => resolveOutfitForTuck(o, tuckIn)),
    [customOutfits, gender, tuckIn]
  );

  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3800);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('my_trial_room_luxury_saved', JSON.stringify(savedOutfits));
    } catch (e) {
      // ignore storage errors
    }
  }, [savedOutfits]);

  const currentOutfit = allOutfits.find((o) => o.id === selectedOutfitId) || allOutfits[0];

  const handleChangeGender = (nextGender) => {
    if (nextGender === gender) return;
    setGender(nextGender);
    const firstForGender =
      customOutfits.find((o) => (o.gender || 'male') === nextGender) ||
      OUTFIT_PRESETS.find((o) => (o.gender || 'male') === nextGender);
    if (firstForGender) {
      setSelectedOutfitId(firstForGender.id);
    }
    setDisplayAngle(0);
    setAutoSpin(false);
    setFocusTop(false);
    setZoom(1);
    setTryOnError('');
    addToast(
      nextGender === 'female'
        ? 'Switched to Female 360° avatar (default sage green dress)'
        : 'Switched to Male 360° avatar',
      'info'
    );
  };

  const handleToggleTuckIn = (nextTuckIn) => {
    setTuckIn(nextTuckIn);
    setDisplayAngle(0);
    setAutoSpin(false);
    addToast(
      nextTuckIn
        ? 'Switched to Tucked In style'
        : 'Switched to Untucked style',
      'info'
    );
  };

  const handleSelectOutfit = (outfit) => {
    setSelectedOutfitId(outfit.id);
    setDisplayAngle(0);
    setAutoSpin(false);
    setFocusTop(false);
    setZoom(1);
    addToast(
      outfit.is360
        ? `${outfit.title} — drag, flick, or use arrow keys to spin 360°`
        : `${outfit.title} (${outfit.subtitle || 'preview'})`,
      'success'
    );
  };

  const handleTryLink = async () => {
    const url = productUrl.trim();
    if (!url) {
      addToast('Paste a shirt or trouser image URL first.', 'warn');
      return;
    }

    let host = 'image link';
    try { host = new URL(url).hostname.replace('www.', ''); } catch (e) {}

    let label = host;
    try {
      const seg = new URL(url).pathname.split('/').filter(Boolean).pop() || host;
      label = seg.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 32);
    } catch (e) {}

    setGarmentPreview({ name: label, url, category: linkCategory });
    setLinkQueue((prev) => [{ id: `req-${Date.now()}`, url, host, category: linkCategory, matchedLook: 'Sending to AI Try-On...' }, ...prev].slice(0, 5));
    setIsTryingOn(true);
    setTryOnError('');
    addToast(`Sending image from ${host} to free AI try-on...`, 'info');

    try {
      const baseFrame = currentOutfit.frames[nearestFrameIdx] || currentOutfit.frames[0];
      const result = await requestVirtualTryOn({
        modelImage: baseFrame,
        garmentImage: url,
        category: linkCategory,
        garmentName: label,
        tuckIn,
      });

      const newOutfit = {
        id: `tryon-${Date.now()}`,
        gender,
        title: `Try-On: ${label}`,
        subtitle: `AI Generated • ${linkCategory === 'trouser' ? 'Bottom' : tuckIn ? 'Top (Tucked In)' : 'Top (Untucked)'}`,
        badge: 'AI Try-On',
        is360: false,
        shirtName: linkCategory === 'shirt' ? label : currentOutfit.shirtName,
        shirtColor: currentOutfit.shirtColor,
        trouserName: linkCategory === 'trouser' ? label : currentOutfit.trouserName,
        trouserColor: currentOutfit.trouserColor,
        fit: currentOutfit.fit,
        frames: [result.imageUrl],
      };

      setCustomOutfits((prev) => [newOutfit, ...prev]);
      setSelectedOutfitId(newOutfit.id);
      setDisplayAngle(0);
      setAutoSpin(false);
      setFocusTop(false);
      setZoom(1);
      setProductUrl('');
      setLinkQueue((prev) =>
        prev.map((item, idx) => (idx === 0 ? { ...item, matchedLook: newOutfit.title } : item))
      );
      addToast(`Avatar is now wearing "${label}"!`, 'success');
    } catch (err) {
      const message = err?.message || 'Virtual try-on failed.';
      setTryOnError(message);
      setLinkQueue((prev) =>
        prev.map((item, idx) => (idx === 0 ? { ...item, matchedLook: 'Failed — check backend' } : item))
      );
      addToast(message, 'warn');
    } finally {
      setIsTryingOn(false);
    }
  };

  const handleGarmentUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setGarmentPreview({ name: file.name, url: reader.result, category: linkCategory });
      setTryOnError('');
      addToast(`Loaded ${file.name}. Click "Wear This on Avatar" to generate try-on.`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleTryOnGarment = async () => {
    if (!garmentPreview) {
      addToast('Upload a shirt or trouser image first.', 'warn');
      return;
    }

    setIsTryingOn(true);
    setTryOnError('');
    addToast('Sending garment and avatar frame to Spring Boot try-on API...', 'info');

    try {
      const baseFrame = currentOutfit.frames[nearestFrameIdx] || currentOutfit.frames[0];
      const result = await requestVirtualTryOn({
        modelImage: baseFrame,
        garmentImage: garmentPreview.url,
        category: garmentPreview.category,
        garmentName: garmentPreview.name,
        tuckIn,
      });

      const cleanName = garmentPreview.name.replace(/\.[^/.]+$/, '');
      const newOutfit = {
        id: `tryon-${Date.now()}`,
        gender,
        title: `Try-On: ${cleanName}`,
        subtitle: `AI Generated • ${garmentPreview.category === 'trouser' ? 'Bottom' : tuckIn ? 'Top (Tucked In)' : 'Top (Untucked)'}`,
        badge: 'AI Try-On',
        is360: false,
        shirtName: garmentPreview.category === 'shirt' ? cleanName : currentOutfit.shirtName,
        shirtColor: currentOutfit.shirtColor,
        trouserName: garmentPreview.category === 'trouser' ? cleanName : currentOutfit.trouserName,
        trouserColor: currentOutfit.trouserColor,
        fit: currentOutfit.fit,
        frames: [result.imageUrl],
      };

      setCustomOutfits((prev) => [newOutfit, ...prev]);
      setSelectedOutfitId(newOutfit.id);
      setDisplayAngle(0);
      setAutoSpin(false);
      setFocusTop(false);
      setZoom(1);
      addToast(`Avatar is now wearing "${cleanName}"!`, 'success');
    } catch (err) {
      const message = err?.message || 'Virtual try-on failed.';
      setTryOnError(message);
      addToast(message, 'warn');
    } finally {
      setIsTryingOn(false);
    }
  };

  const handleClearGarment = () => {
    setGarmentPreview(null);
    setTryOnError('');
  };

  const handleSaveCurrent = () => {
    const dateLabel = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    setSavedOutfits((prev) => [
      {
        id: `saved-${Date.now()}`,
        gender,
        title: currentOutfit.title,
        shirtName: currentOutfit.shirtName,
        shirtColor: currentOutfit.shirtColor,
        trouserName: currentOutfit.trouserName,
        trouserColor: currentOutfit.trouserColor,
        fit: currentOutfit.fit,
        preview: currentOutfit.frames[nearestFrameIdx] || currentOutfit.frames[0],
        sourceUrl: linkQueue[0]?.url || '',
        createdAt: dateLabel,
      },
      ...prev,
    ]);
    addToast(`Saved "${currentOutfit.title}"`, 'success');
  };

  const handleExportJson = () => {
    const payload = savedOutfits.map(({ preview, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'my-trial-room-looks.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    addToast('Exported saved looks JSON', 'success');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0d0c0b] text-stone-100 font-sans">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        savedCount={savedOutfits.length}
        gender={gender}
        setGender={handleChangeGender}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 sm:py-6">
        {activeTab === 'studio' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3">
              <TurntableStage
                currentOutfit={currentOutfit}
                displayAngle={displayAngle}
                setDisplayAngle={setDisplayAngle}
                autoSpin={autoSpin}
                setAutoSpin={setAutoSpin}
                zoom={zoom}
                setZoom={setZoom}
                focusTop={focusTop}
                setFocusTop={setFocusTop}
                activeTab={activeTab}
                onNearestFrameChange={setNearestFrameIdx}
              />
              <OutfitStrip
                outfits={allOutfits}
                selectedId={currentOutfit.id}
                onSelect={handleSelectOutfit}
              />
            </div>

            <Sidebar
              currentOutfit={currentOutfit}
              linkCategory={linkCategory}
              setLinkCategory={setLinkCategory}
              tuckIn={tuckIn}
              setTuckIn={handleToggleTuckIn}
              productUrl={productUrl}
              setProductUrl={setProductUrl}
              onTryLink={handleTryLink}
              onGarmentUpload={handleGarmentUpload}
              onTryOnGarment={handleTryOnGarment}
              onClearGarment={handleClearGarment}
              garmentPreview={garmentPreview}
              isTryingOn={isTryingOn}
              tryOnError={tryOnError}
              linkQueue={linkQueue}
              onSaveCurrent={handleSaveCurrent}
              onOpenAvatarSetup={() => setActiveTab('avatar')}
            />
          </section>
        )}

        {activeTab === 'avatar' && (
          <AvatarSetup
            addToast={addToast}
            onAvatarBuilt={(name, built) => {
              if (built?.frames?.length) {
                const newAvatar = {
                  id: `avatar-${Date.now()}`,
                  gender,
                  title: name || 'Custom Avatar',
                  subtitle: built.is360
                    ? `360° from ${built.source} (${built.frames.length} angles)`
                    : 'Single photo (add 2+ angles or a video for 360°)',
                  shirtName: 'Uploaded Avatar Outfit',
                  shirtColor: '#6b7280',
                  trouserName: 'Uploaded Avatar Bottom',
                  trouserColor: '#374151',
                  fit: 'Natural',
                  is360: built.is360,
                  frames: built.frames,
                };
                setCustomOutfits((prev) => [newAvatar, ...prev]);
                setSelectedOutfitId(newAvatar.id);
                setDisplayAngle(0);
                setAutoSpin(false);
                setFocusTop(false);
                setZoom(1);
                setActiveTab('studio');
                addToast(
                  built.is360
                    ? `"${newAvatar.title}" is live with smooth ${built.frames.length}-angle 360° rotation!`
                    : `"${newAvatar.title}" loaded. Upload 2+ angles or a 360° video for rotation.`,
                  built.is360 ? 'success' : 'info'
                );
                return;
              }
              setActiveTab('studio');
              addToast('Viewing your active 360° casual room avatar.', 'success');
            }}
          />
        )}

        {activeTab === 'saved' && (
          <SavedLooks
            savedOutfits={savedOutfits}
            onOpenLook={(o) => {
              const targetGender = o.gender || 'male';
              if (targetGender !== gender) setGender(targetGender);
              const match =
                [...customOutfits, ...OUTFIT_PRESETS].find((p) => p.title === o.title) ||
                OUTFIT_PRESETS.find((p) => (p.gender || 'male') === targetGender) ||
                OUTFIT_PRESETS[0];
              handleSelectOutfit(match);
              setActiveTab('studio');
            }}
            onDeleteLook={(id) => setSavedOutfits((prev) => prev.filter((item) => item.id !== id))}
            onExportJson={handleExportJson}
          />
        )}

        {activeTab === 'backend' && <ApiBlueprint />}
      </main>

      <ToastContainer toasts={toasts} />
    </div>
  );
}
