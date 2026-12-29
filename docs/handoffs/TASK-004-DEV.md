# Báo cáo Developer — TASK-004 (Xếp người tuyết 2–3 tầng, luật kích thước & sụp đổ bụi tuyết)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-29 13:28` | **Trạng thái bàn giao:** `Review` *(dừng chỉnh sửa code, chờ Codex review & Project Owner phê duyệt)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-004-snowman-stacking`
  - **BASE SHA (`git rev-parse 4e08f4c`):** `4e08f4c21b904a4c939c152bf0e78072e80274e1` (`4e08f4c`)
  - **HEAD SHA (code commit):** `62b21003c3a2a38d88ee90c1c7ca6f8f499048b8` (`62b2100`)
  - **Diff kiểm tra:** `git diff 4e08f4c..62b2100`
- **Phạm vi (`Locked Scope`):**
  - `src/scenes/snowman.ts`, `src/scenes/snowman.test.ts`
  - `src/scenes/snowBall.ts`, `src/scenes/outdoor.ts`, `package.json` *(chạy test, 0 dependency mới)*
  - `TASKS.md`, `docs/handoffs/TASK-004-DEV.md`
  - *(Không sửa HUD `TASK-001`, không sửa `IndoorScene`, chưa làm khuôn vịt/phụ kiện/xóa/undo của `TASK-005`.)*

---

## 1. Ghi nhận đóng có điều kiện `TASK-003`
- Đã cập nhật `TASKS.md` đánh dấu `TASK-003` là **`Done (có điều kiện)`** tại `59299f7` theo phê duyệt chức năng của Project Owner; giữ kiểm thử thiết bị thật iOS/Android là `NOT VERIFIED`.

---

## 2. Danh sách file thay đổi & Tóm tắt giải pháp (`TASK-004`)

- `src/scenes/snowman.ts` — Mô hình thuần TypeScript (0 DOM):
  - `canStackOn(topRadiusNorm, belowRadiusNorm)`: kiểm tra `top <= below + 1e-5` (cho phép bằng nhau: `40 → 25 → 20` và `40 → 25 → 25` đứng vững; `40 → 25 → 30` sụp đổ).
  - `snowmanTiersToScreen(snowman, bounds)`: neo toàn bộ các tầng theo tâm gốc `(baseNx, baseNy)` với độ lồng tự nhiên `STACK_OVERLAP_FACTOR = 0.84` (tự căn tâm `x` giữa các tầng, giữ nguyên hình dáng khi xoay dọc/ngang hoặc resize mà không cắt tầng trên ở đường chân trời).
  - `findStackTarget(...)`: xác định vùng thả hợp lệ phía trên quả cầu rời hoặc tầng trên cùng của người tuyết 2 tầng.
  - `createDustBurst(...)`, `FallingBall`, `SnowDustParticle`: mô phỏng bụi tuyết và vật lý rơi có trọng lực + nảy nhẹ cho các quả cầu khi sụp đổ hoặc thả lơ lửng trên trời.
- `src/scenes/snowBall.ts`:
  - **Kéo qua đường chân trời:** Khi đang kéo quả cầu có sẵn (`activeDrag`), cho phép nâng `y` lên trên đường chân trời (`clampDragToViewportNorm`) để ghép tầng 3 dễ dàng kể cả trên mobile ngang (`844×390`); chạm vào vùng trời trống vẫn không tạo tuyết.
  - **Ghép & Sụp đổ không mất quả cầu:**
    - Thả hợp lệ lên quả cầu rời → ghép người tuyết 2 tầng; thả hợp lệ lên tầng 2 → ghép người tuyết 3 tầng; tự căn tâm và phát bụi tuyết nhẹ.
    - Thả sai luật (`top > below`, ví dụ `40 → 25 → 30`) → sụp đổ chồng tuyết thành các `FallingBall` rơi/nảy xuống bãi tuyết kèm bụi tuyết (`16–22` hạt) và trở lại thành quả cầu rời trong `balls` sau khi tiếp đất (**bảo toàn 100% số quả cầu, không mất quả vô cớ**).
    - Thả quả thứ 4 lên người tuyết đã đủ 3 tầng → quả thứ 4 lăn rơi xuống bãi tuyết kèm bụi tuyết, giữ nguyên người tuyết 3 tầng hợp lệ.
    - Thả quả cầu lơ lửng trên trời (không trúng vùng ghép) → rơi tự nhiên xuống bãi tuyết.
  - **Giới hạn 24 quả cầu (`MAX_SNOWBALLS = 24`):** Tính tổng `totalSnowballCount = balls + stacked tiers + fallingBalls`. Khi đạt `24`, **chặn tạo thêm** ở `onPointerDown` / `onPointerUp`, **không tự xóa quả cũ**; vẫn cho chọn, kéo và xếp các quả hiện có. Ghi nhận tính năng xóa/undo cho `TASK-005`.
- `src/scenes/outdoor.ts`: Vẽ người tuyết 2–3 tầng (kèm bóng tiếp xúc giữa các tầng và nhún nhẹ khi đặt xuống), `fallingBalls`, `dust` particles và render quả cầu đang kéo trên cùng kể cả khi vượt qua đường chân trời.
- `src/scenes/snowman.test.ts`, `package.json`: Thêm 4 suite unit test (luật `40→25→20`, `40→25→25`, `40→25→30` sụp đổ & bảo toàn 3 quả; mobile ngang kéo qua chân trời & chạm trời trống; xoay dọc↔ngang + chuyển cảnh giữ nguyên người tuyết; chặn tạo thêm ở giới hạn 24 không xóa quả cũ).

---

## 3. Bằng chứng kiểm thử thực tế (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (`app`, `hudButton`, `indoorFog`, `snowBall`, `snowman`) | **PASS** | **28/28 pass**, 0 fail (`396ms`): 5 engine + 6 HUD + 6 indoor + 7 snowball + 4 snowman. |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `334ms` (`dist/assets/index-*.js` 30.37 kB / gzip 9.82 kB). |
| Desktop chuột `1280×720` (`vite preview` + Edge headless CDP) | **PASS** | Ghép 3 tầng tự căn tâm `x=640` (`r=68 → 39.8 → 29`), chuyển `Outdoor → Indoor → Outdoor` giữ đủ `3` tầng; thả quả lớn lên tầng nhỏ gây sụp với `32` hạt bụi tuyết và giữ đủ `3/3` quả sau khi rơi; `consoleErrors=[]`, `exceptions=[]`. |
| Mobile dọc `390×844` (DPR 3, touch, Edge headless CDP) | **PASS** | Ghép 3 tầng tự căn tâm `x=195` (`r=23.8 → 15 → 11.9`), chuyển cảnh giữ đủ `3` tầng; sụp đổ phát `35` hạt bụi và giữ đủ `3/3` quả; `consoleErrors=[]`, `exceptions=[]`. |
| Mobile ngang `844×390` (DPR 3, touch, Edge headless CDP) | **PASS** | Ghép 3 tầng tự căn tâm `x=422` (`r=37 → 24 → 17`) với tầng 3 lên tới/vượt đường chân trời `horizonY=226`, chuyển cảnh giữ đủ `3` tầng; sụp đổ phát `30` hạt bụi và giữ đủ `3/3` quả; `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý iOS / Android thật | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới kiểm thử trên Edge headless CDP. |

---

## 4. Điểm lưu ý & Chặn nghiệm thu
- Việc xóa/undo quả cầu (bao gồm khi chạm giới hạn 24 quả) được giữ cho `TASK-005` theo kế hoạch.
- `TASK-005` và `TASK-006` giữ nguyên trạng thái `Todo`.
- Dừng ở trạng thái **`Review`** trên nhánh `feat/task-004-snowman-stacking` chờ Codex review và Project Owner phê duyệt.
