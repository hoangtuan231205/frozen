# TASK-007 — DEV Handoff (Snow Physics & Organic Snowball — R2 Remediation)

- **Trạng thái:** `Review` *(chờ Codex review R2 / Project Owner phê duyệt)*
- **Nhánh Git:** `feat/task-007-snow-physics-organic`
- **BASE SHA:** `fc7bccb5e9797a86f02a3d547f7cb7863f934f7f` (`fc7bccb`, ngay trên MVP `TASK-006` `57b849c` + `README.md`/`TASKS.md`)
- **R1 REVIEWED SHA:** `e3914a7fb38917cd25f47885a8a973496c366635` (`e3914a7`)
- **R2 CODE HEAD SHA:** `64c837ebd45f22fdc2f77bd29d293124fcf547d4` (`64c837e`)
- **Stack & Dependency:** TypeScript (strict) + Vite + HTML/CSS + Canvas 2D — **0 runtime dependencies**, không thêm package mới.

---

## 1. Xử lý 3 lỗi từ `TASK-007-SNOW-REVIEW.md` (R2)

1. **Tách rõ ý định `Lăn` (`snow`) vs `Xếp` (`stack`) — sửa Lỗi 1 (lăn lên bị khóa nhấc):**
   - Bỏ hoàn toàn heuristic tự đổi chế độ theo độ cao `originScreenY - 16px` trong `src/scenes/snowBall.ts`.
   - Thêm công cụ tường minh `stack` (`Xếp`) trong `src/scenes/accessories.ts` và nút icon gọn trong `#outdoor-hud` (`index.html`), hỗ trợ đầy đủ chuột và cảm ứng.
   - Ở chế độ **`Lăn` (`snow`)**: bấm giữ quả cầu cũ lăn tự do mọi hướng trên bãi tuyết (kể cả lăn thẳng lên hoặc chéo lên), tăng kích thước nhất quán theo quãng đường thực tế (`1 / 4 / 40` bước cho cùng bán kính tuyệt đối `29.6px` từ `24px`), tạo rãnh và quay đúng hướng 2D.
   - Ở chế độ **`Xếp` (`stack`)**: chỉ nhấc/kéo quả cầu đã có, giữ nguyên bán kính và không đào rãnh/không sinh quả mới khi chạm tuyết trống.
2. **Tiếp xúc mềm khi lăn ngang chạm chân người tuyết — sửa Lỗi 2 (lăn ngang phá chồng):**
   - Trong `src/scenes/snowBall.ts`: thêm `resolveSoftSnowmanCollision()` cho cả lăn quả cũ (`roll_existing`) và lăn quả mới (`activeRoll`), giữ quả lăn trượt mềm ngoài chu vi chân người tuyết (`dist >= base.radius + radiusPx + 1`), **không xuyên đối tượng** và **không bao giờ gọi `findStackTarget()` hay làm sụp chồng** khi thả trong chế độ `Lăn`.
   - Trong `src/scenes/snowman.ts`: `findStackTarget()` chỉ được xét khi thả ở chế độ **`Xếp`** và yêu cầu ý định đặt từ phía trên (`draggedScreen.y - draggedScreen.radius * 0.85 < top.y` và `draggedScreen.y <= base.y + draggedScreen.radius * 0.15`), bảo đảm thả quả quá lớn lên chồng nhỏ vẫn sụp thực sự kể cả khi tâm quả lớn nằm thấp hơn đỉnh chồng, trong khi đặt lệch bên ngoài/cạnh chân không phá chồng.
3. **Tái neo khi resize/xoay màn hình giữa thao tác — sửa Lỗi 3 (xoay khóa nhấc nhầm):**
   - Bỏ `originScreenY` phụ thuộc viewport cũ; `activeDrag.mode` được xác định tường minh theo công cụ đang chọn (`snow` → `roll_existing`, `stack` → `lift_stack`).
   - `onViewportResize()` xóa `lastPtrX/lastPtrY/lastTrackX/lastTrackY` và reset `offsetX/offsetY`; sự kiện `pointermove` kế tiếp tái neo mượt theo viewport mới với `0` tăng trưởng ảo, sau đó tiếp tục lăn và lớn bình thường ở cả 2 chiều dọc → ngang và ngang → dọc.

---

## 2. Phạm vi file đã thay đổi (`Locked Scope`)

- `src/scenes/snowSurface.ts`, `src/scenes/snowSurface.test.ts` *(R1)*
- `src/scenes/outdoor.ts`, `package.json` *(R1)*
- `src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`, `index.html` *(R2: công cụ `Xếp` tường minh)*
- `src/scenes/snowBall.ts`, `src/scenes/snowBall.test.ts`, `src/scenes/snowman.ts`, `src/scenes/snowman.test.ts` *(R1 + R2)*
- `TASKS.md`, `docs/handoffs/TASK-007-DEV.md`, `docs/handoffs/TASK-007-media/*`

---

## 3. Bằng chứng kiểm thử thực tế (sau R2)

| Hạng mục | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit 0, 0 lỗi strict TS |
| `npm test` | **PASS** | `48/48` test PASS (`0` fail), gồm 3 regression test R2 mới: (1) lăn lên 40px theo `1 / 4 / 40` bước cùng ra `29.6px`, (2) lăn ngang chạm chân chồng `24→18` giữ tiếp xúc mềm & không sụp, (3) xoay `390×844 ↔ 844×390` giữa lượt lăn tái neo sạch & tiếp tục lớn |
| `npm run build` | **PASS** | Vite production build thành công trong `315ms` |
| Runtime Desktop (`1280×720`, Edge headless CDP, mouse thật) | **PASS** | `0` console error, `0` uncaught exception; lăn lên 50px + lăn phải + đảo trái không nhảy chế độ; đứng yên 3.0s độ sáng rãnh tăng `215.88 → 219.71`; click nút `Xếp` ghép `24→18`, chuyển lại `Lăn` lăn ngang vào chân chồng không sụp, chuyển `Xếp` thả quả lớn lên chồng nhỏ sụp thật kèm bụi tuyết |
| Runtime Mobile Emulation (`390×844` dọc & `844×390` ngang, DPR 2, CDP touch) | **PASS** | Xoay dọc → ngang ngay giữa thao tác giữ ngón tay lăn tuyết không lỗi; **HUD vừa khít 0px tràn** trên cả dọc (`left: 8, right: 382, bottom: 828, scrollW: 372 === clientW: 372`) và ngang (`left: 10, top: 50, bottom: 341, scrollH: 289 === clientH: 289`) |
| Thiết bị điện thoại thật (iOS Safari / Android Chrome) | **NOT VERIFIED** | Không có thiết bị vật lý trong môi trường chạy lệnh |

### Media minh chứng cập nhật (`docs/handoffs/TASK-007-media/`)
- **Clip gameplay R2:** `docs/handoffs/TASK-007-media/gameplay-clip.webm` (`2,823,834 bytes`, VP9 30fps — lăn lại lên/phải/đảo trái, tuyết lấp rãnh khi đứng yên, ghép bằng nút `Xếp`, lăn ngang chạm chân không sụp, thả quả lớn bằng nút `Xếp` gây sụp thật)
- **Ảnh chụp:**
  - `docs/handoffs/TASK-007-media/01-organic-reroll.png`
  - `docs/handoffs/TASK-007-media/02-groove-recovery.png`
  - `docs/handoffs/TASK-007-media/03-real-collapse.png`
  - `docs/handoffs/TASK-007-media/04-mobile-portrait.png`
  - `docs/handoffs/TASK-007-media/05-mobile-landscape.png`
