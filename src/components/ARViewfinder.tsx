import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X, Info, Navigation, Star, Coffee, Building2, ShoppingBag } from 'lucide-react';
import { Place } from '../types';
import { calculateDistance, formatDistance } from '../lib/utils';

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
  onSelectPlace 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [orientation, setOrientation] = useState({ alpha: 0, beta: 0, gamma: 0 });
  const [stream, setStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    async function setupCamera() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' },
          audio: false 
        });
        setStream(s);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      } catch (err) {
        console.error("Camera access denied:", err);
      }
    }

    setupCamera();

    const handleOrientation = (e: DeviceOrientationEvent) => {
      setOrientation({
        alpha: e.alpha || 0,
        beta: e.beta || 0,
        gamma: e.gamma || 0
      });
    };

    window.addEventListener('deviceorientation', handleOrientation, true);

    return () => {
      stream?.getTracks().forEach(track => track.stop());
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, []);

  const calculateBearing = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const y = Math.sin((lon2 - lon1) * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
              Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos((lon2 - lon1) * Math.PI / 180);
    let brng = Math.atan2(y, x) * 180 / Math.PI;
    return (brng + 360) % 360;
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black overflow-hidden">
      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        className="absolute inset-0 w-full h-full object-cover opacity-60"
      />
      
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        {places.map((place) => {
          const bearing = calculateBearing(userLocation[0], userLocation[1], place.lat, place.lng);
          const distance = calculateDistance(userLocation[0], userLocation[1], place.lat, place.lng);
          
          // Simple AR projection: map bearing to screen X
          // alpha is compass heading (0-360)
          let relativeHeading = (bearing - orientation.alpha + 540) % 360 - 180;
          
          // Only show if within 45 degrees of center
          if (Math.abs(relativeHeading) > 45) return null;

          const xPos = (relativeHeading / 45) * 50 + 50; // 0 to 100%
          const yPos = 50 + (orientation.beta - 70) * 2; // Adjust based on tilt

          const distanceText = formatDistance(distance, distanceUnit);

          return (
            <motion.div
              key={place.id}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute pointer-events-auto"
              style={{ left: `${xPos}%`, top: `${yPos}%` }}
              onClick={() => onSelectPlace(place)}
            >
              <div className="bg-white/95 backdrop-blur-xl p-4 rounded-2xl shadow-2xl border-2 border-brand-black/20 flex items-center gap-4 min-w-[220px] hover:scale-105 transition-transform cursor-pointer">
                <div className="w-14 h-14 bg-brand-black rounded-xl flex items-center justify-center text-white shadow-lg shadow-brand-black/30">
                  {place.category === 'cafe' && <Coffee className="w-7 h-7" />}
                  {place.category === 'architecture' && <Building2 className="w-7 h-7" />}
                  {place.category === 'shop' && <ShoppingBag className="w-7 h-7" />}
                </div>
                <div className="flex-1">
                  <h4 className="font-display font-bold text-sm tracking-tight leading-tight mb-1">{place.name}</h4>
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-bold text-brand-accent uppercase tracking-widest">{distanceText}</p>
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-yellow-500 fill-current" />
                      <span className="text-[10px] font-bold">4.8</span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-center bg-gradient-to-b from-black/50 to-transparent">
        <div className="flex items-center gap-3 text-white">
          <Camera className="w-6 h-6" />
          <span className="font-display font-medium tracking-tight">AR Viewfinder</span>
        </div>
        <button 
          onClick={onClose}
          className="p-3 bg-white/20 backdrop-blur-md text-white rounded-full hover:bg-white/30 transition-colors"
        >
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="absolute bottom-10 left-0 right-0 px-6 flex justify-center">
        <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-full text-white/60 text-xs tracking-widest uppercase">
          Scan your surroundings for inspiration
        </div>
      </div>
    </div>
  );
};
