# Báo cáo Developer — TASK-003 (Cảnh ngoài trời: gom tuyết thành quả cầu, dấu vết & kéo thả quả cầu)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-29 10:48` | **Trạng thái bàn giao:** `Review` *(dừng chỉnh sửa code, chờ Codex review & Project Owner phê duyệt)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-003-outdoor-snowball`
  - **BASE SHA (`git rev-parse 161706e`):** `161706eedd3d8071c4e81457bf55dc33248c1318` (`161706e`)
  - **HEAD SHA (code commit):** `76cf543ac45cbc43f69c2e83d40d09482af512be` (`76cf543`)
  - **Diff kiểm tra:** `git diff 161706e..76cf543`
- **Phạm vi (`Locked Scope`):**
  - `src/scenes/snowBall.ts`, `src/scenes/snowBall.test.ts`, `src/scenes/outdoor.ts`
  - `src/engine/app.ts`, `package.json` *(chạy test, 0 dependency mới)*
  - `TASKS.md`, `docs/handoffs/TASK-003-DEV.md`
  - *(Không sửa HUD `TASK-001`, không sửa `IndoorScene`, chưa triển khai xếp người tuyết `TASK-004`.)*

---

## 1. Ghi nhận đóng có điều kiện `TASK-002`
- Đã cập nhật `TASKS.md` đánh dấu `TASK-002` là **`Done (có điều kiện)`** tại `688b410` theo phê duyệt chức năng của Project Owner; giữ nguyên ghi nhận `NOT VERIFIED` đối với kiểm thử điện thoại thật iOS/Android và đối chiếu hình ảnh thiết kế Snowy Little World.

---

## 2. Danh sách file thay đổi & Tóm tắt giải pháp (`TASK-003`)

- `src/scenes/snowBall.ts` — Mô hình thuần TypeScript (0 DOM, tọa độ chuẩn hóa tương thích resize & xoay dọc/ngang):
  - `computeSnowfieldBounds(viewport)`: vùng bãi tuyết tương tác từ `58%` đến `100%` chiều cao khung nhìn (`isPointInSnowfield`). Nhấn ở vùng bầu trời không tạo quả cầu.
  - **Gom tuyết theo quãng đường thực tế:** Giữ yên con trỏ (`deltaDist < 0.5px`) hoặc chưa đạt ngưỡng `MIN_ROLL_ACTIVATION_PX = 8px` **không** tạo và **không** làm lớn quả cầu. Khi di chuyển trên bãi tuyết, bán kính quả cầu tăng tỉ lệ theo quãng đường thực tế (`GROWTH_PER_NORM_DIST = 0.14`, giới hạn `MIN_RADIUS_NORM..MAX_RADIUS_NORM` và `10..68 CSS px`), đồng thời quay góc lăn (`rollAngle`), ghi lại rãnh nén tuyết (`tracks`, rộng tỉ lệ theo quả cầu, tối đa `600` đoạn) và sinh bụi tuyết nhẹ (`puffs`) khi đang lăn.
  - **Thả & Kéo thả quả cầu đã tạo:** Khi `pointerup`, giữ nguyên quả cầu tại vị trí thả (tối đa `24` quả). Khi `pointerdown` chạm trúng quả cầu hiện có (hit padding `+10px` cho `touch`, `+4px` cho `mouse`), đưa quả cầu lên trên cùng và kéo mượt theo con trỏ (giữ offset ban đầu) mà **không** tăng kích thước và **không** vẽ thêm rãnh gom tuyết.
  - **`pointercancel` & `onViewportResize()`:** `pointercancel` hủy sạch lượt lăn dở hoặc khôi phục vị trí gốc của quả cầu đang kéo; `onViewportResize()` tái neo tọa độ để tránh nhảy quãng đường ảo khi xoay màn hình giữa thao tác.
- `src/scenes/outdoor.ts` — Vẽ rãnh nén tuyết mềm (hai lớp bóng mờ + tuyết nén), bóng tiếp đất, quả cầu 3D ánh sáng mùa đông kèm hạt xoay theo `rollAngle`, viền nổi nhẹ khi đang lăn/kéo và bụi tuyết lăn `puffs`. Toàn bộ trạng thái nằm trong `OutdoorScene.world` nên được giữ nguyên khi chuyển `Outdoor ↔ Indoor`.
- `src/engine/app.ts` — Gọi `this.outdoor.onViewportResize()` trong `Engine.resize()` khi kích thước CSS thay đổi.
- `src/scenes/snowBall.test.ts`, `package.json` — Thêm 5 unit test: giữ yên không lớn/nhấn trời không tạo, lăn gom tuyết tăng kích thước & để lại rãnh & giữ khi thả, chọn & kéo quả cầu không tăng kích thước/không tạo rãnh, `pointercancel`, và resize/xoay giữa thao tác + bảo toàn trạng thái khi chuyển cảnh.

---

## 3. Bằng chứng kiểm thử thực tế (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`app`, `hudButton`, `indoorFog`, `snowBall`) | **PASS** | **22/22 pass**, 0 fail (`385ms`): 5 engine + 6 HUD + 6 indoor + 5 outdoor snowball. |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `182ms` (`dist/assets/index-*.js` 23.91 kB / gzip 7.93 kB). |
| Desktop chuột `1280×720` (`vite preview` + Edge headless CDP) | **PASS** | Tuyết sạch `[238,245,252]`; giữ yên `[237,244,251]` (không tạo quả cầu); lăn tạo rãnh `[196,216,236]` và quả cầu `[250,252,254]`; kéo quả cầu tới vị trí mới `[251,253,255]`; chuyển `Outdoor → Indoor → Outdoor` giữ nguyên rãnh `[196,216,236]` và quả cầu `[251,253,255]`; `consoleErrors=[]`, `exceptions=[]`. |
| Mobile cảm ứng `390×844` dọc & `844×390` ngang (DPR 3, Edge headless CDP) | **PASS** | Giữ yên không tạo quả cầu (`[237,244,251]`); lăn gom tuyết để lại rãnh `[196,216,236]` và quả cầu `[255,255,255]` / `[252,253,254]`; kéo thả & chuyển cảnh bảo toàn nguyên trạng ở cả 2 hướng; `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý iOS / Android thật | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới kiểm thử qua Edge headless CDP touch emulation. |

---

## 4. Điểm lưu ý & Chặn nghiệm thu
- `TASK-004` (xếp người tuyết 2–3 tầng, sụp đổ bụi tuyết), `TASK-005` và `TASK-006` giữ nguyên trạng thái `Todo`.
- Dừng ở trạng thái **`Review`** trên nhánh `feat/task-003-outdoor-snowball` chờ Codex review và Project Owner phê duyệt.
