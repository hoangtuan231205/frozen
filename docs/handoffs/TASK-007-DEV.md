# TASK-007 — DEV Handoff (Snow Physics & Organic Snowball — R3 Unified Drag & Pure Matte White)

- **Trạng thái:** `Review` *(chờ Codex review / Project Owner phê duyệt)*
- **Nhánh Git:** `feat/task-007-snow-physics-organic`
- **BASE SHA:** `fc7bccb5e9797a86f02a3d547f7cb7863f934f7f` (`fc7bccb`, ngay trên MVP `TASK-006` `57b849c` + `README.md`/`TASKS.md`)
- **R1 SHA:** `e3914a7fb38917cd25f47885a8a973496c366635` (`e3914a7`)
- **R2 SHA:** `64c837ebd45f22fdc2f77bd29d293124fcf547d4` (`64c837e`)
- **R3 CODE HEAD SHA:** `947600ae6fc8a8f7f652c7c1da1c196c3149785e` (`947600a`)
- **Stack & Dependency:** TypeScript (strict) + Vite + HTML/CSS + Canvas 2D — **0 runtime dependencies**, không thêm package mới.

---

## 1. Cập nhật theo yêu cầu mới của Project Owner (R3)

1. **Loại bỏ hoàn toàn nút `Xếp` (`stack`) — chỉ giữ 1 thao tác kéo thống nhất:**
   - Gỡ bỏ `data-tool="stack"` khỏi `index.html` và gỡ `"stack"` khỏi `OutdoorTool` / `isOutdoorTool()` trong `src/scenes/accessories.ts` (0 code/state/CSS thừa, không chạy 2 cơ chế song song).
   - HUD ngoài trời giữ gọn 5 nút: `Tuyết`, `Vịt`, `Phụ kiện`, `Xóa`, `Hoàn tác`.
   - **Lăn tự do mọi hướng trên bãi tuyết:** Kéo quả cầu cũ trên bãi tuyết (kể cả lăn thẳng lên 40px trong `1 / 4 / 40` bước hay kéo chéo) không tự suy đoán nhấc vì chuột đi lên; quả tiếp tục lớn dần, quay theo hướng 2D và đào rãnh.
   - **Tự nhận biết ý định xếp & gợi ý ghép nhẹ (`stackPreview`):** Chỉ chuyển sang `lift_stack` khi (a) pointer/quả đi lên trên đường chân trời mặt tuyết, hoặc (b) kéo vào **vùng tiếp xúc từ trên** của mục tiêu khác (`findStackTarget`). Khi chuyển sang `lift_stack`, khôi phục đúng bán kính trước lượt kéo và hoàn tác rãnh lăn tạm thời của chính lượt đó để không phồng kích thước hay để rãnh rác; đồng thời hiển thị vòng nét đứt gợi ý ghép nhẹ trên canvas (`src/scenes/outdoor.ts`) cho tới khi thả để xác nhận.
2. **Tiếp xúc mềm khi lăn ngang & sụp đổ thực sự khi thả quá lớn:**
   - `resolveSoftGroundCollision()` trong `src/scenes/snowBall.ts` giữ quả đang lăn trượt/dừng mềm quanh chân người tuyết và quả cầu lẻ khác, không xuyên nhau và không làm sụp chồng.
   - Trong `src/scenes/snowman.ts`, `findStackTarget()` yêu cầu tiếp xúc từ trên (`draggedScreen.y < base.y - base.radius * 0.25 && draggedScreen.y - draggedScreen.radius * 0.85 < top.y`) cho chồng người tuyết và `draggedScreen.y <= topScreen.y - topScreen.radius * 0.12` cho quả cầu lẻ — bảo đảm lăn ngang không kích hoạt xếp/sụp, còn thả quả quá lớn lên chồng nhỏ vẫn sụp thực sự kể cả khi tâm quả nằm thấp hơn đỉnh chồng.
3. **Quả cầu tuyết trắng đục tự nhiên theo Ảnh Claude thứ 2 (`src/scenes/outdoor.ts`):**
   - Bỏ hoàn toàn các chấm trang trí (`clumps`), highlight bóng nhựa và sắc xanh trên thân quả cầu.
   - Thân quả dùng màu trắng đục (`#ffffff → #fafafa → #e8e8e8`) với viền hữu cơ hơi méo ổn định theo `shapeSeed` + `rollAngle`, chỉ dùng bóng xám trung tính rất nhẹ (`rgba(150, 150, 152, 0.12)`, bóng nền `rgba(124, 126, 130, 0.22)`), giữ nguyên bán kính logic cho vật lý.

---

## 2. Bằng chứng kiểm thử thực tế (R3)

| Hạng mục | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit 0, 0 lỗi strict TS |
| `npm test` | **PASS** | `49/49` test PASS (`0` fail), gồm test thống nhất 1 thao tác kéo: lăn lên 40px theo `1 / 4 / 40` bước cùng ra `29.6px`, kéo chéo 40 bước vào đỉnh quả khác giữ nguyên bán kính + hiện `stackPreview.valid === true` + ghép thành công, lăn ngang chạm chân chồng không xuyên/không sụp, thả quả lớn hiện `stackPreview.valid === false` + sụp thật, xoay dọc ↔ ngang giữa lượt lăn, Undo phục hồi mặt tuyết, trần `24` quả & `120` hạt bụi |
| `npm run build` | **PASS** | Vite production build thành công trong `272ms` |
| Runtime Desktop (`1280×720`, Edge headless CDP, mouse thật) | **PASS** | `hasStackButton: false`, `0` console error, `0` exception; lăn lên/phải/đảo trái, đứng yên 3.0s độ sáng rãnh tăng `215.96 → 219.74`, kéo trực tiếp vào đỉnh quả nhỏ hiện gợi ý & ghép thành 2 tầng, lăn ngang vào chân không sụp, kéo quả lớn thả lên chồng 2 tầng sụp thật; xác nhận trực quan qua ảnh chụp quả cầu trắng đục không chấm/không sắc xanh/không bóng nhựa |
| Runtime Mobile Emulation (`390×844` dọc & `844×390` ngang, DPR 2, CDP touch) | **PASS** | Xoay dọc → ngang giữa lượt lăn touch mượt; HUD 5 nút vừa khít `0px` tràn trên cả dọc (`scrollW: 372 === clientW: 372`) và ngang (`scrollH: 242 === clientH: 242`) |
| Thiết bị điện thoại thật (iOS Safari / Android Chrome) | **NOT VERIFIED** | Không có thiết bị vật lý trong môi trường chạy lệnh |

### Media minh chứng cập nhật (`docs/handoffs/TASK-007-media/`)
- **Clip gameplay R3:** `docs/handoffs/TASK-007-media/gameplay-clip.webm` (`2,816,387 bytes`, VP9 30fps)
- **Ảnh chụp:**
  - `docs/handoffs/TASK-007-media/01-organic-reroll.png` — Quả cầu trắng đục hữu cơ (0 chấm, 0 sắc xanh, 0 bóng nhựa), HUD 5 nút không có nút Xếp
  - `docs/handoffs/TASK-007-media/02-groove-recovery.png` — Phục hồi rãnh sau 3s đứng yên
  - `docs/handoffs/TASK-007-media/03-real-collapse.png` — Sụp đổ thực sự khi thả quả lớn lên chồng 2 tầng nhỏ
  - `docs/handoffs/TASK-007-media/04-mobile-portrait.png` — Mobile dọc `390×844`
  - `docs/handoffs/TASK-007-media/05-mobile-landscape.png` — Mobile ngang `844×390`
