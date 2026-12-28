# KIẾN TRÚC HỆ THỐNG — SÀN TMĐT HỢP TÁC XÃ (HTX E-COMMERCE)

> **Cập nhật lần cuối:** 2026-12-14  
> **Tài liệu liên quan:** [../AGENTS.md](../AGENTS.md) | [PROJECT.md](./PROJECT.md) | [TASKS.md](./TASKS.md) | [PROGRESS.md](./PROGRESS.md) | [BUGS.md](./BUGS.md) | [CHANGELOG.md](./CHANGELOG.md) | [AI_ROLES.md](./AI_ROLES.md) | [FRONTEND_GUIDELINES.md](./FRONTEND_GUIDELINES.md) | [cẩm nang code BE.md](./cẩm%20nang%20code%20BE.md)

---

## 1. Kiến trúc tổng thể

Hệ thống được thiết kế theo mô hình **Client–Server tách biệt (SPA + Monolithic Modular REST API + SSE)** kết nối một cơ sở dữ liệu quan hệ **PostgreSQL** và lưu trữ tập tin cục bộ trên đĩa (`uploads/`).

```mermaid
flowchart LR
    subgraph Client["Trình duyệt người dùng (React 19 SPA)"]
        UI["UserLayout / HTXLayout / AdminLayout / AuthLayout"]
        AC["apiClient (fetch + X-Auth-User-Id)"]
        SSE_C["NotificationProvider (EventSource SSE)"]
    end

    subgraph DevProxy["Vite Dev Server (:5173)"]
        Proxy["Proxy /api & /uploads -> :8080"]
    end

    subgraph Backend["Spring Boot 4.2.0 Monolith (:8080)"]
        Ctrl["21 REST Controllers"]
        Svc["Domain Services & Policies"]
        Evt["Spring ApplicationEventPublisher"]
        SSE_S["RealtimeNotificationPublisher (SseEmitter)"]
        Repo["Spring Data JPA Repositories"]
        FileSvc["FileStorageService & HtmlSanitizerService"]
    end

    subgraph Storage["Lưu trữ"]
        DB[("PostgreSQL (HTX)")]
        Disk[("Local Disk (task/uploads)")]
    end

    UI --> AC
    UI --> SSE_C
    AC --> Proxy --> Ctrl
    SSE_C --> Proxy --> SSE_S
    Ctrl --> Svc
    Svc --> Repo --> DB
    Svc --> FileSvc --> Disk
    Svc --> Evt
    Evt -- "AFTER_COMMIT" --> SSE_S
```

---

## 2. Kiến trúc Frontend (`HTX-FE/`)

Frontend áp dụng **Feature-based Architecture** (tổ chức theo miền nghiệp vụ thay vì gom theo loại file).

### 2.1. Phân lớp và luồng dữ liệu
- **`src/app/`**: Điểm khởi tạo `App.tsx`, cấu hình `providers.tsx` (`AuthProvider`, `CartProvider`, `NotificationProvider`, `ProductDraftProvider`), bảng định tuyến `router.tsx`, và hai route guard (`AuthGuard.tsx`, `PermissionGuard.tsx`).
- **`src/layouts/`**: 4 khung giao diện tách biệt:
  - `UserLayout`: Cổng thương mại công khai + khu vực tài khoản Customer.
  - `AuthLayout`: Đăng nhập, đăng ký, đăng ký HTX.
  - `HTXLayout`: Kênh quản lý gian hàng HTX (yêu cầu `role === "HTX" && status === "ACTIVE" && isVerified === true`).
  - `AdminLayout`: Kênh quản trị toàn sàn (yêu cầu `role === "ADMIN"`).
- **`src/features/<domain>/`**: 18 module nghiệp vụ độc lập (`admin-dashboard`, `admin-users`, `auth`, `categories`, `chat`, `commerce`, `contact`, `cooperatives`, `home`, `htx-dashboard`, `notifications`, `permission-groups`, `products`, `profile`, `reviews`, `roles`, `statistics`, `stores`).
  - Mỗi module chia nhỏ thành `pages/`, `components/`, `hooks/`, `services/`, `schemas/`, `types/`, `utils/`.
- **`src/lib/apiClient.ts`**: Wrapper `fetch` tập trung, tự động gắn `Content-Type: application/json` (trừ `FormData`) và header `X-Auth-User-Id` lấy từ `sessionStorage`, chuẩn hóa lỗi thành `ApiError(message, status)`.
- **`src/components/ui/` & `src/components/common/`**: UI primitives theo shadcn/ui và thành phần tái sử dụng (`Pagination`, `RichTextRenderer`, `VerifiedBadge`, `CategoryAutocomplete`, `CategoryTreeSelect`, ...).

### 2.2. Quản lý trạng thái (State Management)
- Không dùng Redux/Zustand; kết hợp **React Context** cho trạng thái toàn cục (`AuthContext`, `CartContext`, `NotificationProvider`, `ProductDraftContext`) với **Custom Hooks + Local State** tại từng feature.
- `AuthContext` luôn gọi `GET /api/users/{id}` khi khởi tạo ứng dụng để đồng bộ lại `role`, `status`, `isVerified` từ Backend thay vì tin cậy giá trị lưu trong browser storage.
- `NotificationProvider` mở kết nối SSE tới `/api/notifications/stream?token=...` (token lấy từ `POST /api/notifications/stream-token`) và phát sự kiện cập nhật cho chuông thông báo, danh sách duyệt HTX/danh mục/sản phẩm và chat.

---

## 3. Kiến trúc Backend (`task/`)

Backend áp dụng **Modular Monolith phân tầng (Package-by-Feature + Layered Architecture)**: `Controller → Service / Policy / Validator → Repository → Entity (JPA/Hibernate)`.

### 3.1. Danh sách 16 package nghiệp vụ & hạ tầng

| Package | Vai trò chính | Thành phần tiêu biểu |
|---|---|---|
| `users` | Quản lý người dùng, đăng ký/duyệt HTX, đăng nhập | `UserController`, `UserService`, `ActorAccessValidator`, `User` |
| `categories` | Cây danh mục sản phẩm & tìm kiếm chuẩn hóa tiếng Việt | `CategoryController`, `CategoryService`, `CategorySearchService`, `CategoryNameNormalizer` |
| `categorypermissions` | Phân quyền danh mục cho HTX & đề xuất danh mục mới | `CategoryRequestController`, `CategoryPermissionService`, `CategoryProposalService` |
| `products` | Sản phẩm, kiểm duyệt, ảnh gallery, mã tự sinh, Excel | `ProductController`, `ProductImageController`, `ProductService`, `ProductModerationService`, `ProductCodeGeneratorService`, `ProductExcelService`, `ProductVisibilityPolicy`, `ProductContentChangeDetector` |
| `media` | Upload ảnh, quản lý file tạm có lịch dọn dẹp, lọc XSS HTML | `MediaController`, `MediaUploadService`, `FileStorageService`, `HtmlSanitizerService` |
| `address` | Sổ địa chỉ nhận hàng của Customer | `AddressController`, `AddressService`, `UserAddress` |
| `cart` | Giỏ hàng theo user, chọn sản phẩm checkout | `CartController`, `CartService`, `Cart`, `CartItem` |
| `order` | Checkout, quản lý đơn hàng (Customer/HTX/Admin), đối chiếu COD 2 phía, tranh chấp | `CheckoutController`, `CustomerOrderController`, `HtxOrderController`, `AdminOrderController`, `OrderDisputeController`, `CheckoutAndOrderService`, `OrderManagementService`, `OrderReconciliationService`, `OrderDisputeService`, `OrderStatusValidator` |
| `chat` | Nhắn tin 1-1 Customer–HTX, đính kèm file/sản phẩm/đơn hàng, nhắc xác nhận | `ConversationController`, `MessageController`, `ChatAttachmentController`, `ConversationService`, `MessageService`, `ChatRateLimiter` |
| `contact` | Yêu cầu liên hệ tư vấn tới HTX (hỗ trợ cả khách chưa đăng nhập) | `ContactRequestController`, `ContactRequestService`, `ContactRequest` |
| `notifications` | Thông báo DB & kênh SSE realtime sau commit | `NotificationController`, `NotificationService`, `RealtimeNotificationPublisher`, `RealtimeTokenService` |
| `reviews` | Đánh giá sản phẩm, trả lời đánh giá, tổng hợp điểm sao | `ReviewController`, `ReviewService`, `Review` |
| `statistics` | Thống kê & phân tích kinh doanh HTX/Admin, Top 10 HTX, xuất Excel 6 sheet | `SalesStatisticsController`, `HtxAnalyticsService`, `HtxAnalyticsExcelService`, `SalesStatisticsService` |
| `config` | Cấu hình CORS, static resource `/uploads/**`, BCrypt bean, startup image migration | `WebMvcConfig`, `ChangePassword`, `ProductImageMigrationRunner` |
| `exception` | Xử lý ngoại lệ tập trung (`@RestControllerAdvice`), ánh xạ SQLSTATE `P0001`/`23505` | `GlobalExceptionHandler`, `UnauthorizedException`, `RateLimitExceededException` |
| `enums` | Enum lõi dùng chung toàn hệ thống | `Roles`, `UserStatus`, `ProductStatus`, `ProductApprovalStatus`, `NotificationType`, ... |

### 3.2. Xử lý ngoại lệ & tác vụ nền
- `GlobalExceptionHandler` chuẩn hóa JSON lỗi theo HTTP status: `400` (`IllegalArgumentException`, `MaxUploadSizeExceededException`), `401` (`UnauthorizedException`), `403` (`SecurityException`), `404` (`NoSuchElementException`), `409` (`IllegalStateException`, PostgreSQL SQLSTATE `P0001` tồn kho & `23505` unique conflict), `429` (`RateLimitExceededException`), `500` (`DataAccessException` khác).
- `@EnableScheduling` kích hoạt dọn dẹp file upload tạm hết hạn (`TempUploadedFile`) theo cấu hình `app.upload.cleanup-interval-ms=3600000` (1 giờ) và `app.upload.temp-expiration-hours=24`.
- `RealtimeNotificationPublisher` chạy thread `sse-heartbeat` gửi comment heartbeat mỗi 25 giây để giữ kết nối SSE không bị timeout.

---

## 4. Database và các mối quan hệ dữ liệu

CSDL chạy trên **PostgreSQL** (`HTX`). Dưới đây là **22 bảng JPA Entity** hiện có trong source code (chưa tính bảng lịch sử `order_delivery_verifications` được giữ lại dưới DB để lưu audit log sau `V8`, không còn ánh xạ JPA):

```mermaid
erDiagram
    users ||--o{ user_addresses : "has"
    users ||--o| carts : "owns"
    carts ||--o{ cart_items : "contains"
    products ||--o{ cart_items : "in"

    categories ||--o{ categories : "parent_id"
    users ||--o{ user_category_permissions : "requests"
    categories ||--o{ user_category_permissions : "scoped_to"
    users ||--o{ category_proposals : "proposes"

    users ||--o{ products : "owns_htx"
    categories ||--o{ products : "belongs_to"
    products ||--o{ product_images : "has_gallery"
    products ||--o{ reviews : "receives"
    users ||--o{ reviews : "writes"

    users ||--o{ orders : "buyer_id"
    users ||--o{ orders : "htx_id"
    orders ||--o{ order_items : "contains"
    products ||--o{ order_items : "ordered"
    orders ||--o{ order_status_history : "logs"
    orders ||--o{ order_disputes : "has"
    order_disputes ||--o{ order_dispute_evidence : "has"

    users ||--o{ conversations : "buyer_or_htx"
    conversations ||--o{ conversation_participants : "participants"
    conversations ||--o{ messages : "contains"
    messages ||--o{ message_attachments : "has"

    users ||--o{ contact_requests : "htx_or_sender"
    users ||--o{ notifications : "recipient"
```

### Danh mục bảng & lưu ý thiết kế quan trọng
1. **`users`**: Lưu cả `ADMIN`, `HTX`, `COSTUMER`; chứa `status`, `is_verified`, `verification_file_url`, `initial_registration_batch_id`.
2. **`categories`**, **`user_category_permissions`**, **`category_proposals`**: Cây danh mục tự tham chiếu; phân quyền bán hàng của HTX theo batch (`request_batch_id`, `include_descendants`).
3. **`products`**, **`product_images`**, **`issued_product_codes`**, **`temp_uploaded_files`**:
   - `products.sku`: `VARCHAR(100) NOT NULL UNIQUE`, `updatable = false` ở JPA, có index `idx_products_sku_lower`.
   - `issued_product_codes`: Sổ đăng ký mã sản phẩm đã cấp để đảm bảo **không bao giờ tái sử dụng mã** ngay cả khi sản phẩm bị hard-delete (`V10`).
   - `products.unit`: Đơn vị tính (kg, hộp, chai, túi...) phục vụ thống kê sản lượng (`V9`).
4. **`orders`**, **`order_items`**, **`order_status_history`**, **`order_disputes`**, **`order_dispute_evidence`**:
   - `orders.total_amount`: Cột generated (`GENERATED ALWAYS AS (subtotal) STORED`) sau khi loại bỏ `shipping_fee` ở `V6`.
   - `orders.completion_source`: Ràng buộc `CHECK (completion_source IN ('OTP', 'DUAL_CONFIRMATION', 'ADMIN', 'LEGACY'))` (`V7`/`V8`).
   - `order_items`: Lưu snapshot tại thời điểm mua (`unit_price`, `quantity`, `line_total`, `category_id`, `category_name`, `unit` thêm từ `V9`) giúp doanh thu lịch sử không bị sai lệch khi đổi giá/danh mục sản phẩm.
   - Index thống kê (`V9`): `idx_orders_htx_revenue_time`, `idx_orders_htx_created_at`, `idx_orders_htx_buyer_completed`, `idx_order_items_order_id`.
5. **`carts`**, **`cart_items`**, **`user_addresses`**, **`reviews`**, **`contact_requests`**, **`conversations`**, **`conversation_participants`**, **`messages`**, **`message_attachments`**, **`notifications`**.

### Quản lý Schema & Migration
- Hiện tại `pom.xml` **chưa cài đặt Flyway hay Liquibase**.
- Hibernate chạy với `spring.jpa.hibernate.ddl-auto=update`.
- Thư mục `task/src/main/resources/db/migration/` chứa 7 file SQL thủ công: `V2__product_images_and_temp_uploads.sql`, `V5__product_moderation_approval.sql`, `V6__remove_shipping_fee_from_orders.sql`, `V7__fix_completion_source_and_legacy_notifications.sql`, `V8__deprecate_delivery_otp_flow.sql`, `V9__analytics_snapshots_and_indexes.sql`, `V10__product_code_auto_generation.sql` (không có `V1`, `V3`, `V4`).

---

## 5. API và luồng xử lý nghiệp vụ cốt lõi

### 5.1. Tổng hợp nhóm REST API (21 Controllers)

| Nhóm nghiệp vụ | Base Path | Các thao tác chính |
|---|---|---|
| **Users & Auth** | `/api/users` | CRUD user, `POST /login`, `POST /register-cooperative`, `GET /cooperatives`, `GET /{id}/cooperative-detail`, `PATCH /{id}/approve\|reject\|status\|changepassword`, `GET /{id}/allowed-categories` |
| **Categories** | `/api/categories` | `GET` (tree/flat), `GET /search`, `POST/PUT/DELETE` (Admin) |
| **Category Permissions** | `/api/category-requests` | HTX gửi yêu cầu bổ sung (`POST`), xem lịch sử (`GET /my-history`), Admin xem batch & duyệt/từ chối quyền/đề xuất |
| **Products & Moderation** | `/api/products`, `/api/products/{id}/images` | Public `GET`, quản trị `GET /manage`, `POST/PUT/PATCH/DELETE`, kiểm duyệt `approve/reject/resubmit`, `GET /export`, `GET /import/template`, `POST /import`, CRUD ảnh gallery |
| **Media** | `/api/media` | `POST /upload`, `POST /upload-single`, `DELETE /temp/{token}` |
| **Addresses & Cart** | `/api/addresses`, `/api/cart` | CRUD sổ địa chỉ, đặt mặc định; xem/thêm/sửa/xóa/chọn item trong giỏ |
| **Checkout & Orders** | `/api/checkout/preview`, `/api/orders`, `/api/orders/me`, `/api/htx/orders`, `/api/admin/orders` | Preview & đặt đơn COD; Customer hủy/xác nhận giao dịch; HTX xác nhận/từ chối/chuẩn bị/giao hàng & thu COD; Admin giám sát |
| **Disputes** | `/api/orders/me/{id}/disputes`, `/api/htx/orders/{id}/disputes`, `/api/order-disputes/{id}/evidence`, `/api/admin/order-disputes` | Mở tranh chấp từ 2 phía, tải bằng chứng, Admin nhận xử lý & phán quyết |
| **Chat** | `/api/chat/conversations`, `/api/chat`, `/api/chat/attachments` | Tạo/xem hội thoại, gửi tin nhắn text/đính kèm, gửi lời nhắc xác nhận giao dịch, đánh dấu đã đọc, đếm chưa đọc |
| **Contact Requests** | `/api/contact-requests`, `/api/htx/contact-requests` | Khách gửi yêu cầu liên hệ; HTX xem/đánh dấu đã đọc/đã liên hệ/đã xử lý |
| **Notifications & SSE** | `/api/notifications` | Danh sách thông báo, đếm chưa đọc, đánh dấu đọc, xóa, `POST /stream-token`, `GET /stream` (SSE) |
| **Reviews** | `/api/reviews` | Danh sách & rating summary theo sản phẩm, tạo/sửa/ẩn-hiện/xóa mềm đánh giá |
| **Business Analytics** | `/api/htx/sales-statistics/*`, `/api/admin/sales-statistics/*` | `overview`, `revenue-trend`, `sales-volume`, `categories`, `products`, `orders`, `customers`, `top-cooperatives` (Admin), `export` (Excel 6 sheet) |

> Tham khảo thêm đặc tả chi tiết API hiện có: [htx-registration-categories-api.md](./htx-registration-categories-api.md), [product-moderation-api.md](./product-moderation-api.md), [product-rich-text-api.md](./product-rich-text-api.md).

### 5.2. Luồng xác nhận giao nhận & thanh toán COD hai phía (không OTP)

```mermaid
stateDiagram-v2
    [*] --> PENDING : Customer đặt đơn COD
    PENDING --> CONFIRMED : HTX xác nhận đơn
    PENDING --> REJECTED : HTX từ chối
    PENDING --> CANCELLED : Customer hoặc HTX hủy
    CONFIRMED --> PREPARING : HTX chuẩn bị hàng
    CONFIRMED --> CANCELLED : Hủy trước khi giao
    PREPARING --> SHIPPING : HTX giao vận chuyển
    SHIPPING --> DELIVERED : HTX xác nhận giao hàng & khai báo COD thực thu
    DELIVERED --> COMPLETED : Customer xác nhận nhận hàng & thanh toán đủ -> Đối chiếu khớp (PAID)
    DELIVERED --> DISPUTED : Mâu thuẫn tiền COD hoặc một bên báo tranh chấp
    SHIPPING --> DISPUTED : Báo tranh chấp
    DISPUTED --> COMPLETED : Admin phán quyết hoàn thành
    DISPUTED --> CANCELLED : Admin phán quyết hủy
```

- **Nguyên tắc đối chiếu (`OrderReconciliationService.evaluateOrderCompletion`):** Đơn COD chỉ chuyển `COMPLETED` + `PAID` khi: (1) HTX đã xác nhận giao hàng & báo số tiền COD thực thu, (2) Customer đã xác nhận nhận hàng & thanh toán đầy đủ, (3) số tiền COD HTX báo khớp với `totalAmount` trên server, (4) không có tranh chấp đang mở. Hệ thống **không** tự động hoàn thành đơn khi Customer chưa phản hồi.

### 5.3. Luồng tự động sinh mã sản phẩm (Tạo trực tiếp & Nhập Excel)
1. Xác định HTX sở hữu từ phiên đăng nhập (hoặc `userId` khi Admin tạo giúp HTX) và kiểm tra quyền danh mục đã được phê duyệt (`categoryPermissionService.assertCanUseCategory`).
2. `ProductCodeGeneratorService` chuẩn hóa tên HTX (bỏ tiền tố `"HTX"` / `"Hợp tác xã"`, bỏ dấu tiếng Việt, `Đ → D`, lấy chữ cái đầu viết hoa) và tên danh mục tương tự, kết hợp 6 chữ số ngẫu nhiên từ `SecureRandom` (giữ số `0` ở đầu).
3. `ProductService.createProductWithCodeRetry` thực thi trong `TransactionTemplate(PROPAGATION_REQUIRES_NEW)` với vòng lặp thử lại (tối đa 20 lần) nếu đụng `DataIntegrityViolationException` trên `products.sku` hoặc `issued_product_codes.code`.
4. Lưu song song vào `products` và `issued_product_codes`. Trường `sku` có `updatable = false` và không có trong `ProductRequest`, bảo đảm bất biến khi cập nhật sản phẩm.

### 5.4. Quy tắc tính doanh thu & thống kê kinh doanh (`HtxAnalyticsService`)
- **Doanh thu hàng hóa thực hiện:** Chỉ tính các đơn `status = COMPLETED` và `paymentStatus = PAID` (với đơn COD xác nhận 2 phía: bắt buộc đủ xác nhận HTX + Customer và đối chiếu khớp). Không cộng đơn đang xử lý, chờ xác nhận, hủy, từ chối, tranh chấp.
- **Thời điểm ghi nhận:** Dùng `completedAt` cho doanh thu & đơn hoàn thành; dùng `createdAt` cho tổng đơn đặt; chuẩn múi giờ `Asia/Ho_Chi_Minh`.
- **Sản lượng:** Nhóm riêng theo từng đơn vị tính (`unit`), tuyệt đối không cộng gộp các đơn vị không tương đồng (kg, chai, hộp, túi...).
- **Dữ liệu lịch sử:** Lấy từ snapshot `order_items` (`unitPrice`, `quantity`, `lineTotal`, `categoryId`, `categoryName`, `unit`), không tính theo giá bán hiện tại trên bảng `products`.

---

## 6. Cơ chế xác thực, phân quyền và bảo mật

### 6.1. Hiện trạng thực tế (Cần đặc biệt lưu ý)
- **Mật khẩu:** Băm bằng `BCryptPasswordEncoder` (`ChangePassword.java`).
- **Xác thực REST API trên nhánh TASK-001:** Spring Security kiểm tra Bearer JWT. Các controller sản phẩm, ảnh sản phẩm, media và đánh giá lấy danh tính cho thao tác ghi trực tiếp từ principal. Spring Security cung cấp danh tính đã xác minh cho các controller còn dùng header nội bộ `X-Auth-User-Id`. Frontend khôi phục phiên từ `GET /api/users/{id}` với JWT. Endpoint hồ sơ và hai endpoint đọc quyền danh mục yêu cầu chính chủ hoặc Admin. Danh sách và chi tiết gian hàng công khai nằm tại `/api/users/public-stores` và `/api/users/public-stores/{id}`, giới hạn cho HTX đang hoạt động và đã xác minh.
- **Xác thực SSE Stream:** Có cơ chế ký mật mã riêng — `RealtimeTokenService` cấp token dạng `userId.expiresAt.HMAC_SHA256` (TTL 12 giờ, mặc định sinh secret ngẫu nhiên mỗi lần khởi động nếu chưa cấu hình `app.realtime.secret`).
- **CORS:** Cho phép `http://localhost:*` và `http://127.0.0.1:*` trên `/api/**` (`WebMvcConfig.java`).
- **Chống XSS:** Backend sanitize HTML mô tả sản phẩm bằng `Jsoup` (`HtmlSanitizerService`); Frontend render qua `DOMPurify` (`RichTextRenderer`).
- **Chống spam:** Có `ChatRateLimiter` cho chat/lời nhắc xác nhận và rate-limit cho `ContactRequestService`.

### 6.2. Lỗ hổng & khoảng trống bảo mật đã phát hiện
Chi tiết đầy đủ được theo dõi tại [BUGS.md](./BUGS.md):
- **[BUG-001](./BUGS.md#bug-001), [BUG-002](./BUGS.md#bug-002) và [BUG-003](./BUGS.md#bug-003):** Các lỗi baseline về header xác thực, DTO người dùng và quyền trên User API đã được xử lý trên nhánh TASK-001/TASK-002. Kết quả nghiệm thu theo dõi trong `TASKS.md`.
- **[BUG-004](./BUGS.md#bug-004) (High):** Thông tin đăng nhập DB lưu trực tiếp dạng plaintext trong `application.properties` và bật `spring.jpa.show-sql=true`.

---

## 7. Các module và sự phụ thuộc giữa chúng

```mermaid
flowchart TD
    Users["users (Auth, HTX, ActorAccessValidator)"]
    Cat["categories (Category Tree)"]
    CatPerm["categorypermissions (Permissions & Proposals)"]
    Media["media (Upload & Sanitizer)"]
    Prod["products (CRUD, Moderation, CodeGen, Excel)"]
    Cart["cart & address"]
    Order["order (Checkout, Lifecycle, Reconciliation, Dispute)"]
    Chat["chat (Conversations, Messages)"]
    Notif["notifications (DB + SSE Realtime)"]
    Review["reviews"]
    Contact["contact"]
    Stats["statistics (HTX & Admin Analytics + Excel)"]

    CatPerm --> Users
    CatPerm --> Cat
    CatPerm --> Notif

    Prod --> Users
    Prod --> Cat
    Prod --> CatPerm
    Prod --> Media
    Prod --> Notif

    Cart --> Users
    Cart --> Prod

    Order --> Users
    Order --> Prod
    Order --> Cart
    Order --> Notif

    Chat --> Users
    Chat --> Prod
    Chat --> Order
    Chat --> Media
    Chat --> Notif

    Review --> Users
    Review --> Prod

    Contact --> Users
    Contact --> Prod
    Contact --> Notif

    Stats --> Users
    Stats --> Cat
    Stats --> Prod
    Stats --> Order
    Stats --> Contact
```

**Điểm phụ thuộc then chốt cần chú ý khi chỉnh sửa:**
- Sửa `users` (`Roles`, `UserStatus`, `ActorAccessValidator`) ảnh hưởng **toàn bộ** hệ thống.
- Sửa `products.sku`, `products.unit`, `order_items` ảnh hưởng trực tiếp đến `order`, `statistics` và `ProductExcelService`.
- Sửa `order` (`OrderStatus`, `PaymentStatus`, `completedAt`, `completionSource`) ảnh hưởng trực tiếp đến `statistics` (quy tắc doanh thu), `chat` (nhắc xác nhận), `notifications` và `OrderDisputeService`.
- Ở Frontend, `HtxBusinessStatisticsPage` được tái sử dụng bởi cả HTX và Admin thông qua wrapper `SalesStatisticsPage.tsx` (`mode="htx" | "admin"`).

---

## 8. Những quyết định kỹ thuật quan trọng (ADR tóm tắt)

| Mã | Quyết định | Lý do & Hệ quả |
|---|---|---|
| **ADR-01** | **Loại bỏ hoàn toàn OTP giao nhận, dùng xác nhận COD 2 phía trực tiếp** | Hệ thống đã có xác nhận trực tiếp HTX + Customer, chat, thông báo SSE và tranh chấp. Giữ lại bảng/cột lịch sử (`completion_source = 'OTP'`) cho audit log mà không xóa dữ liệu cũ (`V8`). |
| **ADR-02** | **Tự sinh mã sản phẩm `{HTX}-{CAT}-{6DIGITS}` + bảng `issued_product_codes`** | Đảm bảo mã duy nhất toàn hệ thống, bất biến khi đổi tên/danh mục/HTX, không tái sử dụng mã đã xóa; dùng `PROPAGATION_REQUIRES_NEW` để retry an toàn khi đụng unique constraint đồng thời (`V10`). |
| **ADR-03** | **Snapshot danh mục & đơn vị tính trên `order_items`** | Bảo vệ tính chính xác của báo cáo doanh thu/sản lượng lịch sử khi sản phẩm bị đổi giá, đổi danh mục hoặc bị xóa (`V9`). |
| **ADR-04** | **Dùng SSE (`SseEmitter`) thay cho WebSocket/STOMP** | Đáp ứng thông báo realtime 1 chiều + đồng bộ UI sau commit transaction DB đơn giản hơn, chạy qua HTTP proxy chuẩn của Vite; đã chuẩn bị HMAC stream token. *(Hạn chế: lưu emitter in-memory, chỉ phù hợp 1 instance backend nếu chưa dùng Redis Pub/Sub).* |
| **ADR-05** | **Tái sử dụng chung Dashboard phân tích cho HTX & Admin** | Tránh trùng lặp code giữa kênh HTX và Admin; mở rộng theo prop `mode="htx" | "admin"` và bổ sung block `TopCooperativesSection` riêng cho Admin. |
| **ADR-06** | **Loại bỏ phí vận chuyển (`shipping_fee`) khỏi `orders` (`V6`)** | Đơn giản hóa luồng đặt đơn COD: `total_amount` luôn bằng `subtotal` (cột generated). Trường phí vận chuyển trong API thống kê luôn trả `0` để giữ cấu trúc mở rộng sau này. |
