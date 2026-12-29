# TASK-007 — DEV Handoff (Snow Physics & Organic Snowball)

- **Trạng thái:** `Review` *(chờ Codex review / Project Owner phê duyệt)*
- **Nhánh Git:** `feat/task-007-snow-physics-organic`
- **BASE SHA:** `fc7bccb5e9797a86f02a3d547f7cb7863f934f7f` (`fc7bccb`, ngay trên MVP `TASK-006` `57b849c` + `README.md`/`TASKS.md`)
- **CODE HEAD SHA:** `e3914a7fb38917cd25f47885a8a973496c366635` (`e3914a7`)
- **Stack & Dependency:** TypeScript (strict) + Vite + HTML/CSS + Canvas 2D — **0 runtime dependencies**, không thêm package mới.

---

## 1. Phạm vi file đã thay đổi (`Locked Scope`)

- `src/scenes/snowSurface.ts` *(mới)*: Mô hình độ dày mặt tuyết 2D (`96×36` `Float32Array`), cắt rãnh theo đoạn lăn (`carveSegment`), phục hồi rãnh & tích tụ tuyết thụ động theo thời gian (`update`, kể cả khi đứng yên và quanh chân người tuyết/vịt), giới hạn `MIN_SNOW_DEPTH = 0.08`..`MAX_SNOW_DEPTH = 0.96`, hỗ trợ `cloneState()` / `restoreState()` cho Undo và `pointercancel`.
- `src/scenes/snowSurface.test.ts` *(mới)*: Unit test cho cắt rãnh, phục hồi rãnh, tích tụ có giới hạn khi đứng yên, tích tụ quanh chân đối tượng và Undo snapshot.
- `src/scenes/snowBall.ts`:
  - Tích hợp `surface: SnowSurface` vào `SnowballWorld`, `WorldSnapshot`, `captureSnapshot()`, `undo()`, `onPointerCancel()` và `update(dt)` (tự làm mờ dần rãnh cũ khi tuyết phủ đầy).
  - Thêm chế độ phân tách `activeDrag.mode` (`"undecided" | "roll_existing" | "lift_stack"`): nhả rồi bấm giữ lại quả cầu cũ và kéo trên mặt tuyết sẽ **lăn tiếp** (tăng kích thước, cắt rãnh, quay theo hướng, không sinh quả mới); khi nhấc lên cao hoặc đưa vào vùng ghép tầng sẽ chuyển sang `lift_stack` (không tăng kích thước, không tạo rãnh, giữ nguyên ghép 2–3 tầng).
  - Thêm quay theo hướng 2D thực tế `advanceDirectionalRoll(ball, dx, dy, radiusPx)` cập nhật `rollAngle`, `rollX`, `rollY` (quay cùng chiều khi kéo phải, đảo chiều khi kéo trái, phản ứng kéo chéo, đứng yên thì dừng, không nhảy khi chạm lại hoặc resize).
- `src/scenes/snowman.ts`:
  - Sửa `findStackTarget()` để bắt đúng trường hợp kéo quả cầu lớn đè lên bất kỳ tầng nào của chồng người tuyết nhỏ (trước đây điều kiện `draggedScreen.y <= topScreen.y + topScreen.radius * 0.45` bị lọt khi tâm quả lớn nằm ngang thân/thấp hơn đỉnh chồng nhỏ, gây xuyên qua không sụp).
  - Bắt cả va chạm đè của quả lớn lên quả cầu nhỏ nằm lẻ để kích hoạt sụp thực sự thay vì chồng đè xuyên qua nhau.
- `src/scenes/outdoor.ts`:
  - Render lớp mặt tuyết 2D qua offscreen canvas cache (`renderSnowSurface`): rãnh vừa lăn hiện xanh băng lạnh, tuyết tích tụ trắng mịn, đường sống tuyết nâng nhẹ tối đa 6px theo `ambientDepth`.
  - Thay quả cầu tròn bóng nhựa bằng khối tuyết hữu cơ bám Ảnh 2 (`traceOrganicSnowballPath` 24 đỉnh đa điều hòa ổn định theo `shapeSeed` + `rollAngle`, không nhấp nháy mỗi frame, sắc độ trắng đục/xanh lạnh mềm, 6 đốm tuyết xoay theo `(rollX, rollY)` và lớp tuyết đọng mềm quanh chân người tuyết).
- `src/scenes/snowBall.test.ts`, `src/scenes/snowman.test.ts`, `package.json`, `TASKS.md`: Bổ sung regression test cho toàn bộ 5 yêu cầu `TASK-007` và cập nhật trạng thái `Review`.
- `docs/handoffs/TASK-007-media/*`: Clip gameplay thực tế + 5 ảnh chụp desktop/mobile.

---

## 2. Tóm tắt xử lý 5 yêu cầu gameplay

1. **Tuyết tích tụ & phục hồi:** Lăn cầu làm mỏng lớp tuyết và để lại rãnh; tuyết rơi liên tục làm đầy rãnh và nâng độ dày mặt tuyết mượt mà (kể cả khi đứng yên và quanh chân người tuyết/vịt), giới hạn trần `MAX_SNOW_DEPTH = 0.96`. Undo và `pointercancel` khôi phục đúng trạng thái mặt tuyết trước thao tác.
2. **Lăn tiếp quả cầu đã tạo:** Nhả ra rồi bấm giữ lại quả cầu cũ kéo ngang/xuống trên bãi tuyết sẽ tiếp tục tăng kích thước và tạo rãnh mà không sinh quả mới; khi nhấc lên trên hoặc đưa vào vùng ghép sẽ khóa ở `lift_stack` để xếp 2–3 tầng sạch sẽ.
3. **Hướng lăn 2D:** `rollAngle` và `(rollX, rollY)` phản ứng trực tiếp theo vector `(dx, dy)` của mouse/touch; kéo ngược đảo chiều quay; đứng yên dừng hẳn; chạm lại hoặc xoay/resize không gây nhảy góc.
4. **Quả cầu tuyết hữu cơ theo Ảnh 2:** Viền bất đối xứng nhẹ cố định theo `shapeSeed`, đổ bóng lì trắng đục (không glare nhựa), giữ `radiusNorm` ổn định cho toàn bộ luật vật lý ghép/sụp.
5. **Sụp đổ thực sự:** Đã tái hiện lỗi thả quả lớn lên chồng 2 quả nhỏ đi xuyên qua không sụp và sửa triệt để trong `findStackTarget()`. Khi thả quả quá lớn hoặc lệch tâm từ trên/đè thân chồng nhỏ, chồng sụp thật: các quả tách rơi, nảy, bung bụi tuyết và bảo toàn đủ 100% số quả; thả ở khoảng trống không ảnh hưởng chồng khác.

---

## 3. Bằng chứng kiểm thử thực tế

| Hạng mục | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit 0, 0 lỗi strict TS |
| `npm test` | **PASS** | `45/45` test PASS (`0` fail), gồm test mới cho `snowSurface`, re-roll vs lift-to-stack, hướng lăn 2D, Undo mặt tuyết, và regression thả quả lớn `r=48` lên chồng nhỏ `24→18` |
| `npm run build` | **PASS** | Vite production build thành công trong `308ms` |
| Runtime Desktop (`1280×720`, Edge headless CDP, mouse thật) | **PASS** | `0` console error, `0` uncaught exception; lăn tạo quả -> nhả -> lăn tiếp cùng quả -> đảo hướng trái -> đứng yên 3.2s độ sáng rãnh tăng `216.13 -> 220.14` (tuyết lấp rãnh rõ ràng) -> thả quả lớn lên chồng 2 tầng nhỏ sụp thật kèm bụi tuyết & tách 3 quả |
| Runtime Mobile Emulation (`390×844` dọc & `844×390` ngang, DPR 2, CDP touch) | **PASS** | Lăn/lăn lại bằng touch mượt, xoay dọc/ngang & chuyển cảnh `Outdoor ↔ Indoor` giữ nguyên trạng thái, `0` lỗi runtime |
| Thiết bị điện thoại thật (iOS Safari / Android Chrome) | **NOT VERIFIED** | Không có thiết bị vật lý trong môi trường chạy lệnh |

### Media minh chứng thực tế (`docs/handoffs/TASK-007-media/`)
- **Clip gameplay (lăn lại cùng quả, đảo hướng, tuyết lấp rãnh khi đứng yên, sụp khi thả quả lớn lên chồng nhỏ):** `docs/handoffs/TASK-007-media/gameplay-clip.webm` (`2,728,318 bytes`, VP9 30fps)
- **Ảnh chụp từng giai đoạn:**
  - `docs/handoffs/TASK-007-media/01-organic-reroll.png` — Quả cầu hữu cơ sau khi nhả và lăn tiếp + đảo hướng + rãnh tuyết
  - `docs/handoffs/TASK-007-media/02-groove-recovery.png` — Rãnh mờ dần sau 3.2s tuyết rơi khi đứng yên
  - `docs/handoffs/TASK-007-media/03-real-collapse.png` — Sụp đổ thực sự với 3 quả tách rơi và bụi tuyết khi thả quả lớn lên chồng 2 tầng nhỏ
  - `docs/handoffs/TASK-007-media/04-mobile-portrait.png` — Kiểm thử cảm ứng mobile dọc (`390×844`, DPR 2)
  - `docs/handoffs/TASK-007-media/05-mobile-landscape.png` — Kiểm thử cảm ứng mobile ngang (`844×390`, DPR 2)
