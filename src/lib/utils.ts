import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Place } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // metres
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

export function formatDistance(distance: number, unit: 'km' | 'min') {
  if (!Number.isFinite(distance)) return '-';
  if (unit === 'km') {
    return distance >= 1000 ? `${(distance / 1000).toFixed(1)}km` : `${Math.round(distance)}m`;
  }
  return `${Math.max(1, Math.ceil(distance / 80))} min`;
}

export function getSafeHostname(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    return new URL(normalized).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function getSafeUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null;
  try {
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizePlaceName(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/[\s\-_.,()[\]'"/\\:?#&%]+/g, '')
    .trim();
}

export function sanitizeFirestoreId(id: string): string {
  const cleaned = String(id || '')
    .replace(/[\/\\?#[\]*.\s]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return cleaned || `place_${Date.now()}`;
}

export function mergeUniquePlaces(existing: Place[], incoming: Place[]): Place[] {
  const result = [...existing];

  for (const candidate of incoming) {
    if (!Number.isFinite(candidate.lat) || !Number.isFinite(candidate.lng)) continue;
    const candidateNorm = normalizePlaceName(candidate.name);

    const dupIndex = result.findIndex((item) => {
      if (item.id === candidate.id) return true;
      const itemNorm = normalizePlaceName(item.name);
      const dist = calculateDistance(item.lat, item.lng, candidate.lat, candidate.lng);
      if (candidateNorm && itemNorm && candidateNorm === itemNorm && dist < 300) {
        return true;
      }
      if (dist < 40 && candidateNorm && itemNorm && (candidateNorm.includes(itemNorm) || itemNorm.includes(candidateNorm))) {
        return true;
      }
      return false;
    });

    if (dupIndex === -1) {
      result.push(candidate);
    } else {
      // Prefer community/Firestore record ID if existing is from Firestore, while enriching missing fields
      const prev = result[dupIndex];
      result[dupIndex] = {
        ...candidate,
        ...prev,
        auraScores: prev.auraScores || candidate.auraScores,
        naverMapUrl: prev.naverMapUrl || candidate.naverMapUrl,
        kakaoMapUrl: prev.kakaoMapUrl || candidate.kakaoMapUrl,
        sources: prev.sources?.length ? prev.sources : candidate.sources,
      };
    }
  }

  return result;
}

export async function compressImageFile(
  file: File,
  maxDimension = 1000,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
