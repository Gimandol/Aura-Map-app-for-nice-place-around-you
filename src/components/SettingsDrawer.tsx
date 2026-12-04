import React, { useState } from 'react';
import { motion } from 'motion/react';
import { X, Globe, User as UserIcon, KeyRound, Check } from 'lucide-react';
import { Language, Translation } from '../types';
import { cn } from '../lib/utils';
import { User } from 'firebase/auth';
import { getConfiguredApiKey, setConfiguredApiKey } from '../services/geminiService';

interface SettingsDrawerProps {
  t: Translation;
  lang: Language;
  onSelectLanguage: (l: Language) => void;
  searchRadius: number;
  onChangeSearchRadius: (r: number) => void;
  distanceUnit: 'km' | 'min';
  onChangeDistanceUnit: (u: 'km' | 'min') => void;
  user: User | null;
  onLogin: () => void;
  onLogout: () => void;
  onClose: () => void;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  t,
  lang,
  onSelectLanguage,
  searchRadius,
  onChangeSearchRadius,
  distanceUnit,
  onChangeDistanceUnit,
  user,
  onLogin,
  onLogout,
  onClose,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(() => getConfiguredApiKey());
  const [keySaved, setKeySaved] = useState(false);

  const handleSaveKey = () => {
    setConfiguredApiKey(apiKeyInput);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-brand-black/60 backdrop-blur-sm flex items-center justify-end"
      onClick={onClose}
    >
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 240 }}
        className="bg-brand-white w-full max-w-md h-full shadow-2xl border-l border-brand-black/10 overflow-y-auto custom-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-8 space-y-8">
          <div className="flex justify-between items-center">
            <h2 className="text-3xl font-display font-semibold tracking-tight">{t.settings}</h2>
            <button
              onClick={onClose}
              className="p-2.5 hover:bg-gray-100 rounded-full transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Account Card */}
          <div className="bg-white p-5 rounded-3xl border border-brand-black/5 shadow-sm flex items-center justify-between gap-4">
            {user ? (
              <>
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Profile'}
                      className="w-10 h-10 rounded-full"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-brand-black text-white flex items-center justify-center">
                      <UserIcon className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-display font-semibold text-sm truncate">
                      {user.displayName || 'User'}
                    </p>
                    <p className="text-xs text-gray-400 truncate">{user.email}</p>
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  className="px-4 py-2 text-xs font-semibold text-red-500 border border-red-100 rounded-xl hover:bg-red-50 transition-colors shrink-0"
                >
                  {t.logout}
                </button>
              </>
            ) : (
              <div className="w-full flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-brand-black/5 flex items-center justify-center">
                    <UserIcon className="w-5 h-5 text-brand-black/60" />
                  </div>
                  <span className="text-xs text-gray-500">커뮤니티 기능(장소 등록·댓글)</span>
                </div>
                <button
                  onClick={onLogin}
                  className="px-4 py-2.5 bg-brand-black text-white text-xs font-display font-semibold rounded-xl hover:bg-brand-accent transition-colors shrink-0"
                >
                  {t.login}
                </button>
              </div>
            )}
          </div>

          {/* Language */}
          <div>
            <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-3 block">
              {t.language}
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {(['ko', 'en', 'ja'] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => onSelectLanguage(l)}
                  className={cn(
                    'py-3.5 px-3 border rounded-2xl transition-all flex items-center justify-center gap-1.5',
                    lang === l
                      ? 'bg-brand-black text-brand-white border-brand-black shadow-md'
                      : 'bg-white border-brand-black/5 text-gray-600 hover:border-brand-black/20'
                  )}
                >
                  <span className="font-display font-medium text-xs">
                    {l === 'ko' ? '한국어' : l === 'en' ? 'English' : '日本語'}
                  </span>
                  {lang === l && <Globe className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Search Radius */}
          <div>
            <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-3 block">
              {t.searchRadius}
            </label>
            <div className="bg-white p-6 rounded-3xl border border-brand-black/5 shadow-sm space-y-4">
              <input
                type="range"
                min="0.5"
                max="10"
                step="0.5"
                value={searchRadius}
                onChange={(e) => onChangeSearchRadius(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-brand-black/10 rounded-lg appearance-none cursor-pointer accent-brand-black"
              />
              <div className="flex justify-between font-mono text-xs font-bold text-gray-400">
                <span>0.5 km</span>
                <span className="text-brand-accent text-sm">{searchRadius} km</span>
                <span>10 km</span>
              </div>
            </div>
          </div>

          {/* Distance Unit */}
          <div>
            <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-3 block">
              {t.distanceUnit}
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onChangeDistanceUnit('km')}
                className={cn(
                  'py-4 border rounded-2xl transition-all font-display font-medium text-xs shadow-sm',
                  distanceUnit === 'km'
                    ? 'bg-brand-black text-brand-white border-brand-black shadow-md'
                    : 'bg-white border-brand-black/5 text-gray-500 hover:border-brand-black/20'
                )}
              >
                {t.km}
              </button>
              <button
                onClick={() => onChangeDistanceUnit('min')}
                className={cn(
                  'py-4 border rounded-2xl transition-all font-display font-medium text-xs shadow-sm',
                  distanceUnit === 'min'
                    ? 'bg-brand-black text-brand-white border-brand-black shadow-md'
                    : 'bg-white border-brand-black/5 text-gray-500 hover:border-brand-black/20'
                )}
              >
                {t.walkingMinutes}
              </button>
            </div>
          </div>

          {/* Local Gemini API Key */}
          <div>
            <label className="text-[10px] font-mono font-bold uppercase tracking-[0.3em] text-gray-400 mb-3 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" /> {t.apiKeyLabel}
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={t.apiKeyPlaceholder}
                className="flex-1 px-4 py-3 bg-white border border-brand-black/10 rounded-2xl text-xs font-mono focus:border-brand-black outline-none"
              />
              <button
                type="button"
                onClick={handleSaveKey}
                className="px-4 py-3 bg-brand-black text-white rounded-2xl text-xs font-semibold hover:bg-brand-accent transition-colors flex items-center gap-1"
              >
                {keySaved ? <Check className="w-4 h-4" /> : '저장'}
              </button>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-full py-4 bg-brand-black text-brand-white rounded-2xl font-display font-bold text-xs uppercase tracking-[0.3em] hover:bg-brand-accent transition-all shadow-lg"
          >
            DONE
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
