# Requirements Document

## Introduction

Dự án hiện tại là một trang web tĩnh (HTML, CSS và ES modules JavaScript) hiển thị cây thông Noel 3D bằng hạt (Three.js), điều khiển bằng cử chỉ tay (MediaPipe) và gắn ảnh của người dùng lên cây. Tính năng này chuyển dự án sang ứng dụng React viết bằng TypeScript (TSX), dùng Vite làm công cụ build.

Hướng tiếp cận: giữ nguyên logic Three.js dạng imperative (scene, cây, hạt, tuyết, ảnh, cử chỉ, chụp ảnh) trong các module được chuyển sang TypeScript. React quản lý phần UI (nút, màn hình giới thiệu, trạng thái, loader) và vòng đời của canvas. Mục tiêu là hành vi và hình ảnh giống bản hiện tại, không viết lại scene theo kiểu khai báo.

## Glossary

- **App**: Ứng dụng React TypeScript sau khi chuyển đổi.
- **Scene_Controller**: Lớp hoặc module TypeScript đóng gói toàn bộ logic Three.js imperative (khởi tạo scene, vòng lặp render, dọn dẹp) và được gắn vào React qua một component canvas.
- **Canvas_Host**: Component React cung cấp phần tử DOM chứa canvas Three.js và quản lý vòng đời của Scene_Controller.
- **UI_Layer**: Tập các component React hiển thị tiêu đề, nút chọn thư mục/tệp, nút Save Image, nút Controls, dòng gợi ý và trạng thái.
- **Onboarding_Dialog**: Component React hiển thị hướng dẫn cử chỉ lần đầu và khi bấm nút Controls.
- **Loader**: Màn hình tải ban đầu có spinner và dòng chữ "Loading Memories".
- **Gesture_Service**: Module TypeScript khởi tạo MediaPipe, đọc webcam và phát ra trạng thái bàn tay (phát hiện, vị trí, cử chỉ).
- **Photo_Manager**: Module TypeScript nạp ảnh (manifest, ảnh dự phòng, ảnh người dùng chọn) và tạo các mesh ảnh trên cây.
- **App_State**: Trạng thái chia sẻ gồm mode (TREE, SCATTER, FOCUS), focusTarget, hand, rotation, userControllingCamera.
- **Mode**: Một trong ba hình thái của cây: TREE, SCATTER, FOCUS.
- **Quality_Tier**: Một trong ba mức chất lượng: high, medium, low, quyết định số hạt và pixel ratio.
- **Demo_Mode**: Chế độ tự động luân phiên các Mode, bật bằng tham số URL `demo=1`.
- **Build_Tool**: Vite cùng cấu hình TypeScript của dự án.
- **Deploy_Config**: Tệp `netlify.toml` cấu hình Netlify build và xuất bản App từ repo `thanhdc-hn/chrismas_tree_3d_photo`.

## Requirements

### Requirement 1: Khởi tạo dự án React TypeScript

**User Story:** Là một lập trình viên, tôi muốn dự án được cấu hình theo chuẩn Vite + React + TypeScript, để tôi phát triển và build bằng công cụ hiện đại.

#### Acceptance Criteria

1. THE Build_Tool SHALL biên dịch App từ mã nguồn TypeScript (TSX/TS) trong thư mục `src`.
2. THE App SHALL khai báo `three`, `@mediapipe/tasks-vision`, `react` và `react-dom` là dependency trong `package.json` thay cho import map tải từ CDN, trong đó `three`, `@types/three` và `@mediapipe/tasks-vision` được ghim chính xác ở `0.160.0`, `0.160.0` và `0.10.3`.
3. THE Build_Tool SHALL bật chế độ TypeScript `strict`.
4. WHEN lập trình viên chạy lệnh build, THE Build_Tool SHALL kiểm tra kiểu bằng `tsc --noEmit` trước khi chạy `vite build`, và chỉ tạo thư mục đầu ra tĩnh khi không có lỗi kiểu.
5. THE App SHALL cung cấp các script `dev`, `build`, `preview` và `test` trong `package.json`.

### Requirement 2: Tích hợp Three.js imperative vào React

**User Story:** Là một lập trình viên, tôi muốn logic Three.js hiện tại được giữ nguyên và gắn vào React qua một component, để hành vi hình ảnh không đổi và rủi ro thấp.

#### Acceptance Criteria

1. THE Canvas_Host SHALL tạo Scene_Controller khi component được mount và gắn canvas vào phần tử DOM của Canvas_Host.
2. WHEN Canvas_Host bị unmount, THE Scene_Controller SHALL hủy vòng lặp `requestAnimationFrame`, gỡ mọi event listener và giải phóng geometry, material, texture, environment map, các pass hậu kỳ, composer và renderer.
3. WHEN React StrictMode mount rồi unmount rồi mount lại Canvas_Host trong môi trường phát triển, THE App SHALL chỉ còn đúng một canvas và một vòng lặp render đang chạy.
4. WHEN cửa sổ trình duyệt đổi kích thước, THE Scene_Controller SHALL cập nhật kích thước renderer, composer và tỉ lệ camera.
5. THE Scene_Controller SHALL giữ nguyên các thông số trong CONFIG (màu, số hạt theo Quality_Tier, kích thước cây, camera, ngưỡng cử chỉ) so với bản hiện tại.
6. THE Scene_Controller SHALL chạy vòng lặp render ngoài vòng đời render của React, sao cho cập nhật mỗi khung hình không gây re-render component React.
7. WHEN Scene_Controller được dispose, THE Scene_Controller SHALL đặt App_State.focusTarget về null và App_State.userControllingCamera về false, để lần mount sau không giữ tham chiếu cũ.

### Requirement 3: Tương đương hình ảnh và hành vi của cây 3D

**User Story:** Là người dùng, tôi muốn cây 3D trông và chuyển động giống bản cũ, để trải nghiệm không bị suy giảm sau khi chuyển sang React.

#### Acceptance Criteria

1. THE App SHALL hiển thị cây hạt, bụi vàng, tuyết, ngôi sao và hiệu ứng bloom giống bản hiện tại.
2. WHEN App_State.mode là TREE, THE Scene_Controller SHALL xếp các hạt thành hình cây và tự xoay chậm.
3. WHEN App_State.mode là SCATTER, THE Scene_Controller SHALL tản các hạt thành đám mây sao.
4. WHEN App_State.mode là FOCUS, THE Scene_Controller SHALL đưa ảnh được chọn lại gần camera và giữ ảnh đó cố định trước camera.
5. WHEN người dùng kéo chuột, THE Scene_Controller SHALL xoay góc nhìn và tạm dừng tự xoay trong lúc kéo.
6. WHEN người dùng cuộn chuột, THE Scene_Controller SHALL thu phóng camera trong khoảng `camera.minDistance` đến `camera.maxDistance`.
7. WHEN thời gian giữa hai khung hình vượt 0,1 giây, THE Scene_Controller SHALL giới hạn delta time ở 0,1 giây.
8. THE Scene_Controller SHALL bắt đầu vòng lặp render trước khi Gesture_Service tải xong mô hình.

### Requirement 4: Chất lượng thích ứng theo thiết bị

**User Story:** Là người dùng thiết bị di động, tôi muốn ứng dụng tự giảm chất lượng, để nó vẫn mượt.

#### Acceptance Criteria

1. WHEN App khởi động, THE App SHALL chọn Quality_Tier dựa trên loại con trỏ, số lõi CPU và kích thước màn hình theo cùng quy tắc của bản hiện tại.
2. WHERE tham số URL `quality` có giá trị là một trong `high`, `medium`, `low`, THE App SHALL dùng đúng Quality_Tier đó.
3. IF tham số URL `quality` có giá trị không phải `high`, `medium` hoặc `low` (kể cả tên thuộc tính của Object như `toString`), THEN THE App SHALL bỏ qua giá trị đó và tự phát hiện Quality_Tier.

### Requirement 5: Quản lý trạng thái chia sẻ

**User Story:** Là một lập trình viên, tôi muốn trạng thái dùng chung có kiểu rõ ràng và cầu nối giữa React với Scene_Controller đơn giản, để dễ bảo trì.

#### Acceptance Criteria

1. THE App SHALL định nghĩa kiểu TypeScript cho App_State, Mode, CONFIG và Quality_Tier.
2. THE App SHALL lưu App_State ở một nơi mà Scene_Controller đọc được mỗi khung hình mà không phụ thuộc vào re-render của React.
3. WHEN UI_Layer hoặc phím tắt thay đổi Mode, THE App SHALL cập nhật App_State.mode và Scene_Controller SHALL phản ánh thay đổi ở khung hình kế tiếp.
4. WHEN Mode được đổi sang TREE hoặc SCATTER bằng phím tắt, THE App SHALL đặt App_State.focusTarget về null.
5. WHEN Scene_Controller hoặc Gesture_Service phát ra thay đổi trạng thái cần hiển thị (trạng thái, số liệu debug), THE App SHALL cập nhật UI_Layer thông qua cơ chế trạng thái của React.
6. WHEN số liệu debug hoặc trạng thái cử chỉ thay đổi, THE App SHALL chỉ re-render component hiển thị các giá trị đó.

### Requirement 6: Các thành phần UI bằng React

**User Story:** Là người dùng, tôi muốn các nút và hộp thoại hoạt động như bản cũ, để tôi dùng quen ngay.

#### Acceptance Criteria

1. THE UI_Layer SHALL hiển thị tiêu đề "Merry Christmas", nút chọn thư mục, nút chọn tệp, nút Save Image, nút Controls và dòng gợi ý phím tắt.
2. WHEN người dùng chọn thư mục hoặc tệp ảnh, THE Photo_Manager SHALL nạp các ảnh đã chọn lên cây.
3. WHEN người dùng bấm nút Save Image, THE App SHALL vô hiệu hóa nút, hiển thị "Saving…", tạo ảnh PNG từ canvas, rồi hiển thị "Saved" khi thành công hoặc "Failed" khi thất bại.
4. WHEN 1600 ms trôi qua sau khi lưu ảnh kết thúc, THE App SHALL khôi phục nhãn gốc và bật lại nút Save Image.
5. WHEN người dùng bấm nút Controls, THE Onboarding_Dialog SHALL hiển thị.
6. WHEN người dùng bấm nút bắt đầu của Onboarding_Dialog hoặc nhấn Escape, THE Onboarding_Dialog SHALL đóng và App SHALL ghi dấu đã xem vào `localStorage` với khóa `grand-luxury-tree:onboarded`.
7. WHEN App khởi động lần đầu, Demo_Mode không bật và `localStorage` chưa có dấu đã xem, THE Onboarding_Dialog SHALL tự hiển thị.
8. IF `localStorage` không truy cập được (ví dụ chế độ riêng tư), THEN THE App SHALL tiếp tục hoạt động và coi như người dùng chưa xem hướng dẫn.
9. WHEN Loader được ẩn, THE App SHALL làm mờ Loader rồi gỡ khỏi DOM sau 800 ms.
10. WHILE bundle JavaScript đang tải, THE App SHALL hiển thị Loader bằng markup tĩnh trong `index.html`.

### Requirement 7: Phím tắt

**User Story:** Là người dùng, tôi muốn các phím tắt cũ vẫn hoạt động, để tôi điều khiển cây mà không cần webcam.

#### Acceptance Criteria

1. WHEN người dùng nhấn phím H, THE App SHALL bật hoặc tắt việc ẩn toàn bộ UI.
2. WHEN người dùng nhấn phím D, THE App SHALL bật hoặc tắt hiển thị số liệu debug cử chỉ.
3. WHEN người dùng nhấn phím T, THE App SHALL chuyển Mode sang TREE.
4. WHEN người dùng nhấn phím S, THE App SHALL chuyển Mode sang SCATTER.
5. IF phím được nhấn cùng Ctrl, Meta hoặc Alt, THEN THE App SHALL bỏ qua phím tắt đó.
6. IF focus đang ở một phần tử input, THEN THE App SHALL bỏ qua phím tắt.
7. WHILE Demo_Mode đang bật, THE App SHALL bỏ qua các phím tắt đổi Mode.
8. WHEN Onboarding_Dialog bị unmount hoặc App bị unmount, THE App SHALL gỡ listener bàn phím tương ứng.

### Requirement 8: Điều khiển bằng cử chỉ tay

**User Story:** Là người dùng có webcam, tôi muốn điều khiển cây bằng cử chỉ tay như trước, để trải nghiệm tương tác không đổi.

#### Acceptance Criteria

1. WHEN App khởi động và Demo_Mode không bật, THE Gesture_Service SHALL tải mô hình MediaPipe và khởi động webcam ở nền mà không chặn vòng lặp render.
2. WHEN Gesture_Service phát hiện nắm tay, THE App SHALL chuyển Mode sang TREE.
3. WHEN Gesture_Service phát hiện bàn tay mở, THE App SHALL chuyển Mode sang SCATTER và dùng vị trí bàn tay để điều khiển góc xoay.
4. WHEN Gesture_Service phát hiện cử chỉ chụm ngón tay, THE App SHALL chuyển Mode sang FOCUS với một ảnh được chọn ngẫu nhiên.
5. THE Gesture_Service SHALL dùng các ngưỡng `fistExtensionRatio`, `openExtensionRatio`, `pinchRatio` và `minHandSize` từ CONFIG.
6. WHEN Gesture_Service đang khởi tạo, THE UI_Layer SHALL hiển thị trạng thái "Initializing…" hoặc dòng thông báo đang tải mô hình.
7. IF mô hình MediaPipe tải thất bại hoặc người dùng từ chối quyền webcam, THEN THE App SHALL tiếp tục hiển thị cây và cho phép điều khiển bằng chuột và phím tắt.
8. WHEN App bị unmount, THE Gesture_Service SHALL dừng webcam và giải phóng tài nguyên MediaPipe.
9. THE UI_Layer SHALL hiển thị khung xem webcam chứa video, số liệu debug và dòng trạng thái.

### Requirement 9: Nạp và quản lý ảnh

**User Story:** Là người dùng, tôi muốn ảnh của mình xuất hiện trên cây, để cây mang tính cá nhân.

#### Acceptance Criteria

1. WHEN App khởi động, THE Photo_Manager SHALL thử nạp `images/manifest.json` và nạp các ảnh được liệt kê.
2. IF `images/manifest.json` không tồn tại, THEN THE Photo_Manager SHALL bỏ qua một cách im lặng và không ghi lỗi 404 ra giao diện.
3. IF không nạp được ảnh nào, THEN THE Photo_Manager SHALL nạp ảnh dự phòng từ `fallbackImages` hoặc tạo `placeholderCount` ảnh giữ chỗ.
4. THE Photo_Manager SHALL giới hạn tổng số ảnh trên cây không vượt quá `photos.maxCount`.
5. THE App SHALL phục vụ thư mục `images` và `assets` như tài nguyên tĩnh, để đường dẫn `./images/manifest.json` hoạt động ở cả môi trường dev và bản build.
6. THE App SHALL loại ảnh cá nhân trong `public/images/` khỏi git, chỉ giữ `.gitkeep` và `manifest.example.json`.

### Requirement 10: Chế độ demo

**User Story:** Là người làm nội dung, tôi muốn chế độ demo vẫn hoạt động, để tôi quay video hoặc chiếu cây lên màn hình lớn.

#### Acceptance Criteria

1. WHERE tham số URL `demo` bằng `1`, THE App SHALL bật Demo_Mode.
2. WHILE Demo_Mode đang bật, THE App SHALL ẩn UI và luân phiên Mode theo chuỗi TREE 6 giây, SCATTER 5 giây, FOCUS 4 giây.
3. WHILE Demo_Mode đang bật, THE App SHALL không khởi động Gesture_Service và không hiển thị Onboarding_Dialog.
4. WHEN Demo_Mode chuyển sang FOCUS, THE App SHALL chọn ngẫu nhiên một ảnh làm focusTarget.

### Requirement 11: Metadata, kiểu dáng và tài nguyên

**User Story:** Là chủ dự án, tôi muốn giữ nguyên giao diện và thẻ chia sẻ, để trang trông như cũ khi chia sẻ lên mạng xã hội.

#### Acceptance Criteria

1. THE App SHALL giữ nguyên giao diện CSS hiện tại (phông Cinzel, bố cục, hiệu ứng) sau khi chuyển sang CSS của dự án Vite.
2. THE App SHALL giữ nguyên thẻ `title`, `description`, `theme-color`, Open Graph và Twitter trong `index.html`, nội dung dịch sang tiếng Anh, riêng `og:url` và `og:image` SHALL dùng URL của trang Netlify.
3. THE App SHALL nạp phông Cinzel như bản hiện tại.
4. THE App SHALL phát hành `assets/og-image.png` ở đường dẫn công khai mà thẻ Open Graph tham chiếu.

### Requirement 12: Build và triển khai

**User Story:** Là chủ dự án, tôi muốn triển khai tự động lên Netlify sau khi có bước build, để trang công khai luôn chạy bản React mới nhất.

#### Acceptance Criteria

1. WHEN có commit được đẩy lên nhánh `main`, THE Deploy_Config SHALL khiến Netlify cài dependency, chạy test, chạy build và xuất bản thư mục `dist`.
2. THE Build_Tool SHALL cấu hình `base` để mọi đường dẫn tài nguyên đúng khi App được phục vụ ở gốc tên miền Netlify (`/`).
3. IF bước test hoặc build thất bại, THEN THE Deploy_Config SHALL khiến Netlify dừng và không xuất bản.
4. THE App SHALL cập nhật `.gitignore` để loại `node_modules` và thư mục đầu ra build.
5. THE App SHALL xóa workflow GitHub Pages `.github/workflows/deploy-pages.yml`, để chỉ còn một đường triển khai.

### Requirement 13: Dọn dẹp mã cũ và tài liệu

**User Story:** Là một lập trình viên, tôi muốn mã JavaScript cũ được thay thế sạch sẽ, để repo không còn hai phiên bản song song.

#### Acceptance Criteria

1. WHEN việc chuyển đổi hoàn tất, THE App SHALL không còn tệp `js/*.js` và import map CDN trong `index.html`.
2. THE App SHALL cập nhật `README.md` và `README.en.md` với hướng dẫn cài đặt, chạy dev, build và triển khai mới.
3. THE App SHALL giữ nguyên giấy phép `LICENSE`.
