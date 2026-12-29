# Báo cáo Developer — TASK-003 (Cảnh ngoài trời: gom tuyết thành quả cầu, dấu vết & kéo thả quả cầu)

## Vòng 2 — Sửa 2 lỗi tính quãng đường sát mép & bất biến theo chia bước (Chờ Codex Review)

- **Chế độ:** `DEV_REVIEW` | **Trạng thái:** `Review` *(giữ nguyên `Review`, chờ Codex review & Project Owner phê duyệt)*
- **Thời gian:** `2026-12-29 11:20` | **Nhánh:** `feat/task-003-outdoor-snowball`
- **Tham chiếu Review vòng 1:** [TASK-003-REVIEW.md](./TASK-003-REVIEW.md)
- **BASE SHA (vòng 1 bị FAIL):** `76cf543ac45cbc43f69c2e83d40d09482af512be` (`76cf543`) *(baseline toàn task: `161706eedd3d8071c4e81457bf55dc33248c1318`)*
- **HEAD SHA (vòng 2 — code + regression test):** `59299f71452f7bc1c20d25ef0aba59c3944813ff` (`59299f7`)
- **Diff kiểm tra:** `git diff 76cf543..59299f7` (chỉ sửa `src/scenes/snowBall.ts` và `src/scenes/snowBall.test.ts`; giữ nguyên kéo thả, `pointercancel`, lưu trạng thái, giới hạn 24 quả và chưa làm `TASK-004`).

### 1. Xử lý đúng 2 lỗi FAIL tại `76cf543`
1. **Tách tọa độ con trỏ khỏi tọa độ tâm quả cầu đã clamp (`src/scenes/snowBall.ts`):**
   - Dùng `clampPointerToSnowfield(point.x, point.y, bounds)` (chỉ giới hạn trong `[0..width] × [topY..bottomY]` cố định, không phụ thuộc bán kính) để lưu `lastPtrX`/`lastPtrY` và tính `deltaDist`.
   - Khi đứng yên sát biên (`x = 0` hoặc `x < 0`), `deltaDist === 0` → không có quãng đường ảo, không tăng bán kính; di chuyển `1px` tại `x = 1` có `traveledPx = 1 < 8` → không sinh quả cầu.
   - Tọa độ đặt tâm quả cầu (`ball.nx`, `ball.ny`) vẫn được clamp tách biệt theo bán kính qua `clampToSnowfieldNorm(...)`.
2. **Quãng đường tích lũy bất biến trước/sau ngưỡng tạo quả (`src/scenes/snowBall.ts`):**
   - Tính phần tăng trưởng hiệu dụng cho mỗi bước bằng:
     `effectiveDeltaPx = Math.max(0, roll.traveledPx - MIN_ROLL_ACTIVATION_PX) - Math.max(0, prevTraveled - MIN_ROLL_ACTIVATION_PX)`.
   - Mọi cách chia cùng một đường lăn (`1×100px`, `20×5px`, v.v.) đều cộng đúng tổng `92px` sau ngưỡng `8px` và cho đúng cùng một bán kính.
   - Neo `lastTrackX`/`lastTrackY` từ vị trí bắt đầu bước tạo quả và vị trí tái neo sau `onViewportResize()` để rãnh tuyết liền mạch mà không tạo rãnh chéo sau resize.

### 2. Bằng chứng kiểm thử vòng 2 (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`app`, `hudButton`, `indoorFog`, `snowBall`) | **PASS** | **24/24 pass**, 0 fail (`319ms`), gồm 2 suite regression mới: đứng yên/1px sát biên ở 3 viewport, và so sánh `1×100px` với `20×5px` ở giữa bãi, sát biên (`x=1`, `y=h-2`) và sau resize (`390×844 → 844×390`). |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `198ms` (`dist/assets/index-*.js` 24.28 kB / gzip 8.02 kB). |
| **Lỗi 1a — Nhấn `x=1, y≈76%` di xuống `1px`** (Edge headless CDP, 3 viewport) | **PASS** | Desktop `1280×720`: `[]`; Mobile dọc `390×844` (DPR 3): `[]`; Mobile ngang `844×390` (DPR 3): `[]` (0 quả sinh ra). |
| **Lỗi 1b — Lăn `x=100→0` tại `y=648` rồi gửi 5 move tại `(0,648)`** (Desktop) | **PASS** | Bán kính bóng đổ trước → sau 5 move đứng yên: **`28.72 → 28.72`** (0 tăng ảo). |
| **Lỗi 2 — Cùng đường `x=100→200` (`y≈75%`): `1×100px` vs `20×5px`** (3 viewport) | **PASS** | Desktop: **`28.72` vs `28.72`**; Mobile dọc: **`21.46` vs `21.46`**; Mobile ngang: **`21.46` vs `21.46`**; `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý iOS / Android thật | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới kiểm thử trên Edge headless CDP. |

---

## Lịch sử Vòng 1 — TASK-003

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
