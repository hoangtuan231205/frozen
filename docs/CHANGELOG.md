# LỊCH SỬ THAY ĐỔI DỰ ÁN (CHANGELOG)

> **Cập nhật lần cuối:** 2026-12-16  
> **Lưu ý về nguồn dữ liệu:** Hiện tại repository dự án chưa có Git commit lịch sử (`HTX/` và `HTX-FE/` chưa khởi tạo `.git`; `task/` ở nhánh `master` chưa có commit). Do đó, lịch sử dưới đây được tổng hợp **hoàn toàn dựa trên bằng chứng có thật** từ file migration SQL (`task/src/main/resources/db/migration/`), source code hiện tại, tài liệu đặc tả sẵn có trong `docs/` và nhật ký các phiên triển khai đã kiểm chứng. Không tự tạo lịch sử giả định.  
> **Tài liệu liên quan:** [PROJECT.md](./PROJECT.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [PROGRESS.md](./PROGRESS.md) | [BUGS.md](./BUGS.md)

---

## [Unreleased] — Nhánh `feat/task-013-top-rated-products-and-card-rating` (2026-12-17)

### Sản phẩm được yêu thích & Hiển thị đánh giá sao trên `ProductCard` (`TASK-013`)
- **Final Post-review Remediation (2026-12-17 — xử lý dứt điểm `TASK013-R2-01`..`R2-04` & warning Fast Refresh):**
  - **`TASK013-R2-01` (An toàn DB test trước Hibernate):** Tạo `IsolatedTestDatasourceGuard` (`ApplicationContextInitializer`) xác minh datasource cô lập (chỉ cho phép H2 `jdbc:h2:mem:` hoặc PostgreSQL cô lập có opt-in `-Dhtx.test.allow-isolated-postgres=true` từ `systemProperties`/test source + `ddl-auto=validate/none` + `spring.config.import` rỗng) **trước khi Spring khởi tạo `DataSource`/Hibernate**, kèm `IsolatedTestDatasourceGuardTest` (7/7 pass, chứng minh `DataSource` không bao giờ được tạo khi bị từ chối). Loại bỏ toàn bộ `deleteAll()` toàn bảng khỏi `TopRatedProductsAndRatingIntegrationTest`, chuyển sang dọn đúng các bản ghi fixture theo ID trong `@AfterEach`.
  - **`TASK013-R2-02` (Quyền danh mục sâu bất kỳ & chống chu trình):** Gỡ giới hạn `cd.depth < 100` khỏi toàn bộ 6 CTE đệ quy `cat_descendants` trong `ProductRepository.java`, giữ kiểm tra chống chu trình bằng `path`, đồng nhất 4 endpoint (`detail`, `list`, `rating sort`, `top-rated`) ở độ sâu 100/101/103+, quyền chồng lấn và dữ liệu cây có chu trình (`A → B → C → A`), giữ nguyên `<= 3 SELECT` và `HashAggregate loops=1`.
  - **`TASK013-R2-03` & `TASK013-R2-04` (Header search giữ sort & responsive 320px):** Cập nhật `PublicHeader.tsx` giữ `sort`/`categoryId`/`subCategoryId`/`storeId`, dùng tham số `q` và reset `page` khi tìm kiếm trên `/products` (không rò query param từ route khác, đồng bộ input khi Back/Forward); thu gọn padding/nút header ở breakpoint `<640px` chống cuộn ngang ở 320px mà không dùng `overflow-x-hidden`.
  - **Fast Refresh Lint Warning:** Tách `ProductSortValue`, `SORT_OPTION_MAP`, `MANAGED_PRODUCT_SORT_VALUES` sang `HTX-FE/src/features/products/constants/product-sort.constants.ts` (giảm tổng cảnh báo lint từ 6 xuống 4 cảnh báo cũ ngoài phạm vi).
  - **Kiểm thử & Final Acceptance (2026-12-17 — Developer self-verification theo điều kiện Project Owner, đóng `TASK-013` → `Done`):** BE H2 **133/133 pass**; PostgreSQL 18.3 cô lập bằng tài khoản riêng không phải superuser (`permission denied` trên DB `HTX` thật) **39/39 pass** (`32/32` `ddl-auto=validate` + `ProductModerationIntegrationTests` `7/7`); `EXPLAIN` top-rated `1.425 ms` (`HashAggregate loops=1`); HTTP benchmark 0 lỗi (`176.9 / 242.7 / 225.9 / 271.0 RPS`); FE `typecheck`/`lint`/`build` pass; **Chrome Headless CDP E2E 35/35 pass** (`R2-03` search giữ `sort=rating_desc` + network `sortBy=rating&sortDir=desc` + F5 + Back/Forward, `R2-04` responsive 320/375/768/1280px `scrollWidth===clientWidth` & `overflowX=visible`, Loading Skeleton, Top-Rated 8 card, unrated `(0)`, Admin xóa SP fixture qua UI). Giữ nguyên lịch sử FAIL 2 vòng review của Codex.
- **Vòng sửa lỗi Review 2/2 (2026-12-17 — xử lý `TASK013-H1`, `M1`–`M5`, `L1`):**
  - **`TASK013-H1` & `TASK013-M1` (Loại bỏ N+1 & tổng hợp lặp AVG/COUNT):** Thêm `PublicProductListingProjection` và `ProductResponse.fromProjection(...)`; hợp nhất truy vấn công khai (`searchPublicProducts`, `searchPublicProductsOrderByRating`, `findTopRatedPublicProducts`) sang CTE `review_agg` tính `AVG`/`COUNT` 1 lần (`HashAggregate loops=1`), lấy sẵn `category`/`user`/`averageRating`/`reviewCount` ngay trong câu truy vấn danh sách và giữ 1 truy vấn batch ảnh → giảm từ 20/44/104 SELECT xuống **<= 3 SELECT** hằng số cho mọi page size (8/20/50/100).
  - **`TASK013-M2` (Quyền danh mục cây sâu bất kỳ):** Thay chuỗi 3 cấp `parent_id` cố định bằng CTE đệ quy chống vòng lặp `WITH RECURSIVE cat_descendants` (áp dụng đồng nhất cho data và count query của danh sách thường, xếp hạng rating và top-rated), khớp với `CategoryPermissionService`.
  - **`TASK013-M5` & `TASK013-L1` (Thin Controller & hợp đồng `sortDir` cho rating):** Xóa nhánh rẽ `sortBy=rating`, overload `boolean` và lặp `clamp` phân trang khỏi `ProductController`, gom về `ProductService`; siết `sortBy=rating` chỉ chấp nhận `desc` hoặc rỗng (`asc`/giá trị sai trả HTTP `400`).
  - **`TASK013-M3` & `TASK013-M4` (Frontend mobile & màn quản lý HTX):** Cập nhật `ProductRatingRow` (`flex-wrap`, sao `h-3 w-3 sm:h-3.5 sm:w-3.5`, bỏ `overflow-hidden` cắt nội dung) chống tràn ở 320px/375px; thêm `MANAGED_PRODUCT_SORT_VALUES` & `allowedSortValues` vào `ProductSort`, truyền `showRating={false}` cho `ProductCard` trên `HTXProductListPage` để không hiển thị tùy chọn sort rating không được `/api/products/manage` hỗ trợ và không hiển thị sao 0.0 mặc định.
  - **Kiểm thử & Tài liệu:** Thêm fail-closed guard chống chạy cleanup lên DB thật trong `TopRatedProductsAndRatingIntegrationTest`, mở rộng kiểm thử (H2 **123/123 pass**, PostgreSQL 18.3 cô lập **16/16 pass**, `EXPLAIN (ANALYZE, BUFFERS)` + HTTP benchmark 160 sp/944 review), bổ sung checklist kiến trúc phân tầng & N+1 vào `docs/cẩm nang code BE.md`.
- **Bổ sung vòng 1/2 (Added):**
  - Backend: Bổ sung `averageRating` (làm tròn 1 chữ số thập phân) và `reviewCount` vào `ProductResponse` bằng truy vấn tổng hợp batch `ReviewRepository.aggregateRatingByProductIds` (chỉ tính đánh giá gốc `ACTIVE`, `rating` 1..5, không N+1).
  - Backend: Bổ sung endpoint công khai `GET /api/products/top-rated?page=0&size=8` (chỉ lấy sản phẩm công khai có ít nhất 1 đánh giá hợp lệ, tuân thủ `ProductVisibilityPolicy`, sắp xếp DB-side theo `averageRating DESC, reviewCount DESC, createdAt DESC, id DESC`) và hỗ trợ `GET /api/products?sortBy=rating&sortDir=desc`.
  - Backend Tests: Bổ sung `TopRatedProductsAndRatingIntegrationTest` (3/3 pass qua `springSecurityFilterChain`; toàn bộ suite **121/121 pass**).
  - Frontend: Tạo `ProductRatingRow.tsx` (hỗ trợ sao lẻ, trạng thái `☆☆☆☆☆ (0)` khi chưa có đánh giá), tích hợp vào `ProductCard.tsx` (cả chế độ grid & list), thêm tùy chọn `"Đánh giá cao nhất"` (`rating_desc`) vào `ProductSort.tsx`, và thay thế hoàn toàn placeholder trên `TopRatedProductsSection.tsx` bằng dữ liệu thật (tối đa 8 sản phẩm, nút `Xem tất cả` điều hướng `/products?sort=rating_desc`, đầy đủ trạng thái loading/empty/error + thử lại).

---

## [Unreleased] — Nhánh `refactor/backend-dto-structure` (2026-12-17)

### Chuẩn hóa cấu trúc DTO Backend (`TASK-012`)
- **Chỉnh sửa cấu trúc (Refactored — không thay đổi API contract, JSON field, validation hay nghiệp vụ):**
  - Tách và di chuyển toàn bộ **10 file DTO sai cấu trúc** trên **8 module** (`address`, `cart`, `contact`, `media`, `order`, `order/dispute`, `reviews`, `statistics`, `users`) vào đúng `dto/request/` (**20 Request DTO**) và `dto/response/` (**41 Response DTO**), mỗi DTO độc lập một file Java khớp tên class.
  - Xóa toàn bộ các file tổng hợp `*Dtos.java` (`CartDtos.java`, `OrderDtos.java`, `DisputeDtos.java`, `AnalyticsDtos.java`, `PasswordResetDtos.java`, `EmailVerificationDtos.java`) và 4 file đặt thẳng trong `dto/` (`AddressDto.java`, `ContactRequestCreateRequest.java`, `UploadedImageResponse.java`, `ProductRatingSummary.java`).
  - Cập nhật đầy đủ import & tham chiếu trên toàn bộ Controller, Service và Test; `mvnw clean compile` (279 files) và `mvnw test` (**118/118 pass**).

---

## [Unreleased] — Nhánh `fix/bug-r18-admin-delete-product` (2026-12-16)

### Khắc phục lỗi HTTP 500 khi Admin/HTX xóa sản phẩm (`BUG-R18`)
- **Khắc phục lỗi (Fixed):**
  - `ProductRepository.java`: Sửa `findByIdForUpdate` thành truy vấn khóa `PESSIMISTIC_WRITE` thuần trên bảng `products` (loại bỏ `LEFT JOIN FETCH` gây lỗi PostgreSQL `FOR UPDATE cannot be applied to the nullable side of an outer join`).
  - `ProductService.java`, `ProductController.java`, `OrderItemRepository.java`, `CartItemRepository.java`: Áp dụng kết hợp **Hard Delete** (khi sản phẩm chưa có `order_items`, dọn ảnh an toàn qua `deletePhysicalFileIfUnreferenced`) và **Soft Delete** (`ProductStatus.DELETED` khi đã có `order_items`, giữ nguyên đơn hàng/chi tiết đơn hàng/doanh thu lịch sử/SKU). Luôn dọn `cart_items` liên quan trong cùng transaction. Không thay đổi schema DB hay constraint `order_items_product_fkey`.
  - `CheckoutAndOrderService.java`: Khóa `Product` theo thứ tự `productId` tăng dần (`findByIdForUpdate`) trước khi kiểm tra khả dụng để loại bỏ race condition giữa xóa sản phẩm và tạo đơn hàng.
  - `GlobalExceptionHandler.java`: Map SQLSTATE `23503` (vi phạm Foreign Key) sang HTTP `409 Conflict` thay vì `500 Internal Server Error`.
  - Frontend (`DeleteProductDialog.tsx`, `product.service.ts`, `AdminProductListPage.tsx`, `HTXProductListPage.tsx`): Cập nhật thông điệp xác nhận xóa mới, chặn double-submit, hiển thị thông báo thực tế từ Backend và tự lùi trang khi xóa sản phẩm cuối cùng trên trang phân trang.
  - Kiểm thử: Bổ sung `ProductDeleteIntegrationTest.java` (pass **6/6** trên PostgreSQL 18.3 cô lập với `ddl-auto=validate`, **118/118** toàn bộ suite H2, FE `typecheck`/`lint`/`build` pass).

---

## [Unreleased] — Nhánh `feat/task-007-password-reset` (2026-12-16)

### Quên mật khẩu, Xác minh Email & Thu hồi phiên (`TASK-007`)
- **Vòng sửa lỗi Review 2/2 (2026-12-16 — xử lý `TASK007-H1`, `H2`, `M1`..`M4`, `L1`, `L2`, `O1`):**
  - **Migration `V13__email_verification_and_security_hardening.sql`** (giữ nguyên `V11`, `V12`): bổ sung `users.email_verified_at TIMESTAMPTZ NULL`, `users.email_verification_required BOOLEAN NOT NULL DEFAULT FALSE` (không tự đánh dấu tài khoản legacy đã xác minh), và bảng `email_verification_sessions`.
  - **`TASK007-H1` (Chống Account Enumeration khi SMTP lỗi):** Bật `@EnableAsync` + executor giới hạn hàng đợi `passwordResetMailExecutor` (`TaskApplication`), tách gửi email sang `PasswordResetMailAsyncListener` (`@TransactionalEventListener(AFTER_COMMIT)`), trả `200 OK` đồng nhất kể cả khi SMTP lỗi/timeout/đầy hàng đợi, chỉ thu hồi đúng `sessionId` lỗi và ghi telemetry nội bộ không PII.
  - **`TASK007-H2` (Xác minh quyền sở hữu email):** Thêm `EmailVerificationController`/`EmailVerificationService` (đăng ký mới Customer/HTX yêu cầu OTP email trước khi đăng nhập lần đầu, `POST /api/users` không cấp JWT trước xác minh; tài khoản legacy vẫn đăng nhập và xác minh trong Hồ sơ bằng JWT + mật khẩu hiện tại + OTP); Password Reset bắt buộc `email_verified_at != null` ở mọi bước và chặn email trùng không phân biệt chữ hoa/thường; tách domain HMAC OTP (`email-verify:` vs `pwd-reset-otp:`); đổi email xóa `email_verified_at` và thu hồi phiên cũ. FE bổ sung `EmailVerificationCard.tsx` cho `RegisterPage`, `HTXRegistrationSuccessPage`, và `ProfileForm`.
  - **`TASK007-M1` / `M2` / `M3` / `L1` / `L2`:** Thống nhất thứ tự khóa DB `User → Session` chống deadlock; `PasswordResetRateLimiter` kiểm tra IP trước khi cấp bucket email, giới hạn `maxBuckets` & dọn bucket hết hạn trong `PasswordResetCleanupJob`; chặn mass assignment trên `User` (`@JsonProperty(READ_ONLY)` + reset tường minh trong `UserService.createUser`); `JwtService` chỉ mặc định `ver = 0` khi thiếu claim `ver` và từ chối mọi giá trị không hợp lệ (`null`, chuỗi, số thực, âm, boolean, tràn `Long`); `UserService.login` dùng scalar query `findActiveTokenVersionById` bỏ qua Hibernate L1 cache.
  - **`TASK007-M4` (Frontend RAM-only `resetToken`):** `PasswordResetContext` tự xóa session khi rời `/forgot-password` & `/reset-password`; `ForgotPasswordPage` và `ResetPasswordPage` dùng `AbortController` + cleanup khi unmount để tránh response trễ phục hồi session.
  - **`TASK007-O1` (Thu hồi hoàn toàn SSE phiên cũ):** `RealtimeTokenService` chuyển sang token 4 phần gắn `tokenVersion` (mặc định TTL `1800s`, từ chối token 3 phần cũ); `NotificationController` kiểm tra `tokenVersion` với DB trước khi subscribe; `RealtimeNotificationPublisher` dùng `VersionedEmitter` (TTL `1800000ms`), chống race với `minValidVersionByUserId` và đóng mọi emitter phiên cũ sau commit `UserCredentialsChangedEvent`.
- **Vòng triển khai 1/2 (2026-12-16):**
  - Dependency `org.springframework.boot:spring-boot-starter-mail` trong `task/pom.xml` và cấu hình SMTP/Password Reset qua biến môi trường (`application.properties`, `application-prod.properties`, `.env.example`).
  - Migration `V12__password_reset_otp_and_token_version.sql` (giữ nguyên `V11`): bổ sung `users.token_version`, `users.password_changed_at` và bảng `password_reset_sessions`.
  - Backend: `PasswordResetController` (`POST /api/users/password-reset/{request-otp,verify-otp,confirm}`), `PasswordResetService` (OTP 6 số `SecureRandom`, HMAC-SHA256 có khóa riêng gắn với tài khoản & phiên, reset token 32-byte Base64URL chỉ lưu hash, `noRollbackFor` lưu `failed_attempts`, pessimistic lock chống double verify/confirm, gửi email cảnh báo bảo mật sau commit), `PasswordResetRateLimiter`, `PasswordResetMailSender`/`SmtpPasswordResetMailSender`, `PasswordResetCleanupJob`, và `PasswordResetFlowIntegrationTest` (10/10 pass).
  - Frontend: `PasswordResetContext.tsx`/`passwordResetStore.ts` (lưu `resetToken` thuần RAM, không dùng `location.state`/storage/URL/cookie), hoàn thiện `ForgotPasswordPage.tsx` và `ResetPasswordPage.tsx`, hiển thị thông báo thành công trên `LoginPage.tsx` (không tự đăng nhập).
- **Chỉnh sửa (Changed):**
  - `User.java`, `JwtService.java`, `JwtAuthenticationFilter.java`, `UserService.java`: bổ sung `token_version` + claim `ver` (tương thích ngược token cũ chưa có `ver` = `0`), vô hiệu hóa toàn bộ JWT cũ khi đặt lại/đổi mật khẩu, chống race condition `login` vs `reset`, kiểm tra giới hạn 72 byte cho BCrypt.
  - `SecurityConfig.java`: chỉ `permitAll()` đúng 3 endpoint `POST` của luồng password reset.

---

## [Unreleased] — Nhánh `feat/task-001-spring-security-jwt` (2026-12-14)

### Bảo mật & Ổn định hóa sau tích hợp JWT (`TASK-003`, `TASK-004`, `TASK-002`, `TASK-001`, `TASK-011`)
- **TASK-001, vòng review 2 (2026-12-16)**
  - Dùng principal Spring Security để xác định người thực hiện thao tác ghi sản phẩm, ảnh sản phẩm, media và đánh giá. Kiểm tra vai trò và quyền sở hữu phía Backend. Admin tiếp tục có thể tạo sản phẩm cho gian hàng được phép.
  - Dùng chung xử lý HTTP 401 khi xóa đánh giá. Bổ sung regression test cho thao tác ghi chéo tài khoản, quyền ghi hợp lệ và biên hết hạn JWT.
  - Bảo vệ hồ sơ và quyền danh mục theo chính chủ/Admin. Thêm chi tiết gian hàng công khai cho HTX đang hoạt động, đã xác minh. Phiên đăng nhập tải lại qua API hồ sơ được bảo vệ.
  - Khôi phục kiểm tra số điện thoại khi cập nhật hồ sơ. Yêu cầu quyền Admin hoặc HTX đã xác minh khi xuất Excel và giới hạn HTX theo gian hàng. Luồng tải mẫu Excel yêu cầu vai trò HTX hoặc Admin.
  - Dùng chung xử lý HTTP 401 cho các thao tác tải file và xóa sản phẩm trong phạm vi. Chuẩn hóa các cách đọc danh tính nội bộ và sinh khóa ký JWT ngẫu nhiên khi chạy mặc định thiếu cấu hình khóa.
- **Bổ sung (Added):**
  - `HTX-FE/src/features/auth/context/authContextStore.ts`: Tách `AuthContext` khỏi `AuthContext.tsx` để tương thích tuyệt đối với Vite React Fast Refresh (`BUG-R06`).
  - `GET /api/users/public-stores` (`UserController.java`, `UserService.java`, `UserResponse.publicView`): Endpoint công khai an toàn chỉ trả danh sách gian hàng HTX đã xác thực (`ACTIVE` & `isVerified=true`) và ẩn `verificationFileUrl` (`BUG-R07`).
  - Spring Security + JWT Bearer (`JwtService`, `JwtAuthenticationFilter`, `SecurityConfig`, `AuthLoginResponse`, `UserResponse`, `UpdateUserProfileRequest`, `JwtServiceAndFilterTest`, `UserControllerSecurityTest` — commits `350259e`, `da24441`, `e49a204`, `6035f5f`).
- **Khắc phục lỗi hồi quy (Fixed):**
  - Khắc phục lỗi `Error: useAuth must be used within an AuthProvider` tại `AuthGuard` do Vite Fast Refresh tái tạo `AuthContext` (`BUG-R06`).
  - Khắc phục lỗi 401/403 trên các trang công khai (`/`, `/products`, `/stores`, `/contact`, `/products/:id`) bằng cách chuyển `store.service.ts`, `cooperative.service.ts` (`fetchVerifiedCooperatives`), `useProducts.ts` sang `/api/users/public-stores` (`BUG-R07`).
  - Khắc phục lỗi đăng ký Customer (`POST /api/users`) không cấp JWT khiến phiên sau đăng ký bị 401 và mất phiên khi tải lại trang (`BUG-R08`).
  - Sửa thứ tự matcher trong `SecurityConfig.java` (đặt `/api/users/cooperatives` và `/api/products/{manage,moderation,export,import/template}` trước wildcard/path-variable `permitAll()`), tắt đăng ký trùng `JwtAuthenticationFilter` bằng `FilterRegistrationBean`, bổ sung `spring.config.import` nạp `.env`, thêm `buildAuthHeaders()` cho tải/xuất Excel, tự đăng xuất sạch khi nhận HTTP 401 trên `apiClient.ts`/`AuthContext.tsx`, gỡ `email`/`status` dư khỏi payload `PUT /api/users/{id}`, và cập nhật test rollback `ProductMediaAndRichTextTests` phù hợp với mã sản phẩm tự sinh `V10` (`BUG-R09`).

---

## [2026-12-14 — Baseline `350259e`] — Chuẩn hóa tài liệu & Excel không cột SKU

### Bổ sung (Added)
- **Hệ thống tài liệu chuẩn hóa & quy tắc phối hợp đa AI (`TASK-111`, `TASK-112`):**
  - Tạo [AGENTS.md](../AGENTS.md) tại thư mục gốc `HTX/` quy định danh mục tài liệu bắt buộc đọc (bao gồm `docs/cẩm nang code BE.md` cho BE và `docs/FRONTEND_GUIDELINES.md` cho FE) và quy trình xử lý mâu thuẫn tài liệu.
  - Tạo quy tắc tương thích Cline trong `.clinerules/` (`01-project-workflow.md`, `02-backend-rules.md`, `03-frontend-rules.md`).
  - Tạo 8 tài liệu chuẩn trong `docs/`: `PROJECT.md`, `ARCHITECTURE.md`, `TASKS.md`, `PROGRESS.md`, `BUGS.md`, `CHANGELOG.md`, `AI_ROLES.md`, và `FRONTEND_GUIDELINES.md`.
- **Unit test cho Excel sản phẩm:** Bổ sung `ProductExcelServiceTest.java` (3 test case kiểm tra template/export không chứa cột mã sản phẩm và import đi qua `createProductForExcel`).

### Chỉnh sửa (Changed)
- **Chuẩn hóa quản trị dự án & đồng bộ tài liệu cũ (`TASK-112`):**
  - Đồng bộ `HTX-FE/AGENTS.md` và `HTX-FE/README.md` với hiện trạng đã tích hợp Backend thực tế (loại bỏ mô tả "frontend demo không backend").
  - Nâng cấp `docs/TASKS.md` với 9 trường quản trị (`Assigned Agent`, `Reviewer`, `Git Branch / Worktree`, `Locked Scope`, `Started At`, `Last Updated`, `Test Evidence`, `Handoff Notes`, `Blocked Reason`), nguyên tắc 1 task = 1 tác nhân chính, chống chồng lấn phạm vi file, thứ tự ưu tiên mới (bổ sung `TASK-011` kiểm thử baseline) và quy trình 5 bước an toàn Flyway (`TASK-005`).
  - Nâng cấp `docs/PROGRESS.md` bỏ hoàn toàn con số `%` ước lượng, thay bằng ma trận 6 mức xác minh có bằng chứng (`Implemented`, `Unit Tested`, `Integration Tested`, `E2E Tested`, `Reviewed`, `Production Ready`).
  - Nâng cấp `docs/AI_ROLES.md` bổ sung Definition of Done thống nhất, quyền phê duyệt cuối của Project Owner, quy trình nhận/bàn giao, xử lý xung đột, review chéo, quy định Git branch/worktree, cấm tự ý merge/push/deploy, bảo vệ dữ liệu và mẫu báo cáo kết thúc phiên.
  - Rà soát gỡ bỏ chuỗi đăng nhập CSDL nhạy cảm khỏi `docs/BUGS.md` và bổ sung anchor chuẩn hóa toàn bộ liên kết tham chiếu chéo.
- **Nhập / Xuất Excel sản phẩm không dùng cột `Mã SKU` (`ProductExcelService.java`, `ProductImportDialog.tsx`, `ProductModerationIntegrationTests.java`):**
  - Gỡ cột `"Mã SKU"` khỏi `EXPORT_HEADERS`, `TEMPLATE_HEADERS` và dòng mẫu trong file Excel mẫu.
  - Bỏ tra cứu cập nhật theo `SKU` khi nhập Excel; mọi dòng hợp lệ đều đi qua `productService.createProductForExcel(req)` để tự động sinh mã sản phẩm và kiểm tra quyền danh mục giống hệt tạo trực tiếp trên giao diện.
  - Cập nhật ghi chú hướng dẫn trên `ProductImportDialog.tsx`.
- **Ảnh hưởng tương thích (Breaking / Behavior Change):**
  - File Excel xuất ra và file mẫu nhập thay đổi thứ tự cột (không còn cột `Mã SKU`). File Excel cũ còn cột `Mã SKU` khi tải lên sẽ được hệ thống tự động bỏ qua cột mã và tạo sản phẩm mới với mã tự sinh.

---

## [2026-12-10 → 2026-12-14] — Chuỗi nâng cấp COD 2 phía, Phân tích kinh doanh & Tự sinh mã sản phẩm

### 1. Ràng buộc danh mục HTX khi Admin tạo/sửa sản phẩm
- **Chỉnh sửa:**
  - **Backend (`ProductService.java`):** Bắt buộc gọi `categoryPermissionService.assertCanUseCategory(owner, category)` ngay cả khi người thực hiện là `ADMIN`.
  - **Frontend (`AdminProductCreatePage.tsx`, `AdminProductEditPage.tsx`, `ProductForm.tsx`):** Nạp danh mục theo `fetchAllowedCategoriesForUser(htxId)` thay vì tải toàn bộ cây danh mục; tự xóa lựa chọn danh mục cũ nếu Admin đổi sang HTX khác không sở hữu danh mục đó.

### 2. Tự động sinh mã sản phẩm & quản lý mã bất biến (Migration `V10`)
- **Bổ sung:**
  - **Backend:** Tạo `ProductCodeGeneratorService` (định dạng `{HTX_PREFIX}-{CATEGORY_PREFIX}-{6_CHỮ_SỐ_NGẪU_NHIÊN}` dùng `SecureRandom`, chuẩn hóa tiếng Việt & bỏ tiền tố `HTX`/`Hợp tác xã`), Entity/Repository `IssuedProductCode` + `IssuedProductCodeRepository`, unit test `ProductCodeGeneratorServiceTest` (7 test).
  - **Database (`V10__product_code_auto_generation.sql`):** Mở rộng `products.sku` lên `VARCHAR(100) NOT NULL`, tạo index `idx_products_sku_lower`, tạo bảng `issued_product_codes` và backfill toàn bộ SKU hiện có (không đổi mã cũ).
  - **Frontend:** Tạo `productCodePreview.ts`, `ProductCodeBadge.tsx`; hiển thị cấu trúc dự kiến `{PREFIX}-XXXXXX` khi tạo mới, readonly khi chỉnh sửa, sao chép mã & tìm kiếm theo mã (debounce 350ms) trên danh sách sản phẩm và trang thống kê.
- **Chỉnh sửa & Tương thích:**
  - Gỡ trường `sku` khỏi `ProductRequest` (BE) và `product.schema.ts` / `ProductMutationPayload` (FE). Đặt `updatable = false` cho `Product.sku`.
  - **API Breaking Change:** Client không còn truyền `sku` khi tạo/sửa sản phẩm; trường `sku` luôn do Backend sinh và trả về.

### 3. Hệ thống Thống kê & Phân tích kinh doanh cho HTX và Admin (Migration `V9`)
- **Bổ sung:**
  - **Backend:** Tạo `AnalyticsEnums`, `AnalyticsDtos`, `HtxAnalyticsService`, `HtxAnalyticsExcelService` (xuất Excel 6 sheet bằng Apache POI `5.4.0`), unit test `HtxAnalyticsServiceTest` (8 test). Mở rộng `SalesStatisticsController` với bộ API `/api/htx/sales-statistics/{overview,revenue-trend,sales-volume,categories,products,orders,customers,export}` và `/api/admin/sales-statistics/*` kèm `/api/admin/sales-statistics/top-cooperatives`.
  - **Database (`V9__analytics_snapshots_and_indexes.sql`):** Thêm cột `products.unit`, snapshot `order_items.(category_id, category_name, unit)`, backfill từ dữ liệu hiện hành và tạo 4 composite index phục vụ truy vấn thống kê.
  - **Frontend:** Xây dựng bộ Dashboard modular tại `HTX-FE/src/features/statistics/htx/` (`HtxBusinessStatisticsPage`, `StatisticsHeaderAndFilters`, `RevenueSummaryCards`, `RevenueTrendChart`, `CategoryRevenueChart`, `SalesVolumeChart`, `TopProductsSection`, `TopCooperativesSection`, `CategoryPerformanceTable`, `ProductPerformanceTable`, `ProductDetailDrawer`, `OrderStatusChart`, `CustomerStatisticsCard`, `BusinessInsights`), tái sử dụng cho cả HTX và Admin qua `SalesStatisticsPage.tsx`.
- **Khắc phục lỗi:**
  - Sửa lỗi đảo ngược thứ tự comparator `TOP_REVENUE` trong `HtxAnalyticsService.resolveProductComparator` (lỗi `.reversed()` 2 lần làm sản phẩm doanh thu 0 đ đứng đầu) và lọc sản phẩm doanh thu `<= 0` khỏi tab Top doanh thu/sản lượng trên `TopProductsSection.tsx`.

### 4. Loại bỏ hoàn toàn OTP giao nhận & Chuẩn hóa xác nhận COD 2 phía (Migration `V7`, `V8`)
- **Loại bỏ (Removed):**
  - **Backend:** Xóa 10 file OTP giao nhận (`DeliveryOtpController`, `DeliveryOtpService`, `OtpAttemptRecorder`, `OtpSecurityService`, `DeliveryOtpDtos`, `OrderDeliveryVerification`, `OrderDeliveryVerificationRepository`, `OtpVerificationStatus`, `OrderVerificationScheduler`, `OtpSecurityServiceTest`).
  - **Frontend:** Xóa hook `useOtpCountdown.ts` và toàn bộ UI/text liên quan đến OTP giao nhận.
- **Chỉnh sửa & Khắc phục lỗi:**
  - **Backend:** Chuẩn hóa đối chiếu hai phía trong `OrderReconciliationService` (chỉ chuyển `COMPLETED` + `PAID` khi HTX báo giao & thu đủ COD + Customer xác nhận trực tiếp + không có tranh chấp). Gộp thao tác báo giao hàng & thu tiền COD qua `DeliverAndCollectCodRequest` trên `PATCH /api/htx/orders/{id}/delivered`. Cập nhật thông báo bỏ nhắc OTP.
  - **Database (`V7`, `V8`):** Cập nhật constraint `orders_completion_source_check` cho phép `DUAL_CONFIRMATION`, migrate notification cũ `ORDER_SHIPPING_FEE_CONFIRMED → ORDER_CONFIRMED` (khắc phục lỗi HTTP 500), thu hồi các bản ghi OTP `PENDING` chưa dùng trong `order_delivery_verifications` nhưng vẫn bảo toàn lịch sử `VERIFIED` cho audit log.
  - **Frontend:** Thay nút báo giao hàng ngay lập tức trên `HtxOrderDetailPage.tsx` bằng form/dialog xác nhận giao hàng và thu tiền COD có validation; thống nhất 3 mốc tiến độ trong `VerificationProgress.tsx`; sửa lỗi React render `NotificationProvider` trong `NotificationBell.tsx`.
- **Ảnh hưởng tương thích:**
  - Toàn bộ endpoint OTP giao nhận cũ bị ngừng cung cấp; `PATCH /api/htx/orders/{id}/delivered` yêu cầu body `DeliverAndCollectCodRequest` hợp lệ thay vì body rỗng.

### 5. Loại bỏ phí vận chuyển khỏi đơn hàng (Migration `V6`)
- **Database (`V6__remove_shipping_fee_from_orders.sql` — 2026-12-10):**
  - Chuyển đơn cũ ở trạng thái `AWAITING_SHIPPING_CONFIRMATION` về `PENDING`.
  - Xóa cột `shipping_fee`, `shipping_fee_confirmed_at` khỏi bảng `orders`; định nghĩa lại `total_amount` thành `GENERATED ALWAYS AS (subtotal) STORED`.

---

## [2026-12-03 → 2026-12-05] — Nền tảng Kiểm duyệt sản phẩm, Thư viện ảnh, Rich Text & Đăng ký HTX (Migration `V2`, `V5`)

*(Dựa trên dấu thời gian các file migration và tài liệu đặc tả sẵn có trong `docs/`)*

### Bổ sung (Added)
- **Kiểm duyệt sản phẩm (`V5__product_moderation_approval.sql` — 2026-12-03, [product-moderation-api.md](./product-moderation-api.md)):** Bổ sung `ProductApprovalStatus` (`PENDING`, `APPROVED`, `REJECTED`, `LEGACY_APPROVED`), `ProductModerationService`, `ProductContentChangeDetector`, `ProductVisibilityPolicy`, giao diện duyệt sản phẩm Admin và bộ test `ProductModerationIntegrationTests`, `ProductModerationServiceTest`.
- **Thư viện nhiều ảnh & Rich Text (`V2__product_images_and_temp_uploads.sql` — 2026-12-05, [product-rich-text-api.md](./product-rich-text-api.md)):** Tạo bảng `product_images`, `temp_uploaded_files`, dịch vụ upload media, `HtmlSanitizerService` (Jsoup), TipTap Editor ở FE và bộ test `ProductMediaAndRichTextTests`.
- **Đăng ký HTX, Phân quyền danh mục & Thông báo Realtime SSE ([htx-registration-categories-api.md](./htx-registration-categories-api.md)):** Triển khai `user_category_permissions`, `category_proposals`, `RealtimeNotificationPublisher` (SSE + HMAC token), bộ test `CooperativeRegistrationTests`, `CooperativeApprovalTests`, `CategoryProposalAndSearchTests`, `CooperativeListAndRealtimeNotificationTests`.

---

## [Trước 2026-12-03] — Khởi tạo nền tảng hệ thống

- Khởi tạo Backend Spring Boot (`task/`) với các module cơ bản: `users`, `categories`, `products`, `reviews`, `address`, `cart`, `order`, `chat`, `contact`, `notifications`, `statistics`.
- Khởi tạo Frontend React 19 + TypeScript + Vite (`HTX-FE/`) theo Feature-based Architecture với 4 layout (`UserLayout`, `AuthLayout`, `HTXLayout`, `AdminLayout`).
- Lưu tài liệu tham khảo ban đầu: `docs/cẩm nang code BE.md`, `task/user_authentication_specification.md`, `HTX-FE/AGENTS.md`, `HTX-FE/README.md`, `docs/ảnh giao diện/`.
