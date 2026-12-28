# AGENTS.md — Quy tắc dự án Snowy Little World

> **Dự án:** Snowy Little World (Interactive Winter Sandbox Web App)  
> **Stack:** Rust + WebAssembly (`wasm32-unknown-unknown`) + Canvas 2D + HTML/CSS tối giản cho HUD  
> **Quy trình phối hợp tham chiếu:** [docs/AI_ROLES.md](./docs/AI_ROLES.md)

---

## 1. Mục tiêu & Nguyên tắc thiết kế

1. **Sản phẩm là Interactive Sandbox, KHÔNG phải landing page:**
   - Hai cảnh (scene) full-screen `100vw x 100vh` riêng biệt:
     - **Indoor (Trong nhà):** Cửa kính lớn chiếm 85–90% khung nhìn, tuyết rơi ngoài trời, hà hơi tạo sương và vẽ trên kính.
     - **Outdoor (Ngoài trời):** Bãi tuyết tương tác: lăn/gom tuyết thành quả cầu, kéo thả, xếp người tuyết vật lý đơn giản, khuôn vịt, phụ kiện.
   - **UI tối giản:** Chỉ có HUD gọn nhẹ (chuyển cảnh, công cụ đúng theo cảnh hiện tại), không thanh điều hướng marketing, không hero banner, không footer.
   - Bám sát ảnh tham chiếu do Project Owner cung cấp (bảng màu, bố cục, cảm giác ánh sáng và tuyết).
2. **Không backend, không database, không đăng nhập:** Toàn bộ mô phỏng và trạng thái chạy cục bộ trên trình duyệt.

---

## 2. Quy chuẩn công nghệ & Dependency

1. **Rust + WebAssembly cho lõi ứng dụng:**
   - Biên dịch sang `wasm32-unknown-unknown` bằng `wasm-pack` (`--target web`).
   - Sử dụng tối thiểu các crate cần thiết: `wasm-bindgen`, `web-sys` (chỉ bật đúng feature cần dùng như `Window`, `Document`, `HtmlCanvasElement`, `CanvasRenderingContext2d`, `Element`, `DomRect`, `Performance`), `js-sys`.
   - **Cấm thêm dependency thiếu lý do** (không thêm framework UI như React/Vue/Svelte, không thêm game engine nặng hay crate không trực tiếp phục vụ task).
2. **Canvas 2D cho đồ họa & mô phỏng:**
   - Hỗ trợ đầy đủ `devicePixelRatio` (HiDPI) và resize cửa sổ động mà không méo tỉ lệ hoặc nhòe nét.
   - Game loop dùng `requestAnimationFrame`, giới hạn `dt` (delta time clamp, ví dụ `<= 0.05s`) để tránh nhảy khung khi chuyển tab.
   - Chống tạo trùng vòng lặp và dọn sạch tài nguyên khi cần.
3. **HTML/CSS thuần cho HUD & nút tương tác:**
   - Lớp JS (`web/main.js`) giữ vai trò mỏng: nạp module Wasm, gắn sự kiện resize/pointer/HUD, gọi API export từ Rust và đồng bộ trạng thái nút HUD.
   - Hỗ trợ đồng nhất cả chuột và cảm ứng (Pointer Events, `touch-action: none` trên canvas).

---

## 3. Kiến trúc thư mục mục tiêu

```text
frozen/
├── AGENTS.md                 # Quy tắc dự án (file này)
├── TASKS.md                  # Kế hoạch tuần tự TASK-001 -> TASK-006
├── Cargo.toml                # Rust crate biên dịch ra WebAssembly
├── src/
│   ├── lib.rs                # Điểm vào Wasm (wasm-bindgen exports)
│   ├── app.rs                # State tổng, game loop, resize, scene manager
│   ├── scene.rs              # Trait/enum quản lý 2 scene (Indoor / Outdoor)
│   └── scenes/
│       ├── mod.rs
│       ├── indoor.rs         # Cảnh trong nhà (mở rộng ở TASK-002+)
│       └── outdoor.rs        # Cảnh ngoài trời (mở rộng ở TASK-003+)
├── web/
│   ├── index.html            # Full-screen canvas + HUD tối giản
│   ├── styles.css            # Style tối giản cho HUD & layout full-screen
│   ├── main.js               # Bootstrap Wasm, event bridge, HUD bindings
│   └── pkg/                  # Output build từ wasm-pack (gitignored)
└── docs/
    └── handoffs/             # Báo cáo bàn giao DEV & REVIEW từng task
```

---

## 4. Quy tắc làm việc bắt buộc của Developer

1. **Một Developer duy nhất — Cấm Multi-Agent tự động:**
   - Không tự động spawn subagent, không dùng điều phối đa agent tự động.
2. **Thực hiện tuần tự từng Task & Khóa phạm vi (`Locked Scope`):**
   - Chỉ làm đúng 1 `TASK-xxx` được giao (bắt đầu từ `TASK-001`).
   - Không sửa file ngoài `Locked Scope` của task hiện tại; không làm trước chức năng của task sau.
3. **Quyền phê duyệt bắt buộc của Project Owner:**
   - Không tự ý chạy `git init`, baseline commit đầu tiên, `git merge` vào `main`, `git push`, cài đặt toolchain hệ thống hoặc thêm dependency mới khi chưa có xác nhận của Project Owner.
4. **Kiểm thử thực tế trước khi bàn giao:**
   - Mọi task phải chạy thực tế: `cargo test` (unit test Rust cho logic thuần), build Wasm (`wasm-pack build --target web --out-dir web/pkg`), và kiểm thử runtime trên trình duyệt (hoặc ghi rõ `Not Verified` / `Blocked` kèm lý do nếu môi trường chưa cho phép).
   - Không bao giờ tuyên bố đã test nếu chưa chạy thực tế.
5. **Bàn giao chuẩn & Dừng chờ duyệt:**
   - Kết thúc mỗi task, ghi báo cáo DEV handoff tại `docs/handoffs/TASK-xxx-DEV.md` gồm: phạm vi file, tóm tắt giải pháp, bằng chứng test thực tế, và **BASE SHA / HEAD SHA**.
   - **Dừng lại** chờ Project Owner phê duyệt hoặc Codex review trước khi chuyển sang task tiếp theo.
