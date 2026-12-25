# Design Document

## Overview

Phần nhận diện được tách thành chuỗi hàm thuần trong `src/core`: landmark → dáng tay → ổn định → hành động. `GestureService` chỉ còn lo MediaPipe, webcam và thực thi hành động. Nhờ vậy, các quy tắc khó (chống nhảy, vẫy tay, tay thu về) kiểm thử được mà không cần camera.

### Các quyết định chính

1. **Vẫy tay phân biệt với giữ tay bằng tốc độ.** Bàn tay đang chuyển động nhanh không bao giờ đổi Mode. Vì vậy vẫy tay mở khi cây đang tụ chỉ làm cây xoay, còn giữ yên tay mở vẫn tản các hạt.
2. **Vẫy để xoay, nghiêng ngón trỏ để đổi ảnh.** Bản đầu dùng chung động tác vẫy, nhưng thử với tay thật thì khó đổi ảnh. Nghiêng ngón không cần tốc độ nên chạy tốt cả khi ít khung hình.
3. **Xoay ngang trong SCATTER đổi từ tuyệt đối sang tương đối.** Bản hiện tại kéo góc xoay về vị trí tay, nên quán tính từ cú vẫy sẽ bị kéo ngược lại. Bản mới cộng dồn quãng đường tay đi. Nghiêng dọc giữ nguyên cách cũ. **Đây là thay đổi hành vi duy nhất với thao tác đang có.**
4. **Vẫy trái sang ảnh kế tiếp**, giống vuốt trên điện thoại.
5. **Giữ `HandLandmarker`, không đổi sang `GestureRecognizer`.** Bộ cử chỉ dựng sẵn của MediaPipe không có chụm ngón, và ta vẫn cần landmark để vẽ và đo chuyển động.
6. **Khóa Mode khi đếm ngược**, để ảnh lưu ra đúng là hình người dùng đang thấy.

## Architecture

```mermaid
flowchart LR
  V[video] --> MP[HandLandmarker, 2 tay]
  MP --> HS[handShape]
  MP --> HM[handMotion]
  MP --> TZ[twoHandZoom]
  HS --> I[interpretHands]
  HM --> I
  TZ --> I
  I -->|HandAction| GS[GestureService]
  I -->|progress| OV[HandOverlay]
  GS --> AS[(appState)]
  GS --> CC[CaptureController]
  CC --> UI[(uiStore)]
  AS --> SC[SceneController]
```

### Tệp mới và tệp thay đổi

```
src/core/
  handShape.ts        (mới, thay phần phân loại của gestureClassifier.ts)
  shapeStabilizer.ts  (mới)
  handMotion.ts       (mới: tốc độ, Wave, tay thu về)
  twoHandZoom.ts      (mới)
  interpretHands.ts   (mới: ghép các phần trên, quyết định thứ tự ưu tiên)
  spin.ts             (mới: quán tính xoay)
  zoom.ts             (mới: cuộn chuột từng nấc nhỏ)
  cycle.ts            (mới: chỉ số ảnh kế tiếp/trước)
  keys.ts             (thêm P, mũi tên)
src/services/
  GestureService.ts   (tách tải mô hình và mở camera, gọi interpretHands)
  HandOverlay.ts      (mới: vẽ canvas 2D)
  CaptureController.ts(mới: đếm ngược, lưu ảnh, chống lưu trùng)
src/three/
  SceneController.ts  (quán tính, zoomTo)
  photos.ts           (pickAdjacent)
src/components/
  WebcamPanel.tsx     (thêm canvas)
  CountdownOverlay.tsx(mới)
  SaveButton.tsx      (đọc trạng thái lưu từ uiStore)
  OnboardingDialog.tsx, UILayer.tsx (nội dung mới)
src/test/fixtures/hands.json (landmark của ảnh thật)
```

## Components and Interfaces

### handShape.ts

```ts
export type HandShape = 'FIST' | 'POINT' | 'PINCH' | 'OPEN' | 'VICTORY' | 'NONE';
export interface HandReading {
  shape: HandShape;
  x: number; y: number;      // gốc ngón giữa, đã lật gương, trong [-1, 1]
  size: number;              // cổ tay tới gốc ngón giữa
  pinch: number;
  reach: number;             // đầu ngón trỏ tới cổ tay / size
}
export function readHand(lm: Landmarks, aspect: number, t: HandShapeThresholds): HandReading | null; // null khi tay quá nhỏ
```

- **Tỉ lệ khung hình:** `aspect` là rộng/cao của video. MediaPipe chuẩn hóa `x` và `y` riêng, nên phải nhân lại trước khi đo khoảng cách; nếu không, kết quả đổi khi xoay bàn tay.
- **Ngón duỗi:** `|tip - wrist| / |pip - wrist| > fingerExtendedRatio`. Khớp PIP của bốn ngón là 6, 10, 14, 18; đầu ngón là 8, 12, 16, 20.
- **Thứ tự xét:** PINCH (`pinch < pinchRatio` và `reach > pinchMinReach`), FIST, POINT (chỉ ngón trỏ duỗi), VICTORY, OPEN, NONE. POINT là thao tác chính để mở ảnh vì chụm ngón khó thực hiện; PINCH vẫn dùng được. Điều kiện `reach` tách chụm ngón khỏi nắm tay: khi nắm, ngón cái cũng sát ngón trỏ, nhưng đầu ngón trỏ nằm gần lòng bàn tay.
- Số đo từ ảnh mẫu với bản hiện tại: nắm tay có `ext` 0.79 và `pinch` 0.19; ảnh `woman_hands` có `pinch` 0.40. Chữ V (`ext` 1.23–1.26) và ngón trỏ (0.96–1.06) đang bị nhận là nắm tay.
- Ngón cái giơ lên 👍 vẫn là FIST vì ngón cái không được xét. Chấp nhận, vì không có cử chỉ nào dùng nó.

### shapeStabilizer.ts

```ts
export interface StabilizerState {
  candidate: HandShape; since: number; lastSeen: number;
  committed: HandShape;
}
export function stabilize(
  s: StabilizerState, shape: HandShape | null, now: number, holdMs: (shape: HandShape) => number, gapMs: number,
): { state: StabilizerState; progress: number; committedNow: HandShape | null };
```

- `committedNow` khác `null` đúng một lần cho mỗi lần giữ. Muốn kích hoạt lại cùng một dáng tay thì phải đổi dáng hoặc hạ tay quá `gapMs`.
- NONE không bao giờ được commit, nhưng đặt lại ứng viên.

### handMotion.ts

```ts
export interface Wave { direction: -1 | 1; speed: number }
export function trackMotion(s: MotionState, hand: HandReading | null, frame: { now: number; aspect: number }, t: WaveConfig):
  { state: MotionState; moving: boolean; waving: boolean; dragX: number; wave: Wave | null };
```

- Quãng đường và tốc độ đo theo **số lần độ dài bàn tay** (`size`), để tay gần hay xa camera đều như nhau.
- **Wave** khi trong cửa sổ `windowMs`, tay đi ngang ít nhất `minTravel` và quãng ngang lớn hơn 2 lần quãng dọc.
- **`waving`** bật từ lúc có Wave cho tới khi hết `cooldownMs` **và** tay đã nghỉ `settleMs`. Trong lúc đó bỏ qua Wave ngược hướng (tay thu về), kéo xoay và dáng tay.
- Wave **cùng hướng** tính tiếp khi đã qua `cooldownMs` và cú vẫy trước đã dừng hoặc đổi chiều, nên vẫy liên tiếp được mà một cú vẫy dài không bị tính hai lần.
- `moving` là `true` khi tốc độ vượt `stillSpeed`. `dragX` là quãng đi ngang (đơn vị `x`), bằng 0 khi `waving`. Kéo xoay không phụ thuộc `moving`; nếu phụ thuộc, tay đi ở tốc độ vừa sẽ không có tác dụng gì.
- Khung hình cách nhau hơn 200 ms hoặc vị trí nhảy quá `maxJump` thì xóa mẫu, vì có thể MediaPipe đã chuyển sang bàn tay khác.

### twoHandZoom.ts

```ts
export function updateZoom(s: ZoomState, hands: HandReading[], frame: { now: number; aspect: number; camera: CameraRange }, t: ZoomConfig):
  { state: ZoomState; busy: boolean; target: number | null };
```

- Độ mở `d` là khoảng cách hai lòng bàn tay chia cho trung bình `size`. Nhờ phép chia này, lùi ra xa webcam không làm thu phóng.
- Bắt đầu sau khi thấy hai tay liên tục `enterMs`, ghi lại `d0` và khoảng cách camera `D0`. Khoảng cách đích là `clamp(D0 * (d0 / d) ^ sensitivity, min, max)`; lúc bắt đầu `d = d0` nên camera không nhảy.
- Khi còn một tay hoặc không còn tay: dừng, và báo bận thêm `releaseMs`.
- Hai tay gần nhau hơn `minGap` bị coi là một tay được nhận hai lần.

### interpretHands.ts

```ts
export type HandAction =
  | { type: 'mode'; shape: 'FIST' | 'POINT' | 'PINCH' | 'OPEN' }
  | { type: 'capture' }
  | { type: 'spin'; direction: -1 | 1; speed: number }
  | { type: 'photo'; step: -1 | 1 }
  | { type: 'zoom'; distance: number }
  | { type: 'drag'; dx: number; y: number };
export function interpretHands(
  s: HandState, hands: Landmarks[],
  ctx: { now: number; mode: Mode; cameraDistance: number; locked: boolean },
  g: GestureConfig,
): { state: HandState; actions: HandAction[]; progress: number; detected: boolean };
```

Thứ tự ưu tiên trong mỗi khung hình:

1. `locked` (đang đếm ngược): không sinh hành động nào.
2. Two_Hand_Zoom đang chạy hoặc vừa nhả: chỉ sinh `zoom`.
3. Wave: sinh `spin`, trừ khi Mode là FOCUS. Trong FOCUS, `tiltPager` sinh `photo` khi ngón trỏ nghiêng đủ lâu.
4. Tay đang di chuyển nhanh: không commit dáng tay.
5. Dáng tay commit: sinh `mode` hoặc `capture`.
6. SCATTER và không trong một cú vẫy: sinh `drag`.

Tay chính khi thấy hai tay là tay gần vị trí tay chính ở khung trước nhất, vì thứ tự MediaPipe trả về có thể đổi.

`Hold_Time` theo ngữ cảnh: thường là `holdMs`; OPEN dùng `openHoldMs`, vì người dùng hay giơ tay mở lên rồi mới vẫy; VICTORY dùng `captureHoldMs`; khi đang ở FOCUS, FIST và OPEN dùng `focusExitHoldMs`.

### spin.ts và SceneController

```ts
export function decay(value: number, rate: number, dt: number): number;
export function addWaveSpin(velocity: number, wave: Wave, s: SpinConfig): number; // chặn ở maxSpeed
```

- `appState` thêm `spinVelocity` (rad/giây) và `pendingTurn` (góc chờ xoay, SceneController dùng dần trong vài khung hình để chuyển động mượt).
- Mỗi khung hình: `rotation.y` cộng `autoSpin * dt`, cộng tích phân của `spinVelocity` đang giảm theo `e^(-k·dt)`, cộng phần `pendingTurn` vừa dùng.
- Wave ngược chiều đang xoay thì thay hẳn đà cũ, để cây luôn xoay theo cú vẫy mới nhất.
- `autoSpin` như hiện tại, bằng 0 khi SCATTER có tay trong khung hoặc khi đang kéo chuột. Kéo chuột đặt `spinVelocity = 0`.
- `spinVelocity` và `pendingTurn` bằng 0 khi không có tay nên công thức trở lại đúng bản cũ (Requirement 10.1).
- `zoomTo(distance)`: dời camera dọc theo hướng `camera.position - controls.target`, có giảm chấn, rồi để `controls.update()` chạy như thường. OrbitControls tính lại khoảng cách từ vị trí camera mỗi lần cập nhật, nên cuộn chuột sau đó tiếp tục từ chỗ mới.
- Không thu phóng bằng tay trong FOCUS vì ảnh đứng ở `z = 35`, camera có thể đi xuyên qua.

### PhotoManager và cycle.ts

```ts
export function cycleIndex(index: number, step: -1 | 1, count: number): number;
pickAdjacent(current: Object3D | null, step: -1 | 1): Object3D | null; // không có current thì chọn ngẫu nhiên
```

### CaptureController

```ts
export class CaptureController {
  constructor(deps: { ui: UiStore; save: () => Promise<boolean> });
  save(): Promise<void>;     // nút Save Image; bỏ qua nếu đang lưu hoặc đang đếm ngược
  startCountdown(): void;    // cử chỉ chữ V
  cancel(): boolean;         // Escape; true nếu có đếm ngược để hủy
  readonly locked: boolean;
  dispose(): void;
}
```

- `uiStore` thêm `saveState: 'idle' | 'saving' | 'saved' | 'failed'` và `countdown: number` (0 là không đếm). Máy trạng thái trong `SaveButton` chuyển vào đây để nút và cử chỉ dùng chung.
- **Escape** hủy đếm ngược trước; chỉ khi không có gì để hủy mới đóng Onboarding_Dialog.
- **Trình duyệt chặn:** cử chỉ không được tính là thao tác bấm. iOS sẽ chặn `window.open` và `saveImage` trả `false`; khi đó nút hiện "Failed" và giữa màn hình hiện gợi ý bấm Save Image (`uiStore.saveHint`), vì dòng trạng thái webcam bị ghi đè mỗi khung hình. Chrome có thể hỏi quyền khi tải nhiều tệp liên tiếp.

### GestureService

```ts
loadModel(): Promise<boolean>;                      // gọi ngay khi khởi động, không cần quyền
startCamera(video: HTMLVideoElement): Promise<boolean>; // gọi khi được phép
```

- `uiStore` thêm `cameraAllowed`. Giá trị đầu là `hasSeenOnboarding()`; `closeOnboarding()` đặt thành `true` và không bao giờ đặt lại `false`.
- `CanvasHost` gọi `startCamera` khi `cameraAllowed` thành `true`. Effect này tách khỏi effect tạo `SceneController`, để việc cho phép camera không dựng lại scene.
- Tạo mô hình với `numHands: 2`.
- Giữ nguyên các bảo vệ hiện có: `disposed` sau mỗi `await`, `requestAnimationFrame` đặt trước, `ERROR_LIMIT`.

### HandOverlay

- Vẽ lên `<canvas>` nằm trên `<video>` trong `WebcamPanel`, kích thước bằng `videoWidth × videoHeight`. Canvas dùng cùng `object-fit: cover` và `scaleX(-1)` với video, nên tọa độ landmark dùng trực tiếp mà vẫn khớp.
- Danh sách đường nối khai báo tại chỗ, để không kéo MediaPipe vào gói tải ban đầu. Vòng tiến trình vẽ quanh gốc ngón giữa.

### Phím tắt

Thêm hàm thuần `photoCommand(mode, key, demo): 'toggle' | 'next' | 'previous' | null` cạnh `reduceKey`, dùng chung quy tắc bỏ qua phím. Việc chọn ảnh cần `PhotoManager` nên `useKeyboardShortcuts` thực thi lệnh qua `controllerRef`.

## Data Models

Thêm vào `CONFIG.gestures`. Các số là **giá trị khởi đầu**, sẽ hiệu chỉnh ở task 1.3 và các checkpoint.

| Khóa | Giá trị | Ý nghĩa |
| --- | --- | --- |
| `fingerExtendedRatio` | 1.05 | đầu ngón xa cổ tay hơn khớp PIP bao nhiêu lần thì là duỗi; ảnh thật đo được từ 1.22 khi duỗi, tối đa 0.82 khi co |
| `pinchRatio` | 0.35 | như hiện tại |
| `pinchMinReach` | 1.1 | ngón trỏ phải vươn tối thiểu khi chụm |
| `minHandSize` | 0.02 | như hiện tại |
| `holdMs` | 180 | Hold_Time thông thường |
| `openHoldMs` | 400 | Hold_Time của mở tay |
| `pointHoldMs` | 300 | Hold_Time của ngón trỏ; dài hơn vì chữ V có thể thoáng qua dáng này |
| `captureHoldMs` | 500 | Hold_Time của chữ V |
| `focusExitHoldMs` | 600 | Hold_Time để thoát FOCUS |
| `tilt` | `enterDegrees` 30, `exitDegrees` 20, `holdMs` 400, `repeatMs` 1000, `gapMs` 250 | nghiêng ngón trỏ để đổi ảnh |
| `gapMs` | 100 | mất dấu ngắn vẫn tính là đang giữ |
| `wave` | `windowMs` 250, `minTravel` 1.5, `stillSpeed` 2.5, `cooldownMs` 600, `settleMs` 300, `maxJump` 3 | độ dài tính theo bàn tay, tốc độ theo bàn tay/giây |
| `spin` | `gain` 0.2, `maxSpeed` 6, `damping` 1.5 | quán tính xoay |
| `zoom` | `enterMs` 200, `gapMs` 100, `releaseMs` 500, `minGap` 0.6, `sensitivity` 0.7 | hai tay |

`fistExtensionRatio` và `openExtensionRatio` bị bỏ, vì đã thay bằng cách xét từng ngón.

## Error Handling

| Tình huống | Xử lý |
| --- | --- |
| Từ chối quyền camera sau khi bấm Start | Như hiện tại: ẩn khung webcam, chuột và phím vẫn dùng được. |
| Mô hình lỗi trong lúc hướng dẫn còn mở | Không mở camera khi người dùng bấm Start. |
| Canvas overlay không lấy được context 2D | Bỏ qua việc vẽ, cử chỉ vẫn chạy. |
| Đổi ảnh khi chỉ có 1 ảnh | Giữ nguyên ảnh. |
| Ảnh đang xem không còn trong danh sách | `pickAdjacent` chọn ngẫu nhiên. |
| Unmount khi đang đếm ngược hoặc đang lưu | `dispose()` xóa timer; kết quả lưu về muộn không ghi vào `uiStore`. |
| Chuyển tab khi đang giữ cử chỉ | Khoảng cách khung hình lớn làm mới bộ ổn định và mẫu chuyển động. |

## Testing Strategy

- **Property-based** (fast-check, tối thiểu 100 lần): các hàm trong `src/core`, xem bên dưới.
- **Dữ liệu tay thật:** landmark trích từ ảnh mẫu của MediaPipe (nắm tay, mở tay, chữ V, ngón trỏ, ngón cái) và ảnh do chủ dự án tự chụp cho **chụm ngón**, vì bộ ảnh mẫu không có. Chỉ lưu tọa độ, không lưu ảnh.
- **Kịch bản:** đưa chuỗi khung hình dựng sẵn vào `interpretHands` (vẫy tay mở khi đang TREE, vẫy rồi thu tay về, chụm rồi vẫy, hai tay rồi hạ một tay).
- **Trình duyệt:** webcam giả phát ảnh động dựng từ canvas, như đã làm ở spec trước.
- **Thủ công:** cảm giác vẫy, thu phóng và độ mượt khi nhận hai tay phải thử bằng webcam thật.

## Correctness Properties

### Property 1: Dáng tay không phụ thuộc vị trí, kích thước và góc xoay

*For any* bàn tay, khi tịnh tiến, phóng to thu nhỏ (vẫn trên `minHandSize`) hoặc xoay trong mặt phẳng, `readHand` trả cùng `shape`, trừ sai số sát ngưỡng.

**Validates: Requirements 2.1**

### Property 2: Phân loại khớp quy tắc tham chiếu

*For any* tổ hợp duỗi/co của bốn ngón, độ chụm và độ vươn ngón trỏ, `shape` bằng kết quả của bảng quy tắc độc lập.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**

### Property 3: Chỉ commit sau khi giữ đủ lâu, và chỉ một lần

*For any* chuỗi dáng tay và mốc thời gian tăng dần, mỗi `committedNow` đều có một đoạn giữ liên tục (không ngắt quá `gapMs`) dài ít nhất Hold_Time ngay trước đó, và mỗi đoạn giữ sinh tối đa một lần commit.

**Validates: Requirements 1.1, 1.2, 1.3, 8.4**

### Property 4: Kết quả không phụ thuộc tốc độ khung hình

*For any* chuỗi dáng tay, khi lấy mẫu ở 15, 30 hoặc 60 khung hình/giây, chuỗi dáng tay được commit là như nhau nếu mỗi dáng tay được giữ dài hơn Hold_Time cộng một khung hình.

**Validates: Requirements 1.4**

### Property 5: Tiến trình hợp lệ

*For any* chuỗi đầu vào, `progress` nằm trong `[0, 1]`, không giảm trong một đoạn giữ, và bằng 1 khi commit.

**Validates: Requirements 3.2**

### Property 6: Vẫy đối xứng gương

*For any* quỹ đạo tay, quỹ đạo lật ngang sinh cùng số Wave tại cùng thời điểm với hướng ngược lại.

**Validates: Requirements 6.1, 7.1**

### Property 7: Vẫy một lần rồi thu tay về chỉ sinh một Wave

*For any* cú vẫy hợp lệ theo sau bởi chuyển động trở về vị trí đầu trước khi tay nghỉ đủ `settleMs`, `trackMotion` sinh đúng một Wave.

**Validates: Requirements 6.5, 7.3**

### Property 8: Tay di chuyển nhanh không đổi Mode

*For any* chuỗi khung hình mà mọi khung đều có `moving = true`, `interpretHands` không sinh hành động `mode` hay `capture`.

**Validates: Requirements 1.5, 6.4**

### Property 9: Quán tính xoay bị chặn và tắt dần

*For any* chuỗi Wave và `dt` dương, `|spinVelocity| ≤ maxSpeed`; khi không có Wave, độ lớn không tăng và tiến về 0; kết quả sau một khoảng thời gian không phụ thuộc cách chia `dt`.

**Validates: Requirements 6.2, 6.3**

### Property 10: Thu phóng liên tục, đơn điệu và bị chặn

*For any* chuỗi độ mở hai tay, khoảng cách đích nằm trong `[minDistance, maxDistance]`, bằng khoảng cách hiện tại lúc bắt đầu, và không tăng khi độ mở tăng. Nhân mọi tọa độ với cùng một hệ số quanh tâm khung hình không làm đổi kết quả.

**Validates: Requirements 9.1, 9.2, 9.3, 9.4**

### Property 11: Đang khóa thì không có hành động

*For any* đầu vào, khi `locked = true`, `interpretHands` trả danh sách hành động rỗng.

**Validates: Requirements 8.2**

### Property 12: Chuyển ảnh đi vòng tròn

*For any* `count ≥ 1` và chỉ số hợp lệ, `cycleIndex` trả chỉ số hợp lệ, đi tới rồi lùi về đúng chỗ cũ, và đi tới `count` lần qua mỗi ảnh đúng một lần.

**Validates: Requirements 7.2, 7.3**

### Property 13: Không lưu trùng

*For any* chuỗi lệnh `save`, `startCountdown`, `cancel` và thời gian trôi, không bao giờ có hai lần lưu chạy cùng lúc, và đếm ngược bị hủy không bao giờ dẫn tới lưu ảnh.

**Validates: Requirements 8.3, 8.5**
