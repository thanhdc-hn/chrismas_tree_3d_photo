# Implementation Plan: Nâng cấp điều khiển bằng tay

## Overview

Làm theo ba đợt, mỗi đợt kết thúc bằng một checkpoint dùng được ngay: **(A)** ổn định và dễ dùng, **(B)** vẫy tay để xoay và đổi ảnh, **(C)** chụp bằng chữ V và thu phóng hai tay. Task đánh dấu `*` là test tùy chọn.

Task 9 của spec `react-migration` được để sau, không chặn spec này. Làm trực tiếp trên `main`. Comment và commit bằng tiếng Anh, ngắn gọn.

## Tasks

### Đợt A: Ổn định và dễ dùng

- [ ] 1. Nhận dáng tay theo từng ngón
  - [ ] 1.1 Trích landmark từ ảnh tay thật thành `src/test/fixtures/hands.json`
    - Đã xong với ảnh mẫu (14 bàn tay); **còn thiếu ảnh chụm ngón**
    - Ảnh mẫu MediaPipe: nắm tay, mở tay, chữ V, ngón trỏ, ngón cái; chỉ lưu tọa độ
    - Cần chủ dự án cung cấp vài ảnh chụm ngón, cả kiểu duỗi và kiểu co các ngón khác
    - _Requirements: 2.7_
  - [x] 1.2 Tạo `handShape.ts` với `readHand`, cập nhật `CONFIG.gestures` và `GestureThresholds`
    - _Requirements: 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
  - [ ] 1.3 Hiệu chỉnh ngưỡng bằng dữ liệu của 1.1 và viết test cho từng ảnh
    - Đã xong cho nắm tay, mở tay, chữ V, ngón trỏ, ngón cái; `pinchRatio` và `pinchMinReach` chờ ảnh chụm ngón
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.7_
  - [x]* 1.4 Property test cho `readHand` (**Property 1, 2**)
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_

- [x] 2. Chống nhảy cử chỉ
  - [x] 2.1 Tạo `shapeStabilizer.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  - [x]* 2.2 Property test cho `stabilize` (**Property 3, 4, 5**)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 3.2_
  - [x] 2.3 Tạo `interpretHands.ts` bản đầu (chỉ dáng tay) và nối vào `GestureService`; xóa `gestureClassifier.ts`
    - Kích hoạt theo `mode`; VICTORY chưa làm gì ở đợt này
    - _Requirements: 1.1, 1.6, 2.6, 10.1, 10.2_

- [x] 3. Phản hồi, quyền camera và bàn phím
  - [x] 3.1 Tạo `HandOverlay` và thêm canvas vào `WebcamPanel`
    - Khung xương, vòng tiến trình, xóa khi mất tay
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [x] 3.2 Tách `loadModel` và `startCamera`; thêm `cameraAllowed` và effect riêng trong `CanvasHost`
    - Giữ đủ bảo vệ khi dispose giữa chừng; StrictMode chỉ còn một camera
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 10.3, 10.4_
  - [x] 3.3 Thêm `cycle.ts`, `PhotoManager.pickAdjacent`, phím P và mũi tên
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 7.2_
  - [x]* 3.4 Property test cho `cycleIndex` và mở rộng test `reduceKey` (**Property 12**)
    - _Requirements: 5.5, 7.2, 7.3_
  - [x] 3.5 Cập nhật dòng gợi ý và Onboarding_Dialog cho phím P
    - _Requirements: 5.6, 10.6_
  - [x] 3.6 Test giao diện: không gọi `getUserMedia` trước khi đóng hướng dẫn, đóng bằng Start và Escape, người dùng cũ, mở lại bằng Controls
    - _Requirements: 4.1, 4.2, 4.4, 4.5_

- [ ] 4. Checkpoint A
  - Đã đạt: test, build, webcam giả. **Còn chờ:** thử chụm ngón bằng tay thật.
  - Chạy `npm test`, `npm run build`, thử bằng webcam giả và **webcam thật**. Hỏi người dùng về độ nhạy trước khi sang đợt B.

### Đợt B: Vẫy tay

- [x] 5. Vẫy để xoay và đổi ảnh
  - [x] 5.1 Tạo `handMotion.ts` với `trackMotion`
    - _Requirements: 1.5, 6.5_
  - [x]* 5.2 Property test cho `trackMotion` (**Property 6, 7**)
    - _Requirements: 6.1, 6.5, 7.1, 7.3_
  - [x] 5.3 Tạo `spin.ts`; thêm `spinVelocity`, `pendingTurn` vào `appState` và cập nhật `SceneController`
    - Kéo chuột dừng quán tính; SCATTER xoay ngang tương đối, nghiêng dọc như cũ
    - _Requirements: 6.1, 6.2, 6.3, 6.6, 6.7, 7.5, 10.1_
  - [x]* 5.4 Property test cho `spin.ts` (**Property 9**)
    - _Requirements: 6.2, 6.3_
  - [x] 5.5 Thêm Wave, `drag` và Hold_Time theo Mode vào `interpretHands`; hiện trạng thái khi vẫy
    - _Requirements: 1.5, 3.5, 6.1, 6.4, 6.5, 7.1, 7.3, 7.4, 7.5_
  - [x] 5.6 Test kịch bản: vẫy tay mở khi TREE, vẫy rồi thu tay, chụm rồi vẫy, chỉ có 1 ảnh (**Property 8**)
    - _Requirements: 1.5, 6.4, 6.5, 7.1, 7.3, 7.4_

- [ ] 6. Checkpoint B
  - Đã đạt: test, build, so chuyển động khi không có tay, vẫy bằng webcam giả. **Còn chờ:** chủ dự án thử độ nhạy khi vẫy bằng tay thật, rồi commit đợt B.
  - Chạy test và build. So hình khi không có tay với bản trước nâng cấp. Thử vẫy bằng webcam thật và chỉnh `wave`, `spin`. Hỏi người dùng trước khi sang đợt C.
  - _Requirements: 10.1_

### Đợt C: Chụp ảnh và thu phóng

- [x] 7. Chữ V và hai tay
  - [x] 7.1 Tạo `CaptureController`; chuyển trạng thái lưu của `SaveButton` vào `uiStore`
    - Escape hủy đếm ngược trước khi đóng hướng dẫn
    - _Requirements: 8.1, 8.3, 8.5, 8.6, 8.7, 10.4_
  - [x] 7.2 Tạo `CountdownOverlay` và nối VICTORY vào `startCountdown`
    - Khóa cử chỉ khi đang đếm; số đếm là phần tử DOM nên không vào ảnh
    - _Requirements: 8.1, 8.2, 8.4, 8.8, 10.3_
  - [x]* 7.3 Property test cho `CaptureController` và trạng thái khóa (**Property 11, 13**)
    - _Requirements: 8.2, 8.3, 8.5_
  - [x] 7.4 Tạo `twoHandZoom.ts`, `SceneController.zoomTo`, bật `numHands: 2` và chọn tay chính
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_
  - [x]* 7.5 Property test cho `updateZoom` (**Property 10**)
    - _Requirements: 9.1, 9.2, 9.3, 9.4_
  - [x] 7.6 Test kịch bản: hai tay rồi hạ một tay, thu phóng rồi cuộn chuột, unmount khi đang đếm
    - _Requirements: 9.5, 9.6, 9.7, 10.4_
  - [x] 7.7 Cập nhật Onboarding_Dialog với các thao tác mới
    - README làm cùng task 9.3 của `react-migration`
    - Bảng hướng dẫn dài hơn, kiểm tra lại trên cỡ màn hình điện thoại
    - _Requirements: 10.6_

- [ ] 8. Checkpoint cuối
  - Đã đạt: test, build, webcam giả trên Chrome. Đo trên máy của chủ dự án: nhận diện một tay tốn 8 ms với `numHands: 1` và 14 ms với `numHands: 2`, vẫn giữ 60 khung hình/giây. **Còn chờ:** tay thật, điện thoại, iOS Safari.
  - Chạy test và build. Đo tốc độ khung hình khi nhận một tay và hai tay trên máy thật và điện thoại; nếu mức `low` bị chậm, cân nhắc tắt nhận hai tay ở mức đó và hỏi người dùng.
  - Kiểm tra lưu ảnh bằng chữ V trên Chrome và iOS Safari.
  - _Requirements: 8.7, 10.1, 10.2, 10.3, 10.4, 10.5_

## Notes

- Mỗi property test ghi chú `Feature: hand-control-upgrade, Property N`.
- fast-check 5 trả về Promise: mọi `fc.assert` phải có `await`, nếu không property sai vẫn được tính là đạt.
- Mọi ngưỡng là giá trị khởi đầu, chốt ở các checkpoint bằng tay thật.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "2.1", "3.3"] },
    { "id": 1, "tasks": ["1.3", "1.4", "2.2", "2.3", "3.4", "3.5"] },
    { "id": 2, "tasks": ["3.1", "3.2"] },
    { "id": 3, "tasks": ["3.6"] },
    { "id": 4, "tasks": ["4"] },
    { "id": 5, "tasks": ["5.1", "5.3"] },
    { "id": 6, "tasks": ["5.2", "5.4", "5.5"] },
    { "id": 7, "tasks": ["5.6"] },
    { "id": 8, "tasks": ["6"] },
    { "id": 9, "tasks": ["7.1", "7.4"] },
    { "id": 10, "tasks": ["7.2", "7.5"] },
    { "id": 11, "tasks": ["7.3", "7.6", "7.7"] },
    { "id": 12, "tasks": ["8"] }
  ]
}
```
