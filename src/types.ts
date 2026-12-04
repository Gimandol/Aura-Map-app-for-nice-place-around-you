export type Language = 'ko' | 'en' | 'ja';

export type PlaceCategory =
  | 'cafe'
  | 'architecture'
  | 'shop'
  | 'gallery'
  | 'studio'
  | 'park'
  | 'library'
  | 'hotel'
  | 'restaurant'
  | 'landmark';

export const PLACE_CATEGORIES: PlaceCategory[] = [
  'cafe',
  'architecture',
  'shop',
  'gallery',
  'studio',
  'park',
  'library',
  'hotel',
  'restaurant',
  'landmark',
];

export interface AuraScores {
  minimalism: number;
  warmth: number;
  industrial: number;
  nature: number;
  vibrancy: number;
}

export interface Place {
  id: string;
  name: string;
  description: string;
  category: PlaceCategory;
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
  isPersisted?: boolean;
  naverMapUrl?: string;
  kakaoMapUrl?: string;
  auraScores?: AuraScores;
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
  allCategories: string;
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
  addressLabel: string;
  descriptionLabel: string;
  categoryLabel: string;
  distanceUnit: string;
  km: string;
  walkingMinutes: string;
  naverMap: string;
  kakaoMap: string;
  searchRadius: string;
  listView: string;
  recenter: string;
  refreshSearch: string;
  apiKeyLabel: string;
  apiKeyPlaceholder: string;
  apiKeyMissing: string;
  locationModeLabel: string;
  useCurrentGps: string;
  useMapCenter: string;
  pickOnMap: string;
  pickingLocationBanner: string;
  confirmLocation: string;
  account: string;
}

export const translations: Record<Language, Translation> = {
  ko: {
    welcome: 'Aura',
    selectLanguage: '언어를 선택해주세요',
    getStarted: '시작하기',
    findingSpaces: '영감을 주는 공간을 찾는 중...',
    nearbyInspiration: '근처의 영감 탐색',
    settings: '설정',
    language: '언어',
    searchPlaceholder: '장소 이름·주소·키워드 검색...',
    loading: '공간 분석 중...',
    noResults: '조건에 맞는 공간을 찾지 못했습니다. 반경을 넓혀 다시 탐색해보세요.',
    errorLocation: '위치 정보를 가져올 수 없어 기본 위치(서울)로 표시합니다.',
    artistNote: '한 줄 메모',
    allCategories: '전체',
    architecture: '건축',
    cafe: '카페',
    shop: '상점',
    gallery: '갤러리',
    studio: '스튜디오',
    park: '공원',
    library: '도서관',
    hotel: '호텔',
    restaurant: '레스토랑',
    landmark: '랜드마크',
    inspiration: '공간 영감',
    searchThisArea: '이 지역 탐색',
    arView: 'AR 뷰파인더',
    addPlace: '장소 등록',
    community: '커뮤니티',
    personalized: '취향 분석',
    likes: '좋아요',
    comments: '댓글',
    uploadPhoto: '사진 업로드 (자동 최적화)',
    submit: '등록',
    cancel: '취소',
    login: 'Google 로그인',
    logout: '로그아웃',
    placeName: '장소 이름',
    addressLabel: '주소 (선택)',
    descriptionLabel: '공간 설명',
    categoryLabel: '카테고리',
    distanceUnit: '거리 표시 기준',
    km: '거리 (m / km)',
    walkingMinutes: '도보 시간 (분)',
    naverMap: '네이버 지도',
    kakaoMap: '카카오맵',
    searchRadius: '탐색 반경 (km)',
    listView: '장소 목록',
    recenter: '내 위치로',
    refreshSearch: '다시 탐색',
    apiKeyLabel: 'Gemini API 키 (로컬 테스트용)',
    apiKeyPlaceholder: 'AIza... (비워두면 환경변수 사용)',
    apiKeyMissing: 'Gemini API 키가 설정되지 않았습니다. 우측 상단 설정에서 API 키를 입력하거나 .env.local에 GEMINI_API_KEY를 설정해주세요.',
    locationModeLabel: '등록 위치',
    useCurrentGps: '내 GPS 위치',
    useMapCenter: '현재 지도 중심',
    pickOnMap: '지도에서 직접 찍기',
    pickingLocationBanner: '지도에서 등록할 위치를 클릭해주세요',
    confirmLocation: '이 위치로 선택',
    account: '계정',
  },
  en: {
    welcome: 'Aura',
    selectLanguage: 'Select Language',
    getStarted: 'Get Started',
    findingSpaces: 'Finding inspiring spaces...',
    nearbyInspiration: 'Nearby Inspiration',
    settings: 'Settings',
    language: 'Language',
    searchPlaceholder: 'Search places, addresses, keywords...',
    loading: 'Analyzing...',
    noResults: 'No spaces matched. Try expanding your search radius.',
    errorLocation: 'Could not access GPS. Showing default location (Seoul).',
    artistNote: 'Quick Note',
    allCategories: 'All',
    architecture: 'Architecture',
    cafe: 'Cafe',
    shop: 'Shop',
    gallery: 'Gallery',
    studio: 'Studio',
    park: 'Park',
    library: 'Library',
    hotel: 'Hotel',
    restaurant: 'Restaurant',
    landmark: 'Landmark',
    inspiration: 'Inspiration',
    searchThisArea: 'Search this area',
    arView: 'AR Viewfinder',
    addPlace: 'Add Place',
    community: 'Community',
    personalized: 'For You',
    likes: 'Likes',
    comments: 'Comments',
    uploadPhoto: 'Upload Photo (Auto-optimized)',
    submit: 'Submit',
    cancel: 'Cancel',
    login: 'Sign in with Google',
    logout: 'Logout',
    placeName: 'Place Name',
    addressLabel: 'Address (optional)',
    descriptionLabel: 'Description',
    categoryLabel: 'Category',
    distanceUnit: 'Distance Unit',
    km: 'Kilometers (km)',
    walkingMinutes: 'Walking Minutes',
    naverMap: 'Naver Map',
    kakaoMap: 'Kakao Map',
    searchRadius: 'Search Radius (km)',
    listView: 'Places List',
    recenter: 'Recenter',
    refreshSearch: 'Refresh',
    apiKeyLabel: 'Gemini API Key (Local Dev)',
    apiKeyPlaceholder: 'AIza... (leave blank to use env)',
    apiKeyMissing: 'Gemini API key is missing. Add it in Settings or set GEMINI_API_KEY in .env.local.',
    locationModeLabel: 'Place Location',
    useCurrentGps: 'My GPS',
    useMapCenter: 'Map Center',
    pickOnMap: 'Pick on Map',
    pickingLocationBanner: 'Tap anywhere on the map to choose the location',
    confirmLocation: 'Confirm Location',
    account: 'Account',
  },
  ja: {
    welcome: 'Aura',
    selectLanguage: '言語を選択してください',
    getStarted: 'はじめる',
    findingSpaces: 'インスピレーションを探しています...',
    nearbyInspiration: '近くのインスピレーション',
    settings: '設定',
    language: '言語',
    searchPlaceholder: '場所・住所・キーワードを検索...',
    loading: '分析中...',
    noResults: '条件に合う空間が見つかりませんでした。検索半径を広げてみてください。',
    errorLocation: '位置情報を取得できなかったため、デフォルト位置を表示します。',
    artistNote: 'ひとことメモ',
    allCategories: 'すべて',
    architecture: '建築',
    cafe: 'カフェ',
    shop: 'ショップ',
    gallery: 'ギャラリー',
    studio: 'スタジオ',
    park: '公園',
    library: '図書館',
    hotel: 'ホテル',
    restaurant: 'レストラン',
    landmark: 'ランドマーク',
    inspiration: 'インスピレーション',
    searchThisArea: 'このエリアを検索',
    arView: 'ARビューファインダー',
    addPlace: '場所を追加',
    community: 'コミュニティ',
    personalized: 'あなたへの分析',
    likes: 'いいね',
    comments: 'コメント',
    uploadPhoto: '写真をアップロード（自動最適化）',
    submit: '登録',
    cancel: 'キャンセル',
    login: 'Googleでログイン',
    logout: 'ログアウト',
    placeName: '場所の名前',
    addressLabel: '住所（任意）',
    descriptionLabel: '説明',
    categoryLabel: 'カテゴリー',
    distanceUnit: '距離の表示基準',
    km: '距離 (m / km)',
    walkingMinutes: '徒歩時間 (分)',
    naverMap: 'Naver マップ',
    kakaoMap: 'Kakao マップ',
    searchRadius: '探索半径 (km)',
    listView: 'スポット一覧',
    recenter: '現在地へ',
    refreshSearch: '再検索',
    apiKeyLabel: 'Gemini API キー (ローカル用)',
    apiKeyPlaceholder: 'AIza... (空欄時は環境変数を使用)',
    apiKeyMissing: 'Gemini APIキーが設定されていません。設定画面から入力するか .env.local に設定してください。',
    locationModeLabel: '登録位置',
    useCurrentGps: '現在地(GPS)',
    useMapCenter: '地図の中心',
    pickOnMap: '地図上で選択',
    pickingLocationBanner: '地図上で登録したい場所をタップしてください',
    confirmLocation: 'この位置にする',
    account: 'アカウント',
  },
};
