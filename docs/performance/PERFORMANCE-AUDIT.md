# HTX — Kiểm tra hiệu năng Phase 0

Phạm vi đã thực hiện là kiểm tra tích hợp, audit theo các đường tải chính và đo baseline cục bộ. Chế độ SINGLE_AGENT. Revision đo là `main` tại `07b8f0709bb1b63b9fdeaac585b27b40dfc43f3c`. Git xác nhận commit này chứa Liquid Glass `ce6570d`, bản khắc phục TASK-013 `e7828f1` và hồ sơ nghiệm thu `e14b2c4`. Kết quả FAIL của hai vòng review TASK-013 vẫn là lịch sử của các revision trước.

Build và chạy từ bản xuất `git archive` của commit trên. Workspace đang ở `experiment/liquid-glass-ui` và có thay đổi của Project Owner. Dashboard, nghiệp vụ quản trị, luồng ghi và môi trường VPS chưa được đo trong lần này.

## Kiến trúc liên quan đến chi phí vận hành

| Khu vực | Đường xử lý đã đối chiếu | Ý nghĩa với baseline |
| --- | --- | --- |
| Frontend | Router ghép public, HTX và Admin. Provider quản lý auth, giỏ hàng, thông báo và bản nháp. `apiClient.ts:34–50` gắn bearer và gọi fetch dùng chung. | Bốn route công khai đều tải cùng entry chunk. Điều hướng được kiểm tra trên production build kết nối API cục bộ. |
| Catalog | Controller chuyển nghiệp vụ danh sách sang Service. Repository chạy visibility và aggregate ở DB. Projection tải dữ liệu giao diện, ảnh lấy theo batch. | Danh sách thường, rating và top-rated dùng ba SELECT. Không đưa lại phần tối ưu này vào backlog N+1 khi chưa có bằng chứng mới. |
| Danh mục | CategoryService lấy root và để mapper DTO duyệt các collection children của JPA. | Một request mở từng collection, kể cả danh mục lá. Đây là bottleneck đã xác nhận. |
| Database và giao dịch | PostgreSQL 18.3, projection native SQL cho catalog. Migration repo chứa index hỗ trợ media, review và trạng thái sản phẩm. Cấu hình ứng dụng mặc định dùng Hibernate `update`. | Fixture dùng schema Hibernate và runtime `validate`. Plan đo được dùng để kiểm chứng hình dạng truy vấn. Hiệu quả index và trigger trên schema triển khai cần benchmark riêng. |
| Realtime và tác vụ nền | `NotificationProvider.tsx:373–623` quản lý EventSource, thông báo và chat. Backend có emitter SSE, dọn upload tạm và dọn phiên khôi phục định kỳ. | Chu kỳ reconnect, retention theo user, heap sau ngắt kết nối và ảnh hưởng pool chưa có số đo tải dài. |
| Media và triển khai | `MediaUploadService.java:45–59,203` xử lý upload nhiều file và dọn định kỳ. Bản public có ảnh banner cùng tài nguyên ảnh sản phẩm. | Chưa đo ảnh thực tế trên proxy, throughput upload, lưu trữ hoặc container/Linux. Không tìm thấy Dockerfile, Compose hay Nginx trong cây được theo dõi tại revision đo. |

## Phát hiện và bằng chứng

| ID / ưu tiên | Nguyên nhân và bằng chứng | Tác động | Đề xuất và rủi ro | Tiêu chí |
| --- | --- | --- | --- | --- |
| PERF-01 · P1 · Confirmed | `categories/service/CategoryService.java:24–26` và `categories/dto/response/CategoryResponse.java:25–38` truy cập children từ từng entity. `pg_stat_statements` ghi 1 SELECT root + 164 SELECT theo parent_id cho 164 danh mục. Browser thấy API cây trên trang chủ, danh sách và chi tiết sản phẩm. | Chi phí DB tăng theo số node. P95 232,2 ms và 77,9 RPS tại 8 request song song trên fixture. | Đọc projection phẳng một lượt rồi lắp cây trong Service. Giữ thứ tự, cấu trúc JSON, ngữ nghĩa root/leaf. | Tối đa 2 SELECT tại nhiều kích thước cây, cùng JSON, thứ tự và cấp sâu. Đo lại trên workload cố định. |
| PERF-02 · P1 · Confirmed | `HTX-FE/src/app/router.tsx:5–80` import tĩnh các trang, gồm đường vào Admin và HTX. Browser thấy cùng entry JS 2,407 MB raw trên `/`, `/products`, detail và login. | Route công khai chịu chi phí tải và parse JS của module dùng ở các route khác. | Lazy-load theo route, ưu tiên khu quản trị, thống kê và editor. Kiểm tra fallback và cách guard chạy khi nạp route. | Initial JS gzip trên public giảm so với 638,63 kB. Login, deep-link, guard, Back/Forward và refresh vẫn hoạt động. |
| PERF-03 · P1 · Confirmed phần tải thừa | `HTX-FE/src/features/products/hooks/useProducts.ts:38–43,83–118` tải danh sách HTX, làm giàu badge và đặt cooperatives vào dependency của tải product. Browser thấy `/api/users/public-stores` ở detail cùng endpoint theo ID. List public-stores trả 54.557 B tại 160 seller. | Gửi payload rộng ở route có thể chỉ cần badge hoặc một seller. Code có đường gọi lại khi danh sách HTX thay đổi, chưa đếm số lần trùng trên network trace. | Tận dụng sellerVerified từ ProductResponse cho card. Giữ dữ liệu bộ lọc cần thiết và đối chiếu quy tắc badge. | Các route không dùng bộ lọc toàn sàn giảm request/bytes, badge và bộ lọc vẫn chính xác. |
| PERF-04 · P2 · Baseline only | `products/repository/ProductRepository.java` dùng CTE aggregate và CTE danh mục ở các query catalog. EXPLAIN ghi HashAggregate một vòng, data query 1,777–2,261 ms trên 944 review. | Chưa có dấu hiệu đáng ưu tiên ở fixture hiện tại. Chi phí tổng hợp và duyệt quyền khi dữ liệu tăng chưa được đo. | Giữ query hiện tại cho đến khi có plan ở fixture lớn với index triển khai. Index mới cần bằng chứng và phê duyệt. | Đo 1k/10k sản phẩm, nhiều root quyền, count, buffers và P95. Giữ visibility, phân trang và tối đa 3 SELECT. |
| PERF-05 · P2 · Risk confirmed by source | `notifications/service/RealtimeNotificationPublisher.java:49,123,289–315` lưu version tối thiểu theo user sau khi đổi thông tin xác thực và chưa thấy dọn entry khi emitter đóng. | State tăng theo số user liên quan trong vòng đời process. Chưa đo lượng heap hoặc mẫu tăng thực tế. | Đo retention, reconnect và tải dài bằng fixture. Mọi thay đổi phải giữ semantics thu hồi phiên. | Đo số emitter, heap, kết nối và hành vi sau reconnect/revoke dưới tải dài. |
| PERF-06 · P2 · Not Verified trên Linux | `task/src/main/resources/application.properties:7` mặc định DDL `update`; chưa thấy profile triển khai low-memory trong baseline. Startup độc lập mở 10 kết nối trên cluster thử. | Chi phí thực tế phụ thuộc RAM, pool, workload và cách triển khai. | Đo profile thử 2 GB với cgroup, pool nhỏ và schema validate, rồi xem xét profile 4 GB. Giữ config sản xuất ở phạm vi riêng. | Có peak RSS tổng, GC, pool wait, P95 và lỗi trong workload báo cáo. |

## Điều kiện trước triển khai

TASK-007 vẫn mang kết quả review FAIL tại `c5489d8`. Kiểm tra lịch sử tới `main` chỉ thấy thay đổi cấu trúc DTO trong đường xử lý liên quan, và source vẫn cho thấy ràng buộc kích hoạt tài khoản và cấp stream token như hai phát hiện High R2-01/R2-03. Ghi nhận là blocker phát hành riêng, không mở lại review hoặc dùng benchmark để suy ra an toàn bảo mật. Xem [TASK-007-REVIEW](../handoffs/TASK-007-REVIEW.md).

Các số đo và giới hạn nằm trong [Baseline](./BASELINE.md). Thứ tự đề xuất thực hiện nằm trong [Backlog](./OPTIMIZATION-BACKLOG.md).
