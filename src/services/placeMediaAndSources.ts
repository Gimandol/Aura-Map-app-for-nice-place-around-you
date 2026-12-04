import { Place } from '../types';
import { calculateDistance, getSafeUrl, normalizePlaceName } from '../lib/utils';

export interface SpatialCandidate {
  name: string;
  lat: number;
  lng: number;
  type: string;
  address?: string;
  website?: string;
  architect?: string;
  summary?: string;
  photoUrl?: string;
  sourceUrl?: string;
  wikidataId?: string;
  commonsTag?: string;
  priority: number;
}

const CHAIN_BLACKLIST_REGEX =
  /starbucks|스타벅스|スターバックス|doutor|ドトール|tully|タリーズ|komeda|コメダ|mcdonald|맥도날드|マクドナルド|burger\s*king|버거킹|kfc|subway|서브웨이|lotteria|롯데리아|ロッテリア|mos\s*burger|モスバーガー|wendy|domino|pizza\s*hut|7-eleven|세븐일레븐|セブン|familymart|패밀리마트|ファミリーマート|lawson|로손|ローソン|ministop|daiso|다이소|ダイソー|uniqlo|유니클로|ユニクロ|apa\s*hotel|アパホテル|toyoko\s*inn|東横|mega\s*coffee|메가커피|메가mgc|compose\s*coffee|컴포즈|빽다방|paik|ediya|이디야|caffebene|카페베네|hollys|할리스|pascucci|파스쿠찌|pronto|プロント|st\.\s*marc|サンマルク|veloce|ベローチェ|saizeriya|サイゼリヤ|sukiya|すき家|matsuya|松屋|yoshinoya|吉野家/i;

const NON_AESTHETIC_POI_REGEX =
  /(^|\s|\()([^\s()]+역|[^\s()]+駅|.*station\b|.*interchange\b|.*junction\b|.*시청$|.*구청$|.*동주민센터$|.*파출소|.*경찰서|.*우체국|.*소방서|.*郵便局|.*警察署|.*市役所$|.*町役場$|.*村役場$|.*役場$|.*大学$|.*女子大学|.*대학교|.*university\b|.*college\b|.*キャンパス|.*campus\b|.*高校$|.*高等学校|.*中学校|.*小学校|.*고등학교|.*중학교|.*초등학교|.*体育館|.*病院|.*병원|.*クリニック)/i;

function isValidPhotoUrl(url?: string | null): url is string {
  if (!url) return false;
  const safe = getSafeUrl(url);
  if (!safe) return false;
  if (/\.(svg|pdf|ogg|ogv|webm|tif|tiff)(\?|$)/i.test(safe)) return false;
  if (/flag_of|map_of|locator|icon|logo|symbol|coat_of_arms|blank|red_pog|route_map/i.test(safe)) {
    return false;
  }
  return true;
}

function commonsFileToThumbUrl(commonsValue: string, width = 900): string | null {
  const trimmed = commonsValue.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return getSafeUrl(trimmed);
  if (/^File:/i.test(trimmed)) {
    const fileName = trimmed.replace(/^File:/i, '').trim();
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
      fileName
    )}?width=${width}`;
  }
  return null;
}

function getLocalWikiDomains(lat: number, lng: number, lang: string): string[] {
  const domains = new Set<string>();
  const isKorea = lat > 33 && lat < 39 && lng > 124 && lng < 132;
  const isJapan = lat > 24 && lat < 46 && lng > 122 && lng < 146;

  if (isKorea) domains.add('ko.wikipedia.org');
  if (isJapan) domains.add('ja.wikipedia.org');
  if (lang === 'ko') domains.add('ko.wikipedia.org');
  if (lang === 'ja') domains.add('ja.wikipedia.org');
  domains.add('en.wikipedia.org');

  return Array.from(domains);
}

function computeBoundingBox(lat: number, lng: number, radiusKm: number): string {
  const clampedKm = Math.min(10, Math.max(0.5, radiusKm));
  const latDelta = clampedKm / 111.32;
  const lngDelta = clampedKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const south = (lat - latDelta).toFixed(5);
  const west = (lng - lngDelta).toFixed(5);
  const north = (lat + latDelta).toFixed(5);
  const east = (lng + lngDelta).toFixed(5);
  return `${south},${west},${north},${east}`;
}

/**
 * Source 1: Fast Bounding-Box OpenStreetMap Overpass API (with mirror fallback)
 * Bounding-box queries execute 10x faster than radial `around:` queries on large radii (5-10km).
 */
async function fetchExpandedOverpass(
  lat: number,
  lng: number,
  radiusKm: number
): Promise<SpatialCandidate[]> {
  const bbox = computeBoundingBox(lat, lng, radiusKm);
  const maxMeters = Math.min(10000, Math.max(500, radiusKm * 1000));

  const query = `[out:json][timeout:10][bbox:${bbox}];
(
  nwr["tourism"~"^(museum|gallery|attraction|artwork|viewpoint)$"]["name"];
  nwr["amenity"~"^(cafe|library|arts_centre|theatre)$"]["name"];
  nwr["shop"~"^(books|art|craft|interior_decoration|antiques|furniture|boutique|record|florist|tea|coffee|stationery|vintage)$"]["name"];
  nwr["historic"~"^(monument|memorial|castle|building|heritage|manor)$"]["name"];
  nwr["leisure"~"^(park|garden)$"]["name"];
  nwr["architect"]["name"];
);
out center tags 240;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const endpoint of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(endpoint, {
        method: 'POST',
        body: `data=${encodeURIComponent(query)}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;

      const data = await res.json();
      const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];
      const results: SpatialCandidate[] = [];

      for (const el of elements) {
        const elLat = Number(el.lat ?? el.center?.lat);
        const elLng = Number(el.lon ?? el.center?.lon);
        const tags = el.tags || {};
        const name = String(tags.name || '').trim();
        if (!name || !Number.isFinite(elLat) || !Number.isFinite(elLng)) continue;
        if (calculateDistance(lat, lng, elLat, elLng) > maxMeters * 1.08) continue;
        if (CHAIN_BLACKLIST_REGEX.test(name) || CHAIN_BLACKLIST_REGEX.test(tags.brand || '')) {
          continue;
        }
        if (NON_AESTHETIC_POI_REGEX.test(name)) continue;

        let priority = 2;
        if (tags.architect) priority += 6;
        if (tags.tourism === 'gallery' || tags.tourism === 'museum' || tags.amenity === 'arts_centre')
          priority += 5;
        if (tags.wikidata || tags.wikipedia) priority += 4;
        if (tags.image || tags.wikimedia_commons) priority += 4;
        if (tags.amenity === 'library' || tags.shop === 'books' || tags.shop === 'art')
          priority += 3;
        if (
          tags.shop &&
          /craft|interior_decoration|antiques|record|vintage|stationery|tea|coffee/.test(tags.shop)
        ) {
          priority += 3;
        }
        if (tags.website || tags['contact:website'] || tags['contact:instagram']) priority += 2;

        const directImg = isValidPhotoUrl(tags.image)
          ? getSafeUrl(tags.image)!
          : tags.wikimedia_commons
          ? commonsFileToThumbUrl(tags.wikimedia_commons) || undefined
          : undefined;

        const addrParts = [
          tags['addr:province'] || tags['addr:city'],
          tags['addr:borough'] || tags['addr:suburb'] || tags['addr:quarter'],
          tags['addr:street'],
          tags['addr:housenumber'],
        ].filter(Boolean);

        results.push({
          name,
          lat: Number(elLat.toFixed(6)),
          lng: Number(elLng.toFixed(6)),
          type:
            tags.tourism ||
            tags.shop ||
            tags.amenity ||
            tags.historic ||
            tags.leisure ||
            tags.building ||
            'landmark',
          address: tags['addr:full'] || addrParts.join(' ') || undefined,
          website: getSafeUrl(tags.website || tags['contact:website'] || '') || undefined,
          architect: tags.architect || undefined,
          photoUrl: directImg,
          wikidataId: /^Q\d+$/.test(tags.wikidata || '') ? tags.wikidata : undefined,
          commonsTag: tags.wikimedia_commons || undefined,
          priority,
        });
      }

      return results;
    } catch (err) {
      console.warn(`Overpass endpoint (${endpoint}) skipped:`, err);
    }
  }
  return [];
}

/**
 * Source 2: Wikipedia GeoSearch API (Local + English)
 */
async function fetchWikipediaGeoPlaces(
  domain: string,
  lat: number,
  lng: number,
  radiusKm: number
): Promise<SpatialCandidate[]> {
  const radiusMeters = Math.min(10000, Math.max(500, Math.round(radiusKm * 1000)));
  const url = `https://${domain}/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lng}&ggsradius=${radiusMeters}&ggslimit=50&prop=pageimages|coordinates|description|info&inprop=url&pithumbsize=900&format=json&origin=*`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    const pages = data?.query?.pages ? Object.values<any>(data.query.pages) : [];

    const out: SpatialCandidate[] = [];
    for (const page of pages) {
      const title = String(page?.title || '').trim();
      const coord = page?.coordinates?.[0];
      if (!title || !coord) continue;
      const desc = String(page?.description || '');
      if (
        NON_AESTHETIC_POI_REGEX.test(title) ||
        /역$|駅$|station|junction|interchange|district|ward|prefecture|municipality|사고|사건|선거구|학교법인|철도|노선|버스|초등학교|중학교|고등학교|小学校|中学校|高等学校|市役所|役場/i.test(
          `${title} ${desc}`
        )
      ) {
        continue;
      }

      const thumb = page?.thumbnail?.source;
      const photoUrl = isValidPhotoUrl(thumb) ? thumb : undefined;

      out.push({
        name: title,
        lat: Number(Number(coord.lat).toFixed(6)),
        lng: Number(Number(coord.lon).toFixed(6)),
        type: desc || 'cultural_landmark',
        summary: desc || undefined,
        photoUrl,
        sourceUrl: getSafeUrl(page?.fullurl || '') || undefined,
        priority: photoUrl ? 8 : 5,
      });
    }
    return out;
  } catch (err) {
    console.warn(`Wikipedia geosearch (${domain}) skipped:`, err);
    return [];
  }
}

async function resolveWikidataImages(wikidataIds: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniqueIds = Array.from(new Set(wikidataIds)).slice(0, 45);
  if (uniqueIds.length === 0) return map;

  try {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${uniqueIds.join(
      '|'
    )}&props=claims&format=json&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return map;
    const data = await res.json();
    const entities = data?.entities || {};
    for (const id of uniqueIds) {
      const p18 = entities[id]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
      if (typeof p18 === 'string' && p18.trim()) {
        const thumb = commonsFileToThumbUrl(`File:${p18}`, 900);
        if (thumb && isValidPhotoUrl(thumb)) {
          map.set(id, thumb);
        }
      }
    }
  } catch {
    // ignore wikidata lookup errors
  }
  return map;
}

export async function gatherMultiSourceCandidates(
  lat: number,
  lng: number,
  radiusKm: number,
  lang: string
): Promise<SpatialCandidate[]> {
  const wikiDomains = getLocalWikiDomains(lat, lng, lang);

  const settled = await Promise.allSettled([
    fetchExpandedOverpass(lat, lng, radiusKm),
    ...wikiDomains.map((d) => fetchWikipediaGeoPlaces(d, lat, lng, radiusKm)),
  ]);

  const rawAll: SpatialCandidate[] = [];
  for (const s of settled) {
    if (s.status === 'fulfilled') {
      rawAll.push(...s.value);
    }
  }

  rawAll.sort((a, b) => b.priority - a.priority);

  const merged: SpatialCandidate[] = [];
  for (const item of rawAll) {
    const norm = normalizePlaceName(item.name);
    if (!norm) continue;
    const existingIdx = merged.findIndex((m) => {
      const mNorm = normalizePlaceName(m.name);
      const dist = calculateDistance(m.lat, m.lng, item.lat, item.lng);
      if (mNorm === norm && dist < 400) return true;
      if (dist < 38 && (mNorm.includes(norm) || norm.includes(mNorm))) return true;
      return false;
    });

    if (existingIdx === -1) {
      merged.push({ ...item });
    } else {
      const prev = merged[existingIdx];
      merged[existingIdx] = {
        ...prev,
        photoUrl: prev.photoUrl || item.photoUrl,
        address: prev.address || item.address,
        website: prev.website || item.website,
        sourceUrl: prev.sourceUrl || item.sourceUrl,
        architect: prev.architect || item.architect,
        summary: prev.summary || item.summary,
        wikidataId: prev.wikidataId || item.wikidataId,
        priority: Math.max(prev.priority, item.priority),
      };
    }
  }

  const topCandidates = merged.slice(0, 72);
  const missingPhotoWikidataIds = topCandidates
    .filter((c) => !c.photoUrl && c.wikidataId)
    .map((c) => c.wikidataId!);

  if (missingPhotoWikidataIds.length > 0) {
    const wikidataPhotoMap = await resolveWikidataImages(missingPhotoWikidataIds);
    for (const c of topCandidates) {
      if (!c.photoUrl && c.wikidataId && wikidataPhotoMap.has(c.wikidataId)) {
        c.photoUrl = wikidataPhotoMap.get(c.wikidataId);
      }
    }
  }

  // Balanced round-robin across space categories so cafes, shops, galleries, parks, and architecture all shine
  const buckets = new Map<string, SpatialCandidate[]>();
  for (const c of topCandidates) {
    const bucketKey = /cafe|coffee|tea/i.test(c.type)
      ? 'cafe'
      : /shop|books|vintage|craft|interior|antiques|record|boutique|florist/i.test(c.type)
      ? 'shop'
      : /gallery|museum|arts_centre|artwork/i.test(c.type)
      ? 'gallery'
      : /park|garden/i.test(c.type)
      ? 'park'
      : /library/i.test(c.type)
      ? 'library'
      : 'arch';
    if (!buckets.has(bucketKey)) buckets.set(bucketKey, []);
    buckets.get(bucketKey)!.push(c);
  }

  const balanced: SpatialCandidate[] = [];
  let round = 0;
  while (balanced.length < 64 && round < 30) {
    let added = false;
    for (const list of buckets.values()) {
      if (round < list.length && balanced.length < 64) {
        balanced.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
    round++;
  }

  return balanced;
}

/**
 * Strict single-place fallback photo lookup:
 * Only accepts a photo if it is geo-tagged within 55m on Wikimedia Commons OR
 * its Wikipedia page title matches the place name AND is geographically proximate.
 */
async function lookupPhotoForPlace(
  place: Place,
  wikiDomains: string[],
  usedPhotos: Set<string>
): Promise<string | undefined> {
  // 1) Wikimedia Commons geo-tagged photograph within 55m of exact place coordinates
  try {
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggsprimary=all&ggsnamespace=6&ggscoord=${place.lat}|${place.lng}&ggsradius=55&ggslimit=5&prop=imageinfo&iiprop=url&iiurlwidth=900&format=json&origin=*`;
    const res = await fetch(commonsUrl);
    if (res.ok) {
      const data = await res.json();
      const pages = data?.query?.pages ? Object.values<any>(data.query.pages) : [];
      for (const p of pages) {
        const title = String(p?.title || '');
        const thumb = p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url;
        if (
          isValidPhotoUrl(thumb) &&
          !usedPhotos.has(thumb) &&
          !/map|diagram|plan|logo|sign|placa|plaque/i.test(title)
        ) {
          return thumb;
        }
      }
    }
  } catch {
    // ignore
  }

  // 2) Extract both outer name and parenthetical original name (e.g. "나카노시마 도서관 (大阪府立中之島図書館)")
  const parenMatch = place.name.match(/\(([^)]+)\)/);
  const nameVariants = [
    parenMatch?.[1]?.trim(),
    place.name.replace(/\([^)]*\)/g, '').trim(),
  ].filter((v): v is string => Boolean(v && v.length >= 2));

  for (const queryVariant of nameVariants) {
    const qNorm = normalizePlaceName(queryVariant);
    for (const domain of wikiDomains) {
      try {
        const wikiUrl = `https://${domain}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
          queryVariant
        )}&gsrlimit=3&prop=pageimages|coordinates&pithumbsize=900&format=json&origin=*`;
        const res = await fetch(wikiUrl);
        if (!res.ok) continue;
        const data = await res.json();
        const pages = data?.query?.pages ? Object.values<any>(data.query.pages) : [];
        for (const p of pages) {
          const thumb = p?.thumbnail?.source;
          if (!isValidPhotoUrl(thumb) || usedPhotos.has(thumb)) continue;

          const pTitle = String(p?.title || '');
          const pNorm = normalizePlaceName(pTitle);
          const coord = p?.coordinates?.[0];

          const closeByCoord = coord
            ? calculateDistance(place.lat, place.lng, Number(coord.lat), Number(coord.lon)) <= 300
            : false;
          const nameMatches =
            pNorm && qNorm && (pNorm === qNorm || pNorm.includes(qNorm) || qNorm.includes(pNorm));

          // Require EITHER tight 300m coordinate match OR explicit title match (within 2km if coords exist)
          if (closeByCoord || (nameMatches && (!coord || calculateDistance(place.lat, place.lng, Number(coord.lat), Number(coord.lon)) <= 2000))) {
            return thumb;
          }
        }
      } catch {
        // ignore
      }
    }
  }

  return undefined;
}

export async function enrichPlacesWithPhotos(
  places: Place[],
  candidates: SpatialCandidate[],
  lat: number,
  lng: number,
  lang: string
): Promise<Place[]> {
  const wikiDomains = getLocalWikiDomains(lat, lng, lang);
  const usedPhotos = new Set<string>();

  // Step 1: Match against verified candidates first
  const matched = places.map((place) => {
    if (place.photoUrl && isValidPhotoUrl(place.photoUrl) && !usedPhotos.has(place.photoUrl)) {
      usedPhotos.add(place.photoUrl);
      return place;
    }

    const pNorm = normalizePlaceName(place.name);
    const bestCandidate = candidates.find((c) => {
      const dist = calculateDistance(place.lat, place.lng, c.lat, c.lng);
      const cNorm = normalizePlaceName(c.name);
      if (dist < 60) return Boolean(c.photoUrl || c.website || c.sourceUrl);
      if (dist < 450 && pNorm && cNorm && (pNorm.includes(cNorm) || cNorm.includes(pNorm))) {
        return Boolean(c.photoUrl || c.website || c.sourceUrl);
      }
      return false;
    });

    let chosenPhoto: string | undefined;
    if (bestCandidate?.photoUrl && !usedPhotos.has(bestCandidate.photoUrl)) {
      chosenPhoto = bestCandidate.photoUrl;
      usedPhotos.add(chosenPhoto);
    }

    const extraSources = [bestCandidate?.website, bestCandidate?.sourceUrl].filter(
      (u): u is string => Boolean(u && getSafeUrl(u))
    );

    return {
      ...place,
      photoUrl: chosenPhoto,
      sources: Array.from(new Set([...(place.sources || []), ...extraSources])),
    };
  });

  // Step 2: Lookup remaining places sequentially/in small batches so `usedPhotos` prevents duplicate fallback images
  const enriched: Place[] = [];
  const batchSize = 5;
  for (let i = 0; i < matched.length; i += batchSize) {
    const slice = matched.slice(i, i + batchSize);
    const resolvedSlice = await Promise.all(
      slice.map(async (place) => {
        if (place.photoUrl) return place;
        const found = await lookupPhotoForPlace(place, wikiDomains, usedPhotos);
        if (found && !usedPhotos.has(found)) {
          usedPhotos.add(found);
          return { ...place, photoUrl: found };
        }
        return place;
      })
    );
    enriched.push(...resolvedSlice);
  }

  return enriched;
}
