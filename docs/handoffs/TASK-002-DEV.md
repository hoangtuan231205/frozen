# Báo cáo Developer — TASK-002 (Cảnh trong nhà: cửa kính, tuyết rơi, hà hơi & vẽ xóa sương)

## Vòng 2 — Sửa lỗi nét chéo khi resize/xoay màn hình giữa thao tác vẽ (Chờ Codex Review)

- **Chế độ:** `DEV_REVIEW` | **Trạng thái:** `Review` *(giữ nguyên `Review`, chờ Codex review & Project Owner phê duyệt)*
- **Thời gian:** `2026-12-29 10:38` | **Nhánh:** `feat/task-002-indoor-window-fog`
- **Tham chiếu Review vòng 1:** [TASK-002-REVIEW.md](./TASK-002-REVIEW.md)
- **BASE SHA (đã xác minh bằng `git rev-parse e7cc1a7`):** `e7cc1a7c72a2192172a960e56529a4266cdecc00` (`e7cc1a7`)
- **HEAD vòng 1:** `c6be4c41bc7c920fc92a827716beaf4dcbd7ffe5` (`c6be4c4`)
- **HEAD vòng 2 (commit sửa code + regression test):** `688b410c822c8c3fafa886adc86626b978fb5e96` (`688b410`)
- **Diff kiểm tra:** `git diff c6be4c4..688b410` (hoặc toàn bộ `TASK-002`: `git diff e7cc1a7..688b410`)
- **Cập nhật `Locked Scope`:** Đã cập nhật `TASKS.md` bổ sung `package.json` và `src/scenes/indoorFog.test.ts` vào `Locked Scope` của `TASK-002` theo phê duyệt của Project Owner (0 dependency mới). Không sửa HUD `TASK-001` (`src/hudButton.ts`, `src/hudButton.test.ts`).

### 1. Giải pháp sửa lỗi nét chéo khi resize/xoay giữa nét
- `src/scenes/indoor.ts`: Bổ sung `resetStrokeSegment()` đặt `lastDrawX = null; lastDrawY = null;` mà **giữ nguyên** `activePointerId` và toàn bộ dữ liệu sương/nét vẽ đã lưu trong `IndoorFogGrid` (tọa độ chuẩn hóa `[0,1]×[0,1]`).
- `src/engine/app.ts`: Trong `Engine.resize(cssWidth, cssHeight, dpr)`, khi `cssWidth` hoặc `cssHeight` thay đổi thì gọi `this.indoor.resetStrokeSegment()`. Nhờ vậy, khi pointer vẫn đang giữ và gửi `pointermove` trên viewport mới, không tạo đoạn nối chéo từ tọa độ CSS cũ sang mới và người dùng tiếp tục vẽ bình thường.
- `src/scenes/indoorFog.test.ts`: Bổ sung regression test cho cả 3 kịch bản chưa thả pointer (`desktop 1280×720 → 720×960`, `mobile 390×844 → 844×390`, `mobile 844×390 → 390×844`): xác minh không cắt sương ở điểm giữa đoạn chéo, giữ nguyên nét trước đó tại `(30%, 30%)`, và kéo tiếp tới `(60%, 60%)` vẫn vẽ bình thường.

### 2. Bằng chứng kiểm thử vòng 2 (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`app.test.ts`, `hudButton.test.ts`, `indoorFog.test.ts`) | **PASS** | **17/17 pass**, 0 fail (`380ms`), gồm regression test mới cho desktop resize & mobile dọc↔ngang giữa nét. |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `221ms` (`dist/assets/index-*.js` 17.38 kB / gzip 5.88 kB). |
| Edge headless CDP — `1280×720 → 720×960` giữa nét (chuột) | **PASS** | Kênh đỏ trung bình 6×6 px tại giữa đoạn nối cũ–mới: `161 → 161` (không còn nét chéo; trước đây `162 → 37`), nét tại `(30%, 30%)` còn `45`, `0` console error. |
| Edge headless CDP — `390×844 → 844×390` giữa nét (DPR 3, touch) | **PASS** | Kênh đỏ giữa đoạn: `165 → 165` (trước đây `167 → 42`), nét tại `(30%, 30%)` còn `35`, kéo tiếp tới `(45%, 45%)` xóa sương còn `39`, `0` console error. |
| Edge headless CDP — `844×390 → 390×844` giữa nét (DPR 3, touch) | **PASS** | Kênh đỏ giữa đoạn: `156 → 156` (trước đây `157 → 36`), nét tại `(30%, 30%)` còn `35`, kéo tiếp tới `(45%, 45%)` xóa sương còn `40`, `0` console error. |
| Thiết bị cảm ứng vật lý (iOS/Android thật, xoay bằng cảm biến) | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới xác minh trên Edge headless CDP. |

---

## Lịch sử Vòng 1 — TASK-002

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-29 10:15` | **Trạng thái bàn giao:** `Review` *(dừng chỉnh sửa code, chờ Codex review & Project Owner phê duyệt)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-002-indoor-window-fog`
  - **BASE SHA (đã đính chính theo `git rev-parse e7cc1a7`):** `e7cc1a7c72a2192172a960e56529a4266cdecc00` (`e7cc1a7`)
  - **HEAD SHA (code commit):** `c6be4c41bc7c920fc92a827716beaf4dcbd7ffe5` (`c6be4c4`)
  - **Diff kiểm tra:** `git diff e7cc1a7..c6be4c4`
- **Phạm vi (`Locked Scope`):**
  - `src/scenes/indoorFog.ts`, `src/scenes/indoorFog.test.ts`, `src/scenes/indoor.ts`
  - `src/engine/app.ts`, `src/main.ts`, `index.html`, `src/styles.css`, `package.json`, `TASKS.md`
  - `docs/handoffs/TASK-002-DEV.md`
  - *(Không chỉnh sửa `src/hudButton.ts`, `src/hudButton.test.ts`, `src/scenes/outdoor.ts`, hay bất kỳ file review nào của `TASK-001`.)*

---

## 1. Ghi nhận đóng có điều kiện `TASK-001`
- Đã cập nhật `TASKS.md` đánh dấu `TASK-001` là **`Done (có điều kiện)`** tại `e9d5944` theo quyết định của Project Owner, bảo toàn nguyên trạng hai tồn đọng trong [TASK-001-REVIEW-R3.md](./TASK-001-REVIEW-R3.md):
  1. `FAIL có điều kiện` ở fallback mô phỏng thiếu `pointerType` tại `src/hudButton.ts:106-112` khi gửi `MouseEvent('click', { detail: 1 })` độc lập không có `pointerdown` sau touch không sinh click.
  2. `NOT VERIFIED` trên thiết bị cảm ứng vật lý iOS/Android thật và trình duyệt vốn thiếu `pointerType` trên `click`.

---

## 2. Danh sách file thay đổi & Tóm tắt giải pháp (`TASK-002`)

- `src/scenes/indoorFog.ts` — Mô hình thuần TypeScript (không phụ thuộc DOM, 100% unit-testable):
  - `computeWindowGlassRect(viewport)` (`WINDOW_VIEWPORT_RATIO = 0.88`, nằm trong 85–90% khung nhìn, căn giữa cho cả dọc/ngang) và `isPointInGlass(x, y, glass)`.
  - `IndoorFogGrid` (`192 × 120` ô `Float32Array` theo tọa độ chuẩn hóa `[0, 1] × [0, 1]` của kính — giữ nguyên nét vẽ khi resize/xoay màn hình):
    - `triggerBreath()` tạo hiệu ứng sương lan tự nhiên từ tâm kính trong `0.85s` (`MAX_FOG_DENSITY = 0.92`, dày hơn ở tâm, mềm hơn ở góc).
    - `wipeSegment(...)` nội suy theo nét vẽ với cọ tròn mềm (tự hiệu chỉnh theo tỉ lệ khung hình) và **từ chối tuyệt đối mọi điểm ngoài vùng kính**.
    - `update(dt)` làm các nét đã xóa **mờ dần (tự phủ sương lại)** theo thời gian (`STROKE_REFOG_RATE = 0.08/s`).
  - `IndoorSnowfield` — 96 bông tuyết 3 lớp độ sâu rơi liên tục ngoài trời với độ lắc ngang nhẹ, dùng PRNG cố định (0 dependency ngoài).
- `src/scenes/indoor.ts` — Kết nối `IndoorSnowfield` và `IndoorFogGrid` với Canvas 2D:
  - Clip chặt toàn bộ bầu trời, tuyết rơi và lớp sương vào hình chữ nhật mặt kính (`ctx.save() → rect → clip() → restore()`), viền khung cửa và bệ cửa nằm ngoài vùng kính.
  - Render lớp sương qua offscreen `<canvas>` (`192 × 120`, chỉ `putImageData` khi `fog.isDirty`) phóng mịn bằng `imageSmoothingEnabled = true`.
  - Xử lý `onPointerDown`/`onPointerMove`/`onPointerUp`/`onPointerCancel` cho chuột, cảm ứng và bút (`touch` cọ rộng hơn nhẹ); ngắt đoạn nét khi con trỏ rời khỏi vùng kính.
- `src/engine/app.ts`, `index.html`, `src/styles.css`, `src/main.ts` — Thêm `engine.triggerIndoorBreath()` (chỉ hoạt động khi đang ở cảnh `indoor`) và nút HUD tối giản **Hà hơi** (`#indoor-hud` / `#breath-btn`, tự ẩn khi chuyển sang `outdoor`, tái sử dụng `createHudButtonController` nguyên trạng không sửa `src/hudButton.ts`).
- `src/scenes/indoorFog.test.ts`, `package.json` — Thêm 5 unit test cho khung kính 85–90%, hiệu ứng hà hơi, vẽ xóa sương trong kính, chặn vẽ ngoài kính, nét mờ dần, tuyết rơi và `Engine.triggerIndoorBreath()`.

---

## 3. Bằng chứng kiểm thử thực tế (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`app.test.ts`, `hudButton.test.ts`, `indoorFog.test.ts`) | **PASS** | **16/16 pass**, 0 fail (`294ms`): 5 engine + 6 HUD + 5 indoor fog/snow. |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `167ms` (`dist/assets/index-*.js` 17.19 kB / gzip 5.84 kB). |
| Desktop chuột `1280×720` (`vite preview` + Edge headless CDP) | **PASS** | Trước hà hơi: `glassCenter=[37,58,94]`, `wallCorner=[37,35,43]`, `indoorHudHidden=false`. Sau click **Hà hơi** (+1s): `glassCenter=[189,202,218]`, `wallCorner=[37,35,43]`. Kéo ngoài kính `(10,10→40,10)`: không đổi pixel tường/kính. Kéo trong kính `(560,360→720,360)`: `glassCenter=[42,62,97]` (xóa sương), `glassUpperLeft=[157,169,187]` (vẫn có sương). Sau 2.5s: `glassCenter=[71,91,123]` (nét mờ dần). Sang `Outdoor`: `inOutdoorHudHidden=true`. `consoleErrors=[]`, `exceptions=[]`. |
| Mobile cảm ứng `390×844` dọc & `844×390` ngang (DPR 3, Edge headless CDP) | **PASS** | Chạm **Hà hơi**: `glassCenter=[189,202,218]`. Kéo ngón tay trong kính: `glassCenter=[42,62,97]`, `wallCorner=[37,35,43]` không đổi ở cả 2 hướng. `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý iOS / Android thật | **NOT VERIFIED** | Môi trường không có thiết bị thật kết nối; mới kiểm thử qua Edge headless CDP touch emulation. |

---

## 4. Điểm lưu ý & Chặn nghiệm thu
- `TASK-003` → `TASK-006` giữ nguyên trạng thái `Todo`.
- Dừng ở trạng thái **`Review`** trên nhánh `feat/task-002-indoor-window-fog` chờ Codex review và Project Owner phê duyệt.
