import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, X, Sparkles, Compass } from 'lucide-react';
import { Place } from '../types';
import { calculateDistance, formatDistance } from '../lib/utils';
import { PlaceCategoryIcon } from './PlaceIcon';

interface ARViewfinderProps {
  places: Place[];
  userLocation: [number, number];
  distanceUnit: 'km' | 'min';
  onClose: () => void;
  onSelectPlace: (place: Place) => void;
}

export const ARViewfinder: React.FC<ARViewfinderProps> = ({
  places,
  userLocation,
  distanceUnit,
  onClose,
  onSelectPlace,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [orientation, setOrientation] = useState({ alpha: 0, beta: 70, gamma: 0 });
  const [manualHeading, setManualHeading] = useState(0);
  const [hasSensor, setHasSensor] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const dragStartRef = useRef<{ x: number; startHeading: number } | null>(null);

  useEffect(() => {
    let activeStream: MediaStream | null = null;
    let cancelled = false;

    async function setupCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera API not supported in this browser.');
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }
        activeStream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      } catch (err) {
        console.warn('Camera access unavailable, using atmospheric radar mode:', err);
        if (!cancelled) {
          setCameraError('카메라 권한이 없거나 데스크톱 환경입니다. 드래그하여 주변 방향을 둘러보세요.');
        }
      }
    }

    setupCamera();

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null) {
        setHasSensor(true);
        setOrientation({
          alpha: e.alpha || 0,
          beta: e.beta ?? 70,
          gamma: e.gamma || 0,
        });
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);

    return () => {
      cancelled = true;
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const requestIosSensorPermission = async () => {
    const anyOrientation = DeviceOrientationEvent as any;
    if (typeof anyOrientation?.requestPermission === 'function') {
      try {
        const state = await anyOrientation.requestPermission();
        if (state === 'granted') setHasSensor(true);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const calculateBearing = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const y = Math.sin(((lon2 - lon1) * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180);
    const x =
      Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
      Math.sin((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.cos(((lon2 - lon1) * Math.PI) / 180);
    const brng = (Math.atan2(y, x) * 180) / Math.PI;
    return (brng + 360) % 360;
  };

  const activeHeading = hasSensor ? orientation.alpha : manualHeading;

  const getAuraAverage = (place: Place): number | null => {
    if (!place.auraScores) return null;
    const { minimalism, warmth, industrial, nature, vibrancy } = place.auraScores;
    return Math.round((minimalism + warmth + industrial + nature + vibrancy) / 5);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-neutral-950 overflow-hidden select-none cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        dragStartRef.current = { x: e.clientX, startHeading: manualHeading };
      }}
      onPointerMove={(e) => {
        if (!dragStartRef.current || hasSensor) return;
        const deltaX = e.clientX - dragStartRef.current.x;
        const nextHeading = (dragStartRef.current.startHeading - deltaX * 0.35 + 360) % 360;
        setManualHeading(nextHeading);
      }}
      onPointerUp={() => {
        dragStartRef.current = null;
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover opacity-65 pointer-events-none"
      />

      {/* Subtle architectural grid backdrop when camera is off */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        {places.map((place, idx) => {
          const bearing = calculateBearing(userLocation[0], userLocation[1], place.lat, place.lng);
          const distance = calculateDistance(userLocation[0], userLocation[1], place.lat, place.lng);
          const relativeHeading = ((bearing - activeHeading + 540) % 360) - 180;

          if (Math.abs(relativeHeading) > 50) return null;

          const xPos = (relativeHeading / 50) * 44 + 50;
          const baseTiltOffset = hasSensor ? Math.max(-25, Math.min(25, (orientation.beta - 70) * 1.2)) : 0;
          const staggerOffset = ((idx % 3) - 1) * 11;
          const yPos = Math.max(20, Math.min(78, 50 + baseTiltOffset + staggerOffset));
          const distanceText = formatDistance(distance, distanceUnit);
          const auraAvg = getAuraAverage(place);

          return (
            <motion.div
              key={place.id}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute pointer-events-auto -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${xPos}%`, top: `${yPos}%` }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPlace(place);
              }}
            >
              <div className="bg-white/95 backdrop-blur-xl p-3 rounded-2xl shadow-2xl border border-brand-black/15 flex items-center gap-3 min-w-[210px] max-w-[270px] hover:scale-105 transition-transform cursor-pointer">
                {place.photoUrl ? (
                  <img
                    src={place.photoUrl}
                    alt={place.name}
                    className="w-12 h-12 shrink-0 rounded-xl object-cover shadow-sm bg-brand-black/10"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="w-11 h-11 shrink-0 bg-brand-black rounded-xl flex items-center justify-center text-white shadow-md">
                    <PlaceCategoryIcon category={place.category} className="w-5 h-5" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h4 className="font-display font-bold text-sm text-brand-black tracking-tight truncate mb-0.5">
                    {place.name}
                  </h4>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-mono font-bold text-brand-accent uppercase tracking-wider">
                      {distanceText}
                    </p>
                    {auraAvg !== null && (
                      <div className="flex items-center gap-1 text-brand-black/70">
                        <Sparkles className="w-3 h-3 text-brand-accent" />
                        <span className="text-[10px] font-mono font-bold">AURA {auraAvg}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center gap-3 text-white">
          <Camera className="w-5 h-5" />
          <span className="font-display font-medium tracking-tight">AR Viewfinder</span>
          <span className="text-xs font-mono text-white/60 ml-2 flex items-center gap-1">
            <Compass className="w-3.5 h-3.5" /> {Math.round(activeHeading)}°
          </span>
        </div>
        <div className="flex items-center gap-2">
          {typeof (DeviceOrientationEvent as any)?.requestPermission === 'function' && !hasSensor && (
            <button
              onClick={requestIosSensorPermission}
              className="px-3 py-2 bg-brand-accent text-white text-xs font-medium rounded-full"
            >
              센서 활성화
            </button>
          )}
          <button
            onClick={onClose}
            className="p-3 bg-white/20 backdrop-blur-md text-white rounded-full hover:bg-white/30 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Footer Hint */}
      <div className="absolute bottom-8 left-0 right-0 px-6 flex flex-col items-center gap-2 pointer-events-none">
        {cameraError && (
          <div className="bg-black/60 backdrop-blur-md px-4 py-2 rounded-full text-white/80 text-xs">
            {cameraError}
          </div>
        )}
        <div className="bg-white/10 backdrop-blur-md px-5 py-2.5 rounded-full text-white/70 text-[11px] font-mono tracking-widest uppercase">
          {hasSensor ? '주변을 비춰 영감의 공간을 탐색하세요' : '화면을 좌우로 드래그해 360° 방향을 둘러보세요'}
        </div>
      </div>
    </div>
  );
};
