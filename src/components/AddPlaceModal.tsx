import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Camera, Upload, MapPin, Check, Compass } from 'lucide-react';
import { Translation, Language, Place } from '../types';
import { cn } from '../lib/utils';

interface AddPlaceModalProps {
  t: Translation;
  onClose: () => void;
  onSubmit: (data: any) => void;
  location: [number, number];
}

export const AddPlaceModal: React.FC<AddPlaceModalProps> = ({ t, onClose, onSubmit, location }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Place['category']>('cafe');
  const [artistNote, setArtistNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  const categories: Place['category'][] = ['cafe', 'architecture', 'shop', 'gallery', 'studio', 'park', 'library', 'hotel', 'restaurant', 'landmark'];

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      description,
      category,
      artistNote,
      photoUrl: photo,
      lat: location[0],
      lng: location[1],
      createdAt: new Date().toISOString(),
      isAiGenerated: false,
      likesCount: 0,
      sources: []
    });
  };

  return (
    <div className="fixed inset-0 z-[110] bg-brand-black/60 backdrop-blur-sm flex items-center justify-center p-6">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-brand-white w-full max-w-2xl p-12 shadow-2xl rounded-[3rem] border border-brand-black/5 max-h-[90vh] overflow-y-auto custom-scrollbar"
      >
        <div className="flex justify-between items-center mb-12">
          <h2 className="text-4xl font-display font-semibold tracking-tight">{t.addPlace}</h2>
          <button onClick={onClose} className="p-3 hover:bg-gray-100 rounded-full transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
            <div className="space-y-10">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-4 block">
                  {t.placeName}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-6 bg-white border border-brand-black/5 rounded-2xl focus:border-brand-black outline-none transition-all font-display font-medium text-lg shadow-sm"
                  placeholder="Enter place name..."
                />
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-4 block">
                  {t.categoryLabel}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={cn(
                        "py-4 px-3 rounded-2xl border transition-all text-center flex flex-col items-center gap-2 group",
                        category === cat 
                          ? "bg-brand-black text-brand-white border-brand-black shadow-lg" 
                          : "bg-white border-brand-black/5 text-gray-500 hover:border-brand-black/20 shadow-sm"
                      )}
                    >
                      <span className="font-display font-medium text-[10px] uppercase tracking-widest">{t[cat]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-4 block">
                  {t.descriptionLabel}
                </label>
                <textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-6 bg-white border border-brand-black/5 rounded-2xl focus:border-brand-black outline-none transition-all h-48 resize-none font-display font-medium leading-relaxed shadow-sm"
                  placeholder="What makes this place special?"
                />
              </div>
            </div>

            <div className="space-y-10">
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-4 block">
                  {t.uploadPhoto}
                </label>
                <div 
                  className={cn(
                    "relative aspect-square rounded-[2.5rem] border-2 border-dashed border-brand-black/10 flex flex-col items-center justify-center overflow-hidden group hover:border-brand-black transition-all cursor-pointer bg-white shadow-sm",
                    photo && "border-solid border-brand-black shadow-xl"
                  )}
                  onClick={() => document.getElementById('photo-upload')?.click()}
                >
                  {photo ? (
                    <>
                      <img src={photo} alt="Preview" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Camera className="w-8 h-8 text-white" />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="p-6 bg-brand-white rounded-full mb-4 group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6 text-brand-black/30" />
                      </div>
                      <span className="text-[9px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400">SELECT ASSET</span>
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

              <div className="bg-brand-black p-10 rounded-[2.5rem] shadow-2xl">
                <label className="text-[10px] font-mono font-bold uppercase tracking-[0.5em] text-brand-white/30 mb-6 block flex items-center gap-3">
                  <Compass className="w-4 h-4" /> {t.artistNote}
                </label>
                <textarea
                  required
                  value={artistNote}
                  onChange={(e) => setArtistNote(e.target.value)}
                  className="w-full bg-transparent border-none focus:ring-0 p-0 text-brand-white text-2xl font-display font-medium italic leading-tight placeholder:text-white/20"
                  placeholder="A personal reflection on this space..."
                  rows={3}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-4 pt-10 border-t border-brand-black/5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-6 border border-brand-black/5 rounded-3xl font-display font-semibold text-sm uppercase tracking-widest text-gray-400 hover:bg-gray-50 hover:text-brand-black transition-all"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="flex-1 py-6 bg-brand-black text-brand-white rounded-3xl font-display font-bold text-sm uppercase tracking-widest hover:bg-brand-accent transition-all flex items-center justify-center gap-4 shadow-xl"
            >
              <Check className="w-5 h-5" />
              {t.submit}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
