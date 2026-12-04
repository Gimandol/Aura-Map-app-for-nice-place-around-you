import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Camera, Upload, MapPin, Check, Compass, Crosshair } from 'lucide-react';
import { Translation, Place, PLACE_CATEGORIES } from '../types';
import { cn, compressImageFile } from '../lib/utils';

interface AddPlaceModalProps {
  t: Translation;
  onClose: () => void;
  onSubmit: (data: any) => void;
  gpsLocation: [number, number];
  mapCenter: [number, number] | null;
  pickedLocation: [number, number] | null;
  onRequestPickOnMap: () => void;
}

export const AddPlaceModal: React.FC<AddPlaceModalProps> = ({
  t,
  onClose,
  onSubmit,
  gpsLocation,
  mapCenter,
  pickedLocation,
  onRequestPickOnMap,
}) => {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Place['category']>('cafe');
  const [artistNote, setArtistNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [locationMode, setLocationMode] = useState<'gps' | 'center' | 'picked'>(
    pickedLocation ? 'picked' : 'gps'
  );

  const activeCoords: [number, number] =
    locationMode === 'picked' && pickedLocation
      ? pickedLocation
      : locationMode === 'center' && mapCenter
      ? mapCenter
      : gpsLocation;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file, 1000, 0.78);
      setPhoto(compressed);
    } catch (err) {
      console.error('Image compression error:', err);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: name.trim(),
      address: address.trim() || `${activeCoords[0].toFixed(4)}, ${activeCoords[1].toFixed(4)}`,
      description: description.trim(),
      category,
      artistNote: artistNote.trim(),
      photoUrl: photo || undefined,
      lat: activeCoords[0],
      lng: activeCoords[1],
      isAiGenerated: false,
      isPersisted: true,
      likesCount: 0,
      sources: [],
    });
  };

  return (
    <div className="fixed inset-0 z-[110] bg-brand-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-brand-white w-full max-w-2xl p-6 sm:p-10 shadow-2xl rounded-[2.5rem] border border-brand-black/5 max-h-[90vh] overflow-y-auto custom-scrollbar"
      >
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-3xl font-display font-semibold tracking-tight">{t.addPlace}</h2>
          <button onClick={onClose} className="p-2.5 hover:bg-gray-100 rounded-full transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Location Selector */}
          <div>
            <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-3 block">
              {t.locationModeLabel}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setLocationMode('gps')}
                className={cn(
                  'py-3 px-3 rounded-2xl border text-xs font-display font-medium flex items-center justify-center gap-1.5 transition-all',
                  locationMode === 'gps'
                    ? 'bg-brand-black text-brand-white border-brand-black shadow-md'
                    : 'bg-white border-brand-black/10 text-gray-600 hover:border-brand-black/30'
                )}
              >
                <Crosshair className="w-3.5 h-3.5" />
                {t.useCurrentGps}
              </button>
              <button
                type="button"
                onClick={() => setLocationMode('center')}
                disabled={!mapCenter}
                className={cn(
                  'py-3 px-3 rounded-2xl border text-xs font-display font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-40',
                  locationMode === 'center'
                    ? 'bg-brand-black text-brand-white border-brand-black shadow-md'
                    : 'bg-white border-brand-black/10 text-gray-600 hover:border-brand-black/30'
                )}
              >
                <Compass className="w-3.5 h-3.5" />
                {t.useMapCenter}
              </button>
              <button
                type="button"
                onClick={onRequestPickOnMap}
                className={cn(
                  'py-3 px-3 rounded-2xl border text-xs font-display font-medium flex items-center justify-center gap-1.5 transition-all',
                  locationMode === 'picked' && pickedLocation
                    ? 'bg-brand-accent text-brand-white border-brand-accent shadow-md'
                    : 'bg-white border-brand-black/10 text-gray-600 hover:border-brand-black/30'
                )}
              >
                <MapPin className="w-3.5 h-3.5" />
                {t.pickOnMap}
              </button>
            </div>
            <p className="mt-2 text-[11px] font-mono text-gray-500">
              좌표: {activeCoords[0].toFixed(5)}, {activeCoords[1].toFixed(5)}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-2.5 block">
                  {t.placeName}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-4 bg-white border border-brand-black/10 rounded-2xl focus:border-brand-black outline-none transition-all font-display font-medium text-base shadow-sm"
                  placeholder="예: 사운즈 한남 / 국립현대미술관..."
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-2.5 block">
                  {t.addressLabel}
                </label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full p-3.5 bg-white border border-brand-black/10 rounded-2xl focus:border-brand-black outline-none transition-all text-sm shadow-sm"
                  placeholder="도로명 또는 지번 주소 (선택)"
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-2.5 block">
                  {t.categoryLabel}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PLACE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={cn(
                        'py-2.5 px-2.5 rounded-xl border transition-all text-center',
                        category === cat
                          ? 'bg-brand-black text-brand-white border-brand-black shadow-md'
                          : 'bg-white border-brand-black/10 text-gray-600 hover:border-brand-black/30'
                      )}
                    >
                      <span className="font-display font-medium text-[11px] uppercase tracking-wider">
                        {t[cat]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-2.5 block">
                  {t.descriptionLabel}
                </label>
                <textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-4 bg-white border border-brand-black/10 rounded-2xl focus:border-brand-black outline-none transition-all h-32 resize-none text-sm leading-relaxed shadow-sm"
                  placeholder="이 공간의 건축적 특징이나 분위기를 적어주세요."
                />
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-2.5 block">
                  {t.uploadPhoto}
                </label>
                <div
                  className={cn(
                    'relative aspect-[4/3] rounded-3xl border-2 border-dashed border-brand-black/15 flex flex-col items-center justify-center overflow-hidden group hover:border-brand-black transition-all cursor-pointer bg-white shadow-sm',
                    photo && 'border-solid border-brand-black shadow-lg'
                  )}
                  onClick={() => document.getElementById('photo-upload')?.click()}
                >
                  {uploadingPhoto ? (
                    <span className="text-xs font-mono text-gray-400 animate-pulse">최적화 중...</span>
                  ) : photo ? (
                    <>
                      <img
                        src={photo}
                        alt="Preview"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-7 h-7 text-white" />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="p-4 bg-brand-white rounded-full mb-3 group-hover:scale-110 transition-transform">
                        <Upload className="w-5 h-5 text-brand-black/40" />
                      </div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.25em] text-gray-400">
                        SELECT PHOTO
                      </span>
                    </>
                  )}
                  <input
                    id="photo-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </div>
              </div>

              <div className="bg-brand-black p-6 rounded-3xl shadow-xl">
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.35em] text-brand-white/40 mb-3 flex items-center gap-2">
                  <Compass className="w-4 h-4" /> {t.artistNote}
                </label>
                <textarea
                  required
                  value={artistNote}
                  onChange={(e) => setArtistNote(e.target.value)}
                  className="w-full bg-transparent border-none outline-none focus:ring-0 p-0 text-brand-white text-lg font-display font-medium italic leading-snug placeholder:text-white/25 resize-none"
                  placeholder="창작자의 시선으로 느낀 영감 한 줄..."
                  rows={4}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-6 border-t border-brand-black/5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-4 border border-brand-black/10 rounded-2xl font-display font-semibold text-xs uppercase tracking-widest text-gray-500 hover:bg-gray-50 hover:text-brand-black transition-all"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={uploadingPhoto}
              className="flex-1 py-4 bg-brand-black text-brand-white rounded-2xl font-display font-bold text-xs uppercase tracking-widest hover:bg-brand-accent transition-all flex items-center justify-center gap-2 shadow-xl disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              {t.submit}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
