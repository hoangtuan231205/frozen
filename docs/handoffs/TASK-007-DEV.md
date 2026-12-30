# TASK-007 — DEV Handoff (Snow Physics & Organic Snowball — Round 4 Remediation)

- **Trạng thái:** `Review` *(chờ Codex review Round 4 / Project Owner phê duyệt)*
- **Nhánh Git:** `feat/task-007-snow-physics-organic`
- **BASE SHA:** `fc7bccb5e9797a86f02a3d547f7cb7863f934f7f` (`fc7bccb`, ngay trên MVP `TASK-006` `57b849c` + `README.md`/`TASKS.md`)
- **R3 REVIEWED SHA:** `947600ae6fc8a8f7f652c7c1da1c196c3149785e` (`947600a`)
- **R4 CODE HEAD SHA:** `10eda87d82e687aafe0d89b97fb2c96aa3e9f838` (`10eda87`)
- **Stack & Dependency:** TypeScript (strict) + Vite + HTML/CSS + Canvas 2D — **0 runtime dependencies**, không thêm package mới.

---

## 1. Xử lý đúng 3 lỗi FAIL tại `947600a` (Round 4)

1. **Va chạm quét toàn đoạn di chuyển (`advanceSweptGroundRoll` trong `src/scenes/snowBall.ts`) — sửa Lỗi 1 (kéo xuyên vật cản):**
   - Thay giải va chạm chỉ kiểm tra điểm cuối bằng bộ bước con có giới hạn (`MAX_STEP_PX = 3px`, `maxSubsteps <= 480`) kết hợp nghiệm va chạm tròn-tròn giải tích (`tHit`) theo từng đoạn xuất phát từ vị trí thực hiện tại `(curX, curY)` của quả cầu.
   - Chặn hoàn toàn việc xuyên qua quả cầu rời lẫn chân chồng người tuyết, kể cả kéo nhanh 1 bước `(800,600) → (420,600)` / `(920,600) → (400,600)` hay kéo chậm đi qua tâm vật cản (`660 → 610 → 580 → 570 → 561 → 559`).
   - Chiếu bỏ thành phần pháp tuyến hướng vào vật cản để **trượt tiếp tuyến** mềm mượt quanh vật cản khi có thành phần tiếp tuyến, dừng hẳn khi chặn trực diện hoặc kẹt góc giữa nhiều vật cản.
2. **Tăng trưởng, hướng quay & rãnh tuyết chỉ tính theo quãng đường lăn hợp lệ sau va chạm (`src/scenes/snowBall.ts`) — sửa Lỗi 2 (bị chặn vẫn lớn & tạo rãnh ngược):**
   - Áp dụng cho **cả quả cũ (`activeDrag`) lẫn quả mới (`activeRoll`)**: bán kính, `advanceDirectionalRoll`, đoạn rãnh tuyết (`recordRollTrackAndSurface`) và hạt bụi lăn (`puffs`) chỉ được cập nhật từ `movedDist` thực sự sau va chạm.
   - Khi bị chặn đứng yên, `movedDist = 0` → `0` tăng bán kính, `0` quay, `0` đoạn rãnh mới.
   - Giới hạn bán kính tăng ở từng bước bởi khoảng hở thực tế (`clearance = dist - obs.radius - 1`) nên tăng bán kính không bao giờ gây chồng lấn vật cản.
3. **Điều kiện tiếp cận từ trên nhất quán (`findStackTarget` trong `src/scenes/snowman.ts`) — sửa Lỗi 3 (chạm bên hiện gợi ý đỉnh):**
   - Cả nhánh ghép cân bằng (`balanced`) lẫn nhánh lệch tâm (`off_center`) đều dùng cùng ngưỡng tiếp cận từ trên (`draggedScreen.y <= topScreen.y - topScreen.radius * 0.12` với quả rời và `top.y - top.radius * 0.12` cho nhánh lệch tâm trên đỉnh chồng).
   - Ca kéo cạnh bên `(660,600) → (590,599)` gần quả `r=24` tại `(560,600)` không còn hiện `stackPreview`, không nảy, không tạo bụi và không phá chồng.
   - Thả quả lớn thực sự từ phía trên lên chồng nhỏ vẫn kích hoạt sụp đổ thực sự kèm bụi tuyết và bảo toàn đủ 100% số quả.

Giữ nguyên toàn bộ các phần đã PASS: 1 thao tác kéo duy nhất (không có nút `Xếp`), quả cầu trắng đục hữu cơ (0 chấm, 0 sắc xanh, 0 bóng nhựa), Undo, tuyết tích tụ/tự phục hồi, trần `24` quả & `120` hạt bụi, resize/xoay màn hình.

---

## 2. Phạm vi file đã sửa trong Round 4

- `src/scenes/snowBall.ts` — `collectGroundObstacles`, `advanceSweptGroundRoll`, áp dụng cho cả `activeDrag` và `activeRoll`
- `src/scenes/snowman.ts` — thống nhất ngưỡng `maxOffCenterY` trong `evaluateCandidate`
- `src/scenes/snowman.test.ts` — thêm 3 bộ regression test Round 4 tái hiện đúng 3 lỗi từ báo cáo review + trượt tiếp tuyến + quả mới bị chặn + so sánh nhanh/chậm
- `docs/handoffs/TASK-007-DEV.md`, `docs/handoffs/TASK-007-media/*`

---

## 3. Bằng chứng kiểm thử thực tế (Round 4)

| Hạng mục | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit 0, 0 lỗi strict TS |
| `npm test` | **PASS** | `52/52` test PASS (`0` fail), gồm 3 regression test Round 4 mới: (1) kéo nhanh 1 bước vs chậm 40 bước `(800,600)→(420,600)` qua `r=24` và `(920,600)→(400,600)` qua chồng `24→18` không xuyên, khớp bán kính; (2) chuỗi `660→610→580→570→561→559` bị chặn có `0` tăng bán kính, `0` quay, `0` rãnh mới, không nhảy qua tâm, kéo chéo trượt tiếp tuyến xuống `y > 625` không chồng lấn, quả mới bị chặn không tăng; (3) kéo `(660,600)→(590,599)` cạnh `r=24` có `stackPreview === null`, `0` nảy, `0` bụi |
| `npm run build` | **PASS** | Vite production build thành công trong `250ms` |
| Runtime Desktop (`1280×720`, Edge headless CDP, mouse thật) | **PASS** | `hasStackButton: false`, `0` console error, `0` exception; lăn lên/phải/đảo trái, đứng yên 3.0s độ sáng rãnh tăng `217.53 → 221.49`, ghép 2 tầng bằng 1 thao tác kéo, lăn ngang chạm chân chồng không sụp, thả quả lớn từ trên sụp thật |
| Runtime Mobile Emulation (`390×844` dọc & `844×390` ngang, DPR 2, CDP touch) | **PASS** | Xoay dọc → ngang giữa lượt lăn touch mượt; HUD 5 nút vừa khít `0px` tràn trên cả dọc (`scrollW: 372 === clientW: 372`) và ngang (`scrollH: 242 === clientH: 242`) |
| Thiết bị điện thoại thật (iOS Safari / Android Chrome) & chuột vật lý | **NOT VERIFIED** | Không có thiết bị vật lý trong môi trường chạy lệnh |

### Media minh chứng cập nhật (`docs/handoffs/TASK-007-media/`)
- `docs/handoffs/TASK-007-media/gameplay-clip.webm` (`2,798,668 bytes`, VP9 30fps)
- `docs/handoffs/TASK-007-media/01-organic-reroll.png`
- `docs/handoffs/TASK-007-media/02-groove-recovery.png`
- `docs/handoffs/TASK-007-media/03-real-collapse.png`
- `docs/handoffs/TASK-007-media/04-mobile-portrait.png`
- `docs/handoffs/TASK-007-media/05-mobile-landscape.png`
