# Snowy Little World

Ứng dụng web tương tác mùa đông (*Interactive Winter Sandbox*) chạy hoàn toàn phía trình duyệt (**Frontend only** — không backend, không database, không đăng nhập).

- **Stack:** TypeScript (`strict`) + Vite + HTML/CSS + Canvas 2D (0 runtime dependencies; chỉ dùng `vite` và `typescript` ở `devDependencies`).
- **Trạng thái MVP:** Hoàn thành toàn bộ `TASK-001` → `TASK-006` ở mức **`Done (có điều kiện)`** (xem [TASKS.md](./TASKS.md) và mục **Giới hạn còn lại (`NOT VERIFIED`)** bên dưới).

---

## 1. Tính năng hiện có

- **Hai cảnh full-screen (`100vw × 100dvh`), chuyển cảnh mượt không reload trang:**
  - **Trong nhà (`Indoor`):** Khung cửa kính chiếm 88% khung nhìn với tường gỗ ánh vàng ấm, cảnh tuyết rơi đa lớp có gió lạnh xanh phía ngoài, nút **Hà hơi** phủ sương mờ lên kính, rê chuột/ngón tay/bút để xóa sương thành nét vẽ mượt (chỉ cho phép vẽ trong vùng kính, nét tự mờ dần theo thời gian).
  - **Ngoài trời (`Outdoor`):** Bãi tuyết tương tác với tuyết rơi đa lớp có gió nhẹ:
    - **Tuyết:** Giữ và di chuyển để gom tuyết thành quả cầu tăng kích thước theo quãng đường thực tế, để lại rãnh nén tuyết, kéo thả quả cầu (kể cả nâng qua đường chân trời để ghép tầng 3), xếp người tuyết 2 hoặc 3 tầng tự căn tâm (`top <= below`, xếp sai kích thước hoặc lệch tâm gây sụp kèm rơi + bụi tuyết, bảo toàn toàn bộ quả, chặn tạo thêm ở giới hạn 24 quả).
    - **Khuôn vịt:** Đặt xuống bãi tuyết kèm hoạt ảnh nén & nhấc khuôn để lại vịt tuyết (tối đa 16 vịt).
    - **Phụ kiện:** Trang trí người tuyết với 6 món (`Mắt`, `Cà rốt`, `Nút`, `Khăn`, `Mũ`, `Cành tay`), bám đúng vị trí khi resize/xoay màn hình.
    - **Xóa & Hoàn tác (Undo):** Xóa từng đối tượng (giải phóng ngay giới hạn 24 quả) và Undo theo snapshot bảo toàn cả quả đang rơi.
- **Bảo toàn trạng thái & tối ưu:** Giữ nguyên trạng thái 2 cảnh khi chuyển qua lại và khi xoay dọc/ngang; tạm dừng vòng lặp khi tab ẩn (`visibilitychange`); giới hạn particle và ngân sách điểm ảnh DPR.

---

## 2. Yêu cầu môi trường & Cách chạy dự án

- **Yêu cầu:** Node.js `>= 22.6` (đã kiểm thử trên Node `v24.16.0` và npm `11.13.0`).

```bash
# 1. Cài đặt devDependencies (vite, typescript)
npm install

# 2. Chạy server phát triển (mở địa chỉ hiển thị trên terminal, mặc định cổng 5173)
npm run dev

# 3. Kiểm tra kiểu TypeScript
npm run typecheck

# 4. Chạy toàn bộ unit & regression test (40/40 test thuần node:test)
npm test

# 5. Build bản production ra thư mục dist/
npm run build

# 6. Xem trước bản build production cục bộ (mặc định http://127.0.0.1:4173)
npm run preview
```

---

## 3. Giới hạn & Hạng mục còn `NOT VERIFIED`

Toàn bộ `TASK-001` → `TASK-006` đã được kiểm thử tự động (`40/40` unit test) và kiểm thử runtime trên **Edge headless CDP** (chuột desktop `1280×720`, touch giả lập dọc `390×844` và ngang `844×390` / `915×440`). Các hạng mục sau vẫn ở trạng thái **`NOT VERIFIED`** hoặc **`FAIL có điều kiện`** và cần xác minh trước khi phát hành chính thức:

1. **Thiết bị cảm ứng vật lý iOS / Android thật (`NOT VERIFIED` — toàn bộ `TASK-001` → `TASK-006`):**
   - Chưa kiểm thử cảm ứng vật lý (độ trễ chạm, kéo chậm sát mép, chạm HUD sau kéo), xoay màn hình bằng cảm biến, thanh địa chỉ Safari iOS / Chrome Android, và FPS/nhiệt độ/tải kéo dài trên điện thoại thật.
2. **Fallback `click` thiếu `pointerType` (`FAIL có điều kiện` từ `TASK-001-REVIEW-R3.md`):**
   - Tại `src/hudButton.ts:106-112`, nếu trình duyệt cũ không cung cấp `pointerType` trên `click` và phát sự kiện `MouseEvent('click', { detail: 1 })` độc lập không kèm `pointerdown` sau một lần chạm không sinh `click`, lần click đó có thể bị bỏ qua một lần. Chưa xác minh trên trình duyệt legacy thật.
3. **Đổi DPR độc lập trên màn hình thật & sự kiện ẩn tab tự nhiên (`NOT VERIFIED`):**
   - Khi chỉ đổi DPR mà không đổi kích thước CSS trên CDP giả lập, `matchMedia` không tự phát `change`; hành vi đổi màn hình Retina/non-Retina thật chưa được xác minh.
   - Đã kiểm thử tạm dừng khi chuyển tab Edge có cửa sổ và mô phỏng `visibilitychange`, nhưng đường phát sự kiện tự nhiên trên trình duyệt di động khi khóa màn hình/chuyển app chưa được xác minh.
4. **Kiểm thử độ bền dài hạn (`NOT VERIFIED`):**
   - Chưa đo rò rỉ bộ nhớ, listener hoặc hiệu năng trên phiên chơi kéo dài nhiều phút.
5. **Đối chiếu ảnh concept gốc Snowy Little World (`NOT VERIFIED`):**
   - Chưa có bộ ảnh concept gốc của Snowy Little World lưu trong `docs/` để đối chiếu pixel-by-pixel về bảng màu và tỉ lệ khung hình.

---

## 4. Tài liệu tham chiếu

- Quy tắc dự án: [AGENTS.md](./AGENTS.md)
- Kế hoạch & trạng thái các task: [TASKS.md](./TASKS.md)
- Kiến trúc kỹ thuật: [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- Báo cáo bàn giao & review từng task: `docs/handoffs/TASK-001-DEV.md` → `docs/handoffs/TASK-006-DEV.md`
