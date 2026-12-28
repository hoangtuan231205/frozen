# Báo cáo Developer — TASK-001 (Snowy Little World)

- **Chế độ:** `DEV_REVIEW` / `SINGLE_AGENT` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-28 21:55` | **Trạng thái bàn giao:** `Review` *(dừng chỉnh sửa code, chờ Project Owner phê duyệt hoặc Codex review)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-001-rust-wasm-scaffold`
  - **BASE SHA (`main`):** `c445dc6563758e0a07a0b60f4d1d6d45cec4a6c5` (`c445dc6`)
  - **HEAD SHA (code commit):** `db8b000ac8985abe0e4ce20d4478f18cfdb62a04` (`db8b000`)
  - **Diff lệnh kiểm tra:** `git diff c445dc6..db8b000`
- **Phạm vi (`Locked Scope`):**
  - `.gitignore`, `AGENTS.md`, `TASKS.md`
  - `Cargo.toml`, `Cargo.lock`
  - `src/lib.rs`, `src/app.rs`, `src/scene.rs`, `src/scenes/mod.rs`, `src/scenes/indoor.rs`, `src/scenes/outdoor.rs`
  - `web/index.html`, `web/styles.css`, `web/main.js`
  - `docs/handoffs/TASK-001-DEV.md`

---

## 1. Danh sách file thay đổi & Tóm tắt giải pháp

- `Cargo.toml`, `Cargo.lock` — Khởi tạo Rust crate `snowy-little-world` (`cdylib` + `rlib`) chỉ dùng đúng 2 dependency cần thiết: `wasm-bindgen = "0.2"` và `web-sys = "0.3"` (bật tối thiểu 3 feature: `CanvasGradient`, `CanvasRenderingContext2d`, `HtmlCanvasElement`). Không thêm framework hay dependency thừa.
- `src/scene.rs` — Định nghĩa `SceneId` (`Indoor` / `Outdoor`) và `Viewport` (tính toán backing buffer theo `devicePixelRatio`, clamp an toàn `dpr` trong `[1.0, 3.0]` và kích thước tối thiểu `>= 1.0`).
- `src/app.rs` — Cài đặt `Engine` thuần Rust (không phụ thuộc trực tiếp DOM để chạy unit test `cargo test`): quản lý game loop, `advance_timestamp()` với `MAX_DT_SEC = 0.05` (chống nhảy khung khi chuyển tab hoặc timestamp không đơn điệu), giữ đồng thời 2 instance `IndoorScene` và `OutdoorScene` (sẵn sàng bảo toàn state khi chuyển cảnh), và hiệu ứng cross-fade nhẹ `TRANSITION_DURATION_SEC = 0.25s`. Kèm 4 unit test.
- `src/scenes/mod.rs`, `src/scenes/indoor.rs`, `src/scenes/outdoor.rs` — Placeholder tối giản nhưng phân biệt rõ hai cảnh full-screen bằng Canvas 2D:
  - **Indoor:** Khung cửa kính lớn ~88% khung nhìn, nền trời hoàng hôn mùa đông qua kính và đường chân trời tuyết nhẹ.
  - **Outdoor:** Bầu trời mùa đông, ánh trăng/nắng nhẹ và bãi tuyết trải rộng sẵn sàng cho `TASK-003`.
- `src/lib.rs` — Export `SnowyApp` qua `#[wasm_bindgen]` (`new`, `resize`, `set_scene`, `toggle_scene`, `active_scene`, `frame`, `frame_count`), đồng bộ kích thước backing buffer canvas với `Viewport`.
- `web/index.html`, `web/styles.css`, `web/main.js` — Giao diện full-screen `100vw x 100vh` (`overflow: hidden`, `touch-action: none`), HUD tối giản dạng pill nổi ở cạnh trên (`Trong nhà` / `Ngoài trời`, hỗ trợ click & phím `1`/`2`), không phải landing page. `main.js` giữ vai trò mỏng: nạp Wasm, gắn vòng lặp `requestAnimationFrame` có guard chống trùng lặp (`pagehide`/`pageshow`), lắng nghe `resize`, `orientationchange` và thay đổi `devicePixelRatio` (`matchMedia`), chuyển cảnh trực tiếp không reload trang.
- `.gitignore`, `TASKS.md` — Bỏ qua `target/`, `web/pkg/`, `.playwright-mcp/`; cập nhật trạng thái `TASK-001` sang `Review`.

---

## 2. Bằng chứng kiểm thử thực tế (`Test Evidence`)

### 2.1. Unit Test Rust (`cargo test`)
- **Toolchain:** `rustc 1.101.0` (`stable-x86_64-pc-windows-gnu`, target `wasm32-unknown-unknown`), `wasm-pack 0.15.2`.
- **Lệnh chạy:**
  ```powershell
  $cleanPath = ($env:PATH -split ';' | Where-Object { $_ -and ($_ -notmatch 'msys64') }) -join ';'
  $env:PATH = "$env:USERPROFILE\.cargo\bin;" + $cleanPath
  cargo test
  ```
- **Kết quả:** **4 passed; 0 failed; 0 ignored** (0.00s):
  - `app::tests::defaults_to_indoor_and_clamps_viewport` — `ok`
  - `app::tests::clamps_delta_time_and_handles_tab_switch_spike` — `ok`
  - `app::tests::resize_updates_backing_dimensions` — `ok`
  - `app::tests::switches_between_two_scenes_without_resetting_inactive_scene` — `ok`

### 2.2. Build WebAssembly (`wasm-pack`)
- **Lệnh chạy:** `wasm-pack build --dev --target web --out-dir web/pkg`
- **Kết quả:** **Thành công (exit code 0)** trong `34.60s`, tạo gói Wasm hợp lệ tại `web/pkg/` (`snowy_little_world.js`, `snowy_little_world_bg.wasm`, `snowy_little_world.d.ts`).

### 2.3. Kiểm thử Runtime trên trình duyệt (Playwright + Static Server cục bộ)
- **Môi trường:** Node static server phục vụ `web/` (MIME `application/wasm`) tại `http://127.0.0.1:4173`, kiểm thử thực tế bằng Chromium (Playwright MCP).
- **Kết quả xác minh:**
  - **Console:** `0 errors, 0 warnings` (sau khi bổ sung inline SVG favicon).
  - **Khởi tạo Wasm & Full-screen Canvas (`1440x900`, `dpr=1`):** `#boot-error` ẩn (`hidden: true`), `canvas.clientWidth === 1440`, `canvas.clientHeight === 900`, `canvas.width === 1440`, `canvas.height === 900`.
  - **Render phân biệt 2 cảnh & Chuyển cảnh không reload:**
    - Ban đầu ở `indoor`: nút `Trong nhà` active, pixel góc `(37, 35, 43, 255)` (tường tối giản) và tâm `(39, 59, 95, 255)` (kính trời mùa đông).
    - Click `Ngoài trời`: chuyển sang `outdoor`, biến đánh dấu phiên `window.__noReloadToken` giữ nguyên (`true` — xác nhận **không reload trang**), pixel tâm đổi sang `(111, 145, 184, 255)` (trời) và đáy `(239, 245, 252, 255)` (bãi tuyết).
    - Click `Trong nhà`: quay lại `indoor` sạch sẽ, `window.__noReloadToken` vẫn nguyên vẹn (`true`).
  - **Resize động:** Resize viewport `1440x900` → `800x600` → `canvas.clientWidth === 800`, `canvas.clientHeight === 600`, `canvas.width === 800`, `canvas.height === 600`, `tokenIntact: true`.

---

## 3. Lưu ý môi trường, Rủi ro & Đề xuất bước tiếp theo

1. **Lưu ý toolchain trên Windows:** Máy có `C:\msys64\ucrt64\bin` (UCRT) trên `PATH` gây xung đột với `x86_64-pc-windows-gnu` (MSVCRT) nếu không lọc `msys64` khỏi `PATH` khi chạy `cargo`/`wasm-pack`. Đã xác nhận chạy ổn định khi dùng linker `self-contained` của Rust (lọc `msys64` khỏi `PATH`).
2. **Ảnh tham chiếu giao diện Snowy Little World:** Thư mục `docs/ảnh giao diện/` hiện vẫn chứa ảnh của dự án HTX cũ. Trước khi bắt đầu `TASK-002` (cửa kính trong nhà & bảng màu/ánh sáng), đề nghị Project Owner cung cấp ảnh tham chiếu của Snowy Little World.
3. **Trạng thái Git:** Mọi thay đổi của `TASK-001` nằm trên nhánh cục bộ `feat/task-001-rust-wasm-scaffold` (chưa merge vào `main`, chưa push).
4. **Dừng chờ duyệt:** Developer dừng tại đây chờ Project Owner phê duyệt hoặc Codex review trước khi chuyển sang `TASK-002`.
