# Bàn giao Developer — TASK-013 (Review vòng 2/2)

> **Lưu ý quy trình (`DEV_REVIEW`):** Chỉ Developer (`Antigravity`) ghi file này; Reviewer độc lập (`Codex`) chỉ đọc và ghi kết quả vòng 2/2 vào `docs/handoffs/TASK-013-REVIEW.md`. Sau khi đóng băng revision vòng 2, Developer dừng mọi chỉnh sửa mã nguồn.

---

## 1. Thông tin định danh & Revision đóng băng

| Hạng mục | Giá trị |
|---|---|
| **Task** | `TASK-013` — Sản phẩm được yêu thích & Hiển thị đánh giá sao trên `ProductCard` |
| **Working Mode** | `DEV_REVIEW` (đồng bộ trong `docs/TASKS.md`) |
| **Developer** | `Antigravity` |
| **Reviewer** | `Codex` (Review vòng 2/2) |
| **Branch** | `feat/task-013-top-rated-products-and-card-rating` |
| **Baseline ban đầu** | `b0b122f` |
| **Revision vòng 1 (đã review)** | `979e551f5a30421199955f0498159558b79fd0b6` |
| **Revision vòng 2 (đóng băng)** | `27516741f5719e58011113eb45ae443a533c8869` (`2751674`) |
| **Lệnh diff vòng 2** | `git diff 979e551..2751674 -- task/ HTX-FE/ docs/` |
| **Thay đổi DB schema / migration / `pom.xml`** | **Không có** (0 migration mới, 0 dependency mới) |

### Danh sách file đã chỉnh sửa trong vòng 2 (`15 files`)
- **Backend (7 files):**
  - `task/src/main/java/com/example/task/products/repository/PublicProductListingProjection.java` *(mới)*
  - `task/src/main/java/com/example/task/products/dto/response/ProductResponse.java`
  - `task/src/main/java/com/example/task/products/repository/ProductRepository.java`
  - `task/src/main/java/com/example/task/products/service/ProductService.java`
  - `task/src/main/java/com/example/task/products/controller/ProductController.java`
  - `task/src/test/java/com/example/task/products/controller/ProductDeleteIntegrationTest.java`
  - `task/src/test/java/com/example/task/products/controller/TopRatedProductsAndRatingIntegrationTest.java`
- **Frontend (4 files):**
  - `HTX-FE/src/features/products/components/ProductRatingRow.tsx`
  - `HTX-FE/src/features/products/components/ProductCard.tsx`
  - `HTX-FE/src/features/products/components/ProductSort.tsx`
  - `HTX-FE/src/features/products/pages/htx/HTXProductListPage.tsx`
- **Tài liệu (4 files):**
  - `docs/cẩm nang code BE.md` *(bổ sung 6 mục checklist kiến trúc phân tầng & N+1 vào Phần 8; giữ nguyên 100% nội dung Project Owner đã chỉnh sửa)*
  - `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/CHANGELOG.md`

---

## 2. Đối chiếu xử lý từng phát hiện vòng 1

| Mã Finding | Mức độ | Trạng thái | Cách xử lý đã triển khai | File chính |
|---|---|---|---|---|
| **TASK013-H1** | High | **Đã sửa** | Chuyển toàn bộ 3 truy vấn danh sách công khai (`searchPublicProducts`, `searchPublicProductsOrderByRating`, `findTopRatedPublicProducts`) sang `Page<PublicProductListingProjection>` kéo sẵn `categoryId`/`categoryName`/`userId`/`sellerName`/`sellerVerified`/`averageRating`/`reviewCount`, ánh xạ qua `ProductResponse.fromProjection(...)` và giữ đúng 1 batch query lấy ảnh (`findByProductIdInOrderBySortOrderAscIdAsc`). Không đổi `LAZY` thành `EAGER`. | `PublicProductListingProjection.java`, `ProductRepository.java`, `ProductResponse.java`, `ProductService.java` |
| **TASK013-M1** | Medium | **Đã sửa** | Loại bỏ toàn bộ correlated subquery `AVG`/`COUNT` lặp lại theo từng sản phẩm và loại bỏ truy vấn batch rating thứ hai ở Service. Dùng CTE `review_agg(product_id, avg_rating, review_count)` tổng hợp 1 lượt (`GROUP BY product_id`, `status = 'ACTIVE'`, `parent_id IS NULL`, `rating BETWEEN 1 AND 5`) và tái sử dụng cho cả `ORDER BY` (điểm thô chưa làm tròn) lẫn ánh xạ `ProductResponse` (làm tròn 1 chữ số thập phân). | `ProductRepository.java`, `ProductResponse.java`, `ProductService.java` |
| **TASK013-M2** | Medium | **Đã sửa** | Thay chuỗi 3 mức `parent_id` cố định bằng CTE đệ quy chống vòng lặp `WITH RECURSIVE cat_descendants(root_id, category_id, depth, path)` (giới hạn an toàn `depth < 100`, kiểm tra `POSITION('/' || child.id || '/' IN cd.path) = 0`), áp dụng đồng nhất cho cả data query và count query trên danh sách thường, xếp hạng rating và top-rated, khớp logic `CategoryPermissionService` ở chi tiết sản phẩm. | `ProductRepository.java` |
| **TASK013-M3** | Medium | **Đã sửa** | Cập nhật `ProductRatingRow`: bỏ `overflow-hidden` gây cắt chữ, dùng `flex-wrap`, co gọn icon sao (`h-3 w-3 sm:h-3.5 sm:w-3.5`) và khoảng cách (`gap-x-1.5 gap-y-0.5`, `text-[11px] sm:text-xs`), giữ thứ tự 5 sao + điểm + `(số lượt)` dễ đọc trên thẻ hẹp 320px/375px. | `ProductRatingRow.tsx` |
| **TASK013-M4** | Medium | **Đã sửa** | Xuất `MANAGED_PRODUCT_SORT_VALUES` (`newest`, `price_asc`, `price_desc`, `name_asc`) và thêm prop `allowedSortValues` vào `ProductSort`; thêm `showRating = true` vào `ProductCard`. Trên `HTXProductListPage`, dropdown chỉ dùng `MANAGED_PRODUCT_SORT_VALUES` (không quảng bá/gửi `sortBy=rating` vào `/api/products/manage`) và truyền `showRating={false}` cho `ProductCard` để không hiển thị sao mặc định `0.0 (0)` chưa tin cậy. Danh sách public vẫn giữ nguyên `rating_desc` và hiển thị sao. | `ProductSort.tsx`, `ProductCard.tsx`, `HTXProductListPage.tsx` |
| **TASK013-M5** | Medium | **Đã sửa** | Làm mỏng `ProductController`: xóa hoàn toàn nhánh rẽ `sortBy=rating`, xóa overload `boolean` ở `ProductService`, xóa trùng lặp logic `clamp` `page`/`size` và whitelist `sortBy`/`sortDir` khỏi Controller; gom toàn bộ chính sách phân trang/sắp xếp về `ProductService.buildPublicPageable(...)`, `getPublicProducts(...)`, `getTopRatedPublicProducts(...)`. Controller chỉ nhận/bind HTTP params và ủy quyền 1 dòng xuống Service. | `ProductController.java`, `ProductService.java` |
| **TASK013-L1** | Low | **Đã sửa** | Chốt hợp đồng **DESC-only** cho `sortBy=rating`: `sortDir` là `null`/rỗng/`desc` (không phân biệt hoa thường) → `200 OK`; `sortDir=asc` hoặc giá trị không hợp lệ → `400 Bad Request` (`IllegalArgumentException` qua `GlobalExceptionHandler`). Giữ nguyên hành vi tương thích của các `sortBy` cũ và `/api/products/top-rated`. | `ProductService.java`, `TopRatedProductsAndRatingIntegrationTest.java` |
| **An toàn Test DB** | Bổ sung | **Đã sửa** | Bổ sung cơ chế fail-closed `assertSafeIsolatedTestDatabase()` trong `TopRatedProductsAndRatingIntegrationTest`: chỉ cho phép `deleteAll()` cleanup khi kết nối H2 in-memory hoặc PostgreSQL DB có tên chứa `test`/`isolated`/`tmp`/`bench` (chặn tuyệt đối chạy cleanup lên DB `HTX` thật). | `TopRatedProductsAndRatingIntegrationTest.java` |
| **Cẩm nang BE** | Bổ sung | **Đã sửa** | Bổ sung 6 mục checklist kiến trúc phân tầng (Thin Controller, không chọn query tại Controller, không lặp phân trang/sort, Service không phụ thuộc HTTP, Repository thuần truy vấn, không N+1 khi map DTO) vào Phần 8 của `docs/cẩm nang code BE.md` mà không ghi đè nội dung Project Owner đã sửa. | `docs/cẩm nang code BE.md` |

---

## 3. Bằng chứng hiệu năng Trước / Sau (PostgreSQL 18.3 cô lập)

### 3.1. Số lượng câu truy vấn SQL (N+1 Query Count)

Đo trên fixture mỗi sản phẩm thuộc một `Category` riêng và một `HTX` riêng (25 category × 25 HTX trong Hibernate `Statistics` integration test + xác minh 160 sp/944 review trên PostgreSQL 18.3 cô lập):

| Page size | Trước (`979e551`) | Sau (`2751674`) | Ghi chú |
|---:|---:|---:|---|
| **8** | 20 SELECT (4 + 8 cat + 8 seller) | **<= 3 SELECT** (1 data + 1 count + 1 image batch) | 0 query category, 0 query seller, 0 query rating batch |
| **20** | 44 SELECT (4 + 20 cat + 20 seller) | **<= 3 SELECT** | Không tăng theo page size |
| **50** | 104 SELECT (4 + 50 cat + 50 seller) | **<= 3 SELECT** | Không tăng theo page size |
| **100** | *(tuyến tính: 204 SELECT)* | **<= 3 SELECT** | Không tăng theo page size |

### 3.2. `EXPLAIN (ANALYZE, BUFFERS)` — PostgreSQL 18.3 (160 sản phẩm / 944 đánh giá, schema clone từ `HTX`)

| Truy vấn | Trước (`979e551`) | Sau (`2751674`) | Cải thiện |
|---|---|---|---|
| **Top-rated (`LIMIT 8`)** | `36.37 ms` · `158 × 2 = 316` vòng lặp correlated subquery | **`5.37 ms`** · `HashAggregate` **`loops=1`** · `shared hit=32` | **-85.2% thời gian**, bỏ hoàn toàn vòng lặp tổng hợp |
| **Rating sort (`LIMIT 12`)** | `41.27 ms` · `160 × 2 = 320` vòng lặp correlated subquery | **`6.27 ms`** (`5.47 ms` limit node) · `HashAggregate` **`loops=1`** · `shared hit=32` | **-84.8% thời gian**, bỏ hoàn toàn vòng lặp tổng hợp |

### 3.3. Benchmark HTTP nhẹ (160 sản phẩm / 944 đánh giá · warm-up 5 · 120 req/API · 8 concurrent · loopback)

Chạy từ JAR đóng gói của revision `2751674` kết nối PostgreSQL 18.3 cô lập `task013_bench` (đã `DROP DATABASE` ngay sau khi đo; không chạm DB dev `HTX`):

| API | Trước RPS (`979e551`) | Sau RPS (`2751674`) | Trước Avg / P95 / P99 (ms) | Sau Avg / P95 / P99 (ms) | Lỗi |
|---|---:|---:|---|---|---|
| `GET /api/products/top-rated?page=0&size=8` | 53.9 | **152.3** (`+182.6%`) | 144.6 / 243.1 / 297.7 | **51.6 / 137.0 / 194.1** | `0/120` |
| `GET /api/products?sortBy=rating&sortDir=desc&page=0&size=12` | 47.9 | **260.0** (`+442.8%`) | 163.8 / 235.5 / 275.4 | **29.7 / 45.8 / 49.5** | `0/120` |
| `GET /api/products?page=0&size=12` | *(chưa đo ở bảng R1)* | **202.5** | — | **38.9 / 64.6 / 68.5** | `0/120` |
| `GET /api/products/1` *(chi tiết)* | 361.2 *(`/153`)* | **288.3** | 21.8 / 41.0 / 44.2 | **27.5 / 56.9 / 59.9** | `0/120` |

> *Ghi chú:* Số liệu đo trên máy cục bộ với fixture tổng hợp 160 sp/944 review, không có tải nền production.

---

## 4. Test Evidence

| Bộ kiểm thử | Lệnh / Môi trường | Kết quả |
|---|---|---|
| **Backend Full Suite (H2)** | `cd task; .\mvnw.cmd test "-DargLine=-javaagent:C:\Users\Admin\.m2\repository\net\bytebuddy\byte-buddy-agent\1.17.8\byte-buddy-agent-1.17.8.jar"` | **123/123 PASS** (`0 Failures, 0 Errors, 0 Skipped`, `BUILD SUCCESS`), gồm `TopRatedProductsAndRatingIntegrationTest` **5/5 PASS** (JSON fields, bỏ qua reply có rating, tie-break `4.714` vs `4.667` cùng hiển thị `4.7`, cây danh mục sâu 5 tầng + quyền trực tiếp/hậu duệ/thu hồi, `sortDir=asc`/sai trả `400`, clamp phân trang, Hibernate `Statistics` xác nhận `<= 3 SELECT` với 25 category & 25 HTX khác nhau). |
| **Backend PostgreSQL 18.3 cô lập** | `task013_pg_verify` (clone schema-only từ `HTX`, `ddl-auto=validate`, xóa ngay sau khi test) — chạy `TopRatedProductsAndRatingIntegrationTest`, `ProductDeleteIntegrationTest`, `ProductVisibilityPolicyTest` | **16/16 PASS** (`5 + 6 + 5`, `BUILD SUCCESS`). |
| **Frontend Typecheck** | `cd HTX-FE; npm run typecheck` | **PASS** (0 lỗi). |
| **Frontend Lint** | `cd HTX-FE; npm run lint` | **PASS** (0 lỗi; 6 warning Fast Refresh tồn tại sẵn ngoài phạm vi). |
| **Frontend Build** | `cd HTX-FE; npm run build` | **PASS** (`✓ built in 25.95s`). |

---

## 5. Nội dung `Not Verified` (Báo cáo trung thực)

Các hạng mục sau **chưa được kiểm thử trực tiếp trên trình duyệt thật** trong phiên Developer này và được ghi rõ là `Not Verified`:
1. **Đo layout trực tiếp trên trình duyệt** tại các viewport `320px`, `375px`, `768px`, `1280px` cho `ProductRatingRow` trên `TopRatedProductsSection` và `ProductListPage` (mới xác minh qua CSS/layout review + `typecheck`/`lint`/`build`).
2. **Thao tác UI đăng nhập HTX** trên `/htx/products` để quan sát trực tiếp dropdown `ProductSort` không còn `"Đánh giá cao nhất"` và `ProductCard` không hiện sao mặc định.
3. **Thao tác UI đăng nhập Admin** ẩn/hiện đánh giá từ màn kiểm duyệt và kiểm tra cập nhật điểm trên trang chủ/danh sách.

---

## 6. Trạng thái bàn giao

- Mã nguồn đã được đóng băng tại commit cục bộ **`27516741f5719e58011113eb45ae443a533c8869`** trên nhánh `feat/task-013-top-rated-products-and-card-rating`.
- Không merge vào `main`, không push, không deploy.
- Tài liệu untracked hiện có (`docs/diagrams/`, `docs/handoffs/TASK-007-*.md`, `docs/handoffs/TASK-013-REVIEW.md`) được giữ nguyên hoàn toàn.
- Dừng mọi chỉnh sửa mã nguồn để Reviewer độc lập (**Codex**) thực hiện Review vòng 2/2.
