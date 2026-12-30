# TASK-008 — DEV Handoff (Khuôn tuyết hình 💩)

- **Trạng thái:** `Review` *(chờ Codex review / Project Owner phê duyệt)*
- **Nhánh Git:** `feat/task-008-snow-poop-mold`
- **BASE SHA:** `54624413019a7f7061a78b70d57cc5c63aae8910` (`5462441`, `main` sau TASK-007)
- **CODE HEAD SHA:** `3ffb4232f8bb7377a8825dbf8e5ff2214169c510` (`3ffb423`)
- **Stack & Dependency:** TypeScript (strict) + Vite + HTML/CSS + Canvas 2D — **0 runtime dependencies**, không thêm package mới.

---

## 1. Phạm vi file đã thay đổi (`Locked Scope`)

- `src/scenes/accessories.ts`: Thêm `SnowMoldKind = "duck" | "poop"`, `isSnowMoldKind()`, mở rộng `SnowDuck` thêm `kind?: SnowMoldKind` (mặc định `"duck"` để tương thích ngược hoàn toàn).
- `src/scenes/snowBall.ts`: Thêm `selectedMold` / `setSelectedMold()` và gắn `kind: this._selectedMold` khi dập khuôn trong nhánh `action.tool === "duck"`. **Không đụng bất kỳ dòng nào của vật lý cầu tuyết TASK-007.**
- `src/engine/app.ts`: Thêm getter/setter `outdoorMold` / `setOutdoorMold()`.
- `src/scenes/outdoor.ts`: Thêm `renderSnowPoopSculpture()` vẽ thành phẩm bằng Canvas 2D: 3 tầng xoắn thu nhỏ dần + chóp cong, mắt tròn & miệng cười dạng phù điêu trên tuyết, màu trắng đục (`#ffffff → #f8f8f8 → #e5e5e5`), bóng xám trung tính nhẹ, viền hữu cơ (không dùng emoji màu nâu làm thành phẩm); dùng chung hiệu ứng nén–nhấc khuôn và bụi tuyết nhẹ với khuôn vịt.
- `index.html`, `src/styles.css`, `src/main.ts`: Thêm thanh phụ `#mold-hud` (tái sử dụng `.tool-hud--sub` giống `#accessory-hud`) để chọn `Vịt` hoặc `💩` trong cùng công cụ `Khuôn` (`data-tool="duck"`), không thêm chế độ kéo/xếp.
- `src/scenes/accessories.test.ts`, `TASKS.md`, `docs/handoffs/TASK-008-DEV.md`, `docs/handoffs/TASK-008-media/*`.

---

## 2. Bằng chứng kiểm thử thực tế

| Hạng mục | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit 0, 0 lỗi strict TS |
| `npm test` | **PASS** | `54/54` test PASS (`0` fail), gồm test mới cho TASK-008 (chọn `Vịt`/`💩` trong cùng công cụ khuôn, dập kèm bụi tuyết & hiệu ứng nén-nhấc, chạm trời/cancel không tạo, Xóa + Undo khôi phục đúng `kind: "poop"`, giữ trạng thái khi resize & chuyển cảnh `Outdoor ↔ Indoor`) và toàn bộ 53 test hồi quy TASK-001..007 |
| `npm run build` | **PASS** | Vite production build thành công trong `284ms` |
| Runtime Desktop (`1280×720`, Edge headless CDP, mouse thật) | **PASS** | `moldHudVisible: true`, `poopActive: true`, `undoStillEnabled: true`, `0` console error, `0` exception; xác nhận trực quan ảnh chụp `01-desktop-molds.png` khuôn vịt giữ nguyên, khuôn 💩 là khối tuyết trắng đục 3 tầng xoắn + chóp cong + mắt miệng phù điêu |
| Runtime Mobile Emulation (`390×844` dọc & `844×390` ngang, DPR 2, CDP touch) | **PASS** | `portraitFits: true`, `landscapeFits: true`, dập khuôn bằng touch mượt, `#mold-hud` & `#outdoor-hud` vừa khít `0px` tràn |
| Thiết bị điện thoại vật lý (iOS Safari / Android Chrome) | **NOT VERIFIED** | Không có thiết bị vật lý trong môi trường chạy lệnh |

### Ảnh minh chứng (`docs/handoffs/TASK-008-media/`)
- `docs/handoffs/TASK-008-media/01-desktop-molds.png` — Desktop `1280×720` hiển thị thanh chọn khuôn `Vịt / 💩`, khuôn vịt và 2 khối tuyết 3 tầng xoắn trắng đục phù điêu
- `docs/handoffs/TASK-008-media/02-mobile-portrait.png` — Mobile dọc `390×844` (DPR 2, touch)
- `docs/handoffs/TASK-008-media/03-mobile-landscape.png` — Mobile ngang `844×390` (DPR 2, touch)
