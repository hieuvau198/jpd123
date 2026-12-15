# Workflow Rules

- **Không chạy test**: Bỏ qua các công đoạn kiểm thử (unit test, e2e test, v.v.) trừ khi người dùng yêu cầu rõ ràng.
- **Tự động commit & push**: Sau khi hoàn thành chỉnh sửa, chủ động `git commit` và `git push` ngay mà không cần hỏi lại người dùng.
- **Đồng bộ Firestore khi sửa dữ liệu**: Khi chỉnh sửa hoặc tạo mới dữ liệu học tập/đề thi/lộ trình, import/cập nhật thẳng lên Firestore qua API `/api/admin-import` (sử dụng `$ADMIN_IMPORT_TOKEN`) nếu có liên quan đến dữ liệu hệ thống.
