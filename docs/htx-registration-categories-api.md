# Giai đoạn 1 – API Contract & Kiến trúc Đăng ký HTX kèm Danh mục Kinh doanh

Tài liệu đặc tả API thực tế và trách nhiệm từng file cho chức năng đăng ký tài khoản Hợp tác xã kèm lựa chọn danh mục kinh doanh dự kiến (Giai đoạn 1).

---

## 1. API lấy cây danh mục kinh doanh (Public)

- **Method & Endpoint**: `GET /api/categories?tree=true`
- **Auth**: Công khai (không yêu cầu đăng nhập).
- **Response `200 OK`**: `CategoryResponse[]` (cấu trúc cây phân cấp lồng `children`):
```json
[
  {
    "id": 1,
    "categoryName": "Nông nghiệp",
    "parentId": null,
    "parentName": null,
    "imageUrl": null,
    "sortOrder": 1,
    "children": [
      {
        "id": 2,
        "categoryName": "Gạo và ngũ cốc",
        "parentId": 1,
        "parentName": "Nông nghiệp",
        "imageUrl": null,
        "sortOrder": 1,
        "children": []
      }
    ]
  }
]
```

---

## 2. API đăng ký tài khoản Hợp tác xã kèm danh mục kinh doanh

- **Method & Endpoint**: `POST /api/users/register-cooperative`
- **Content-Type**: `application/json`
- **Auth**: Công khai.

### Request Body
```json
{
  "fullName": "HTX Thanh Hà",
  "email": "htxthanhha@gmail.com",
  "phone": "0982456789",
  "password": "ExamplePassword123",
  "verificationFileUrl": "https://example.vn/giay-chung-nhan-htx.pdf",
  "categoryRequests": [
    { "categoryId": 1, "includeDescendants": true },
    { "categoryId": 5, "includeDescendants": false }
  ]
}
```

### Quy tắc Validation & Chuẩn hóa (Backend)
- `email`: Bắt buộc đúng định dạng `@gmail.com`, chưa tồn tại trong `users` (không phân biệt hoa thường).
- `phone`: Bắt buộc đúng 10 chữ số, không ký tự đặc biệt, chưa tồn tại trong `users`.
- `password`: Tối thiểu 6 ký tự (mã hóa BCrypt, **không bao giờ trả lại trong Response**).
- `verificationFileUrl`: URL `http://` hoặc `https://` hợp lệ.
- `categoryRequests`: Bắt buộc tối thiểu 1 danh mục, mọi `categoryId` phải tồn tại trong `categories`, không trùng lặp.
- **Chuẩn hóa cây cha–con**: Nếu gửi danh mục cha có `includeDescendants = true` kèm danh mục con nằm trong nhánh đó, Backend tự động loại bỏ bản ghi con dư thừa. Không tự động nâng các danh mục con riêng lẻ thành danh mục cha.
- **Chống leo thang đặc quyền**: Từ chối (`403 Forbidden`) nếu client cố tình gửi `role = ADMIN|HTX`, `status = APPROVED|ACTIVE` hoặc `isVerified = true`.
- **Transaction**: Tạo `users` (`role = HTX`, `status = PENDING`, `isVerified = false`, `categoryPermissionsReviewPending = false`), lưu `user_category_permissions` (cùng 1 `UUID requestBatchId`, `status = PENDING`, `reviewedBy = null`, `reviewedAt = null`) và tạo đúng **1 thông báo `HTX_REGISTRATION_REQUESTED`** cho mỗi `ADMIN` đang `ACTIVE` trong **cùng 1 Transaction**.

### Response `200 OK`
```json
{
  "message": "Gửi hồ sơ đăng ký thành công",
  "userId": 25,
  "fullName": "HTX Thanh Hà",
  "email": "htxthanhha@gmail.com",
  "phone": "0982456789",
  "role": "HTX",
  "status": "PENDING",
  "isVerified": false,
  "verificationFileUrl": "https://example.vn/giay-chung-nhan-htx.pdf",
  "categoryPermissionsReviewPending": false,
  "requestBatchId": "5d2f1a8c-8d43-4a5f-90f1-1c82a7f34e10",
  "requestedCategories": [
    {
      "id": 101,
      "categoryId": 1,
      "categoryName": "Nông nghiệp",
      "includeDescendants": true,
      "status": "PENDING",
      "requestBatchId": "5d2f1a8c-8d43-4a5f-90f1-1c82a7f34e10",
      "requestedAt": "2026-12-03T13:20:00"
    }
  ],
  "createdAt": "2026-12-03T13:20:00"
}
```

### API hỗ trợ tra cứu danh mục đã đăng ký & được phép kinh doanh của User
- `GET /api/users/{id}/category-permissions` → `RequestedCategoryPermissionResponse[]`
- `GET /api/users/{id}/allowed-categories` → `CategoryResponse[]` (chỉ trả về cây danh mục đã được `APPROVED` + danh mục con kế thừa khi `include_descendants = true`; đồng thời `ProductService.createProduct` & `updateProduct` chặn `403 Forbidden` nếu HTX chọn danh mục ngoài phạm vi được phê duyệt).

---

## 3. Trách nhiệm các file (dành cho các giai đoạn sau)

### Backend (`task/`)
| File | Trách nhiệm |
| :--- | :--- |
| `V3__htx_category_permissions_and_notifications.sql` | Migration PostgreSQL idempotent tạo bảng `user_category_permissions`, `notifications` và cột `users.category_permissions_review_pending` |
| `enums/CategoryPermissionStatus.java` | Enum trạng thái quyền danh mục: `PENDING`, `APPROVED`, `REJECTED`, `REVOKED` |
| `enums/NotificationType.java`, `NotificationReferenceType.java` | Enum loại và đối tượng tham chiếu thông báo |
| `categorypermissions/entity/UserCategoryPermission.java` | Entity ánh xạ bảng `user_category_permissions` |
| `categorypermissions/repository/UserCategoryPermissionRepository.java` | Truy vấn danh mục theo `userId`, `status`, `requestBatchId` |
| `categorypermissions/service/CategoryPermissionService.java` | Validate danh mục tồn tại, chống trùng, chuẩn hóa nhánh cha–con và lưu theo `requestBatchId` |
| `notifications/entity/Notification.java` | Entity ánh xạ bảng `notifications` |
| `notifications/repository/NotificationRepository.java` | Lưu và truy vấn thông báo theo `recipientId`, `type`, `referenceId` |
| `notifications/service/NotificationService.java` | Tạo 1 thông báo `HTX_REGISTRATION_REQUESTED` cho mỗi Admin đang `ACTIVE` |
| `users/dto/request/RegisterCooperativeRequest.java` | DTO đầu vào đăng ký HTX kèm `categoryRequests` |
| `users/dto/response/CooperativeRegistrationResponse.java` | DTO đầu ra sạch (không chứa password) |
| `users/service/UserService.java` | Điều phối giao dịch đăng ký HTX, gọi `CategoryPermissionService` và `NotificationService` |
| `users/controller/UserController.java` | Endpoint `POST /api/users/register-cooperative` và `GET /api/users/{id}/category-permissions` |

### Frontend (`HTX-FE/`)
| File | Trách nhiệm |
| :--- | :--- |
| `src/utils/categoryTree.ts` | Hàm thuần: đánh chỉ mục cây, tính trạng thái `checked/indeterminate/unchecked`, toggle bảo toàn ý định người dùng (không tự nâng con lên cha), tìm kiếm tiếng Việt có/không dấu |
| `src/components/common/category-tree/CategoryTreeSelect.tsx` | Component chọn cây danh mục dùng chung cho cả Giai đoạn 1 và các giai đoạn sau |
| `src/components/common/category-tree/CategoryTreeItem.tsx` | Render 1 node danh mục với checkbox 3 trạng thái và nhánh con |
| `src/components/common/category-tree/SelectedCategoryTags.tsx` | Hiển thị số lượng `Đã chọn: N` và danh sách tag có nút `×` |
| `src/features/auth/components/CategoryRegistrationSection.tsx` | Card "Danh mục đăng ký kinh doanh *" kết nối React Hook Form `Controller` + thông báo quyền kế thừa |
| `src/features/auth/components/HTXRegisterForm.tsx` | Toàn bộ Form đăng ký HTX (React Hook Form + Zod) |
| `src/features/auth/pages/RegisterCooperativePage.tsx` | Điều phối tải cây danh mục thật, submit đăng ký và chuyển trang thành công |
| `src/features/auth/pages/HTXRegistrationSuccessPage.tsx` | Màn hình xác nhận gửi hồ sơ thành công (Route `/register/cooperative/success`) |

---

# Giai đoạn 2 – Admin Phê duyệt Hồ sơ HTX và Danh mục Kinh doanh

Nâng cấp Modal chi tiết hồ sơ HTX phía Admin và luồng Backend phê duyệt/từ chối hồ sơ cùng danh mục kinh doanh ban đầu trong cùng một giao dịch.

## 4. API Chi tiết Hồ sơ HTX kèm Danh mục Đăng ký Ban đầu

- **Method & Endpoint**: `GET /api/users/{id}/cooperative-detail?adminUserId={adminId}`
- **Quyền**: Chỉ `ADMIN` đang `ACTIVE` (`403 Forbidden` nếu không phải Admin).
- **Quy tắc dữ liệu**:
  - Chỉ trả về danh mục thuộc **đợt đăng ký ban đầu** (`users.initial_registration_batch_id`), không lẫn các đợt yêu cầu bổ sung trong tương lai.
  - Tự động dựng cây phạm vi kế thừa `inheritedDescendants` khi `includeDescendants = true`.
  - Trả về `effectiveAccessRole` (`"CUSTOMER"` khi đang `PENDING`, `"HTX"` khi `ACTIVE` & `isVerified = true`).
  - Hỗ trợ hồ sơ cũ (`requestedCategories: []`, `hasInitialCategoryRequests: false`).

### Response `200 OK`
```json
{
  "id": 25,
  "fullName": "HTX Thanh Hà",
  "email": "htxthanhha@gmail.com",
  "phone": "0982456789",
  "role": "HTX",
  "effectiveAccessRole": "CUSTOMER",
  "status": "PENDING",
  "isVerified": false,
  "verificationFileUrl": "https://example.vn/giay-chung-nhan-htx.pdf",
  "categoryPermissionsReviewPending": false,
  "initialRegistrationBatchId": "5d2f1a8c-8d43-4a5f-90f1-1c82a7f34e10",
  "hasInitialCategoryRequests": true,
  "requestedCategories": [
    {
      "permissionId": 101,
      "categoryId": 1,
      "categoryName": "Nông nghiệp",
      "parentId": null,
      "parentName": null,
      "categoryPath": "Nông nghiệp",
      "status": "PENDING",
      "requestBatchId": "5d2f1a8c-8d43-4a5f-90f1-1c82a7f34e10",
      "includeDescendants": true,
      "inheritedDescendants": [
        { "id": 2, "categoryName": "Gạo và ngũ cốc", "children": [] }
      ],
      "rejectionReason": null,
      "requestedAt": "2026-12-03T13:20:00",
      "reviewedById": null,
      "reviewedByName": null,
      "reviewedAt": null
    }
  ],
  "createdAt": "2026-12-03T13:20:00",
  "updatedAt": "2026-12-03T13:20:00"
}
```

---

## 5. API Phê duyệt Hồ sơ HTX & Danh mục Kinh doanh

- **Method & Endpoint**: `PATCH /api/users/{id}/approve?adminUserId={adminId}`
- **Quyền**: Chỉ `ADMIN` đang `ACTIVE`.
- **Chống xử lý trùng**: Khóa ghi bi quan (`PESSIMISTIC_WRITE` via `UserRepository.findByIdForUpdate`); trả `409 Conflict` nếu hồ sơ không còn ở trạng thái `PENDING`.

### Request Body (hồ sơ mới có danh mục đăng ký)
```json
{
  "categoryDecisions": [
    { "permissionId": 101, "status": "APPROVED" },
    { "permissionId": 102, "status": "REJECTED", "rejectionReason": "Hồ sơ chưa có chứng nhận ATTP cho nhóm hàng này" }
  ]
}
```

### Quy tắc Nghiệp vụ & Transaction
- Với hồ sơ có danh mục `PENDING` ban đầu:
  - Phải cung cấp quyết định đầy đủ cho mọi bản ghi `PENDING` của đợt đăng ký ban đầu (không trùng lặp, đúng chủ sở hữu, đúng `initialRegistrationBatchId`).
  - Phải có ít nhất **1** danh mục `APPROVED` (nếu 0 danh mục được chọn → trả `400 Bad Request`).
  - Mọi danh mục `REJECTED` bắt buộc có `rejectionReason` không rỗng.
- Với hồ sơ cũ (không có danh mục đăng ký ban đầu):
  - Cho phép request body rỗng; đặt `categoryPermissionsReviewPending = true`.
- Trong **cùng 1 `@Transactional`**:
  1. Cập nhật tài khoản: `role = HTX`, `status = ACTIVE`, `isVerified = true`.
  2. Cập nhật `user_category_permissions` (`status`, `rejectionReason`, `reviewedBy`, `reviewedAt`).
  3. Tạo đúng **1 thông báo `HTX_REGISTRATION_APPROVED`** gửi về tài khoản HTX (kèm tóm tắt số lượng/tên danh mục được duyệt & bị từ chối).

---

## 6. API Từ chối Toàn bộ Hồ sơ HTX

- **Method & Endpoint**: `PATCH /api/users/{id}/reject?adminUserId={adminId}`
- **Quyền**: Chỉ `ADMIN` đang `ACTIVE`.

### Request Body
```json
{
  "rejectionReason": "Giấy chứng nhận đăng ký HTX bị mờ, không đủ căn cứ xác thực."
}
```

### Quy tắc Nghiệp vụ & Transaction
- Bắt buộc có `rejectionReason` không rỗng (`400 Bad Request` nếu thiếu).
- Khóa ghi `findByIdForUpdate`; trả `409 Conflict` nếu hồ sơ đã được xử lý trước đó.
- **Bảo toàn tài khoản khách hàng**: Chuyển `role = COSTUMER`, `status = ACTIVE`, `isVerified = false` (không xóa, không khóa tài khoản; người dùng tiếp tục đăng nhập và dùng hệ thống với quyền khách hàng).
- Chuyển toàn bộ bản ghi `PENDING` thuộc đợt đăng ký ban đầu sang `REJECTED` cùng `rejectionReason`, `reviewedBy`, `reviewedAt`.
- Tạo đúng **1 thông báo `HTX_REGISTRATION_REJECTED`** gửi về người dùng kèm lý do từ chối.

---

## 7. Trách nhiệm các file bổ sung / cập nhật (Giai đoạn 2)

### Backend (`task/`)
| File | Trách nhiệm |
| :--- | :--- |
| `V3__htx_category_permissions_and_notifications.sql` | Bổ sung cột idempotent `users.initial_registration_batch_id UUID NULL` |
| `enums/NotificationType.java` | Bổ sung `HTX_REGISTRATION_APPROVED`, `HTX_REGISTRATION_REJECTED` |
| `users/entity/User.java` | Lưu `initialRegistrationBatchId` để định danh chính xác đợt đăng ký ban đầu |
| `users/repository/UserRepository.java` | Bổ sung `findByIdForUpdate` (`PESSIMISTIC_WRITE`) chống phê duyệt/từ chối trùng đồng thời |
| `categorypermissions/repository/UserCategoryPermissionRepository.java` | Truy vấn chính xác bản ghi theo `userId` & `requestBatchId` |
| `categorypermissions/service/CategoryPermissionService.java` | Dựng chi tiết danh mục + cây kế thừa, kiểm tra và áp dụng quyết định `APPROVED`/`REJECTED`, từ chối toàn bộ đợt ban đầu |
| `notifications/service/NotificationService.java` | Tạo thông báo `HTX_REGISTRATION_APPROVED` và `HTX_REGISTRATION_REJECTED` cho HTX |
| `users/service/UserService.java` | Xác thực quyền Admin, `getCooperativeApplicationDetail`, nâng cấp `approveHtx`, thêm `rejectHtx` |
| `users/controller/UserController.java` | Endpoint `GET /api/users/{id}/cooperative-detail`, `PATCH /api/users/{id}/approve`, `PATCH /api/users/{id}/reject` |
| `categorypermissions/dto/**` & `users/dto/**` | DTO tách biệt request/response (`ApproveCooperativeRequest`, `RejectCooperativeRequest`, `CategoryDecisionRequest`, `CooperativeApplicationDetailResponse`, `CooperativeCategoryPermissionDetailResponse`, `CategoryScopeNodeResponse`) |
| `CooperativeApprovalTests.java` | 5 test tích hợp phủ đủ 5 kịch bản bắt buộc (duyệt toàn bộ, duyệt một phần, 0 danh mục, từ chối toàn bộ, chống duyệt trùng) |

### Frontend (`HTX-FE/`)
| File | Trách nhiệm |
| :--- | :--- |
| `src/features/cooperatives/types/cooperative.types.ts` | Định nghĩa TypeScript cho chi tiết hồ sơ HTX, cây kế thừa, payload quyết định danh mục và draft state |
| `src/features/cooperatives/services/cooperative.service.ts` | Gọi `GET /cooperative-detail`, `PATCH /approve` (kèm `adminUserId` & `categoryDecisions`), `PATCH /reject` |
| `src/features/cooperatives/hooks/useCooperativeApplicationDetail.ts` | Quản lý tải chi tiết, khởi tạo/cập nhật trạng thái chọn danh mục, validate lý do không cấp quyền, gửi duyệt/từ chối và xử lý lỗi 409 |
| `src/features/cooperatives/components/CategoryApprovalItem.tsx` | Hiển thị 1 danh mục đăng ký (checkbox khi đang chờ duyệt, badge trạng thái, đường dẫn, mở rộng cây con read-only, ô nhập lý do bắt buộc khi bỏ chọn, lịch sử xử lý khi read-only) |
| `src/features/cooperatives/components/CategoryApprovalSummary.tsx` | Tóm tắt số lượng `Đã đăng ký` / `Được cấp quyền` / `Không cấp quyền` và cảnh báo khi chọn 0 danh mục |
| `src/features/cooperatives/components/HTXRegistrationCategorySection.tsx` | Khu vực `DANH MỤC ĐĂNG KÝ KINH DOANH` (loading skeleton, lỗi kèm thử lại, thông báo hồ sơ cũ, danh sách danh mục & tóm tắt) |
| `src/features/cooperatives/components/HTXApprovalConfirmDialog.tsx` | Dialog xác nhận phê duyệt hiển thị danh mục được cấp quyền, không được cấp quyền kèm lý do và thông báo quyền đăng sản phẩm |
| `src/features/cooperatives/components/HTXRejectionDialog.tsx` | Dialog từ chối toàn bộ hồ sơ HTX kèm ô nhập lý do bắt buộc |
| `src/features/cooperatives/components/CooperativeApplicationDetailDialog.tsx` | Modal chi tiết hồ sơ HTX nâng cấp (giữ toàn bộ thông tin & tài liệu cũ, bổ sung mục danh mục, body cuộn độc lập, Sticky Footer) |
| `src/features/cooperatives/pages/AdminCooperativeListPage.tsx` & `hooks/useAdminCooperatives.ts` | Mở Modal chi tiết/duyệt thống nhất cho cả nút `Xem hồ sơ` & `Phê duyệt`, đồng bộ lại danh sách, tab đếm và badge sidebar sau xử lý |
| `src/features/admin-dashboard/pages/AdminDashboardPage.tsx` & `hooks/useAdminDashboard.ts` | Điều hướng tới trang chi tiết hồ sơ từ bảng chờ duyệt trên Dashboard và tự động làm mới KPI + badge sidebar theo sự kiện real-time |
| `src/features/cooperatives/pages/AdminCooperativeCreatePage.tsx` | Truyền `adminUserId` của Admin hiện tại khi tạo & duyệt ngay tài khoản HTX |

---

# Giai đoạn 2 (Redesign) – Trang Chi tiết Hồ sơ Riêng & Thông báo Real-time (SSE)

## 8. API Danh sách HTX kèm Danh mục & Server-side Pagination

- **Method & Endpoint**: `GET /api/users/cooperatives?status=PENDING&keyword=...&page=0&size=10`
- **Header xác thực**: `X-Auth-User-Id: <adminUserId>` (chỉ `ADMIN` đang `ACTIVE`).
- **Tính năng**:
  - Truy vấn hàng loạt `JOIN FETCH` tránh **N+1 Query** (`UserCategoryPermissionRepository.findByUserIdInWithCategoryOrderByIdAsc`).
  - Tìm kiếm không phân biệt hoa thường & dấu tiếng Việt theo **tên HTX, email, SĐT, tên danh mục đăng ký**.
  - Trả về `counts` theo từng trạng thái (`ALL`, `ACTIVE`, `PENDING`, `LOCKED`, `DELETED`) — mỗi tài khoản HTX được tính là **1 hồ sơ**, không đếm theo số bản ghi danh mục hay danh mục con kế thừa.
  - Không trả về mật khẩu hoặc nội dung thô của tài liệu xác thực trong danh sách.

---

## 9. API Thông báo & Real-time Notification (Server-Sent Events – SSE)

- **Công nghệ lựa chọn**: **Server-Sent Events (SSE)** bằng Spring MVC `SseEmitter` + `@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)`.
  - Tái sử dụng trực tiếp `spring-boot-starter-web`, không cần thêm thư viện WebSocket/STOMP hay message broker khi hệ thống đang chạy đơn instance.
  - Đảm bảo tuyệt đối **không phát sự kiện trước khi PostgreSQL Transaction commit**.
- **Endpoints** (`/api/notifications`, định danh người gọi qua header `X-Auth-User-Id`, tuyệt đối không cho truyền `recipientId` tùy ý):
  - `GET /api/notifications?unreadOnly=false` → `NotificationListResponse` (`items`, `unreadCount`, `totalCount`)
  - `GET /api/notifications/unread-count` → `{ unreadCount }`
  - `PATCH /api/notifications/{id}/read` → `NotificationResponse` (`403 Forbidden` nếu thông báo thuộc người dùng khác)
  - `PATCH /api/notifications/read-all` → `{ updatedCount, unreadCount: 0 }`
  - `POST /api/notifications/stream-token` → `{ token }` (mã HMAC-SHA256 có hạn dùng gắn chặt `userId`)
  - `GET /api/notifications/stream?token=...` (`text/event-stream`) → Kênh SSE riêng của đúng `userId` đã xác thực, có heartbeat định kỳ 25 giây.
- **Danh sách SSE Events**:
  - `connected`: Xác nhận kết nối kênh SSE thành công.
  - `notification`: Gửi riêng cho đúng `recipientId` (`HTX_REGISTRATION_REQUESTED` cho Admin đang `ACTIVE`; `HTX_REGISTRATION_APPROVED` / `HTX_REGISTRATION_REJECTED` cho tài khoản HTX đăng ký). Có `eventId = "notif-{id}"` để Frontend chống trùng.
  - `htx_applications_updated`: Gửi riêng cho các `ADMIN` đang `ACTIVE` khi có HTX mới đăng ký hoặc có Admin khác vừa duyệt/từ chối hồ sơ, giúp đồng bộ badge Sidebar & bảng danh sách không cần tải lại trang.

---

## 10. Route & Bảng Trách nhiệm File Mới (Redesign + Real-time)

- **Route trang chi tiết hồ sơ HTX**: `/admin/cooperatives/:id/registration` (định nghĩa tại `ROUTES.ADMIN_COOPERATIVE_REGISTRATION` và `buildRoute.adminCooperativeRegistration(id)`).

### Backend (`task/`)
| File | Trách nhiệm |
| :--- | :--- |
| `users/dto/response/CooperativeListPageResponse.java`, `CooperativeListItemResponse.java`, `CooperativeCategoryTagResponse.java` | DTO danh sách HTX phân trang kèm tag danh mục và tổng số theo trạng thái |
| `notifications/dto/response/NotificationResponse.java`, `NotificationListResponse.java`, `RealtimeEventPayload.java` | DTO chuẩn cho REST API thông báo và SSE event |
| `notifications/event/NotificationsPersistedEvent.java`, `HtxApplicationsChangedEvent.java` | Domain Events phát trong transaction, chỉ kích hoạt SSE sau khi commit |
| `notifications/service/RealtimeTokenService.java` | Cấp & xác thực mã HMAC-SHA256 chống nghe lén kênh SSE của người dùng khác |
| `notifications/service/RealtimeNotificationPublisher.java` | Quản lý `SseEmitter` theo từng `userId`, phát sự kiện `AFTER_COMMIT`, gửi heartbeat 25s |
| `notifications/controller/NotificationController.java` | REST API quản lý thông báo và endpoint SSE `/api/notifications/stream` |
| `CooperativeListAndRealtimeNotificationTests.java` | Kiểm thử tìm kiếm theo danh mục, phân trang, bảo mật quyền nhận thông báo và token SSE |

### Frontend (`HTX-FE/`)
| File | Trách nhiệm |
| :--- | :--- |
| `src/lib/apiClient.ts` | Tự động gắn header `X-Auth-User-Id` từ phiên đăng nhập và cung cấp `getApiBaseUrl()` |
| `src/features/notifications/types/notification.types.ts` | Kiểu dữ liệu thông báo, payload SSE và toast |
| `src/features/notifications/services/notification.service.ts` | Gọi API thông báo và cấp mã token kết nối SSE |
| `src/features/notifications/context/notificationContextStore.ts` & `hooks/useNotifications.ts` | Context store và hook dùng chung cho toàn ứng dụng |
| `src/features/notifications/components/NotificationProvider.tsx` | Quản lý 1 kết nối SSE duy nhất theo vòng đời đăng nhập/đăng xuất, reconnect exponential backoff, chống trùng `eventId`/`notification.id`, đồng bộ sự kiện `santm:cooperatives-updated` |
| `src/features/notifications/components/NotificationBell.tsx`, `NotificationDropdown.tsx`, `NotificationItem.tsx` | Chuông thông báo kèm badge đỏ, dropdown lọc `Tất cả`/`Chưa đọc`, đánh dấu đã đọc — dùng chung trên `AdminLayout`, `PublicHeader` và `HTXLayout` |
| `src/features/notifications/components/RealtimeNotificationToast.tsx` | Toast thời gian thực góc trên bên phải (`Xem hồ sơ ngay` cho Admin, `Tải lại trang` cho HTX sau duyệt) |
| `src/features/cooperatives/components/HTXRegistrationCategoryTags.tsx` | Hiển thị tối đa 2 tag danh mục + nút `+N (tổng)` có popover xem đủ danh mục |
| `src/features/cooperatives/components/HTXVerificationDocumentCard.tsx` & `HTXVerificationDocumentDialog.tsx` | Card trái thông tin xác thực + Dialog xem trước tài liệu PDF/ảnh và tải xuống |
| `src/features/cooperatives/components/HTXCategoryApprovalPanel.tsx` | Card phải duyệt danh mục (`Phê duyệt tất cả`, từng card xanh/đỏ, ô lý do bắt buộc, tổng kết 3 cột) |
| `src/features/cooperatives/hooks/useHTXRegistrationDetail.ts` | Hook tải chi tiết theo `:id`, kiểm soát lỗi 403/404/409, cảnh báo thay đổi chưa lưu, gửi duyệt/từ chối |
| `src/features/cooperatives/pages/AdminCooperativeRegistrationDetailPage.tsx` | Trang chi tiết hồ sơ đăng ký HTX bố cục 2 cột (40%/60%) + Action Footer + Dialog xác nhận/từ chối |

---

# Giai đoạn 3 – HTX Đăng ký Bổ sung Danh mục, Đề xuất Danh mục mới & Autocomplete

## 11. Migration & Database Schema (`V4__category_proposals_and_normalization.sql`)
- Tạo mới bảng `category_proposals` (idempotent, không sửa/xóa dữ liệu cũ) với các cột: `id`, `user_id`, `request_batch_id`, `proposed_name`, `normalized_name`, `parent_category_id`, `description`, `request_reason`, `status` (`PENDING`/`APPROVED`/`REJECTED`), `approved_category_id`, `rejection_reason`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at` cùng 3 index (`idx_cat_proposals_user_status`, `idx_cat_proposals_batch`, `idx_cat_proposals_normalized_status`).
- Phân tách đợt đăng ký ban đầu (`users.initial_registration_batch_id`) và đợt đăng ký bổ sung (`request_batch_id != initial_registration_batch_id`) một cách xác định.

## 12. API Contract Giai đoạn 3
- `GET /api/categories/search?q=...&userId=...&limit=20`: Tìm kiếm danh mục tiếng Việt có/không dấu, xếp hạng (trùng chính xác → bắt đầu bằng → chứa từ khóa → theo đường dẫn), trả `permissionStatus` (`AVAILABLE`, `APPROVED`, `INHERITED`, `PENDING`) và cờ `exactMatch`.
- `POST /api/category-requests` (`X-Auth-User-Id`): HTX đã xác thực gửi đơn bổ sung gồm `categoryRequests` (danh mục hiện có) và/hoặc `categoryProposals` (đề xuất mới) kèm `requestReason` bắt buộc. Chặn trùng lặp (`409 Conflict`), gửi 1 thông báo tổng hợp cho Admin + SSE `category_requests_updated` sau commit.
- `GET /api/category-requests/my-history` (`X-Auth-User-Id`): Lịch sử đăng ký quyền & đề xuất danh mục mới của HTX.
- `GET /api/category-requests/admin?status=...&keyword=...&page=0&size=10`: Danh sách đơn bổ sung gom theo `requestBatchId` (1 đơn = 1 badge, không đếm trùng số danh mục trong đơn).
- `PATCH /api/category-requests/admin/permissions/{id}/approve` & `/reject`: Phê duyệt/từ chối yêu cầu danh mục hiện có (khóa `PESSIMISTIC_WRITE`), gửi thông báo SSE cho HTX.
- `PATCH /api/category-requests/admin/proposals/{id}/approve` & `/reject`: Phê duyệt & tạo danh mục chính thức trong `categories` + cấp quyền `APPROVED` trong cùng `@Transactional` (khóa `PESSIMISTIC_WRITE`, chặn tạo trùng `409 Conflict`), hoặc từ chối (tự nhận diện trùng tên để gửi thông báo *"Danh mục đề xuất đã tồn tại"*).
- `POST /api/users/register-cooperative` & `PATCH /api/users/{id}/approve`: Mở rộng hỗ trợ `categoryProposals` và `proposalDecisions` ngay trong luồng đăng ký & phê duyệt HTX ban đầu.

## 13. Trách nhiệm các file bổ sung (Giai đoạn 3)
- **Backend**: `CategoryNameNormalizer.java`, `CategorySearchService.java`, `CategoryProposal.java`, `CategoryProposalRepository.java`, `CategoryProposalService.java`, `CategoryRequestController.java`, `CategoryRequestsChangedEvent.java`, `CategoryProposalAndSearchTests.java`.
- **Frontend**: `src/utils/categoryNormalization.ts`, `src/components/common/category-autocomplete/CategoryAutocomplete.tsx`, `CategoryProposalForm.tsx`, `src/features/categories/types/categoryRequest.types.ts`, `services/categoryRequest.service.ts`, `components/CategoryRequestDialog.tsx`, `components/CategoryRequestHistory.tsx`, `pages/AdminCategoryRequestPage.tsx` (Route `/admin/category-requests`).
