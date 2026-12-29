# Báo cáo Developer — TASK-001 & Chuyển đổi Stack sang TypeScript + Vite + Canvas 2D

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
