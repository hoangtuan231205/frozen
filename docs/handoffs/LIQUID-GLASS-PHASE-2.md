# LIQUID-GLASS-PHASE-2 — Báo Cáo Thử Nghiệm Public Header & Navigation

> **Ngày thực hiện:** 2026-12-17  
> **Vai trò:** Developer (Antigravity)  
> **Chế độ làm việc:** `SINGLE_AGENT`  
> **Branch:** `experiment/liquid-glass-ui`  
> **Baseline:** `a3fca62` (Phase 1 Accepted by Project Owner)  
> **Trạng thái:** Chờ Project Owner kiểm tra giao diện và nghiệm thu (chưa commit, chưa merge/push/deploy, chưa triển khai Phase 3).

---

## 1. Baseline `a3fca62`

- Đã xác minh `HEAD = a3fca62` trước khi triển khai.
- File Backend ngoài phạm vi (`task/src/test/java/com/example/task/ProductModerationIntegrationTests.java`) chỉ được kiểm tra bằng lệnh `git diff --stat` read-only — **không sửa, không restore, không stage/commit**.
- Báo cáo Phase 1 (`docs/handoffs/LIQUID-GLASS-EXPERIMENT.md`) và toàn bộ thư mục `.agents/`, `artifacts/`, `skills-lock.json`, các báo cáo `TASK-*` được giữ nguyên vẹn.

---

## 2. Component Được Cài & Tái Sử Dụng

- **Tái sử dụng 100% từ Phase 1:** `GlassButton` (`src/components/liquid-glass/glass-button.tsx`), `@ui-sdk/core` & `@ui-sdk/react` (`^0.1.0-beta.13`). **Không cài thêm dependency mới** và không ghi đè bất kỳ file nào của Phase 1.
- **Lý do không cài `GlassDropdownMenu` cho `AccountMenu` (theo mục 5.5):**
  - Theo tài liệu chính thức (`docs/dropdown-menu.md`), `GlassDropdownMenu` được thiết kế cho danh sách ngắn các hành động đơn giản (Rename/Duplicate/Delete) và ẩn nút trigger khi mở (`over="center"`).
  - Trong khi đó, `AccountMenu` của HTX chứa khối thông tin định danh phong phú (`fullName`, `VerifiedBadge`, `email`, `CooperativeStatusBadge`), tối đa 9 mục điều hướng theo role (`Link`), nút bất đồng bộ `"Đồng bộ trạng thái tài khoản"` giữ trạng thái loading tại chỗ, và neo sát mép phải Header.
  - Do đó, giữ nguyên dropdown panel của `AccountMenu` (bổ sung click-outside, phím `Escape` + khôi phục focus về trigger, giới hạn `max-w-[calc(100vw-1rem)]`), đồng thời nâng cấp nút trigger bằng `GlassButton` khi flag ON (chỉ truyền `useLiquidGlass` từ `PublicHeader`, không ảnh hưởng `HTXLayout`/`AdminLayout`).

---

## 3. Danh Sách File Thay Đổi (Phase 2)

### File mới tạo
1. `HTX-FE/src/components/common/LiquidGlassButton.tsx` — wrapper dùng chung cho `<button>` và `<Link>`, hỗ trợ lazy-loading `React.lazy`, `ErrorBoundary`, `Suspense`, fallback WebGL2 và đảm bảo không render trùng 2 bộ control trong DOM.
2. `docs/handoffs/LIQUID-GLASS-PHASE-2.md` — báo cáo bàn giao Phase 2 này.

### File cập nhật
1. `HTX-FE/src/lib/featureFlags.ts` — lưu DEV override (`?liquidGlass=true|false`) vào `sessionStorage` (`htx_dev_liquid_glass_override`) để trạng thái flag nhất quán khi điều hướng sang mọi trang public (`/products`, `/stores`, `/contact`...).
2. `HTX-FE/src/layouts/components/PublicHeader.tsx` — cải thiện Header trong mờ nhẹ theo trạng thái đứng đầu trang / cuộn trang (`isScrolled`), thanh tìm kiếm pill + nút `"Tìm kiếm"` `GlassButton` (40px), nút Giỏ hàng `GlassButton` (giữ nguyên badge ngoài canvas), nút Đăng nhập/Đăng ký `GlassButton` trên `sm+`, nút menu mobile `GlassButton` khi `< lg`, loại bỏ canvas ẩn bằng `isSmUp`/`isMdUp`/`isLgUp`, tối ưu khoảng cách giúp **0px tràn ngang ở 320px** mà không dùng `overflow-x-hidden`.
3. `HTX-FE/src/features/notifications/components/NotificationBell.tsx` — thêm prop tùy chọn `useLiquidGlass` (mặc định `false`) để nâng cấp nút trigger chuông thông báo trong `PublicHeader` mà giữ nguyên badge số chưa đọc, `NotificationDropdown`, SSE realtime và không ảnh hưởng `HTXLayout`/`AdminLayout`.
4. `HTX-FE/src/features/auth/components/AccountMenu.tsx` — thêm prop tùy chọn `useLiquidGlass` (mặc định `false`) cho nút trigger, bổ sung click-outside, `Escape` + focus restoration, và `max-w-[calc(100vw-1rem)]`.

---

## 4. Bằng Chứng Screenshot Trước / Sau

- **Baseline Phase 1 (`artifacts/liquid-glass/phase-2/before/`):**
  - `home-flag-off-1440x900.png`
  - `home-flag-on-1440x900.png`
  - `home-flag-on-1280x800.png`
  - `home-flag-on-768x1024.png`
  - `home-flag-on-375x812.png`
  - `home-flag-on-320x568.png`
- **Sau triển khai Phase 2 (`artifacts/liquid-glass/phase-2/after/`):**
  - `home-flag-off-1440x900.png` *(xác nhận giữ nguyên 100% giao diện cũ khi flag OFF)*
  - `home-flag-on-1440x900.png` *(Header Liquid Glass ở đầu trang)*
  - `home-flag-on-scrolled-1440x900.png` *(Header sticky trong mờ khi cuộn trang `scrollY = 450px`)*
  - `home-flag-on-1280x800.png`
  - `home-flag-on-768x1024.png`
  - `home-flag-on-375x812.png`
  - `home-mobile-menu-375x812.png` *(Menu mobile mở với đủ điều hướng và nút Đăng nhập/Đăng ký)*
  - `home-flag-on-320x568.png` *(0px tràn ngang)*

---

## 5. Playwright MCP Evidence & Self-Fix

- **Các tool Playwright MCP đã trực tiếp sử dụng:** `browser_navigate`, `browser_navigate_back`, `browser_snapshot`, `browser_take_screenshot`, `browser_resize`, `browser_evaluate`, `browser_hover`, `browser_click`, `browser_type`, `browser_press_key`, `browser_console_messages`, `browser_network_requests`, `browser_emulate_media`.
- **Self-fix vòng 1 (Inspect → Fix → Verify):** Ở lần đo đầu tiên trên `1440x900`, nút `"Mở menu"` (`lg:hidden`) vẫn mount 1 `<canvas>` ẩn (`width: 0, height: 0`). Đã bổ sung `isMdUp` và `isLgUp` trong `PublicHeader.tsx` để chỉ bật `GlassButton` khi control thực sự hiển thị theo breakpoint → giảm số canvas trên desktop từ `7` xuống `6` (Trang chủ) và `4` (các trang public khác), trên mobile `375px/320px` chỉ còn `1` canvas ở Header (`3` tổng trên Trang chủ).

---

## 6. Responsive Measurements

| Viewport | `scrollWidth / clientWidth` | Horizontal Overflow | Header Height | Tổng Canvas (Trang chủ, Flag ON) |
|---|---:|---|---:|---:|
| `1440x900` | `1425 / 1425` | **false (0px)** | `110px` (0 shift) | `6` (4 Header + 2 Banner) |
| `1280x800` | `1265 / 1265` | **false (0px)** | `110px` (0 shift) | `6` (4 Header + 2 Banner) |
| `768x1024` | `753 / 753` | **false (0px)** | `65px` | `7` (5 Header + 2 Banner) |
| `375x812` | `360 / 360` | **false (0px)** | `65px` | `3` (1 Header + 2 Banner) |
| `320x568` | `305 / 305` | **false (0px)** *(đã xử lý dứt điểm +5px từ baseline)* | `65px` | `3` (1 Header + 2 Banner) |

- **Kiểm tra khoảng cách & chiều cao hàng desktop (`1440x900`):**
  - `Tìm kiếm`: `103x40px`, `Giỏ hàng`: `40x40px`, `Đăng nhập`: `118x40px` (`right: 1223`), `Đăng ký`: `97x40px` (`left: 1231`, khoảng cách chính xác **8px**).

---

## 7. Interaction Evidence

- **Hover & Click Giỏ hàng (Guest):** Mở `dialog "Bạn cần đăng nhập"` đúng luồng hiện tại; đóng dialog thành công.
- **Tìm kiếm qua nút `Tìm kiếm` GlassButton và phím `Enter`:** Hoạt động đồng nhất, điều hướng SPA chuẩn xác.
- **Mở/đóng Menu mobile (`375x812`):** Toggle `aria-expanded` và `aria-label` (`"Mở menu"` ↔ `"Đóng menu"`) chuẩn, không phát sinh WebGL trong drawer.
- **Reduced motion:** Đã kiểm thử `browser_emulate_media({ reducedMotion: "reduce" })` và khôi phục `no-preference`, không phát sinh lỗi.
- **Role-based / Authenticated flows (`NotificationBell`, `AccountMenu`):** Code đã được tích hợp và giữ nguyên nghiệp vụ/SSE/role checks; luồng runtime với tài khoản đăng nhập thật được ghi nhận ở mục **Not Verified** do không sử dụng tài khoản production/fixture ghi dữ liệu trong phiên này.

---

## 8. Console & Network

- **Console (`/?liquidGlass=true`, `/products`, `/stores`):** `0` errors, `0` warnings, không có lỗi WebGL, shader hay CORS.
- **Network:** Không phát sinh polling mới, SSE mới hay API tìm kiếm trên từng phím nhập. Các API backend trả `200 OK`.

---

## 9. Feature Flag ON / OFF

- **Flag OFF (`/?liquidGlass=false` hoặc mặc định `VITE_ENABLE_LIQUID_GLASS=false`):**
  - `hostCount: 0`, `canvasCount: 0`, `headerHeight: 110px`, `loadedLiquidGlass: []` (0 bytes chunk Liquid Glass tải về trong phiên mới).
- **Flag ON (`/?liquidGlass=true`):**
  - Lưu DEV override vào `sessionStorage`, giữ trạng thái nhất quán khi chuyển giữa `/` → `/products?sort=rating_desc` → `/stores`.
  - Tắt lại bằng `/?liquidGlass=false` giải phóng toàn bộ về `0 canvas`, `0 host`.

---

## 10. Bundle Size & Hiệu Năng

| Chỉ số | Phase 1 (`a3fca62`) | Phase 2 | Chênh lệch |
|---|---:|---:|---:|
| `dist/index.html` | `0.73 kB` (`0.43 kB` gzip) | `0.73 kB` (`0.43 kB` gzip) | `0` |
| Main CSS (`index-*.css`) | `103.57 kB` (`16.67 kB` gzip) | `105.43 kB` (`16.85 kB` gzip) | `+1.86 kB` (`+0.18 kB` gzip) |
| Main JS (`index-*.js`) | `2,391.24 kB` (`634.43 kB` gzip) | `2,396.25 kB` (`635.59 kB` gzip) | `+5.01 kB` (`+1.16 kB` gzip) |
| Lazy chunk `glass-button-*.js` | `145.02 kB` (`54.47 kB` gzip) | `145.02 kB` (`54.47 kB` gzip) | **`0.00 kB`** |
| Lazy chunk `announce-*.js` | `0.75 kB` (`0.47 kB` gzip) | `0.75 kB` (`0.47 kB` gzip) | `0.00 kB` |
| WebGL lifecycle đa tuyến đường | — | `6` (`/`) → `4` (`/products`) → `4` (`/stores`) → `0` (Flag OFF) | **Không tích lũy canvas** |
| Layout shift Header (OFF vs ON) | `110px` | `110px` | **`0px`** |

---

## 11. TASK-013 Regression (Playwright MCP)

- **Top-rated products & `ProductCard`:** PASS — hiển thị sao và số lượt đánh giá, `0` WebGL trên `ProductCard`.
- **`Xem tất cả`:** PASS — điều hướng tới `/products?sort=rating_desc`.
- **Rating sort & Header search:** PASS — tìm `"gạo"` bằng nút GlassButton `"Tìm kiếm"` giữ `sort=rating_desc` (`/products?q=g%E1%BA%A1o&sort=rating_desc`).
- **Reset pagination từ trang 2:** PASS — từ `/products?sort=rating_desc&page=2`, tìm `"trà"` bằng `Enter` chuyển về `/products?q=tr%C3%A0&sort=rating_desc` và gửi `GET /api/products?keyword=tr%C3%A0&status=ACTIVE&page=0&size=12&sortBy=rating&sortDir=desc => 200 OK`.
- **Back/Forward:** PASS — `goBack()` khôi phục đúng `/products?sort=rating_desc&page=2` và giữ select `"Đánh giá cao nhất"`.
- **320px không tràn ngang:** PASS (`305 / 305`).

---

## 12. Typecheck, Lint, Build

- `npm run typecheck`: **PASS (0 errors)**
- `npm run lint`: **PASS (0 errors, 0 new warnings**; giữ nguyên 4 warning sẵn có tại `CommerceBadges.tsx` và `ProductDraftContext.tsx`)
- `npm run build`: **PASS** (`2533 modules transformed`, built in `23.44s`)

---

## 13. Not Verified

- **Luồng người dùng đã đăng nhập thực tế (Customer / HTX / Admin):** Chưa chạy kiểm thử tương tác trực tiếp `NotificationBell` (mở dropdown, badge chưa đọc realtime SSE) và `AccountMenu` (mở/đóng, click outside, Escape, role navigation, đăng xuất) do chưa có tài khoản fixture test an toàn được cung cấp trong phiên này.
- **Hiệu năng thiết bị di động vật lý thật:** Chưa đo FPS thực tế, mức sử dụng GPU, RAM/VRAM, pin và nhiệt độ trên Android/iOS thật (không suy diễn từ viewport Chrome desktop).
- **Cross-browser:** Chưa kiểm thử trên Safari (WebKit), Firefox và Edge.

---

## 14. Git Status (Chưa Commit Phase 2)

Các thay đổi Phase 2 đang nằm trong working tree nhánh `experiment/liquid-glass-ui` (trên `HEAD a3fca62`) chờ Project Owner xem giao diện và nghiệm thu trước khi commit.
