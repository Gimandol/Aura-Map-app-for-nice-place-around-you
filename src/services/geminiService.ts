import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface Place {
  id: string;
  name: string;
  description: string;
  category: 'cafe' | 'architecture' | 'shop';
  lat: number;
  lng: number;
  address: string;
  artistNote: string;
  sources: string[];
  photoUrl?: string;
  isAiGenerated?: boolean;
  naverMapUrl?: string;
  kakaoMapUrl?: string;
}

export async function fetchAestheticPlaces(lat: number, lng: number, lang: string, radius: number = 1): Promise<Place[]> {
  const isKorea = lat > 33 && lat < 39 && lng > 124 && lng < 132;
  
  const prompt = `
    Find aesthetically pleasing, architecturally significant, or design-inspiring places within a ${radius}km radius of coordinates (${lat}, ${lng}).
    Focus on cafes, shops, galleries, studios, parks, libraries, hotels, restaurants, landmarks, and buildings that an artist or designer would find inspiring.
    
    ${isKorea ? `
    CRITICAL FOR KOREA: 
    1. Prioritize data from Naver Maps (map.naver.com) and Kakao Maps (map.kakao.com). 
    2. ONLY return places that exist on Naver Maps or Kakao Maps. If a place is only on Google Maps but not on Naver/Kakao, EXCLUDE it.
    3. Provide the Naver Map URL and Kakao Map URL for each place.
    ` : `
    CRITICAL: Use data from Google Maps, Facebook, and specialized design/architecture magazines (e.g., ArchDaily, Dezeen, Wallpaper*, Designboom, local art magazines).
    `}
    
    For each place, provide:
    1. Name
    2. A brief description of its aesthetic/architectural value (at least 2-3 sentences).
    3. Category (one of: cafe, architecture, shop, gallery, studio, park, library, hotel, restaurant, landmark).
    4. Exact latitude and longitude.
    5. Address.
    6. An "Artist's Note": A deep, poetic, or technical insight (at least 20 words) into why this place is special for a creative person.
    7. Sources (URLs from Google Maps, Facebook, or magazines if available).
    8. Aura Scores: Provide a score (0-100) for each of the following design dimensions to help visualize the space:
       - Minimalism (0: Ornate/Complex, 100: Pure/Simple)
       - Warmth (0: Cold/Clinical, 100: Cozy/Inviting)
       - Industrial (0: Organic/Soft, 100: Raw/Metalic)
       - Nature (0: Urban/Synthetic, 100: Green/Natural)
       - Vibrancy (0: Muted/Quiet, 100: Bold/Dynamic)
    ${isKorea ? `9. Naver Map URL\n10. Kakao Map URL` : ''}

    Return the data in a structured JSON format.
    Language: ${lang}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text;
    if (!text) return [];
    
    const jsonMatch = text.match(/\[[\s\S]*\]/) || text.match(/\{[\s\S]*\}/);
    const data = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
    
    if (!data) return [];
    
    const places = Array.isArray(data) ? data : (data.places || []);
    
    return places
      .map((p: any, index: number) => {
        const category = p.category || 'cafe';
        
        return {
          id: p.id || `place-${index}-${Date.now()}`,
          name: p.name,
          description: p.description,
          category: category,
          lat: Number(p.lat || p.latitude),
          lng: Number(p.lng || p.longitude),
          address: p.address,
          artistNote: p.artistNote || p.artist_note || p.note || p["Artist's Note"] || "No additional notes available.",
          sources: p.sources || [],
          isAiGenerated: true,
          naverMapUrl: p.naverMapUrl || p.naver_map_url,
          kakaoMapUrl: p.kakaoMapUrl || p.kakao_map_url,
          auraScores: p.auraScores || p.aura_scores || {
            minimalism: Math.floor(Math.random() * 100),
            warmth: Math.floor(Math.random() * 100),
            industrial: Math.floor(Math.random() * 100),
            nature: Math.floor(Math.random() * 100),
            vibrancy: Math.floor(Math.random() * 100)
          }
        };
      })
      .filter((p: Place) => !isNaN(p.lat) && !isNaN(p.lng));
  } catch (error) {
    console.error("Error fetching places:", error);
    return [];
  }
}

export async function fetchPersonalizedRecommendations(activities: any[], lang: string): Promise<string> {
  const activitySummary = activities.map(a => `${a.type} on ${a.placeId || a.query}`).join(', ');
  const prompt = `
    Based on the following user activity in an aesthetic map app: ${activitySummary}.
    Analyze the user's taste in design, architecture, and cafes.
    Provide a brief (1-2 sentence) summary of their "Aura" or design persona.
    Then, suggest 3 specific design styles or types of places they would love.
    Language: ${lang}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
    });
    return response.text || "";
  } catch (error) {
    console.error("Error fetching recommendations:", error);
    return "";
  }
}
