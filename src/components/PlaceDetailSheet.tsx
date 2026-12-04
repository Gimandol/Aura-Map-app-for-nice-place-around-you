import React from 'react';
import { motion } from 'motion/react';
import {
  X,
  Camera,
  Navigation,
  Heart,
  MessageCircle,
  Map as MapIcon,
  ExternalLink,
} from 'lucide-react';
import Markdown from 'react-markdown';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
} from 'recharts';
import { Place, Translation } from '../types';
import {
  cn,
  calculateDistance,
  formatDistance,
  getSafeHostname,
  getSafeUrl,
} from '../lib/utils';
import { PlaceCategoryIcon } from './PlaceIcon';
import { User } from 'firebase/auth';

function AuraVisualization({
  scores,
  name,
}: {
  scores: NonNullable<Place['auraScores']>;
  name: string;
}) {
  const data = [
    { subject: 'MINIMALISM', A: scores.minimalism, fullMark: 100 },
    { subject: 'WARMTH', A: scores.warmth, fullMark: 100 },
    { subject: 'INDUSTRIAL', A: scores.industrial, fullMark: 100 },
    { subject: 'NATURE', A: scores.nature, fullMark: 100 },
    { subject: 'VIBRANCY', A: scores.vibrancy, fullMark: 100 },
  ];

  return (
    <div className="w-full h-64 sm:h-72 relative bg-brand-white border border-brand-black/5 rounded-3xl overflow-hidden flex flex-col items-center justify-center p-2">
      <div
        className="absolute inset-0 opacity-[0.05] pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(#000 0.5px, transparent 0.5px)',
          backgroundSize: '12px 12px',
        }}
      />

      <div className="w-full h-full relative z-10">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="65%" data={data}>
            <PolarGrid stroke="#1a1a1a15" />
            <PolarAngleAxis
              dataKey="subject"
              tick={{
                fill: '#1a1a1a75',
                fontSize: 9,
                fontWeight: 700,
                fontFamily: 'JetBrains Mono',
              }}
            />
            <Radar
              name={name}
              dataKey="A"
              stroke="#e65100"
              fill="#e65100"
              fillOpacity={0.22}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface PlaceDetailSheetProps {
  place: Place;
  t: Translation;
  location: [number, number] | null;
  user: User | null;
  likedByMe: boolean;
  comments: any[];
  newComment: string;
  onNewCommentChange: (v: string) => void;
  onSubmitComment: (e: React.FormEvent) => void;
  onLike: (place: Place) => void;
  onLogin: () => void;
  onClose: () => void;
}

export const PlaceDetailSheet: React.FC<PlaceDetailSheetProps> = ({
  place,
  t,
  location,
  user,
  likedByMe,
  comments,
  newComment,
  onNewCommentChange,
  onSubmitComment,
  onLike,
  onLogin,
  onClose,
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  React.useEffect(() => {
    setImgFailed(false);
  }, [place.id, place.photoUrl]);

  const distMeters = location
    ? calculateDistance(location[0], location[1], place.lat, place.lng)
    : null;

  const validSources = (place.sources || [])
    .map((src) => {
      const safeUrl = getSafeUrl(src);
      const hostname = safeUrl ? getSafeHostname(safeUrl) : null;
      return safeUrl && hostname ? { url: safeUrl, hostname } : null;
    })
    .filter((item): item is { url: string; hostname: string } => Boolean(item));

  const formatCommentDate = (createdAt: any): string => {
    if (!createdAt) return '';
    try {
      if (typeof createdAt.toDate === 'function') {
        return createdAt.toDate().toLocaleDateString();
      }
      const d = new Date(createdAt);
      return isNaN(d.getTime()) ? '' : d.toLocaleDateString();
    } catch {
      return '';
    }
  };

  return (
    <motion.div
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%' }}
      transition={{ type: 'spring', damping: 28, stiffness: 240 }}
      className="absolute inset-x-0 bottom-0 md:left-auto md:right-6 md:bottom-6 md:w-[420px] z-50 bg-brand-white rounded-t-[2.25rem] md:rounded-[2.25rem] shadow-[0_-20px_50px_rgba(0,0,0,0.18)] max-h-[84vh] overflow-y-auto custom-scrollbar border border-brand-black/10 select-text"
    >
      {/* Sticky Header */}
      <div className="sticky top-0 bg-brand-white/95 backdrop-blur-md px-6 py-5 flex justify-between items-start gap-4 border-b border-brand-black/5 z-20">
        <div className="flex items-center gap-4 min-w-0">
          <div className="p-3.5 bg-brand-black text-brand-white rounded-2xl shadow-md shrink-0">
            <PlaceCategoryIcon category={place.category} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-display font-semibold tracking-tight truncate">
              {place.name}
            </h2>
            <p className="text-[10px] font-mono text-gray-500 uppercase tracking-[0.25em] font-bold mt-0.5">
              {t[place.category]}
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 hover:bg-black/5 rounded-full transition-colors shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-6 space-y-6">
        {/* Representative Real Photo */}
        {place.photoUrl && !imgFailed && (
          <div className="w-full aspect-[16/10] rounded-3xl overflow-hidden shadow-md border border-brand-black/5 bg-black/5 group">
            <img
              src={place.photoUrl}
              alt={place.name}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              loading="lazy"
            />
          </div>
        )}

        {/* Aura Radar Chart */}
        {place.auraScores && (
          <AuraVisualization scores={place.auraScores} name={place.name} />
        )}

        {/* Photography Search */}
        <a
          href={`https://www.google.com/search?q=${encodeURIComponent(
            `${place.name} ${place.address || ''}`
          )}&udm=2`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3.5 bg-brand-black text-brand-white rounded-2xl font-display font-semibold text-xs tracking-widest hover:bg-brand-accent transition-all flex items-center justify-center gap-2.5 shadow-md"
        >
          <Camera className="w-4 h-4" />
          공간 사진 검색하기
          <ExternalLink className="w-3.5 h-3.5 opacity-60" />
        </a>

        {/* Distance & Likes Bar */}
        <div className="grid grid-cols-2 gap-3">
          {distMeters !== null && (
            <div className="bg-white border border-brand-black/5 p-4 rounded-2xl flex items-center justify-around shadow-sm">
              <div className="text-center">
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-gray-400 block">
                  DISTANCE
                </span>
                <span className="font-display text-sm font-semibold">
                  {formatDistance(distMeters, 'km')}
                </span>
              </div>
              <div className="w-px h-7 bg-brand-black/10" />
              <div className="text-center">
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-gray-400 block">
                  WALK
                </span>
                <span className="font-display text-sm font-semibold">
                  {formatDistance(distMeters, 'min')}
                </span>
              </div>
            </div>
          )}

          <div className="bg-white border border-brand-black/5 p-4 rounded-2xl flex items-center justify-around shadow-sm">
            <button
              onClick={() => onLike(place)}
              className="flex items-center gap-2 group"
              title={t.likes}
            >
              <Heart
                className={cn(
                  'w-5 h-5 transition-transform group-active:scale-125',
                  likedByMe || (place.likesCount || 0) > 0
                    ? 'text-brand-accent fill-current'
                    : 'text-gray-400 group-hover:text-brand-accent'
                )}
              />
              <span className="font-display text-sm font-semibold">
                {place.likesCount || 0}
              </span>
            </button>
            <div className="w-px h-7 bg-brand-black/10" />
            <div className="flex items-center gap-2 text-gray-600">
              <MessageCircle className="w-5 h-5 text-gray-400" />
              <span className="font-display text-sm font-semibold">
                {comments.length}
              </span>
            </div>
          </div>
        </div>

        {/* Description */}
        <section>
          <div className="markdown-body text-sm sm:text-base leading-relaxed text-gray-800">
            <Markdown>{place.description}</Markdown>
          </div>
        </section>

        {/* Highlight Quote (no pretentious title) */}
        {place.artistNote && (
          <section className="bg-brand-black text-brand-white px-6 py-5 rounded-2xl shadow-lg">
            <p className="text-base sm:text-lg font-display font-medium leading-relaxed tracking-tight opacity-95">
              “{place.artistNote}”
            </p>
            {place.creatorName && (
              <p className="mt-3 text-[11px] font-mono text-brand-white/45">
                — {place.creatorName}
              </p>
            )}
          </section>
        )}

        {/* Map Links */}
        <section className="space-y-3">
          {place.address && (
            <div className="flex items-start gap-2.5 text-gray-600">
              <MapIcon className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="text-xs sm:text-sm">{place.address}</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {place.naverMapUrl && (
              <a
                href={place.naverMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-4 bg-[#03C75A] text-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold hover:opacity-90 transition-opacity shadow-sm"
              >
                <MapIcon className="w-4 h-4" />
                {t.naverMap}
              </a>
            )}
            {place.kakaoMapUrl && (
              <a
                href={place.kakaoMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-4 bg-[#FEE500] text-[#3C1E1E] rounded-xl flex items-center justify-center gap-1.5 text-xs font-bold hover:opacity-90 transition-opacity shadow-sm"
              >
                <MapIcon className="w-4 h-4" />
                {t.kakaoMap}
              </a>
            )}
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${place.name} ${place.address || ''}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-4 bg-brand-accent text-brand-white rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold hover:opacity-90 transition-opacity shadow-sm"
            >
              <Navigation className="w-4 h-4" />
              Google Maps
            </a>
          </div>
        </section>

        {/* Comments */}
        <section className="space-y-4 pt-2 border-t border-brand-black/5">
          <h3 className="text-[11px] font-mono font-bold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
            <MessageCircle className="w-3.5 h-3.5" /> {t.comments} ({comments.length})
          </h3>

          {user ? (
            <form onSubmit={onSubmitComment} className="flex gap-2">
              <input
                value={newComment}
                onChange={(e) => onNewCommentChange(e.target.value)}
                placeholder="이 공간에 대한 감상을 남겨보세요..."
                className="flex-1 px-4 py-3 bg-white rounded-xl border border-brand-black/10 focus:border-brand-black outline-none transition-all text-sm"
              />
              <button
                type="submit"
                disabled={!newComment.trim()}
                className="px-5 bg-brand-black text-brand-white rounded-xl font-medium text-xs uppercase tracking-wider disabled:opacity-40"
              >
                {t.submit}
              </button>
            </form>
          ) : (
            <button
              onClick={onLogin}
              className="w-full p-3.5 bg-white border border-brand-black/10 rounded-xl text-gray-500 text-xs hover:border-brand-black transition-colors"
            >
              로그인하고 코멘트 남기기
            </button>
          )}

          {comments.length > 0 && (
            <div className="space-y-2.5">
              {comments.map((comment) => (
                <div
                  key={comment.id}
                  className="flex gap-3 p-3.5 bg-white rounded-2xl border border-brand-black/5"
                >
                  {comment.userPhoto ? (
                    <img
                      src={comment.userPhoto}
                      alt={comment.userName || 'User'}
                      className="w-7 h-7 rounded-full shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-brand-black text-white text-xs flex items-center justify-center shrink-0">
                      {(comment.userName || 'U')[0]}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-bold truncate">
                        {comment.userName || '익명'}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {formatCommentDate(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-gray-700 break-words">
                      {comment.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sources */}
        {validSources.length > 0 && (
          <section className="pt-2 border-t border-brand-black/5">
            <h3 className="text-[10px] font-mono font-bold uppercase tracking-widest text-gray-400 mb-2.5">
              Sources
            </h3>
            <div className="flex flex-wrap gap-2">
              {validSources.map((src, i) => (
                <a
                  key={i}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 bg-white border border-brand-black/10 rounded-full text-[11px] text-brand-accent hover:border-brand-accent truncate max-w-[200px]"
                >
                  {src.hostname}
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </motion.div>
  );
};
