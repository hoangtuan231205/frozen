# TASK-009 — DEV Handoff (Trang trí phụ kiện tự do trên mọi cầu tuyết & khuôn)

- **Trạng thái:** `Review` *(chờ Codex review / Project Owner phê duyệt)*
- **Nhánh Git:** `feat/task-009-free-accessories`
- **BASE SHA:** `521f059346da7fb2725df4a7f4d8dbcee8bda3dc` (`521f059`, ngay trên TASK-008)
- **CODE HEAD SHA:** `dab658c48d6985b78ff2855d6f628bc2f0971744` (`dab658c`)
- **Stack & Dependency:** TypeScript (strict) + Vite + HTML/CSS + Canvas 2D — **0 runtime dependencies**, không thêm package mới.

---

## 1. Tóm tắt kiến trúc & phạm vi file (`Locked Scope`)

- `src/scenes/accessories.ts`: Thay hệ thống slot boolean cố định (`SnowmanAccessories`) bằng mô hình instance độc lập `PlacedAccessory` (`id`, `kind`, `hostKind: "ball" | "mold"`, `hostId`, `relX`, `relY`, `flipX`) và `AccessoryPreview`; chỉ giữ trần kỹ thuật `MAX_PLACED_ACCESSORIES = 200` bảo vệ FPS/bộ nhớ (không giới hạn số lượng theo loại hay theo tầng).
- `src/scenes/snowman.ts`: Gỡ trường `accessories` cố định khỏi `Snowman` — phụ kiện gắn vào tầng người tuyết tham chiếu trực tiếp `ball.id` của tầng đó nên tự động đi theo khi chồng sụp (rơi/nảy/tiếp đất) hoặc resize/xoay màn hình.
- `src/scenes/snowBall.ts`:
  - Thêm `placedAccessories: PlacedAccessory[]`, `accessoryPreview`, `findAccessoryHost()` (nhận mọi quả cầu rời, mọi tầng người tuyết và mọi khuôn vịt/💩), `resolveAccessoryScreen()`, `updateAccessoryPreview()` / `clearAccessoryPreview()`, `hitTestPlacedAccessory()`, và `removeAccessoriesForHosts()`.
  - Mỗi lượt đặt tạo một `PlacedAccessory` độc lập tại đúng vị trí tương đối bấm/chạm, không ghi đè phụ kiện cũ.
  - Công cụ `Xóa`: ưu tiên xóa từng phụ kiện riêng khi chạm trúng phụ kiện; nếu xóa đối tượng chủ (người tuyết, khuôn vịt/💩, quả cầu rời) thì tự động xóa toàn bộ phụ kiện gắn kèm. `Undo` lưu deep-copy `placedAccessories` nên khôi phục đầy đủ phụ kiện + vị trí tương đối. `pointercancel` xóa preview và không đặt phụ kiện.
  - **Không sửa bất kỳ dòng nào của vật lý cầu tuyết TASK-007.**
- `src/engine/app.ts`, `src/main.ts`: Hỗ trợ hover preview cho chuột (`handlePointerHover` / `clearPointerHover`) song song với preview khi chạm giữ trên touch.
- `src/scenes/outdoor.ts`: Thêm `renderAccessoriesForHost()` & `renderPlacedAccessory()` render phụ kiện bám theo quả cầu rời, từng tầng người tuyết, quả đang rơi sau sụp và cả hai khuôn (vịt, 💩), cùng preview bán trong suốt + vòng nét đứt trước khi đặt; mũ tự thu nhỏ tỷ lệ phù hợp với khuôn (`hostKind === "mold"`).
- `src/scenes/accessories.test.ts`, `TASKS.md`, `docs/handoffs/TASK-009-DEV.md`, `docs/handoffs/TASK-009-media/01-free-accessories.png`.

---

## 2. Bằng chứng kiểm thử thực tế

| Hạng mục | Kết quả | Chi tiết |
| :--- | :--- | :--- |
| `npm run typecheck` | **PASS** | `tsc --noEmit` exit 0, 0 lỗi strict TS |
| `npm test` | **PASS** | `55/55` test PASS (`0` fail), gồm test mới cho TASK-009: gắn nhiều phụ kiện cùng loại không ghi đè (3 cành tay, 2 cà rốt, 4 nút trên cả tầng giữa & tầng dưới của người tuyết 3 tầng), mũ trên cả khuôn vịt & khuôn 💩, cà rốt trên quả cầu rời, hover/touch preview, `pointercancel` không đặt, xóa từng phụ kiện + Undo, xóa đối tượng chủ kéo theo phụ kiện + Undo, giữ đúng phụ kiện khi resize & khi chồng người tuyết sụp đổ |
| `npm run build` | **PASS** | Vite production build thành công trong `407ms` |
| Runtime Desktop (`1280×720`, Edge headless CDP, mouse thật) | **PASS** | `0` console error, `0` exception; xác nhận trực quan qua ảnh chụp `01-free-accessories.png` (mũ thu nhỏ đẹp trên cả khuôn vịt & 💩, người tuyết có 3 cành tay + cúc ở cả 2 tầng + mắt + cà rốt + mũ, và preview bán trong suốt trên quả cầu rời) |
| Thiết bị điện thoại vật lý (iOS Safari / Android Chrome) | **NOT VERIFIED** | Không có thiết bị vật lý trong môi trường chạy lệnh |

### Ảnh minh chứng
- `docs/handoffs/TASK-009-media/01-free-accessories.png`
