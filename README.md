# Aura

내 주변의 감각적인 공간(카페, 건축물, 갤러리, 독립서점·편집숍, 공원, 도서관 등)을 탐색하고 기록하는 **지도 기반 큐레이션 웹 앱**입니다.

## 화면 미리보기

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/map-view.png" alt="Aura 메인 지도 및 탐색 화면" width="320" /><br />
      <sub><b>메인 지도 & 카테고리 필터 탐색</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/place-detail.png" alt="Aura 장소 상세 시트 및 Aura 레이더 차트" width="320" /><br />
      <sub><b>실제 공간 대표 사진 & Aura 레이더 차트</b></sub>
    </td>
  </tr>
</table>

---

## 주요 기능

- **다중 소스 기반 주변 공간 탐색**
  - **유료 티어 API 키**: Gemini Interactions API(`@google/genai` v3.7) + Google Maps / Google Search 그라운딩
  - **무료 티어 API 키 자동 대응**: 무료 할당량 제한(`429`) 감지 시 **OpenStreetMap Overpass(바운딩 박스)** + **한국어/일본어/영어 위키피디아 GeoSearch**의 실제 좌표 데이터와 무료 티어 Gemini 모델(`gemini-3.5-flash-lite` / `gemini-4-hydrogen` / `gemini-3.8-flash`)로 자동 전환
  - 프랜차이즈 체인, 일반 학교, 기차역, 관공서를 자동 제외하고 검증된 실제 공간만 큐레이션
- **실제 공간 대표 이미지 자동 매칭**
  - OpenStreetMap `image`, Wikidata `P18`, Wikipedia `pageimages`, Wikimedia Commons 근접 지오태그 실사 사진을 중복 없이 자동 매칭
- **카테고리별 컬러 마커 & 목록 뷰**
  - 10개 카테고리별 고유 색상 마커 및 필터 칩, 거리순 정렬·키워드 검색이 가능한 장소 목록 드로어
  - 5가지 공간 지표(`Minimalism`, `Warmth`, `Industrial`, `Nature`, `Vibrancy`) 레이더 차트 및 네이버 지도·카카오맵·Google Maps 바로가기
- **커뮤니티 & AR 뷰파인더**
  - Google 로그인 후 공간 직접 등록(GPS / 지도 중심 / 지도 클릭 위치 선택 + 자동 이미지 압축 업로드), 좋아요, 댓글, 활동 기반 취향 분석
  - 카메라 및 360° 드래그 기반 AR 뷰파인더
- **다국어 지원**: 한국어(`ko`), English(`en`), 日本語(`ja`)

---

## 기술 스택

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Recharts, Lucide Icons
- **Map & Spatial Data**: Leaflet, React-Leaflet, OpenStreetMap Overpass API, Wikipedia / Wikidata / Wikimedia Commons API
- **AI**: `@google/genai` (Interactions API, Structured Output JSON Schema, `thinking_level: "low"`)
- **Backend / Auth**: Firebase Authentication (Google), Cloud Firestore

---

## 로컬 실행 방법

### 1. 의존성 설치
```bash
npm install
```

### 2. Gemini API 키 설정 (택 1)
1. **환경변수 파일 사용**: 프로젝트 루트에 `.env.local` 파일을 만들고 [Google AI Studio](https://aistudio.google.com/apikey)에서 발급받은 키를 입력합니다.
   ```env
   GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
   ```
2. **앱 내 설정 사용**: 별도 파일 없이 앱 실행 후 우측 상단 **설정(⚙️)** → **Gemini API 키** 칸에 직접 입력해 저장할 수 있습니다.

### 3. 개발 서버 실행
```bash
npm run dev
```
브라우저에서 `http://localhost:3000` 으로 접속합니다.

### 4. 타입 검사 및 프로덕션 빌드
```bash
npm run lint
npm run build
```

---

## 프로젝트 구조

```text
├── src/
│   ├── App.tsx                       # 메인 지도, 카테고리 필터, 상태 관리
│   ├── main.tsx                      # 엔트리포인트 & 전역 ErrorBoundary
│   ├── types.ts                      # Place 타입 및 한/영/일 다국어 사전
│   ├── components/
│   │   ├── PlaceIcon.tsx             # 10개 카테고리 아이콘 및 마커 컬러 맵
│   │   ├── PlacesListDrawer.tsx      # 거리순 장소 목록 & 키워드 검색 드로어
│   │   ├── PlaceDetailSheet.tsx      # 공간 대표 사진, Aura 차트, 지도 링크, 댓글 시트
│   │   ├── SettingsDrawer.tsx        # 비로그인 접근 가능한 설정 드로어
│   │   ├── AddPlaceModal.tsx         # 위치 선택 & 자동 압축 사진 업로드 모달
│   │   └── ARViewfinder.tsx          # 카메라/360° 드래그 AR 뷰파인더
│   ├── services/
│   │   ├── geminiService.ts          # Gemini Interactions API & 하이브리드 탐색
│   │   └── placeMediaAndSources.ts   # Overpass/Wikipedia 다중 소스 & 대표 사진 매칭
│   └── lib/
│       ├── firebase.ts               # Firebase Auth / Firestore 초기화
│       └── utils.ts                  # 거리 계산, 중복 병합, ID 정제, 이미지 압축
├── firestore.rules                   # Firestore 보안 규칙
└── DEVLOG.md                         # 개선 내역 및 트러블슈팅(시행착오) 기록
```

---

## 개발 배경 및 워크플로우

- **초기 프로토타이핑 (Google AI Studio)**: 주변의 감각적인 공간을 탐색하는 핵심 아이디어와 기본 React + Leaflet + Firebase 구조를 빠르게 검증했습니다.
- **고도화 및 검증 (Antigravity)**: 실제 사용 과정에서 드러난 성능·안정성·UX 문제를 중심으로 리팩토링과 브라우저 E2E 테스트를 진행했습니다.
  - **API/비용·할당량 대응**: 무료 티어 키의 그라운딩 `429` 제한을 파악하고, OpenStreetMap Overpass + Wikipedia 다중 소스 기반 하이브리드 파이프라인으로 전환
  - **쿼리·번들 최적화**: Overpass 반경 검색 타임아웃을 바운딩 박스 쿼리로 해결하고, 1.94MB 단일 번들을 6개 청크(모두 500kB 미만)로 분리
  - **데이터 정합성 및 안정성**: AI 임의 장소 생성 차단, 중복 사진 매칭 방지, 장소명 `/` 기호로 인한 Firestore 경로 크래시 수정 및 `ErrorBoundary` 적용
  - **UX 리파인**: 20~30대 타깃에 맞춰 지도 시인성 개선, 카테고리별 컬러 마커, 박스 없는 미니멀 아이콘 UI로 재정비

자세한 시행착오와 트러블슈팅 과정은 [DEVLOG.md](./DEVLOG.md)에 기록해 두었습니다.
