# HTX — Backlog tối ưu sau Phase 0

Ưu tiên dựa trên [Audit](./PERFORMANCE-AUDIT.md) và [Baseline](./BASELINE.md). Các ngưỡng dưới đây là tiêu chí đề xuất cho lần triển khai tương ứng.

| Thứ tự | Hạng mục | Điều kiện bắt đầu | Cách nghiệm thu |
| ---: | --- | --- | --- |
| 1 | PERF-01 · P1 · Bỏ N+1 cây danh mục | Chốt scope Service, Repository và test catalog. DTO public giữ contract hiện tại. | 165 SELECT → tối đa 2 trên cùng fixture. So sánh cây, thứ tự, root và leaf ở nhiều độ sâu. Đo lại P95/RPS. |
| 2 | PERF-02 · P1 · Chia bundle theo route | Bắt đầu với Admin, HTX, thống kê và editor. Đo từng route trước khi tách. | Entry public giảm raw/gzip. Trang công khai tránh tải chunk khởi tạo của route quản trị. Guard, refresh và deep links hoạt động. |
| 3 | PERF-03 · P1 · Giảm tải danh sách HTX lặp | Làm rõ các caller chỉ cần badge và các caller cần danh sách lọc. | Request và body giảm trên route đã chọn. Hai trạng thái verified/unverified và lọc HTX giữ nguyên kết quả. |
| 4 | PERF-04 · P2 · Đo catalog với dữ liệu lớn | Fixture tổng hợp 1k và 10k sản phẩm trên schema/migration riêng. Cùng workload trước/sau. | Có plan data/count và buffers, P95/P99. Giữ 3 SELECT, tổng trang và visibility. Chỉ đề xuất index nếu plan chứng minh nhu cầu. |
| 5 | PERF-05 · P2 · Đo SSE và chat dài hạn | Dùng fixture và chỉ đo sau khi xác định điều kiện phát hành của TASK-007. | Số kết nối/emitter, reconnect, retention và heap; thu hồi thông tin xác thực đúng. |
| 6 | PERF-06 · P2 · Profile tài nguyên VPS | Có môi trường Linux với quota 2 GB và 4 GB, schema validate và workload chuẩn. | Ghi peak RAM, GC, CPU, pool wait và error rate; dùng 10 virtual users làm điểm kiểm tra ban đầu. |

Điều kiện phát hành riêng là Project Owner xử lý hoặc quyết định cách chặn các lỗi High còn mở của TASK-007. Thay đổi migration, dependency mới và kiến trúc triển khai lớn cần quyết định riêng.
