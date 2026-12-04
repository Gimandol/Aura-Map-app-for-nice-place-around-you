/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Map as MapIcon,
  Settings,
  Compass,
  ChevronRight,
  X,
  Info,
  Navigation,
  Camera,
  Plus,
  User as UserIcon,
  Sparkles,
  Menu,
  ListFilter,
  RefreshCw,
  MapPin,
} from 'lucide-react';
import Markdown from 'react-markdown';
import {
  Language,
  translations,
  Place,
  PlaceCategory,
  PLACE_CATEGORIES,
} from './types';
import {
  fetchAestheticPlaces,
  fetchPersonalizedRecommendations,
  MissingApiKeyError,
} from './services/geminiService';
import { cn, calculateDistance, mergeUniquePlaces, sanitizeFirestoreId } from './lib/utils';
import { auth, db, loginWithGoogle, logout } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  addDoc,
  query,
  onSnapshot,
  orderBy,
  limit,
  updateDoc,
  doc,
  increment,
  setDoc,
  serverTimestamp,
  getDoc,
  getDocs,
} from 'firebase/firestore';
import { ARViewfinder } from './components/ARViewfinder';
import { AddPlaceModal } from './components/AddPlaceModal';
import { CATEGORY_COLOR_MAP, CATEGORY_SVG_MAP, PlaceCategoryIcon } from './components/PlaceIcon';
import { PlaceDetailSheet } from './components/PlaceDetailSheet';
import { PlacesListDrawer } from './components/PlacesListDrawer';
import { SettingsDrawer } from './components/SettingsDrawer';

const isValidCoords = (coords: any): coords is [number, number] => {
  return (
    Array.isArray(coords) &&
    coords.length === 2 &&
    typeof coords[0] === 'number' &&
    typeof coords[1] === 'number' &&
    Number.isFinite(coords[0]) &&
    Number.isFinite(coords[1])
  );
};

// Pre-cached Leaflet DivIcons per (category, selected) so markers never re-allocate DOM templates unnecessarily
const markerIconCache = new Map<string, L.DivIcon>();

function getCategoryMarkerIcon(category: PlaceCategory, isSelected: boolean): L.DivIcon {
  const key = `${category}:${isSelected ? '1' : '0'}`;
  const cached = markerIconCache.get(key);
  if (cached) return cached;

  const svg = CATEGORY_SVG_MAP[category] || CATEGORY_SVG_MAP.landmark;
  const bgColor = isSelected ? '#e65100' : CATEGORY_COLOR_MAP[category] || '#1a1a1a';
  const icon = L.divIcon({
    className: 'custom-marker',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    html: `<div style="background-color:${bgColor};" class="w-9 h-9 text-white ${
      isSelected
        ? 'scale-125 ring-4 ring-brand-accent/40'
        : 'hover:scale-110'
    } rounded-full flex items-center justify-center shadow-lg border-2 border-white transition-transform">${svg}</div>`,
  });

  markerIconCache.set(key, icon);
  return icon;
}

const currentLocationIcon = L.divIcon({
  className: 'current-location-marker',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  html: `<div class="w-4 h-4 bg-brand-accent rounded-full border-2 border-white shadow-lg animate-pulse"></div>`,
});

const pickedLocationIcon = L.divIcon({
  className: 'picked-location-marker',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  html: `<div class="w-7 h-7 bg-brand-accent text-white rounded-full border-2 border-white shadow-xl flex items-center justify-center">📍</div>`,
});

function MapController({
  flyTarget,
  selectedPlace,
  isPickingLocation,
  onMoveEnd,
  onPickLocation,
}: {
  flyTarget: { coords: [number, number]; seq: number } | null;
  selectedPlace: Place | null;
  isPickingLocation: boolean;
  onMoveEnd: (lat: number, lng: number) => void;
  onPickLocation: (coords: [number, number]) => void;
}) {
  const map = useMap();

  useEffect(() => {
    if (flyTarget && isValidCoords(flyTarget.coords)) {
      map.flyTo(flyTarget.coords, 15, { duration: 1.1, easeLinearity: 0.25 });
    }
  }, [flyTarget, map]);

  useEffect(() => {
    if (selectedPlace && Number.isFinite(selectedPlace.lat) && Number.isFinite(selectedPlace.lng)) {
      map.flyTo([selectedPlace.lat, selectedPlace.lng], Math.max(map.getZoom(), 16), {
        duration: 0.9,
        easeLinearity: 0.25,
      });
    }
  }, [selectedPlace?.id, map]);

  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 300);
    return () => clearTimeout(timer);
  }, [map]);

  useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      onMoveEnd(c.lat, c.lng);
    },
    click: (e) => {
      if (isPickingLocation) {
        onPickLocation([e.latlng.lat, e.latlng.lng]);
      }
    },
  });

  return null;
}

export default function App() {
  const [lang, setLang] = useState<Language | null>(() => {
    const saved = localStorage.getItem('aura-lang') as Language | null;
    return saved && translations[saved] ? saved : null;
  });
  const [searchRadius, setSearchRadius] = useState<number>(() => {
    const saved = Number(localStorage.getItem('aura-radius'));
    return Number.isFinite(saved) && saved >= 0.5 && saved <= 10 ? saved : 1.5;
  });
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'min'>(() => {
    const saved = localStorage.getItem('aura-unit');
    return saved === 'min' ? 'min' : 'km';
  });

  const [showSettings, setShowSettings] = useState(false);
  const [showListDrawer, setShowListDrawer] = useState(false);
  const [location, setLocation] = useState<[number, number] | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ coords: [number, number]; seq: number } | null>(
    null
  );
  const [lastSearchedCenter, setLastSearchedCenter] = useState<[number, number] | null>(null);
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'info' } | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [showSearchButton, setShowSearchButton] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [showAR, setShowAR] = useState(false);
  const [showAddPlace, setShowAddPlace] = useState(false);
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [pickedLocation, setPickedLocation] = useState<[number, number] | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [showPersonalized, setShowPersonalized] = useState(false);
  const [persona, setPersona] = useState('');
  const [personaLoading, setPersonaLoading] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const initialDiscoveryDoneRef = useRef(false);
  const t = lang ? translations[lang] : translations.ko;

  const showNotice = useCallback((message: string, type: 'error' | 'info' = 'info') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const selectedPlace = useMemo(
    () => places.find((p) => p.id === selectedPlaceId) || null,
    [places, selectedPlaceId]
  );

  const filteredPlaces = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return places.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.address || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.artistNote || '').toLowerCase().includes(q)
      );
    });
  }, [places, selectedCategory, searchQuery]);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        setDoc(
          doc(db, 'users', u.uid),
          {
            uid: u.uid,
            displayName: u.displayName,
            photoURL: u.photoURL,
            email: u.email,
            lastLogin: serverTimestamp(),
          },
          { merge: true }
        ).catch((err) => console.warn('User profile sync skipped:', err));
      }
    });
    return () => unsubscribe();
  }, []);

  // Fetch Community Places
  useEffect(() => {
    const q = query(collection(db, 'places'), orderBy('createdAt', 'desc'), limit(60));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const communityPlaces = snapshot.docs.map((d) => ({
          id: d.id,
          isPersisted: true,
          ...(d.data() as Omit<Place, 'id'>),
        }));
        setPlaces((prev) => mergeUniquePlaces(communityPlaces, prev));
      },
      (err) => {
        console.warn('Firestore community places unavailable:', err);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch Comments for Selected Place
  useEffect(() => {
    if (!selectedPlaceId) {
      setComments([]);
      return;
    }
    const safeDocId = sanitizeFirestoreId(selectedPlaceId);
    try {
      const q = query(
        collection(db, 'places', safeDocId, 'comments'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          setComments(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        },
        () => setComments([])
      );
      return () => unsubscribe();
    } catch (err) {
      console.warn('Comments listener skipped:', err);
      setComments([]);
    }
  }, [selectedPlaceId]);

  // Geolocation on mount
  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation([37.5665, 126.978]);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: [number, number] = [
          position.coords.latitude || 37.5665,
          position.coords.longitude || 126.978,
        ];
        setLocation(coords);
        setMapCenter(coords);
      },
      (err) => {
        console.warn('Geolocation fallback:', err);
        showNotice(t.errorLocation, 'info');
        const fallback: [number, number] = [37.5665, 126.978];
        setLocation(fallback);
        setMapCenter(fallback);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  }, []);

  const logActivity = useCallback(
    async (type: string, place?: Place, queryText?: string) => {
      if (!user) return;
      try {
        await addDoc(collection(db, `users/${user.uid}/activity`), {
          userId: user.uid,
          type,
          placeId: place?.id || null,
          placeName: place?.name || null,
          query: queryText || null,
          timestamp: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Activity log error:', err);
      }
    },
    [user]
  );

  const discoverPlaces = useCallback(
    async (customLocation?: [number, number], forceRefresh = false) => {
      const targetLocation = customLocation || mapCenter || location;
      if (!targetLocation || !lang) return;
      setLoading(true);
      setShowSearchButton(false);
      setLastSearchedCenter(targetLocation);

      try {
        const results = await fetchAestheticPlaces(
          targetLocation[0],
          targetLocation[1],
          lang,
          searchRadius,
          { forceRefresh }
        );
        if (results.length === 0) {
          showNotice(t.noResults, 'info');
        } else {
          setPlaces((prev) => mergeUniquePlaces(prev, results));
        }
        logActivity('search', undefined, `${targetLocation[0].toFixed(4)},${targetLocation[1].toFixed(4)}`);
      } catch (err: any) {
        if (err instanceof MissingApiKeyError || err?.message === 'MISSING_API_KEY') {
          showNotice(t.apiKeyMissing, 'error');
        } else {
          console.error('Discover places error:', err);
          showNotice('공간 탐색 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.', 'error');
        }
      } finally {
        setLoading(false);
      }
    },
    [location, mapCenter, lang, searchRadius, logActivity, showNotice, t.noResults, t.apiKeyMissing]
  );

  // Trigger initial discovery once location + language are ready
  useEffect(() => {
    if (location && lang && !initialDiscoveryDoneRef.current) {
      initialDiscoveryDoneRef.current = true;
      discoverPlaces(location);
    }
  }, [location, lang, discoverPlaces]);

  const handleMapMoveEnd = useCallback(
    (lat: number, lng: number) => {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      setMapCenter([lat, lng]);
      const ref = lastSearchedCenter || location;
      if (isValidCoords(ref)) {
        const movedMeters = calculateDistance(lat, lng, ref[0], ref[1]);
        if (movedMeters > Math.max(350, searchRadius * 400)) {
          setShowSearchButton(true);
        }
      }
    },
    [lastSearchedCenter, location, searchRadius]
  );

  const handleRecenter = useCallback(() => {
    if (!navigator.geolocation) {
      if (location) setFlyTarget({ coords: location, seq: Date.now() });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        if (isValidCoords(coords)) {
          setLocation(coords);
          setFlyTarget({ coords, seq: Date.now() });
        }
      },
      () => {
        if (location) setFlyTarget({ coords: location, seq: Date.now() });
      },
      { timeout: 6000 }
    );
  }, [location]);

  // Ensure an AI-generated place exists in Firestore before attaching likes/comments
  const ensurePlacePersisted = async (place: Place) => {
    if (!user) return;
    const safeDocId = sanitizeFirestoreId(place.id);
    const placeRef = doc(db, 'places', safeDocId);
    const snap = await getDoc(placeRef);
    if (!snap.exists()) {
      await setDoc(placeRef, {
        name: place.name,
        description: place.description || '',
        category: place.category,
        lat: place.lat,
        lng: place.lng,
        address: place.address || '',
        artistNote: place.artistNote || '',
        sources: place.sources || [],
        naverMapUrl: place.naverMapUrl || null,
        kakaoMapUrl: place.kakaoMapUrl || null,
        auraScores: place.auraScores || null,
        creatorId: user.uid,
        creatorName: user.displayName || 'Aura Explorer',
        likesCount: place.likesCount || 0,
        isAiGenerated: Boolean(place.isAiGenerated),
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleLike = async (place: Place) => {
    if (!user) {
      // Optimistic local bookmark/like when logged out + prompt
      if (likedIds.has(place.id)) return;
      setLikedIds((prev) => new Set(prev).add(place.id));
      setPlaces((prev) =>
        prev.map((p) => (p.id === place.id ? { ...p, likesCount: (p.likesCount || 0) + 1 } : p))
      );
      return;
    }

    if (likedIds.has(place.id)) return;
    setLikedIds((prev) => new Set(prev).add(place.id));
    setPlaces((prev) =>
      prev.map((p) => (p.id === place.id ? { ...p, likesCount: (p.likesCount || 0) + 1 } : p))
    );

    try {
      const safeDocId = sanitizeFirestoreId(place.id);
      await ensurePlacePersisted(place);
      const likeRef = doc(db, 'places', safeDocId, 'likes', user.uid);
      const likeDoc = await getDoc(likeRef);
      if (!likeDoc.exists()) {
        await setDoc(likeRef, { userId: user.uid, createdAt: serverTimestamp() });
        await updateDoc(doc(db, 'places', safeDocId), { likesCount: increment(1) });
      }
      logActivity('like', place);
    } catch (err) {
      console.error('Like error:', err);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedPlace || !newComment.trim()) return;
    const commentText = newComment.trim();
    setNewComment('');
    try {
      const safeDocId = sanitizeFirestoreId(selectedPlace.id);
      await ensurePlacePersisted(selectedPlace);
      await addDoc(collection(db, 'places', safeDocId, 'comments'), {
        userId: user.uid,
        userName: user.displayName || '익명',
        userPhoto: user.photoURL || '',
        text: commentText,
        createdAt: serverTimestamp(),
      });
      logActivity('comment', selectedPlace);
    } catch (err) {
      console.error('Comment error:', err);
      showNotice('댓글 등록에 실패했습니다.', 'error');
    }
  };

  const handleAddPlace = async (data: any) => {
    if (!user) return;
    try {
      setLoading(true);
      const docRef = await addDoc(collection(db, 'places'), {
        ...data,
        creatorId: user.uid,
        creatorName: user.displayName || 'User',
        createdAt: serverTimestamp(),
      });
      const createdPlace: Place = {
        ...data,
        id: docRef.id,
        creatorId: user.uid,
        creatorName: user.displayName || 'User',
        isPersisted: true,
      };
      setPlaces((prev) => mergeUniquePlaces([createdPlace], prev));
      setSelectedPlaceId(docRef.id);
      setShowAddPlace(false);
      setPickedLocation(null);
      showNotice('새 공간이 등록되었습니다!', 'info');
    } catch (err) {
      console.error('Add place error:', err);
      showNotice('장소 등록에 실패했습니다. 사진 크기나 권한을 확인해주세요.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleShowPersonalized = async () => {
    if (!lang) return;
    setShowPersonalized(true);
    setPersonaLoading(true);
    try {
      let activities: any[] = [];
      if (user) {
        const activityRef = collection(db, `users/${user.uid}/activity`);
        const q = query(activityRef, orderBy('timestamp', 'desc'), limit(20));
        const snapshot = await getDocs(q);
        activities = snapshot.docs.map((d) => d.data());
      }
      if (activities.length === 0 && places.length > 0) {
        // Fallback to currently explored/liked places even without Firebase login!
        activities = places.slice(0, 8).map((p) => ({
          type: likedIds.has(p.id) ? 'liked' : 'viewed',
          placeName: `${p.name} (${p.category})`,
        }));
      }
      if (activities.length === 0) {
        setPersona('먼저 주변 공간을 몇 곳 탐색하거나 좋아요를 눌러보세요!');
      } else {
        const result = await fetchPersonalizedRecommendations(activities, lang);
        setPersona(result || '추천 결과를 생성하지 못했습니다.');
      }
    } catch (err: any) {
      if (err instanceof MissingApiKeyError || err?.message === 'MISSING_API_KEY') {
        setPersona(t.apiKeyMissing);
      } else {
        console.error('Personalization error:', err);
        setPersona('현재 취향 분석을 불러올 수 없습니다.');
      }
    } finally {
      setPersonaLoading(false);
    }
  };

  const handleLanguageSelect = (selected: Language) => {
    setLang(selected);
    localStorage.setItem('aura-lang', selected);
  };

  const handleRadiusChange = (r: number) => {
    setSearchRadius(r);
    localStorage.setItem('aura-radius', String(r));
  };

  const handleDistanceUnitChange = (u: 'km' | 'min') => {
    setDistanceUnit(u);
    localStorage.setItem('aura-unit', u);
  };

  const renderedMarkers = useMemo(
    () =>
      filteredPlaces
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
        .map((place) => (
          <Marker
            key={place.id}
            position={[place.lat, place.lng]}
            title={place.name}
            icon={getCategoryMarkerIcon(place.category, selectedPlaceId === place.id)}
            eventHandlers={{
              click: () => {
                setSelectedPlaceId(place.id);
                logActivity('view', place);
              },
            }}
          />
        )),
    [filteredPlaces, selectedPlaceId, logActivity]
  );

  if (!lang) {
    return (
      <div className="fixed inset-0 bg-brand-white flex flex-col items-center justify-center p-6 text-brand-black z-50">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-12 max-w-md w-full"
        >
          <div className="space-y-3">
            <h1 className="text-8xl font-display font-semibold tracking-tighter">Aura</h1>
            <p className="text-xs font-sans tracking-wide text-gray-500">
              내 주변의 감각적인 공간 탐색
            </p>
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
        <p className="mt-8 text-sm font-display tracking-widest text-gray-400 uppercase">
          {t.loading}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full overflow-hidden bg-brand-white font-sans select-none">
      {/* Top Header + Category Filter Chips */}
      <header className="absolute top-0 left-0 right-0 z-40 px-5 pt-5 pb-8 sm:px-7 sm:pt-6 space-y-3 pointer-events-none bg-gradient-to-b from-brand-white/85 via-brand-white/45 to-transparent">
        <div className="flex justify-between items-center">
          <div className="pointer-events-auto flex items-center gap-4">
            <h1 className="text-3xl sm:text-4xl font-display font-semibold tracking-tighter text-brand-black drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
              Aura
            </h1>
            <button
              onClick={() => setShowListDrawer(true)}
              className="flex items-center gap-1.5 text-brand-black/80 hover:text-brand-accent transition-colors py-1"
              title={t.listView}
            >
              <ListFilter className="w-4 h-4" />
              <span className="text-xs font-display font-semibold tracking-tight">{t.listView}</span>
              <span className="text-[11px] font-mono font-bold text-brand-accent">
                {filteredPlaces.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1 pointer-events-auto">
            {/* Desktop Bare Icon Actions */}
            <div className="hidden md:flex items-center gap-4">
              <button
                onClick={() => setShowAR(true)}
                className="p-1.5 text-brand-black/85 hover:text-brand-accent hover:scale-110 active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title={t.arView}
              >
                <Camera className="w-[22px] h-[22px] stroke-[1.8]" />
              </button>
              <button
                onClick={() => (user ? setShowAddPlace(true) : loginWithGoogle())}
                className="p-1.5 text-brand-black/85 hover:text-brand-accent hover:scale-110 active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title={t.addPlace}
              >
                <Plus className="w-[23px] h-[23px] stroke-[2]" />
              </button>
              <button
                onClick={handleRecenter}
                className="p-1.5 text-brand-black/85 hover:text-brand-accent hover:scale-110 active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title={t.recenter}
              >
                <Navigation className="w-[20px] h-[20px] stroke-[1.8]" />
              </button>
              <button
                onClick={handleShowPersonalized}
                className="p-1.5 text-brand-accent hover:scale-110 active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title={t.personalized}
              >
                <Sparkles className="w-[21px] h-[21px] stroke-[1.8]" />
              </button>
              <button
                onClick={() => setShowSettings(true)}
                className="p-1.5 text-brand-black/85 hover:text-brand-accent hover:scale-110 active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title={t.settings}
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Profile"
                    className="w-6 h-6 rounded-full ring-2 ring-white shadow-sm"
                  />
                ) : (
                  <Settings className="w-[22px] h-[22px] stroke-[1.8]" />
                )}
              </button>
            </div>

            {/* Mobile Bare Icon Controls */}
            <div className="flex md:hidden items-center gap-3.5">
              <button
                onClick={handleRecenter}
                className="p-1.5 text-brand-black/85 hover:text-brand-accent active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title={t.recenter}
              >
                <Navigation className="w-5 h-5 stroke-[1.9]" />
              </button>
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="p-1.5 text-brand-black hover:text-brand-accent active:scale-95 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                title="Menu"
              >
                {isMenuOpen ? (
                  <X className="w-6 h-6 stroke-[2]" />
                ) : (
                  <Menu className="w-6 h-6 stroke-[2]" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="pointer-events-auto flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={cn(
              'px-3.5 py-2 rounded-full text-xs font-display font-semibold whitespace-nowrap transition-all shadow-sm border',
              selectedCategory === 'all'
                ? 'bg-brand-black text-brand-white border-brand-black'
                : 'bg-white/90 backdrop-blur-md text-gray-700 border-brand-black/10 hover:border-brand-black'
            )}
          >
            {t.allCategories}
          </button>
          {PLACE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(selectedCategory === cat ? 'all' : cat)}
              style={
                selectedCategory === cat
                  ? { backgroundColor: CATEGORY_COLOR_MAP[cat], borderColor: CATEGORY_COLOR_MAP[cat] }
                  : undefined
              }
              className={cn(
                'px-3.5 py-2 rounded-full text-xs font-display font-medium whitespace-nowrap transition-all shadow-sm border flex items-center gap-1.5',
                selectedCategory === cat
                  ? 'text-white'
                  : 'bg-white/95 backdrop-blur-md text-gray-800 border-brand-black/10 hover:border-brand-black'
              )}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: selectedCategory === cat ? '#ffffff' : CATEGORY_COLOR_MAP[cat],
                }}
              />
              <PlaceCategoryIcon category={cat} className="w-3.5 h-3.5" />
              <span>{t[cat]}</span>
            </button>
          ))}
        </div>
      </header>

      {/* Mobile Dropdown Menu — Clean Minimal List */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute top-16 right-5 z-40 md:hidden bg-brand-white/95 backdrop-blur-xl rounded-2xl shadow-xl border border-brand-black/10 py-2 px-1 flex flex-col min-w-[160px]"
          >
            <button
              onClick={() => {
                setShowAR(true);
                setIsMenuOpen(false);
              }}
              className="px-4 py-2.5 text-brand-black hover:text-brand-accent flex items-center justify-between gap-3 text-xs font-display font-medium"
            >
              <span>{t.arView}</span>
              <Camera className="w-4 h-4 stroke-[1.8]" />
            </button>
            <button
              onClick={() => {
                user ? setShowAddPlace(true) : loginWithGoogle();
                setIsMenuOpen(false);
              }}
              className="px-4 py-2.5 text-brand-black hover:text-brand-accent flex items-center justify-between gap-3 text-xs font-display font-medium"
            >
              <span>{t.addPlace}</span>
              <Plus className="w-4 h-4 stroke-[2]" />
            </button>
            <button
              onClick={() => {
                handleShowPersonalized();
                setIsMenuOpen(false);
              }}
              className="px-4 py-2.5 text-brand-black hover:text-brand-accent flex items-center justify-between gap-3 text-xs font-display font-medium"
            >
              <span>{t.personalized}</span>
              <Sparkles className="w-4 h-4 text-brand-accent stroke-[1.8]" />
            </button>
            <div className="my-1 h-px bg-brand-black/5 mx-3" />
            <button
              onClick={() => {
                setShowSettings(true);
                setIsMenuOpen(false);
              }}
              className="px-4 py-2.5 text-brand-black hover:text-brand-accent flex items-center justify-between gap-3 text-xs font-display font-semibold"
            >
              <span>{t.settings}</span>
              {user?.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="w-4 h-4 rounded-full" />
              ) : (
                <Settings className="w-4 h-4 stroke-[1.8]" />
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pick-on-Map Banner */}
      <AnimatePresence>
        {isPickingLocation && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-36 left-1/2 -translate-x-1/2 z-50 bg-brand-accent text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-3"
          >
            <MapPin className="w-4 h-4" />
            <span className="text-xs sm:text-sm font-medium">{t.pickingLocationBanner}</span>
            {pickedLocation && (
              <button
                onClick={() => {
                  setIsPickingLocation(false);
                  setShowAddPlace(true);
                }}
                className="px-3 py-1 bg-white text-brand-black rounded-full text-xs font-bold"
              >
                {t.confirmLocation}
              </button>
            )}
            <button
              onClick={() => {
                setIsPickingLocation(false);
                setShowAddPlace(true);
              }}
              className="hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Map */}
      <div className={cn('absolute inset-0 z-0', isPickingLocation && 'cursor-crosshair')}>
        <MapContainer
          center={location}
          zoom={15}
          zoomControl={false}
          className="h-full w-full"
          preferCanvas={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController
            flyTarget={flyTarget}
            selectedPlace={selectedPlace}
            isPickingLocation={isPickingLocation}
            onMoveEnd={handleMapMoveEnd}
            onPickLocation={(coords) => setPickedLocation(coords)}
          />

          {/* Subtle Search Radius Circle */}
          {isValidCoords(lastSearchedCenter || location) && (
            <Circle
              center={(lastSearchedCenter || location)!}
              radius={searchRadius * 1000}
              pathOptions={{
                color: '#e65100',
                weight: 1,
                dashArray: '6 6',
                fillColor: '#e65100',
                fillOpacity: 0.03,
              }}
            />
          )}

          {renderedMarkers}

          {isValidCoords(location) && <Marker position={location} icon={currentLocationIcon} />}
          {pickedLocation && <Marker position={pickedLocation} icon={pickedLocationIcon} />}
        </MapContainer>
      </div>

      {/* Bottom Floating Discovery Controls */}
      {!isPickingLocation && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-3 pointer-events-none">
          <AnimatePresence>
            {showSearchButton && isValidCoords(mapCenter) && !loading && (
              <motion.button
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                onClick={() => discoverPlaces(mapCenter)}
                className="pointer-events-auto px-5 py-2.5 bg-brand-accent text-brand-white rounded-full shadow-xl flex items-center gap-2 hover:scale-105 transition-transform"
              >
                <MapIcon className="w-4 h-4" />
                <span className="text-xs font-semibold">{t.searchThisArea}</span>
              </motion.button>
            )}
          </AnimatePresence>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              onClick={() => discoverPlaces(mapCenter || location)}
              disabled={loading}
              className={cn(
                'px-8 py-4 bg-brand-black text-brand-white rounded-full flex items-center gap-3 transition-all hover:bg-brand-accent active:scale-95 shadow-2xl',
                loading && 'opacity-80 cursor-not-allowed'
              )}
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-brand-white/30 border-t-brand-white rounded-full animate-spin" />
              ) : (
                <Compass className="w-5 h-5" />
              )}
              <span className="font-display font-semibold text-xs sm:text-sm tracking-wide">
                {loading ? t.loading : `${t.nearbyInspiration} (${searchRadius}km)`}
              </span>
            </button>

            {places.length > 0 && !loading && (
              <button
                onClick={() => discoverPlaces(mapCenter || location, true)}
                title={t.refreshSearch}
                className="p-2.5 text-brand-black/80 hover:text-brand-accent hover:rotate-90 transition-all drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
              >
                <RefreshCw className="w-5 h-5 stroke-[2]" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Places List Drawer */}
      <AnimatePresence>
        {showListDrawer && (
          <PlacesListDrawer
            places={filteredPlaces}
            t={t}
            referenceLocation={location}
            distanceUnit={distanceUnit}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            onSelectPlace={(p) => {
              setSelectedPlaceId(p.id);
              logActivity('view', p);
            }}
            onClose={() => setShowListDrawer(false)}
          />
        )}
      </AnimatePresence>

      {/* Place Details Sheet */}
      <AnimatePresence>
        {selectedPlace && (
          <PlaceDetailSheet
            place={selectedPlace}
            t={t}
            location={location}
            user={user}
            likedByMe={likedIds.has(selectedPlace.id)}
            comments={comments}
            newComment={newComment}
            onNewCommentChange={setNewComment}
            onSubmitComment={handleComment}
            onLike={handleLike}
            onLogin={loginWithGoogle}
            onClose={() => setSelectedPlaceId(null)}
          />
        )}
      </AnimatePresence>

      {/* Settings Drawer (Accessible with or without login!) */}
      <AnimatePresence>
        {showSettings && (
          <SettingsDrawer
            t={t}
            lang={lang}
            onSelectLanguage={handleLanguageSelect}
            searchRadius={searchRadius}
            onChangeSearchRadius={handleRadiusChange}
            distanceUnit={distanceUnit}
            onChangeDistanceUnit={handleDistanceUnitChange}
            user={user}
            onLogin={loginWithGoogle}
            onLogout={logout}
            onClose={() => setShowSettings(false)}
          />
        )}
      </AnimatePresence>

      {/* AR Viewfinder */}
      <AnimatePresence>
        {showAR && location && (
          <ARViewfinder
            places={filteredPlaces}
            userLocation={location}
            distanceUnit={distanceUnit}
            onClose={() => setShowAR(false)}
            onSelectPlace={(p) => {
              setSelectedPlaceId(p.id);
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
            gpsLocation={location}
            mapCenter={mapCenter}
            pickedLocation={pickedLocation}
            onRequestPickOnMap={() => {
              setShowAddPlace(false);
              setIsPickingLocation(true);
            }}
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
              className="bg-brand-white w-full max-w-lg p-8 sm:p-10 border border-brand-black/5 rounded-[2.5rem] relative overflow-hidden max-h-[88vh] overflow-y-auto custom-scrollbar shadow-2xl"
            >
              <div className="absolute top-0 left-0 w-full h-1.5 bg-brand-accent" />

              <div className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-3.5">
                  <Sparkles className="w-6 h-6 text-brand-accent" />
                  <h2 className="text-2xl font-display font-semibold tracking-tight">
                    {t.personalized}
                  </h2>
                </div>
                <button
                  onClick={() => setShowPersonalized(false)}
                  className="p-2.5 hover:bg-gray-100 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {personaLoading ? (
                <div className="py-16 flex flex-col items-center gap-6">
                  <div className="w-9 h-9 border-2 border-brand-accent border-t-transparent rounded-full animate-spin" />
                  <p className="text-[10px] font-mono uppercase tracking-[0.4em] text-gray-400 animate-pulse">
                    Synthesizing design aura...
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-white border border-brand-black/5 p-6 sm:p-8 rounded-3xl shadow-sm">
                    <div className="markdown-body text-base leading-relaxed text-gray-800">
                      <Markdown>{persona}</Markdown>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowPersonalized(false)}
                    className="w-full py-4 bg-brand-black text-brand-white rounded-2xl font-display font-bold text-xs uppercase tracking-[0.3em] hover:bg-brand-accent transition-all shadow-lg"
                  >
                    DISMISS
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            className={cn(
              'fixed bottom-28 left-1/2 -translate-x-1/2 z-[130] px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 max-w-[90vw] sm:max-w-lg text-white',
              toast.type === 'error' ? 'bg-red-600' : 'bg-brand-black'
            )}
          >
            <Info className="w-4 h-4 shrink-0" />
            <span className="text-xs sm:text-sm font-medium">{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-1 hover:opacity-70 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
