# Aura 개발 & 개선 일지 (2026-12-04)

Google AI Studio에서 처음 프로토타이핑했던 **Aura** 앱을 **Antigravity** 환경으로 가져와 버그 수정, Gemini API 최신화, 다중 소스 탐색·대표 이미지 파이프라인 구축, 20~30대 타깃 UI 리파인 및 브라우저 기반 E2E 테스트 과정에서 겪은 시행착오를 정리한 기록입니다.

---

## 1. 주요 개선 내역

### Gemini API & 탐색 파이프라인 고도화
- **최신 SDK 및 Interactions API 전환**: `@google/genai` `v3.7` 업그레이드 및 `ai.interactions.create()` 적용 (`store: false`, `thinking_level: "low"`).
- **Structured Output (JSON Schema)**: 기존 정규식 파싱(`text.match(...)`)을 엄격한 `response_format` JSON 스키마로 교체해 응답 파싱 실패 제거.
- **다중 소스 탐색 확장**: OpenStreetMap Overpass(바운딩 박스 쿼리) + 한/일/영 위키피디아 GeoSearch를 병렬 결합하고 프랜차이즈 체인·관공서·역·일반 학교 필터링 추가.
- **실제 공간 대표 이미지 자동 매칭**: OSM `image` → Wikidata `P18` 일괄 조회 → Wikipedia `pageimages` → Wikimedia Commons 반경 55m 지오태그 사진 순으로 매칭하며, 중복 이미지 방지 로직 적용.
- **캐싱 & 중복 마커 제거**: 위치 그리드 기반 `sessionStorage` 캐싱 및 이름·좌표 거리 기준 중복 병합(`mergeUniquePlaces`).

### 핵심 버그 수정 및 안정성 강화
- **패키지 임포트 불일치 해결**: 미설치된 `framer-motion` 임포트를 `motion/react`로 통일 (`AddPlaceModal`, `ARViewfinder`).
- **탐색 반경 미반영 수정**: `discoverPlaces` 의존성 배열에 `searchRadius` 추가 및 `localStorage` 영속화.
- **AR 뷰파인더 누수 수정**: 종료 시 `MediaStream` 트랙과 `deviceorientation` 리스너(capture 플래그 포함)가 확실히 해제되도록 수정하고, PC/비센서 환경용 360° 드래그 탐색 지원.
- **이미지 압축 업로드**: Canvas 리사이징(최대 1000px, JPEG 0.78)으로 Firestore 1MB 문서 크기 제한 초과 방지.
- **Firestore 보안 규칙 확장**: 기존 3개 카테고리 제한을 10개 전체 카테고리로 확장(`firestore.rules`).
- **전역 `ErrorBoundary` 추가**: 런타임 예외 발생 시 빈 화면으로 멈추지 않고 복구 UI 표시(`src/main.tsx`).

### UI/UX & 성능 최적화 (20~30대 타깃 리파인)
- **비로그인 설정 접근**: 로그인 없이도 언어·탐색 반경·거리 단위·로컬 테스트용 Gemini API 키 설정 가능 (`SettingsDrawer`).
- **카테고리 필터 & 장소 목록 드로어**: 거리순 정렬, 키워드 검색, 대표 썸네일이 포함된 목록 뷰 추가 (`PlacesListDrawer`).
- **지도 시인성 및 마커 구분**: 자연스러운 컬러 톤 지도 복원, 카테고리별 고유 색상 마커 및 상단 필터 범례 점 매칭.
- **탈(脫) AI 템플릿 미니멀 디자인**: 좌측 상단 `Aura` 로고 및 우측 상단 액션 버튼의 둥근 사각 박스를 제거해 아이콘·타이포그래피 자체로 배치하고, `"아티스트를 위한 노트"`, `"공간 영감"`, `"Representative View"`, `"Atmospheric Aura Profile"` 같은 과한 장식 제목 제거.
- **렌더링·번들 최적화**: Leaflet `DivIcon` 인스턴스 캐싱 및 Vite `manualChunks`로 단일 1.94MB 번들을 6개 청크(모두 500kB 미만)로 분리.

---

## 2. 오늘의 시행착오 & 트러블슈팅 기록

1. **CARTO 베이스맵 타일 `API KEY REQUIRED` 워터마크 노출**
   - *현상*: 깔끔한 라이트 타일을 위해 `basemaps.cartocdn.com`으로 변경했으나 실제 브라우저에서 API 키 요구 플레이스홀더 이미지가 출력됨.
   - *해결*: 무료 공개 OpenStreetMap 타일로 복원하고, 기존 `.leaflet-container` 전체 흑백 필터(마커 주황색까지 회색으로 덮던 버그)를 `.leaflet-tile-pane`에만 적용한 뒤 자연 컬러 톤(`saturate(85%) contrast(104%)`)으로 조정.

2. **무료 티어(Free Tier) Gemini API 키에서 `429 Quota Exceeded` 발생**
   - *현상*: Google AI Studio 웹 외부에서 무료 티어 API 키로 `google_maps` / `google_search` 그라운딩 도구를 호출하자 무료 할당량 0으로 인해 `429` 오류 발생.
   - *해결*: 유료 티어 키에서는 네이티브 Google Maps/Search 그라운딩을 사용하고, `429` 감지 시 자동으로 `localStorage`에 기록한 뒤 **OpenStreetMap Overpass + Wikipedia 실제 좌표 데이터 + 무료 티어 Gemini 모델(`gemini-3.5-flash-lite` / `gemini-4-hydrogen` / `gemini-3.8-flash`)** 하이브리드 파이프라인으로 즉시 전환되도록 구성.

3. **넓은 반경(9.5km)에서 Overpass `around:` 쿼리 타임아웃**
   - *현상*: 반경 9.5km 설정 시 `around:9500` 반경 검색이 10초를 초과해 중단(`ERR_ABORTED`)되면서 카페·상점 후보가 누락됨.
   - *해결*: 10배 이상 빠른 바운딩 박스(`[bbox:s,w,n,e]`) 쿼리로 전환하고 `overpass.kumi.systems` 미러 폴백을 추가해 넓은 반경에서도 안정적으로 `HTTP 200` 응답 확보.

4. **임의 장소 생성("도시샤 갤러리" 등) 및 동일 사진 중복 매칭**
   - *현상*: 최소 장소 개수를 맞추려 AI가 실제 없는 캠퍼스 갤러리를 지어내거나, 도시명 검색 폴백으로 서로 다른 두 장소에 같은 사찰 사진이 배정됨.
   - *해결*: 프롬프트에서 최소 개수 강제를 제거하고 검증된 후보 목록 외 장소는 후처리에서 자동 제외하도록 잠금. 또한 `usedPhotos` 집합으로 배치 내 중복 이미지를 차단하고, 위키피디아 검색 폴백에 제목 일치/300m 좌표 근접 조건을 추가.

5. **장소 이름의 `/` 기호로 인한 Firestore 경로 크래시 (빈 화면)**
   - *현상*: `"HEP (shopping mall) (헵 / HEP FIVE)"`처럼 `/`가 포함된 장소의 마커를 클릭하면 `places/{id}/comments` 경로가 4세그먼트로 깨지며 `FirebaseError: invalid-argument`로 앱 전체가 언마운트됨.
   - *해결*: `sanitizeFirestoreId()`로 모든 특수문자(`/`, `\`, `?`, `#` 등)를 치환하고 Firestore `collection`/`doc` 호출을 세그먼트 인자 방식(`collection(db, 'places', safeDocId, 'comments')`)으로 변경 + `ErrorBoundary` 적용.
