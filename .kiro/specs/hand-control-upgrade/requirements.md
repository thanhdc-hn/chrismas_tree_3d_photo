# Requirements Document

## Introduction

Nâng cấp tính năng điều khiển bằng tay của cây thông 3D: nhận cử chỉ ổn định hơn, có phản hồi trực quan, và thêm các thao tác vẫy tay để xoay, vẫy để đổi ảnh, giơ chữ V để chụp, dùng hai tay để thu phóng.

Spec này xây trên bản React trong `react-migration` (đã xong task 7). Task 9 của spec đó được để sau, không chặn spec này.

Ngoài phạm vi: vẽ bằng ánh sáng, gió và tuyết theo tay, các hạt xếp hình trái tim.

## Glossary

- **App**, **Scene_Controller**, **Gesture_Service**, **Photo_Manager**, **UI_Layer**, **Onboarding_Dialog**, **Mode**: như trong spec `react-migration`.
- **Hand_Shape**: Dáng tay trong một khung hình: FIST, POINT, PINCH, OPEN, VICTORY hoặc NONE.
- **Committed_Shape**: Hand_Shape đã giữ đủ lâu để có hiệu lực.
- **Hold_Time**: Thời gian phải giữ một Hand_Shape trước khi nó có hiệu lực.
- **Wave**: Chuyển động ngang nhanh của một bàn tay, sang trái hoặc sang phải theo hướng người dùng nhìn thấy trong khung webcam đã lật gương.
- **Return_Stroke**: Chuyển động đưa tay về vị trí cũ ngay sau một Wave.
- **Two_Hand_Zoom**: Thao tác kéo hai tay ra xa hoặc lại gần nhau để thu phóng.
- **Hand_Overlay**: Lớp vẽ khung xương tay và vòng tiến trình trên khung webcam.
- **Countdown**: Đếm ngược 3-2-1 trước khi tự lưu ảnh.

## Requirements

### Requirement 1: Cử chỉ ổn định

**User Story:** Là người dùng, tôi muốn cây chỉ đổi hình khi tôi thật sự giữ một cử chỉ, để cây không nhảy lung tung khi máy nhận sai một khung hình.

#### Acceptance Criteria

1. WHEN một Hand_Shape được giữ liên tục đủ Hold_Time, THE Gesture_Service SHALL đưa nó thành Committed_Shape và thực hiện hành động tương ứng đúng một lần.
2. IF Hand_Shape đổi trước khi đủ Hold_Time, THEN THE Gesture_Service SHALL bắt đầu tính giờ lại cho Hand_Shape mới và không đổi Mode.
3. IF Hand_Shape bị mất không quá 100 ms rồi xuất hiện lại, THEN THE Gesture_Service SHALL tiếp tục tính giờ như chưa bị ngắt.
4. THE Gesture_Service SHALL tính Hold_Time theo thời gian thực, không theo số khung hình.
5. WHILE bàn tay đang chuyển động nhanh, THE Gesture_Service SHALL không đưa Hand_Shape mới thành Committed_Shape.
6. THE App SHALL đặt mọi ngưỡng và Hold_Time trong `CONFIG.gestures`.

### Requirement 2: Nhận dáng tay theo từng ngón

**User Story:** Là người dùng, tôi muốn chụm ngón được nhận đúng kể cả khi co các ngón khác, để tôi không phải tạo dáng tay chính xác.

#### Acceptance Criteria

1. THE Gesture_Service SHALL xác định từng ngón trỏ, giữa, áp út và út là duỗi hay co, theo tỉ lệ không phụ thuộc khoảng cách tới camera và hướng xoay của bàn tay trong mặt phẳng ảnh.
2. WHEN đầu ngón cái chạm ngón trỏ và ngón trỏ vươn ra khỏi lòng bàn tay, THE Gesture_Service SHALL nhận là PINCH, kể cả khi ba ngón còn lại co.
3. WHEN bốn ngón đều co và không phải PINCH, THE Gesture_Service SHALL nhận là FIST.
4. WHEN bốn ngón đều duỗi và không phải PINCH, THE Gesture_Service SHALL nhận là OPEN.
5. WHEN ngón trỏ và ngón giữa duỗi, ngón áp út và ngón út co, và không phải PINCH, THE Gesture_Service SHALL nhận là VICTORY.
6. IF dáng tay không khớp trường hợp nào, THEN THE Gesture_Service SHALL trả NONE và giữ nguyên Mode.
7. THE App SHALL có bộ dữ liệu landmark của ảnh bàn tay thật để kiểm thử bộ phân loại.
8. WHEN chỉ ngón trỏ duỗi và không phải PINCH, THE Gesture_Service SHALL nhận là POINT và mở ảnh như PINCH.

### Requirement 3: Phản hồi trực quan

**User Story:** Là người dùng, tôi muốn thấy máy đang nhận tay tôi thế nào, để tôi biết cần chỉnh lại ra sao.

#### Acceptance Criteria

1. WHILE thấy bàn tay, THE Hand_Overlay SHALL vẽ các khớp và đường nối của mọi bàn tay, khớp với hình webcam đã lật gương.
2. WHILE một Hand_Shape đang được giữ, THE Hand_Overlay SHALL vẽ vòng tiến trình từ 0 đến 100% Hold_Time cạnh bàn tay.
3. WHEN không còn thấy bàn tay, THE Hand_Overlay SHALL xóa sạch hình vẽ.
4. THE Hand_Overlay SHALL được vẽ ngoài vòng render của React.
5. WHEN người dùng thực hiện Wave hoặc Two_Hand_Zoom, THE UI_Layer SHALL hiện dòng trạng thái tương ứng.

### Requirement 4: Hỏi quyền camera sau khi bấm Start

**User Story:** Là người dùng mới, tôi muốn đọc hướng dẫn trước khi bị hỏi quyền camera, để tôi hiểu vì sao cần cấp quyền.

#### Acceptance Criteria

1. WHILE Onboarding_Dialog tự mở ở lần đầu, THE App SHALL không gọi `getUserMedia`.
2. WHEN người dùng đóng Onboarding_Dialog lần đầu bằng Start hoặc Escape, THE App SHALL mở camera.
3. WHILE Onboarding_Dialog đang mở, THE Gesture_Service SHALL được phép tải trước mô hình MediaPipe.
4. WHEN người dùng đã xem hướng dẫn từ trước, THE App SHALL mở camera ngay khi khởi động.
5. WHEN người dùng mở lại hướng dẫn bằng nút Controls, THE App SHALL giữ nguyên trạng thái camera.

### Requirement 5: Xem ảnh bằng bàn phím

**User Story:** Là người dùng không có camera, tôi muốn xem ảnh lại gần, để tôi không bị thiếu tính năng.

#### Acceptance Criteria

1. WHEN người dùng nhấn P và Mode không phải FOCUS, THE App SHALL chuyển sang FOCUS với một ảnh ngẫu nhiên.
2. WHEN người dùng nhấn P và Mode là FOCUS, THE App SHALL chuyển về TREE.
3. WHILE Mode là FOCUS, WHEN người dùng nhấn mũi tên phải hoặc trái, THE App SHALL chuyển sang ảnh kế tiếp hoặc ảnh trước.
4. IF cây chưa có ảnh nào, THEN THE App SHALL bỏ qua phím P.
5. THE phím P và phím mũi tên SHALL tuân theo các quy tắc bỏ qua phím hiện có (phím bổ trợ, focus trong input, Demo_Mode).
6. THE UI_Layer SHALL nêu phím P trong dòng gợi ý và trong Onboarding_Dialog.

### Requirement 6: Vẫy tay để xoay

**User Story:** Là người dùng, tôi muốn vẫy tay sang trái hoặc phải để xoay cây, để điều khiển tự nhiên như quay một vật thật.

#### Acceptance Criteria

1. WHILE Mode là TREE hoặc SCATTER, WHEN người dùng Wave sang phải, THE Scene_Controller SHALL xoay mặt trước của cây sang phải; Wave sang trái thì xoay sang trái.
2. WHEN Wave nhanh hơn, THE Scene_Controller SHALL xoay nhanh hơn, tới một giới hạn tối đa.
3. WHEN Wave kết thúc, THE Scene_Controller SHALL giảm dần tốc độ rồi trở về tự xoay chậm.
4. WHEN người dùng Wave bằng bàn tay mở trong Mode TREE, THE App SHALL xoay cây mà không tản các hạt ra.
5. WHEN Return_Stroke xảy ra, THE Gesture_Service SHALL bỏ qua nó, không xoay ngược lại.
6. WHILE Mode là SCATTER và bàn tay di chuyển chậm, THE Scene_Controller SHALL xoay ngang theo quãng đường tay đi và nghiêng dọc theo vị trí tay.
7. WHEN người dùng bắt đầu kéo chuột, THE Scene_Controller SHALL dừng quán tính do Wave tạo ra.

### Requirement 7: Nghiêng ngón trỏ để đổi ảnh

**User Story:** Là người dùng, tôi muốn nghiêng ngón trỏ để xem lần lượt các ảnh, để không phụ thuộc vào ảnh ngẫu nhiên.

#### Acceptance Criteria

1. WHILE Mode là FOCUS, WHEN người dùng giữ ngón trỏ nghiêng sang phải, THE App SHALL chuyển sang ảnh kế tiếp; nghiêng sang trái thì về ảnh trước.
2. WHEN đang ở ảnh cuối và chuyển tiếp, THE App SHALL quay về ảnh đầu, và ngược lại.
3. WHILE ngón trỏ vẫn nghiêng, THE App SHALL chuyển thêm một ảnh sau mỗi khoảng thời gian cố định, và dừng khi ngón trỏ dựng thẳng.
4. WHILE Mode là FOCUS, THE Gesture_Service SHALL yêu cầu Hold_Time dài hơn để thoát bằng FIST hoặc OPEN.
5. WHILE Mode là FOCUS, THE Scene_Controller SHALL không xoay cây do Wave.

### Requirement 8: Giơ chữ V để chụp

**User Story:** Là người dùng, tôi muốn giơ chữ V để lưu ảnh cái cây, để không phải với tay bấm nút.

#### Acceptance Criteria

1. WHEN VICTORY trở thành Committed_Shape, THE App SHALL hiện Countdown 3-2-1, mỗi số một giây, rồi lưu ảnh như nút Save Image.
2. WHILE Countdown đang chạy, THE App SHALL giữ nguyên Mode và ảnh đang xem, bỏ qua các cử chỉ khác.
3. WHEN người dùng nhấn Escape khi Countdown đang chạy, THE App SHALL hủy Countdown và không lưu ảnh.
4. WHEN đã chụp xong mà người dùng vẫn giữ chữ V, THE App SHALL không chụp tiếp cho tới khi người dùng hạ tay hoặc đổi dáng tay.
5. WHILE đang lưu ảnh, THE App SHALL không bắt đầu lần lưu thứ hai, dù từ nút bấm hay từ cử chỉ.
6. THE nút Save Image SHALL hiển thị cùng trạng thái "Saving…", "Saved", "Failed" khi chụp bằng cử chỉ.
7. IF trình duyệt chặn việc lưu ảnh tự động, THEN THE App SHALL báo thất bại và gợi ý bấm nút Save Image.
8. THE ảnh được lưu SHALL không chứa số đếm ngược hay khung webcam.

### Requirement 9: Hai tay để thu phóng

**User Story:** Là người dùng, tôi muốn kéo hai tay ra xa hoặc lại gần để phóng to, thu nhỏ cây.

#### Acceptance Criteria

1. WHEN hai bàn tay cùng xuất hiện ổn định và Mode không phải FOCUS, THE App SHALL bắt đầu Two_Hand_Zoom mà không làm camera nhảy vị trí.
2. WHEN hai tay ra xa nhau, THE Scene_Controller SHALL đưa camera lại gần cây; lại gần nhau thì đưa ra xa.
3. THE Scene_Controller SHALL giữ khoảng cách camera trong khoảng `camera.minDistance` đến `camera.maxDistance`.
4. THE Two_Hand_Zoom SHALL không bị ảnh hưởng khi người dùng lùi ra xa hoặc tiến lại gần webcam với hai tay giữ nguyên.
5. WHILE Two_Hand_Zoom đang chạy, THE Gesture_Service SHALL bỏ qua Wave và Hand_Shape.
6. WHEN một bàn tay rời khung hình, THE Gesture_Service SHALL dừng thu phóng và bỏ qua cử chỉ trong một khoảng ngắn, để việc hạ tay không bị hiểu là Wave.
7. THE chuột và Two_Hand_Zoom SHALL dùng chung một trạng thái camera, cuộn chuột sau khi thu phóng bằng tay không làm camera nhảy.

### Requirement 10: Không làm hỏng tính năng cũ

**User Story:** Là chủ dự án, tôi muốn phần còn lại hoạt động như trước, để nâng cấp này an toàn.

#### Acceptance Criteria

1. WHILE không thấy bàn tay nào, THE App SHALL hiển thị và chuyển động như trước nâng cấp.
2. IF không dùng được camera hoặc mô hình, THEN THE App SHALL vẫn điều khiển được bằng chuột và bàn phím.
3. WHILE Demo_Mode đang bật, THE App SHALL không tải MediaPipe, không mở camera và không hiện Countdown.
4. WHEN App bị unmount ở bất kỳ thời điểm nào, THE App SHALL tắt camera, hủy Countdown và không để lại vòng lặp nào.
5. THE App SHALL xử lý hình webcam hoàn toàn trong trình duyệt.
6. THE Onboarding_Dialog SHALL mô tả các thao tác mới bằng tiếng Anh.
