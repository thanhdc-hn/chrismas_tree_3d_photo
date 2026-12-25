# Implementation Plan: Chuyển dự án sang React + TypeScript

## Overview

Chuyển dự án sang Vite + React + TypeScript. Logic Three.js được giữ dạng imperative trong `SceneController`, các quy tắc thuần được tách vào `src/core` và kiểm thử bằng Vitest + fast-check, UI chuyển sang component React. Ngôn ngữ triển khai là TypeScript (strict). Các task đánh dấu `*` là tùy chọn (test). Trang được triển khai lên Netlify từ repo `thanhdc-hn/chrismas_tree_3d_photo`.

## Tasks

- [x] 1. Khởi tạo dự án Vite + React + TypeScript
  - [x] 1.1 Tạo cấu hình dự án
    - Tạo `package.json` (script `dev`, `build`, `preview`, `test`), dependency `react`, `react-dom`, `three`, `@mediapipe/tasks-vision`, devDependency `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `@types/three`, `vitest`, `jsdom`, `fast-check`, `@testing-library/react`
    - Ghim chính xác (không `^`): `three@0.160.0`, `@types/three@0.160.0`, `@mediapipe/tasks-vision@0.10.3`; commit `package-lock.json`
    - `build` là `tsc --noEmit && vite build`, `test` là `vitest --run`
    - Tạo `tsconfig.json` với `strict: true` và `paths` trỏ `@mediapipe/tasks-vision` tới `./node_modules/@mediapipe/tasks-vision/vision.d.ts`
    - Tạo `vite.config.ts` với `base: '/'`, `VITE_SITE_URL` lấy từ biến `URL` của Netlify, và cấu hình Vitest (môi trường jsdom)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 12.2_
  - [x] 1.2 Sao chép tài nguyên tĩnh và CSS
    - Làm trước tiên: cập nhật `.gitignore`, thêm `dist/`, `public/images/*`, `!public/images/.gitkeep`, `!public/images/manifest.example.json`; xác nhận bằng `git check-ignore public/images/test.jpg`
    - Sao chép `css/style.css` sang `src/styles/style.css`
    - Sao chép `images/` sang `public/images/` và `assets/og-image.png` sang `public/assets/og-image.png`
    - Chưa xóa bản gốc; việc xóa nằm ở 9.2, sau Checkpoint 8
    - _Requirements: 9.5, 9.6, 11.1, 11.4, 12.4_

- [x] 2. Định nghĩa kiểu, cấu hình và kho trạng thái
  - [x] 2.1 Tạo `src/types.ts` và `src/config.ts`
    - Định nghĩa `Mode`, `QualityTier`, `AppState`, `Config`, `ResolvedConfig`, `GestureThresholds`, `ParticleType`
    - Chuyển `CONFIG` từ `js/config.js` sang TypeScript, giữ nguyên mọi giá trị (trừ `preload.manifest` thành `images/manifest.json`); số hạt và `pixelRatio` theo Quality_Tier chỉ có trong `ResolvedConfig`
    - _Requirements: 2.5, 5.1_
  - [x] 2.2 Tạo `src/state/appState.ts` và `src/state/uiStore.ts`
    - `createAppState()` trả đối tượng mutable thuần
    - `createUiStore()` hỗ trợ `getState`, `subscribe`, `setStatus`, `setDebug`, `patch` để dùng với `useSyncExternalStore`; không thông báo khi giá trị không đổi
    - _Requirements: 5.2, 5.3, 5.5, 5.6_

- [x] 3. Cài đặt các module lõi thuần trong `src/core`
  - [x] 3.1 Cài đặt `time.ts` và `quality.ts`
    - `clampDelta`, `detectTier`, `resolveTier` (chỉ nhận khóa riêng của `high`, `medium`, `low`)
    - _Requirements: 3.7, 4.1, 4.2, 4.3_
  - [x]* 3.2 Viết property test cho `clampDelta`
    - **Property 1: Delta time luôn bị chặn trên**
    - **Validates: Requirements 3.7**
  - [x]* 3.3 Viết property test cho `detectTier`
    - **Property 2: Chọn Quality_Tier khớp mô hình tham chiếu**
    - **Validates: Requirements 4.1**
  - [x]* 3.4 Viết property test cho `resolveTier`
    - **Property 3: Ghi đè chất lượng chỉ chấp nhận tên hợp lệ**
    - Sinh chuỗi tùy ý kèm `toString`, `constructor`, `__proto__`, chuỗi rỗng, `null`
    - **Validates: Requirements 4.2, 4.3**
  - [x] 3.5 Cài đặt `keys.ts` (`reduceKey`)
    - Bỏ qua khi có Ctrl/Meta/Alt, khi `targetIsInput`, hoặc khi `demoActive`
    - H và D đảo trạng thái, T và S đặt Mode và xóa `focusTarget`, Escape đóng onboarding
    - _Requirements: 5.4, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_
  - [x]* 3.6 Viết property test cho phím T và S
    - **Property 4: Phím T và S đặt Mode và xóa focusTarget**
    - **Validates: Requirements 5.4, 7.3, 7.4**
  - [x]* 3.7 Viết property test cho phím H và D
    - **Property 5: Phím H và D là phép đảo (toggle)**
    - **Validates: Requirements 7.1, 7.2**
  - [x]* 3.8 Viết property test cho phím bị bỏ qua
    - **Property 6: Phím bị bỏ qua không làm đổi trạng thái**
    - **Validates: Requirements 7.5, 7.6, 7.7**
  - [x] 3.9 Cài đặt `gestureClassifier.ts` (`classifyHand`)
    - Cổng `minHandSize`, ánh xạ `handX`/`handY` có đảo gương, `extensionRatio`, `pinchRatio`, thứ tự ưu tiên FIST > PINCH > OPEN
    - _Requirements: 8.2, 8.3, 8.4, 8.5_
  - [x]* 3.10 Viết property test cho phân loại cử chỉ
    - **Property 7: Phân loại cử chỉ khớp quy tắc ưu tiên**
    - So với cài đặt tham chiếu độc lập
    - **Validates: Requirements 8.2, 8.3, 8.4, 8.5**
  - [x]* 3.11 Viết property test cho ánh xạ vị trí bàn tay
    - **Property 8: Ánh xạ vị trí bàn tay**
    - So sánh với sai số dấu phẩy động, tránh `handSize` sát ngưỡng
    - **Validates: Requirements 8.3**
  - [x] 3.12 Cài đặt `demoSequence.ts` (`DEMO_SEQUENCE`, `advanceDemo`)
    - TREE 6 giây, SCATTER 5 giây, FOCUS 4 giây, vòng tròn
    - _Requirements: 10.2_
  - [x]* 3.13 Viết property test cho chuỗi demo
    - **Property 9: Chuỗi demo khớp mô hình tham chiếu**
    - **Validates: Requirements 10.2**
  - [x] 3.14 Cài đặt `manifest.ts` và `uploads.ts`
    - `parseManifest` và `selectUploadFiles`
    - _Requirements: 6.2, 9.1, 9.2_
  - [x]* 3.15 Viết property test cho `parseManifest`
    - **Property 10: parseManifest chỉ trả chuỗi**
    - **Validates: Requirements 9.1, 9.2**
  - [x]* 3.16 Viết property test cho `selectUploadFiles`
    - **Property 12: Lọc tệp tải lên**
    - **Validates: Requirements 6.2**
  - [x] 3.17 Cài đặt `photoLayout.ts` (`computePhotoPositions`)
    - Công thức bố cục xoắn ốc kèm góc vàng như `photos.js`
    - _Requirements: 3.2_
  - [x]* 3.18 Viết property test cho bố cục ảnh
    - **Property 13: Bố cục ảnh nằm trong giới hạn cây và không trùng nhau**
    - **Validates: Requirements 3.2**

- [x] 4. Checkpoint - Kiểm tra lõi thuần
  - Chạy `tsc --noEmit` và `vitest --run`, đảm bảo mọi test đạt. Hỏi người dùng nếu có thắc mắc.

- [x] 5. Chuyển các module Three.js sang TypeScript
  - [x] 5.1 Chuyển `utils`, `particle`, `tree`, `snow`
    - Chuyển `js/utils.js`, `js/particle.js`, `js/tree.js`, `js/snow.js` sang `src/three/*.ts`
    - Bỏ singleton cấp module: định nghĩa `SceneContext` (`scene`, `camera`, `mainGroup`, `clock`, `particles`, `instancedMeshes`, `config`) và truyền qua tham số
    - _Requirements: 2.5, 3.1, 3.2, 3.3, 3.4_
  - [x] 5.2 Chuyển `scene.ts`
    - Dựng renderer, camera, đèn, môi trường, OrbitControls, Bloom và trả về một đối tượng; đặt `controls` start/end để cập nhật `appState.userControllingCamera`
    - Trả về cả `bloomPass` và render target của environment map để `SceneController` dispose được
    - Import `three/examples/jsm/...` từ npm thay cho import map
    - _Requirements: 2.1, 2.4, 3.1, 3.5, 3.6_
  - [x] 5.3 Chuyển `PhotoManager` (`src/three/photos.ts`)
    - `loadInitialPhotos` (manifest, ảnh dự phòng, ảnh giữ chỗ), `addFiles`, `addTexture` (chặn `maxCount`, `dispose` texture bị từ chối), `count`, `dispose`
    - Dùng `parseManifest`, `selectUploadFiles`, `computePhotoPositions`; đường dẫn dựa trên `import.meta.env.BASE_URL`; manifest thiếu thì im lặng
    - Sở hữu geometry và material khung ảnh dùng chung, giải phóng trong `dispose`
    - Dùng cờ `disposed` để loại texture đến muộn
    - _Requirements: 6.2, 9.1, 9.2, 9.3, 9.4_
  - [x]* 5.4 Viết property test cho giới hạn số ảnh
    - **Property 11: Số ảnh không bao giờ vượt maxCount**
    - Dùng texture giả để chạy không cần WebGL
    - **Validates: Requirements 9.4**
  - [x] 5.5 Chuyển `capture.ts`
    - Nhận `composer` và `renderer` qua tham số, giữ logic vẽ tiêu đề, watermark, iOS
    - _Requirements: 6.3_
  - [x] 5.6 Cài đặt `SceneController`
    - Ghép scene, tree, dust, snow, `PhotoManager`; tạo `ResolvedConfig` từ CONFIG và `resolveTier(URL quality)`
    - Vòng lặp `animate` ngoài React với `clampDelta`, `advanceDemo`, `updateRotation`, `updateMatrixWorld`
    - `pickRandomPhoto`, `saveImage`, `dispose` (hủy rAF, gỡ listener, giải phóng GPU kể cả `bloomPass` và environment map, đặt lại `focusTarget` và `userControllingCamera`)
    - Bắt đầu vòng lặp trước khi tải mô hình cử chỉ
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.6, 2.7, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1, 4.2, 4.3, 10.4_

- [x] 6. Cài đặt `GestureService`
  - Chuyển `js/gestures.js` sang `src/services/GestureService.ts`, nhận `video` và `uiStore`, dùng `classifyHand`
  - Giữ `requestAnimationFrame` ở đầu vòng dự đoán và ngưỡng `ERROR_LIMIT = 30`
  - Thất bại thì ẩn webcam, đặt thông báo; `dispose()` dừng track, đóng `handLandmarker`, hủy rAF và xử lý trường hợp dispose khi `init` còn đang chờ
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

- [x] 7. Xây dựng giao diện React
  - [x] 7.1 Tạo hook `useUiStore(selector)` và React Context `AppServices`
    - Context gồm `appState`, `uiStore`, `controllerRef`, `videoRef`
    - Selector trả giá trị nguyên thủy, để `setDebug`/`setStatus` chỉ re-render `WebcamPanel`
    - _Requirements: 5.2, 5.5, 5.6_
  - [x] 7.2 Tạo `CanvasHost`
    - `useEffect` tạo `SceneController` và (nếu không demo) `GestureService`, cleanup gọi `dispose()`, đảm bảo chỉ một canvas khi StrictMode
    - Gán `controllerRef.current` khi mount, đặt `null` khi cleanup; lấy `<video>` từ `videoRef`
    - Gọi `uiStore.patch({ loaderVisible: false })` sau khi vòng lặp chạy
    - _Requirements: 2.1, 2.2, 2.3, 2.6, 3.8, 8.1_
  - [x] 7.3 Tạo `Loader` và `WebcamPanel`
    - `Loader` dùng cùng markup với loader tĩnh trong `index.html`, mờ dần rồi gỡ sau 800 ms; `WebcamPanel` luôn mount, gồm `<video ref={videoRef}>`, `debug-info`, `status-info`, ẩn theo `webcamVisible`
    - _Requirements: 6.9, 8.6, 8.9_
  - [x] 7.4 Tạo `SaveButton`
    - Máy trạng thái `idle → saving → saved/failed → idle` sau 1600 ms, dọn timer khi unmount
    - Lưu ảnh qua `controllerRef`; ref là `null` thì hiển thị "Failed"
    - _Requirements: 6.3, 6.4_
  - [x] 7.5 Tạo `OnboardingDialog` và hook `useOnboarding`
    - Đọc/ghi `localStorage` khóa `grand-luxury-tree:onboarded` trong try/catch; tự mở lần đầu khi không demo
    - _Requirements: 6.5, 6.6, 6.7, 6.8_
  - [x] 7.6 Tạo `UILayer`
    - Tiêu đề, input thư mục (`webkitdirectory`) và tệp, `SaveButton`, nút Controls, dòng gợi ý; đồng bộ class `ui-hidden-all` và `debug-visible` trên `document.body`
    - Thêm ảnh qua `controllerRef.current?.photos.addFiles(...)`
    - Reset `input.value = ''` trước mọi lần thoát sớm khi chọn tệp
    - _Requirements: 6.1, 6.2, 7.1, 7.2_
  - [x] 7.7 Tạo hook `useKeyboardShortcuts`
    - Đăng ký `keydown` trong `useEffect`, gọi `reduceKey`, áp kết quả vào `appState` và `uiStore`, gỡ listener khi cleanup
    - Khi Escape đóng onboarding, gọi `closeOnboarding()` để ghi `localStorage`
    - _Requirements: 5.3, 5.4, 6.6, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8_
  - [x] 7.8 Tạo `App.tsx` và `main.tsx`
    - Đọc `demo` và `quality` từ URL, bật Demo_Mode (ẩn UI, không onboarding, không cử chỉ), bọc `StrictMode`
    - _Requirements: 5.2, 10.1, 10.2, 10.3_
  - [x] 7.9 Cập nhật `index.html`
    - Giữ thẻ meta, Twitter và liên kết phông Cinzel; `og:url` là `%VITE_SITE_URL%/`, `og:image` là `%VITE_SITE_URL%/assets/og-image.png`
    - Xóa `importmap` và `<script src="js/main.js">`; thêm `<div id="root">` chứa loader tĩnh (kèm CSS có hiệu lực trước khi bundle tải xong) và `<script type="module" src="/src/main.tsx">`
    - _Requirements: 1.2, 6.10, 11.2, 11.3, 13.1_
  - [x] 7.10 Viết test vòng đời (bắt buộc)
    - Với mock `SceneController` và `GestureService`: mount/unmount/StrictMode chỉ còn một instance sống, `controllerRef` được đặt và xóa đúng
    - Với `GestureService` thật và MediaPipe/webcam giả: `dispose()` khi `init` còn đang chờ phải dừng stream và không khởi động vòng dự đoán
    - Với `SceneController` thật và renderer giả: `dispose()` hủy rAF, gỡ listener, dispose `bloomPass` và environment map, đặt lại `focusTarget`
    - _Requirements: 2.1, 2.2, 2.3, 2.7, 8.8_
  - [x]* 7.11 Viết test ví dụ và edge case cho UI
    - Kiểm tra `SaveButton` (thành công, `false`, ném lỗi, 1600 ms), onboarding (mở, đóng bằng nút và Escape đều ghi storage, `localStorage` ném lỗi), Loader 800 ms, gỡ listener phím, demo bật từ URL, manifest 404, MediaPipe và webcam bị từ chối
    - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 7.8, 8.7, 9.2, 10.1, 10.3_

- [ ] 8. Checkpoint - Kiểm tra giao diện và vòng đời
  - Chạy `npm test` và `npm run build`. Để so sánh với bản cũ, tạo git worktree riêng ở commit `d5e6ebf` và chạy bằng máy chủ tĩnh. Kiểm tra thủ công trên dev server (kéo chuột, cuộn, T/S/H/D, chọn ảnh, Save Image, `?demo=1`, `?quality=low`). Hỏi người dùng nếu có thắc mắc.

- [ ] 9. Build, triển khai và dọn dẹp (còn kết nối repo với Netlify)
  - [ ] 9.1 Cấu hình Netlify
    - Đã xong hai tệp cấu hình; **còn thiếu** bước kết nối repo của chủ dự án
    - Tạo `netlify.toml`: `command = "npm test && npm run build"`, `publish = "dist"`, `NODE_VERSION = "22"`; không thêm redirect SPA
    - Xóa `.github/workflows/deploy-pages.yml`
    - Chủ dự án kết nối repo `thanhdc-hn/chrismas_tree_3d_photo` với Netlify (nhánh `main`)
    - _Requirements: 12.1, 12.2, 12.3, 12.5_
  - [x] 9.2 Xóa mã cũ (chỉ sau khi Checkpoint 8 đạt)
    - Kiểm tra `images/` ở gốc có ảnh cá nhân không được git theo dõi; nếu có thì chuyển sang `public/images/` trước khi xóa
    - Xóa `js/`, `css/`, `images/`, `assets/` ở thư mục gốc và quy tắc `images/*` cũ trong `.gitignore`; giữ `LICENSE`
    - _Requirements: 13.1, 13.3_
  - [x] 9.3 Viết lại `README.md` bằng tiếng Anh, bỏ `README.en.md`
    - Hướng dẫn cài đặt, `npm run dev`, `npm run build`, `npm test`, đặt ảnh vào `public/images/` kèm `manifest.json`, và triển khai Netlify
    - Đổi lệnh clone sang `https://github.com/thanhdc-hn/chrismas_tree_3d_photo.git`, đường dẫn ảnh sang `public/assets/og-image.png`, và liên kết demo sang URL Netlify khi đã có; vẫn ghi nguồn dự án gốc
    - Cảnh báo: deploy thủ công từ máy cá nhân sẽ công khai ảnh trong `public/images/`
    - _Requirements: 13.2_

- [ ] 10. Checkpoint cuối
  - Chạy lại `npm test` và `npm run build`, xác nhận `dist` chứa `assets/og-image.png` và `images/`. Sau khi deploy, kiểm tra trang Netlify: tài nguyên không 404, webcam hoạt động, `og:image` trỏ đúng URL. Hỏi người dùng nếu có thắc mắc.
  - _Requirements: 1.4, 9.5, 11.2, 11.4, 12.1, 12.2_

## Notes

- Task `*` là tùy chọn (test); bỏ qua được để có MVP nhanh hơn. Test vòng đời 7.10 là bắt buộc.
- fast-check 5 không có default export: dùng `import * as fc from 'fast-check'`.
- Mỗi property test chạy tối thiểu 100 lần lặp và ghi chú `Feature: react-migration, Property N`.
- Hiệu ứng hình ảnh WebGL được kiểm tra thủ công ở Checkpoint 8, không dùng property test.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1", "3.5", "3.9", "3.12", "3.14", "3.17", "5.1"] },
    { "id": 3, "tasks": ["3.2", "3.3", "3.4", "3.6", "3.7", "3.8", "3.10", "3.11", "3.13", "3.15", "3.16", "3.18", "5.2", "5.3", "5.5", "6"] },
    { "id": 4, "tasks": ["4", "5.4", "5.6"] },
    { "id": 5, "tasks": ["7.1"] },
    { "id": 6, "tasks": ["7.2", "7.3", "7.4", "7.5"] },
    { "id": 7, "tasks": ["7.6", "7.7"] },
    { "id": 8, "tasks": ["7.8"] },
    { "id": 9, "tasks": ["7.9", "7.10", "7.11"] },
    { "id": 10, "tasks": ["8"] },
    { "id": 11, "tasks": ["9.1", "9.2", "9.3"] },
    { "id": 12, "tasks": ["10"] }
  ]
}
```
