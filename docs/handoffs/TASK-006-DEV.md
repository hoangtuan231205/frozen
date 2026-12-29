# Báo cáo Developer — TASK-006 (Visual Polish, Tuyết đa lớp/Gió, HUD Icon & Hiệu năng)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-29 15:10` | **Trạng thái bàn giao:** `Review` *(chưa tuyên bố release-ready; dừng chờ Codex review & Project Owner phê duyệt)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-006-visual-polish-perf`
  - **BASE SHA (`git rev-parse 9da7734`):** `9da773431928b1c5fdd2e53455cdf8cb7cf5ed55` (`9da7734`)
  - **HEAD SHA (code + media commit):** `c73599cde536c327417216cebce59a28dbaffe1c` (`c73599c`)
  - **Diff kiểm tra:** `git diff 9da7734..c73599c`
- **Phạm vi (`Locked Scope`):**
  - `src/scenes/snowfall.ts`, `src/scenes/snowfall.test.ts`, `src/scenes/indoor.ts`, `src/scenes/outdoor.ts`, `src/scenes/snowBall.ts`
  - `src/engine/scene.ts`, `src/engine/app.ts`, `src/main.ts`, `index.html`, `src/styles.css`, `package.json`, `TASKS.md`
  - `docs/handoffs/TASK-006-media/*`, `docs/handoffs/TASK-006-DEV.md`
  - *(Không đổi stack, 0 runtime dependency, không sửa logic gameplay đã nghiệm thu ở TASK-001..005.)*

---

## 1. Ghi nhận đóng có điều kiện `TASK-005`
- Đã cập nhật `TASKS.md` đánh dấu `TASK-005` là **`Done (có điều kiện)`** tại `a7a18e5` theo phê duyệt chức năng của Project Owner; giữ kiểm thử điện thoại thật iOS/Android là `NOT VERIFIED`.

---

## 2. Tóm tắt thay đổi (`TASK-006`)

- **Tuyết đa lớp có gió (`src/scenes/snowfall.ts`):**
  - `ParallaxSnowfall` dùng chung cho cả 2 cảnh với 3 tầng độ sâu (xa/giữa/gần), độ nhạy gió khác nhau theo tầng và gió mùa đông uốn lượn mềm (`computeWindVelocity`); cấp phát mảng 1 lần, 0 cấp phát thừa mỗi frame.
- **Hoàn thiện thẩm mỹ Trong nhà (`src/scenes/indoor.ts`):**
  - Tường nội thất ánh vàng ấm (`#432e22 → #1d1616`), khung cửa gỗ thật gần có viền sáng vàng ấm (`#4b3528`, bệ cửa sổ gradient `#7c5a44 → #3b2920`, ánh phản chiếu vàng dịu mép dưới kính) tương phản với bầu trời hoàng hôn xanh lạnh, sao lấp lánh, rặng thông xa và 3 lớp tuyết rơi có gió bên ngoài kính.
- **Hoàn thiện thẩm mỹ Ngoài trời (`src/scenes/outdoor.ts`, `src/scenes/snowBall.ts`):**
  - Bầu trời mùa đông đa sắc, sao lấp lánh, hào quang trăng hai tầng, rặng thông xa, 3 lớp tuyết parallax xen kẽ trước–sau đồi tuyết, ánh lấp lánh nhẹ trên mặt tuyết và giới hạn particle (`MAX_DUST_PARTICLES = 120`, `MAX_ROLL_PUFFS = 48`).
- **HUD Icon tối giản & Mobile ngang không che người tuyết (`index.html`, `src/styles.css`):**
  - Bổ sung icon SVG inline sắc nét cho toàn bộ nút HUD (`Trong nhà`, `Ngoài trời`, `Hà hơi`, `Tuyết`, `Vịt`, `Phụ kiện`, `Xóa`, `Hoàn tác` và 6 phụ kiện), dễ chạm trên mobile.
  - Trên mobile ngang (`@media (max-height: 520px) and (orientation: landscape)`), thanh `#accessory-hud` neo dọc sát cạnh phải (`left=745..832` trên `844×390`), **không che khuất người tuyết giữa màn hình**.
- **Tối ưu Canvas & Vòng đời (`src/engine/scene.ts`, `src/engine/app.ts`, `src/main.ts`):**
  - Thêm ngân sách điểm ảnh `MAX_BACKING_PIXELS = 3_686_400` (~`2560×1440`) để tự điều chỉnh DPR hợp lý trên màn hình siêu phân giải cao mà vẫn giữ nguyên `DPR = 2` cho màn hình chuẩn.
  - Bắt `document.visibilitychange` tạm dừng `requestAnimationFrame` khi tab ẩn và gọi `engine.resetTimestamp()` khi quay lại để tránh nhảy khung hình.

---

## 3. Ảnh chụp thực tế, Clip Gameplay & Số đo Hiệu năng

### 3.1. Ảnh chụp & Clip Gameplay (`docs/handoffs/TASK-006-media/`)
- **Trong nhà (Desktop `1280×720` — hà hơi + vẽ trên kính):** [indoor-desktop.png](./TASK-006-media/indoor-desktop.png)
- **Ngoài trời (Desktop `1280×720` — người tuyết 3 tầng đủ 6 phụ kiện + vịt tuyết + tuyết đa lớp):** [outdoor-desktop.png](./TASK-006-media/outdoor-desktop.png)
- **Ngoài trời Mobile dọc (`390×844`, DPR 2):** [outdoor-portrait.png](./TASK-006-media/outdoor-portrait.png)
- **Ngoài trời Mobile ngang (`844×390`, DPR 2 — mở thanh phụ kiện cạnh phải không che người tuyết):** [outdoor-landscape-acc.png](./TASK-006-media/outdoor-landscape-acc.png)
- **Clip gameplay ngắn (`1.18 MB`, WebM 30 FPS — Indoor hà hơi & vẽ → chuyển Outdoor → lăn, ghép, trang trí, dập vịt):** [gameplay-clip.webm](./TASK-006-media/gameplay-clip.webm)

### 3.2. Số đo hiệu năng thực tế & Kiểm thử (`PASS` / `FAIL` / `NOT VERIFIED`)
- **Môi trường đo cụ thể:** `Edg/159.0.4402.78` (headless, `--disable-gpu`, phần mềm rasterizer), `Windows_NT 10.0.26300 (x64)`, CPU `12th Gen Intel(R) Core(TM) i5-12500H` (16 luồng), `vite preview` phục vụ `dist/`.

| Hạng mục | Kết quả | Bằng chứng / Số đo thực tế (60 frame rAF) |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (7 file test) | **PASS** | **39/39 pass**, 0 fail (`568ms`), gồm 3 test mới (`ParallaxSnowfall`, `MAX_BACKING_PIXELS` adaptive DPR, `Engine.resetTimestamp`). |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `303ms` (`dist/index.html` 7.32 kB, CSS 3.64 kB, JS `43.41 kB` / gzip `13.50 kB`). |
| Hiệu năng Indoor Desktop `1280×720` *(đang mờ sương + 3 lớp tuyết + ghi WebM)* | **PASS** | `avgFps: 55.4`, `p50: 16.70ms`, `p95: 33.40ms`, `max: 33.40ms`. |
| Hiệu năng Outdoor Desktop `1280×720` *(người tuyết 3 tầng + 6 phụ kiện + vịt + 3 lớp tuyết)* | **PASS** | `avgFps: 60.0`, `p50: 16.70ms`, `p95: 16.70ms`, `max: 16.80ms`. |
| Hiệu năng Outdoor Mobile dọc `390×844` (DPR 2) | **PASS** | `avgFps: 60.0`, `p50: 16.70ms`, `p95: 16.70ms`, `max: 16.80ms`. |
| Hiệu năng Outdoor Mobile ngang `844×390` (DPR 2, mở thanh phụ kiện) | **PASS** | `avgFps: 60.0`, `p50: 16.70ms`, `p95: 16.80ms`, `max: 16.80ms`; `accRect={left:745, right:832, top:74, bottom:317}`, `avoidsCenter=true`, `outdoorFits=true`, `consoleErrors=[]`, `exceptions=[]`. |
| Đối chiếu ảnh concept Snowy Little World | **NOT VERIFIED** | Chưa có file ảnh concept Snowy Little World trong thư mục `docs/` (các ảnh hiện có trong `docs/ảnh giao diện/` vẫn là ảnh dự án HTX cũ). |
| Điện thoại vật lý iOS / Android thật | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới kiểm thử trên Edge headless CDP. |

---

## 4. Trạng thái & Chặn nghiệm thu
- Dừng ở trạng thái **`Review`** trên nhánh `feat/task-006-visual-polish-perf` để Codex review; **chưa** tuyên bố release-ready và chưa merge vào `main`.
