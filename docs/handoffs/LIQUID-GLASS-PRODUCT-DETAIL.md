# LIQUID-GLASS-PRODUCT-DETAIL — Báo Cáo Phase 3 Extension (Trang Chi Tiết Sản Phẩm)

> **Ngày thực hiện:** 2026-12-17  
> **Vai trò:** Developer (Antigravity)  
> **Chế độ làm việc:** `SINGLE_AGENT`  
> **Branch:** `experiment/liquid-glass-ui`  
> **Baseline:** Phase 1 committed tại `a3fca62` + working tree Phase 2 & Phase 3 chưa commit (được bảo toàn nguyên vẹn).  
> **Trạng thái:** Chờ Project Owner kiểm tra giao diện và nghiệm thu (chưa commit).

---

## 1. Phạm Vi & File Thay Đổi Riêng Của Product Detail Extension

### File mới tạo
1. `HTX-FE/src/utils/htmlExcerpt.ts` — hàm thuần `extractPlainTextExcerpt(rawHtml, maxLength)` dùng `DOMPurify` + `DOMParser` để trích xuất plain text sạch cho mô tả ngắn, loại bỏ hoàn toàn `<figure>`, `<img>`, `<figcaption>` và decode HTML entities mà không đưa HTML chưa sanitize vào DOM.
2. `docs/handoffs/LIQUID-GLASS-PRODUCT-DETAIL.md` — báo cáo này.

### File cập nhật
1. `HTX-FE/src/features/products/pages/public/ProductDetailPage.tsx` — nâng cấp container 2 cột bằng `.mp-glass-panel rounded-2xl`, đổi breadcrumb active sang `#174d32`.
2. `HTX-FE/src/features/products/components/ProductGallery.tsx` — giữ ảnh sản phẩm sắc nét không blur, nâng cấp khung ảnh `rounded-2xl` và nút `"Phóng to"` bằng `LiquidGlassButton` (`material="clear"`, `tint={0.45}`).
3. `HTX-FE/src/features/products/components/ProductOverview.tsx` — sửa lỗi hiển thị HTML thô `<figure>/<img>` ở mô tả ngắn bằng `extractPlainTextExcerpt`, nâng cấp khung giá & tồn kho bằng `.mp-glass-surface rounded-2xl`, đồng bộ nút `"Liên hệ gian hàng"` (`#174d32`), `"Xem gian hàng"` & `"Chia sẻ"` (white glass) qua `LiquidGlassButton`.
4. `HTX-FE/src/features/commerce/components/ProductPurchasePanel.tsx` — nâng cấp bộ chọn số lượng thành Glass Stepper `.mp-glass-control rounded-full` (giữ nguyên min/max/tồn kho & thành tiền dự kiến), đồng bộ `"Mua ngay"` (`#174d32`), `"Thêm vào giỏ hàng"` & `"Liên hệ gian hàng"` qua `LiquidGlassButton`.
5. `HTX-FE/src/features/products/components/ProductStoreInfo.tsx` — nâng cấp panel thông tin HTX (`.mp-glass-panel rounded-2xl`), icon xanh HTX, nút `"Liên hệ ngay"` (`#174d32`) & `"Xem gian hàng"` qua `LiquidGlassButton`.
6. `HTX-FE/src/features/products/components/ProductDetailTabs.tsx` — nâng cấp thanh tab (`Mô tả sản phẩm`, `Thông tin chi tiết`, `Đánh giá & Bình luận`) bằng `LiquidGlassTabs` (WebGL2 lens trượt màu xanh HTX).

---

## 2. Phân Biệt Thành Phần WebGL2 Thật vs CSS Glass Nhẹ

- **Liquid Glass WebGL2 thật:** Nút `"Phóng to"` (Clear Glass), `"Liên hệ gian hàng"`, `"Xem gian hàng"`, `"Chia sẻ"`, `"Thêm vào giỏ hàng"`, `"Mua ngay"`, `"Liên hệ ngay"` (`GlassButton`) và thanh tab `ProductDetailTabs` (`GlassTabs`).
- **CSS Glass nhẹ (`.mp-glass-panel`, `.mp-glass-surface`, `.mp-glass-control`):** Khung 2 cột chính, khung giá & tồn kho, bộ chọn số lượng stepper, khung thông tin gian hàng, khung tab nội dung, và thẻ `RelatedProducts` ở `LITE` mode.

---

## 3. Bằng Chứng Playwright MCP & Screenshot

- **Before (`artifacts/liquid-glass/product-detail/before/`):** `detail-1440x900.png`, `detail-375x812.png`.
- **After (`artifacts/liquid-glass/product-detail/after/`):** `detail-lite-1440x900.png`, `detail-lite-375x812.png`, `detail-lite-320x568.png`, `detail-full-1440x900.png`.
- **Kiểm chứng lỗi HTML mô tả ngắn:** `hasRawHtmlMarkup: false` ở cả chế độ `OFF` và `LITE`; mô tả chính vẫn hiển thị rich text đầy đủ qua `RichTextRenderer` (`DOMPurify`).
- **Functional Regression (Playwright MCP trên `/products/27`):**
  - Tăng số lượng (`Tăng số lượng`): cập nhật số lượng & `Thành tiền dự kiến` chính xác.
  - Phóng to ảnh (`Phóng to`) → mở `dialog "Xem phóng to ảnh cam ngọt"` → đóng bằng `Escape`.
  - Thêm vào giỏ hàng (Guest) → mở `dialog "Bạn cần đăng nhập"` kèm nút Liquid Glass → đóng bằng `Escape`.
  - Chuyển sang tab `Đánh giá & Bình luận` qua `GlassTabs`: chuyển `tabpanel` mượt, không lỗi.
- **Responsive `320x568`:** `scrollWidth: 305 / clientWidth: 305` (**0px horizontal overflow**).
- **Performance & Console (`/products/27`, `1440x900`):**
  - `OFF`: `0 canvas`, `0 host`.
  - `LITE`: `14 canvas` (Header + Gallery/Overview/Purchase/StoreInfo buttons + DetailTabs), `0` console errors, `0` warnings.
  - `FULL`: `14 canvas`, `0` console errors.

---

## 4. Typecheck, Lint, Build & Not Verified

- `npm run typecheck`: **PASS (0 errors)**
- `npm run lint`: **PASS (0 errors, 0 new warnings)**
- `npm run build`: **PASS**
- **Not Verified:** Luồng thêm giỏ hàng / mua ngay / viết đánh giá với tài khoản đăng nhập thật (chưa thực hiện thao tác ghi trên DB thật); hiệu năng GPU/pin trên thiết bị di động vật lý thật.
