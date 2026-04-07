export type Language = 'ko' | 'en' | 'ja';

export interface Place {
  id: string;
  name: string;
  description: string;
  category: 'cafe' | 'architecture' | 'shop' | 'gallery' | 'studio' | 'park' | 'library' | 'hotel' | 'restaurant' | 'landmark';
  lat: number;
  lng: number;
  address: string;
  artistNote: string;
  sources: string[];
  photoUrl?: string;
  creatorId?: string;
  creatorName?: string;
  likesCount?: number;
  isAiGenerated?: boolean;
  naverMapUrl?: string;
  kakaoMapUrl?: string;
  auraScores?: {
    minimalism: number;
    warmth: number;
    industrial: number;
    nature: number;
    vibrancy: number;
  };
}

export interface Translation {
  welcome: string;
  selectLanguage: string;
  getStarted: string;
  findingSpaces: string;
  nearbyInspiration: string;
  settings: string;
  language: string;
  searchPlaceholder: string;
  loading: string;
  noResults: string;
  errorLocation: string;
  artistNote: string;
  architecture: string;
  cafe: string;
  shop: string;
  gallery: string;
  studio: string;
  park: string;
  library: string;
  hotel: string;
  restaurant: string;
  landmark: string;
  inspiration: string;
  searchThisArea: string;
  arView: string;
  addPlace: string;
  community: string;
  personalized: string;
  likes: string;
  comments: string;
  uploadPhoto: string;
  submit: string;
  cancel: string;
  login: string;
  logout: string;
  placeName: string;
  descriptionLabel: string;
  categoryLabel: string;
  distanceUnit: string;
  km: string;
  walkingMinutes: string;
  naverMap: string;
  kakaoMap: string;
  searchRadius: string;
}

export const translations: Record<Language, Translation> = {
  ko: {
    welcome: "Aura",
    selectLanguage: "언어를 선택해주세요",
    getStarted: "시작하기",
    findingSpaces: "영감을 주는 공간을 찾는 중...",
    nearbyInspiration: "근처의 영감",
    settings: "설정",
    language: "언어",
    searchPlaceholder: "장소 검색...",
    loading: "분석 중...",
    noResults: "근처에 특별한 공간을 찾지 못했습니다.",
    errorLocation: "위치 정보를 가져올 수 없습니다.",
    artistNote: "아티스트를 위한 노트",
    architecture: "건축",
    cafe: "카페",
    shop: "상점",
    gallery: "갤러리",
    studio: "스튜디오",
    park: "공원",
    library: "도서관",
    hotel: "호텔",
    restaurant: "레스토랑",
    landmark: "랜드마크",
    inspiration: "영감",
    searchThisArea: "이 지역 검색",
    arView: "AR 뷰파인더",
    addPlace: "장소 추가",
    community: "커뮤니티",
    personalized: "당신을 위한 추천",
    likes: "좋아요",
    comments: "댓글",
    uploadPhoto: "사진 업로드",
    submit: "등록",
    cancel: "취소",
    login: "Google로 로그인",
    logout: "로그아웃",
    placeName: "장소 이름",
    descriptionLabel: "설명",
    categoryLabel: "카테고리",
    distanceUnit: "거리 표시 기준",
    km: "킬로미터 (km)",
    walkingMinutes: "도보 시간 (분)",
    naverMap: "네이버 지도",
    kakaoMap: "카카오 맵",
    searchRadius: "탐색 반경 (km)",
  },
  en: {
    welcome: "Aura",
    selectLanguage: "Select Language",
    getStarted: "Get Started",
    findingSpaces: "Finding inspiring spaces...",
    nearbyInspiration: "Nearby Inspiration",
    settings: "Settings",
    language: "Language",
    searchPlaceholder: "Search places...",
    loading: "Analyzing...",
    noResults: "No special spaces found nearby.",
    errorLocation: "Could not get location.",
    artistNote: "Artist's Note",
    architecture: "Architecture",
    cafe: "Cafe",
    shop: "Shop",
    gallery: "Gallery",
    studio: "Studio",
    park: "Park",
    library: "Library",
    hotel: "Hotel",
    restaurant: "Restaurant",
    landmark: "Landmark",
    inspiration: "Inspiration",
    searchThisArea: "Search this area",
    arView: "AR Viewfinder",
    addPlace: "Add Place",
    community: "Community",
    personalized: "For You",
    likes: "Likes",
    comments: "Comments",
    uploadPhoto: "Upload Photo",
    submit: "Submit",
    cancel: "Cancel",
    login: "Login with Google",
    logout: "Logout",
    placeName: "Place Name",
    descriptionLabel: "Description",
    categoryLabel: "Category",
    distanceUnit: "Distance Unit",
    km: "Kilometers (km)",
    walkingMinutes: "Walking Minutes",
    naverMap: "Naver Map",
    kakaoMap: "Kakao Map",
    searchRadius: "Search Radius (km)",
  },
  ja: {
    welcome: "Aura",
    selectLanguage: "言語を選択してください",
    getStarted: "はじめる",
    findingSpaces: "インスピレーションを探しています...",
    nearbyInspiration: "近くのインスピレーション",
    settings: "設定",
    language: "言語",
    searchPlaceholder: "場所を検索...",
    loading: "分析中...",
    noResults: "近くに特別な空間が見つかりませんでした。",
    errorLocation: "位置情報を取得できませんでした。",
    artistNote: "アーティストのためのノート",
    architecture: "建築",
    cafe: "カフェ",
    shop: "ショップ",
    gallery: "ギャラリー",
    studio: "スタジオ",
    park: "公園",
    library: "図書館",
    hotel: "ホテル",
    restaurant: "レストラン",
    landmark: "ランドマーク",
    inspiration: "インスピレーション",
    searchThisArea: "このエリアを検索",
    arView: "ARビューファインダー",
    addPlace: "場所を追加",
    community: "コミュニティ",
    personalized: "あなたへのオススメ",
    likes: "いいね",
    comments: "コメント",
    uploadPhoto: "写真をアップロード",
    submit: "登録",
    cancel: "キャンセル",
    login: "Googleでログイン",
    logout: "ログアウト",
    placeName: "場所の名前",
    descriptionLabel: "説明",
    categoryLabel: "カテゴリー",
    distanceUnit: "距離の表示基準",
    km: "キロメートル (km)",
    walkingMinutes: "徒歩時間 (分)",
    naverMap: "Naver マップ",
    kakaoMap: "Kakao マップ",
    searchRadius: "探索半径 (km)",
  }
}
