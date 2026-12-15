# Project Rules & Guidelines (`jpd123`)

## 1. Workflow Rules
- **Không chạy test**: Bỏ qua các công đoạn kiểm thử (unit test, e2e test, v.v.) trừ khi người dùng yêu cầu rõ ràng.
- **Tự động commit & push**: Sau khi hoàn thành chỉnh sửa, chủ động `git commit` và `git push` ngay mà không cần hỏi lại người dùng.
- **Đồng bộ Firestore khi sửa dữ liệu**: Khi chỉnh sửa hoặc tạo mới dữ liệu học tập/đề thi/lộ trình, import/cập nhật thẳng lên Firestore qua API `/api/admin-import` (sử dụng `$ADMIN_IMPORT_TOKEN`) nếu có liên quan đến dữ liệu hệ thống.

## 2. Định hướng UI/UX — Mobile-First
Đa số người dùng (học sinh) sử dụng hệ thống trên **điện thoại**. Mọi tính năng và giao diện mới hoặc nâng cấp phải ưu tiên trải nghiệm di động trước:
- **Gọn, không dài dòng, đi thẳng vào việc học**:
  - Tránh các khối hero/banner đầu trang quá cao, chứa nhiều tag, mô tả dài hoặc nhiều ô thống kê đẩy nội dung chính xuống sâu màn hình.
  - Ưu tiên đưa thông tin cốt lõi (tiến độ gọn + nút hành động chính như *Học ngay / Tiếp tục*) lên ngay đầu màn hình.
  - Đưa thông tin phụ, mô tả chi tiết, bảng tổng quan hoặc lối tắt Admin vào Drawer/Modal mở khi cần thay vì bày hết ra màn hình chính.
- **Tối giản thao tác chạm & tránh lồng ghép nhiều tầng**:
  - Tránh kiểu "card lồng trong card" có nhiều viền/padding gây chật chội trên màn hình nhỏ.
  - Tránh bắt học sinh bấm qua nhiều lớp accordion dọc mới tới được bài tập. Với cấu trúc phân cấp nhiều tầng (như Lộ trình: Giai đoạn → Tuần → Buổi → Bài), ưu tiên **tab/chip cuộn ngang** ở cấp trên và **danh sách phẳng phân tách bằng đường kẻ mảnh** ở cấp bài học.
  - Thiết kế hàng mục chạm toàn dòng (full-row tap) để vào học hoặc tick hoàn thành bằng 1 chạm, hạn chế nhồi nhiều nút bấm nhỏ và tag thừa trên cùng một hàng.
- **Trải nghiệm mượt, không tự động bật nội dung gây gián đoạn**:
  - Không tự động bật popup/khung lý thuyết khi học sinh vừa vào chế độ thi hoặc luyện tập. Phần lý thuyết (`practice_prep` / hướng dẫn dạng bài) chỉ hiển thị khi học sinh **chủ động bấm nút xem lý thuyết**.
- **Nhãn & tiêu đề ngắn gọn**: Ưu tiên `shortTitle` (nếu có) ở các vùng không gian hẹp (header, thẻ danh sách, chip điều hướng) để tránh xuống dòng hoặc cắt cụt khó đọc trên điện thoại.

## 3. Định hướng Kiến trúc & Dữ liệu
- **Linh hoạt & dễ mở rộng (Scalable)**: Các tính năng cốt lõi (như hệ thống Lộ trình học `roadmaps`) phải tách dữ liệu độc lập, hỗ trợ cấu trúc phân cấp đệ quy N cấp và cho phép gán linh hoạt cho từng **khóa học** hoặc **học sinh lẻ**.
- **Tech stack**: React 19, Vite, Ant Design v6, Tailwind CSS v4 (`@tailwindcss/vite`).
