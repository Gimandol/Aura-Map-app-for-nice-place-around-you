/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Map as MapIcon, 
  Settings, 
  Compass, 
  Coffee, 
  Building2, 
  ShoppingBag, 
  ChevronRight, 
  X,
  Globe,
  Info,
  Navigation,
  Camera,
  Plus,
  Heart,
  MessageCircle,
  User as UserIcon,
  Sparkles,
  Palette,
  PenTool,
  Trees,
  Library as LibraryIcon,
  Hotel,
  Utensils,
  MapPin,
  Menu
} from 'lucide-react';
import Markdown from 'react-markdown';
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  ResponsiveContainer 
} from 'recharts';
import { Language, translations, Translation, Place } from './types';
import { fetchAestheticPlaces, fetchPersonalizedRecommendations } from './services/geminiService';
import { cn, calculateDistance, formatDistance } from './lib/utils';
import { auth, db, loginWithGoogle, logout } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  limit, 
  updateDoc, 
  doc, 
  increment,
  setDoc,
  serverTimestamp,
  getDocFromCache,
  getDocFromServer,
  getDocs
} from 'firebase/firestore';
import { ARViewfinder } from './components/ARViewfinder';
import { AddPlaceModal } from './components/AddPlaceModal';

// Fix Leaflet icon issue
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Helper to validate coordinates
const isValidCoords = (coords: any): coords is [number, number] => {
  return Array.isArray(coords) && 
         coords.length === 2 && 
         typeof coords[0] === 'number' && 
         typeof coords[1] === 'number' && 
         !isNaN(coords[0]) && 
         !isNaN(coords[1]);
};

// Custom Marker Component to handle view changes
function MapViewHandler({ center, selectedPlace, onMoveEnd }: { center: [number, number] | null, selectedPlace: Place | null, onMoveEnd: (lat: number, lng: number) => void }) {
  const map = useMap();
  
  useEffect(() => {
    if (isValidCoords(center)) {
      map.flyTo(center, 15, {
        duration: 1.5,
        easeLinearity: 0.25
      });
    }
  }, [center, map]);

  useEffect(() => {
    if (selectedPlace && !isNaN(selectedPlace.lat) && !isNaN(selectedPlace.lng)) {
      map.flyTo([selectedPlace.lat, selectedPlace.lng], 17, {
        duration: 1.2,
        easeLinearity: 0.25
      });
    }
  }, [selectedPlace, map]);

  // Fix for map size issues on initial load
  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 500);
    return () => clearTimeout(timer);
  }, [map]);

  // Track map movement
  useEffect(() => {
    const handleMoveEnd = () => {
      const center = map.getCenter();
      onMoveEnd(center.lat, center.lng);
    };
    map.on('moveend', handleMoveEnd);
    return () => {
      map.off('moveend', handleMoveEnd);
    };
  }, [map, onMoveEnd]);

  return null;
}

function AuraVisualization({ scores, name }: { scores: NonNullable<Place['auraScores']>, name: string }) {
  const data = [
    { subject: 'MINIMALISM', A: scores.minimalism, fullMark: 100 },
    { subject: 'WARMTH', A: scores.warmth, fullMark: 100 },
    { subject: 'INDUSTRIAL', A: scores.industrial, fullMark: 100 },
    { subject: 'NATURE', A: scores.nature, fullMark: 100 },
    { subject: 'VIBRANCY', A: scores.vibrancy, fullMark: 100 },
  ];

  return (
    <div className="w-full aspect-square relative bg-brand-white border border-brand-black/5 rounded-[2.5rem] overflow-hidden flex flex-col items-center justify-center p-2">
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(#000 0.5px, transparent 0.5px)', backgroundSize: '12px 12px' }} />
      
      <div className="w-full h-full relative z-10">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="55%" data={data}>
            <PolarGrid stroke="#1a1a1a10" />
            <PolarAngleAxis 
              dataKey="subject" 
              tick={{ fill: '#1a1a1a40', fontSize: 8, fontWeight: 700, letterSpacing: '0.1em', fontFamily: 'JetBrains Mono' }} 
            />
            <Radar
              name={name}
              dataKey="A"
              stroke="#e65100"
              fill="#e65100"
              fillOpacity={0.2}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className="absolute bottom-6 left-0 right-0 text-center z-20">
        <div className="text-[8px] font-mono font-bold text-brand-black/30 uppercase tracking-[0.3em] mb-1">Atmospheric Analysis</div>
        <div className="text-brand-black text-xs font-display font-semibold tracking-tight uppercase opacity-80 truncate px-6">{name}</div>
      </div>
    </div>
  );
}

export default function App() {
  const [lang, setLang] = useState<Language | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [location, setLocation] = useState<[number, number] | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [showSearchButton, setShowSearchButton] = useState(false);
  
  // New Features State
  const [user, setUser] = useState<User | null>(null);
  const [showAR, setShowAR] = useState(false);
  const [showAddPlace, setShowAddPlace] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [showPersonalized, setShowPersonalized] = useState(false);
  const [persona, setPersona] = useState('');
  const [personaLoading, setPersonaLoading] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'min'>('km');
  const [searchRadius, setSearchRadius] = useState(1); // Default 1km
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const t = lang ? translations[lang] : translations.en;

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setDoc(doc(db, 'users', u.uid), {
          uid: u.uid,
          displayName: u.displayName,
          photoURL: u.photoURL,
          email: u.email,
          lastLogin: serverTimestamp()
        }, { merge: true });
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch Community Places
  useEffect(() => {
    const q = query(collection(db, 'places'), orderBy('createdAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const communityPlaces = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Place[];
      
      setPlaces(prev => {
        const existingIds = new Set(prev.map(p => p.id));
        const newPlaces = communityPlaces.filter(p => !existingIds.has(p.id));
        return [...prev, ...newPlaces];
      });
    });
    return () => unsubscribe();
  }, []);

  // Fetch Comments
  useEffect(() => {
    if (!selectedPlace) {
      setComments([]);
      return;
    }
    const q = query(
      collection(db, `places/${selectedPlace.id}/comments`), 
      orderBy('createdAt', 'desc'), 
      limit(20)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsubscribe();
  }, [selectedPlace]);

  // Get user location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation([
            position.coords.latitude || 37.5665, 
            position.coords.longitude || 126.9780
          ]);
        },
        (err) => {
          console.error(err);
          setError("위치 정보를 가져올 수 없습니다. 브라우저 설정을 확인해주세요.");
          // Fallback to a default location (e.g., Seoul)
          setLocation([37.5665, 126.9780]);
        }
      );
    }
  }, []);

  // Track Activity for Personalization
  const logActivity = useCallback(async (type: string, placeId?: string, queryText?: string) => {
    if (!user) return;
    try {
      await addDoc(collection(db, `users/${user.uid}/activity`), {
        userId: user.uid,
        type,
        placeId: placeId || null,
        query: queryText || null,
        timestamp: serverTimestamp()
      });
    } catch (err) {
      console.error("Activity log error:", err);
    }
  }, [user]);

  const discoverPlaces = useCallback(async (customLocation?: [number, number]) => {
    const targetLocation = customLocation || location;
    if (!targetLocation || !lang) return;
    setLoading(true);
    setShowSearchButton(false);
    try {
      const results = await fetchAestheticPlaces(targetLocation[0], targetLocation[1], lang, searchRadius);
      setPlaces(prev => {
        const existingIds = new Set(prev.map(p => p.id));
        const newPlaces = results.filter(p => !existingIds.has(p.id));
        return [...prev, ...newPlaces];
      });
      logActivity('search', undefined, `${targetLocation[0]},${targetLocation[1]}`);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [location, lang, logActivity]);

  const handleMapMoveEnd = useCallback((lat: number, lng: number) => {
    if (isNaN(lat) || isNaN(lng)) return;
    
    setMapCenter([lat, lng]);
    // Only show search button if we've moved significantly from the current location or previous search
    if (isValidCoords(location)) {
      const dist = Math.sqrt(Math.pow(lat - location[0], 2) + Math.pow(lng - location[1], 2));
      if (dist > 0.005) { // Roughly 500m
        setShowSearchButton(true);
      }
    }
  }, [location]);

  useEffect(() => {
    if (location && lang && places.length === 0) {
      discoverPlaces();
    }
  }, [location, lang, discoverPlaces, places.length]);

  const handleShowPersonalized = async () => {
    if (!user || !lang) {
      loginWithGoogle();
      return;
    }
    setShowPersonalized(true);
    setPersonaLoading(true);
    try {
      const activityRef = collection(db, `users/${user.uid}/activity`);
      const q = query(activityRef, orderBy('timestamp', 'desc'), limit(20));
      const snapshot = await getDocs(q);
      const activities = snapshot.docs.map(doc => doc.data());
      
      if (activities.length === 0) {
        setPersona("Start exploring to get personalized recommendations!");
      } else {
        const result = await fetchPersonalizedRecommendations(activities, lang);
        setPersona(result);
      }
    } catch (err) {
      console.error("Personalization error:", err);
      setPersona("Could not generate recommendations at this time.");
    } finally {
      setPersonaLoading(false);
    }
  };

  const handleAddPlace = async (data: any) => {
    if (!user) return;
    try {
      setLoading(true);
      await addDoc(collection(db, 'places'), {
        ...data,
        creatorId: user.uid,
        creatorName: user.displayName,
        createdAt: serverTimestamp()
      });
      setShowAddPlace(false);
    } catch (err) {
      console.error("Add place error:", err);
      setError("Failed to add place.");
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (placeId: string) => {
    if (!user) return;
    try {
      const likeRef = doc(db, `places/${placeId}/likes`, user.uid);
      const likeDoc = await getDocFromServer(likeRef);
      
      if (!likeDoc.exists()) {
        await setDoc(likeRef, { userId: user.uid, createdAt: serverTimestamp() });
        await updateDoc(doc(db, 'places', placeId), { likesCount: increment(1) });
      }
    } catch (err) {
      console.error("Like error:", err);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPlace || !newComment.trim()) return;
    try {
      await addDoc(collection(db, `places/${selectedPlace.id}/comments`), {
        userId: user.uid,
        userName: user.displayName,
        userPhoto: user.photoURL,
        text: newComment,
        createdAt: serverTimestamp()
      });
      setNewComment('');
    } catch (err) {
      console.error("Comment error:", err);
    }
  };

  const handleLanguageSelect = (selected: Language) => {
    setLang(selected);
    localStorage.setItem('aura-lang', selected);
  };

  // Load saved language
  useEffect(() => {
    const saved = localStorage.getItem('aura-lang') as Language;
    if (saved && translations[saved]) {
      setLang(saved);
    }
  }, []);

  const memoizedMarkers = React.useMemo(() => (
    places
      .filter(place => !isNaN(place.lat) && !isNaN(place.lng))
      .map((place) => (
        <Marker 
          key={place.id} 
          position={[place.lat, place.lng]}
        icon={L.divIcon({
          className: 'custom-marker',
          html: `<div class="w-8 h-8 bg-brand-black text-brand-white rounded-full flex items-center justify-center shadow-2xl border-2 border-white transition-transform hover:scale-125 ${selectedPlace?.id === place.id ? 'scale-125 ring-4 ring-brand-accent' : ''}">
            ${place.category === 'cafe' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" x2="6" y1="2" y2="4"/><line x1="10" x2="10" y1="2" y2="4"/><line x1="14" x2="14" y1="2" y2="4"/></svg>' : 
              place.category === 'architecture' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M8 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M16 14h.01"/></svg>' : 
              place.category === 'shop' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>' :
              place.category === 'gallery' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>' :
              place.category === 'studio' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="m2 2 5 5"/><path d="m9.5 9.5 5 5"/></svg>' :
              place.category === 'park' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0-4.4-3.6-8-8-8s-8 3.6-8 8q0 1.2.4 2.2a2.8 2.8 0 0 0 .1 2.8l3.5 6a2.4 2.4 0 0 0 4 0l3.5-6a2.8 2.8 0 0 0 .1-2.8q.4-1 .4-2.2Z"/><circle cx="12" cy="10" r="3"/></svg>' :
              place.category === 'library' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/></svg>' :
              place.category === 'hotel' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 22v-3a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v3"/><path d="M19 17V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v12"/><path d="M11 7h2"/><path d="M11 11h2"/><path d="M15 13H9"/></svg>' :
              place.category === 'restaurant' ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>' :
              '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>'}
          </div>`
        })}
        eventHandlers={{
          click: () => setSelectedPlace(place),
        }}
      />
    ))
  ), [places, selectedPlace]);

  if (!lang) {
    return (
      <div className="fixed inset-0 bg-brand-white flex flex-col items-center justify-center p-6 text-brand-black z-50">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-12 max-w-md w-full"
        >
          <div className="space-y-4">
            <h1 className="text-8xl font-display font-semibold tracking-tighter">Aura</h1>
            <p className="text-[10px] font-mono uppercase tracking-[0.4em] text-gray-400">The Artist's Curated Guide</p>
          </div>
          
          <div className="grid grid-cols-1 gap-4 w-full">
            {(['ko', 'en', 'ja'] as Language[]).map((l) => (
              <button
                key={l}
                onClick={() => handleLanguageSelect(l)}
                className="w-full py-6 px-8 bg-white border border-brand-black/5 rounded-3xl hover:border-brand-black transition-all duration-300 text-left flex items-center justify-between group shadow-sm"
              >
                <span className="text-sm font-display font-medium uppercase tracking-widest">
                  {l === 'ko' ? '한국어' : l === 'en' ? 'English' : '日本語'}
                </span>
                <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  if (!location) {
    return (
      <div className="fixed inset-0 bg-brand-white flex flex-col items-center justify-center p-6 z-50">
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="w-20 h-20 bg-brand-black rounded-full flex items-center justify-center"
        >
          <Compass className="w-10 h-10 text-brand-white animate-spin-slow" />
        </motion.div>
        <p className="mt-8 text-sm font-display tracking-widest text-gray-400 uppercase">{t.loading}</p>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full overflow-hidden bg-brand-white font-sans">
      {/* Header */}
      <header className="absolute top-0 left-0 right-0 z-40 p-6 sm:p-8 flex justify-between items-center pointer-events-none">
        <div className="pointer-events-auto">
          <h1 className="text-4xl sm:text-5xl font-display font-semibold tracking-tighter text-brand-black">Aura</h1>
        </div>
        
        <div className="flex gap-3 pointer-events-auto">
          {/* Desktop Navigation */}
          <div className="hidden md:flex gap-3">
            <button 
              onClick={() => setShowAR(true)}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl hover:border-brand-black transition-all shadow-xl"
              title={t.arView}
            >
              <Camera className="w-5 h-5" />
            </button>
            <button 
              onClick={() => user ? setShowAddPlace(true) : loginWithGoogle()}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl hover:border-brand-black transition-all shadow-xl"
              title={t.addPlace}
            >
              <Plus className="w-5 h-5" />
            </button>
            <button 
              onClick={() => {
                if (navigator.geolocation) {
                  navigator.geolocation.getCurrentPosition((pos) => {
                    const newCoords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
                    if (isValidCoords(newCoords)) {
                      setLocation(newCoords);
                    }
                  });
                }
              }}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl hover:border-brand-black transition-all shadow-xl"
              title="Recenter"
            >
              <Navigation className="w-5 h-5" />
            </button>
            <button 
              onClick={handleShowPersonalized}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl hover:border-brand-black transition-all shadow-xl"
              title={t.personalized}
            >
              <Sparkles className="w-5 h-5 text-brand-accent" />
            </button>
            <button 
              onClick={() => user ? setShowSettings(true) : loginWithGoogle()}
              className="p-4 bg-brand-black text-brand-white rounded-2xl transition-all flex items-center gap-3 shadow-2xl"
            >
              {user ? (
                <img src={user.photoURL || ''} alt="Profile" className="w-5 h-5 rounded-full" />
              ) : (
                <UserIcon className="w-5 h-5" />
              )}
              <span className="font-display font-medium text-xs tracking-wide">Account</span>
            </button>
          </div>

          {/* Mobile Navigation Toggle */}
          <div className="md:hidden">
            <button 
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-4 bg-brand-black text-brand-white rounded-2xl shadow-2xl flex items-center gap-2"
            >
              <Menu className="w-5 h-5" />
              <span className="font-display font-medium text-xs tracking-wide">Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-24 right-6 z-40 md:hidden flex flex-col gap-3 items-end"
          >
            <button 
              onClick={() => { setShowAR(true); setIsMenuOpen(false); }}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl shadow-xl flex items-center gap-3 w-48 justify-end"
            >
              <span className="font-display font-medium text-xs tracking-wide">{t.arView}</span>
              <Camera className="w-5 h-5" />
            </button>
            <button 
              onClick={() => { user ? setShowAddPlace(true) : loginWithGoogle(); setIsMenuOpen(false); }}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl shadow-xl flex items-center gap-3 w-48 justify-end"
            >
              <span className="font-display font-medium text-xs tracking-wide">{t.addPlace}</span>
              <Plus className="w-5 h-5" />
            </button>
            <button 
              onClick={handleShowPersonalized}
              className="p-4 bg-white text-brand-black border border-brand-black/5 rounded-2xl shadow-xl flex items-center gap-3 w-48 justify-end"
            >
              <span className="font-display font-medium text-xs tracking-wide">{t.personalized}</span>
              <Sparkles className="w-5 h-5 text-brand-accent" />
            </button>
            <button 
              onClick={() => { user ? setShowSettings(true) : loginWithGoogle(); setIsMenuOpen(false); }}
              className="p-4 bg-brand-black text-brand-white rounded-2xl shadow-2xl flex items-center gap-3 w-48 justify-end"
            >
              <span className="font-display font-medium text-xs tracking-wide">Account</span>
              {user ? (
                <img src={user.photoURL || ''} alt="Profile" className="w-5 h-5 rounded-full" />
              ) : (
                <UserIcon className="w-5 h-5" />
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map Container */}
      <div className="absolute inset-0 z-0">
        {location && (
          <MapContainer 
            center={location} 
            zoom={15} 
            zoomControl={false}
            className="h-full w-full"
            preferCanvas={true}
            zoomAnimation={true}
            markerZoomAnimation={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapViewHandler center={location} selectedPlace={selectedPlace} onMoveEnd={handleMapMoveEnd} />
            
            {memoizedMarkers}

            {/* Current Location Marker */}
            {isValidCoords(location) && (
              <Marker position={location} icon={L.divIcon({
                className: 'current-location-marker',
                html: `<div class="w-4 h-4 bg-brand-accent rounded-full border-2 border-white shadow-lg animate-pulse"></div>`
              })} />
            )}
          </MapContainer>
        )}
      </div>

      {/* Discovery Button */}
      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-4">
        <AnimatePresence>
          {showSearchButton && isValidCoords(mapCenter) && (
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={() => discoverPlaces(mapCenter)}
              className="px-6 py-3 bg-brand-accent text-brand-white rounded-full shadow-xl flex items-center gap-2 hover:scale-105 transition-transform"
            >
              <MapIcon className="w-4 h-4" />
              <span className="text-sm font-medium">{t.searchThisArea}</span>
            </motion.button>
          )}
        </AnimatePresence>

        <button
          onClick={() => discoverPlaces()}
          disabled={loading}
          className={cn(
            "px-12 py-6 bg-brand-black text-brand-white rounded-[2rem] flex items-center gap-4 transition-all hover:bg-brand-accent active:scale-95 shadow-2xl",
            loading && "opacity-80 cursor-not-allowed"
          )}
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-brand-white/30 border-t-brand-white rounded-full animate-spin" />
          ) : (
            <Compass className="w-6 h-6" />
          )}
          <span className="font-display font-semibold text-sm tracking-wide">
            {loading ? t.loading : t.nearbyInspiration}
          </span>
        </button>
      </div>

      {/* Place Details Overlay */}
      <AnimatePresence>
        {selectedPlace && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="absolute inset-x-0 bottom-0 z-50 bg-brand-white rounded-t-[2.5rem] shadow-[0_-20px_50px_rgba(0,0,0,0.15)] max-h-[85vh] overflow-y-auto border-t-2 border-brand-black/10"
          >
            <div className="sticky top-0 bg-brand-white/95 backdrop-blur-md p-8 flex justify-between items-center border-b border-brand-black/5 z-[60]">
              <div className="flex items-center gap-5">
                <div className="p-4 bg-brand-black text-brand-white rounded-2xl shadow-lg">
                  {selectedPlace.category === 'cafe' && <Coffee className="w-6 h-6" />}
                  {selectedPlace.category === 'architecture' && <Building2 className="w-6 h-6" />}
                  {selectedPlace.category === 'shop' && <ShoppingBag className="w-6 h-6" />}
                  {selectedPlace.category === 'gallery' && <Palette className="w-6 h-6" />}
                  {selectedPlace.category === 'studio' && <PenTool className="w-6 h-6" />}
                  {selectedPlace.category === 'park' && <Trees className="w-6 h-6" />}
                  {selectedPlace.category === 'library' && <LibraryIcon className="w-6 h-6" />}
                  {selectedPlace.category === 'hotel' && <Hotel className="w-6 h-6" />}
                  {selectedPlace.category === 'restaurant' && <Utensils className="w-6 h-6" />}
                  {selectedPlace.category === 'landmark' && <MapPin className="w-6 h-6" />}
                </div>
                <div>
                  <h2 className="text-3xl font-display font-semibold tracking-tight">{selectedPlace.name}</h2>
                  <p className="text-[10px] font-mono text-gray-400 uppercase tracking-[0.4em] font-bold">{t[selectedPlace.category]}</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedPlace(null)}
                className="p-3 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="p-8 space-y-8">
              <div className="space-y-4">
                {selectedPlace.auraScores ? (
                  <AuraVisualization scores={selectedPlace.auraScores} name={selectedPlace.name} />
                ) : (
                  <div className="aspect-video w-full rounded-[2rem] overflow-hidden shadow-lg bg-brand-black flex flex-col items-center justify-center p-8 text-center relative">
                    <div className="text-brand-white/10 text-6xl font-display mb-4 select-none">Aura</div>
                    <p className="text-brand-white/60 text-sm font-medium uppercase tracking-widest mb-6">
                      {selectedPlace.name}
                    </p>
                  </div>
                )}
                
                <div className="flex justify-center">
                  <a 
                    href={`https://www.google.com/search?q=${encodeURIComponent(selectedPlace.name)}+${selectedPlace.address}+photography&tbm=isch`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-5 bg-brand-black text-brand-white rounded-2xl font-display font-semibold text-xs tracking-widest hover:bg-brand-accent transition-all flex items-center justify-center gap-3 shadow-xl"
                  >
                    <Camera className="w-4 h-4" />
                    SEARCH PHOTOGRAPHY
                  </a>
                </div>
              </div>

              {location && (
                <div className="bg-white border border-brand-black/5 p-8 rounded-[2rem] flex items-center justify-center gap-12 shadow-sm">
                  <div className="flex flex-col items-center gap-2">
                    <Navigation className="w-5 h-5 text-brand-accent mb-1" />
                    <span className="text-[9px] font-mono font-bold uppercase tracking-[0.2em] text-gray-400">DISTANCE</span>
                    <span className="font-display text-lg font-semibold">{formatDistance(calculateDistance(location[0], location[1], selectedPlace.lat, selectedPlace.lng), 'km')}</span>
                  </div>
                  <div className="w-px h-12 bg-brand-black/5" />
                  <div className="flex flex-col items-center gap-2">
                    <Compass className="w-5 h-5 text-brand-accent mb-1" />
                    <span className="text-[9px] font-mono font-bold uppercase tracking-[0.2em] text-gray-400">WALKING</span>
                    <span className="font-display text-lg font-semibold">{formatDistance(calculateDistance(location[0], location[1], selectedPlace.lat, selectedPlace.lng), 'min')}</span>
                  </div>
                </div>
              )}

              <section className="flex items-center justify-between bg-white border border-brand-black/5 p-8 rounded-[2rem] shadow-sm">
                <div className="flex items-center gap-10">
                  <button 
                    onClick={() => handleLike(selectedPlace.id)}
                    className="flex items-center gap-3 group"
                  >
                    <Heart className={cn("w-7 h-7 transition-colors", selectedPlace.likesCount ? "text-brand-accent fill-current" : "text-gray-300 group-hover:text-brand-accent")} />
                    <span className="font-display text-lg font-semibold">{selectedPlace.likesCount || 0}</span>
                  </button>
                  <div className="flex items-center gap-3">
                    <MessageCircle className="w-7 h-7 text-gray-300" />
                    <span className="font-display text-lg font-semibold">{comments.length}</span>
                  </div>
                </div>
                {selectedPlace.creatorName && (
                  <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.3em] text-gray-400">
                    <span>BY</span>
                    <span className="text-brand-black font-bold">{selectedPlace.creatorName}</span>
                  </div>
                )}
              </section>

              <section>
                <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4 flex items-center gap-2">
                  <Info className="w-4 h-4" /> {t.inspiration}
                </h3>
                <div className="markdown-body text-lg leading-relaxed text-gray-800">
                  <Markdown>{selectedPlace.description}</Markdown>
                </div>
              </section>

              <section className="bg-brand-black text-brand-white p-12 rounded-[2.5rem] shadow-2xl">
                <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.5em] text-brand-white/30 mb-8 flex items-center gap-4">
                  <Compass className="w-5 h-5" /> {t.artistNote}
                </h3>
                <p className="text-3xl font-display font-medium leading-tight tracking-tight opacity-95">
                  "{selectedPlace.artistNote}"
                </p>
              </section>

              {/* Comments Section */}
              <section className="space-y-6">
                <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 flex items-center gap-2">
                  <MessageCircle className="w-4 h-4" /> {t.comments}
                </h3>
                
                {user ? (
                  <form onSubmit={handleComment} className="flex gap-3">
                    <input
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Add a comment..."
                      className="flex-1 p-4 bg-gray-50 rounded-2xl border border-transparent focus:border-brand-black outline-none transition-all text-sm"
                    />
                    <button 
                      type="submit"
                      className="px-6 bg-brand-black text-brand-white rounded-2xl font-medium text-sm"
                    >
                      {t.submit}
                    </button>
                  </form>
                ) : (
                  <button 
                    onClick={loginWithGoogle}
                    className="w-full p-4 bg-gray-50 rounded-2xl text-gray-400 text-sm italic"
                  >
                    Login to join the conversation...
                  </button>
                )}

                <div className="space-y-4">
                  {comments.map((comment) => (
                    <div key={comment.id} className="flex gap-3 p-4 bg-gray-50/50 rounded-2xl">
                      <img src={comment.userPhoto} alt={comment.userName} className="w-8 h-8 rounded-full" />
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold">{comment.userName}</span>
                          <span className="text-[10px] text-gray-400">
                            {comment.createdAt?.toDate().toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700">{comment.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-4">
                <div className="flex items-center gap-3 text-gray-600">
                  <MapIcon className="w-5 h-5" />
                  <span className="text-sm">{selectedPlace.address}</span>
                </div>
                <div className="flex flex-col gap-3">
                  {selectedPlace.naverMapUrl && (
                    <a 
                      href={selectedPlace.naverMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-4 bg-[#03C75A] text-white rounded-2xl flex items-center justify-center gap-2 font-bold hover:opacity-90 transition-opacity shadow-lg shadow-[#03C75A]/20"
                    >
                      <MapIcon className="w-5 h-5" />
                      {t.naverMap}
                    </a>
                  )}
                  {selectedPlace.kakaoMapUrl && (
                    <a 
                      href={selectedPlace.kakaoMapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-4 bg-[#FEE500] text-[#3C1E1E] rounded-2xl flex items-center justify-center gap-2 font-bold hover:opacity-90 transition-opacity shadow-lg shadow-[#FEE500]/20"
                    >
                      <MapIcon className="w-5 h-5" />
                      {t.kakaoMap}
                    </a>
                  )}
                  <a 
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedPlace.name)}+${selectedPlace.lat},${selectedPlace.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-4 bg-brand-accent text-brand-white rounded-2xl flex items-center justify-center gap-2 font-medium hover:opacity-90 transition-opacity shadow-lg shadow-brand-accent/20"
                  >
                    <Navigation className="w-5 h-5" />
                    Google Maps
                  </a>
                </div>
              </section>

              {selectedPlace.sources.length > 0 && (
                <section>
                  <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">Sources</h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedPlace.sources.map((source, i) => (
                      <a 
                        key={i} 
                        href={source} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-xs text-brand-accent hover:underline truncate max-w-[200px]"
                      >
                        {new URL(source).hostname}
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-brand-black/60 backdrop-blur-sm flex items-center justify-end"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="bg-brand-white w-full max-w-md h-full shadow-2xl border-l border-brand-black/10 overflow-y-auto custom-scrollbar"
            >
              <div className="p-12 space-y-12">
                <div className="flex justify-between items-center">
                  <h2 className="text-4xl font-display font-semibold tracking-tight">{t.settings}</h2>
                  <button 
                    onClick={() => setShowSettings(false)}
                    className="p-3 hover:bg-gray-100 rounded-full transition-all"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <div className="space-y-10">
                  <div>
                    <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-6 block">
                      {t.language}
                    </label>
                    <div className="space-y-3">
                      {(['ko', 'en', 'ja'] as Language[]).map((l) => (
                        <button
                          key={l}
                          onClick={() => handleLanguageSelect(l)}
                          className={cn(
                            "w-full py-6 px-8 bg-white border rounded-3xl transition-all text-left flex items-center justify-between group",
                            lang === l 
                              ? "bg-brand-black text-brand-white border-brand-black shadow-xl" 
                              : "bg-white border-brand-black/5 text-gray-500 hover:border-brand-black/20 shadow-sm"
                          )}
                        >
                          <span className="font-display font-medium text-sm uppercase tracking-widest">
                            {l === 'ko' ? '한국어' : l === 'en' ? 'English' : '日本語'}
                          </span>
                          {lang === l && <Globe className="w-4 h-4" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-6 block">
                      {t.searchRadius}
                    </label>
                    <div className="bg-white p-8 rounded-3xl border border-brand-black/5 shadow-sm space-y-8">
                      <input
                        type="range"
                        min="0.5"
                        max="10"
                        step="0.5"
                        value={searchRadius}
                        onChange={(e) => setSearchRadius(parseFloat(e.target.value))}
                        className="w-full h-1 bg-brand-black/10 appearance-none cursor-pointer accent-brand-black"
                      />
                      <div className="flex justify-between font-mono text-[10px] font-bold text-gray-400 tracking-widest">
                        <span>0.5KM</span>
                        <span className="text-brand-black text-sm">{searchRadius}KM</span>
                        <span>10KM</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-mono font-bold uppercase tracking-[0.4em] text-gray-400 mb-6 block">
                      {t.distanceUnit}
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => setDistanceUnit('km')}
                        className={cn(
                          "py-6 bg-white border rounded-3xl transition-all font-display font-medium text-xs uppercase tracking-widest shadow-sm",
                          distanceUnit === 'km' 
                            ? "bg-brand-black text-brand-white border-brand-black shadow-xl" 
                            : "bg-white border-brand-black/5 text-gray-500 hover:border-brand-black/20"
                        )}
                      >
                        {t.km}
                      </button>
                      <button
                        onClick={() => setDistanceUnit('min')}
                        className={cn(
                          "py-6 bg-white border rounded-3xl transition-all font-display font-medium text-xs uppercase tracking-widest shadow-sm",
                          distanceUnit === 'min' 
                            ? "bg-brand-black text-brand-white border-brand-black shadow-xl" 
                            : "bg-white border-brand-black/5 text-gray-500 hover:border-brand-black/20"
                        )}
                      >
                        {t.walkingMinutes}
                      </button>
                    </div>
                  </div>

                  {user && (
                    <button 
                      onClick={() => logout()}
                      className="w-full py-6 bg-white border border-red-100 text-red-500 rounded-3xl font-display font-semibold text-xs uppercase tracking-[0.3em] hover:bg-red-50 transition-colors shadow-sm"
                    >
                      {t.logout}
                    </button>
                  )}
                </div>

                <button
                  onClick={() => setShowSettings(false)}
                  className="w-full mt-12 py-6 bg-brand-black text-brand-white rounded-3xl font-display font-bold text-sm uppercase tracking-[0.4em] hover:bg-brand-accent transition-all shadow-2xl"
                >
                  DONE
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AR Viewfinder */}
      <AnimatePresence>
        {showAR && location && (
          <ARViewfinder 
            places={places} 
            userLocation={location} 
            distanceUnit={distanceUnit}
            onClose={() => setShowAR(false)}
            onSelectPlace={(p) => {
              setSelectedPlace(p);
              setShowAR(false);
            }}
          />
        )}
      </AnimatePresence>

      {/* Add Place Modal */}
      <AnimatePresence>
        {showAddPlace && location && (
          <AddPlaceModal 
            t={t} 
            onClose={() => setShowAddPlace(false)} 
            onSubmit={handleAddPlace}
            location={location}
          />
        )}
      </AnimatePresence>

      {/* Personalized Recommendations Modal */}
      <AnimatePresence>
        {showPersonalized && (
          <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-brand-white w-full max-w-lg p-12 border border-brand-black/5 rounded-[3rem] relative overflow-hidden max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl"
            >
              <div className="absolute top-0 left-0 w-full h-1.5 bg-brand-accent" />
              
              <div className="flex justify-between items-center mb-12">
                <div className="flex items-center gap-5">
                  <Sparkles className="w-8 h-8 text-brand-accent" />
                  <h2 className="text-3xl font-display font-semibold tracking-tight">{t.personalized}</h2>
                </div>
                <button onClick={() => setShowPersonalized(false)} className="p-3 hover:bg-gray-100 rounded-full">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-10">
                {personaLoading ? (
                  <div className="py-20 flex flex-col items-center gap-8">
                    <div className="w-10 h-10 border-2 border-brand-accent border-t-transparent rounded-full animate-spin" />
                    <p className="text-[10px] font-mono uppercase tracking-[0.5em] text-gray-400 animate-pulse">Synthesizing design aura...</p>
                  </div>
                ) : (
                  <div className="space-y-10">
                    <div className="bg-white border border-brand-black/5 p-10 rounded-[2rem] shadow-sm">
                      <div className="markdown-body text-xl leading-relaxed text-gray-800 font-display font-medium italic">
                        <Markdown>{persona}</Markdown>
                      </div>
                    </div>
                    <button 
                      onClick={() => setShowPersonalized(false)}
                      className="w-full py-6 bg-brand-black text-brand-white rounded-3xl font-display font-bold text-sm uppercase tracking-[0.4em] hover:bg-brand-accent transition-all shadow-xl"
                    >
                      DISMISS
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[110] bg-red-500 text-white px-6 py-3 rounded-full shadow-lg flex items-center gap-2"
          >
            <Info className="w-4 h-4" />
            <span className="text-sm font-medium">{error}</span>
            <button onClick={() => setError(null)} className="ml-2 hover:opacity-70">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
