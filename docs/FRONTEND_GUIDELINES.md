# CẨM NANG QUY CHUẨN LẬP TRÌNH FRONTEND (FRONTEND GUIDELINES)

> **Cập nhật lần cuối:** 2026-12-14  
> **Phạm vi áp dụng:** Toàn bộ mã nguồn Frontend trong `HTX-FE/` (**React 19, TypeScript ~5.8, Vite 6, Tailwind CSS v4, shadcn/ui, Lucide React, React Router DOM v7, React Hook Form, Zod, TanStack Table v8, Recharts, TipTap v3, DOMPurify**).  
> **Tài liệu liên quan:** [../AGENTS.md](../AGENTS.md) | [PROJECT.md](./PROJECT.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [AI_ROLES.md](./AI_ROLES.md) | [../HTX-FE/AGENTS.md](../HTX-FE/AGENTS.md)

> **Nguyên tắc điều phối cho AI & Lập trình viên (Meta-rule — đồng bộ với `cẩm nang code BE.md`):**  
> Mọi mẫu tổ chức, quy ước và gợi ý tách module trong tài liệu này là **tín hiệu tham chiếu theo ngữ cảnh (heuristics)**, không phải luật cứng để áp dụng máy móc. Nếu một lớp trừu tượng làm tăng độ phức tạp mà không giải quyết bài toán thực tế hiện tại, hãy **ưu tiên KISS, DRY và YAGNI — tránh over-engineering**.

---

## 1. Nguyên lý cốt lõi: KISS, DRY, YAGNI & Tránh Over-Engineering

| Nguyên lý | Ý nghĩa thực chiến trên React / TypeScript | Điều cần tránh (Anti-pattern) |
|---|---|---|
| **KISS** *(Keep It Simple, Stupid)* | Ưu tiên luồng dữ liệu thẳng, dễ đọc, ít tầng trung gian. Một component đọc 10 giây phải hiểu rõ đầu vào/đầu ra. | Tạo chuỗi HOC, render-props phức tạp, hoặc bọc `useMemo`/`useCallback` tràn lan cho mọi biểu thức đơn giản. |
| **DRY** *(Don't Repeat Yourself)* | Gom logic định dạng tiền/ngày (`utils/format.ts`), kiểm tra trạng thái HTX (`isApprovedHtx`), UI lặp lại (`ProductCard`, `ProductForm`, `ProductCodeBadge`, `HtxBusinessStatisticsPage`) về một nguồn duy nhất. | Ép gom 2 component khác hẳn nghiệp vụ chỉ vì giao diện na ná nhau khiến props phình to với hàng chục cờ boolean. |
| **YAGNI** *(You Aren't Gonna Need It)* | Chỉ cài thư viện hoặc dựng lớp trừu tượng khi có yêu cầu thực tế đã xác nhận. | Tự cài Redux/Zustand/React Query/MUI/AntD khi React Context + Custom Hooks + Tailwind/shadcn hiện tại đã giải quyết gọn. |
| **Single Responsibility** | Tách rõ trách nhiệm: **Page** điều phối, **Hook** quản lý state & gọi API, **Component** chỉ hiển thị & phát callback, **Service** giao tiếp HTTP, **Schema** định nghĩa validation. | Nhồi gọi `fetch`, validate thủ công, parse dữ liệu và 800 dòng JSX vào chung một `*Page.tsx`. |

---

## 2. Clean Code & Quy chuẩn TypeScript

1. **An toàn kiểu tuyệt đối (`strict` TypeScript):**
   - **Cấm dùng `any`** để né lỗi biên dịch. Dùng `unknown` trong `catch (err: unknown)` và thu hẹp kiểu bằng `instanceof ApiError` / `instanceof Error`.
   - Khai báo rõ `interface` / `type` cho props, API request/response DTO (`*.types.ts`) khớp chính xác với JSON của Backend.
   - Mã sản phẩm (`sku` / `productCode`) **luôn là `string`** để giữ nguyên định dạng và các chữ số `0` ở đầu (ví dụ `DL-RCQ-003829`); không ép kiểu sang `number`.
2. **Guard Clauses & Early Return:**
   - Xử lý sớm các trạng thái `isLoading`, `error`, `!data` ở đầu component hoặc hàm để tránh JSX/logic lồng nhau nhiều tầng.
3. **Loại bỏ Magic Strings / Magic Numbers:**
   - Dùng hằng số tập trung tại `src/constants/routes.ts` (`ROUTES`, `buildRoute`) và `src/constants/permissions.ts` (`ROLES`, `USER_STATUS`). Không hardcode đường dẫn `/htx/orders/...` hay chuỗi vai trò rải rác.
4. **Quy ước đặt tên:**
   - Component & Page: `PascalCase` (`ProductCodeBadge.tsx`, `HtxOrderDetailPage.tsx`).
   - Hook: `camelCase` bắt đầu bằng `use` (`useProducts.ts`, `useChatUnreadCount.ts`).
   - Service / Schema / Types / Utils: `camelCase` hoặc `kebab-case` nhất quán trong cùng module (`product.service.ts`, `product.schema.ts`, `product.types.ts`, `productCodePreview.ts`).
   - Event handler: Props dùng tiền tố `on*` (`onSubmit`, `onSelectCategory`), hàm xử lý nội bộ dùng tiền tố `handle*` (`handleSubmit`, `handleExportExcel`).
5. **Bất biến & Không tạo side-effect trong render:**
   - **Tuyệt đối không** gọi `setState`, dispatch, hay cập nhật Context trực tiếp trong thân render hoặc trong callback updater của một `setState` khác (bài học thực tế từ lỗi `NotificationProvider`/`NotificationBell` — `BUG-R03`).

---

## 3. Feature-based Architecture & Luồng phụ thuộc

### 3.1. Cấu trúc chuẩn bên trong `HTX-FE/src/`
```text
src/
├── app/            # App.tsx, router.tsx, providers.tsx, guards/ (AuthGuard, PermissionGuard)
├── layouts/        # UserLayout, AuthLayout, HTXLayout, AdminLayout + header/sidebar/footer
├── components/
│   ├── ui/         # shadcn/ui primitives (Button, Card, Input, Label, Badge...)
│   ├── common/     # Component tái sử dụng liên module (Pagination, RichTextRenderer, VerifiedBadge...)
│   └── shared/     # Thành phần trình bày dùng chung (SectionHeader...)
├── features/       # 18 module nghiệp vụ độc lập
│   └── <feature>/
│       ├── pages/
│       ├── components/
│       ├── hooks/
│       ├── services/
│       ├── schemas/
│       ├── types/
│       └── utils/
├── constants/      # routes.ts, permissions.ts
├── lib/            # apiClient.ts, utils.ts (cn)
├── styles/         # globals.css, marketplace-theme.css
├── types/          # common.types.ts (BackendUser, PageResponse...)
└── utils/          # format.ts, validation.ts, mediaUrl.ts, categoryTree.ts...
```

### 3.2. Quy tắc phụ thuộc một chiều (Bắt buộc)
```text
Page ──> Feature Hook ──> Feature Service ──> lib/apiClient ──> Backend REST API (/api/**)
Page ──> Feature Component ──> Common/Shared Component ──> UI Primitive (components/ui)
```
- `components/ui/`, `components/common/`, `lib/`, `utils/`, `constants/` **không được import** từ `features/`.
- `*.service.ts` **không được import** JSX, React hook, toast hay router.
- Cross-feature chỉ import hợp đồng công khai (`types`, `services`, hoặc component dùng chung có chủ đích như `HtxBusinessStatisticsPage`, `ProductCard`, `ProductForm`); dùng path alias `@/` đồng bộ giữa `vite.config.ts` và `tsconfig`.
- Không tạo vòng lặp import (`circular dependency`); hạn chế barrel `index.ts` gây kéo theo cả cây module không cần thiết.

---

## 4. Tái sử dụng Component

Trước khi tạo component mới, AI **bắt buộc** tìm kiếm trong `src/components/` và `src/features/` để tái sử dụng:

| Nhu cầu | Component/Tiện ích có sẵn cần tái sử dụng |
|---|---|
| Nút bấm, thẻ, ô nhập, nhãn, badge | `src/components/ui/{button,card,input,label,badge}.tsx` |
| Phân trang, sao đánh giá, dấu tích xanh HTX | `Pagination.tsx`, `RatingStars.tsx`, `VerifiedBadge.tsx` |
| Hiển thị mô tả Rich Text an toàn XSS | `src/components/common/RichTextRenderer.tsx` (bọc `DOMPurify`) |
| Soạn thảo Rich Text | `src/features/products/components/editor/RichTextEditor.tsx` (TipTap) |
| Chọn danh mục dạng cây / Autocomplete | `CategoryTreeSelect.tsx`, `CategoryAutocomplete.tsx` |
| Hiển thị & sao chép mã sản phẩm | `src/features/products/components/ProductCodeBadge.tsx` |
| Form tạo/sửa sản phẩm | `src/features/products/components/ProductForm.tsx` (dùng chung HTX & Admin) |
| Dashboard thống kê kinh doanh | `src/features/statistics/htx/pages/HtxBusinessStatisticsPage.tsx` (dùng chung HTX & Admin qua `SalesStatisticsPage.tsx` với prop `mode="htx" \| "admin"`) |

**Khi nào tách component mới?** Chỉ tách khi khối UI (a) được dùng ở >= 2 nơi, hoặc (b) có trạng thái/trách nhiệm độc lập rõ ràng (ví dụ một Dialog, một biểu đồ kèm filter riêng). Không chia nhỏ máy móc theo số dòng.

---

## 5. Custom Hooks & Quản lý Vòng đời Dữ liệu

1. **Mục đích:** Gom trạng thái tải dữ liệu (`data`, `isLoading`, `error`, `refetch`) và logic đồng bộ bộ lọc/phân trang vào `features/<domain>/hooks/use*.ts`.
2. **Hủy request an toàn (`AbortController`):**
   - Mọi `useEffect` gọi API phải tạo `AbortController`, truyền `signal` xuống `apiRequest`, và `controller.abort()` trong cleanup function. Bỏ qua lỗi `AbortError` để không hiển thị thông báo lỗi giả khi người dùng chuyển trang nhanh.
3. **Debounce & Phân trang server-side:**
   - Thanh tìm kiếm gọi API phải debounce `300–500ms`, đồng thời reset `page = 0` khi từ khóa hoặc bộ lọc thay đổi.
4. **Kiểm soát dependency của `useEffect`:**
   - Khai báo đầy đủ dependency theo quy tắc `eslint-plugin-react-hooks`. Không tạo vòng lặp re-render vô hạn bằng cách truyền object/function tạo mới mỗi render vào dependency mà không ổn định tham chiếu.

---

## 6. Tích hợp API (`apiClient.ts`)

1. **Luôn đi qua `src/lib/apiClient.ts`:**
   - Sử dụng `apiRequest<T>(path, options)` để hưởng chung cấu hình `VITE_API_BASE_URL`, đính kèm header xác thực và chuẩn hóa lỗi thành `ApiError(message, status)`.
   - Với upload `FormData`, không tự set cứng `Content-Type: multipart/form-data` (trình duyệt cần tự sinh `boundary`; `apiClient.ts` đã xử lý tự động).
   - Với tải file nhị phân (Excel `.xlsx`), xử lý `response.blob()`, đọc tên file hoặc fallback rõ ràng và luôn gọi `URL.revokeObjectURL(url)` sau khi tải.
2. **Đối chiếu 100% với Backend:**
   - Không tự bịa URL, tên query param hay tên field JSON. Luôn mở Controller/DTO tương ứng bên `task/` trước khi viết `*.service.ts` và `*.types.ts`.
3. **Chống gửi trùng request (Double-submit protection):**
   - Mọi thao tác ghi quan trọng (đặt hàng, xác nhận giao hàng & thu COD, đăng sản phẩm, duyệt/từ chối) phải disable nút gửi khi `isSubmitting === true`.
4. **Không sử dụng dữ liệu mock:**
   - Tuyệt đối không import từ `src/mocks/` (code tồn dư) và không hardcode dữ liệu mẫu thay cho API thất bại.

---

## 7. Quản lý Trạng thái (State Management)

Phân tầng trạng thái theo phạm vi thực tế, không lạm dụng Context toàn cục:

| Loại trạng thái | Công cụ trong dự án | Ví dụ thực tế |
|---|---|---|
| **Phiên đăng nhập & quyền** | `AuthContext` (`src/features/auth/context/AuthContext.tsx`) | Luôn đồng bộ `user` từ `GET /api/users/{id}`; không tin cậy role lưu ở browser storage. |
| **Giỏ hàng toàn cục** | `CartContext` (`src/features/commerce/context/CartContext.tsx`) | Số lượng badge giỏ hàng trên Header & đồng bộ item. |
| **Thông báo & SSE Realtime** | `NotificationProvider` (`src/features/notifications/components/NotificationProvider.tsx`) | Kết nối 1 `EventSource` duy nhất cho user hiện tại, tránh mở nhiều stream SSE trùng lặp. |
| **Bản nháp xem trước sản phẩm** | `ProductDraftContext` (`src/features/products/context/ProductDraftContext.tsx`) | Giữ dữ liệu form giữa trang Tạo và Preview mà không ghi DB. |
| **Trạng thái màn hình / bộ lọc / form** | `useState`, Custom Hook, `React Hook Form`, URL `useSearchParams` | Bộ lọc Dashboard thống kê, trạng thái đóng/mở Dialog, phân trang bảng. |

---

## 8. Design System, Giao diện & Thương hiệu

Dự án sử dụng **Tailwind CSS v4** (`@tailwindcss/vite`) với hệ Design Token đã khai báo sẵn — **không trộn cấu hình Tailwind v3 (`tailwind.config.js`)**:

1. **Hai không gian giao diện có chủ đích:**
   - **Kênh quản trị (`HTXLayout`, `AdminLayout`, `AuthLayout`) — `src/styles/globals.css`:** Nền sáng sạch, card trắng, border nhẹ (`--border`), bo góc đồng nhất (`--radius: 0.5rem`), màu xanh lá HTX chủ đạo (`--primary: oklch(0.47 0.14 148)`), font hệ thống `system-ui / Segoe UI / Roboto`.
   - **Cổng thương mại công khai (`UserLayout`) — `src/styles/marketplace-theme.css`:** Class `.user-marketplace-theme` scoped riêng cho `UserLayout` với bảng màu nông sản hiện đại (`--mp-primary: #174d32`, `--mp-secondary: #328447`, `--mp-accent: #c99b50`, `--mp-bg: #f8f5ed`, font `"Be Vietnam Pro"` & heading `"Lora"`). **Không làm rò rỉ style của `.user-marketplace-theme` sang `HTXLayout` hoặc `AdminLayout`.**
2. **Thứ bậc thị giác & Biểu đồ:**
   - Sử dụng `lucide-react` cho toàn bộ icon.
   - Không lạm dụng shadow đậm, gradient lòe loẹt hoặc animation gây rối.
   - Trên biểu đồ Recharts: luôn định dạng trục Y gọn (`nghìn`, `triệu`, `tỷ`), tooltip hiển thị số liệu chính xác có đơn vị, không vẽ cột giả cho giá trị `0`, giữ mốc thời gian doanh thu `0` trong biểu đồ chuỗi thời gian.
   - Phân biệt rõ trạng thái `readonly` (ví dụ mã sản phẩm tự sinh) với lỗi validation (không dùng màu đỏ lỗi cho trường chỉ đọc).

---

## 9. Responsive & Khả năng tiếp cận (Accessibility — a11y)

### 9.1. Responsive
- Thiết kế **Mobile-first** với breakpoint chuẩn Tailwind (`sm`, `md`, `lg`, `xl`).
- Bảng dữ liệu rộng (TanStack Table, danh sách sản phẩm, bảng thống kê) phải bọc trong vùng `overflow-x-auto` để không làm vỡ layout ngang trên tablet/mobile.
- Mã sản phẩm dài dùng font `font-mono`, hỗ trợ nút sao chép gọn và tooltip đầy đủ, không làm tràn cột bảng.
- Dialog/Drawer giới hạn chiều cao `max-h-[90vh] overflow-y-auto` để luôn cuộn được trên màn hình nhỏ.

### 9.2. Accessibility
- Mọi `<input>`, `<select>`, `<textarea>` đều phải liên kết `<Label htmlFor="...">` hoặc có `aria-label` rõ nghĩa.
- Mọi nút chỉ chứa icon (nút đóng modal, sao chép mã, xóa, chuông thông báo) **bắt buộc** có `aria-label` và `type="button"` (trừ nút submit form).
- Mọi hình ảnh sản phẩm/HTX có `alt` mô tả rõ ràng.
- Modal/Dialog có `role="dialog"`, `aria-modal="true"`, `aria-label` hoặc `aria-labelledby`, hỗ trợ đóng bằng nút rõ ràng và không khóa phím người dùng.
- Cảnh báo lỗi sử dụng `role="alert"` để công cụ đọc màn hình nhận diện ngay.

---

## 10. Form Validation & Xử lý Lỗi

### 10.1. Form Validation
- Mọi form nghiệp vụ dùng **React Hook Form + Zod (`zodResolver`)**, tách schema ra `schemas/*.schema.ts` và suy ra kiểu bằng `z.infer<typeof schema>`.
- **Validation phía Frontend là lớp hỗ trợ UX, không thay thế validation Backend.**
- Không gửi các trường mà Backend tự sinh hoặc cấm sửa (ví dụ: không gửi `sku` khi tạo/sửa sản phẩm).
- Phân biệt rõ giá trị số `0` với trường hợp chưa nhập (đặc biệt trên form nhập số tiền COD thực thu).
- Khi submit thất bại, **bắt buộc giữ nguyên dữ liệu người dùng đã nhập** trên form.

### 10.2. Xử lý Lỗi & Bảo mật phía Client
- Hiển thị thông báo lỗi tiếng Việt rõ ràng lấy từ `err.message` của `ApiError` (phản ánh lỗi thực từ Backend), kèm fallback thân thiện khi mất kết nối (`status === 0`).
- Không tự động retry vô hạn khi gặp lỗi validation `400` hoặc lỗi quyền `401`/`403`.
- Mọi màn hình dữ liệu phải có đầy đủ 4 trạng thái: **Loading**, **Empty**, **Error (kèm nút thử lại)** và **Data**.
- Khi render HTML từ mô tả sản phẩm hoặc nội dung người dùng tạo, **chỉ** dùng `RichTextRenderer` (đã qua `DOMPurify`), cấm dùng `dangerouslySetInnerHTML` trực tiếp không sanitize.

---

## 11. Hiệu năng (Performance)

1. **Tránh N+1 HTTP Requests:** Không lặp qua danh sách sản phẩm/đơn hàng rồi gọi `Promise.all(list.map(item => fetchDetail(item.id)))` trên client (xem bài học ở `BUG-007` tại `useProductStatistics.ts`). Luôn yêu cầu API tổng hợp hoặc batch endpoint từ Backend.
2. **Không tải toàn bộ dữ liệu về client để tính toán:** Phân trang, lọc, tìm kiếm và tổng hợp thống kê doanh thu/sản lượng phải thực hiện ở Backend + PostgreSQL.
3. **Memoization có chọn lọc:** Dùng `useMemo` cho phép biến đổi danh sách lớn (lọc/flatten cây danh mục, dựng chuỗi biểu đồ) và `useCallback` cho hàm truyền vào `useEffect` hoặc component con nặng; tránh lạm dụng làm rối code.
4. **Dọn dẹp tài nguyên:** Luôn giải phóng `URL.createObjectURL`, `AbortController`, `setTimeout` (debounce) và listener trong cleanup của `useEffect`.

---

## 12. Kiểm thử & Xác minh chất lượng (Testing)

- **Hiện trạng:** `HTX-FE/package.json` hiện có các lệnh kiểm tra tĩnh và đóng gói (`npm run typecheck`, `npm run lint`, `npm run build`), **chưa cài đặt** test runner tự động (Vitest / Testing Library / Playwright — đang lập kế hoạch tại `TASK-009` trong [TASKS.md](./TASKS.md)).
- **Yêu cầu bắt buộc trước khi bàn giao bất kỳ thay đổi FE nào:**
  1. Chạy `npm run typecheck` (`tsc -b --noEmit`) — bắt buộc 0 lỗi.
  2. Chạy `npx eslint <các file đã sửa>` hoặc `npm run lint` — bắt buộc 0 lỗi.
  3. Chạy `npm run build` khi có thay đổi liên quan route, config, CSS, import lớn hoặc trước khi đóng milestone.
  4. Ghi rõ những gì đã chạy và những gì **chưa chạy** (ví dụ: chưa có E2E browser test tự động) vào phần `Test Evidence` của [TASKS.md](./TASKS.md) và [PROGRESS.md](./PROGRESS.md).
- **Định hướng khi triển khai `TASK-009`:** Ưu tiên kiểm thử các hàm thuần (`productCodePreview.ts`, `analyticsFormat.ts`, `categoryTree.ts`), Zod schema (`product.schema.ts`, `auth.schema.ts`) bằng Vitest và các luồng trọng yếu (Đăng nhập, Tạo sản phẩm, Checkout COD, Xác nhận 2 phía, Dashboard thống kê) bằng Playwright.

---

## 13. Checklist Tự Review Frontend Trước Khi Bàn Giao

- [ ] **Kiến trúc & Phạm vi:** Đúng module `src/features/<domain>/`, tuân thủ luồng phụ thuộc một chiều, chỉ sửa file nằm trong `Locked Scope`.
- [ ] **KISS / DRY / YAGNI:** Đã tái sử dụng component/hook/util sẵn có? Không cài thêm thư viện trùng chức năng? Không over-engineering?
- [ ] **Tích hợp Backend thật:** Endpoint, HTTP method, request DTO, response DTO khớp 100% với code Backend? Không có mock/hardcode số liệu?
- [ ] **TypeScript & React an toàn:** Không dùng `any`, xử lý lỗi với `unknown` + `ApiError`, không gọi `setState`/cập nhật Context trong render, có `AbortController` khi fetch trong `useEffect`?
- [ ] **UI / UX & a11y:** Giữ đúng Design System (`globals.css` vs `marketplace-theme.css`), đủ trạng thái loading/empty/error, responsive tốt, có `label`/`alt`/`aria-label`, không còn nội dung OTP giao nhận?
- [ ] **Bảo mật Client:** Dùng `RichTextRenderer`/`DOMPurify` cho HTML, không tin quyền từ browser storage, không để lộ secret/token?
- [ ] **Kiểm chứng thực tế:** Đã chạy `npm run typecheck`, `eslint` (và `npm run build` nếu cần) và ghi `Test Evidence` trung thực?
