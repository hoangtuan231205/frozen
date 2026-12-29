# Báo cáo Developer — TASK-001 & Chuyển đổi Stack sang TypeScript + Vite + Canvas 2D

## Vòng 3 — Thay cơ chế chặn click 600ms bằng phân biệt nguồn kích hoạt (Chờ Codex Review)

- **Chế độ:** `DEV_REVIEW` | **Trạng thái:** `Review` *(giữ nguyên `Review`, KHÔNG tự chuyển `Done`)*
- **Thời gian:** `2026-12-29 09:55` | **Nhánh:** `feat/migrate-ts-vite`
- **Tham chiếu Review vòng 2:** [TASK-001-REVIEW-R2.md](./TASK-001-REVIEW-R2.md)
- **BASE SHA (HEAD vòng 2 bị FAIL):** `c5df550ab27d1ed04967394e9a37af6a7625008b` (`c5df550`)
- **HEAD SHA (commit sửa code + regression test):** `e9d5944c72b64d704d8bdb6b75a2a01210d5a566` (`e9d5944`)
- **Diff kiểm tra:** `git diff c5df550..e9d5944` (`src/hudButton.ts`, `src/hudButton.test.ts`, `src/main.ts`, `package.json`)

### 1. Xử lý đúng 2 lỗi FAIL tại `c5df550`
- **Loại bỏ hoàn toàn cửa sổ thời gian `600ms` (`TOUCH_CLICK_DEDUPE_MS` / `suppressClickUntil`):**
  - Tách bộ điều khiển trạng thái tối giản cho nút HUD tại `src/hudButton.ts` (`createHudButtonController`), dùng trong `src/main.ts`.
  - Theo dõi `pressedTouchPointerId` trên `pointerdown` của `touch`/`pen` (`isPrimary`); xóa `settledTouchPointerId` khi bắt đầu thao tác chuột (`mouse`) hoặc lần chạm mới.
  - Trên `pointerup` của `touch`/`pen` (cả nhánh thả trong nút **lẫn** nhánh thả ngoài mép nút bị từ chối) và `pointercancel`, ghi `settledTouchPointerId = event.pointerId`.
  - Trên `click`: chỉ bỏ qua `click` tương thích có nguồn `touch`/`pen` khớp `settledTouchPointerId` (hoặc fallback trình duyệt cũ không có `pointerType` nhưng `detail > 0`). **Không bao giờ** chặn `click` từ chuột (`pointerType === "mouse"`), bàn phím (`Enter`/`Space`, `pointerType === ""`, `detail === 0`) hay lần chạm độc lập mới.

### 2. Bằng chứng kiểm thử (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`node --test src/engine/app.test.ts src/hudButton.test.ts`) | **PASS** | **11/11 pass**, 0 fail (`211ms`): 5 test engine + 6 regression test HUD (touch sau kéo không có click, touch có click tương thích, touch → mouse/Enter/Space ngay lập tức, thả ngoài mép nút có click tương thích, `pointercancel`, chạm liên tục). |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `171ms` (`dist/assets/index-*.js` 10.47 kB / gzip 3.51 kB). |
| **Lỗi 1 — Touch sau kéo → phím `1` → Chuột / `Enter` / `Space` ngay lập tức** (`390×844` & `844×390`, DPR 3) | **PASS** | Edge headless CDP: cả 3 thao tác (Chuột, `Enter`, `Space`) ở cả 2 hướng đều chuyển sang `Outdoor` ngay lập tức (`switches: ["outdoor","indoor","outdoor"]`). |
| **Lỗi 2 — Thả ngón tay ngoài mép nút (`top + 2 → top - 3`)** (`390×844` & `844×390`, DPR 3) | **PASS** | Edge headless CDP: giữ nguyên `Indoor` (`indoor="true"`, `outdoor="false"`, `switches: []`) dù trình duyệt sinh `click` tương thích. |
| Touch có click tương thích, `pointercancel`, chạm liên tục sau kéo (`390×844` & `844×390`, DPR 3) | **PASS** | Chạm bình thường chỉ 1 cập nhật (`["outdoor"]`); `touchCancel` giữ nguyên cảnh; kéo canvas + chạm liên tiếp 4 lần ghi đủ `["outdoor","indoor","outdoor","indoor","outdoor"]`; `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng & thiết bị lai vật lý (iOS / Android thật) | **NOT VERIFIED** | Chưa có thiết bị vật lý kết nối trong môi trường; mới xác minh trên Edge headless CDP. |

---

## Vòng 2 — Xác minh & Sửa lỗi chạm HUD sau kéo canvas trên mobile (Lịch sử)

- **Chế độ:** `DEV_REVIEW` | **Trạng thái:** `Review` *(giữ nguyên `Review`, KHÔNG tự chuyển `Done`)*
- **Thời gian:** `2026-12-29 09:35` | **Nhánh:** `feat/migrate-ts-vite`
- **Tham chiếu Review vòng 1:** [TASK-001-MIGRATION-REVIEW.md](./TASK-001-MIGRATION-REVIEW.md)
- **BASE SHA (trước bản sửa này):** `af15a5dbad8cf90936d387404f9d368c8be59794` (`af15a5d`)
- **HEAD SHA (commit sửa code):** `c5df550ab27d1ed04967394e9a37af6a7625008b` (`c5df550`)
- **Diff kiểm tra:** `git diff af15a5d..c5df550` (chỉ sửa duy nhất `src/main.ts`, +46/-1 dòng)

### 1. Chẩn đoán nguyên nhân gốc (Trước khi sửa)
- Đã tái hiện 100% chuỗi `Outdoor → 500ms → kéo canvas (150,200 → 200,200) → chạm ngay Indoor` bằng Edge headless + CDP `Input.dispatchTouchEvent` trên cả `390×844` và `844×390` (DPR 3), ghi log toàn bộ sự kiện `touch*`, `pointer*`, `capture`, `click`.
- **Bằng chứng log sự kiện:**
  - `canvas` nhận đủ `pointerdown → touchstart → gotpointercapture → pointermove → touchmove → pointerup → lostpointercapture → touchend` (`defaultPrevented: false`). Pointer capture được nhả sạch trước khi chạm `Indoor`.
  - Nút `Indoor` ngay sau kéo nhận đủ `pointerdown → touchstart → pointerup → touchend` (`defaultPrevented: false`), **nhưng trình duyệt không phát sự kiện tổng hợp `click`** (do cơ chế triệt synthetic `click` sau thao tác vuốt nhanh trên touch gesture pipeline, trong khi `src/main.ts` trước đó chỉ nghe `click` cho nút HUD).

### 2. Giải pháp tối thiểu (`src/main.ts`)
- Với `touch` và `pen` (`event.pointerType !== "mouse"` và `event.isPrimary`):
  - Lưu `pressedPointerId` trên `pointerdown` của đúng nút đó; xóa trên `pointercancel`.
  - Trên `pointerup`, nếu khớp `pressedPointerId` và tọa độ `(clientX, clientY)` vẫn nằm trong `btn.getBoundingClientRect()` (trượt ngón tay ra ngoài sẽ hủy), kích hoạt `switchScene(target)` ngay và đặt cửa sổ chống trùng `suppressClickUntil = performance.now() + 600` (riêng từng nút).
- Trên `click`: nếu đang trong cửa sổ `suppressClickUntil` thì tiêu thụ cờ (`suppressClickUntil = 0`) và bỏ qua để **tránh kích hoạt kép**; mọi thao tác chuột (`mouse`), bàn phím (`Enter`/`Space`/`1`/`2`) hoặc synthetic `.click()` tiếp tục chạy qua `click` như cũ.

### 3. Kết quả kiểm thử sau sửa (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`node --test src/engine/app.test.ts`) | **PASS** | **5/5 pass**, 0 fail (`220ms`). |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `188ms` (`dist/assets/index-*.js` 10.03 kB / gzip 3.39 kB). |
| Mobile dọc `390×844` (DPR 3) — `Outdoor → kéo canvas → Indoor ngay` | **PASS** | Edge headless CDP `Input.dispatchTouchEvent`: `indoorPressed="true"`, `outdoorPressed="false"`, `pixel00=[37,35,43,255]`, `hudSwitches=["outdoor","indoor"]` (không kích hoạt kép), `tokenIntact=true`. |
| Mobile ngang `844×390` (DPR 3) — `Outdoor → kéo canvas → Indoor ngay` | **PASS** | Edge headless CDP `Input.dispatchTouchEvent`: `indoorPressed="true"`, `outdoorPressed="false"`, `pixel00=[37,35,43,255]`, `hudSwitches=["outdoor","indoor"]`, `tokenIntact=true`. |
| Trượt ngón tay ra khỏi nút (`390×844` & `844×390`) | **PASS** | `touchStart` trên `Outdoor` → `touchMove` ra `(20,300)` → `touchEnd`: giữ nguyên `Indoor`, không kích hoạt nhầm. |
| Chuột desktop `1280×720` (DPR 1) | **PASS** | Edge headless CDP `Input.dispatchMouseEvent`: click `Outdoor` (`pixel00=[28,49,82,255]`) → `Indoor` (`pixel00=[37,35,43,255]`), `tokenIntact=true`, `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý (iOS / Android thật) | **NOT VERIFIED** | Môi trường không có thiết bị iPhone/Android vật lý kết nối; chỉ xác minh bằng Edge headless CDP touch emulation. |

---

## Lịch sử Vòng 1 — Chuyển đổi Stack sang TypeScript + Vite + Canvas 2D

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1 (sau chuyển đổi stack)`
- **Thời gian:** `2026-12-29 09:15` | **Trạng thái bàn giao:** `Review` *(dừng chỉnh sửa code, chờ Codex review & Project Owner phê duyệt)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/migrate-ts-vite` *(tạo nối tiếp từ `feat/task-001-rust-wasm-scaffold`, không reset/xóa lịch sử Git)*
  - **BASE SHA (trước chuyển đổi stack):** `b6bd77b183e46d79a86c6df967798bebc3bfabcb` (`b6bd77b`)
  - **HEAD SHA (code + docs commit):** `f6928c0d5d8362adb33b7f6498a5ed23803c5552` (`f6928c0`)
  - **Diff lệnh kiểm tra:** `git diff b6bd77b..f6928c0`

---

## 1. Kiểm toán Baseline trước chuyển đổi (Audit)

- **Baseline Git:** Nhánh `feat/task-001-rust-wasm-scaffold`, commit `b6bd77b`, working tree sạch.
- **Thành phần Rust/Wasm hiện hữu trước chuyển đổi:**
  - Manifest & lockfile: `Cargo.toml`, `Cargo.lock` (`wasm-bindgen = "0.2"`, `web-sys = "0.3"`).
  - Source Rust: `src/lib.rs`, `src/app.rs`, `src/scene.rs`, `src/scenes/mod.rs`, `src/scenes/indoor.rs`, `src/scenes/outdoor.rs`.
  - Lớp web gọi Wasm: `web/main.js` (import `init, { SnowyApp } from "./pkg/snowy_little_world.js"`), `web/index.html`, `web/styles.css`, và output build `web/pkg/*`, `target/*`.
- **Chức năng đang hoạt động tại baseline (cần bảo toàn 100%):**
  1. Canvas 2D full-screen + HUD tối giản (`Trong nhà` / `Ngoài trời`), không phải landing page.
  2. Game loop `requestAnimationFrame` với clamp `dt <= 0.05s`.
  3. Resize động + HiDPI DPR scaling.
  4. Quản lý đồng thời 2 scene (`IndoorScene`, `OutdoorScene`), chuyển cảnh mượt (`0.25s` fade veil) **không reload trang**.

---

## 2. Danh sách file thay đổi & File Rust/Wasm đã loại bỏ

### 2.1. File thêm mới / cập nhật (TypeScript + Vite + Canvas 2D)
- `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts` — Cấu hình tối giản chỉ dùng `vite` (`^6.2.0`) và `typescript` (`^5.8.2`), `0` runtime dependencies, TypeScript `strict: true`.
- `index.html`, `src/styles.css`, `src/main.ts` — Entry Vite full-screen (`100vw x 100dvh`), `overscroll-behavior: none`, `touch-action: none`, `viewport-fit=cover`, safe-area HUD cho iPhone/Android, vòng lặp `requestAnimationFrame` có guard (`pagehide`/`pageshow`), lắng nghe `resize`, `visualViewport.resize`, `orientationchange`, đổi DPR (`matchMedia`), và **Pointer Events thống nhất** (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `lostpointercapture`, `setPointerCapture`) cho `mouse` / `touch` / `pen`.
- `src/engine/scene.ts`, `src/engine/app.ts` — Chuyển đổi 1:1 `SceneId`, `Viewport` (clamp DPR hợp lý `[1, 2]`, phân biệt `portrait` / `landscape`), `Engine` thuần TypeScript (quản lý `dt` clamp `0.05s`, 2 scene đồng thời, cross-fade `0.25s`, theo dõi primary pointer và tự hủy pointer khi chuyển cảnh).
- `src/engine/app.test.ts` — 5 unit test thuần bằng `node:test` (0 dependency ngoài).
- `src/scenes/indoor.ts`, `src/scenes/outdoor.ts` — Chuyển đổi 1:1 đồ họa Canvas 2D của `IndoorScene` (~88% cửa kính, nền trời hoàng hôn mùa đông, chân trời tuyết, ánh kính nhẹ) và `OutdoorScene` (trời mùa đông, ánh trăng/nắng, đồi tuyết, bãi tuyết), bổ sung hook Pointer Events sẵn sàng cho `TASK-002` / `TASK-003`.
- `.gitignore`, `AGENTS.md`, `TASKS.md`, `docs/ARCHITECTURE.md` — Cập nhật hoàn toàn theo stack TypeScript + Vite + Canvas 2D, bỏ cấu hình bỏ qua của Rust/wasm-pack, thêm `dist/`.

### 2.2. File Rust/Wasm đã loại bỏ *(chỉ xóa sau khi bản TS kiểm thử pass)*
- `Cargo.toml`, `Cargo.lock`
- `src/lib.rs`, `src/app.rs`, `src/scene.rs`, `src/scenes/mod.rs`, `src/scenes/indoor.rs`, `src/scenes/outdoor.rs`
- `web/index.html`, `web/styles.css`, `web/main.js`, `web/pkg/*` (toàn bộ thư mục `web/`)
- `target/*` (thư mục build Rust cục bộ, không đụng tới môi trường hệ thống)
- **Xác minh sạch:** `Select-String` toàn bộ source & config với mẫu `wasm|cargo|SnowyApp|web/pkg` trả về **0 kết quả**. Không tồn tại implementation song song hay code chết.

---

## 3. Đối chiếu Trước / Sau & Bằng chứng kiểm thử thực tế (`Test Evidence`)

### 3.1. Typecheck, Unit Test & Build *(chạy lại sau khi xóa sạch Rust/Wasm)*
- `npm run typecheck` (`tsc --noEmit`) → **0 lỗi** (exit code 0).
- `npm test` (`node --test src/engine/app.test.ts`) → **5/5 pass, 0 fail** (`189ms`):
  - `defaults to indoor and clamps viewport and DPR` — `PASS`
  - `switches between two scenes without resetting inactive scene` — `PASS`
  - `clamps delta time and handles tab-switch spike` — `PASS`
  - `resize updates backing dimensions and orientation` — `PASS`
  - `handles unified Pointer Events (mouse/touch/pen) and cancels on scene switch` — `PASS`
- `npm run build` (`tsc --noEmit && vite build`) → **Thành công trong `197ms`** (`dist/index.html` 1.26 kB, `dist/assets/*.css` 1.72 kB, `dist/assets/*.js` 9.54 kB / gzip 3.23 kB).

### 3.2. Kiểm thử Runtime thực tế & Đối chiếu Trước/Sau (`vite preview` + Headless Chrome CDP)
| Hạng mục kiểm tra | Trước (Rust/Wasm `db8b000`) | Sau (TypeScript + Vite `f6928c0`) | Kết quả |
|---|---|---|---|
| Console errors / uncaught exceptions | 0 errors, 0 warnings | `consoleErrors: []`, `exceptions: []` | Đạt |
| Desktop `1440x900` (`dpr=1`) — Indoor | Góc `(37,35,43)`, tâm `(39,59,95)`, `1440x900` | Góc `(37,35,43)`, tâm `(40,60,96)`, `1440x900` | Tương đương |
| Chuyển cảnh `Indoor ↔ Outdoor` không reload | `tokenIntact: true`, Outdoor đáy `(239,245,252)` | `tokenIntact: true`, Outdoor tâm `(111,145,184)`, đáy `(239,245,252)` | Tương đương |
| Mobile dọc iPhone (`390x844`, `dpr=3`) | Chưa có clamp `MAX_DPR=2` / Pointer Events | `bufW=780, bufH=1688` (DPR clamp `3→2`), `hudFits: true`, `touchAction: "none"`, `touch` & `pen` `PointerEvent` sạch | Cải thiện đạt |
| Mobile ngang (`844x390`, `dpr=2`) | Chưa kiểm thử xoay ngang | `bufW=1688, bufH=780`, `tokenIntact: true` | Đạt |

---

## 4. Giới hạn còn lại & Trạng thái trung thực các Task sau

1. **Chưa triển khai tính năng `TASK-002` → `TASK-006` (đúng phạm vi, không báo PASS giả):**
   - `TASK-002` (tuyết rơi ngoài kính, hà hơi tạo sương, vẽ xóa sương trong kính): `Todo`.
   - `TASK-003` (gom tuyết tạo quả cầu, dấu vết, kéo thả): `Todo`.
   - `TASK-004` (xếp người tuyết 2–3 tầng, sụp đổ bụi tuyết): `Todo`.
   - `TASK-005` (khuôn vịt, phụ kiện, undo/xóa, giữ trạng thái đầy đủ): `Todo`.
   - `TASK-006` (parallax tuyết/gió, tối ưu hiệu năng & polish chuột/touch): `Todo`.
2. **Thiết bị thật iPhone/Android:** Đã kiểm thử bằng Chrome CDP device emulation (`390x844` DPR 3, `844x390` DPR 2, `PointerEvent` touch/pen); kiểm thử cảm ứng vật lý trên Safari iOS / Chrome Android thật vẫn cần xác minh thêm khi bước vào `TASK-002`/`TASK-006`.
3. **Ảnh tham chiếu giao diện Snowy Little World:** Thư mục `docs/ảnh giao diện/` vẫn là ảnh dự án HTX cũ; cần ảnh tham chiếu thực tế của Snowy Little World trước khi làm `TASK-002`.
4. **Dừng ở `Review`:** Không merge vào `main`, không push, dừng tại nhánh `feat/migrate-ts-vite` để Codex review.
