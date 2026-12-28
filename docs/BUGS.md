# QUẢN LÝ LỖI VÀ RỦI RO KỸ THUẬT (BUGS)

> **Cập nhật lần cuối:** 2026-12-14  
> **Tài liệu liên quan:** [ARCHITECTURE.md](./ARCHITECTURE.md) | [TASKS.md](./TASKS.md) | [PROGRESS.md](./PROGRESS.md) | [CHANGELOG.md](./CHANGELOG.md)

---

## 1. Phân loại trạng thái & mức độ

- **Trạng thái:** `Open (Confirmed)` (đã xác nhận trực tiếp từ source code) | `Open (Suspected)` (nghi ngờ, cần kiểm chứng thêm) | `In Progress` | `Resolved` | `Won't Fix`
- **Mức độ nghiêm trọng:** `Critical` | `High` | `Medium` | `Low`

---

## 2. Danh sách lỗi ĐÃ XÁC NHẬN đang mở (Open — Confirmed)

<a id="bug-001"></a>
### BUG-001 — Giả mạo danh tính qua HTTP Header `X-Auth-User-Id` (Thiếu xác thực JWT / Spring Security)
- **Mức độ:** `Critical` | **Trạng thái:** `In Progress` *(đã triển khai trên nhánh `feat/task-001-spring-security-jwt`, pass 91/91 test BE + build FE; chờ nghiệm thu E2E trình duyệt & phê duyệt merge vào `main`)* | **Task liên quan:** [TASK-001](./TASKS.md#task-001)
- **Module & File liên quan:**
  - `task/pom.xml` (chỉ có `spring-security-crypto`, không có `spring-boot-starter-security`)
  - `task/src/main/java/com/example/task/users/validator/ActorAccessValidator.java`
  - Tất cả Controller đọc `@RequestHeader("X-Auth-User-Id")`
  - `HTX-FE/src/lib/apiClient.ts`, `HTX-FE/src/features/auth/context/AuthContext.tsx`
- **Mô tả & Cách tái hiện:**
  1. Gửi bất kỳ request HTTP nào (ví dụ `PATCH /api/products/1/approve` hoặc `GET /api/admin/sales-statistics/overview`) kèm header `X-Auth-User-Id: <id_của_admin>` mà không cần đăng nhập.
  2. Backend chỉ truy vấn DB xem ID đó có `role == ADMIN` không rồi cho phép thực thi.
- **Nguyên nhân:** Hệ thống chưa triển khai Spring Security Filter Chain và cơ chế token có chữ ký (JWT/HttpOnly session cookie) như đặc tả `task/user_authentication_specification.md`.
- **Giải pháp đề xuất:** Tích hợp Spring Security + JWT (Access/Refresh Token hoặc Session Cookie), lấy principal từ `SecurityContextHolder`, loại bỏ hoàn toàn tin cậy header `X-Auth-User-Id`.

<a id="bug-002"></a>
### BUG-002 — Lộ chuỗi băm mật khẩu (`password`) trong response JSON của `UserController`
- **Mức độ:** `Critical` | **Trạng thái:** `Resolved` *(trên `fix/task-002-user-dto-and-access-control` & `feat/task-001-spring-security-jwt`; `UserControllerSecurityTest` 7/7 pass; chờ merge vào `main`)* | **Task liên quan:** [TASK-002](./TASKS.md#task-002)
- **Module & File liên quan:**
  - `task/src/main/java/com/example/task/users/entity/User.java` (dòng 30–31: trường `password` không có `@JsonIgnore` hay `@JsonProperty(access = WRITE_ONLY)`)
  - `task/src/main/java/com/example/task/users/controller/UserController.java` (trả trực tiếp `ResponseEntity<User>` và `ResponseEntity<List<User>>`)
- **Mô tả & Cách tái hiện:** Gọi `GET /api/users`, `GET /api/users/{id}`, hoặc `POST /api/users/login` → JSON trả về chứa nguyên trường `"password": "$2a$10$..."` (BCrypt hash).
- **Nguyên nhân:** Trả trực tiếp JPA Entity `User` thay vì DTO và thiếu annotation chặn serialize trường `password`.
- **Giải pháp đề xuất:** Tạo `UserResponse` DTO không chứa `password`, dùng `UserResponse` trên toàn bộ `UserController`, đồng thời thêm `@JsonProperty(access = JsonProperty.Access.WRITE_ONLY)` trên `User.password`.

<a id="bug-003"></a>
### BUG-003 — Thiếu kiểm tra xác thực & phân quyền trên nhiều endpoint của `UserController` (và lỗ hổng mass-assignment `status`)
- **Mức độ:** `Critical` | **Trạng thái:** `In Progress` *(đã triển khai `TASK-002` + `TASK-001` trên `feat/task-001-spring-security-jwt` + sửa thứ tự matcher `SecurityConfig` & ẩn `verificationFileUrl` ở `publicView`; chờ nghiệm thu E2E & merge vào `main`)* | **Task liên quan:** [TASK-002](./TASKS.md#task-002), [TASK-001](./TASKS.md#task-001)
- **Module & File liên quan:**
  - `task/src/main/java/com/example/task/users/controller/UserController.java` (`GET /api/users`, `GET /{id}`, `PUT /{id}`, `PATCH /{id}/status`, `PATCH /{id}/changepassword`, `DELETE /{id}`)
  - `task/src/main/java/com/example/task/users/service/UserService.java` (dòng 200–248)
- **Mô tả & Cách tái hiện:**
  1. Gọi `GET /api/users` không cần header xác thực → trả toàn bộ danh sách tài khoản trong hệ thống.
  2. Gọi `PATCH /api/users/{id}/status?status=ACTIVE` hoặc `DELETE /api/users/{id}` không cần xác thực Admin → thay đổi trạng thái hoặc xóa mềm bất kỳ tài khoản nào (thậm chí tự kích hoạt + gắn `isVerified=true` cho tài khoản HTX tại `UserService.java:244`).
  3. Gọi `PUT /api/users/{id}` với body `{"fullName":"...", "status":"ACTIVE"}` → ghi đè trực tiếp `existingUser.setStatus(user.getStatus())` (`UserService.java:235`).
- **Nguyên nhân:** Các endpoint cũ của `UserController` được viết trước khi có `ActorAccessValidator` và chưa được refactor bổ sung kiểm tra quyền.
- **Giải pháp đề xuất:** Thực hiện 2 bước tuần tự: (1) `TASK-002` bổ sung kiểm tra `ActorAccessValidator` & tách `UpdateUserProfileRequest` chặn mass-assignment; (2) `TASK-001` thay `X-Auth-User-Id` bằng JWT/Spring Security. **Lưu ý:** Không được đánh dấu `BUG-003` đã khắc phục hoàn toàn khi mới xong `TASK-002` mà chưa xong `TASK-001`.

<a id="bug-004"></a>
### BUG-004 — Lưu cứng thông tin đăng nhập CSDL trong `application.properties` & bật `show-sql=true`
- **Mức độ:** `High` | **Trạng thái:** `Resolved` *(đã tách biến môi trường & `.env.example` tại commit `350259e`, bổ sung `spring.config.import` nạp `.env` cục bộ gitignored)* | **Task liên quan:** [TASK-003](./TASKS.md#task-003)
- **Module & File liên quan:** `task/src/main/resources/application.properties` (dòng 2–7), `RealtimeTokenService.java` (dòng 27–34)
- **Mô tả:** Thông tin đăng nhập CSDL (`spring.datasource.username` và `spring.datasource.password`) đang được khai báo trực tiếp dạng plaintext trong file cấu hình; `spring.jpa.show-sql=true` gây log dày đặc ở production; `app.realtime.secret` chưa được cấu hình cố định qua biến môi trường nên sinh ngẫu nhiên mỗi lần restart (làm toàn bộ SSE token đang dùng hết hiệu lực sau mỗi lần khởi động lại server).
- **Giải pháp đề xuất:** Chuyển toàn bộ thông tin kết nối DB và secret sang biến môi trường (`.env.example`), tách profile `dev`/`prod` và tắt `show-sql` ở production trước khi khởi tạo Git baseline (`TASK-004`).

<a id="bug-005"></a>
### BUG-005 — Chưa có lịch sử Git quản lý mã nguồn
- **Mức độ:** `High` | **Trạng thái:** `Resolved` *(đã khởi tạo Monorepo Git trên nhánh `main`, baseline commit `350259e`)* | **Task liên quan:** [TASK-004](./TASKS.md#task-004)
- **Module & File liên quan:** Thư mục gốc `HTX/`, `HTX-FE/` (không có `.git`), `task/` (có `.git` nhưng `master` chưa có commit nào).
- **Tác động:** Không có khả năng rollback, audit lịch sử, hay làm việc song song an toàn qua branch/PR.
- **Giải pháp đề xuất:** Khởi tạo Git repository có `.gitignore` chuẩn sau khi xử lý `BUG-004`.

<a id="bug-006"></a>
### BUG-006 — Không có công cụ quản lý Migration tự động (chạy SQL tay song song `ddl-auto=update`)
- **Mức độ:** `High` | **Trạng thái:** `Open (Confirmed)` | **Task liên quan:** [TASK-005](./TASKS.md#task-005)
- **Module & File liên quan:** `task/pom.xml`, `task/src/main/resources/application.properties`, `task/src/main/resources/db/migration/V2..V10`
- **Mô tả:** `pom.xml` không có Flyway/Liquibase; các file `V2, V5, V6, V7, V8, V9, V10` trong `db/migration/` không tự động thực thi khi khởi động Spring Boot. Các constraint `CHECK`, cột generated `total_amount`, index thống kê và bảng `issued_product_codes` dễ bị thiếu nếu triển khai trên DB mới.
- **Giải pháp đề xuất:** Tích hợp Flyway và chuyển `ddl-auto` sang `validate` cho môi trường production.

<a id="bug-007"></a>
### BUG-007 — Trang Thống kê Sản phẩm & Gian hàng Admin bị cắt dữ liệu ở 100 bản ghi và phát sinh N+1 HTTP request
- **Mức độ:** `Medium` | **Trạng thái:** `Open (Confirmed)` | **Task liên quan:** [TASK-006](./TASKS.md#task-006)
- **Module & File liên quan:**
  - `HTX-FE/src/features/statistics/hooks/useProductStatistics.ts` (dòng 34–56)
  - `HTX-FE/src/features/statistics/hooks/useStoreStatistics.ts` (dòng 34–45)
  - `task/src/main/java/com/example/task/products/controller/ProductController.java` (`buildSafePageable` giới hạn `size <= 100`)
- **Mô tả & Cách tái hiện:**
  1. Mở `/admin/statistics/products` hoặc `/admin/statistics/stores`.
  2. FE gửi `GET /api/products?page=0&size=1000`, nhưng Backend giới hạn `Math.min(size, 100)` → khi hệ thống có >100 sản phẩm, số liệu thống kê bị thiếu âm thầm.
  3. Sau đó `useProductStatistics` gọi `Promise.all(list.map(p => fetchProductRatingSummary(p.id)))` → bắn đồng thời tới 100 HTTP request `GET /api/reviews/product/{id}/summary`.
- **Giải pháp đề xuất:** Xây dựng API thống kê tổng hợp server-side thay cho việc tải danh sách về client rồi tự cộng dồn.

<a id="bug-008"></a>
### BUG-008 — Một số route trên giao diện vẫn là `PlaceholderPage` (chưa có chức năng thật)
- **Mức độ:** `Medium` | **Trạng thái:** `Open (Confirmed)` | **Task liên quan:** [TASK-007](./TASKS.md#task-007), [TASK-008](./TASKS.md#task-008)
- **Module & File liên quan:**
  - `HTX-FE/src/features/auth/pages/ForgotPasswordPage.tsx` (`/forgot-password`) — *Đã triển khai trên nhánh `feat/task-007-password-reset` (`TASK-007`, chờ review/nghiệm thu).*
  - `HTX-FE/src/features/auth/pages/ResetPasswordPage.tsx` (`/reset-password`) — *Đã triển khai trên nhánh `feat/task-007-password-reset` (`TASK-007`, chờ review/nghiệm thu).*
  - `HTX-FE/src/features/roles/pages/AdminRoleListPage.tsx` (`/admin/roles`) — *Còn `PlaceholderPage` (`TASK-008`).*
  - `HTX-FE/src/features/permission-groups/pages/AdminPermissionGroupListPage.tsx` (`/admin/permission-groups`) — *Còn `PlaceholderPage` (`TASK-008`).*
- **Mô tả:** Người dùng truy cập các route trên chỉ thấy khung thông báo đang phát triển (`PlaceholderPage`).

<a id="bug-009"></a>
### BUG-009 — Mã nguồn tồn dư (dead code) và tên/comment cũ sau khi bỏ OTP & bỏ SKU Excel
- **Mức độ:** `Low` | **Trạng thái:** `Open (Confirmed)` | **Task liên quan:** [TASK-010](./TASKS.md#task-010)
- **Module & File liên quan:**
  - `HTX-FE/src/mocks/**` và `HTX-FE/src/features/contact/pages/ContactPage.tsx` (không còn được import bởi route/feature nào).
  - `task/src/main/java/com/example/task/products/service/ProductService.java` (`updateProductForExcel` không còn caller sau khi bỏ cột SKU trong Excel).
  - `task/src/main/java/com/example/task/order/enums/VerificationMode.java` (giữ tên `DUAL_OTP` cho tương thích DB dù đã bỏ OTP) và comment cũ trong `OrderStatusValidator.java:13`.
  - *(Lưu ý: `HTX-FE/AGENTS.md` và `HTX-FE/README.md` đã được đồng bộ với Backend thực tế trong `TASK-112`.)*

<a id="bug-010"></a>
### BUG-010 — Ràng buộc cứng email chỉ chấp nhận đuôi `@gmail.com`
- **Mức độ:** `Low` | **Trạng thái:** `Open (Confirmed)` | **Task liên quan:** [TASK-010](./TASKS.md#task-010)
- **Module & File liên quan:** `task/src/main/java/com/example/task/users/service/UserService.java` (dòng 42–43: `GMAIL_PATTERN`).
- **Mô tả:** Tài khoản HTX hoặc Admin có email cơ quan/tên miền riêng (ví dụ `@htx.vn`) bị từ chối khi đăng ký hoặc cập nhật email qua API, dù các test (`ProductModerationIntegrationTests`) dùng `@htx.vn` bằng cách save thẳng qua Repository.

<a id="bug-011"></a>
### BUG-011 — Lỗi chính tả tên Enum `Roles.COSTUMER`
- **Mức độ:** `Low` | **Trạng thái:** `Open (Confirmed)`
- **Module & File liên quan:** `task/src/main/java/com/example/task/enums/Roles.java`, `HTX-FE/src/constants/permissions.ts`, dữ liệu cột `users.role` trong PostgreSQL.
- **Mô tả:** Enum viết là `COSTUMER` thay vì `CUSTOMER`. **Cảnh báo:** Đang được sử dụng đồng nhất ở cả BE, FE và dữ liệu DB; tuyệt đối **không tự ý đổi tên** khi chưa có kế hoạch migration DB + cập nhật đồng bộ toàn bộ FE/BE.

---

## 3. Các vấn đề NGHI NGỜ / Cần kiểm chứng thêm (Open — Suspected)

<a id="bug-s01"></a>
### BUG-S01 — Khả năng toàn bộ Integration Test (`@SpringBootTest` + H2) có thể thất bại do khác biệt cú pháp PostgreSQL vs H2 sau các migration `V6`–`V10`
- **Mức độ:** `Medium` | **Trạng thái:** `Resolved` *(đã chạy trọn bộ 7 class Integration Tests trên H2: 31/31 pass sau khi cập nhật test rollback của `ProductMediaAndRichTextTests` phù hợp với mã sản phẩm tự sinh `V10`)* | **Task liên quan:** [TASK-011](./TASKS.md#task-011), [TASK-009](./TASKS.md#task-009)
- **Module & File liên quan:** `task/src/test/java/com/example/task/*Tests.java`, `task/src/test/resources/application.properties`
- **Lý do nghi ngờ:** Phiên làm việc gần nhất đã xác minh biên dịch 16/16 file test và chạy pass 23 unit test Mockito, nhưng chưa chạy toàn bộ 7 file `*IntegrationTests.java` (chạy trên H2 in-memory). Cần chạy trọn bộ suite ở `TASK-011` để xác nhận 100%.

<a id="bug-s02"></a>
### BUG-S02 — Trạng thái áp dụng migration `V8__deprecate_delivery_otp_flow.sql` trên DB PostgreSQL cục bộ
- **Mức độ:** `Low` | **Trạng thái:** `Open (Suspected)` | **Task liên quan:** [TASK-011](./TASKS.md#task-011), [TASK-005](./TASKS.md#task-005)
- **Module & File liên quan:** `task/src/main/resources/db/migration/V8__deprecate_delivery_otp_flow.sql`
- **Lý do nghi ngờ:** Các migration `V7`, `V9`, `V10` đã được ghi nhận chạy trên PostgreSQL cục bộ; cần xác minh xem `V8` (vô hiệu hóa toàn bộ bản ghi `PENDING` cũ trong `order_delivery_verifications`) đã được chạy trên DB cục bộ chưa trước khi chuẩn hóa Flyway.

<a id="bug-s03"></a>
### BUG-S03 — Khả năng mở rộng của SSE in-memory khi chạy nhiều instance Backend
- **Mức độ:** `Low` | **Trạng thái:** `Open (Suspected)`
- **Module & File liên quan:** `task/src/main/java/com/example/task/notifications/service/RealtimeNotificationPublisher.java`
- **Mô tả:** `emittersByUserId` lưu trong `ConcurrentHashMap` trên RAM của một JVM. Với triển khai 1 instance hiện tại không có vấn đề, nhưng nếu scale ngang nhiều instance sẽ cần Redis Pub/Sub hoặc message broker.

---

## 4. Danh sách lỗi ĐÃ KHẮC PHỤC (Resolved)

| Mã | Tên lỗi | File liên quan | Nguyên nhân & Cách sửa | Kiểm thử sau sửa |
|---|---|---|---|---|
| **BUG-R01** | HTTP 500 trên `PATCH /api/htx/orders/{id}/confirm-payment` và `GET /api/notifications` | `V7__fix_completion_source_and_legacy_notifications.sql` | Constraint `orders_completion_source_check` thiếu `DUAL_CONFIRMATION`; bản ghi thông báo cũ chứa enum `ORDER_SHIPPING_FEE_CONFIRMED` đã bị xóa. Đã cập nhật constraint và migrate dữ liệu về `ORDER_CONFIRMED`. | Đã áp dụng trên PostgreSQL cục bộ. |
| **BUG-R02** | HTTP 400 `"Vui lòng xác nhận đã giao hàng thành công"` khi HTX bấm giao hàng + còn chữ OTP trên UI | `HtxOrderDetailPage.tsx`, `CustomerOrderDetailPage.tsx`, `VerificationProgress.tsx` | Nút báo giao hàng cũ gửi request rỗng không khớp `DeliverAndCollectCodRequest`. Đã thay bằng form xác nhận giao hàng & thu COD đầy đủ validation, xóa sạch UI OTP giao nhận. | Pass kiểm tra build, typecheck & `OrderReconciliationServiceTest` (5/5). |
| **BUG-R03** | Lỗi React `Cannot update a component ('NotificationProvider') while rendering ('NotificationBell')` | `NotificationBell.tsx` | Gọi `refreshNotifications()` ngay trong callback updater của `setOpen(...)`. Đã tách khỏi render/state updater sang event handler chuẩn. | Pass kiểm tra lint, typecheck & runtime console. |
| **BUG-R04** | Top doanh thu trong Dashboard thống kê hiển thị sản phẩm doanh thu 0 đ lên đầu | `HtxAnalyticsService.java`, `TopProductsSection.tsx` | Lỗi gọi `.reversed()` lồng 2 lần trong `resolveProductComparator` làm đảo ngược thứ tự doanh thu từ thấp lên cao; thêm lọc sản phẩm doanh thu `<= 0` khỏi tab Top doanh thu/sản lượng. | `HtxAnalyticsServiceTest` (8/8 pass). |
| **BUG-R05** | Admin thêm/sửa sản phẩm cho HTX không bắt kiểm tra danh mục HTX đã đăng ký | `ProductService.java`, `AdminProductCreatePage.tsx`, `AdminProductEditPage.tsx`, `ProductForm.tsx` | BE bỏ qua `assertCanUseCategory` khi actor là Admin và FE nạp toàn bộ danh mục thay vì danh mục được phép của HTX. Đã áp kiểm tra bắt buộc ở cả BE & FE. | BE `test-compile` & FE `typecheck`/`eslint` pass. |
| **BUG-R06** | Lỗi `Error: useAuth must be used within an AuthProvider` tại `AuthGuard` trên Vite HMR | `authContextStore.ts`, `AuthContext.tsx`, `useAuth.ts` | `AuthContext.tsx` vừa export `AuthContext` (`createContext`) vừa export `AuthProvider`, vi phạm React Fast Refresh khiến Vite HMR tạo tham chiếu Context mới khác với Provider đang mount. Đã tách `authContextStore.ts` thuần `.ts`. | FE `typecheck`, `lint` (0 lỗi, hết warning trên `AuthContext.tsx`) và `build` pass. |
| **BUG-R07** | Các trang công khai (`/`, `/products`, `/stores`, `/contact`, `/products/:id`) bị 401/403 sau khi khóa `GET /api/users` cho Admin | `UserController.java`, `UserService.java`, `UserResponse.java`, `SecurityConfig.java`, `store.service.ts`, `cooperative.service.ts`, `useProducts.ts` | FE công khai gọi `GET /api/users` để lấy gian hàng HTX đã duyệt. Đã tạo endpoint công khai an toàn `GET /api/users/public-stores` (chỉ trả HTX `ACTIVE` & `isVerified=true`, ẩn `verificationFileUrl`) và chuyển các service FE công khai sang dùng endpoint này. | `UserControllerSecurityTest` (7/7 pass), FE `typecheck`/`lint`/`build` pass. |
| **BUG-R08** | Khách hàng đăng ký mới (`POST /api/users`) vào trạng thái đã đăng nhập trên FE nhưng không có JWT token | `UserController.java`, `auth.service.ts` | `POST /api/users` trả `UserResponse` không kèm `accessToken`, trong khi `RegisterPage` gọi `setAuthenticatedUser(createdUser)`. Đã cập nhật `POST /api/users` trả `AuthLoginResponse` kèm JWT cho tài khoản `ACTIVE` và lưu token tại `registerCustomer`. | `UserControllerSecurityTest` (7/7 pass), FE `typecheck`/`lint`/`build` pass. |
| **BUG-R09** | Sai thứ tự matcher trong `SecurityConfig`, thiếu Bearer header xuất/mẫu Excel, thiếu xử lý 401 hết phiên trên `apiClient`, thiếu `spring.config.import` nạp `.env` và đăng ký trùng `JwtAuthenticationFilter` | `SecurityConfig.java`, `application.properties`, `apiClient.ts`, `AuthContext.tsx`, `product.service.ts` | `/api/users/{id}` đặt trước `/api/users/cooperatives`; `/api/products/**` mở rộng cả `/manage`/`/export`; `fetch` xuất/mẫu Excel thiếu header JWT; 401 không dọn phiên gây polling lỗi liên tục. Đã sắp xếp lại matcher, thêm `FilterRegistrationBean` tắt đăng ký trùng, thêm `buildAuthHeaders()`, sự kiện `santm:auth-unauthorized` và `spring.config.import`. | BE 91/91 tests pass (60 Unit + 31 Integration), FE `typecheck`/`lint`/`build` pass. |
| **BUG-R10** | **Confirmed · Critical** — Một số thao tác ghi nhận danh tính actor từ dữ liệu do client gửi | `ProductController`, `ProductImageController`, `MediaController`, `ReviewController` và các service tương ứng | API lấy actor từ principal Spring Security. Các kiểm tra vai trò, chủ tài nguyên và quyền danh mục dùng danh tính đã xác thực. Regression test chạy qua `SecurityFilterChain`. | Đã sửa trong phạm vi được Project Owner mở rộng. Chờ review vòng 2. |
| **BUG-R11** | **Confirmed · Critical/High** — Hồ sơ công khai làm lộ dữ liệu tài khoản và cho phép phục hồi phiên với token hết hạn | `SecurityConfig`, `UserController`, `AuthContext` | Tách endpoint gian hàng công khai, giới hạn hồ sơ cho chính chủ hoặc Admin, giữ khôi phục phiên qua endpoint được bảo vệ. | Đã sửa trên bản bàn giao vòng 2, chờ review. |
| **BUG-R12** | **Confirmed · High** — Cập nhật hồ sơ thiếu kiểm tra số điện thoại và quyền đọc dữ liệu danh mục/xuất Excel chưa đủ | `UserService`, `UserController`, `SecurityConfig` | Khôi phục kiểm tra định dạng/trùng số và xử lý chuỗi rỗng. Kiểm tra quyền đọc danh mục và giới hạn xuất Excel theo vai trò, phạm vi gian hàng. | Đã sửa trên bản bàn giao vòng 2, chờ review. |
| **BUG-R13** | **Confirmed · Medium** — Một số yêu cầu tải file hoặc phản hồi văn bản bỏ qua xử lý hết phiên | `product.service.ts`, category, chat, review và HTX analytics | Dùng xử lý 401 chung cho ba yêu cầu trực tiếp của sản phẩm và yêu cầu xóa đánh giá. | **Còn mở (technical debt)** với category, chat và HTX analytics. PO chuyển vào backlog [TASK-009](./TASKS.md#task-009) ngày 2026-12-16. |

### Phát hiện trong nghiệm thu runtime 16/12/2026

| Mã | Mức độ và trạng thái | Bằng chứng và cách tái hiện |
|---|---|---|
| `BUG-R14` | **Medium · Confirmed · Open** | Trên `0d886b3` với DB QA, Admin xóa tài khoản thử và nhận 204; tài khoản biến mất khỏi danh sách và không nhận token khi đăng nhập. Bằng phiên Admin gọi `GET /api/users/{id}` với ID đó hoặc ID chưa tồn tại: đều nhận 500, trong khi hồ sơ vắng mặt cần phản hồi 404. Phạm vi nghiệm thu `TASK-002`. |
| `BUG-R15` | **Medium · Confirmed về hành vi · Open** | Trong hội thoại QA, gửi tệp tổng hợp, xác nhận GET download 200. UI chỉ có nút tải đối với tệp đã gửi. DELETE trên URI tài nguyên đính kèm trả 404; GET sau đó vẫn tải được. Nút Bỏ tệp ở bản nháp hoạt động. PO cần xác nhận xóa tệp đã gửi có phải chức năng phải nghiệm thu. |
| `BUG-R16` | **Low · Confirmed · Open** | Admin vào Người dùng khách hàng → Chỉnh sửa thông tin khách hàng. Form hiển thị tiêu đề Chỉnh sửa Người dùng Quản trị, sau lưu quay về danh sách người dùng quản trị. Đối chiếu GET hồ sơ xác nhận thay đổi vẫn lưu đúng Customer. |
| `BUG-R17` | **Low · Confirmed · Open** | Checkout COD trên đơn tổng hợp vẫn hiển thị câu “Phí vận chuyển sẽ được HTX xác nhận” trong khi quy tắc hiện hành đã bỏ phí vận chuyển. Đây là sai lệch nội dung hiển thị quan sát được; ca QA tạo đơn COD thành công. |
| `BUG-R18` | **High · Confirmed · Resolved** *(nhánh `fix/bug-r18-admin-delete-product`)* | Admin xóa sản phẩm ID 24 (`HL-NN-224412`) tại `/admin/products` gọi `DELETE /api/products/24` bị HTTP 500 do 2 nguyên nhân gốc: (1) `ProductRepository.findByIdForUpdate` kết hợp `@Lock(PESSIMISTIC_WRITE)` với `LEFT JOIN FETCH` vi phạm PostgreSQL (`FOR UPDATE cannot be applied to the nullable side of an outer join`), và (2) `ProductController.delete` luôn gọi `hardDeleteProduct` xóa vật lý dù `order_items` có `ON DELETE RESTRICT` (`order_items_product_fkey`, SQLSTATE `23503`). Đã sửa kết hợp Hard Delete (không có `order_items`) và Soft Delete (`ProductStatus.DELETED`, bảo toàn đơn hàng/doanh thu/SKU), dọn `cart_items`, khóa `FOR UPDATE` thuần trên `products` chống race xóa–checkout, map `23503` → `409 Conflict`, cập nhật hộp thoại & phân trang FE. Pass 118/118 H2 + 6/6 PostgreSQL 18.3 cô lập (`ddl-auto=validate`) + FE typecheck/lint/build. Kiểm thử thao tác trực tiếp trên trình duyệt: `Not Verified`. |
