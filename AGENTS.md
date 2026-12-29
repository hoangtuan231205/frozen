# AGENTS.md — Quy tắc dự án Snowy Little World

> **Dự án:** Snowy Little World (Interactive Winter Sandbox Web App)  
> **Stack:** TypeScript + Vite + HTML/CSS + Canvas 2D (Frontend only, không dùng Rust/WebAssembly)  
> **Quy trình phối hợp tham chiếu:** [docs/AI_ROLES.md](./docs/AI_ROLES.md) | **Kiến trúc:** [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)

---

## 1. Mục tiêu & Nguyên tắc thiết kế

1. **Sản phẩm là Interactive Sandbox, KHÔNG phải landing page:**
   - Hai cảnh (scene) full-screen (`100vw x 100dvh`) riêng biệt:
     - **Indoor (Trong nhà):** Cửa kính lớn chiếm 85–90% khung nhìn, tuyết rơi ngoài trời, hà hơi tạo sương và vẽ trên kính.
     - **Outdoor (Ngoài trời):** Bãi tuyết tương tác: lăn/gom tuyết thành quả cầu, kéo thả, xếp người tuyết vật lý đơn giản, khuôn vịt, phụ kiện.
   - **UI tối giản:** Chỉ có HUD gọn nhẹ (chuyển cảnh, công cụ đúng theo cảnh hiện tại), không thanh điều hướng marketing, không hero banner, không footer.
   - Bám sát ảnh tham chiếu do Project Owner cung cấp (bảng màu, bố cục, cảm giác ánh sáng và tuyết).
2. **Frontend only — Không backend, không database, không đăng nhập:** Toàn bộ mô phỏng và trạng thái chạy cục bộ trên trình duyệt.

---

## 2. Quy chuẩn công nghệ & Dependency

1. **TypeScript (strict) + Vite cho lõi ứng dụng:**
   - Biên dịch và đóng gói bằng `vite` + `typescript` (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedIndexedAccess`).
   - **Dependency tối thiểu:** Chỉ cài `vite` và `typescript` ở `devDependencies`, 0 runtime dependencies. **Cấm thêm dependency thiếu lý do** (không thêm framework UI như React/Vue/Svelte, không thêm game engine nặng hay thư viện không trực tiếp phục vụ task).
   - Không chạy song song nhiều implementation, không giữ code chết hay cấu hình build cũ.
2. **Canvas 2D cho đồ họa & mô phỏng:**
   - Hỗ trợ đầy đủ `devicePixelRatio` với giới hạn hợp lý (`MIN_DPR = 1`, `MAX_DPR = 2`) để giữ nét trên Retina/HiDPI mà vẫn bảo vệ bộ nhớ/GPU trên điện thoại.
   - Hỗ trợ resize động theo `window.resize`, `visualViewport.resize`, `orientationchange` và đổi DPR (`matchMedia`), hoạt động mượt trên cả màn hình dọc (`portrait`) và ngang (`landscape`).
   - Game loop dùng `requestAnimationFrame`, giới hạn `dt` (`MAX_DT_SEC = 0.05s`) để tránh nhảy khung khi chuyển tab; có guard chống trùng vòng lặp (`pagehide`/`pageshow`).
3. **HTML/CSS thuần & Pointer Events thống nhất:**
   - HUD tối giản dùng HTML/CSS thuần, tôn trọng `env(safe-area-inset-*)`, `100dvh`, `overscroll-behavior: none`, `touch-action: none` trên canvas để thao tác mượt trên iPhone/Android.
   - Xử lý đầu vào thống nhất qua **Pointer Events** (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `lostpointercapture`) cho cả `mouse`, `touch` và `pen`.

---

## 3. Kiến trúc thư mục mục tiêu

```text
frozen/
├── AGENTS.md                 # Quy tắc dự án (file này)
├── TASKS.md                  # Kế hoạch tuần tự TASK-001 -> TASK-006
├── index.html                # Vite entry: full-screen canvas + HUD tối giản
├── package.json              # Scripts & devDependencies tối thiểu (vite, typescript)
├── tsconfig.json             # Cấu hình TypeScript strict
├── vite.config.ts            # Cấu hình Vite dev/preview/build
├── src/
│   ├── main.ts               # Bootstrap Canvas 2D, Pointer Events, resize/DPR, HUD, rAF loop
│   ├── styles.css            # Style tối giản full-screen, safe-area & responsive mobile
│   ├── engine/
│   │   ├── scene.ts          # Kiểu SceneId, Viewport, PointerPoint/PointerState, Scene interface
│   │   ├── app.ts            # Engine thuần TS (game loop, dt clamp, resize, scene manager, pointer)
│   │   └── app.test.ts       # Unit test thuần bằng node:test (0 dependency ngoài)
│   └── scenes/
│       ├── indoor.ts         # Cảnh trong nhà (mở rộng ở TASK-002+)
│       └── outdoor.ts        # Cảnh ngoài trời (mở rộng ở TASK-003+)
├── dist/                     # Output build từ Vite (gitignored)
└── docs/
    ├── ARCHITECTURE.md       # Kiến trúc kỹ thuật Snowy Little World
    └── handoffs/             # Báo cáo bàn giao DEV & REVIEW từng task
```

---

## 4. Quy tắc làm việc bắt buộc của Developer

1. **Một Developer duy nhất — Cấm Multi-Agent tự động:**
   - Không tự động spawn subagent, không dùng điều phối đa agent tự động.
2. **Thực hiện tuần tự từng Task & Khóa phạm vi (`Locked Scope`):**
   - Chỉ làm đúng 1 `TASK-xxx` được giao.
   - Không sửa file ngoài `Locked Scope` của task hiện tại; không làm trước chức năng của task sau.
3. **Quyền phê duyệt bắt buộc của Project Owner:**
   - Không tự ý `git merge` vào `main`, `git push`, `git reset`, xóa lịch sử Git, thay đổi kiến trúc/stack hoặc thêm dependency mới khi chưa có xác nhận của Project Owner.
4. **Kiểm thử thực tế trước khi bàn giao:**
   - Mọi task phải chạy thực tế: `npm run typecheck` (`tsc --noEmit`), `npm test` (`node --test`), `npm run build` (`vite build`), và kiểm thử runtime thực tế trên trình duyệt (desktop & mobile dọc/ngang, hoặc ghi rõ `Not Verified` / `Blocked` kèm lý do nếu môi trường chưa cho phép).
   - Không bao giờ tuyên bố đã test nếu chưa chạy thực tế; chức năng chưa hoàn thành giữ đúng trạng thái.
5. **Bàn giao chuẩn & Dừng chờ duyệt:**
   - Kết thúc mỗi task, ghi báo cáo DEV handoff tại `docs/handoffs/TASK-xxx-DEV.md` gồm: phạm vi file, tóm tắt giải pháp, bằng chứng test thực tế, và **BASE SHA / HEAD SHA**.
   - **Dừng lại ở trạng thái `Review`** chờ Project Owner phê duyệt hoặc Codex kiểm tra trước khi chuyển sang task tiếp theo.
