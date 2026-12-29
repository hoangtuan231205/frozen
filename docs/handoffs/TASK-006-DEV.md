# Báo cáo Developer — TASK-006 (Visual Polish, Tuyết đa lớp/Gió, HUD Icon & Hiệu năng)

## Vòng 2 — Sửa giới hạn `MAX_DUST_PARTICLES=120` khi nảy & Commit toàn bộ bản sửa `TASK-006` (Chờ Codex Review)

- **Chế độ:** `DEV_REVIEW` | **Trạng thái:** `Review` *(giữ nguyên `Review`, chưa tuyên bố release-ready)*
- **Thời gian:** `2026-12-29 15:38` | **Nhánh:** `feat/task-006-visual-polish-perf`
- **Tham chiếu Review:** [TASK-006-REVIEW.md](./TASK-006-REVIEW.md)
- **BASE SHA toàn task:** `9da773431928b1c5fdd2e53455cdf8cb7cf5ed55` (`9da7734`)
- **BASE SHA trước bản sửa này:** `dbf5d8a5be3da4d85dd35be2529d627aa0b86532` (`dbf5d8a`)
- **HEAD SHA (commit code + test + HUD/visual + 4 ảnh mới):** `57b849cd062643a9aac04daa307bad5c8b2a083f` (`57b849c`)
- **Diff kiểm tra:** `git diff dbf5d8a..57b849c` (10 file thuộc `TASK-006`: `index.html`, `src/styles.css`, `src/scenes/indoor.ts`, `src/scenes/outdoor.ts`, `src/scenes/snowBall.ts`, `src/scenes/snowBall.test.ts`, 4 PNG trong `docs/handoffs/TASK-006-media/`; không đụng tài liệu ngoài phạm vi).

### 1. Thay đổi bổ sung xử lý phát hiện #3
- `src/scenes/snowBall.ts`: Tách helper dùng chung `appendDust(particles)` ép chặt `this.dust.length <= MAX_DUST_PARTICLES` (`120`) và gọi ở cả `emitDust(...)` lẫn nhánh quả cầu nảy trong `update(dt)` (không còn đường `this.dust.push(...)` trực tiếp nào vượt giới hạn).
- `src/scenes/snowBall.test.ts`: Bổ sung regression test `dust cap MAX_DUST_PARTICLES=120 holds during ball bounce combined with consecutive duck stamps` — mô phỏng đúng kịch bản `1280×720`, lăn `(500,510)→(650,510)`, kéo lên `(650,280)` thả rơi, gọi `update(1/60)` và dập vịt ở bước `10..22`, xác nhận `sawBounce === true` và `dust.length <= 120` ở mọi bước (`peakDust === 120`).
- Giữ nguyên bản sửa HUD (`index.html`, `src/styles.css`), đồ họa (`src/scenes/indoor.ts`, `src/scenes/outdoor.ts`) và 4 ảnh đã `PASS` ở vòng trước.

### 2. Bằng chứng kiểm thử (`PASS` / `NOT VERIFIED`)
- `npm run typecheck` (`tsc --noEmit`): **PASS** (0 lỗi).
- `npm test` (7 file test): **PASS** (**40/40 pass**, 0 fail, 0 bỏ qua, `677ms`).
- `npm run build` (`tsc --noEmit && vite build`): **PASS** (Vite 6.4.6, 14 module, `296ms`, `dist/assets/index-DfmRN4yo.js` 45.11 kB / gzip 14.25 kB).
- Thiết bị cảm ứng vật lý iOS / Android thật & đối chiếu ảnh concept gốc: **NOT VERIFIED**.

---

## Bổ sung sau c73599c — Review toàn bộ TASK-006

**Trạng thái Review.** BASE SHA toàn task `9da773431928b1c5fdd2e53455cdf8cb7cf5ed55`. Mốc code trước chỉnh là `c73599cde536c327417216cebce59a28dbaffe1c`. HEAD SHA tại lúc kiểm thử là `dbf5d8a5be3da4d85dd35be2529d627aa0b86532` (thêm handoff). Phần bổ sung nằm trong working tree, chưa commit. Để review cả phần mới và cũ, chạy `git diff 9da7734 -- TASKS.md package.json index.html src docs/handoffs/TASK-006-DEV.md docs/handoffs/TASK-006-media`. Các thay đổi tài liệu ngoài task có sẵn trong workspace không thuộc bản bàn giao.

### Phạm vi bổ sung

- `index.html`, `src/styles.css` — đổi biểu tượng Hoàn tác sang mũi tên quay lại, giữ aria-label và thêm tooltip. Mobile dọc xếp icon trên nhãn. Mobile ngang đặt thanh chính bên trái, phụ kiện bên phải, tránh chân người tuyết và vịt ở giữa.
- `src/scenes/outdoor.ts` — các đoạn rãnh có độ rộng biến thiên dùng chung đường tô Path2D theo từng lớp, tránh cộng dồn độ đậm ở điểm nối. Tái sử dụng đường khi rãnh và kích thước không đổi. Quầng trăng và đĩa trăng dùng gradient xuyên tâm.
- `src/scenes/indoor.ts` — thêm vân gỗ theo chiều thanh và ánh hắt trên bệ. Làm mềm mép nét bằng bốn ô lân cận khi xuất texture sương. Giữ nguyên mask vật lý, tốc độ mờ, vùng kính và luật chơi.
- Thay bốn PNG trong `docs/handoffs/TASK-006-media/`. Clip WebM bên dưới thuộc lần trước, không dùng để đánh giá HUD hiện tại.

### Bằng chứng bản mới

**PASS** npm run typecheck, npm test (39/39, 0 bỏ qua, 686 ms), npm run build (Vite 6.4.6, 14 module, 276 ms, index-uRao4QoM.js 45,08 kB, gzip 14,24 kB). Không thêm dependency.

Đo trên Vite preview, Edge 159.0.4402.78 headless với `--disable-gpu`, chuột Playwright và touch CDP giả lập. Mỗi mẫu gồm 120 khoảng requestAnimationFrame sau khi bố cục ổn định, không ghi video. FPS trung bình bằng 120 chia thời gian mẫu tính bằng giây. Số đo phản ánh nhịp rAF ở các cảnh đã dựng, không đo độ trễ chạm hay tải cực đại.

| Ảnh runtime mới | Viewport CSS, DPR | FPS TB | p50 ms | p95 ms | Max ms |
|---|---|---:|---:|---:|---:|
| [Trong nhà, hà hơi và vẽ](./TASK-006-media/indoor-desktop.png) | 1280×720, 1 | 59,5 | 16,7 | 16,7 | 33,3 |
| [Ngoài trời, ba tầng và vịt](./TASK-006-media/outdoor-desktop.png) | 1280×720, 1 | 60,0 | 16,7 | 16,7 | 16,8 |
| [Dọc, khuôn vịt](./TASK-006-media/outdoor-portrait.png) | 390×844, 2 | 60,0 | 16,7 | 16,8 | 16,8 |
| [Ngang, mở phụ kiện](./TASK-006-media/outdoor-landscape-acc.png) | 844×390, 2 | 60,0 | 16,7 | 16,7 | 16,8 |

**PASS HUD ngoài trời.** Dọc, hai thanh nằm trong x=8–382, chữ Hoàn tác hiện đầy đủ. Ngang, thanh chính x=10–109, phụ kiện x≈751–834. Hai hướng có cạnh nút ngắn nhất 44 CSS px, không tràn ngang, không có nhãn tràn nút. Đã thao tác lăn, xếp ba tầng, dập vịt, gắn sáu phụ kiện và chạm Hoàn tác. Ảnh DPR 2 lần lượt 780×1688 và 1688×780.

**NOT VERIFIED** hiệu năng và cảm ứng trên điện thoại vật lý. Không suy ra FPS của iOS hay Android từ kết quả giả lập.

---

## Lịch sử bàn giao tại c73599c — số đo cũ, ảnh PNG đã được thay ở trên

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
