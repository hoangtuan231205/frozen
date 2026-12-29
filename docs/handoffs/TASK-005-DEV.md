# Báo cáo Developer — TASK-005 (Khuôn vịt, phụ kiện người tuyết, xóa đối tượng & Hoàn tác)

## Vòng 2 — Sửa Undo `fallingBalls`, đồng bộ `pointercancel` & bổ sung Cành tay (Chờ Codex Review)

- **Chế độ:** `DEV_REVIEW` | **Trạng thái:** `Review` *(giữ nguyên `Review`, chờ Codex review & Project Owner phê duyệt)*
- **Thời gian:** `2026-12-29 14:55` | **Nhánh:** `feat/task-005-duck-accessories-undo`
- **Tham chiếu Review vòng 1:** [TASK-005-REVIEW.md](./TASK-005-REVIEW.md)
- **BASE SHA (vòng 1 bị FAIL):** `f1c85b1e9658b49da4d40922f5b371da564b25c1` (`f1c85b1`) *(baseline toàn task: `012500a9b88ebb90c126124c73b96a76920df5f9`)*
- **HEAD SHA (vòng 2 — code + regression test):** `a7a18e515138f976dbcdd178fb66e41f9941b527` (`a7a18e5`)
- **Diff kiểm tra:** `git diff f1c85b1..a7a18e5` (`src/scenes/accessories.ts`, `src/scenes/accessories.test.ts`, `src/scenes/snowBall.ts`, `src/scenes/outdoor.ts`, `index.html`; giữ nguyên kịch bản `24→23→24→23→24` và toàn bộ phần đã PASS).

### 1. Xử lý 3 hạng mục tại `f1c85b1`
1. **Deep-copy `fallingBalls` trong Undo (`src/scenes/snowBall.ts`):**
   - Bổ sung `fallingBalls: FallingBall[]` vào `WorldSnapshot`, sao chép sâu cả `ball` lẫn toàn bộ trạng thái chuyển động (`nx`, `yRatio`, `vxNorm`, `vyRatio`, `targetNy`, `bounced`) trong `captureSnapshot()` và khôi phục trong `undo()`.
   - Khi có hành động xen giữa (ví dụ dập vịt) lúc chồng đang sụp, bấm Undo 1 lần chỉ hoàn tác đúng hành động đó và giữ đủ các quả đang rơi — không mất và không nhân bản quả (cả khi bấm Undo trước lẫn sau khi quả chạm đất).
2. **`pointercancel` nhất quán với rãnh & lịch sử Undo (`src/scenes/snowBall.ts`):**
   - Hủy gom tuyết (`activeRoll` + `onPointerCancel`) khôi phục lại `this.tracks` từ `preSnapshot.tracks`, loại bỏ sạch rãnh của lượt bị hủy và không tạo bản ghi Undo.
   - Chuyển `duck`, `accessory`, `erase` sang `activeToolAction`: chỉ chốt hành động và ghi lịch sử Undo tại `pointerup` hợp lệ; `pointercancel` hủy sạch thao tác mà không đổi đối tượng hay tăng `undoDepth`.
3. **Bổ sung phụ kiện Cành tay (`arms`) (`src/scenes/accessories.ts`, `src/scenes/outdoor.ts`, `index.html`):**
   - Thêm `arms` vào `AccessoryKind`, `SnowmanAccessories` và nút `Cành tay` trên `#accessory-hud` (đủ 6 món: `Mắt`, `Cà rốt`, `Nút`, `Khăn`, `Mũ`, `Cành tay`).
   - Vẽ hai cành tay gỗ (`#5c3d28`) có nhánh ngón tay neo trực tiếp theo hai bên thân `body` (`body.x ± body.radius * 0.84`), bám chính xác khi resize/xoay màn hình.

### 2. Bằng chứng kiểm thử vòng 2 (`PASS` / `FAIL` / `NOT VERIFIED`)

| Hạng mục | Kết quả | Bằng chứng thực tế |
|---|---|---|
| `npm run typecheck` (`tsc --noEmit`) | **PASS** | 0 lỗi, exit code 0. |
| `npm test` (6 file test) | **PASS** | **36/36 pass**, 0 fail (`548ms`), gồm test mới cho Undo hành động xen giữa lúc sụp (cả trước và sau khi quả chạm đất), `pointercancel` cho lăn/vịt/phụ kiện/xóa, và đủ 6 phụ kiện (gồm `arms`) qua xoay & chuyển cảnh. |
| `npm run build` (`tsc --noEmit && vite build`) | **PASS** | Built trong `298ms` (`dist/assets/index-*.js` 39.94 kB / gzip 12.40 kB). |
| **Undo xen giữa lúc sụp + Cành tay** (`desktop 1280×720` & `mobile 915×440`, DPR 3, Edge headless CDP) | **PASS** | Cả hai viewport: `armsAttached=true`; thả quả 30 lên `36→25`, dập vịt khi đang rơi rồi bấm Undo 1 lần → sau 950 ms còn `ducksAfterUndo1=0` và đủ **`ballsAfterUndo1=3`** (0 quả mất). |
| **`pointercancel` gom tuyết & khuôn vịt** (`mobile 390×844`, DPR 3, Edge headless CDP) | **PASS** | Hủy gom trên bãi trống: `rollCancelTracks=0`, `rollCancelBalls=0`, `rollCancelUndoDisabled=true`. Hủy dập vịt: `duckCancelDucks=0`, `duckCancelUndoDisabled=true`, `consoleErrors=[]`, `exceptions=[]`. |
| Thiết bị cảm ứng vật lý iOS / Android thật | **NOT VERIFIED** | Chưa có thiết bị thật kết nối trong môi trường; mới kiểm thử trên Edge headless CDP. |

---

## Lịch sử Vòng 1 — TASK-005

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
