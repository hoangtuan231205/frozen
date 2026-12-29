# KIẾN TRÚC HỆ THỐNG — SNOWY LITTLE WORLD

> **Cập nhật lần cuối:** 2026-12-29  
> **Stack:** TypeScript + Vite + HTML/CSS + Canvas 2D (Frontend only — đã gỡ bỏ hoàn toàn Rust/WebAssembly)

---

## 1. Kiến trúc tổng thể

Snowy Little World là ứng dụng web **interactive winter sandbox** chạy hoàn toàn phía client (không backend, không database, không đăng nhập). Kiến trúc được tách thành 3 lớp rõ ràng, phụ thuộc một chiều:

```mermaid
flowchart TD
    UI["index.html + src/styles.css\n(Full-screen Canvas + Minimal HUD)"]
    MAIN["src/main.ts\n(DOM bootstrap, rAF loop, Resize/DPR, Pointer Events, HUD bindings)"]
    ENGINE["src/engine/app.ts + src/engine/scene.ts\n(Engine thuần TS: dt clamp, Viewport, SceneId, PointerState)"]
    INDOOR["src/scenes/indoor.ts\n(IndoorScene)"]
    OUTDOOR["src/scenes/outdoor.ts\n(OutdoorScene)"]

    UI --> MAIN
    MAIN --> ENGINE
    ENGINE --> INDOOR
    ENGINE --> OUTDOOR
```

---

## 2. Phân lớp trách nhiệm

### 2.1. Lớp Bootstrap & DOM (`index.html`, `src/styles.css`, `src/main.ts`)
- **Full-screen viewport & Mobile UX:**
  - Dùng `100vw` / `100dvh`, `overflow: hidden`, `overscroll-behavior: none`, `touch-action: none` trên `#world-canvas`, cùng `viewport-fit=cover` và `env(safe-area-inset-*)` cho HUD trên iPhone/Android.
  - Theo dõi thay đổi kích thước qua `window.resize`, `window.visualViewport.resize`, `orientationchange` và thay đổi mật độ điểm ảnh qua `window.matchMedia('(resolution: ...dppx)')`.
- **Game Loop:**
  - Một vòng lặp `requestAnimationFrame` duy nhất có guard (`rafId`), tự dừng khi `pagehide` và khôi phục khi `pageshow`.
- **Unified Pointer Events:**
  - Đăng ký `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `lostpointercapture` trên canvas.
  - Chuẩn hóa tọa độ về không gian CSS pixel của canvas (`clientX - rect.left`, `clientY - rect.top`), phân loại `mouse` / `touch` / `pen` và dùng `setPointerCapture` cho kéo thả mượt mà.

### 2.2. Lớp Engine thuần TypeScript (`src/engine/scene.ts`, `src/engine/app.ts`)
- Không truy cập trực tiếp `window` hay `document`, nhờ đó chạy unit test trực tiếp bằng `node --test` (Node 24 native TypeScript, 0 dependency ngoài).
- **`Viewport` & DPR:**
  - Clamp `dpr` trong `[MIN_DPR = 1, MAX_DPR = 2]` để cân bằng độ sắc nét trên màn hình Retina (`dpr = 3`) và hiệu năng/bộ nhớ Canvas 2D trên thiết bị di động.
  - Tính `backingWidth`, `backingHeight` và `orientation` (`portrait` | `landscape`).
- **`Engine`:**
  - `advanceTimestamp(timestampMs)`: tính `dt` theo giây, clamp tối đa `MAX_DT_SEC = 0.05s` để tránh nhảy khung khi người dùng chuyển tab hoặc thu nhỏ ứng dụng.
  - Giữ đồng thời cả hai instance `indoor: IndoorScene` và `outdoor: OutdoorScene` trong suốt vòng đời ứng dụng (bảo toàn trạng thái khi chuyển cảnh, sẵn sàng cho `TASK-005`).
  - Khi chuyển cảnh (`setScene` / `toggleScene`): tự động hủy pointer đang hoạt động (nếu có) và chạy hiệu ứng fade-in nhẹ (`TRANSITION_DURATION_SEC = 0.25s`) **không reload trang**.
  - `render(ctx)`: áp dụng `ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0)` để mọi scene vẽ nhất quán theo tọa độ CSS pixel.

### 2.3. Lớp Scene (`src/scenes/indoor.ts`, `src/scenes/outdoor.ts`)
- Cả hai implement interface `Scene` (`update`, `render`, `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`).
- Hiện ở mức hoàn thiện `TASK-001` (nền phân biệt rõ 2 cảnh, khung kính ~88% ở Indoor và bãi tuyết ở Outdoor, sẵn sàng mở rộng tính năng tương tác ở `TASK-002` → `TASK-006`).

---

## 3. Lệnh kiểm chứng chuẩn

| Mục đích | Lệnh |
|---|---|
| Chạy dev server | `npm run dev` |
| Kiểm tra kiểu TypeScript | `npm run typecheck` |
| Chạy unit test | `npm test` |
| Build production (`dist/`) | `npm run build` |
| Xem trước bản build | `npm run preview` |

---

## 4. Quyết định kỹ thuật (ADR tóm tắt)

- **ADR-001 (2026-12-29) — Chuyển đổi từ Rust/WebAssembly sang TypeScript + Vite + Canvas 2D:** Theo chỉ đạo Project Owner, loại bỏ hoàn toàn tầng Rust/Wasm nhằm đơn giản hóa toolchain, giảm độ trễ build (`< 500ms`), tránh overhead biên giới JS↔Wasm cho Canvas 2D và thuận tiện phát triển tương tác Pointer Events trên desktop & mobile. Không giữ implementation song song.
- **ADR-002 — Giới hạn DPR ở `MAX_DPR = 2`:** Ngăn cấp phát buffer quá lớn (9x pixel ở `dpr = 3`) trên iPhone/Android màn hình cao, đảm bảo Canvas 2D mượt cho các hiệu ứng sương/tuyết/hạt ở `TASK-002` → `TASK-006`.
