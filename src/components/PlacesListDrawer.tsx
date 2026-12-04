import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Search, Sparkles, Navigation } from 'lucide-react';
import { Place, Translation } from '../types';
import { calculateDistance, formatDistance } from '../lib/utils';
import { PlaceCategoryIcon } from './PlaceIcon';

interface PlacesListDrawerProps {
  places: Place[];
  t: Translation;
  referenceLocation: [number, number] | null;
  distanceUnit: 'km' | 'min';
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSelectPlace: (place: Place) => void;
  onClose: () => void;
}

export const PlacesListDrawer: React.FC<PlacesListDrawerProps> = ({
  places,
  t,
  referenceLocation,
  distanceUnit,
  searchQuery,
  onSearchQueryChange,
  onSelectPlace,
  onClose,
}) => {
  const [failedImgIds, setFailedImgIds] = useState<Record<string, boolean>>({});

  const sortedPlaces = React.useMemo(() => {
    if (!referenceLocation) return places;
    return [...places].sort((a, b) => {
      const da = calculateDistance(referenceLocation[0], referenceLocation[1], a.lat, a.lng);
      const db = calculateDistance(referenceLocation[0], referenceLocation[1], b.lat, b.lng);
      return da - db;
    });
  }, [places, referenceLocation]);

  return (
    <motion.div
      initial={{ x: '-100%' }}
      animate={{ x: 0 }}
      exit={{ x: '-100%' }}
      transition={{ type: 'spring', damping: 28, stiffness: 240 }}
      className="fixed inset-y-0 left-0 z-50 w-full md:w-[380px] bg-brand-white shadow-2xl border-r border-brand-black/10 flex flex-col"
    >
      <div className="p-6 border-b border-brand-black/5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-display font-semibold tracking-tight">
              {t.listView}
            </h2>
            <p className="text-xs font-mono text-gray-400">
              {sortedPlaces.length} SPACES FOUND
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 hover:bg-black/5 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full pl-10 pr-9 py-3 bg-white border border-brand-black/10 rounded-2xl text-sm focus:border-brand-black outline-none transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchQueryChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-brand-black"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
        {sortedPlaces.length === 0 ? (
          <div className="py-20 px-6 text-center text-sm text-gray-400">
            {t.noResults}
          </div>
        ) : (
          sortedPlaces.map((place) => {
            const dist = referenceLocation
              ? calculateDistance(
                  referenceLocation[0],
                  referenceLocation[1],
                  place.lat,
                  place.lng
                )
              : null;
            const auraAvg = place.auraScores
              ? Math.round(
                  (place.auraScores.minimalism +
                    place.auraScores.warmth +
                    place.auraScores.industrial +
                    place.auraScores.nature +
                    place.auraScores.vibrancy) /
                    5
                )
              : null;
            const showThumb = Boolean(place.photoUrl && !failedImgIds[place.id]);

            return (
              <button
                key={place.id}
                onClick={() => {
                  onSelectPlace(place);
                  if (window.innerWidth < 768) onClose();
                }}
                className="w-full text-left p-3.5 bg-white hover:border-brand-black border border-brand-black/5 rounded-2xl shadow-sm transition-all flex items-start gap-3.5 group"
              >
                {showThumb ? (
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-brand-black/5 shrink-0 relative border border-brand-black/5">
                    <img
                      src={place.photoUrl}
                      alt={place.name}
                      loading="lazy"
                      onError={() =>
                        setFailedImgIds((prev) => ({ ...prev, [place.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                ) : (
                  <div className="w-14 h-14 bg-brand-black text-brand-white rounded-xl group-hover:bg-brand-accent transition-colors shrink-0 flex items-center justify-center">
                    <PlaceCategoryIcon category={place.category} className="w-5 h-5" />
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm sm:text-base truncate">
                      {place.name}
                    </h3>
                    {dist !== null && (
                      <span className="text-[11px] font-mono font-bold text-brand-accent shrink-0 flex items-center gap-1">
                        <Navigation className="w-3 h-3" />
                        {formatDistance(dist, distanceUnit)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5 mb-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400">
                      {t[place.category]}
                    </span>
                    {auraAvg !== null && (
                      <span className="text-[10px] font-mono text-brand-black/60 flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5 text-brand-accent" />
                        AURA {auraAvg}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                    {place.description}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>
    </motion.div>
  );
};
