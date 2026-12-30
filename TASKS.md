# TASKS.md — Kế hoạch triển khai Snowy Little World

> **Stack hiện hành:** TypeScript + Vite + HTML/CSS + Canvas 2D (Frontend only, không dùng Rust/WebAssembly).  
> **Nguyên tắc thực thi:** Làm tuần tự từng task (`TASK-001` → `TASK-006`). Mỗi task có `Locked Scope`, tiêu chí nghiệm thu, kiểm thử thực tế và báo cáo bàn giao tại `docs/handoffs/TASK-xxx-DEV.md` kèm `BASE/HEAD SHA`. Dừng ở trạng thái `Review` chờ Project Owner phê duyệt hoặc Codex kiểm tra trước khi chuyển sang task tiếp theo.

---

## Tổng quan tiến độ

| Mã Task | Tên nhiệm vụ | Trạng thái | Phụ thuộc | Handoff DEV |
|---|---|---|---|---|
| `TASK-001` | Scaffold TypeScript + Vite + Canvas 2D, game loop, resize/DPR, Pointer Events, quản lý 2 scene & chuyển cảnh không reload *(đã chuyển đổi từ Rust/Wasm)* | `Done (có điều kiện)` | — | `docs/handoffs/TASK-001-DEV.md` |
| `TASK-002` | Cảnh trong nhà: cửa kính 85–90%, tuyết ngoài trời, hà hơi tạo sương, vẽ xóa sương & mờ dần | `Done (có điều kiện)` | `TASK-001` | `docs/handoffs/TASK-002-DEV.md` |
| `TASK-003` | Cảnh ngoài trời: gom tuyết thành quả cầu, dấu vết trên nền tuyết, kéo thả quả cầu tự tạo | `Done (có điều kiện)` | `TASK-001` | `docs/handoffs/TASK-003-DEV.md` |
| `TASK-004` | Xếp 2 hoặc 3 quả cầu thành người tuyết, luật kích thước & sụp đổ kèm bụi tuyết | `Done (có điều kiện)` | `TASK-003` | `docs/handoffs/TASK-004-DEV.md` |
| `TASK-005` | Khuôn vịt, phụ kiện, undo/xóa, giữ trạng thái khi chuyển cảnh | `Done (có điều kiện)` | `TASK-002`, `TASK-004` | `docs/handoffs/TASK-005-DEV.md` |
| `TASK-006` | Hoàn thiện animation, tuyết theo lớp/gió, tối ưu hiệu năng & trải nghiệm chuột/touch | `Done (có điều kiện)` | `TASK-005` | `docs/handoffs/TASK-006-DEV.md` |
| `TASK-007` | Snow Physics & Organic Snowball: tích tụ/phục hồi mặt tuyết, lăn tiếp quả cũ, hướng lăn 2D, quả tuyết hữu cơ & sụp đổ thực sự | `In Progress` | `TASK-006` | `docs/handoffs/TASK-007-DEV.md` |

---

## Chi tiết từng Task

### TASK-001 — Scaffold TypeScript + Vite + Canvas 2D, game loop, resize/DPR, Pointer Events, quản lý 2 scene & chuyển cảnh không reload
- **Trạng thái:** `Done (có điều kiện)` *(Project Owner chấp nhận tại `e9d5944` trên nhánh `feat/migrate-ts-vite`; giữ nguyên ghi nhận trong `docs/handoffs/TASK-001-REVIEW-R3.md`: `FAIL có điều kiện` ở fallback mô phỏng thiếu `pointerType` tại `src/hudButton.ts:106-112` khi gửi `MouseEvent('click', { detail: 1 })` độc lập không có `pointerdown` sau touch không sinh click, và `NOT VERIFIED` trên thiết bị cảm ứng vật lý iOS/Android thật / trình duyệt vốn thiếu `pointerType` trên `click`.)*
- **Phạm vi file (`Locked Scope`):**
  - `.gitignore`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`
  - `index.html`, `src/styles.css`, `src/main.ts`
  - `src/engine/scene.ts`, `src/engine/app.ts`, `src/engine/app.test.ts`
  - `src/scenes/indoor.ts`, `src/scenes/outdoor.ts`
  - `AGENTS.md`, `TASKS.md`, `docs/ARCHITECTURE.md`, `docs/handoffs/TASK-001-DEV.md`
  - *(Đã loại bỏ các file Rust/Wasm cũ sau khi bản TS kiểm thử pass: `Cargo.toml`, `Cargo.lock`, `src/*.rs`, `src/scenes/*.rs`, `web/`)*
- **Tiêu chí nghiệm thu (Acceptance Criteria):**
  1. Dự án TypeScript + Vite biên dịch sạch (`tsc --noEmit` + `vite build`) với dependency tối thiểu (`vite`, `typescript`), không còn file/import/cấu hình Rust hoặc WebAssembly.
  2. Trang web hiển thị full-screen (`100vw x 100dvh`), UI HUD tối giản (không phải landing page), canvas phủ toàn màn hình không thanh cuộn, hỗ trợ safe-area trên iPhone/Android.
  3. Game loop chạy ổn định qua `requestAnimationFrame` với delta time clamp (`<= 0.05s`), render phân biệt rõ 2 scene (`IndoorScene` & `OutdoorScene`).
  4. Resize cửa sổ, xoay màn hình dọc/ngang (`portrait`/`landscape`), `visualViewport` và đổi `devicePixelRatio` (clamp hợp lý `[1, 2]`) cập nhật đúng kích thước backing buffer và tỉ lệ vẽ Canvas 2D.
  5. Hỗ trợ **Pointer Events** thống nhất cho `mouse`/`touch`/`pen` (`touch-action: none`, `setPointerCapture`, hủy pointer sạch khi đổi cảnh).
  6. Chuyển qua lại giữa **Trong nhà (Indoor)** và **Ngoài trời (Outdoor)** qua HUD hoặc phím `1`/`2` **không reload trang**, giữ nguyên instance 2 scene và đồng bộ trạng thái HUD.
- **Kiểm thử thực tế bắt buộc:**
  - `npm run typecheck` (`tsc --noEmit`) — 0 lỗi.
  - `npm test` (`node --test src/engine/app.test.ts`) — unit test `SceneId`, chuyển cảnh, clamp `dt`, `Viewport`/DPR/orientation, Pointer Events.
  - `npm run build` (`vite build`) — thành công 0 lỗi.
  - Kiểm thử runtime thực tế trên trình duyệt (`vite preview` + Chrome): desktop ngang, mobile dọc/ngang, Pointer Events, chuyển cảnh không reload, 0 console errors.
- **Bàn giao:** `docs/handoffs/TASK-001-DEV.md` kèm `BASE SHA` và `HEAD SHA`.

---

### TASK-002 — Cảnh trong nhà: cửa kính 85–90%, tuyết rơi ngoài trời, hà hơi tạo sương & vẽ xóa sương
- **Trạng thái:** `Done (có điều kiện)` *(Project Owner duyệt về chức năng tại `688b410` trên nhánh `feat/task-002-indoor-window-fog`; ghi nhận kiểm thử điện thoại thật iOS/Android và đối chiếu ảnh tham chiếu Snowy Little World còn `NOT VERIFIED`.)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/indoor.ts`, `src/scenes/indoorFog.ts`, `src/scenes/indoorFog.test.ts`
  - `src/engine/app.ts`, `src/main.ts`, `index.html`, `src/styles.css`, `package.json` *(phục vụ chạy test, không thêm dependency)*
  - `TASKS.md`, `docs/handoffs/TASK-002-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Khung cửa kính chiếm 85–90% khung nhìn, có khung cửa ấm áp tối giản bám ảnh tham chiếu.
  2. Tuyết rơi liên tục phía ngoài cửa kính (nằm sau mặt kính, bị cắt theo khung kính).
  3. Nút **Hà hơi** tạo lớp sương mờ phủ lên mặt kính (có hiệu ứng lan/mờ tự nhiên).
  4. Rê chuột/ngón tay lên kính xóa lớp sương thành nét vẽ mượt; nét vẽ tự mờ dần theo thời gian.
  5. **Chỉ cho phép vẽ bên trong vùng kính** (clip/clamp chặt theo tọa độ kính, không lem ra khung gỗ/viền ngoài).
- **Kiểm thử thực tế:** Unit test vùng giới hạn kính & độ mờ sương theo thời gian; `typecheck` + `build`; test tương tác thực tế vẽ trong/ngoài kính và hà hơi trên chuột/touch.

---

### TASK-003 — Cảnh ngoài trời: gom tuyết thành quả cầu, dấu vết trên nền tuyết & kéo thả quả cầu
- **Trạng thái:** `Done (có điều kiện)` *(Project Owner duyệt chức năng tại `59299f7` trên nhánh `feat/task-003-outdoor-snowball`; giữ kiểm thử thiết bị thật iOS/Android là `NOT VERIFIED`.)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/snowBall.ts`, `src/scenes/snowBall.test.ts`, `src/scenes/outdoor.ts`
  - `src/engine/app.ts`, `package.json` *(chạy test, không thêm dependency)*
  - `TASKS.md`, `docs/handoffs/TASK-003-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Giữ và di chuột/ngón tay trên nền tuyết để gom tuyết tạo thành quả cầu; bán kính quả cầu tăng tỉ lệ theo quãng đường/lượng tuyết gom được (có giới hạn min/max hợp lý).
  2. Để lại dấu vết (rãnh lăn) trên nền tuyết dọc theo đường gom tuyết.
  3. Người dùng có thể chọn, kéo và thả lại từng quả cầu tuyết do mình tự tạo.
  4. Không tạo sẵn hay tự động sinh người tuyết.
- **Kiểm thử thực tế:** Unit test tăng kích thước theo lượng tuyết gom, hit-test chọn quả cầu, kéo thả biên màn hình; `typecheck` + `build`; test runtime.

---

### TASK-004 — Xếp 2 hoặc 3 quả cầu thành người tuyết, luật kích thước & sụp đổ bụi tuyết
- **Trạng thái:** `Done (có điều kiện)` *(Project Owner duyệt chức năng tại `40bb3bb` trên nhánh `feat/task-004-snowman-stacking`; giữ kiểm thử điện thoại thật iOS/Android là `NOT VERIFIED`.)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/outdoor.ts`, `src/scenes/snowBall.ts`, `src/scenes/snowBall.test.ts`, `src/scenes/snowman.ts`, `src/scenes/snowman.test.ts`
  - `package.json` *(chạy test, 0 dependency mới)*
  - `TASKS.md`, `docs/handoffs/TASK-004-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Khi thả một quả cầu lên trên quả cầu khác (hoặc chồng 2 quả đã có), kiểm tra điều kiện xếp chồng để tạo người tuyết 2 tầng hoặc 3 tầng.
  2. **Luật kích thước bắt buộc:** Quả cầu phía trên **không được lớn hơn** quả cầu ngay phía dưới (`top.radius <= bottom.radius`).
  3. Nếu xếp sai luật (quả trên lớn hơn quả dưới hoặc lệch tâm vượt ngưỡng ổn định), chồng tuyết **sụp đổ** và phát hiệu ứng **bụi tuyết** (particles).
  4. **Không tạo người tuyết tự động** — mọi người tuyết đều hình thành từ thao tác gom và xếp của người dùng.
- **Kiểm thử thực tế:** Unit test xếp 2 tầng hợp lệ, 3 tầng hợp lệ, quả trên > quả dưới gây sụp, lệch tâm gây sụp; `typecheck` + `build`; test runtime.

---

### TASK-005 — Khuôn vịt, phụ kiện, undo/xóa & giữ trạng thái khi chuyển cảnh
- **Trạng thái:** `Done (có điều kiện)` *(Project Owner duyệt chức năng tại `a7a18e5` trên nhánh `feat/task-005-duck-accessories-undo`; giữ kiểm thử điện thoại thật iOS/Android là `NOT VERIFIED`.)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`, `src/scenes/snowman.ts`, `src/scenes/snowBall.ts`, `src/scenes/outdoor.ts`
  - `src/engine/app.ts`, `src/main.ts`, `index.html`, `src/styles.css`, `package.json` *(chạy test, 0 dependency mới)*
  - `TASKS.md`, `docs/handoffs/TASK-005-DEV.md`
- **Tiêu chí nghiệm thu:**
  1. Có công cụ **khuôn vịt tuyết** ở cảnh ngoài trời để tạo hình vịt tuyết trên bãi tuyết.
  2. Có bộ **phụ kiện** tối giản (mũ, khăn, mũi cà rốt, mắt/cúc, cành tay) gắn lên người tuyết.
  3. Hỗ trợ **Undo** (hoàn tác bước gần nhất) và **Xóa/Làm mới** cảnh hiện tại an toàn.
  4. **Giữ nguyên trạng thái** của cả hai cảnh khi chuyển qua lại giữa 2 scene.
- **Kiểm thử thực tế:** Unit test stack Undo, gắn phụ kiện, bảo toàn state khi đổi scene; `typecheck` + `build`; test runtime.

---

### TASK-006 — Hoàn thiện animation, tuyết theo lớp/gió, kiểm tra hiệu năng & trải nghiệm chuột/touch
- **Trạng thái:** `Done (có điều kiện)` *(Project Owner duyệt chức năng tại `57b849c` trên nhánh `feat/task-006-visual-polish-perf`; các giới hạn `NOT VERIFIED` còn lại được tổng hợp trong [README.md](./README.md) và [docs/handoffs/TASK-006-REVIEW.md](./docs/handoffs/TASK-006-REVIEW.md).)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/snowfall.ts`, `src/scenes/snowfall.test.ts`, `src/scenes/indoor.ts`, `src/scenes/outdoor.ts`, `src/scenes/snowBall.ts`
  - `src/engine/scene.ts`, `src/engine/app.ts`, `src/main.ts`, `index.html`, `src/styles.css`, `package.json`
  - `TASKS.md`, `docs/handoffs/TASK-006-DEV.md`, `docs/handoffs/TASK-006-media/*`
- **Tiêu chí nghiệm thu:**
  1. Tuyết rơi đa lớp (parallax độ sâu, kích thước, độ mờ) và phản ứng mềm mại với gió ở cả 2 cảnh.
  2. Chuyển cảnh và tương tác có animation mượt mà, cảm giác tự nhiên bám sát ảnh tham chiếu.
  3. Kiểm tra hiệu năng ổn định (FPS mượt, không cấp phát thừa mỗi frame, không rò rỉ bộ nhớ/listener).
  4. Trải nghiệm nhất quán trên cả chuột desktop và cảm ứng iPhone/Android (dọc/ngang, không bị kéo cuộn trang hay chọn chữ ngoài ý muốn).
- **Kiểm thử thực tế:** `npm run typecheck`, `npm test`, `npm run build`, kiểm thử hiệu năng & tương tác chuột/touch trên trình duyệt.

---

### TASK-007 — Snow Physics & Organic Snowball
- **Trạng thái:** `Review` *(nhánh `feat/task-007-snow-physics-organic`, baseline `fc7bccb`)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/snowSurface.ts`, `src/scenes/snowSurface.test.ts`
  - `src/scenes/snowBall.ts`, `src/scenes/snowBall.test.ts`, `src/scenes/snowman.ts`, `src/scenes/snowman.test.ts`, `src/scenes/outdoor.ts`
  - `src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`, `index.html`
  - `package.json` *(chạy test, 0 dependency mới)*
  - `TASKS.md`, `docs/handoffs/TASK-007-DEV.md`, `docs/handoffs/TASK-007-media/*`
- **Tiêu chí nghiệm thu:**
  1. Mô hình độ dày tuyết 2D trên bãi tuyết: lăn cầu làm mỏng tuyết & tạo rãnh; tuyết rơi liên tục lấp dần rãnh và tích tụ mượt có giới hạn (kể cả khi đứng yên và quanh chân người tuyết/vịt); Undo/cancel khôi phục đúng mặt tuyết.
  2. Nhả ra rồi bấm giữ lại quả cầu cũ để lăn tiếp trên bãi tuyết giúp quả tiếp tục lớn dần và tạo rãnh mà không sinh quả mới; tách biệt rõ với nhấc lên ghép tầng (không tăng kích thước/không tạo rãnh khi đưa vào vùng ghép).
  3. Chiều quay & texture quả cầu bám đúng vector di chuyển 2D `(dx, dy)` (đổi chiều khi kéo ngược/chéo, đứng yên thì dừng, không nhảy khi chạm lại/resize).
  4. Quả cầu tuyết hữu cơ theo Ảnh 2 (viền hơi méo ổn định theo seed, trắng đục mịn, không bóng nhựa, giữ bán kính logic cho vật lý).
  5. Thả quả lớn lên chồng hai quả nhỏ hoặc thả lệch tiếp xúc từ trên làm sụp chồng thực sự (không xuyên qua nhau, tách rơi nảy kèm bụi tuyết, bảo toàn số quả); thả ở khoảng trống không phá chồng khác.

---

### TASK-008 — Khuôn tuyết hình 💩
- **Trạng thái:** `Review` *(nhánh `feat/task-008-snow-poop-mold`, baseline `5462441`)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`, `src/scenes/snowBall.ts` *(chỉ thêm chọn khuôn, không sửa vật lý cầu tuyết TASK-007)*
  - `src/engine/app.ts`, `src/scenes/outdoor.ts`, `index.html`, `src/main.ts`, `src/styles.css`
  - `TASKS.md`, `docs/handoffs/TASK-008-DEV.md`, `docs/handoffs/TASK-008-media/*`
- **Tiêu chí nghiệm thu:**
  1. Giữ nguyên khuôn vịt; chọn `Vịt` hoặc `💩` trong cùng công cụ khuôn, không thêm chế độ kéo/xếp.
  2. Tạo hình 3 tầng xoắn thu nhỏ dần + chóp cong, mắt tròn & miệng cười dạng phù điêu trên tuyết; màu trắng đục, bóng xám nhẹ, viền hữu cơ (không dùng emoji màu nâu làm thành phẩm).
  3. Bấm/chạm mặt tuyết để dập khuôn với hiệu ứng nén & bụi tuyết nhẹ như khuôn vịt; hỗ trợ Xóa, Undo, chuột và touch.

---

### TASK-009 — Trang trí phụ kiện tự do trên mọi cầu tuyết & khuôn
- **Trạng thái:** `Review` *(nhánh `feat/task-009-free-accessories`, baseline `521f059`)*
- **Phạm vi file (`Locked Scope`):**
  - `src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`, `src/scenes/snowman.ts`
  - `src/scenes/snowBall.ts` *(chỉ phần phụ kiện, preview, Xóa & Undo — không sửa vật lý TASK-007)*
  - `src/engine/app.ts`, `src/main.ts`, `src/scenes/outdoor.ts`
  - `TASKS.md`, `docs/handoffs/TASK-009-DEV.md`, `docs/handoffs/TASK-009-media/*`
- **Tiêu chí nghiệm thu:**
  1. Gắn phụ kiện tự do tại vị trí bấm/chạm trên mọi quả cầu tuyết (rời, các tầng người tuyết) và mọi khuôn (vịt, 💩), có preview trước khi đặt; mũ thu nhỏ hợp tỷ lệ khuôn; cúc gắn được cả tầng giữa & tầng dưới.
  2. Không giới hạn số lượng theo loại hay theo tầng; mỗi lượt đặt tạo 1 `PlacedAccessory` độc lập không ghi đè phụ kiện cũ.
  3. Lưu `hostKind` + `hostId` + `(relX, relY)` nên phụ kiện bám đúng đối tượng khi di chuyển, resize/xoay và khi chồng sụp.
  4. Xóa từng phụ kiện riêng hoặc xóa đối tượng chủ kéo theo phụ kiện, Undo khôi phục đầy đủ; `pointercancel` không đặt phụ kiện.
