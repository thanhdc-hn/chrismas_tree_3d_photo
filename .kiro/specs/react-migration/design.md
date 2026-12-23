# Design Document

## Overview

Thiết kế này chuyển dự án từ trang tĩnh (HTML + ES modules JavaScript, import map CDN) sang ứng dụng Vite + React + TypeScript. Logic Three.js hiện có được giữ dạng imperative và chuyển sang TypeScript. React chỉ chịu trách nhiệm UI và vòng đời canvas.

Các quyết định chính:

1. **Giữ Three.js imperative.** Toàn bộ scene, hạt, tuyết, ảnh, bloom và OrbitControls nằm trong một lớp `SceneController`. Không dùng react-three-fiber. Lý do: hành vi và hiệu năng giữ nguyên, rủi ro thấp.
2. **Bỏ singleton cấp module.** Bản cũ export `scene`, `camera`, `mainGroup`, `particleSystem` dưới dạng live binding. Bản mới cho `SceneController` sở hữu các đối tượng này và truyền xuống các module con qua tham số. Nhờ vậy mount/unmount lặp lại (StrictMode) không để lại trạng thái cũ.
3. **Hai kho trạng thái tách biệt.**
   - `appState`: đối tượng mutable thuần (mode, focusTarget, hand, rotation, userControllingCamera). Vòng lặp render đọc/ghi trực tiếp mỗi khung hình, không qua React.
   - `uiStore`: kho nhỏ phục vụ React qua `useSyncExternalStore` (status, debug, uiHidden, debugVisible, onboardingOpen, loaderVisible, webcamVisible, saveButton).
4. **Tách logic thuần khỏi hiệu ứng phụ.** Các quy tắc có thể kiểm thử bằng property-based test (chọn Quality_Tier, phân loại cử chỉ, phím tắt, chuỗi demo, phân tích manifest, bố cục ảnh, lọc tệp tải lên, giới hạn delta time) được viết thành hàm thuần trong `src/core`, không phụ thuộc Three.js hay DOM.
5. **Công cụ.** Vite, TypeScript `strict`, Vitest cho test, fast-check cho property-based test, React Testing Library cho UI. Ghim chính xác `three@0.160.0`, `@types/three@0.160.0`, `@mediapipe/tasks-vision@0.10.3` (không dùng `^`), để hình ảnh không đổi và mã MediaPipe khớp với tệp WASM 0.10.3.
6. **Triển khai bằng Netlify.** Trang chạy ở gốc tên miền nên `base` là `/`. Workflow GitHub Pages bị xóa.

## Architecture

```mermaid
flowchart TD
  subgraph React
    App --> CanvasHost
    App --> UILayer
    UILayer --> OnboardingDialog
    UILayer --> WebcamPanel
    App --> Loader
    App --> useKeyboardShortcuts
  end

  subgraph Stores
    appState[(appState - mutable)]
    uiStore[(uiStore - useSyncExternalStore)]
  end

  subgraph Imperative
    SC[SceneController]
    GS[GestureService]
    PM[PhotoManager]
    CAP[capture.saveImage]
  end

  subgraph Core[src/core - pure]
    Q[quality]
    K[keys]
    GC[gestureClassifier]
    D[demoSequence]
    M[manifest]
    L[photoLayout]
    U[uploads]
    T[time]
  end

  CanvasHost -->|create / dispose| SC
  SC --> PM
  SC --> appState
  GS --> appState
  GS --> uiStore
  GS --> GC
  useKeyboardShortcuts --> K
  useKeyboardShortcuts --> appState
  useKeyboardShortcuts --> uiStore
  UILayer --> uiStore
  UILayer -->|controllerRef| SC
  SC --> Q
  SC --> D
  SC --> T
  PM --> M
  PM --> L
  PM --> U
  SC --> CAP
```

### Cấu trúc thư mục

```
index.html                 (giữ meta, bỏ importmap, <div id="root"> chứa loader tĩnh)
netlify.toml               (lệnh build, publish dist, phiên bản Node)
vite.config.ts             (base: '/', VITE_SITE_URL)
tsconfig.json              (strict, paths cho kiểu MediaPipe)
public/images/             (manifest.example.json, .gitkeep)
public/assets/og-image.png
src/
  main.tsx                 (createRoot, StrictMode)
  App.tsx
  styles/style.css         (chuyển từ css/style.css)
  config.ts                (CONFIG có kiểu)
  types.ts                 (Mode, QualityTier, AppState, ...)
  state/appState.ts
  state/uiStore.ts
  state/AppServices.ts     (React Context: appState, uiStore, controllerRef, videoRef)
  core/                    (hàm thuần)
    quality.ts  keys.ts  gestureClassifier.ts  demoSequence.ts
    manifest.ts  photoLayout.ts  uploads.ts  time.ts
  three/
    SceneController.ts  context.ts  scene.ts  tree.ts  snow.ts
    particle.ts  photos.ts (PhotoManager)  capture.ts  utils.ts
  services/GestureService.ts
  components/
    CanvasHost.tsx  UILayer.tsx  OnboardingDialog.tsx
    Loader.tsx  WebcamPanel.tsx  SaveButton.tsx
  hooks/
    useKeyboardShortcuts.ts  useOnboarding.ts  useUiStore.ts
```

### Vòng đời

```mermaid
sequenceDiagram
  participant R as React (CanvasHost)
  participant SC as SceneController
  participant PM as PhotoManager
  participant GS as GestureService
  R->>SC: new SceneController(container, deps)
  SC->>SC: build scene, tree, dust, snow
  SC->>SC: start rAF loop
  R->>uiStore: hideLoader()
  SC->>PM: loadInitialPhotos() (nền)
  alt không phải demo
    R->>GS: init(videoEl) (nền)
    GS-->>uiStore: status / debug
  end
  R-->>SC: dispose() khi unmount
  R-->>GS: dispose() khi unmount
```

## Components and Interfaces

### Module lõi thuần (`src/core`)

```ts
// time.ts
export function clampDelta(dt: number, max = 0.1): number;

// quality.ts
export type QualityTier = 'high' | 'medium' | 'low';
export interface DeviceEnv { coarsePointer: boolean; cores: number; minViewport: number; }
export function detectTier(env: DeviceEnv): QualityTier;
export function resolveTier(forced: string | null, env: DeviceEnv): QualityTier;

// keys.ts
export interface KeyEventLike { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; targetIsInput: boolean; }
export interface ShortcutState<F> { mode: Mode; focusTarget: F | null; uiHidden: boolean; debugVisible: boolean; onboardingOpen: boolean; }
export function reduceKey<F>(state: ShortcutState<F>, e: KeyEventLike, demoActive: boolean): ShortcutState<F>;

// gestureClassifier.ts
export interface Point { x: number; y: number; }
export type Landmarks = readonly Point[];            // 21 điểm MediaPipe
export interface GestureThresholds { fistExtensionRatio: number; openExtensionRatio: number; pinchRatio: number; minHandSize: number; }
export type GestureResult =
  | { detected: false }
  | { detected: true; handX: number; handY: number; extensionRatio: number; pinchRatio: number; handSize: number;
      gesture: 'FIST' | 'PINCH' | 'OPEN' | 'NONE' };
export function classifyHand(lm: Landmarks, t: GestureThresholds): GestureResult;

// demoSequence.ts
export const DEMO_SEQUENCE: readonly { mode: Mode; hold: number }[]; // TREE 6, SCATTER 5, FOCUS 4
export interface DemoState { step: number; elapsed: number; }
export function advanceDemo(s: DemoState, dt: number): { state: DemoState; changed: boolean };

// manifest.ts
export function parseManifest(json: unknown): string[];

// photoLayout.ts
export interface LayoutParams { treeHeight: number; treeRadius: number; loops: number; }
export function computePhotoPositions(count: number, p: LayoutParams): { x: number; y: number; z: number }[];

// uploads.ts
export interface FileLike { type: string; }
export function selectUploadFiles<T extends FileLike>(files: readonly T[], room: number): T[];
```

Quy tắc của từng hàm bám sát code cũ:

- `detectTier`: `coarse && (minViewport < 500 || cores <= 4)` thì `low`; `coarse || cores <= 4` thì `medium`; còn lại `high`.
- `resolveTier`: dùng `forced` chỉ khi nó là khóa riêng (own property) của `{high, medium, low}`; ngược lại gọi `detectTier`. Dùng `Object.hasOwn` hoặc một `Set` rõ ràng để tên như `toString` hay `__proto__` bị loại.
- `reduceKey`: trả về nguyên trạng thái khi có `ctrl/meta/alt`, khi `targetIsInput`, hoặc khi `demoActive` (bản cũ thoát sớm trong demo trước mọi phím, kể cả Escape; điều này an toàn vì onboarding không hiện trong demo). Nếu không thì Escape đặt `onboardingOpen = false`, `h` và `d` đảo `uiHidden` và `debugVisible`, `t` và `s` đặt Mode và `focusTarget = null`.
- `classifyHand`: tính `handSize = |wrist→middleMCP|`; nếu `handSize < minHandSize` thì `detected: false`. `handX = -(mcp.x - 0.5) * 2`, `handY = (mcp.y - 0.5) * 2`. `extensionRatio` là trung bình khoảng cách đầu ngón 8, 12, 16, 20 tới cổ tay chia cho `handSize`. `pinchRatio` là khoảng cách đầu ngón 4–8 chia cho `handSize`. Thứ tự ưu tiên: FIST (`ext < fist`), PINCH (`pinch < pinchRatio`), OPEN (`ext > open`), còn lại NONE (giữ Mode cũ).
- `advanceDemo`: cộng `dt` vào `elapsed`; khi `elapsed >= hold` của bước hiện tại thì sang bước kế (vòng tròn), đặt `elapsed = 0`, `changed = true`. Giữ đúng hành vi bản cũ (không mang phần dư).
- `parseManifest`: mảng thì lọc các phần tử kiểu `string`, còn lại trả `[]`.
- `computePhotoPositions`: cùng công thức cũ (`stepY`, bán kính `max(treeRadius*(1-h), 1)+3`, góc `h*2π*loops + i*GOLDEN_ANGLE`).
- `selectUploadFiles`: lọc `type` bắt đầu bằng `image/`, rồi lấy tối đa `max(room, 0)` phần tử đầu.

### SceneController (`src/three/SceneController.ts`)

```ts
// src/three/context.ts: thay cho mọi singleton cấp module của bản cũ, mỗi SceneController tạo một bản riêng
export interface SceneContext {
  scene: Scene;
  camera: PerspectiveCamera;
  mainGroup: Group;
  clock: Clock;
  particles: Particle[];
  instancedMeshes: InstancedMesh[];
  config: ResolvedConfig;
}

export interface SceneDeps {
  appState: AppState;
  config: Config;
  demo: { active: boolean };
  forcedQuality: string | null;   // ?quality= trên URL, do App đọc
}

export class SceneController {
  constructor(container: HTMLElement, deps: SceneDeps);
  readonly photos: PhotoManager;
  pickRandomPhoto(): Object3D | null;
  async saveImage(): Promise<boolean>;      // gọi capture.saveImage(this.composer, this.renderer)
  dispose(): void;                           // hủy rAF, gỡ listener, dispose geometry/material/texture/renderer/composer/controls
}
```

- Constructor gọi `resolveTier` rồi tạo `ResolvedConfig` của instance từ `CONFIG` cộng số hạt và `pixelRatio` (không đột biến object toàn cục).
- `tree`, `snow`, `particle` và `photos` nhận `SceneContext` qua tham số. Các vector/ma trận tạm dùng lại trong `particle.ts` vẫn có thể ở cấp module vì không giữ trạng thái giữa các lần gọi.
- Vòng lặp `animate` giống `main.js`: `clampDelta`, `updateDemo`, `updateRotation`, `mainGroup.updateMatrixWorld(true)`, `updateParticles`, `updateSnow`, `updateStar`, `controls.update()`, `composer.render()`.
- Vòng lặp nằm hoàn toàn ngoài React. Controller không gọi `setState`; thông tin cần hiển thị đi qua `uiStore`.
- `dispose()` lưu `rafId`, gọi `cancelAnimationFrame`, `window.removeEventListener('resize', ...)`, `controls.dispose()`, duyệt `scene` để `geometry.dispose()` và `material.dispose()` (kể cả `map`), dispose render target của environment map (phải giữ tham chiếu kết quả `pmrem.fromScene(...)`), `bloomPass.dispose()` (vì `composer.dispose()` không dispose các pass), `composer.dispose()`, `renderer.dispose()`, `renderer.forceContextLoss()`, rồi gỡ `renderer.domElement` khỏi container. Cờ `disposed` ngăn khung hình đã xếp hàng chạy tiếp. Cuối cùng đặt `appState.focusTarget = null` và `appState.userControllingCamera = false`, vì `appState` sống qua lần remount của StrictMode.

### PhotoManager (`src/three/photos.ts`)

```ts
export class PhotoManager {
  constructor(ctx: SceneContext);
  loadInitialPhotos(): Promise<void>;       // manifest -> fallbackImages -> placeholder
  addFiles(files: File[]): void;            // selectUploadFiles + object URL
  addTexture(t: Texture): boolean;          // chặn ở maxCount
  count(): number;
  pickRandom(): Object3D | null;
  dispose(): void;
}
```

- `PhotoManager` sở hữu geometry và material khung ảnh dùng chung: tạo trong constructor, giải phóng trong `dispose()`.
- `readManifest` dùng `fetch(import.meta.env.BASE_URL + CONFIG.preload.manifest, { cache: 'no-cache' })` và `parseManifest`. Mọi lỗi (404, JSON hỏng, mạng) trả `[]` mà không log.
- Ảnh trong manifest được nạp từ `BASE_URL + 'images/' + name`.
- Bố cục xếp hàng bằng `queueMicrotask` như cũ và dùng `computePhotoPositions`.

### GestureService (`src/services/GestureService.ts`)

```ts
export class GestureService {
  constructor(deps: { appState: AppState; ui: UiStore; config: Config; pickPhoto: () => Object3D | null });
  init(video: HTMLVideoElement): Promise<boolean>;   // false khi mô hình/webcam lỗi
  dispose(): void;                                    // dừng track, handLandmarker.close(), hủy rAF
}
```

- Thay `document.getElementById('webcam')` bằng `video` truyền vào từ ref của `WebcamPanel`.
- Thay `setStatus/setDebug` bằng `ui.setStatus/ui.setDebug`; thay `disableWebcamUI` bằng `ui.setWebcamVisible(false)` cộng thông báo.
- Gọi `classifyHand` rồi áp kết quả lên `appState` (FIST thành TREE, PINCH thành FOCUS với `pickPhoto()` nếu chưa ở FOCUS, OPEN thành SCATTER).
- Giữ `rAF` ở đầu `predictWebcam`, bọc `detectForVideo` bằng try/catch và ngưỡng `ERROR_LIMIT = 30` như cũ.
- Dùng cờ `disposed`. Nếu `dispose()` được gọi khi `init` còn đang chờ (StrictMode), `init` phải dừng stream vừa lấy được và không khởi động vòng dự đoán.
- Nạp gói npm bằng `await import('@mediapipe/tasks-vision')` trong `init`, để MediaPipe nằm ở chunk riêng và chế độ demo không phải tải. Gói 0.10.3 không khai báo kiểu trong `exports`, nên `tsconfig.json` cần `paths` trỏ `@mediapipe/tasks-vision` tới `./node_modules/@mediapipe/tasks-vision/vision.d.ts`. `WASM_PATH` và `MODEL_PATH` giữ nguyên (CDN jsDelivr và Google Storage), vì đây là tệp tài nguyên. Phiên bản trong `WASM_PATH` phải luôn trùng phiên bản gói npm; khi nâng cấp thì đổi cả hai.

### Stores

```ts
// types.ts
export type Mode = 'TREE' | 'SCATTER' | 'FOCUS';
export interface AppState {
  mode: Mode;
  focusTarget: Object3D | null;
  hand: { detected: boolean; x: number; y: number };
  rotation: { x: number; y: number };
  userControllingCamera: boolean;
}

// uiStore.ts
export interface UiState {
  status: string; debug: string;
  uiHidden: boolean; debugVisible: boolean;
  onboardingOpen: boolean; loaderVisible: boolean; webcamVisible: boolean;
}
export interface UiStore {
  getState(): UiState;
  subscribe(l: () => void): () => void;
  setStatus(s: string): void; setDebug(s: string): void;
  patch(p: Partial<UiState>): void;
}
```

`appState` được tạo trong `createAppState()` và giữ qua `useRef` trong `App`, không dùng `useState`. `uiStore` là kho tối giản hỗ trợ `useSyncExternalStore`. Cả hai được truyền bằng React Context cho component và bằng tham số cho lớp imperative.

```ts
// AppServices.ts
export interface AppServices {
  appState: AppState;
  uiStore: UiStore;
  controllerRef: RefObject<SceneController | null>;   // React 19: RefObject ghi được
  videoRef: RefObject<HTMLVideoElement | null>;
}
```

- `CanvasHost` gán `controllerRef.current` khi mount và đặt lại `null` khi cleanup. `SaveButton` và các input tải ảnh gọi `controllerRef.current?.saveImage()` và `controllerRef.current?.photos.addFiles(...)` lúc có sự kiện. Nếu ref là `null`, `SaveButton` coi như lưu thất bại.
- `WebcamPanel` gắn `videoRef` vào `<video>`; `CanvasHost` đọc nó trong `useEffect` để khởi tạo `GestureService`. `WebcamPanel` luôn được mount và chỉ ẩn bằng CSS, để ref luôn có giá trị.
- `useUiStore(selector)` nhận selector trả giá trị nguyên thủy, nên `setDebug`/`setStatus` mỗi khung hình webcam chỉ re-render `WebcamPanel`. `patch` không thông báo khi giá trị không đổi.

### Component React

| Component | Trách nhiệm |
| --- | --- |
| `App` | Tạo `appState`, `uiStore`, đọc `demo` và `quality` từ URL, ghép các component, đăng ký phím tắt. |
| `CanvasHost` | `useEffect` tạo `SceneController` và `GestureService` (nếu không demo), trả hàm cleanup gọi `dispose()`. Hiển thị `<div id="canvas-container">`. |
| `Loader` | Dùng cùng markup với loader tĩnh trong `index.html` để thay thế không bị nháy. Hiện spinner và "Loading Memories". Khi `loaderVisible` thành `false`, thêm class mờ dần rồi bỏ khỏi cây sau 800 ms (`setTimeout` được dọn khi unmount). |
| `UILayer` | Tiêu đề, hai input tệp ẩn (`webkitdirectory` cho thư mục), `SaveButton`, nút Controls, dòng gợi ý. Thêm class `ui-hidden-all` và `debug-visible` lên `document.body` theo `uiStore`. |
| `SaveButton` | Máy trạng thái `idle → saving → saved/failed → idle` (1600 ms). Gọi `controllerRef.current.saveImage()`; ngoại lệ đưa về `Failed`. |
| `OnboardingDialog` | Hiện theo `onboardingOpen`. Nút bắt đầu và Escape gọi `closeOnboarding()` để ghi `localStorage`. |
| `WebcamPanel` | `<video ref>` (autoplay, playsInline, muted), `debug-info`, `status-info`. Ẩn khi `webcamVisible` là `false`. |

`useKeyboardShortcuts` đăng ký một listener `keydown` trên `window` trong `useEffect`, gọi `reduceKey` rồi áp kết quả vào `appState` và `uiStore`. Khi `onboardingOpen` chuyển từ `true` sang `false`, hook gọi `closeOnboarding()` để ghi `localStorage`, vì `reduceKey` là hàm thuần. Cleanup gỡ listener.

`useOnboarding` đọc/ghi `localStorage` trong try/catch. Khi lần đầu, không demo, mở dialog.

Demo mode: `App` đọc `new URLSearchParams(location.search).get('demo') === '1'` một lần. Khi bật, `uiStore.patch({ uiHidden: true })`, `appState.mode = 'TREE'`, `SceneController` điều khiển chuỗi qua `advanceDemo`, `GestureService` không được tạo và onboarding không mở.

### Build và triển khai

- `vite.config.ts`: `base: '/'`, plugin `@vitejs/plugin-react`. Trước khi export config, đặt `process.env.VITE_SITE_URL ??= process.env.URL ?? 'http://localhost:4173'` (`URL` là biến Netlify cung cấp khi build, chứa địa chỉ chính của trang).
- `package.json`: `build` là `tsc --noEmit && vite build`, `test` là `vitest --run`. Commit `package-lock.json`.
- `index.html`: giữ các thẻ meta và liên kết phông Cinzel; `og:url` là `%VITE_SITE_URL%/` và `og:image` là `%VITE_SITE_URL%/assets/og-image.png`; xóa `importmap`; thay thân bằng `<div id="root">` chứa sẵn markup `#loader` (React thay thế khi render lần đầu; CSS của loader phải có trong `<style>` nội tuyến hoặc tệp CSS được liên kết trực tiếp) và `<script type="module" src="/src/main.tsx">`.
- `public/assets/og-image.png` và `public/images/*` được Vite sao chép nguyên vẹn vào bản build.
- `netlify.toml`:

  ```toml
  [build]
    command = "npm test && npm run build"
    publish = "dist"

  [build.environment]
    NODE_VERSION = "22"
  ```

  Netlify tự cài dependency từ `package-lock.json`. Test hoặc build lỗi thì bản deploy bị hủy. Không thêm redirect SPA `/* → /index.html`: ứng dụng chỉ có một trang, và redirect sẽ biến manifest thiếu thành phản hồi HTML 200.
- Kết nối repo `thanhdc-hn/chrismas_tree_3d_photo` với Netlify, nhánh production `main` (thao tác thủ công của chủ dự án).
- Xóa `.github/workflows/deploy-pages.yml`.
- `.gitignore`: thêm `dist/`, `public/images/*`, `!public/images/.gitkeep`, `!public/images/manifest.example.json` (`node_modules/` đã có). Quy tắc `images/*` cũ chỉ khớp thư mục gốc nên không bảo vệ `public/images/`.
- Ảnh bị gitignore không có trong bản build từ Git của Netlify, nên trang công khai dùng ảnh dự phòng. Ngược lại, build cục bộ sao chép ảnh cá nhân vào `dist`, nên deploy thủ công (Netlify CLI hoặc kéo thả) sẽ công khai các ảnh đó.
- Xóa `js/`, `css/`, `images/` và `assets/` ở gốc sau khi chuyển sang `src/` và `public/`.

## Data Models

```ts
export interface Config {
  colors: { bg: number; fog: number; champagneGold: number; deepGreen: number; accentRed: number };
  quality: Record<QualityTier, { count: number; dustCount: number; snowCount: number; pixelRatio: number }>;
  particles: { treeHeight: number; treeRadius: number };
  camera: { z: number; minDistance: number; maxDistance: number };
  photos: { maxCount: number; loops: number; placeholderCount: number };
  preload: { manifest: string; fallbackImages: string[] };
  gestures: GestureThresholds;
}

// CONFIG sau khi áp Quality_Tier; mỗi SceneController tạo một bản
export interface ResolvedConfig extends Config {
  particles: Config['particles'] & { count: number; dustCount: number; snowCount: number };
  render: { pixelRatio: number };
  activeQuality: QualityTier;
}

export type ParticleType = 'BOX' | 'GOLD_BOX' | 'GOLD_SPHERE' | 'RED' | 'CANE' | 'DUST' | 'PHOTO';  // theo tree.js và photos.js
```

`CONFIG` giữ nguyên giá trị. Mỗi `SceneController` tạo một `ResolvedConfig` từ `CONFIG` và Quality_Tier, nên các instance không ảnh hưởng nhau. Ngoại lệ duy nhất: `preload.manifest` đổi từ `./images/manifest.json` thành `images/manifest.json`, và được nối sau `import.meta.env.BASE_URL` khi nạp.

## Error Handling

| Tình huống | Xử lý |
| --- | --- |
| `quality` trong URL không hợp lệ (kể cả `toString`, `__proto__`) | `resolveTier` bỏ qua và tự phát hiện. |
| Manifest thiếu, không phải JSON, hoặc không phải mảng | `readManifest` trả `[]`, im lặng, dùng ảnh dự phòng. |
| Ảnh dự phòng cũng thất bại | Tạo `placeholderCount` ảnh giữ chỗ. |
| Chọn tệp vượt `maxCount` | `selectUploadFiles` cắt bớt, ghi `console.warn`. Input được reset `value = ''` trước mọi lần thoát sớm. |
| MediaPipe tải lỗi, không có `getUserMedia`, từ chối quyền | `GestureService.init` trả `false`, ẩn webcam, đặt thông báo, cây vẫn chạy. |
| `detectForVideo` lỗi liên tiếp 30 khung | Thông báo "手势识别异常 · 鼠标仍可操作" (giữ nguyên chuỗi gốc) và tiếp tục thử. |
| `localStorage` ném lỗi | Bọc try/catch, coi như chưa xem hướng dẫn. |
| `saveImage` trả `false` hoặc ném lỗi | `SaveButton` hiển thị "Failed", sau 1600 ms khôi phục. |
| Unmount khi tác vụ bất đồng bộ đang chạy | Cờ `disposed` trong `SceneController`, `GestureService`, `PhotoManager`. Texture đến muộn bị `dispose()` thay vì thêm vào scene. |
| React StrictMode mount-unmount-mount | Cleanup đầy đủ trong `dispose()`; mount thứ hai tạo instance mới độc lập. |
| Mất WebGL context | Giữ hành vi cũ (không xử lý đặc biệt). |

Chuỗi hiển thị (tiếng Trung, tiêu đề, nhãn nút) được giữ nguyên từ bản gốc để đạt tương đương giao diện.

## Testing Strategy

Dùng **Vitest** làm test runner, **fast-check** cho property-based test, **React Testing Library** (jsdom) cho UI. Mỗi property test chạy ít nhất 100 lần lặp (`fc.assert(..., { numRuns: 100 })`) và có chú thích `Feature: react-migration, Property N: <tiêu đề>`.

Phân loại theo kết quả prework:

- **Property-based:** các hàm thuần trong `src/core` (xem phần Correctness Properties).
- **Example/unit (React Testing Library, fake timers, mock Three.js):** vòng đời `CanvasHost` (mount, unmount, StrictMode), resize, máy trạng thái `SaveButton`, `OnboardingDialog` (mở bằng Controls, đóng ghi `localStorage`, tự mở lần đầu), `Loader` 800 ms, gỡ listener bàn phím, `GestureService.dispose`, bật demo từ URL, chọn ảnh ngẫu nhiên khi vào FOCUS, ảnh dự phòng và ảnh giữ chỗ.
- **Edge case:** `localStorage` ném lỗi, manifest 404/JSON hỏng, MediaPipe hoặc webcam bị từ chối.
- **Integration/thủ công:** hình ảnh cây, chuyển Mode TREE/SCATTER/FOCUS, bloom và CSS. Kiểm tra thủ công trên trình duyệt (dev server và bản build), so sánh với bản cũ chạy từ một git worktree riêng ở commit `d5e6ebf`.
- **Smoke:** `tsc --noEmit` và `vite build` thành công, `package.json` có dependency và script, `index.html` còn meta, `dist` chứa `assets/og-image.png` và `images/`, `netlify.toml` và README. `git check-ignore public/images/test.jpg` phải khớp, và thẻ `og:image` trong `dist/index.html` không còn `%VITE_SITE_URL%`.

Việc render bằng WebGL, hiệu ứng hạt và giao diện CSS không phù hợp với property-based test nên chỉ kiểm thử bằng ví dụ, tích hợp và thủ công.

## Correctness Properties

*Một property là một đặc tính phải đúng với mọi đầu vào hợp lệ của hệ thống. Property là cầu nối giữa đặc tả đọc được bằng người và bằng chứng kiểm thử tự động.*

### Property 1: Delta time luôn bị chặn trên

*For any* số thực `dt >= 0`, `clampDelta(dt)` bằng `min(dt, 0.1)`, và kết quả không bao giờ vượt `0.1`.

**Validates: Requirements 3.7**

### Property 2: Chọn Quality_Tier khớp mô hình tham chiếu

*For any* môi trường thiết bị `(coarsePointer, cores, minViewport)`, `detectTier` trả về đúng một trong `high`, `medium`, `low` và bằng kết quả của quy tắc tham chiếu: `low` nếu cảm ứng và (màn hẹp hoặc ≤ 4 lõi), `medium` nếu cảm ứng hoặc ≤ 4 lõi, ngược lại `high`.

**Validates: Requirements 4.1**

### Property 3: Ghi đè chất lượng chỉ chấp nhận tên hợp lệ

*For any* chuỗi `forced` và môi trường thiết bị, nếu `forced` là một trong `high`, `medium`, `low` thì `resolveTier(forced, env)` bằng `forced`; ngược lại (kể cả chuỗi như `toString`, `constructor`, `__proto__`, chuỗi rỗng và `null`) kết quả bằng `detectTier(env)`.

**Validates: Requirements 4.2, 4.3**

### Property 4: Phím T và S đặt Mode và xóa focusTarget

*For any* `ShortcutState` ban đầu và `demoActive = false` với phím không có modifier và không từ input, nhấn `t`/`T` cho `mode = 'TREE'` và `focusTarget = null`, nhấn `s`/`S` cho `mode = 'SCATTER'` và `focusTarget = null`; các trường `uiHidden` và `debugVisible` không đổi.

**Validates: Requirements 5.4, 7.3, 7.4**

### Property 5: Phím H và D là phép đảo (toggle)

*For any* `ShortcutState` với `demoActive = false` và phím không có modifier, không từ input, nhấn `h` đổi `uiHidden` và giữ nguyên các trường còn lại; nhấn `h` hai lần trả về trạng thái ban đầu. Tương tự cho `d` với `debugVisible`.

**Validates: Requirements 7.1, 7.2**

### Property 6: Phím bị bỏ qua không làm đổi trạng thái

*For any* `ShortcutState` và phím bất kỳ, nếu `ctrlKey`, `metaKey` hoặc `altKey` là `true`, hoặc `targetIsInput` là `true`, thì `reduceKey` trả về trạng thái bằng nhau (deep equal) với đầu vào. Nếu `demoActive` là `true` thì mọi phím đổi Mode (`t`, `s`) và phím `h`, `d` cũng không đổi trạng thái.

**Validates: Requirements 7.5, 7.6, 7.7**

### Property 7: Phân loại cử chỉ khớp quy tắc ưu tiên

*For any* bộ 21 landmark và bộ ngưỡng hợp lệ (`fistExtensionRatio ≤ openExtensionRatio`), `classifyHand` trả `detected: false` khi `handSize < minHandSize`; ngược lại trả `FIST` nếu `extensionRatio < fistExtensionRatio`, nếu không thì `PINCH` nếu `pinchRatio` đo được nhỏ hơn ngưỡng `pinchRatio` của cấu hình, nếu không thì `OPEN` nếu `extensionRatio > openExtensionRatio`, nếu không thì `NONE`. Kết quả trùng với cài đặt tham chiếu độc lập.

**Validates: Requirements 8.2, 8.3, 8.4, 8.5**

### Property 8: Ánh xạ vị trí bàn tay

*For any* landmark chuẩn hóa trong `[0, 1]²` cho cổ tay và gốc ngón giữa với `handSize ≥ minHandSize`, kết quả có `handX = -(mcp.x - 0.5) * 2` và `handY = (mcp.y - 0.5) * 2`, và cả hai nằm trong `[-1, 1]`. Lật gương `x → 1 - x` của mọi landmark làm đổi dấu `handX` và giữ nguyên `handY`, `extensionRatio`, `pinchRatio`, so sánh với sai số tương đối nhỏ (ví dụ `1e-6`) vì phép tính dấu phẩy động. Bộ sinh dữ liệu loại các bàn tay có `handSize` sát ngưỡng `minHandSize`.

**Validates: Requirements 8.3**

### Property 9: Chuỗi demo khớp mô hình tham chiếu

*For any* dãy `dt` dương, sau khi áp dụng `advanceDemo` lần lượt, `mode` hiện tại luôn thuộc `{TREE, SCATTER, FOCUS}`, thứ tự chuyển luôn là TREE → SCATTER → FOCUS → TREE, và mỗi lần chuyển chỉ xảy ra khi `elapsed` tích lũy của bước đó đạt `hold` (6, 5, 4 giây). Kết quả trùng với mô hình tham chiếu độc lập.

**Validates: Requirements 10.2**

### Property 10: parseManifest chỉ trả chuỗi

*For any* giá trị JSON, `parseManifest` trả về một mảng chỉ gồm `string`. Nếu đầu vào không phải mảng thì kết quả là `[]`. Nếu đầu vào là mảng thì kết quả là đúng các phần tử `string` của đầu vào, giữ nguyên thứ tự.

**Validates: Requirements 9.1, 9.2**

### Property 11: Số ảnh không bao giờ vượt maxCount

*For any* dãy thao tác thêm ảnh (thêm một texture hoặc thêm một lô tệp với kích thước bất kỳ), `PhotoManager.count()` luôn `≤ photos.maxCount`. Texture bị từ chối vì đầy được `dispose()`.

**Validates: Requirements 9.4**

### Property 12: Lọc tệp tải lên

*For any* danh sách tệp với `type` bất kỳ và `room` nguyên (kể cả âm), `selectUploadFiles(files, room)` chỉ chứa tệp có `type` bắt đầu bằng `image/`, có độ dài `≤ max(room, 0)`, và là tiền tố (giữ thứ tự) của danh sách ảnh đã lọc.

**Validates: Requirements 6.2**

### Property 13: Bố cục ảnh nằm trong giới hạn cây và không trùng nhau

*For any* số ảnh `n` từ 1 đến `maxCount`, `computePhotoPositions` trả đúng `n` điểm; mọi `y` nằm trong `[-treeHeight/2, treeHeight/2]`; bán kính trên mặt phẳng XZ nằm trong `[1 + 3, treeRadius + 3]`; không có hai điểm trùng vị trí.

**Validates: Requirements 3.2**
