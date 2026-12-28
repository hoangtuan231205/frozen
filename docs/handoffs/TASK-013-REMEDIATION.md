# Báo cáo Final Post-review Remediation — TASK-013

> **Lưu ý:** Đây là báo cáo **self-verification của Developer (`Antigravity`)** ở chế độ `SINGLE_AGENT` sau khi kết thúc 2 vòng `DEV_REVIEW` với Reviewer độc lập (`Codex`). Báo cáo này **không** thay thế independent review; lịch sử `FAIL` vòng 1 và vòng 2 tại `docs/handoffs/TASK-013-REVIEW.md` được giữ nguyên hoàn toàn. `TASK-013` giữ trạng thái `Review` chờ **Project Owner** nghiệm thu.

---

## 1. Thông tin Revision trước / sau

| Hạng mục | Giá trị |
|---|---|
| **Task** | `TASK-013` — Sản phẩm được yêu thích & Hiển thị đánh giá sao trên `ProductCard` |
| **Phase / Mode** | Final Post-review Remediation (`SINGLE_AGENT`) — không mở vòng `DEV_REVIEW` thứ 3 |
| **Branch** | `feat/task-013-top-rated-products-and-card-rating` |
| **Baseline ban đầu** | `b0b122f` |
| **Revision vòng 1 (`FAIL`)** | `979e551f5a30421199955f0498159558b79fd0b6` |
| **Revision vòng 2 (`FAIL`)** | `27516741f5719e58011113eb45ae443a533c8869` |
| **Revision sau Remediation (đóng băng)** | `e7828f16d7de8a1348685a6d04790261cf4a1286` (`e7828f1`) |
| **Lệnh diff Remediation** | `git diff 2751674..e7828f1 -- task/ HTX-FE/ docs/` (`13 files`, `+679/-144`) |
| **Thay đổi DB schema / migration / `pom.xml` / cẩm nang BE** | **Không có** |

---

## 2–5. Kết quả xử lý 4 Finding còn mở & Warning Fast Refresh

### 2. `TASK013-R2-01` (High) — An toàn Database Test trước khi Hibernate khởi tạo
- **Nguyên nhân gốc:** Guard cũ chạy ở `@BeforeEach` sau khi Spring/JPA/Hibernate (`ddl-auto=create-drop`) đã khởi động; chỉ kiểm tra tiền tố tên DB trên PostgreSQL; `setUp()` gọi `deleteAll()` xóa toàn bảng.
- **Giải pháp đã triển khai:**
  - Tạo `IsolatedTestDatasourceGuard` (`ApplicationContextInitializer<ConfigurableApplicationContext>`) gắn qua `@ContextConfiguration(initializers = IsolatedTestDatasourceGuard.class)` trên `TopRatedProductsAndRatingIntegrationTest`.
  - Guard chạy ở pha `SpringApplication.applyInitializers(...)` **trước** khi Spring tạo `DataSource`, `EntityManagerFactory` hoặc thực thi bất kỳ DDL/DML nào:
    - Bắt buộc `spring.config.import` rỗng (chặn rò rỉ `.env`).
    - H2: chỉ chấp nhận `jdbc:h2:mem:...`, từ chối `jdbc:h2:file:...` và nguồn `systemEnvironment`/`.env`.
    - PostgreSQL: chỉ chấp nhận khi có đồng thời: (1) opt-in tường minh `-Dhtx.test.allow-isolated-postgres=true` từ `systemProperties`/`commandLineArgs`/`TestPropertySource` (bỏ qua wrapper `configurationProperties` để kiểm tra đúng nguồn gốc thực, chặn `systemEnvironment`/`.env`), (2) `spring.datasource.url` đến từ nguồn test tường minh, (3) tên DB khớp mẫu cô lập `^(htx_test_|htx_qa_|task013_)[a-z0-9_]+$` và không thuộc danh sách cấm (`htx`, `postgres`, `template0`, `template1`, `prod`, `dev`, `staging`), (4) `spring.jpa.hibernate.ddl-auto` chỉ được là `validate` hoặc `none`, (5) `spring.datasource.username` không rỗng.
    - Mọi trường hợp còn lại: **fail-closed** (`IllegalStateException`).
  - Loại bỏ toàn bộ `deleteAll()` toàn bảng khỏi `TopRatedProductsAndRatingIntegrationTest`; theo dõi ID từng bản ghi fixture tạo ra (`createdReviewIds`, `createdProductIds`, `createdPermissionIds`, `createdCategoryIds`, `createdUserIds`) và chỉ xóa đúng các bản ghi đó theo thứ tự FK ngược trong `@AfterEach`.

### 3. `TASK013-R2-02` (Medium) — Quyền danh mục nhất quán ở độ sâu bất kỳ & chống chu trình
- **Nguyên nhân gốc:** Sáu câu truy vấn `WITH RECURSIVE cat_descendants` trong `ProductRepository.java` có điều kiện `cd.depth < 100`, trong khi `CategoryPermissionService` duyệt toàn bộ cây hậu duệ → sản phẩm ở độ sâu `101` hiển thị `publiclyVisible=true` ở chi tiết nhưng bị loại khỏi 3 danh sách công khai.
- **Giải pháp đã triển khai:**
  - Gỡ hoàn toàn giới hạn `cd.depth < 100` (và cột `depth` thừa) khỏi toàn bộ 6 CTE `cat_descendants` trong `ProductRepository.java`.
  - Giữ nguyên cơ chế chống chu trình bằng `path`: `POSITION(CONCAT(',', CAST(child.id AS VARCHAR), ',') IN cd.path) = 0` trên `CAST(... AS VARCHAR)` không giới hạn độ dài (tương thích cả H2 và PostgreSQL).
  - Không tải sản phẩm/danh mục vào Java lọc sau phân trang; giữ nguyên `EXISTS` chống trùng dòng, quyền trực tiếp, `include_descendants`, `APPROVED`, `LEGACY_APPROVED`, và đồng nhất data query với count query.

### 4. `TASK013-R2-03` (Medium) — Tìm kiếm qua Header giữ nguyên `sort=rating_desc`
- **Nguyên nhân gốc:** `PublicHeader.tsx:85` điều hướng cứng sang `/products?q=...`, xóa sạch query param `sort` và các bộ lọc hiện hành.
- **Giải pháp đã triển khai:**
  - Cập nhật `PublicHeader.tsx` dùng `useLocation()`: khi người dùng đang ở `ROUTES.PRODUCTS` (`/products`), `handleSearch` giữ tham số `q` (bỏ `q` nếu trống), sao chép có chọn lọc đúng các tham số danh sách sản phẩm (`sort`, `categoryId`, `subCategoryId`, `storeId`) và **không** sao chép `page` (tự reset về trang 1).
  - Khi tìm kiếm từ trang chủ hoặc route khác (`/`, `/stores`, ...), chỉ điều hướng tới `/products?q=...` (không mang query param rác từ route khác).
  - Đồng bộ lại `keyword` trong ô tìm kiếm khi URL `/products` thay đổi (hỗ trợ Browser Back/Forward mà không gây navigation loop).

### 5. `TASK013-R2-04` (Low) & Cảnh báo Fast Refresh `ProductSort.tsx`
- **Nguyên nhân gốc:** Ở viewport `320px` (`clientWidth=305`), cụm nút bên phải (`Đăng nhập`/`Đăng ký` + Giỏ hàng + Tin nhắn) có kích thước/padding desktop làm `scrollWidth=349` (tràn 44px). Ngoài ra `ProductSort.tsx` export hằng số `MANAGED_PRODUCT_SORT_VALUES` gây thêm 1 cảnh báo `react-refresh/only-export-components`.
- **Giải pháp đã triển khai:**
  - `PublicHeader.tsx`: thu gọn padding, khoảng cách và kích thước nút ở breakpoint `< sm` (`px-2.5 gap-1.5`, icon `h-8 w-8`, `Đăng nhập`/`Đăng ký` `whitespace-nowrap px-2 py-1.5 text-xs sm:px-3.5 sm:py-2 sm:text-sm`; giữ nguyên giao diện desktop ở `>= sm`, **không** dùng `overflow-x-hidden`). Tổng chiều rộng tính toán ở `320px` là `~298px <= 305px`.
  - Tách `ProductSortValue`, `SORT_OPTION_MAP`, `MANAGED_PRODUCT_SORT_VALUES` sang `HTX-FE/src/features/products/constants/product-sort.constants.ts` và cập nhật import tại `ProductSort.tsx`, `ProductListPage.tsx`, `HTXProductListPage.tsx`, `StoreProductSection.tsx` → xóa sạch cảnh báo lint tại `ProductSort.tsx` (tổng cảnh báo lint giảm từ 6 xuống **4 cảnh báo có sẵn** ngoài phạm vi).

---

## 6. Bằng chứng bảo vệ Datasource trước Hibernate (`R2-01`)

- **`IsolatedTestDatasourceGuardTest` (7/7 PASS, không mở kết nối DB thật):**
  1. Chấp nhận H2 in-memory (`jdbc:h2:mem:tasktest`).
  2. Từ chối H2 file (`jdbc:h2:file:./target/h2db`) và URL rỗng.
  3. Từ chối `spring.config.import=optional:file:../.env[.properties]` (chặn rò rỉ `.env`).
  4. Từ chối PostgreSQL thiếu `-Dhtx.test.allow-isolated-postgres=true`, từ chối DB `HTX` kể cả khi có opt-in, từ chối `ddl-auto=create-drop` kể cả trên DB tên `task013_pg_verify`.
  5. Từ chối override PostgreSQL đến từ `systemEnvironment`.
  6. Chấp nhận PostgreSQL cô lập có opt-in từ `systemProperties` + `ddl-auto=validate`.
  7. **Chứng minh thứ tự lifecycle:** Dùng `GenericApplicationContext` đăng ký bean `DataSource` kèm cờ `AtomicBoolean dataSourceCreated`; khi guard từ chối `jdbc:postgresql://localhost:5432/HTX`, `IllegalStateException` ném ra trước `ctx.refresh()`, `dataSourceCreated == false` và `ctx.isActive() == false` (0 kết nối DB, 0 khởi tạo Hibernate, 0 DDL/DML).
- **Xác minh thực tế trên Spring Boot:** Trong lần chạy thử đầu trước khi xử lý wrapper `configurationProperties`, `IsolatedTestDatasourceGuard.initialize()` đã chặn khởi động ngay tại `SpringApplication.applyInitializers` (dòng 33 stacktrace) trong `0.113s`, trước khi HikariCP/Hibernate kịp khởi tạo.

---

## 7. Bằng chứng quyền danh mục sâu & chống chu trình (`R2-02`)

Đã xác minh trên **cả H2 và PostgreSQL 18.3 cô lập (`ddl-auto=validate`)** trong `TopRatedProductsAndRatingIntegrationTest`:
- `arbitraryDepth100And101And103WithOverlappingPermissionsConsistentAcrossAllEndpoints`:
  - Dựng chuỗi danh mục sâu **103 cạnh** (`depth 0 → ... → 103`), cấp 3 quyền chồng lấn (root `includeDescendants=true`, depth 50 `includeDescendants=true`, depth 101 trực tiếp).
  - Cả 4 API (`GET /api/products/{id}`, `GET /api/products?userId=...`, `GET /api/products?userId=...&sortBy=rating&sortDir=desc`, `GET /api/products/top-rated`) trả về nhất quán cả 3 sản phẩm ở độ sâu 100/101/103 với `totalElements = 3` (không trùng bản ghi).
  - Thu hồi quyền root & depth 50 → cả 4 API đồng loạt chỉ giữ lại sản phẩm depth 101 (`totalElements = 1`); thu hồi tiếp quyền trực tiếp → `totalElements = 0`.
- `malformedCategoryCycleTerminatesSafelyAcrossAllEndpoints`:
  - Tạo chu trình trực tiếp trong DB `CycleA → CycleB → CycleC → CycleA` và cấp quyền `includeDescendants=true` tại `CycleA`.
  - Cả 4 API kết thúc an toàn không lặp vô hạn và trả về đúng 1 sản phẩm (`totalElements = 1`).
- `tieBreaksByCreatedAtDescAndThenIdDescWhenRatingAndCountMatch`:
  - Xác minh thứ tự tie-break chính xác theo `createdAt DESC`, sau đó `id DESC` khi `averageRating` và `reviewCount` bằng nhau.

---

## 8 & 9. Bằng chứng Header Search giữ sort (`R2-03`) & Responsive 320px (`R2-04`)

- **Xác minh qua source code & build (`typecheck` / `lint` / `build` PASS):**
  - `PublicHeader.tsx`: giữ `sort`, `categoryId`, `subCategoryId`, `storeId` khi đang ở `/products`, cập nhật `q`, xóa `page`, không mang param từ route khác, đồng bộ `keyword` với URL.
  - `PublicHeader.tsx`: kích thước cụm header tại `320px` thu gọn còn `~298px <= 305px` (`clientWidth`), không dùng `overflow-x-hidden`.
- **Browser E2E trực tiếp:** **`Not Verified`** (môi trường phiên remediation này không mở trình duyệt thực để đo trực tiếp DOM `scrollWidth`/`clientWidth` và network trace; ghi nhận trung thực ở Mục 12).

---

## 10. Query Count, `EXPLAIN (ANALYZE, BUFFERS)` và HTTP Benchmark

### Query Count (H2 + PostgreSQL 18.3 cô lập)
- `noNPlusOneQueriesAcrossDistinctCategoriesAndSellersForAllPublicEndpoints`: **<= 3 SELECT** hằng số cho cả 3 API công khai (1 data projection + 1 count + 1 batch ảnh), xác minh chạy thành công ở page size **8 / 20 / 50 / 100**.

### `EXPLAIN (ANALYZE, BUFFERS)` — PostgreSQL 18.3 cô lập (`task013_bench_r3`, 160 sp / 944 review, đã xóa sau khi đo)
- Truy vấn Top-rated (đã gỡ `cd.depth < 100`, giữ chống chu trình `path`): **`Execution Time: 1.425 ms`**, `HashAggregate` **`loops=1`**, `shared hit=31`.

### HTTP Benchmark (160 sp / 944 review · warm-up 5 · 120 req/API · 8 concurrent · loopback)

| API | Mốc Codex Vòng 2 (`2751674`) | Sau Remediation (`e7828f1`) | Lỗi |
|---|---|---|---|
| `GET /api/products/top-rated?page=0&size=8` | `176.1 RPS` / avg `43.1 ms` / P95 `149.9 ms` | **`176.9 RPS`** / avg **`44.1 ms`** / P95 `167.0 ms` / P99 `209.9 ms` | `0/120` |
| `GET /api/products?sortBy=rating&sortDir=desc&page=0&size=12` | `159.6 RPS` / avg `49.2 ms` / P95 `91.2 ms` | **`242.7 RPS`** / avg **`32.1 ms`** / P95 **`46.8 ms`** / P99 `50.0 ms` | `0/120` |
| `GET /api/products?page=0&size=12` | — | **`225.9 RPS`** / avg **`35.1 ms`** / P95 `57.8 ms` / P99 `70.6 ms` | `0/120` |
| `GET /api/products/1` *(chi tiết)* | `212.3 RPS` / avg `37.4 ms` *(`/153`)* | **`271.0 RPS`** / avg **`29.1 ms`** / P95 `49.1 ms` / P99 `50.6 ms` | `0/120` |

> **Kết luận hiệu năng:** Không có hồi quy từ việc bỏ `cd.depth < 100`; mức giảm nhẹ RPS của API chi tiết trong mẫu đơn vòng 2 không lặp lại (`271.0 RPS`, avg `29.1 ms`).

---

## 11. Backend & Frontend Test Evidence

| Bộ kiểm thử | Lệnh / Môi trường | Kết quả |
|---|---|---|
| **Backend Full Suite (H2)** | `cd task; .\mvnw.cmd test "-DargLine=-javaagent:C:\Users\Admin\.m2\repository\net\bytebuddy\byte-buddy-agent\1.17.8\byte-buddy-agent-1.17.8.jar"` | **133/133 PASS** (`0 Failures, 0 Errors, 0 Skipped`, `BUILD SUCCESS`), gồm `IsolatedTestDatasourceGuardTest` 7/7 và `TopRatedProductsAndRatingIntegrationTest` 8/8. |
| **Backend PostgreSQL 18.3 cô lập** | `task013_pg_remediation` (clone schema-only từ `HTX`, `ddl-auto=validate`, `-Dhtx.test.allow-isolated-postgres=true`, xóa ngay sau khi test) | **32/32 PASS** (`TopRatedProductsAndRatingIntegrationTest` 8/8, `ProductDeleteIntegrationTest` 6/6, `ProductVisibilityPolicyTest` 5/5, `ProductModerationServiceTest` 6/6, `IsolatedTestDatasourceGuardTest` 7/7). *Lưu ý:* `ProductModerationIntegrationTests` (ngoài phạm vi TASK-013) gặp lỗi constraint `chk_category_reviewed_at` trên schema `HTX` thật vì fixture cũ không set `reviewedAt` (pass 7/7 trên H2). |
| **Frontend Typecheck** | `cd HTX-FE; npm run typecheck` | **PASS** (0 lỗi). |
| **Frontend Lint** | `cd HTX-FE; npm run lint` | **PASS** (0 lỗi; **4 warning** có sẵn ngoài phạm vi — đã xóa sạch warning tại `ProductSort.tsx`). |
| **Frontend Build** | `cd HTX-FE; npm run build` | **PASS** (`✓ built in 27.06s`). |

---

## 12. Các hạng mục `Not Verified` & Giới hạn UI hiện có

1. **Browser E2E trực tiếp cho phiên Remediation này (`Not Verified`):**
   - Thao tác tìm kiếm trên Header ở `/products?sort=rating_desc&page=2`, Back/Forward, F5 và quan sát trực tiếp network request `sortBy=rating&sortDir=desc`.
   - Đo DOM `scrollWidth` / `clientWidth` thực tế trên trình duyệt tại `320/375/768/1280px` cho `PublicHeader` trên trang chủ và trang danh sách sản phẩm.
   - Đo loading skeleton trên trình duyệt và thao tác Admin xóa sản phẩm thử trên trình duyệt.
2. **Giới hạn UI hiện có ngoài phạm vi `TASK-013`:**
   - Màn Admin quản lý đánh giá hiện mới có thao tác **Xem** và **Xóa**, chưa có nút **Ẩn/Hiện** đánh giá (API `PATCH` ẩn/hiện đã PASS qua HTTP ở vòng 2). Đề xuất tách thành backlog riêng nếu Project Owner muốn bổ sung nút UI này.

---

## 13. Danh sách file thay đổi (`13 files` trong commit `e7828f1`)

- **Backend (4 files):**
  - `task/src/main/java/com/example/task/products/repository/ProductRepository.java`
  - `task/src/test/java/com/example/task/support/IsolatedTestDatasourceGuard.java` *(mới)*
  - `task/src/test/java/com/example/task/support/IsolatedTestDatasourceGuardTest.java` *(mới)*
  - `task/src/test/java/com/example/task/products/controller/TopRatedProductsAndRatingIntegrationTest.java`
- **Frontend (6 files):**
  - `HTX-FE/src/features/products/constants/product-sort.constants.ts` *(mới)*
  - `HTX-FE/src/features/products/components/ProductSort.tsx`
  - `HTX-FE/src/features/products/pages/public/ProductListPage.tsx`
  - `HTX-FE/src/features/products/pages/htx/HTXProductListPage.tsx`
  - `HTX-FE/src/features/stores/components/StoreProductSection.tsx`
  - `HTX-FE/src/layouts/components/PublicHeader.tsx`
- **Tài liệu (3 files):**
  - `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/CHANGELOG.md`

---

## 14. Kết quả Final Acceptance & Đóng TASK-013 (2026-12-17)

> **Tuyên bố trung thực:** Kết quả dưới đây là **Developer self-verification (`Antigravity`, `SINGLE_AGENT`) và nghiệm thu theo điều kiện của Project Owner**, **không phải** independent review `PASS`. Lịch sử `FAIL` vòng 1 (`979e551`) và vòng 2 (`2751674`) của Reviewer độc lập (`Codex`) tại `docs/handoffs/TASK-013-REVIEW.md` được giữ nguyên hoàn toàn.

### 14.1. Xác minh cách ly PostgreSQL ở tầng quyền hạn DB & `ProductModerationIntegrationTests`
- Tạo tài khoản PostgreSQL không phải superuser (`NOSUPERUSER NOCREATEDB NOCREATEROLE`): `htx_test_runner`, `htx_mod_runner`, `htx_e2e_runner` chỉ sở hữu DB cô lập tạm thời (`task013_accept_pg`, `task013_mod_pg`, `task013_e2e_pg`) và bị xóa sạch ngay sau khi chạy xong.
- **Kiểm tra cách ly âm tính:** Chạy `psql -U htx_test_runner -d HTX -c "SELECT count(*) FROM products;"` → **`ERROR: permission denied for table products`** (xác nhận cách ly thực sự ở tầng PostgreSQL engine, không chỉ dựa vào tên DB hay system property).
- **Tổng hợp PostgreSQL 18.3 cô lập: 39/39 PASS:**
  - `task013_accept_pg` (clone schema-only từ `HTX`, `ddl-auto=validate`, role `htx_test_runner`): **32/32 PASS** (`TopRatedProductsAndRatingIntegrationTest` 8/8, `ProductDeleteIntegrationTest` 6/6, `ProductVisibilityPolicyTest` 5/5, `ProductModerationServiceTest` 6/6, `IsolatedTestDatasourceGuardTest` 7/7).
  - `task013_mod_pg` (schema cô lập Hibernate, role `htx_mod_runner`): `ProductModerationIntegrationTests` **7/7 PASS**.

### 14.2. Bằng chứng Browser E2E thật (Chrome Headless CDP · `35/35 PASS`)
Chạy trên môi trường cô lập hoàn toàn (PostgreSQL `task013_e2e_pg` + role `htx_e2e_runner` + Backend JAR cổng `18090` + Frontend production bundle cổng `15173` + Chrome Headless thật qua CDP):

| Nhóm kiểm thử | Kết quả | Bằng chứng đo thực tế trên Chrome |
|---|---|---|
| **Loading Skeleton** | **PASS** | Chặn tạm `/api/products/top-rated` qua CDP `Fetch.enable`: xác nhận DOM render 8 thẻ `.animate-pulse` trong lúc request đang xử lý. |
| **Trang chủ & `ProductCard`** | **PASS** | Hiển thị đúng 8 card sản phẩm được yêu thích; card đầu hiển thị `5.0 (2)`; nút `Xem tất cả` trỏ `/products?sort=rating_desc` và điều hướng đúng; sản phẩm chưa đánh giá (`Bưởi Chưa Đánh Giá E2E`) hiển thị `(0)`. |
| **`R2-03` — Search giữ rating sort** | **PASS** | Từ `/products?sort=rating_desc` → trang 2 (`/products?sort=rating_desc&page=2`) → tìm `"Cam"` ở Header → URL thành `/products?q=Cam&sort=rating_desc` (reset `page`), dropdown giữ `"rating_desc"`, network request thực tế là `GET /api/products?keyword=Cam&status=ACTIVE&page=0&size=12&sortBy=rating&sortDir=desc`; F5 giữ nguyên URL, dropdown & network request; Back khôi phục `/products?sort=rating_desc&page=2`; Forward khôi phục `/products?q=Cam&sort=rating_desc`. |
| **`R2-04` — Responsive Header** | **PASS** | Đo trên cả `/` và `/products?sort=rating_desc`: `320px` → `320/320`, `375px` → `375/375`, `768px` → `753/753`, `1280px` → `1265/1265`; `overflowX=visible` trên cả `html` và `body` (không dùng `overflow-x-hidden`). |
| **Admin xóa SP fixture qua UI** | **PASS** | Đăng nhập Admin fixture trên `/login` → mở `/admin/products` → bấm Xóa `"Ổi Xóa Thử E2E"` → xác nhận hộp thoại → sản phẩm biến mất khỏi danh sách Admin và không còn xuất hiện trên `/products?sort=rating_desc`. |

### 14.3. Hạng mục ngoài phạm vi (Backlog riêng)
- Màn Admin quản lý đánh giá hiện chưa có nút UI **Ẩn/Hiện** đánh giá (API `PATCH` ẩn/hiện đã PASS qua HTTP ở vòng 2); ghi nhận làm backlog riêng ngoài phạm vi `TASK-013`.

### 14.4. Trạng thái đóng Task
- Toàn bộ tiêu chí nghiệm thu bắt buộc của `TASK-013` đã đạt, không còn lỗi chặn. Chuyển `TASK-013` sang **`Done`** trong `docs/TASKS.md` (giữ nhánh cục bộ chờ Project Owner quyết định merge/push).
