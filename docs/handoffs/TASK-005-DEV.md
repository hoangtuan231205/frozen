# Báo cáo Developer — TASK-005 (Khuôn vịt, phụ kiện người tuyết, xóa đối tượng & Hoàn tác)

- **Chế độ:** `DEV_REVIEW` | **Vòng review hiện tại:** `Vòng 1`
- **Thời gian:** `2026-12-29 14:40` | **Trạng thái bàn giao:** `Review` *(dừng chỉnh sửa code, chờ Codex review & Project Owner phê duyệt)*
- **Git Branch & Revision được review:**
  - **Branch:** `feat/task-005-duck-accessories-undo`
  - **BASE SHA (`git rev-parse 012500a`):** `012500a9b88ebb90c126124c73b96a76920df5f9` (`012500a`)
  - **HEAD SHA (code commit):** `f1c85b1e9658b49da4d40922f5b371da564b25c1` (`f1c85b1`)
  - **Diff kiểm tra:** `git diff 012500a..f1c85b1`
- **Phạm vi (`Locked Scope`):**
  - `src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`
  - `src/scenes/snowman.ts`, `src/scenes/snowBall.ts`, `src/scenes/outdoor.ts`
  - `src/engine/app.ts`, `src/main.ts`, `index.html`, `src/styles.css`, `package.json`, `TASKS.md`
  - `docs/handoffs/TASK-005-DEV.md`
  - *(Không thêm dependency, không sửa `src/hudButton.ts` hay `IndoorScene`, chưa làm `TASK-006`.)*

---

## 1. Ghi nhận đóng có điều kiện `TASK-004`
- Đã cập nhật `TASKS.md` đánh dấu `TASK-004` là **`Done (có điều kiện)`** tại `40bb3bb` theo phê duyệt chức năng của Project Owner; giữ kiểm thử điện thoại thật iOS/Android là `NOT VERIFIED`.

---

## 2. Danh sách file thay đổi & Tóm tắt giải pháp (`TASK-005`)

- `src/scenes/accessories.ts`:
  - Định nghĩa `OutdoorTool` (`"snow" | "duck" | "accessory" | "erase"`), `AccessoryKind` (`"eyes" | "carrot" | "buttons" | "scarf" | "hat"`), `SnowmanAccessories`, và `SnowDuck` (tọa độ chuẩn hóa `(nx, ny, scaleNorm)` theo bãi tuyết, hoạt ảnh khuôn `moldProgress: 0 → 1` trong `0.55s` gồm pha nén `0..0.45` và pha nhấc khuôn `0.45..1.0`, tối đa `16` vịt).
- `src/scenes/snowman.ts`:
  - Bổ sung `accessories: SnowmanAccessories` trên `Snowman` và `hitTestSnowman(...)` (kiểm tra tất cả các tầng, hỗ trợ padding `+10px` cho touch / `+4px` cho mouse).
- `src/scenes/snowBall.ts`:
  - Tách biệt hoàn toàn các chế độ công cụ: khi đang ở `duck`, `accessory` hoặc `erase`, chạm/kéo trên bãi tuyết **tuyệt đối không** lăn tạo quả cầu tuyết.
  - **`duck`:** Chạm vùng tuyết tạo `SnowDuck` kèm bụi tuyết nén; chạm trời trống bỏ qua.
  - **`accessory`:** Chạm bất kỳ tầng nào của người tuyết để gắn phụ kiện đang chọn (không tạo bản ghi Undo nếu phụ kiện đã gắn sẵn).
  - **`erase`:** Hit-test theo thứ tự ưu tiên `snowmen → ducks → balls` (trên cùng trước), xóa đối tượng và **giải phóng ngay giới hạn 24 quả cầu** (`totalSnowballCount`).
  - **Hoàn tác (`undo()`):** Lưu snapshot bất biến sâu (`balls`, `snowmen` kèm `accessories`, `ducks`, `tracks`, tối đa `30` bước) cho mọi hành động **đã hoàn tất** (lăn tạo quả, kéo/ghép/sụp, dập vịt, gắn phụ kiện, xóa). Khi gọi `undo()`, hủy sạch `activeRoll`/`activeDrag`/`fallingBalls` và khôi phục chính xác snapshot trước đó — **không nhân bản và không làm mất quả cầu**, kể cả khi nhấn Undo ngay giữa lúc đang sụp đổ.
- `src/scenes/outdoor.ts`:
  - Vẽ vịt tuyết 3D (bóng tiếp đất, thân, đuôi, đầu, mỏ tuyết, mắt lõm) cùng hoạt ảnh khuôn vàng trong suốt ép xuống rồi nhấc lên.
  - Vẽ 5 phụ kiện (`khăn` ở cổ giữa đầu–thân, `3 nút than` trên thân, `2 mắt than`, `mũi cà rốt cam`, `mũ chóp mùa đông`) tính động từ tọa độ các tầng nên **giữ nguyên đúng vị trí khi resize/xoay màn hình**.
- `src/engine/app.ts`, `index.html`, `src/styles.css`, `src/main.ts`:
  - HUD ngoài trời gọn nhẹ (`#outdoor-hud` tự ẩn khi ở cảnh `Indoor`, `max-width: calc(100vw - 16px)` vừa khung trên mobile dọc `390px`), gồm 5 nút: `Tuyết`, `Khuôn vịt`, `Phụ kiện` (mở thanh chọn phụ `#accessory-hud`: `Mắt`, `Cà rốt`, `Nút`, `Khăn`, `Mũ`), `Xóa`, và `Hoàn tác` (tự `disabled` khi rỗng). Tái sử dụng `createHudButtonController` nguyên trạng.
- `src/scenes/accessories.test.ts`, `package.json`: Thêm 4 suite unit test cho khuôn vịt, 5 phụ kiện + resize/chuyển cảnh, xóa giải phóng giới hạn 24 quả + Undo, và Undo giữa lúc đang sụp đổ.

---

## 3. Bằng chứng kiểm thử thực tế (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (6 file test) | **PASS** | **34/34 pass**, 0 fail (`475ms`). |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `217ms` (`dist/assets/index-*.js` 38.93 kB / gzip 12.16 kB). |
| Desktop chuột `1280×720` (`vite preview` + Edge headless CDP) | **PASS** | `hudFits=true`, `moldYellowSeen=true`, `ducksAfterStamp=1`, `ballsAfterDuckDrag=0`, `carrotAndScarfOn=true`, `persistedAfterSwitch=true`, `ballsAfterErase=0`, `restoredAfterUndo=true`, `consoleErrors=[]`, `exceptions=[]`. |
| Mobile dọc `390×844` (DPR 3, touch, Edge headless CDP) | **PASS** | `hudFits=true`, `moldYellowSeen=true`, `ducksAfterStamp=1`, `ballsAfterDuckDrag=0`, `carrotAndScarfOn=true`, `persistedAfterSwitch=true`, `ballsAfterErase=0`, `restoredAfterUndo=true`, `consoleErrors=[]`, `exceptions=[]`. |
| Mobile ngang `844×390` (DPR 3, touch, Edge headless CDP) | **PASS** | `hudFits=true`, `moldYellowSeen=true`, `ducksAfterStamp=1`, `ballsAfterDuckDrag=0`, `carrotAndScarfOn=true`, `persistedAfterSwitch=true`, `ballsAfterErase=0`, `restoredAfterUndo=true`, `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý iOS / Android thật | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới kiểm thử trên Edge headless CDP. |

---

## 4. Điểm lưu ý & Chặn nghiệm thu
- `TASK-006` (tuyết theo lớp/gió, hoàn thiện animation, hiệu năng & trải nghiệm chuột/touch) giữ nguyên trạng thái `Todo`.
- Dừng ở trạng thái **`Review`** trên nhánh `feat/task-005-duck-accessories-undo` chờ Codex review và Project Owner phê duyệt.
