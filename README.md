# Aura

身近な感性あふれる空間（カフェ・建築・ギャラリー・独立系書店・公園など）を発見し記録する地図ベースのキュレーションWebアプリ / A map-based curation web app for discovering and recording aesthetically inspiring spaces (cafes, architecture, galleries, indie bookstores, parks, and more) nearby.

🛠️ **Tech Stack:**
![React](https://img.shields.io/badge/React_19-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript_5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white)
![Gemini API](https://img.shields.io/badge/Gemini_API-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-DD2C00?style=flat-square&logo=firebase&logoColor=white)
![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap_Overpass-7EBC6F?style=flat-square&logo=openstreetmap&logoColor=white)

---

<details open>
<summary><strong>🇯🇵 日本語 (Default)</strong></summary>

## 概要

**Aura** は、現在地や地図上の任意のエリア周辺にある感性豊かな空間（カフェ、建築、ギャラリー、独立系書店・セレクトショップ、公園、図書館など）を探索し、記録・共有できる **地図ベースの空間キュレーションWebアプリ** です。

---

## 画面プレビュー

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/map-view.png" alt="Aura メイン地図および探索画面" width="320" /><br />
      <sub><b>メイン地図 &amp; カテゴリーフィルター探索</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/place-detail.png" alt="Aura スポット詳細シートおよび Aura レーダーチャート" width="320" /><br />
      <sub><b>実写スポット写真 &amp; Aura レーダーチャート</b></sub>
    </td>
  </tr>
</table>

---

## 主な機能

- **マルチソース基盤の周辺空間探索**
  - **有料ティア API キー**: Gemini Interactions API（`@google/genai` v3.7、`gemini-3.8-flash`、`thinking_level: "low"`）＋ Google Maps / Google Search グラウンディング
  - **無料ティア API キー自動対応**: クォータ制限（`429`）やツール制約を検知すると `localStorage` に記録し、**OpenStreetMap Overpass API（バウンディングボックス検索 + ミラーフォールバック）** ＋ **日本語/韓国語/英語 Wikipedia GeoSearch** の実在座標データと無料ティア Gemini モデル（`gemini-3.5-flash-lite` → `gemini-4-hydrogen` → `gemini-3.8-flash`）の Structured Output（JSON Schema）へ自動切替
  - フランチャイズチェーン、一般的な学校・大学、駅、官公庁・病院を自動除外し、候補外の架空スポット生成を後処理でブロック
  - 位置グリッド基準のメモリ／`sessionStorage` キャッシングと座標・名称ベースの重複マージ
- **実在空間の代表画像自動マッチング**
  - OpenStreetMap `image` / `wikimedia_commons` → Wikidata `P18` 一括取得 → Wikipedia `pageimages` → Wikimedia Commons 半径55m以内のジオタグ実写写真 → Wikipedia タイトル・座標一致検索の順で、バッチ内の重複を防ぎつつ自動マッチング
- **10カテゴリー別カラーマーカー &amp; リストビュー**
  - 10カテゴリー（`cafe`, `architecture`, `shop`, `gallery`, `studio`, `park`, `library`, `hotel`, `restaurant`, `landmark`）固有のカラーマーカー（`DivIcon` キャッシュ）およびフィルターチップ
  - 距離順ソート・キーワード検索・サムネイル表示を備えたスポット一覧ドロワー（`PlacesListDrawer`）
  - 探索半径（`0.5–10 km`）および距離表示単位（`m / km` または徒歩分数）をログイン不要で設定可能
- **スポット詳細シート &amp; 5軸 Aura レーダーチャート**
  - 5つの空間指標（`Minimalism`, `Warmth`, `Industrial`, `Nature`, `Vibrancy`）を Recharts レーダーチャートで可視化
  - Google 画像検索ショートカット、Google Maps リンク（韓国エリアでは Naver マップ・Kakao マップも自動生成）、参照ソースリンクを表示
- **コミュニティ機能 &amp; AI 嗜好分析**
  - Google ログイン（Firebase Auth）後にスポット登録（現在地 GPS / 地図中心 / 地図上タップの3方式＋Canvas による最大1000px・JPEG 0.78 自動圧縮アップロード）、いいね、コメント投稿に対応
  - 閲覧・検索・いいね履歴（未ログイン時は探索済みスポット）をもとに、Gemini が「Design Aura」と次に訪れるべき空間タイプを分析
- **AR ビューファインダー**
  - 背面カメラと `deviceorientation` センサー（iOS 権限リクエスト対応）を用いた AR オーバーレイ表示
  - カメラ非対応・PC 環境では左右ドラッグによる 360° 方位探索モードへ自動フォールバックし、終了時に `MediaStream` とイベントリスナーを確実に解放
- **多言語 UI 対応**: 日本語（`ja`）・韓国語（`ko`）・English（`en`）

---

## 探索・画像マッチングパイプライン

```mermaid
flowchart LR
    A["位置座標 & 探索半径 (0.5-10km)"] --> B["並列候補収集: Overpass BBox + Wikipedia GeoSearch"]
    B --> C{"Gemini API ティア判定"}
    C -->|"有料ティア"| D["gemini-3.8-flash + Google Maps/Search Grounding"]
    C -->|"429 / 無料ティア自動切替"| E["gemini-3.5-flash-lite / 4-hydrogen / 3.8-flash + Structured JSON"]
    D --> F["正規化 & 実在候補検証"]
    E --> F
    F --> G["実写画像マッチング: OSM / Wikidata P18 / Wikipedia / Commons 55m"]
    G --> H["キャッシュ保存 & 地図・一覧表示"]
```

---

## 技術スタック

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Recharts, Lucide Icons, `react-markdown`
- **Map &amp; Spatial Data**: Leaflet, React-Leaflet, OpenStreetMap Overpass API, Wikipedia / Wikidata / Wikimedia Commons API
- **AI**: `@google/genai` v3.7（Interactions API, Structured Output JSON Schema, `thinking_level: "low"`）
- **Backend / Auth**: Firebase Authentication（Google）, Cloud Firestore（`firestore.rules`）

---

## ローカル実行方法

### 1. 依存パッケージのインストール

```bash
npm install
```

### 2. Gemini API キーの設定（いずれかを選択）

1. **環境変数ファイルを使用**: `.env.example`（実際のキーを含まない変数名テンプレート）をコピーしてプロジェクトルートに `.env.local`（または `.env`）を作成し、[Google AI Studio](https://aistudio.google.com/apikey) で取得したキーを設定します（`VITE_GEMINI_API_KEY` にも対応しています。`.env*` ファイルは `.gitignore` により除外されます）。

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GEMINI_API_KEY="<YOUR_GEMINI_API_KEY>"
   ```

2. **アプリ内設定から入力**: 環境変数ファイルなしで起動し、右上の **設定（⚙️）** → **Gemini API キー** 欄に直接入力してブラウザの `localStorage` に保存できます。

> **Note**: コミュニティ機能（Google ログイン・スポット登録・いいね・コメント）は `firebase-applet-config.json` の Firebase プロジェクト設定を使用します。

### 3. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで `http://localhost:3000` にアクセスします。

### 4. 型チェック・ビルド・プレビュー

```bash
npm run lint
npm run build
npm run preview
```

### 5. モバイル端末でのテスト

- **同一 Wi-Fi からのアクセス**: `npm run dev` は `vite --port=3000 --host=0.0.0.0` で起動するため、同じネットワーク上のスマートフォンから `http://<PCのローカルIP>:3000` でアクセスできます。
- **モバイル向けレスポンシブ UI**: モバイル幅では現在地ボタン＋メニューを備えたコンパクトヘッダー、横スクロール可能なカテゴリーチップ、768px 未満でスポット選択時に自動クローズする全画面 `PlacesListDrawer`、ボトムシート形式の `PlaceDetailSheet`、および `AddPlaceModal` での自動圧縮写真アップロード（最大 1000px・JPEG 0.78）に対応しています。
- **GPS・カメラ・AR センサーの HTTPS 要件**: ローカル IP への平文 HTTP 接続では、ブラウザのセキュリティ制限により位置情報（`navigator.geolocation` はデフォルトのソウル座標 `37.5665, 126.978` へフォールバック）、背面カメラ（`getUserMedia`）、方位センサー（`deviceorientation`）が制限されます。カメラ・センサーが利用できない環境では、`ARViewfinder` は自動的に左右ドラッグによる 360° 探索モードへ切り替わります。
- **実機機能（GPS / 背面カメラ AR / iOS センサー）の検証**: Cloudflare Tunnel や ngrok などの HTTPS トンネルまたは HTTPS デプロイ環境からアクセスし、iOS Safari では AR 画面内の **センサー有効化** ボタンから `DeviceOrientationEvent.requestPermission` を許可してください。トンネルやカスタムドメインで Google ログインを利用する場合は、Firebase Console → Authentication → Settings → Authorized domains に該当ドメインを追加してください。

---

## プロジェクト構造

```text
├── src/
│   ├── App.tsx                       # メイン地図、カテゴリーフィルター、状態管理
│   ├── main.tsx                      # エントリーポイント & グローバル ErrorBoundary
│   ├── index.css                     # Tailwind CSS v4 およびカスタムスタイル
│   ├── types.ts                      # Place 型定義・10カテゴリー・日韓英の多言語辞書
│   ├── components/
│   │   ├── PlaceIcon.tsx             # 10カテゴリーアイコンおよびマーカーカラーマップ
│   │   ├── PlacesListDrawer.tsx      # 距離順スポット一覧 & キーワード検索ドロワー
│   │   ├── PlaceDetailSheet.tsx      # 代表写真、Aura レーダーチャート、地図リンク、コメントシート
│   │   ├── SettingsDrawer.tsx        # 未ログインでもアクセス可能な設定ドロワー
│   │   ├── AddPlaceModal.tsx         # 位置選択（GPS/中心/タップ）& 自動圧縮写真アップロードモーダル
│   │   └── ARViewfinder.tsx          # カメラ / 360° ドラッグ対応 AR ビューファインダー
│   ├── services/
│   │   ├── geminiService.ts          # Gemini Interactions API & 有料/無料ハイブリッド探索
│   │   └── placeMediaAndSources.ts   # Overpass/Wikipedia マルチソース収集 & 代表写真マッチング
│   └── lib/
│       ├── firebase.ts               # Firebase Auth / Firestore 初期化
│       └── utils.ts                  # 距離計算、重複マージ、Firestore ID サニタイズ、画像圧縮
├── docs/screenshots/                 # アプリ画面スクリーンショット
├── firebase-applet-config.json       # Firebase アプリ設定
├── firebase-blueprint.json           # Firestore データモデル設計定義
├── firestore.rules                   # Firestore セキュリティルール（10カテゴリー検証）
├── vite.config.ts                    # Vite 設定（manualChunks による6チャンク分割）
├── .env.example                      # 環境変数テンプレート
├── LICENSE                           # MIT ライセンス
└── DEVLOG.md                         # 改善履歴およびトラブルシューティング記録
```

---

## 開発背景・ワークフロー

本プロジェクトは、AI 支援開発ツール（Google AI Studio / Antigravity）を活用して迅速にプロトタイピングし、実環境でのデバッグ・設計見直し・ブラウザ E2E 検証を主導的に反復して構築しました。

- **初期プロトタイピング（Google AI Studio）**: 周辺の感性豊かな空間を探索するコアコンセプトと、React + Leaflet + Firebase の基本構成を素早く検証しました。
- **高機能化・検証（Antigravity）**: 実使用時に判明したパフォーマンス・安定性・UX の課題を中心に、リファクタリングとブラウザベースの E2E テストを実施しました。
  - **API クォータ・コスト対策**: 無料ティアキーでのグラウンディング `429` 制限を特定し、OpenStreetMap Overpass + Wikipedia マルチソース連携のハイブリッドパイプラインへ移行
  - **クエリ・バンドル最適化**: Overpass 広域検索のタイムアウトをバウンディングボックスクエリ（＋ミラーフォールバック）で解消し、1.94MB の単一バンドルを6チャンク（すべて500kB未満）へ分割
  - **データ整合性・安定性強化**: AI による架空スポット生成の遮断、重複写真マッチングの防止、スポット名に含まれる `/` 記号による Firestore パスクラッシュの修正（`sanitizeFirestoreId`）および `ErrorBoundary` 導入
  - **UX リファイン**: 地図視認性の向上、カテゴリー別カラーマーカー導入、装飾的なボックスを排したミニマルなアイコン UI へ再設計

詳細な試行錯誤とトラブルシューティングの経緯は [DEVLOG.md](./DEVLOG.md) にまとめています。

</details>

---

<details>
<summary><strong>🇺🇸 English</strong></summary>

## Overview

**Aura** is a **map-based spatial curation web app** for discovering, recording, and sharing aesthetically inspiring places nearby—including independent cafes, architecture, galleries, independent bookstores, design shops, parks, and libraries.

---

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/map-view.png" alt="Aura main map and category filter view" width="320" /><br />
      <sub><b>Main Map &amp; Category Filter Discovery</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/place-detail.png" alt="Aura place detail sheet and Aura radar chart" width="320" /><br />
      <sub><b>Real Representative Photo &amp; Aura Radar Chart</b></sub>
    </td>
  </tr>
</table>

---

## Key Features

- **Multi-Source Nearby Space Discovery**
  - **Paid-Tier API Key**: Uses the Gemini Interactions API (`@google/genai` v3.7, `gemini-3.8-flash`, `thinking_level: "low"`) with native Google Maps &amp; Google Search grounding.
  - **Automatic Free-Tier Fallback**: Detects quota (`429`) or tool limits, persists the flag in `localStorage`, and automatically switches to real verified coordinates from **OpenStreetMap Overpass API (bounding-box query + mirror fallback)** + **Korean/Japanese/English Wikipedia GeoSearch**, curated via free-tier Gemini models (`gemini-3.5-flash-lite` → `gemini-4-hydrogen` → `gemini-3.8-flash`) with Structured Output (JSON Schema).
  - Automatically excludes franchise chains, general schools/universities, transit stations, hospitals, and municipal offices, and drops ungrounded/hallucinated places in post-processing.
  - Includes coordinate-grid caching (in-memory + `sessionStorage`) and name/distance deduplication (`mergeUniquePlaces`).
- **Automatic Real-Photo Matching**
  - Matches authentic space photography across OpenStreetMap `image` / `wikimedia_commons`, batched Wikidata `P18`, Wikipedia `pageimages`, Wikimedia Commons geo-tagged photos within 55m, and coordinate/title-verified Wikipedia searches while preventing duplicate images across a batch.
- **10 Category Color Markers &amp; List Drawer**
  - Distinct color-coded cached `DivIcon` markers and filter chips across 10 categories (`cafe`, `architecture`, `shop`, `gallery`, `studio`, `park`, `library`, `hotel`, `restaurant`, `landmark`).
  - Distance-sorted `PlacesListDrawer` with live keyword search and photo thumbnails.
  - Accessible without login: configure language, search radius (`0.5–10 km`), distance unit (`m / km` or walking minutes), and local Gemini API key in `SettingsDrawer`.
- **Place Detail Sheet &amp; 5-Axis Aura Radar Chart**
  - Visualizes 5 spatial dimensions (`Minimalism`, `Warmth`, `Industrial`, `Nature`, `Vibrancy`) with a Recharts radar chart.
  - Provides Google image search shortcut, Google Maps link (plus Naver Map &amp; Kakao Map links for locations in Korea), and source references.
- **Community &amp; AI Taste Analysis**
  - Sign in with Google (Firebase Auth) to add places (GPS / map center / tap-on-map location picker + automatic Canvas JPEG compression up to 1000px at 0.78 quality), like spots, and post comments.
  - Generates a personalized "Design Aura" summary and 3 next-to-explore spatial styles based on Firestore activity (or currently viewed/liked places when logged out).
- **AR Viewfinder**
  - Rear camera feed with `deviceorientation` heading/tilt tracking (including iOS sensor permission request) and automatic 360° horizontal drag fallback on desktop/non-sensor devices, with proper `MediaStream` and listener cleanup on exit.
- **Multi-Language Support**: Korean (`ko`), English (`en`), Japanese (`ja`).

---

## Discovery &amp; Photo Matching Pipeline

```mermaid
flowchart LR
    A["Coordinates & Radius (0.5-10km)"] --> B["Parallel Gathering: Overpass BBox + Wikipedia GeoSearch"]
    B --> C{"Gemini API Tier Check"}
    C -->|"Paid Tier"| D["gemini-3.8-flash + Google Maps/Search Grounding"]
    C -->|"429 / Free Tier Fallback"| E["gemini-3.5-flash-lite / 4-hydrogen / 3.8-flash + Structured JSON"]
    D --> F["Normalization & Candidate Verification"]
    E --> F
    F --> G["Photo Matching: OSM / Wikidata P18 / Wikipedia / Commons 55m"]
    G --> H["Cache & Render on Map / List"]
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Recharts, Lucide Icons, `react-markdown`
- **Map &amp; Spatial Data**: Leaflet, React-Leaflet, OpenStreetMap Overpass API, Wikipedia / Wikidata / Wikimedia Commons API
- **AI**: `@google/genai` v3.7 (Interactions API, Structured Output JSON Schema, `thinking_level: "low"`)
- **Backend / Auth**: Firebase Authentication (Google), Cloud Firestore (`firestore.rules`)

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Gemini API Key (Choose One)

1. **Via environment file**: Copy `.env.example` (variable names only, no actual keys) to `.env.local` (or `.env`) in the project root and add your key from [Google AI Studio](https://aistudio.google.com/apikey) (`VITE_GEMINI_API_KEY` is also supported; `.env*` files are ignored by `.gitignore`).

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GEMINI_API_KEY="<YOUR_GEMINI_API_KEY>"
   ```

2. **Via in-app Settings**: Launch the app directly, open **Settings (⚙️)** in the top-right corner, and enter your **Gemini API Key** (stored locally in browser `localStorage`).

> **Note**: Community features (Google login, adding places, likes, and comments) use the Firebase configuration in `firebase-applet-config.json`.

### 3. Run the Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 4. Type Check, Production Build &amp; Preview

```bash
npm run lint
npm run build
npm run preview
```

### 5. Testing on Mobile Devices

- **LAN access**: `npm run dev` runs `vite --port=3000 --host=0.0.0.0`, so devices on the same Wi-Fi network can open `http://<YOUR_PC_LOCAL_IP>:3000`.
- **Responsive mobile UX**: Mobile viewports switch to a compact header with recenter + menu drawer, horizontally scrollable category chips, a full-screen `PlacesListDrawer` (auto-closing on selection under 768px), a bottom-sheet `PlaceDetailSheet`, and mobile photo uploads with automatic Canvas compression (max 1000px, JPEG 0.78) in `AddPlaceModal`.
- **HTTPS requirement for GPS, Camera &amp; AR sensors**: Over plain HTTP on a LAN IP, mobile browsers block or restrict `navigator.geolocation` (falling back to default Seoul coordinates `37.5665, 126.978`), rear camera (`getUserMedia`), and orientation sensors (`deviceorientation`). When camera or sensor access is unavailable, `ARViewfinder` automatically falls back to 360° horizontal drag exploration.
- **Full mobile feature testing**: Use an HTTPS tunnel (e.g., Cloudflare Tunnel or ngrok) or an HTTPS deployment to test live GPS, rear-camera AR, and iOS orientation sensors (on iOS Safari, tap the sensor permission button in AR view to trigger `DeviceOrientationEvent.requestPermission`). If testing Firebase Google Sign-In over a tunnel or custom domain, add that domain under Firebase Console → Authentication → Settings → Authorized domains.

---

## Project Structure

```text
├── src/
│   ├── App.tsx                       # Main map, category filters, and application state
│   ├── main.tsx                      # Entry point & global ErrorBoundary
│   ├── index.css                     # Tailwind CSS v4 and custom map/UI styles
│   ├── types.ts                      # Place types, 10 categories, and ko/en/ja translations
│   ├── components/
│   │   ├── PlaceIcon.tsx             # 10 category icons and marker color map
│   │   ├── PlacesListDrawer.tsx      # Distance-sorted places list & keyword search drawer
│   │   ├── PlaceDetailSheet.tsx      # Representative photo, Aura chart, map links, and comments
│   │   ├── SettingsDrawer.tsx        # Guest-accessible settings drawer
│   │   ├── AddPlaceModal.tsx         # Location picker (GPS/center/map tap) & auto-compressed photo upload
│   │   └── ARViewfinder.tsx          # Camera & 360° drag-enabled AR viewfinder
│   ├── services/
│   │   ├── geminiService.ts          # Gemini Interactions API & paid/free hybrid discovery
│   │   └── placeMediaAndSources.ts   # Overpass/Wikipedia multi-source & photo matching pipeline
│   └── lib/
│       ├── firebase.ts               # Firebase Auth & Firestore initialization
│       └── utils.ts                  # Distance math, deduplication, Firestore ID sanitization, image compression
├── docs/screenshots/                 # App preview screenshots
├── firebase-applet-config.json       # Firebase app configuration
├── firebase-blueprint.json           # Firestore data model schema
├── firestore.rules                   # Firestore security rules (10-category validation)
├── vite.config.ts                    # Vite build config (6 manual chunks under 500kB)
├── .env.example                      # Environment variable template
├── LICENSE                           # MIT License
└── DEVLOG.md                         # Iteration log and troubleshooting notes
```

---

## Development Background &amp; Workflow

Built through AI-assisted development (Google AI Studio / Antigravity) for rapid prototyping, followed by human-led debugging, architectural refinement, and browser E2E verification.

- **Initial Prototyping (Google AI Studio)**: Rapidly validated the core idea of discovering inspiring spaces nearby with an initial React + Leaflet + Firebase setup.
- **Refinement &amp; Verification (Antigravity)**: Iterated through real-world performance, reliability, and UX issues using refactoring and browser E2E testing:
  - **API Quota Resilience**: Identified `429` grounding restrictions on Free Tier keys and built a hybrid OpenStreetMap Overpass + Wikipedia pipeline with automatic fallback.
  - **Query &amp; Bundle Optimization**: Replaced slow Overpass `around:` queries with bounding-box queries (plus mirror fallback) and split a single 1.94MB bundle into 6 chunks (all under 500kB).
  - **Data Integrity &amp; Stability**: Blocked AI place hallucinations, prevented duplicate photo assignment, fixed Firestore path crashes caused by `/` in place names (`sanitizeFirestoreId`), and added a global `ErrorBoundary`.
  - **UX Polish**: Restored natural map legibility, introduced distinct category marker colors, and stripped boxed chrome for a cleaner minimal icon UI.

Full troubleshooting notes and iteration history are documented in [DEVLOG.md](./DEVLOG.md).

</details>

---

<details>
<summary><strong>🇰🇷 한국어</strong></summary>

## 개요

**Aura**는 내 주변의 감각적인 공간(카페, 건축물, 갤러리, 독립서점·편집숍, 공원, 도서관 등)을 탐색하고 기록하는 **지도 기반 큐레이션 웹 앱**입니다.

---

## 화면 미리보기

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/map-view.png" alt="Aura 메인 지도 및 탐색 화면" width="320" /><br />
      <sub><b>메인 지도 &amp; 카테고리 필터 탐색</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/place-detail.png" alt="Aura 장소 상세 시트 및 Aura 레이더 차트" width="320" /><br />
      <sub><b>실제 공간 대표 사진 &amp; Aura 레이더 차트</b></sub>
    </td>
  </tr>
</table>

---

## 주요 기능

- **다중 소스 기반 주변 공간 탐색**
  - **유료 티어 API 키**: Gemini Interactions API(`@google/genai` v3.7, `gemini-3.8-flash`, `thinking_level: "low"`) + Google Maps / Google Search 그라운딩
  - **무료 티어 API 키 자동 대응**: 무료 할당량 제한(`429`) 또는 도구 제한 감지 시 `localStorage`에 기록하고, **OpenStreetMap Overpass(바운딩 박스 + 미러 폴백)** + **한국어/일본어/영어 위키피디아 GeoSearch**의 실제 좌표 데이터와 무료 티어 Gemini 모델(`gemini-3.5-flash-lite` → `gemini-4-hydrogen` → `gemini-3.8-flash`)의 Structured Output(JSON Schema)으로 자동 전환
  - 프랜차이즈 체인, 일반 학교·대학, 기차역·지하철역, 관공서·병원을 자동 제외하고, 검증된 후보 목록 외 AI 임의 생성 장소를 후처리에서 차단
  - 위치 그리드 기반 메모리/`sessionStorage` 캐싱 및 이름·좌표 거리 기준 중복 병합(`mergeUniquePlaces`)
- **실제 공간 대표 이미지 자동 매칭**
  - OpenStreetMap `image` / `wikimedia_commons` → Wikidata `P18` 일괄 조회 → Wikipedia `pageimages` → Wikimedia Commons 반경 55m 지오태그 실사 사진 → 위키피디아 제목·좌표 일치 검색 순으로 배치 내 중복 없이 자동 매칭
- **10개 카테고리별 컬러 마커 &amp; 목록 뷰**
  - 10개 카테고리(`cafe`, `architecture`, `shop`, `gallery`, `studio`, `park`, `library`, `hotel`, `restaurant`, `landmark`)별 고유 색상 마커(`DivIcon` 캐싱) 및 필터 칩
  - 거리순 정렬·키워드 검색·썸네일 미리보기를 지원하는 장소 목록 드로어(`PlacesListDrawer`)
  - 비로그인 상태에서도 언어, 탐색 반경(`0.5~10km`), 거리 표시 단위(`m / km` 또는 도보 분), 로컬 테스트용 Gemini API 키 설정 가능(`SettingsDrawer`)
- **장소 상세 시트 &amp; 5가지 Aura 레이더 차트**
  - 5가지 공간 지표(`Minimalism`, `Warmth`, `Industrial`, `Nature`, `Vibrancy`) Recharts 레이더 차트
  - Google 이미지 검색 바로가기, Google Maps 링크(한국 지역은 네이버 지도·카카오맵 자동 제공), 출처 링크 표시
- **커뮤니티 &amp; AI 취향 분석**
  - Google 로그인(Firebase Auth) 후 공간 직접 등록(GPS / 지도 중심 / 지도 클릭 위치 선택 + Canvas 최대 1000px·JPEG 0.78 자동 이미지 압축 업로드), 좋아요, 댓글 작성 지원
  - Firestore 활동 기록(비로그인 시 탐색·좋아요한 공간 기준)을 바탕으로 Gemini가 "Design Aura" 요약 및 추천 공간 스타일 3가지 제안
- **AR 뷰파인더**
  - 후면 카메라 및 `deviceorientation` 방향 센서(iOS 센서 권한 요청 지원) 기반 AR 오버레이
  - 카메라/센서 미지원 및 PC 환경에서는 좌우 드래그 기반 360° 방향 탐색으로 자동 전환되며, 종료 시 `MediaStream`과 리스너를 안전하게 해제
- **다국어 지원**: 한국어(`ko`), English(`en`), 日本語(`ja`)

---

## 탐색 &amp; 이미지 매칭 파이프라인

```mermaid
flowchart LR
    A["좌표 & 탐색 반경 (0.5-10km)"] --> B["병렬 후보 수집: Overpass BBox + Wikipedia GeoSearch"]
    B --> C{"Gemini API 티어 분기"}
    C -->|"유료 티어"| D["gemini-3.8-flash + Google Maps/Search Grounding"]
    C -->|"429 / 무료 티어 자동 전환"| E["gemini-3.5-flash-lite / 4-hydrogen / 3.8-flash + Structured JSON"]
    D --> F["정규화 & 실재 후보 검증"]
    E --> F
    F --> G["실사 사진 매칭: OSM / Wikidata P18 / Wikipedia / Commons 55m"]
    G --> H["캐시 저장 & 지도·목록 표시"]
```

---

## 기술 스택

- **Frontend**: React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Motion (`motion/react`), Recharts, Lucide Icons, `react-markdown`
- **Map &amp; Spatial Data**: Leaflet, React-Leaflet, OpenStreetMap Overpass API, Wikipedia / Wikidata / Wikimedia Commons API
- **AI**: `@google/genai` v3.7 (Interactions API, Structured Output JSON Schema, `thinking_level: "low"`)
- **Backend / Auth**: Firebase Authentication (Google), Cloud Firestore (`firestore.rules`)

---

## 로컬 실행 방법

### 1. 의존성 설치

```bash
npm install
```

### 2. Gemini API 키 설정 (택 1)

1. **환경변수 파일 사용**: 실제 키 없이 변수명만 담긴 `.env.example`을 복사해 프로젝트 루트에 `.env.local`(또는 `.env`) 파일을 만들고 [Google AI Studio](https://aistudio.google.com/apikey)에서 발급받은 키를 입력합니다(`VITE_GEMINI_API_KEY`도 지원하며 `.env*` 파일은 `.gitignore`로 제외됩니다).

   ```bash
   cp .env.example .env.local
   ```

   ```env
   GEMINI_API_KEY="<YOUR_GEMINI_API_KEY>"
   ```

2. **앱 내 설정 사용**: 별도 파일 없이 앱 실행 후 우측 상단 **설정(⚙️)** → **Gemini API 키** 칸에 직접 입력해 브라우저 `localStorage`에 저장할 수 있습니다.

> **참고**: 커뮤니티 기능(Google 로그인, 장소 등록, 좋아요, 댓글)은 `firebase-applet-config.json`의 Firebase 설정을 사용합니다.

### 3. 개발 서버 실행

```bash
npm run dev
```

브라우저에서 `http://localhost:3000` 으로 접속합니다.

### 4. 타입 검사, 프로덕션 빌드 및 미리보기

```bash
npm run lint
npm run build
npm run preview
```

### 5. 모바일 기기 테스트

- **동일 Wi-Fi 로컬 네트워크 접속**: `npm run dev`는 `vite --port=3000 --host=0.0.0.0`으로 실행되므로 같은 Wi-Fi의 스마트폰 브라우저에서 `http://<PC_로컬_IP>:3000`으로 접속해 확인할 수 있습니다.
- **모바일 반응형 UI**: 모바일 화면에서는 내 위치 버튼과 드롭다운 메뉴로 구성된 헤더, 가로 스크롤 카테고리 필터 칩, 768px 미만에서 장소 선택 시 자동 닫힘이 적용된 전체 화면 `PlacesListDrawer`, 하단 시트형 `PlaceDetailSheet`, `AddPlaceModal`의 Canvas 자동 압축 사진 업로드(최대 1000px·JPEG 0.78)를 사용할 수 있습니다.
- **GPS·카메라·AR 센서 HTTPS 요구사항**: 로컬 IP의 일반 HTTP 접속에서는 모바일 브라우저 보안 정책으로 인해 위치 정보(`navigator.geolocation` 실패 시 기본 서울 좌표 `37.5665, 126.978`로 폴백), 후면 카메라(`getUserMedia`), 방향 센서(`deviceorientation`)가 제한됩니다. 카메라·센서를 사용할 수 없는 환경에서는 `ARViewfinder`가 좌우 드래그 기반 360° 방향 탐색 모드로 자동 전환됩니다.
- **실기기 전체 기능 검증**: 실시간 GPS, 후면 카메라 AR, iOS 방향 센서를 테스트하려면 Cloudflare Tunnel·ngrok 등 HTTPS 터널이나 HTTPS 배포 환경에서 접속하세요(iOS Safari에서는 AR 화면 내 **센서 활성화** 버튼을 눌러 `DeviceOrientationEvent.requestPermission`을 허용해야 합니다). 터널이나 커스텀 도메인에서 Google 로그인을 테스트할 때는 Firebase Console → Authentication → Settings → Authorized domains에 해당 도메인을 등록해야 합니다.

---

## 프로젝트 구조

```text
├── src/
│   ├── App.tsx                       # 메인 지도, 카테고리 필터, 상태 관리
│   ├── main.tsx                      # 엔트리포인트 & 전역 ErrorBoundary
│   ├── index.css                     # Tailwind CSS v4 및 지도/UI 커스텀 스타일
│   ├── types.ts                      # Place 타입, 10개 카테고리, 한/영/일 다국어 사전
│   ├── components/
│   │   ├── PlaceIcon.tsx             # 10개 카테고리 아이콘 및 마커 컬러 맵
│   │   ├── PlacesListDrawer.tsx      # 거리순 장소 목록 & 키워드 검색 드로어
│   │   ├── PlaceDetailSheet.tsx      # 공간 대표 사진, Aura 차트, 지도 링크, 댓글 시트
│   │   ├── SettingsDrawer.tsx        # 비로그인 접근 가능한 설정 드로어
│   │   ├── AddPlaceModal.tsx         # 위치 선택(GPS/중심/클릭) & 자동 압축 사진 업로드 모달
│   │   └── ARViewfinder.tsx          # 카메라/360° 드래그 AR 뷰파인더
│   ├── services/
│   │   ├── geminiService.ts          # Gemini Interactions API & 유료/무료 하이브리드 탐색
│   │   └── placeMediaAndSources.ts   # Overpass/Wikipedia 다중 소스 & 대표 사진 매칭
│   └── lib/
│       ├── firebase.ts               # Firebase Auth / Firestore 초기화
│       └── utils.ts                  # 거리 계산, 중복 병합, Firestore ID 정제, 이미지 압축
├── docs/screenshots/                 # 앱 실행 화면 스크린샷
├── firebase-applet-config.json       # Firebase 앱 설정 파일
├── firebase-blueprint.json           # Firestore 데이터 모델 정의
├── firestore.rules                   # Firestore 보안 규칙 (10개 카테고리 검증)
├── vite.config.ts                    # Vite 설정 (manualChunks 6개 청크 분리)
├── .env.example                      # 환경변수 예시 파일
├── LICENSE                           # MIT 라이선스
└── DEVLOG.md                         # 개선 내역 및 트러블슈팅(시행착오) 기록
```

---

## 개발 배경 및 워크플로우

본 프로젝트는 AI 협업 개발 도구(Google AI Studio / Antigravity)를 활용해 빠르게 프로토타이핑한 뒤, 실사용 환경에서의 디버깅·아키텍처 개선·브라우저 E2E 검증을 주도적으로 반복해 완성했습니다.

- **초기 프로토타이핑 (Google AI Studio)**: 주변의 감각적인 공간을 탐색하는 핵심 아이디어와 기본 React + Leaflet + Firebase 구조를 빠르게 검증했습니다.
- **고도화 및 검증 (Antigravity)**: 실제 사용 과정에서 드러난 성능·안정성·UX 문제를 중심으로 리팩토링과 브라우저 E2E 테스트를 진행했습니다.
  - **API/비용·할당량 대응**: 무료 티어 키의 그라운딩 `429` 제한을 파악하고, OpenStreetMap Overpass + Wikipedia 다중 소스 기반 하이브리드 파이프라인으로 전환
  - **쿼리·번들 최적화**: Overpass 반경 검색 타임아웃을 바운딩 박스 쿼리(미러 폴백 포함)로 해결하고, 1.94MB 단일 번들을 6개 청크(모두 500kB 미만)로 분리
  - **데이터 정합성 및 안정성**: AI 임의 장소 생성 차단, 중복 사진 매칭 방지, 장소명 `/` 기호로 인한 Firestore 경로 크래시 수정(`sanitizeFirestoreId`) 및 전역 `ErrorBoundary` 적용
  - **UX 리파인**: 20~30대 타깃에 맞춰 지도 시인성 개선, 카테고리별 컬러 마커, 박스 없는 미니멀 아이콘 UI로 재정비

자세한 시행착오와 트러블슈팅 과정은 [DEVLOG.md](./DEVLOG.md)에 기록해 두었습니다.

</details>
