# Vocabulary Index API (`/api/vocab-index`)

API nhẹ dùng để tra cứu, thống kê và tìm kiếm thông tin sơ bộ về toàn bộ bài từ vựng (`flashcards`) trong hệ thống mà **không phải tải dữ liệu nặng** (`contexts`, `sentences`, `hint`, `spell`, `phrases`, `wm`, `misspell`, ...).

Được thiết kế chủ yếu cho **AI agents** và các công cụ tự động kiểm tra/quản trị nội dung. Không yêu cầu giao diện web.

---

## 1. Endpoint chính

- **URL:** `GET https://www.nhatedu.com/api/vocab-index`
- **Cache:** CDN Edge cache (`s-maxage=3600, stale-while-revalidate=21600`). Thêm `&refresh=1` để bỏ qua cache khi cần dữ liệu mới nhất ngay lập tức.
- **Self-help:** `GET https://www.nhatedu.com/api/vocab-index?help=1` (trả về tài liệu JSON trực tiếp, không đọc Firestore).

---

## 2. Các chế độ (`mode`)

| `mode` | Mục đích | Dữ liệu trả về cho mỗi bài |
| --- | --- | --- |
| `stats` | Xem thống kê tổng quan toàn hệ thống (siêu nhẹ) | Không trả về `items`; chỉ trả về `stats` (`totalUnits`, `totalWords`, `totalGroups`, `byGrade`, `bySubject`, `byType`, `byTag`). |
| `overview` *(mặc định)* | Xem danh sách sơ bộ tất cả các bài | `id`, `title`, `type`, `grade`, `subject`, `tags`, `description`, `author`, `createdAt`, `updatedAt`, `wordCount`, `groupCount`, `groupTitles`, `sampleWords` (mặc định 6 từ đầu). |
| `words` | Xem khái quát danh sách từ vựng của từng bài | Toàn bộ metadata của `overview` + `words: [{ word, def, pos }]`. |
| `groups` | Xem khái quát từ vựng theo từng nhóm | Toàn bộ metadata của `overview` + `groups: [{ title, count, words: [{ word, def, pos }] }]`. |
| `full` | Xem đầy đủ document gốc | Yêu cầu phải truyền `id` hoặc `ids` (tối đa 10 bài/request để tránh quá tải). |

---

## 3. Bộ lọc & tham số truy vấn

| Tham số | Mô tả | Ví dụ |
| --- | --- | --- |
| `id` | Lấy 1 bài cụ thể theo document ID (không quét collection) | `?mode=words&id=english-10-word-unit-1` |
| `ids` | Lấy nhiều bài theo danh sách ID, ngăn cách bởi dấu phẩy (tối đa 50; tối đa 10 với `mode=full`) | `?mode=words&ids=english-10-word-unit-1,english-10-word-unit-2` |
| `grade` | Lọc theo lớp (không phân biệt hoa/thường/dấu) | `?grade=10` hoặc `?grade=Lớp 10` |
| `subject` | Lọc theo môn học | `?subject=Tiếng Anh` |
| `tag` | Lọc theo tag | `?tag=A1` |
| `type` | Lọc theo định dạng (`word-studying-mode`, `flashcard`, `flashcard-b`) | `?type=word-studying-mode` |
| `q` | Tìm kiếm theo `id`, `title`, `description`, `tags`, `groupTitles`, hoặc `word`/`def` | `?q=family&grade=10` |
| `word` | Tìm các bài có chứa từ/nghĩa khớp; mỗi bài trả về kèm mảng `matchedWords` | `?word=environment` |
| `sort` | Sắp xếp: `id_asc` (mặc định), `title_asc`, `wordcount_desc`, `wordcount_asc` | `?sort=wordcount_desc` |
| `limit`, `offset` | Phân trang | `?limit=20&offset=0` |
| `sampleLimit` | Số từ mẫu `sampleWords` trong `mode=overview` (mặc định 6, tối đa 20) | `?sampleLimit=10` |
| `refresh` | `1` để bỏ qua CDN cache | `?mode=stats&refresh=1` |

---

## 4. Ví dụ nhanh cho AI Agent

```bash
# 1. Thống kê tổng quan toàn hệ thống (số bài, số từ, phân bổ theo lớp/môn/tag)
curl -s "https://www.nhatedu.com/api/vocab-index?mode=stats"

# 2. Danh sách sơ bộ toàn bộ các bài của Lớp 10 (kèm wordCount, groupTitles, sampleWords)
curl -s "https://www.nhatedu.com/api/vocab-index?mode=overview&grade=10"

# 3. Xem danh sách từ vựng khái quát (word, def, pos) của 1 unit cụ thể
curl -s "https://www.nhatedu.com/api/vocab-index?mode=words&id=english-10-word-unit-1"

# 4. Tìm xem từ "environment" đang nằm ở những unit nào
curl -s "https://www.nhatedu.com/api/vocab-index?word=environment"

# 5. Xem cấu trúc nhóm + từ vựng khái quát của 2 unit
curl -s "https://www.nhatedu.com/api/vocab-index?mode=groups&ids=english-10-word-unit-1,english-10-word-unit-2"
```

---

## 5. Cơ chế Pre-computed Summary (`vocabSummary`) & Backfill

Để giảm tối đa băng thông đọc từ Firestore (tránh phải đọc trường `words` nặng mỗi khi cache hết hạn):

- Mỗi khi tạo/sửa bài từ vựng qua Admin UI (`flashcardService.js`) hoặc `POST /api/admin-import`, hệ thống tự động tính và lưu kèm `wordCount`, `groupCount`, và `vocabSummary` trực tiếp trên document trong Firestore.
- `GET /api/vocab-index` ưu tiên đọc chỉ các trường nhẹ bằng Firestore `.select(...)` (không tải `words` / `questions`). Với các document cũ chưa có `vocabSummary`, API tự động fallback tính toán on-the-fly nên luôn hoạt động chính xác.
- Để cập nhật sẵn `vocabSummary` cho toàn bộ các bài cũ trong Firestore (chỉ cần chạy 1 lần sau khi deploy):

```bash
curl -X POST "https://www.nhatedu.com/api/admin-import" \
  -H "Authorization: Bearer $ADMIN_IMPORT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"collection":"flashcards","action":"rebuild_vocab_summary"}'
```

- Ngoài ra, `/api/admin-import` cũng hỗ trợ `action: "get"` để lấy trực tiếp 1–50 document theo `ids` mà không cần quét toàn bộ collection:

```bash
curl -X POST "https://www.nhatedu.com/api/admin-import" \
  -H "Authorization: Bearer $ADMIN_IMPORT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"collection":"flashcards","action":"get","ids":["english-10-word-unit-1"]}'
```
