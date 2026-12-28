# TASKS.md — Kế hoạch triển khai Snowy Little World

> **Nguyên tắc thực thi:** Làm tuần tự từng task (`TASK-001` → `TASK-006`). Mỗi task có `Locked Scope`, tiêu chí nghiệm thu, kiểm thử thực tế và báo cáo bàn giao tại `docs/handoffs/TASK-xxx-DEV.md` kèm `BASE/HEAD SHA`. Dừng chờ Project Owner phê duyệt hoặc Codex review trước khi chuyển sang task tiếp theo.

---

## Tổng quan tiến độ

| Mã Task | Tên nhiệm vụ | Trạng thái | Phụ thuộc | Handoff DEV |
|---|---|---|---|---|
| `TASK-001` | Scaffold Rust/Wasm, game loop, resize canvas, quản lý 2 scene & chuyển cảnh không reload | `Blocked` *(chờ duyệt Git init & cài Rust/Wasm toolchain)* | — | `docs/handoffs/TASK-001-DEV.md` |
| `TASK-002` | Cảnh trong nhà: cửa kính 85–90%, tuyết ngoài trời, hà hơi tạo sương, vẽ xóa sương & mờ dần | `Todo` | `TASK-001` | `docs/handoffs/TASK-002-DEV.md` |
| `TASK-003` | Cảnh ngoài trời: gom tuyết thành quả cầu, dấu vết trên nền tuyết, kéo thả quả cầu tự tạo | `Todo` | `TASK-001` | `docs/handoffs/TASK-003-DEV.md` |
| `TASK-004` | Xếp 2 hoặc 3 quả cầu thành người tuyết, luật kích thước & sụp đổ kèm bụi tuyết | `Todo` | `TASK-003` | `docs/handoffs/TASK-004-DEV.md` |
| `TASK-005` | Khuôn vịt, phụ kiện, undo/xóa, giữ trạng thái khi chuyển cảnh | `Todo` | `TASK-002`, `TASK-004` | `docs/handoffs/TASK-005-DEV.md` |
| `TASK-006` | Hoàn thiện animation, tuyết theo lớp/gió, tối ưu hiệu năng & trải nghiệm chuột/touch | `Todo` | `TASK-005` | `docs/handoffs/TASK-006-DEV.md` |

---

## Chi tiết từng Task

### TASK-001 — Scaffold Rust/Wasm, game loop, resize canvas, quản lý 2 scene & chuyển cảnh không reload
- **Trạng thái:** `Blocked` *(chờ Project Owner xác nhận khởi tạo Git repo + cài đặt Rust/Wasm toolchain)*
- **Phạm vi file (`Locked Scope`):**
  - `.gitignore`
  - `Cargo.toml`, `Cargo.lock`
  - `src/lib.rs`, `src/app.rs`, `src/scene.rs`, `src/scenes/mod.rs`, `src/scenes/indoor.rs`, `src/scenes/outdoor.rs`
  - `web/index.html`, `web/styles.css`, `web/main.js`
  - `TASKS.md`, `AGENTS.md`, `docs/handoffs/TASK-001-DEV.md`
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  1. Project Rust biên dịch sạch sang WebAssembly (`wasm32-unknown-unknown`) bằng `wasm-pack` với dependency tối thiểu (`wasm-bindgen`, `web-sys`, `js-sys`).
  2. Trang web hiển thị full-screen `100vw x 100vh`, UI HUD tối giản (không phải landing page), canvas phủ toàn màn hình không thanh cuộn.
  3. Game loop chạy ổn định qua `requestAnimationFrame` với delta time clamp (không tăng tốc/nhảy khung khi đổi tab), render được nền phân biệt rõ 2 scene (Indoor & Outdoor placeholder tối giản).
  4. Resize cửa sổ và đổi `devicePixelRatio` cập nhật đúng kích thước backing buffer và tỉ lệ vẽ Canvas 2D (không méo, không nhòe).
  5. Chuyển qua lại giữa cảnh **Trong nhà (Indoor)** và **Ngoài trời (Outdoor)** trực tiếp qua nút HUD (và phím tắt nếu phù hợp) **không reload trang**, trạng thái chuyển cảnh đồng bộ giữa Rust/Wasm và HUD.
- **Kiểm thử thực tế bắt buộc:**
  - `cargo test` (test logic `SceneId`, chuyển cảnh, clamp `dt`, tính toán viewport/DPR).
  - `wasm-pack build --target web --out-dir web/pkg` thành công 0 lỗi.
  - Chạy static server cục bộ kiểm tra thực tế load Wasm, render 2 scene, chuyển cảnh không reload và resize viewport.
- **Bàn giao:** `docs/handoffs/TASK-001-DEV.md` kèm `BASE SHA` và `HEAD SHA`.

---

### TASK-002 — Cảnh trong nhà: cửa kính 85–90%, tuyết rơi ngoài trời, hà hơi tạo sương & vẽ xóa sương
- **Trạng thái:** `Todo`
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/indoor.rs`, `src/scenes/indoor_fog.rs` *(nếu tách lưới/mask sương)*
  - `src/app.rs`, `src/lib.rs` *(bổ sung truyền pointer events & hành động hà hơi)*
  - `web/index.html`, `web/styles.css`, `web/main.js` *(nút HUD hà hơi cho cảnh Indoor)*
  - `TASKS.md`, `docs/handoffs/TASK-002-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Khung cửa kính chiếm 85–90% khung nhìn, có khung cửa ấm áp tối giản bám ảnh tham chiếu.
  2. Tuyết rơi liên tục phía ngoài cửa kính (nằm sau mặt kính, bị cắt theo khung kính).
  3. Nút **Hà hơi** tạo lớp sương mờ phủ lên mặt kính (có hiệu ứng lan/mờ tự nhiên).
  4. Rê chuột/ngón tay lên kính xóa lớp sương thành nét vẽ mượt; nét vẽ tự mờ dần theo thời gian (sương hồi nhẹ hoặc tan theo quy tắc tự nhiên).
  5. **Chỉ cho phép vẽ bên trong vùng kính** (clip/clamp chặt theo tọa độ kính, không lem ra khung gỗ/viền ngoài).
- **Kiểm thử thực tế:** Unit test vùng giới hạn kính & độ mờ sương theo thời gian; build Wasm; test tương tác thực tế vẽ trong/ngoài kính và hà hơi.

---

### TASK-003 — Cảnh ngoài trời: gom tuyết thành quả cầu, dấu vết trên nền tuyết & kéo thả quả cầu
- **Trạng thái:** `Todo`
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/outdoor.rs`, `src/scenes/snow_ball.rs` *(nếu tách struct/logic quả cầu)*
  - `src/app.rs`, `src/lib.rs`
  - `web/index.html`, `web/styles.css`, `web/main.js`
  - `TASKS.md`, `docs/handoffs/TASK-003-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Giữ và di chuột/ngón tay trên nền tuyết để gom tuyết tạo thành quả cầu; bán kính quả cầu tăng tỉ lệ theo quãng đường/lượng tuyết gom được (có giới hạn min/max hợp lý).
  2. Để lại dấu vết (rãnh lăn) trên nền tuyết dọc theo đường gom tuyết.
  3. Người dùng có thể chọn, kéo và thả lại từng quả cầu tuyết do mình tự tạo.
  4. Không tạo sẵn hay tự động sinh người tuyết.
- **Kiểm thử thực tế:** Unit test tăng kích thước theo lượng tuyết gom, hit-test chọn quả cầu, kéo thả biên màn hình; build Wasm; test runtime.

---

### TASK-004 — Xếp 2 hoặc 3 quả cầu thành người tuyết, luật kích thước & sụp đổ bụi tuyết
- **Trạng thái:** `Todo`
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/outdoor.rs`, `src/scenes/snowman.rs`, `src/scenes/particles.rs`
  - `TASKS.md`, `docs/handoffs/TASK-004-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Khi thả một quả cầu lên trên quả cầu khác (hoặc chồng 2 quả đã có), kiểm tra điều kiện xếp chồng để tạo người tuyết 2 tầng hoặc 3 tầng.
  2. **Luật kích thước bắt buộc:** Quả cầu phía trên **không được lớn hơn** quả cầu ngay phía dưới (`top.radius <= bottom.radius`).
  3. Nếu xếp sai luật (quả trên lớn hơn quả dưới hoặc lệch tâm vượt ngưỡng ổn định), chồng tuyết **sụp đổ** và phát hiệu ứng **bụi tuyết** (particles).
  4. **Không tạo người tuyết tự động** — mọi người tuyết đều hình thành từ thao tác gom và xếp của người dùng.
- **Kiểm thử thực tế:** Unit test đầy đủ các trường hợp xếp 2 tầng hợp lệ, 3 tầng hợp lệ, quả trên > quả dưới gây sụp, lệch tâm gây sụp; build Wasm; test runtime.

---

### TASK-005 — Khuôn vịt, phụ kiện, undo/xóa & giữ trạng thái khi chuyển cảnh
- **Trạng thái:** `Todo`
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/outdoor.rs`, `src/scenes/indoor.rs`, `src/scenes/accessories.rs`, `src/app.rs`, `src/lib.rs`
  - `web/index.html`, `web/styles.css`, `web/main.js`
  - `TASKS.md`, `docs/handoffs/TASK-005-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Có công cụ **khuôn vịt tuyết** ở cảnh ngoài trời để tạo hình vịt tuyết trên bãi tuyết.
  2. Có bộ **phụ kiện** tối giản (ví dụ: mũ, khăn, mũi cà rốt, mắt/cúc, cành tay) gắn lên người tuyết.
  3. Hỗ trợ **Undo** (hoàn tác bước gần nhất) và **Xóa/Làm mới** cảnh hiện tại an toàn.
  4. **Giữ nguyên trạng thái** của cả hai cảnh (nét vẽ/sương trên kính trong nhà và quả cầu/người tuyết/vịt/phụ kiện ngoài trời) khi chuyển qua lại giữa 2 scene.
- **Kiểm thử thực tế:** Unit test stack Undo, gắn phụ kiện, bảo toàn state khi đổi scene; build Wasm; test runtime.

---

### TASK-006 — Hoàn thiện animation, tuyết theo lớp/gió, kiểm tra hiệu năng & trải nghiệm chuột/touch
- **Trạng thái:** `Todo`
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/**`, `src/app.rs`, `web/styles.css`, `web/main.js`
  - `TASKS.md`, `docs/handoffs/TASK-006-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Tuyết rơi đa lớp (parallax độ sâu, kích thước, độ mờ) và phản ứng mềm mại với gió ở cả 2 cảnh.
  2. Chuyển cảnh và tương tác có animation mượt mà, cảm giác tự nhiên bám sát ảnh tham chiếu.
  3. Kiểm tra hiệu năng ổn định (FPS mượt, không cấp phát thừa mỗi frame, không rò rỉ bộ nhớ/listener).
  4. Trải nghiệm nhất quán trên cả chuột desktop và cảm ứng (touch/mobile viewport, không bị kéo cuộn trang hay chọn chữ ngoài ý muốn).
- **Kiểm thử thực tế:** `cargo test`, `wasm-pack build --release --target web --out-dir web/pkg`, kiểm thử hiệu năng & tương tác chuột/touch trên trình duyệt.
