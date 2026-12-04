import { GoogleGenAI } from '@google/genai';
import { Place, PLACE_CATEGORIES, PlaceCategory } from '../types';
import { calculateDistance, getSafeUrl, normalizePlaceName, sanitizeFirestoreId } from '../lib/utils';
import {
  enrichPlacesWithPhotos,
  gatherMultiSourceCandidates,
  SpatialCandidate,
} from './placeMediaAndSources';

const LOCAL_API_KEY_STORAGE = 'aura-gemini-api-key';
const CACHE_PREFIX = 'aura-places-cache-v7:';
const GROUNDING_UNAVAILABLE_KEY = 'aura-grounding-free-tier-blocked';
const PREFERRED_FREE_MODEL_KEY = 'aura-preferred-free-model';
const memoryCache = new Map<string, Place[]>();

export class MissingApiKeyError extends Error {
  constructor() {
    super('MISSING_API_KEY');
    this.name = 'MissingApiKeyError';
  }
}

export function getConfiguredApiKey(): string {
  try {
    const saved = localStorage.getItem(LOCAL_API_KEY_STORAGE)?.trim();
    if (saved) return saved;
  } catch {
    // ignore storage errors
  }
  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  if (envKey && envKey !== 'MY_GEMINI_API_KEY') {
    return envKey;
  }
  return '';
}

export function setConfiguredApiKey(key: string) {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(LOCAL_API_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(LOCAL_API_KEY_STORAGE);
    }
    localStorage.removeItem(GROUNDING_UNAVAILABLE_KEY);
    localStorage.removeItem(PREFERRED_FREE_MODEL_KEY);
  } catch {
    // ignore storage errors
  }
}

function getClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    throw new MissingApiKeyError();
  }
  return new GoogleGenAI({ apiKey });
}

const PLACES_JSON_SCHEMA = {
  type: 'object',
  properties: {
    places: {
      type: 'array',
      description: 'Curated list of aesthetically or architecturally inspiring places nearby.',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Official name of the place.' },
          description: {
            type: 'string',
            description: '1-2 rich sentences describing its architectural, spatial, or design value.',
          },
          category: {
            type: 'string',
            enum: PLACE_CATEGORIES,
            description: 'Primary space category.',
          },
          lat: { type: 'number', description: 'Latitude in decimal degrees.' },
          lng: { type: 'number', description: 'Longitude in decimal degrees.' },
          address: { type: 'string', description: 'Street address or area description of the place.' },
          artistNote: {
            type: 'string',
            description:
              'Poetic or design-focused insight (1-2 sentences) on why creatives love this space.',
          },
          sources: {
            type: 'array',
            items: { type: 'string' },
            description: 'Reference or map URLs if available.',
          },
          naverMapUrl: {
            type: 'string',
            description: 'Naver Map search or place URL (for places in Korea).',
          },
          kakaoMapUrl: {
            type: 'string',
            description: 'Kakao Map search or place URL (for places in Korea).',
          },
          auraScores: {
            type: 'object',
            properties: {
              minimalism: { type: 'number', description: '0 (ornate) to 100 (minimalist)' },
              warmth: { type: 'number', description: '0 (cool/clinical) to 100 (warm/cozy)' },
              industrial: { type: 'number', description: '0 (organic/soft) to 100 (raw/industrial)' },
              nature: { type: 'number', description: '0 (urban) to 100 (biophilic/natural)' },
              vibrancy: { type: 'number', description: '0 (quiet/serene) to 100 (bold/vibrant)' },
            },
            required: ['minimalism', 'warmth', 'industrial', 'nature', 'vibrancy'],
          },
        },
        required: [
          'name',
          'description',
          'category',
          'lat',
          'lng',
          'address',
          'artistNote',
          'auraScores',
        ],
      },
    },
  },
  required: ['places'],
};

function makeCacheKey(lat: number, lng: number, radius: number, lang: string): string {
  return `${CACHE_PREFIX}${lat.toFixed(3)}:${lng.toFixed(3)}:${radius}:${lang}`;
}

function clampScore(value: unknown, fallback = 60): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function makeDeterministicPlaceId(name: string, lat: number, lng: number): string {
  const norm = normalizePlaceName(name) || 'place';
  const latPart = Math.round(lat * 10000);
  const lngPart = Math.round(lng * 10000);
  return sanitizeFirestoreId(`ai-${norm.slice(0, 24)}-${latPart}-${lngPart}`);
}

function extractGroundingUrls(interaction: any): string[] {
  const urls: string[] = [];
  try {
    for (const step of interaction?.steps || []) {
      if (step?.type === 'model_output') {
        for (const block of step.content || []) {
          if (block?.type === 'text' && Array.isArray(block.annotations)) {
            for (const ann of block.annotations) {
              const safe = getSafeUrl(ann?.url || ann?.uri || '');
              if (safe && !urls.includes(safe)) {
                urls.push(safe);
              }
            }
          }
        }
      }
    }
  } catch {
    // ignore annotation parsing errors
  }
  return urls;
}

function isQuotaOrToolError(err: any): boolean {
  const msg = String(err?.message || '').toLowerCase();
  const status = err?.status ?? err?.code;
  return (
    status === 429 ||
    status === 400 ||
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate') ||
    msg.includes('not available') ||
    msg.includes('tool') ||
    msg.includes('response_format')
  );
}

export async function fetchAestheticPlaces(
  lat: number,
  lng: number,
  lang: string,
  radius: number = 1.5,
  options?: { forceRefresh?: boolean }
): Promise<Place[]> {
  const cacheKey = makeCacheKey(lat, lng, radius, lang);

  if (!options?.forceRefresh) {
    const inMem = memoryCache.get(cacheKey);
    if (inMem) return inMem;
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Place[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryCache.set(cacheKey, parsed);
          return parsed;
        }
      }
    } catch {
      // ignore storage read errors
    }
  }

  const ai = getClient();
  const isKorea = lat > 33 && lat < 39 && lng > 124 && lng < 132;
  const languageLabel =
    lang === 'ko' ? 'Korean (한국어)' : lang === 'ja' ? 'Japanese (日本語)' : 'English';

  // Always gather multi-source verified spatial candidates & photos in parallel!
  // (OpenStreetMap Overpass + Local/English Wikipedia GeoSearch + Wikidata P18 images)
  const candidatesPromise = gatherMultiSourceCandidates(lat, lng, radius, lang);

  const basePrompt = `Curate genuinely real, publicly visitable, aesthetically inspiring or architecturally notable places within a ${radius}km radius of coordinates (${lat}, ${lng}).
Select up to 18 standout places — if the area genuinely has fewer high-quality spots, return fewer! NEVER pad the list with mediocre, generic, or invented places.
Prioritize real independent cafes & roasteries, notable architecture/temples/historic halls, public galleries & museums, independent bookstores & design/craft/vintage shops, serene gardens & parks, and genuine cultural landmarks.
STRICT EXCLUSIONS:
- NEVER invent, guess, or fabricate place names (e.g., do NOT make up a gallery/studio inside a university or neighborhood if it does not actually exist as a public venue).
- Exclude general university campuses, college departments, schools, train/subway stations, town halls/municipal offices, hospitals, fast-food chains, and convenience stores.

${
  isKorea
    ? `KOREA LOCATION RULES:
1. Only include real places verifiable in Korea.
2. Provide accurate Korean names and street addresses.
3. For naverMapUrl, use https://map.naver.com/p/search/<URL-encoded place name>.
4. For kakaoMapUrl, use https://map.kakao.com/link/search/<URL-encoded place name>.`
    : `GLOBAL LOCATION RULES:
1. Ensure coordinates (lat, lng) accurately match the real location within ${radius}km of (${lat}, ${lng}).`
}

Write description and artistNote naturally in ${languageLabel} (keep official place names clear, e.g. "${languageLabel} (Local/Original Name)" when helpful).`;

  let interaction: any = null;
  let usedPaidGrounding = false;
  let skipPaidGrounding = false;
  try {
    skipPaidGrounding = localStorage.getItem(GROUNDING_UNAVAILABLE_KEY) === '1';
  } catch {
    // ignore
  }

  const candidates: SpatialCandidate[] = await candidatesPromise;
  const compactCandidates = candidates.map((c) => ({
    name: c.name,
    lat: c.lat,
    lng: c.lng,
    type: c.type,
    ...(c.address ? { address: c.address } : {}),
    ...(c.architect ? { architect: c.architect } : {}),
    ...(c.summary ? { summary: c.summary } : {}),
  }));

  const candidateContext =
    compactCandidates.length > 0
      ? `\n\nVERIFIED REAL NEARBY PLACES (OpenStreetMap + Wikipedia — ONLY select genuinely inspiring, publicly visitable places from this verified list, keeping their EXACT lat and lng coordinates. NEVER invent or add places that are not in this list!):\n${JSON.stringify(
          compactCandidates
        )}`
      : '';

  // Path A: Paid Tier API key — combine Google Maps + Google Search Grounding + Multi-Source Candidates
  if (!skipPaidGrounding) {
    try {
      interaction = await ai.interactions.create({
        model: 'gemini-3.8-flash',
        input: basePrompt + candidateContext,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        tools: [
          {
            type: 'google_maps',
            latitude: lat,
            longitude: lng,
          },
          {
            type: 'google_search',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: PLACES_JSON_SCHEMA,
        },
      });
      usedPaidGrounding = true;
    } catch (err: any) {
      if (isQuotaOrToolError(err)) {
        try {
          localStorage.setItem(GROUNDING_UNAVAILABLE_KEY, '1');
        } catch {
          // ignore
        }
      } else {
        throw err;
      }
    }
  }

  // Path B: Free Tier compatible — Multi-Source Candidates + Free-Tier Gemini Structured Output
  if (!interaction) {
    const defaultOrder = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.8-flash'];
    let savedPreferred = '';
    try {
      savedPreferred = localStorage.getItem(PREFERRED_FREE_MODEL_KEY) || '';
    } catch {
      // ignore
    }
    const freeTierModels = savedPreferred
      ? [savedPreferred, ...defaultOrder.filter((m) => m !== savedPreferred)]
      : defaultOrder;
    let lastError: any = null;

    for (const modelName of freeTierModels) {
      try {
        interaction = await ai.interactions.create({
          model: modelName,
          input: basePrompt + candidateContext,
          store: false,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PLACES_JSON_SCHEMA,
          },
        });
        try {
          localStorage.setItem(PREFERRED_FREE_MODEL_KEY, modelName);
        } catch {
          // ignore
        }
        break;
      } catch (err: any) {
        lastError = err;
        console.warn(`Model ${modelName} fallback:`, err?.message || err);
      }
    }

    if (!interaction && lastError) {
      throw lastError;
    }
  }

  const text: string | null = interaction?.output_text ?? null;
  if (!text) return [];

  let parsed: any = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    const jsonMatch = text.match(/\{[\s\S]*\}/) || text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0]);
    }
  }

  const rawPlaces: any[] = Array.isArray(parsed) ? parsed : parsed?.places || [];
  const groundingUrls = extractGroundingUrls(interaction);

  const normalizedPlaces: Place[] = rawPlaces
    .map((p: any): Place | null => {
      const placeLat = Number(p.lat ?? p.latitude);
      const placeLng = Number(p.lng ?? p.longitude);
      if (!Number.isFinite(placeLat) || !Number.isFinite(placeLng)) return null;
      if (!p.name || typeof p.name !== 'string') return null;

      const rawCat = String(p.category || 'cafe').toLowerCase() as PlaceCategory;
      const category: PlaceCategory = PLACE_CATEGORIES.includes(rawCat) ? rawCat : 'cafe';

      const cleanSources = Array.from(
        new Set(
          [...(Array.isArray(p.sources) ? p.sources : []), ...groundingUrls.slice(0, 3)]
            .map((s) => getSafeUrl(s))
            .filter((s): s is string => Boolean(s))
        )
      );

      const encodedName = encodeURIComponent(p.name.trim());
      const defaultNaver = isKorea ? `https://map.naver.com/p/search/${encodedName}` : undefined;
      const defaultKakao = isKorea ? `https://map.kakao.com/link/search/${encodedName}` : undefined;

      return {
        id: makeDeterministicPlaceId(p.name, placeLat, placeLng),
        name: p.name.trim(),
        description: String(p.description || '').trim(),
        category,
        lat: placeLat,
        lng: placeLng,
        address: String(p.address || '').trim(),
        artistNote: String(p.artistNote || p.artist_note || '').trim(),
        sources: cleanSources,
        isAiGenerated: true,
        naverMapUrl: getSafeUrl(p.naverMapUrl) || defaultNaver,
        kakaoMapUrl: getSafeUrl(p.kakaoMapUrl) || defaultKakao,
        auraScores: {
          minimalism: clampScore(p.auraScores?.minimalism, 65),
          warmth: clampScore(p.auraScores?.warmth, 65),
          industrial: clampScore(p.auraScores?.industrial, 45),
          nature: clampScore(p.auraScores?.nature, 50),
          vibrancy: clampScore(p.auraScores?.vibrancy, 55),
        },
      };
    })
    .filter((p): p is Place => p !== null);

  // When verified candidates were supplied, strictly drop any hallucinated/ungrounded place not matching a real candidate
  const groundedPlaces =
    candidates.length > 0 && !usedPaidGrounding
      ? normalizedPlaces.filter((place) => {
          const pNorm = normalizePlaceName(place.name);
          return candidates.some((c) => {
            const dist = calculateDistance(place.lat, place.lng, c.lat, c.lng);
            if (dist <= 150) return true;
            const cNorm = normalizePlaceName(c.name);
            return Boolean(
              dist <= 600 && pNorm && cNorm && (pNorm.includes(cNorm) || cNorm.includes(pNorm))
            );
          });
        })
      : normalizedPlaces;

  // Attach real representative photos from Wikipedia / Wikidata / Wikimedia Commons
  const withPhotos = await enrichPlacesWithPhotos(groundedPlaces, candidates, lat, lng, lang);

  if (withPhotos.length > 0) {
    memoryCache.set(cacheKey, withPhotos);
    try {
      sessionStorage.setItem(cacheKey, JSON.stringify(withPhotos));
    } catch {
      // ignore storage quota errors
    }
  }

  return withPhotos;
}

export async function fetchPersonalizedRecommendations(
  activities: any[],
  lang: string
): Promise<string> {
  const ai = getClient();
  const activitySummary = activities
    .slice(0, 20)
    .map((a) => `${a.type}: ${a.placeName || a.placeId || a.query || ''}`)
    .join('; ');
  const languageLabel =
    lang === 'ko' ? 'Korean (한국어)' : lang === 'ja' ? 'Japanese (日本語)' : 'English';

  const prompt = `Based on the following user activity in Aura (an aesthetic & architectural map app):
${activitySummary}

1. Write a concise 1-2 sentence summary of their "Design Aura" (spatial & aesthetic persona).
2. Recommend 3 specific architectural/interior styles or types of spaces they should explore next, with brief bullet points.
Respond in ${languageLabel} using clean Markdown.`;

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.8-flash'];
  let lastErr: any;
  for (const model of modelsToTry) {
    try {
      const interaction = await ai.interactions.create({
        model,
        input: prompt,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
      });
      return interaction.output_text || '';
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}
