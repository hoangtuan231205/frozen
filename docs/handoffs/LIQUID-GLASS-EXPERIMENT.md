# LIQUID-GLASS-EXPERIMENT — Báo Cáo Thử Nghiệm Liquid Glass UI (HTX Frontend)

> **Ngày thực hiện:** 2026-12-17  
> **Vai trò:** Developer (Antigravity)  
> **Chế độ làm việc:** `SINGLE_AGENT`  
> **Branch:** `experiment/liquid-glass-ui` (Baseline: `e14b2c4`)  
> **Trạng thái nghiệm thu:** **Phase 1 Accepted by Project Owner** (chưa tự triển khai Phase 2; giữ nguyên nhánh `experiment/liquid-glass-ui`, chưa merge/push/deploy).  
> **Phạm vi:** Chỉ thay đổi Frontend (`HTX-FE/`) và tài liệu thử nghiệm (`docs/handoffs/LIQUID-GLASS-EXPERIMENT.md`). Không thay đổi Backend, DB, Auth, SSE, giỏ hàng, đơn hàng, COD, rating/ranking logic hay TASK-013.

---

## 1. Phiên Bản & Dependency Đã Cài Đặt

### 1.1. Tương thích nền tảng (đã kiểm tra trước khi cài)
- **React / React DOM:** `19.1.0` (đạt yêu cầu React 19, không nâng cấp)
- **Tailwind CSS:** `4.1.7` (`@tailwindcss/vite`, đạt yêu cầu Tailwind CSS v4, không nâng cấp)
- **Vite:** `6.3.5` (runtime `6.4.6`)
- **TypeScript:** `~5.8.3`
- **Path alias:** `@/* -> ./src/*` (đồng bộ trong `vite.config.ts`, `tsconfig.app.json`, `components.json`)

### 1.2. Cài đặt từ shadcn Registry chính thức
- **Lệnh thực thi (trong `HTX-FE/`):**
  ```bash
  npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/button.json --yes
  ```
- **Dependency mới trong `HTX-FE/package.json`:**
  - `@ui-sdk/core`: `^0.1.0-beta.13`
  - `@ui-sdk/react`: `^0.1.0-beta.13`
- **File Liquid Glass được cài nguyên bản (không chỉnh sửa nội dung bên trong):**
  - `HTX-FE/src/components/liquid-glass/dom-snapshot.ts`
  - `HTX-FE/src/components/liquid-glass/engine.ts`
  - `HTX-FE/src/components/liquid-glass/glass-button.tsx`
  - `HTX-FE/src/components/liquid-glass/glass-layer.tsx`
- **Component hiện có:** `HTX-FE/src/components/ui/button.tsx` được giữ nguyên 100%, không bị ghi đè.

---

## 2. Danh Sách File Thay Đổi

### File mới tạo
1. `HTX-FE/src/components/liquid-glass/dom-snapshot.ts` *(cài từ shadcn registry)*
2. `HTX-FE/src/components/liquid-glass/engine.ts` *(cài từ shadcn registry)*
3. `HTX-FE/src/components/liquid-glass/glass-button.tsx` *(cài từ shadcn registry)*
4. `HTX-FE/src/components/liquid-glass/glass-layer.tsx` *(cài từ shadcn registry)*
5. `HTX-FE/src/lib/featureFlags.ts` — đọc `VITE_ENABLE_LIQUID_GLASS` (hỗ trợ `?liquidGlass=true|false` ở môi trường `DEV`) và hàm `supportsWebGL2()`.
6. `HTX-FE/.env.example` — khai báo mặc định `VITE_ENABLE_LIQUID_GLASS=false` (không chứa secret).
7. `HTX-FE/public/images/liquid-glass-agri-bg.svg` — ảnh minh họa nông sản cục bộ (same-origin, không CORS) cho trang demo.
8. `HTX-FE/src/features/dev/pages/LiquidGlassDemoPage.tsx` — trang lab `/dev/liquid-glass`.
9. `HTX-FE/src/features/home/components/LiquidGlassLinkButton.tsx` — wrapper lazy-loading (`React.lazy`) + `ErrorBoundary` + `Suspense` + WebGL2 fallback cho CTA trang chủ.
10. `docs/handoffs/LIQUID-GLASS-EXPERIMENT.md` — báo cáo bàn giao này.

### File cập nhật
1. `HTX-FE/package.json` & `HTX-FE/package-lock.json` — thêm `@ui-sdk/core`, `@ui-sdk/react`.
2. `HTX-FE/eslint.config.js` — thêm `"src/components/liquid-glass"` vào `ignores` để không phải sửa mã nguồn vendored của thư viện.
3. `HTX-FE/src/vite-env.d.ts` — khai báo kiểu `VITE_ENABLE_LIQUID_GLASS`.
4. `HTX-FE/src/constants/routes.ts` — thêm `DEV_LIQUID_GLASS: "/dev/liquid-glass"`.
5. `HTX-FE/src/app/router.tsx` — gắn route lazy `/dev/liquid-glass` chỉ khi `import.meta.env.DEV === true` (tự động loại bỏ khỏi production build).
6. `HTX-FE/src/features/home/components/AdvertisingBannerCarousel.tsx` — áp dụng `LiquidGlassLinkButton` cho **1 nút CTA chính trên Hero Banner** (giữ nguyên màu vàng đồng `#c99b50`, nhãn, icon `ArrowRight` và link).
7. `HTX-FE/src/features/home/components/CooperativeRegistrationCTA.tsx` — áp dụng `LiquidGlassLinkButton` cho **1 nút CTA trên Banner đăng ký gian hàng HTX** (giữ nguyên màu xanh HTX `#174d32`, nhãn, icon `Store` và link).

---

## 3. Route Demo & Cách Bật/Tắt Liquid Glass

### 3.1. Route demo (Development-only)
- **URL:** `http://localhost:5173/dev/liquid-glass`
- Chỉ đăng ký trong `router.tsx` khi `import.meta.env.DEV === true`. Ở production build, route này không tồn tại (rơi về `NotFoundPage`) và code demo bị tree-shake hoàn toàn.
- Gồm đủ 10 hạng mục thử nghiệm: Clear Glass, Tinted Glass (bảng màu HTX), 4 kích thước (`sm/md/lg/xl`), Lucide Icon (`start`/`end`/icon-only), hover/press/pull (`pull={true}` vs `pull={false}`), trạng thái `disabled`, điều hướng React Router (`asChild` + `<Link>`), nền gradient xanh HTX, nền ảnh nông sản, và so sánh trực tiếp với `Button` shadcn/ui hiện tại.

### 3.2. Cách bật/tắt trên Trang chủ
- **Mặc định (Tắt):** `VITE_ENABLE_LIQUID_GLASS=false` (hoặc không khai báo trong `.env`). Khi tắt, giao diện giữ nguyên 100% nút `<Link>` cũ và **không tải** chunk JS Liquid Glass (`0 bytes`, `0 canvas`).
- **Bật qua biến môi trường:** Đặt `VITE_ENABLE_LIQUID_GLASS=true` trong `HTX-FE/.env.local` và khởi động lại Vite dev server / rebuild.
- **Xem nhanh ở môi trường DEV:** Mở `http://localhost:5173/?liquidGlass=true` (bật) hoặc `http://localhost:5173/?liquidGlass=false` (tắt) mà không cần sửa `.env`.

---

## 4. Bằng Chứng Screenshot Trước / Sau

- **Baseline (Trước khi sửa — `artifacts/liquid-glass/before/`):**
  - `artifacts/liquid-glass/before/home-1440x900.png`
  - `artifacts/liquid-glass/before/home-768x1024.png`
  - `artifacts/liquid-glass/before/home-375x812.png`
  - `artifacts/liquid-glass/before/home-320x568.png`
- **Sau triển khai (`artifacts/liquid-glass/after/`):**
  - `artifacts/liquid-glass/after/demo-1440x900.png` *(đã chụp lại sau Self-fix vòng 1 cải thiện độ tương phản nút Clear Glass trên nền gradient tối HTX)*
  - `artifacts/liquid-glass/after/home-flag-off-1440x900.png` *(xác nhận giữ nguyên 100% UI cũ khi flag OFF)*
  - `artifacts/liquid-glass/after/home-1440x900.png` *(flag ON — Hero CTA Liquid Glass vàng đồng)*
  - `artifacts/liquid-glass/after/home-1280x800.png`
  - `artifacts/liquid-glass/after/home-768x1024.png`
  - `artifacts/liquid-glass/after/home-375x812.png`
  - `artifacts/liquid-glass/after/home-320x568.png`

> **Lưu ý:** Không commit thư mục ảnh `artifacts/liquid-glass/` vào Git để tránh ảnh dung lượng lớn trong repository.

---

## 5. Playwright MCP Verification & Self-Fix

### 5.1. Danh sách Playwright MCP tools đã thực sự gọi
1. `browser_navigate`
2. `browser_snapshot`
3. `browser_take_screenshot`
4. `browser_resize`
5. `browser_click`
6. `browser_hover`
7. `browser_press_key`
8. `browser_type`
9. `browser_evaluate`
10. `browser_console_messages`
11. `browser_network_requests`
12. `browser_emulate_media`

### 5.2. Kết quả kiểm thử tương tác trên `/dev/liquid-glass` & Trang chủ
- **WebGL2 & Khúc xạ:** `webgl2Supported: true`; Clear Glass & Tinted Glass render canvas thực tế (`data-glass-host`, `data-glass-ready`).
- **Self-fix vòng 1 (Inspect → Fix → Verify):** Khi kiểm tra ảnh chụp `demo-1440x900.png` lần đầu, nút Clear Glass `"Xem gian hàng HTX"` trên nền gradient xanh tối nhận `data-glass-tone="light"` khiến chữ bị tối trên nền xanh đậm. Đã bổ sung nền dự phòng `bg-[#174D32]` cho container gradient và `!text-white` cho nút Clear Glass trên nền tối, sau đó chụp lại xác nhận độ tương phản rõ nét.
- **Hover, Click & Keyboard Navigation:** `browser_hover` + `browser_click` trên `"Khám phá sản phẩm"` cập nhật `Clicks: 1`; nhấn `Tab` chuyển focus sang `"Xem gian hàng HTX"` và nhấn `Enter` cập nhật `Clicks: 2`.
- **Disabled state:** 3 nút disabled trên trang demo đều mang thuộc tính `[disabled]` chuẩn, không kích hoạt sự kiện click.
- **React Router `asChild`:** Click `"Đi tới Sản phẩm"` điều hướng SPA mượt sang `/products`, toàn bộ canvas WebGL giải phóng về `0`.
- **Reduced motion:** `browser_emulate_media({ reducedMotion: "reduce" })` xác nhận media query `prefers-reduced-motion: reduce` khớp (`Reduced Motion: Bật`), engine tự đóng băng hiệu ứng động.
- **Feature flag bật/tắt:**
  - Flag OFF (`/`): `hostCount: 0`, `canvasCount: 0`, `loadedLiquidGlassResources: []`.
  - Flag ON (`/?liquidGlass=true`): `hostCount: 2` (Hero Banner CTA + Cooperative Registration CTA), `canvasCount: 2`, `0` WebGL trên `ProductCard`.

### 5.3. Kiểm tra hồi quy TASK-013 (Playwright MCP)
- **Trang chủ `"Sản phẩm được yêu thích"`:** PASS — hiển thị tiêu đề, danh sách `ProductCard` có sao và số lượt đánh giá `(2)`, `(1)`, `(2)`; `glassInSection: 0`.
- **Nút `"Xem tất cả"`:** PASS — click `a[href="/products?sort=rating_desc"]` điều hướng đúng tới `/products?sort=rating_desc`.
- **Rating sort:** PASS — select `"Sắp xếp sản phẩm"` giữ đúng giá trị `rating_desc`, gọi `GET /api/products?status=ACTIVE&page=0&size=12&sortBy=rating&sortDir=desc => 200 OK`.
- **Header search giữ rating sort:** PASS — nhập `"gạo"` và nhấn Enter điều hướng tới `/products?q=g%E1%BA%A1o&sort=rating_desc` và gọi `GET /api/products?keyword=g%E1%BA%A1o&status=ACTIVE&page=0&size=12&sortBy=rating&sortDir=desc => 200 OK`.

---

## 6. Responsive Evidence (`scrollWidth` vs `clientWidth`)

| Viewport | Baseline Trang chủ | Sau triển khai (Flag ON) | Trạng thái nút Liquid Glass |
|---|---:|---:|---|
| `1440x900` | `1425 / 1425` (no overflow) | `1425 / 1425` (no overflow) | Không tràn ngang |
| `1280x800` | — | `1265 / 1265` (no overflow) | Không tràn ngang |
| `768x1024` | `753 / 753` (no overflow) | `753 / 753` (no overflow) | Không tràn ngang |
| `375x812` | `360 / 360` (no overflow) | `360 / 360` (no overflow) | Không tràn ngang |
| `320x568` | `310 / 305` (**+5px pre-existing**) | `310 / 305` (**+5px pre-existing**) | Hero CTA `right: 273 <= 305`, HTX CTA `right: 289 <= 305` (**không tràn ngang**) |

> **Ghi nhận minh bạch ở `320x568`:** Trên Windows desktop (thanh cuộn dọc chiếm 15px, còn `clientWidth = 305px`), nút `"Đăng ký"` bên phải `PublicHeader` vốn đã vượt 5px (`right: 310`) ngay từ baseline `e14b2c4`. Thử nghiệm Liquid Glass không gây thêm tràn ngang và không dùng `overflow-x-hidden` để che lỗi layout.

---

## 7. Console & Network Evidence

- **Console (`/dev/liquid-glass` và `/?liquidGlass=true`):** `0` lỗi JavaScript, `0` lỗi WebGL/shader, `0` lỗi CORS, `0` warnings. *(Ở phiên tải baseline ban đầu có 1 lỗi 404 `/favicon.ico` có sẵn của dự án, không liên quan đến Liquid Glass).*
- **Network:**
  - Khi flag OFF (`/`): Không phát sinh bất kỳ request nào tới `liquid-glass` hoặc `@ui-sdk`.
  - Khi flag ON (`/?liquidGlass=true`) và `/dev/liquid-glass`: Toàn bộ API Backend (`/api/categories?tree=true`, `/api/products/top-rated?page=0&size=8`, `/api/users/public-stores`, `/api/products?...`) trả `200 OK`. Các request `net::ERR_ABORTED` lúc đầu mount là hành vi `AbortController` bình thường của React StrictMode ở chế độ dev.

---

## 8. Performance Before / After

| Chỉ số | Baseline (`e14b2c4`) | Sau triển khai | Ghi chú |
|---|---:|---:|---|
| `dist/index.html` | `0.73 kB` (`0.43 kB` gzip) | `0.73 kB` (`0.43 kB` gzip) | Không đổi |
| Main CSS (`index-*.css`) | `94.83 kB` (`15.37 kB` gzip) | `103.57 kB` (`16.67 kB` gzip) | `+8.74 kB` (`+1.30 kB` gzip) |
| Main JS (`index-*.js`) | `2,388.69 kB` (`633.13 kB` gzip) | `2,391.24 kB` (`634.43 kB` gzip) | `+2.55 kB` (`+1.30 kB` gzip) |
| **Liquid Glass lazy chunk** (`glass-button-*.js`) | `0 kB` | **`145.02 kB` (`54.47 kB` gzip)** | Chỉ tải khi flag bật & có WebGL2 |
| `announce-*.js` (UI SDK a11y chunk) | `0 kB` | `0.75 kB` (`0.47 kB` gzip) | Lazy chunk phụ của `@ui-sdk` |
| Số `<canvas>` trên trang chủ (Flag OFF) | `0` | `0` | Giữ nguyên |
| Số `<canvas>` trên trang chủ (Flag ON) | `0` | `2` | Chỉ trên 2 nút CTA banner |
| Số `<canvas>` trên `ProductCard` | `0` | `0` | Không áp dụng WebGL hàng loạt |
| WebGL context lifecycle khi chuyển route | — | Giải phóng về `0 canvas` | Đã kiểm chứng `/dev/liquid-glass -> /products` và `/?liquidGlass=true -> /products?sort=rating_desc` |

---

## 9. Kết Quả Typecheck, Lint, Build

- `npm run typecheck` (`tsc -b --noEmit`): **PASS (0 errors)**
- `npm run lint` (`eslint .`): **PASS (0 errors, 4 pre-existing warnings** tại `CommerceBadges.tsx` và `ProductDraftContext.tsx`)
- `npm run build` (`tsc -b && vite build`): **PASS** (`2532 modules transformed`, built in `21.48s`)

---

## 10. Not Verified

Các hạng mục sau **chưa được kiểm chứng** trong phiên này (đặc biệt là hiệu năng trên thiết bị thực):
- **Hiệu năng trên thiết bị di động vật lý thật (Android tầm trung / iOS):** Chưa đo FPS thực tế, frame drops, thời gian dựng WebGL2 shader, mức tiêu thụ pin, RAM/VRAM GPU và nhiệt độ thiết bị khi cuộn hoặc tương tác kéo thả (`pull`). Không suy diễn hiệu năng mobile thực tế từ viewport 375px/320px của Chrome desktop.
- **Long tasks & profiler GPU trên thiết bị yếu / cấu hình thấp:** Chưa đo bài kiểm tra tải kéo dài trên máy không có GPU rời hoặc trình duyệt bật chế độ tiết kiệm pin.
- **Kiểm thử cross-browser:** Chưa kiểm thử trên **Safari (WebKit)**, **Firefox (Gecko)** và **Microsoft Edge**.
- **Mô phỏng lỗi WebGL2 ở cấp hardware:** Nhánh fallback `supportsWebGL2()` và `LiquidGlassErrorBoundary` đã được cài đặt, nhưng chưa chạy test trên trình duyệt bị tắt WebGL2 ở cấp phần cứng hoặc sự kiện `webglcontextlost` kéo dài.

---

## 11. Cách Rollback

1. **Rollback tức thời không sửa code (khuyến nghị):** Đảm bảo `VITE_ENABLE_LIQUID_GLASS=false` (hoặc xóa biến này khỏi `.env.local`). Trang chủ lập tức quay về 100% nút `<Link>` gốc và không tải chunk Liquid Glass.
2. **Rollback toàn bộ nhánh thử nghiệm về baseline `e14b2c4`:**
   - Chuyển về nhánh chính hoặc reset nhánh thử nghiệm (chỉ thực hiện khi Project Owner quyết định):
     ```bash
     git checkout main
     # hoặc xóa nhánh experiment/liquid-glass-ui nếu không giữ lại
     ```

---

## 12. Đề Xuất Vị Trí Áp Dụng Liquid Glass Tiếp Theo (Nếu Project Owner Duyệt)

1. **Giữ nguyên nguyên tắc "Ít nhưng đắt giá" (Selective WebGL):** Chỉ áp dụng cho tối đa 1–3 điểm nhấn CTA trên mỗi màn hình có nền ảnh/gradient giàu chi tiết.
2. **Ứng viên phù hợp tiếp theo:**
   - **Hero CTA & nút điều hướng chính trên Banner trang chủ** (đã thử nghiệm — Tinted Gold `#c99b50` rất hài hòa với nền xanh HTX).
   - **Nút hành động chính trên Trang chi tiết gian hàng HTX (`StoreDetailPage`)** nếu có ảnh bìa gian hàng (Clear Glass hoặc Tinted Emerald).
   - **Bộ lọc chuyển tab dạng pill (`GlassTabs`)** cho một vùng nổi bật duy nhất (ví dụ chuyển tab danh mục nổi bật trên trang chủ), nhưng cần đo thêm chi phí bundle & hiệu năng trước khi cài thêm component.
3. **Không nên áp dụng:** `ProductCard`, danh sách sản phẩm dày đặc, bảng quản trị (`HTXLayout`/`AdminLayout`), và các form nhiều nút bấm.
