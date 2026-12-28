# LIQUID-GLASS-PHASE-3 — Báo Cáo Mở Rộng Liquid Glass Public UI

> **Ngày thực hiện:** 2026-12-17  
> **Vai trò:** Developer (Antigravity)  
> **Chế độ làm việc:** `SINGLE_AGENT`  
> **Branch:** `experiment/liquid-glass-ui`  
> **Baseline:** Phase 1 committed tại `a3fca62` + toàn bộ thay đổi Phase 2 đang bảo toàn trong working tree (chưa commit Phase 2 & Phase 3, chờ Project Owner xem trực tiếp giao diện và nghiệm thu).  
> **Phạm vi khóa:** Chỉ thay đổi Frontend public UI (`HTX-FE/`) và tài liệu thử nghiệm. Không sửa Backend, PostgreSQL, Auth/JWT/SSE, giỏ hàng, đơn hàng, COD, rating/ranking logic, Admin Dashboard hay HTX Dashboard. Không sửa hay commit `task/src/test/java/com/example/task/ProductModerationIntegrationTests.java`.

---

## 1. Component Đã Cài & Dependency

- **Cài thêm từ shadcn Registry chính thức (`npx shadcn@4.24.1 add ...`):**
  - `tabs.json` → `HTX-FE/src/components/liquid-glass/glass-tabs.tsx`, `glass-lens.tsx`, `glass-counter.tsx`
  - `card.json` → `HTX-FE/src/components/liquid-glass/glass-card.tsx`
  - 3 file lõi Phase 1 (`dom-snapshot.ts`, `engine.ts`, `glass-layer.tsx`) được giữ nguyên bản (skipped, không ghi đè).
- **Dependency npm:** Không thêm dependency mới, không nâng cấp React (`19.1.0`), Tailwind CSS (`4.1.7`) hay `@ui-sdk/core` / `@ui-sdk/react` (`^0.1.0-beta.13`).

---

## 2. Hai Chế Độ Hiển Thị (`OFF` / `LITE` / `FULL`) & DEV Override

- Biến môi trường trong `HTX-FE/.env.example` và `HTX-FE/src/vite-env.d.ts`:
  - `VITE_ENABLE_LIQUID_GLASS=false` *(mặc định tắt cho production)*
  - `VITE_LIQUID_GLASS_MODE=lite` *(mặc định `lite` khi bật; không mặc định `full` cho production)*
- DEV override nhất quán qua `sessionStorage` trong `HTX-FE/src/lib/featureFlags.ts` (chỉ hoạt động khi `import.meta.env.DEV === true`):
  - **OFF:** `http://localhost:5173/?liquidGlass=false`
  - **LITE:** `http://localhost:5173/?liquidGlass=true&glassMode=lite`
  - **FULL:** `http://localhost:5173/?liquidGlass=true&glassMode=full`

---

## 3. Phân Biệt Rõ Thành Phần WebGL2 Thật vs CSS Glass Nhẹ

### 3.1. Sử dụng Liquid Glass WebGL2 thật (thư viện `bilalgursen/liquid-glass`)
- **`GlassButton` (lazy-loaded):**
  - PublicHeader (Phase 2): Tìm kiếm, Giỏ hàng, Đăng nhập, Đăng ký, NotificationBell, AccountMenu trigger, nút menu mobile (có giới hạn theo breakpoint `isSmUp`/`isMdUp`/`isLgUp`).
  - Homepage Banners (Phase 1): Hero Banner CTA (`#c99b50`), Cooperative Registration CTA (`#174d32`).
  - `SectionHeader` (`actionVariant="outline"`, ví dụ `"Xem tất cả sản phẩm"`).
  - `ProductFilters`: nút `"Áp dụng bộ lọc"` (`#174d32`).
  - `StoreListPage`: nút `"Tìm kiếm"` (`#174d32`).
  - `StoreBanner`: nút `"Liên hệ gian hàng"` (`#174d32`, `asChild` trên `<a href="mailto:|tel:">`).
  - `LoginRequiredDialog`: nút `"Đăng nhập"` (`#174d32`) và `"Đăng ký tài khoản"` (`#c99b50`).
- **`GlassTabs` (lazy-loaded, lens trượt WebGL2 màu xanh HTX `#e5f1ea` / `#174d32`):**
  - `FeaturedProductsSection` (Trang chủ): tabs danh mục động từ API (`Tất cả`, `Thủy - Hải sản`, `Nông nghiệp`, `Dược liệu`...).
  - `StoreProductSection` (Chi tiết gian hàng): tabs danh mục động từ API.
  - `ProductSort`: segmented control chuyển đổi chế độ **Grid / List**.
- **`GlassCard` (chỉ trong `FULL` mode, lazy-loaded + `IntersectionObserver` viewport-gated + `live={false}`):**
  - `HomeCategorySection` (CategoryCard), `ProductCard` (grid & list), `StoreCard`. Card ngoài viewport tự động rút về CSS glass nhẹ để giới hạn số lượng canvas.

### 3.2. Sử dụng CSS Glass nhẹ (`.mp-glass-surface`, `.mp-glass-panel`, `.mp-glass-control` — KHÔNG gọi là WebGL2)
- Khai báo tập trung tại `HTX-FE/src/styles/marketplace-theme.css` (scoped strictly trong `.user-marketplace-theme`, không rò rỉ sang `HTXLayout`/`AdminLayout`, tôn trọng `prefers-reduced-motion`):
  - **Trong `LITE` mode:** `CategoryCard`, `ProductCard` (grid & list), `StoreCard` dùng `.mp-glass-surface` (`0` WebGL canvas trên danh sách lớn).
  - **Panels & Controls:** Thanh filter sidebar, thanh sort/header danh sách, `StoreBanner` container, `LoginRequiredDialog` panel dùng `.mp-glass-panel`; các input tìm kiếm, dropdown `<select>` sắp xếp/lọc gian hàng, nút phân trang dùng `.mp-glass-control`.

---

## 4. Danh Sách File Thay Đổi (Phase 3)

### File mới tạo
1. `HTX-FE/src/components/liquid-glass/glass-card.tsx` *(registry)*
2. `HTX-FE/src/components/liquid-glass/glass-tabs.tsx` *(registry)*
3. `HTX-FE/src/components/liquid-glass/glass-lens.tsx` *(registry)*
4. `HTX-FE/src/components/liquid-glass/glass-counter.tsx` *(registry)*
5. `HTX-FE/src/components/common/LiquidGlassCard.tsx` — wrapper `OFF` / `LITE` / `FULL` (viewport-gated `IntersectionObserver`, `live={false}`, `ErrorBoundary`, `Suspense`, WebGL2 fallback).
6. `HTX-FE/src/components/common/LiquidGlassTabs.tsx` — wrapper lazy `GlassTabs` hỗ trợ cuộn ngang không tràn trang.
7. `docs/handoffs/LIQUID-GLASS-PHASE-3.md` — báo cáo này.

### File cập nhật (Phase 3)
1. `HTX-FE/src/vite-env.d.ts` & `HTX-FE/.env.example` — bổ sung `VITE_LIQUID_GLASS_MODE=lite`.
2. `HTX-FE/src/lib/featureFlags.ts` — thêm `getLiquidGlassMode()` (`"off" | "lite" | "full"`) kèm `sessionStorage` DEV override.
3. `HTX-FE/src/styles/marketplace-theme.css` — bổ sung design tokens `.mp-glass-surface`, `.mp-glass-panel`, `.mp-glass-control` và `@media (prefers-reduced-motion: reduce)`.
4. `HTX-FE/src/components/common/LiquidGlassButton.tsx` — hỗ trợ `href` (cho `mailto:`/`tel:` ở `StoreBanner`) và `linkState` (cho `LoginRequiredDialog`).
5. `HTX-FE/src/components/common/Pagination.tsx` — đồng bộ nút phân trang dạng pill kính nhẹ & màu active `#174d32`.
6. `HTX-FE/src/components/shared/SectionHeader.tsx` — nâng cấp nút outline bằng `LiquidGlassButton`.
7. `HTX-FE/src/features/home/components/HomeCategorySection.tsx` — nâng cấp thẻ danh mục bằng `LiquidGlassCard`.
8. `HTX-FE/src/features/home/components/FeaturedProductsSection.tsx` — nâng cấp tabs danh mục bằng `LiquidGlassTabs`.
9. `HTX-FE/src/features/products/components/ProductCard.tsx` — nâng cấp card grid & list bằng `LiquidGlassCard`, giữ ảnh rõ nét, giá xanh HTX, nút `Xem chi tiết` dạng pill, `flex-wrap` an toàn ở 320px, bảo toàn 100% `ProductRatingRow` & TASK-013.
10. `HTX-FE/src/features/products/components/ProductFilters.tsx` — nâng cấp panel kính nhẹ, đổi accent sang `#174d32`, nút `"Áp dụng bộ lọc"` bằng `LiquidGlassButton`.
11. `HTX-FE/src/features/products/components/ProductSort.tsx` — dropdown `.mp-glass-control`, chuyển đổi Grid/List bằng `LiquidGlassTabs`.
12. `HTX-FE/src/features/products/pages/public/ProductListPage.tsx` — nâng cấp thanh header/sort và thêm `min-w-0` tránh tràn ngang ở 320px.
13. `HTX-FE/src/features/stores/components/StoreCard.tsx` — nâng cấp bằng `LiquidGlassCard`.
14. `HTX-FE/src/features/stores/components/StoreBanner.tsx` — panel kính nhẹ & nút `"Liên hệ gian hàng"` bằng `LiquidGlassButton`.
15. `HTX-FE/src/features/stores/components/StoreProductSection.tsx` — nâng cấp tabs danh mục gian hàng bằng `LiquidGlassTabs`, ô tìm kiếm và dropdown sắp xếp bằng `.mp-glass-control`.
16. `HTX-FE/src/features/stores/pages/public/StoreListPage.tsx` — nâng cấp thanh tìm kiếm & sắp xếp gian hàng với `LiquidGlassButton` (`#174d32`).
17. `HTX-FE/src/features/commerce/components/LoginRequiredDialog.tsx` — nâng cấp panel kính nhẹ, nút `LiquidGlassButton`, hỗ trợ `Escape` & click-outside.

---

## 5. Screenshot OFF / LITE / FULL & Self-Fix

- **OFF (`artifacts/liquid-glass/phase-3/off/`):** `home-1440x900.png`, `products-1440x900.png`.
- **LITE (`artifacts/liquid-glass/phase-3/lite/`):** `home-1440x900.png`, `home-sections-1440x900.png`, `products-grid-1440x900.png`, `products-list-1440x900.png`, `products-320x568.png`, `stores-1440x900.png`, `store-detail-1440x900.png`.
- **FULL (`artifacts/liquid-glass/phase-3/full/`):** `home-1440x900.png`, `products-grid-1440x900.png`, `stores-1440x900.png`.

### Hai lượt Self-fix thực tế sau khi soi ảnh screenshot Playwright MCP
1. **Self-fix vòng 1 (`LiquidGlassTabs.tsx`):** Khi xem `lite/store-detail-1440x900.png`, `overflow-x-auto` trên Windows hiển thị thanh cuộn ngang/dọc thừa quanh `GlassTabs` do phần bleed của canvas `GlassLens`. Đã đổi sang `overflow-x-auto overflow-y-hidden py-1 -my-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden` và chụp lại ảnh xác nhận sạch hoàn toàn.
2. **Self-fix vòng 2 (`ProductListPage.tsx`, `ProductCard.tsx`, `LiquidGlassTabs.tsx`):** Trên `/products` ở `320x568`, lưới cột phải thiếu `min-w-0` và hàng giá + `"Xem chi tiết"` không wrap gây tràn ngang 15px (`320 / 305`). Đã thêm `min-w-0`, `flex-wrap`, và bỏ negative horizontal margin trên `LiquidGlassTabs` → xác minh lại đạt **`305 / 305` (0px overflow)**.

---

## 6. Performance Comparison (OFF vs LITE vs FULL)

### 6.1. Số lượng `<canvas>` thực đo bằng Playwright MCP (`1440x900`)

| Trang | Số card | OFF | LITE | FULL (viewport-gated) |
|---|---:|---:|---:|---:|
| Trang chủ (`/`) | 19 (danh mục + SP + gian hàng) | `0` | `9` (0 trên card) | `12` (chỉ card gần viewport) |
| Danh sách sản phẩm (`/products`) | 12 `ProductCard` | `0` | `6` (0 trên card) | `14` (6 UI + 8 card trong/gần viewport; 4 card dưới giữ CSS) |
| Danh sách gian hàng (`/stores`) | 6 `StoreCard` | `0` | `5` (0 trên card) | `11` (5 UI + 6 `GlassCard`) |
| Chi tiết gian hàng (`/stores/17`) | 3 `ProductCard` | `0` | `6` (Header + Liên hệ + `GlassTabs`) | — |

### 6.2. Production Bundle Size (`vite build`)

| Chunk | Kích thước (raw) | Gzip | Khi nào tải |
|---|---:|---:|---|
| `dist/index.html` | `0.73 kB` | `0.42 kB` | Luôn tải |
| `dist/assets/index-*.css` | `111.92 kB` | `17.74 kB` | Luôn tải |
| `dist/assets/index-*.js` | `2,403.32 kB` | `637.33 kB` | Luôn tải |
| `glass-layer-*.js` *(WebGL2 engine)* | `117.35 kB` | `43.75 kB` | Chỉ khi Flag ON |
| `use-primitive-*.js` *(UI SDK core)* | `31.04 kB` | `12.36 kB` | Chỉ khi Flag ON |
| `glass-tabs-*.js` | `30.21 kB` | `11.96 kB` | Chỉ khi Flag ON & có `GlassTabs` |
| `glass-button-*.js` | `4.89 kB` | `2.23 kB` | Chỉ khi Flag ON |
| `glass-card-*.js` | `1.88 kB` | `0.92 kB` | **Chỉ khi `FULL` mode** |
| `announce-*.js` | `0.75 kB` | `0.47 kB` | Chỉ khi Flag ON |

- Khi Flag **OFF**: `loadedLiquidGlass: 0` (0 bytes chunk Liquid Glass tải về).
- Console: `0` errors, `0` warnings, `0` lỗi WebGL/shader/CORS.

---

## 7. Functional, Responsive & TASK-013 Regression

- **Functional:** Đã kiểm thử bằng Playwright MCP: click thẻ danh mục/gian hàng, chuyển Grid ↔ List bằng `GlassTabs`, click tab danh mục `"Nông nghiệp"` trong chi tiết gian hàng (`/stores/17?categoryId=1`), nút `"Liên hệ gian hàng"` `GlassButton`, bộ lọc, dropdown sắp xếp `rating_desc`.
- **Responsive `320x568`:**
  - `/stores/17`: `305 / 305` (**0px overflow**).
  - `/products?sort=rating_desc`: `305 / 305` (**0px overflow** sau Self-fix vòng 2).
  - `/` (Header Phase 2): `305 / 305` (**0px overflow**).
- **TASK-013 Regression:** PASS — `ProductRatingRow` hiển thị chính xác `5.0 (2)`, `5.0 (1)`, `2.0 (2)`, `(0)` trên `ProductCard`, dropdown `"Đánh giá cao nhất"` (`sort=rating_desc`) giữ đúng thứ tự và query param, không phát sinh API request phụ trên từng card.

---

## 8. Kết Quả Typecheck, Lint, Build

- `npm run typecheck`: **PASS (0 errors)**
- `npm run lint`: **PASS (0 errors, 0 new warnings)**
- `npm run build`: **PASS**

---

## 9. Not Verified

- **Dataset lớn 50–100 card trên một trang:** Database test hiện có 20 sản phẩm công khai (12 sản phẩm/trang ở `/products`), nên chưa đo trực tiếp trang có 50–100 card đồng thời trong `FULL` mode.
- **Hiệu năng thiết bị di động vật lý thật (Android/iOS):** Chưa đo FPS thực tế, nhiệt độ, pin, RAM/VRAM GPU và long tasks trên thiết bị thật.
- **Cross-browser:** Chưa kiểm thử Safari (WebKit), Firefox và Edge.
- **Luồng đã đăng nhập (Customer / HTX / Admin):** Chưa test runtime `NotificationBell` và `AccountMenu` với tài khoản đăng nhập thật.

---

## 10. Đề Xuất Chế Độ Khi Triển Khai Thực Tế

- **Khuyến nghị dùng `LITE` mode (`VITE_LIQUID_GLASS_MODE=lite`)** nếu Project Owner quyết định bật Liquid Glass trên môi trường thực tế sau khi kiểm thử thêm trên thiết bị di động thật:
  - Giữ được hiệu ứng WebGL2 khúc xạ thật ở đúng các điểm nhấn tương tác quan trọng (`GlassButton` trên Header, Banner CTA, Filter/Contact CTA, `GlassTabs` trượt lens ở danh mục & Grid/List).
  - Toàn bộ danh sách lớn (`ProductCard`, `CategoryCard`, `StoreCard`) dùng bề mặt CSS glass nhẹ (`0` canvas trên card), tổng số canvas toàn trang chỉ từ `5`–`9` (desktop) và `1`–`3` (mobile), không gây rủi ro chạm giới hạn WebGL context của trình duyệt di động.
- **Chỉ giữ `FULL` mode cho mục đích demo / benchmark nội bộ** (không mặc định bật trên production).
