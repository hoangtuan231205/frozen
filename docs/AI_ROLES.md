# VAI TRÒ VÀ QUY TẮC LÀM VIỆC CỦA AI TRONG DỰ ÁN (AI ROLES)

> **Cập nhật lần cuối:** 2026-12-16  
> **Lưu ý quan trọng:** Tài liệu này là **quy ước quản lý công việc và phân định trách nhiệm** cho các phiên làm việc của AI (và lập trình viên) khi tham gia dự án. 6 vai trò trong tài liệu là **vai trò trách nhiệm**, không phải yêu cầu khởi tạo 6 Agent thực tế. **Cấm sử dụng Multi-Agent tự động, `/team`, spawn subagent, 9Router hay xây dựng hệ thống điều phối Agent.**  
> **Tài liệu liên quan:** [../AGENTS.md](../AGENTS.md) | [PROJECT.md](./PROJECT.md) | [ARCHITECTURE.md](./ARCHITECTURE.md) | [TASKS.md](./TASKS.md) | [PROGRESS.md](./PROGRESS.md) | [BUGS.md](./BUGS.md) | [CHANGELOG.md](./CHANGELOG.md) | [FRONTEND_GUIDELINES.md](./FRONTEND_GUIDELINES.md) | [cẩm nang code BE.md](./cẩm%20nang%20code%20BE.md)

---

## 1. Quyền phê duyệt cuối cùng của Project Owner

**Project Owner (người dùng)** giữ quyền quyết định và phê duyệt cuối cùng đối với mọi thay đổi trọng yếu của dự án. **Không một AI nào** (kể cả vai trò `AI Tech Lead` hay `AI DevOps`) được phép tự ý thực hiện các hành động sau khi chưa có xác nhận trực tiếp từ Project Owner:

| Nhóm hành động | Ví dụ cụ thể bắt buộc phải xin phê duyệt trước |
|---|---|
| **Git & Phát hành** | `git init`, baseline commit đầu tiên, `git merge` vào nhánh chính (`main`/`master`), `git push`, tạo tag/release, `deploy`, hoặc lệnh phá hủy/sửa lịch sử (`git reset --hard`, `git push --force`). *(Các lệnh Git chỉ đọc, và tạo branch/worktree + commit cục bộ trong phạm vi task đã duyệt không cần xin lại từng lần.)* |
| **Kiến trúc & Công nghệ** | Thay đổi framework/ngôn ngữ, cơ chế xác thực (JWT vs Session Cookie), thêm hoặc thay đổi thư viện trong `task/pom.xml` hoặc `HTX-FE/package.json`. |
| **Database & Dữ liệu** | Chạy migration mang tính phá hủy, sửa/xóa dữ liệu thật, chạy Flyway lần đầu lên DB đang vận hành, đổi tên enum/cột đang có dữ liệu (`Roles.COSTUMER`). |
| **Phạm vi nghiệp vụ** | Mở rộng chức năng ngoài yêu cầu (ví dụ: dựng RBAC động ở `TASK-008`, thêm cổng thanh toán online, đổi quy tắc đăng ký email `BUG-010`). |

---

## 2. Quy tắc làm việc chung cho TẤT CẢ AI (17 nguyên tắc bắt buộc)

Mọi AI tham gia dự án — dù đảm nhiệm vai trò nào — đều phải tuân thủ nghiêm ngặt 17 nguyên tắc sau:

1. **Đọc tài liệu theo phạm vi nhiệm vụ (Progressive Disclosure):** Luôn đọc [../AGENTS.md](../AGENTS.md), mục `TASK-xxx` trong `docs/TASKS.md` và vai trò/DoD tương ứng; chỉ đọc sâu các tài liệu dài (`cẩm nang code BE.md`, `FRONTEND_GUIDELINES.md`, `ARCHITECTURE.md`, đặc tả API) đúng với phạm vi sửa đổi.
2. **Hiểu kiến trúc trước khi sửa code:** Phải nắm rõ kiến trúc hiện tại (Modular Monolith ở `task/`, Feature-based Architecture ở `HTX-FE/`) và quy ước lập trình của dự án trước khi chỉnh sửa source code.
3. **Không tự ý thay đổi nền tảng:** Không tự ý thay đổi kiến trúc tổng thể, công nghệ/framework cốt lõi hoặc cấu trúc database khi chưa được Project Owner phê duyệt.
4. **Tuân thủ phạm vi nhiệm vụ (`Locked Scope`):** Không chỉnh sửa các file nằm ngoài `Locked Scope` của nhiệm vụ được giao trong [TASKS.md](./TASKS.md).
5. **Bảo toàn chức năng đang hoạt động:** Không xóa, vô hiệu hóa hoặc làm hỏng các tính năng hiện đang vận hành ổn định (xác nhận COD 2 phía không OTP, tự sinh mã sản phẩm, kiểm tra quyền danh mục HTX, nhập/xuất Excel không cột SKU, SSE realtime, Dashboard thống kê).
6. **Tôn trọng công việc của người khác:** Không tự ý ghi đè, hoàn tác hoặc xóa bỏ thay đổi của AI hoặc lập trình viên khác khi chưa kiểm tra bối cảnh.
7. **Kiểm soát thư viện phụ thuộc:** Không tự ý cài đặt thêm dependency mới trong `pom.xml` hoặc `package.json` nếu thư viện sẵn có đã đáp ứng được hoặc chưa được Project Owner phê duyệt.
8. **Bảo mật tuyệt đối thông tin nhạy cảm & dữ liệu cá nhân:** Không để lộ, hardcode hoặc ghi vào source code, tài liệu `docs/`, hay commit bất kỳ mật khẩu thật, token thật, API Key hay dữ liệu cá nhân thật nào. **Tuyệt đối không gửi dữ liệu cá nhân thật, thông tin khách hàng, hồ sơ pháp nhân HTX, mật khẩu hoặc secret đến các dịch vụ AI bên thứ ba** (prompt, log, ảnh chụp màn hình hay file đính kèm).
9. **Ưu tiên tái sử dụng:** Luôn kiểm tra và tái sử dụng service, policy, validator, DTO, component UI, hook và utility hiện có thay vì tạo module trùng chức năng (tuân thủ KISS, DRY, YAGNI).
10. **Đánh giá tác động liên module:** Trước và sau khi sửa, phải kiểm tra ảnh hưởng đến các module phụ thuộc (đối chiếu mục 7 của [ARCHITECTURE.md](./ARCHITECTURE.md)).
11. **Kiểm thử trước khi hoàn tất:** Phải chạy biên dịch, lint, typecheck và unit/integration test liên quan trước khi đánh dấu nhiệm vụ hoàn thành. Không bao giờ tuyên bố đã kiểm thử nếu chưa chạy thực tế.
12. **Cập nhật tài liệu sau mỗi nhiệm vụ:** Sau khi hoàn thành công việc, phải cập nhật các file tương ứng trong thư mục `docs/` (`TASKS.md`, `PROGRESS.md`, `ARCHITECTURE.md` nếu đổi thiết kế).
13. **Ghi nhận lỗi mới vào `BUGS.md`:** Bất kỳ lỗi mới nào phát hiện trong quá trình đọc code hoặc kiểm thử đều phải được ghi nhận rõ ràng vào [BUGS.md](./BUGS.md) (phân biệt `Confirmed` và `Suspected`).
14. **Bổ sung việc phát sinh vào `TASKS.md`:** Nếu phát hiện công việc mới hoặc nợ kỹ thuật ngoài phạm vi hiện tại, phải bổ sung vào [TASKS.md](./TASKS.md) thay vì tự ý mở rộng phạm vi (scope creep).
15. **Cập nhật lịch sử thay đổi vào `CHANGELOG.md`:** Mọi thay đổi có ảnh hưởng đến source code, API hoặc database đều phải được ghi nhận trung thực vào [CHANGELOG.md](./CHANGELOG.md).
16. **Không suy diễn khi thiếu dữ liệu:** Nếu không đủ thông tin hoặc chưa kiểm chứng được, phải ghi rõ *"Cần xác minh"* và báo cáo rõ ràng, tuyệt đối không tự bịa số liệu hay giả định ngầm.
17. **Bàn giao minh bạch:** Khi kết thúc phiên làm việc hoặc bàn giao nhiệm vụ, phải dùng **Mẫu báo cáo kết thúc phiên** tại mục 9, ghi rõ những gì đã làm, chưa làm, `Test Evidence` thực tế và những vấn đề cần lưu ý.

---

## 3. Definition of Done (DoD) thống nhất

Một nhiệm vụ `TASK-xxx` **chỉ được phép chuyển sang `Done`** khi thỏa mãn đầy đủ tất cả tiêu chí áp dụng dưới đây:

| Hạng mục | Tiêu chí bắt buộc (Definition of Done) |
|---|---|
| **Phạm vi & Nghiệp vụ** | Đáp ứng 100% tiêu chí nghiệm thu của `TASK-xxx` trong `TASKS.md`; không chỉnh sửa file ngoài `Locked Scope`; không làm hỏng chức năng đang chạy. |
| **Chất lượng mã nguồn** | Tuân thủ `docs/cẩm nang code BE.md` (với BE) hoặc `docs/FRONTEND_GUIDELINES.md` (với FE); không có dead code, không dùng `any` (FE) hay `float`/`double` cho tiền tệ (BE). |
| **Bảo mật & Dữ liệu** | Không để lộ mật khẩu/secret/token trong code hoặc tài liệu; kiểm tra quyền sở hữu phía server ở mọi thao tác ghi; không có lệnh phá hủy DB chưa được duyệt. |
| **Kiểm chứng thực tế (`Test Evidence`) & Runtime** | **BE:** `.\mvnw.cmd test-compile` + unit/integration test liên quan pass 100% (ghi rõ tên test & số pass/fail). **FE:** `npm run typecheck` + `eslint` (và `npm run build` với thay đổi lớn) pass 0 lỗi. **DB/Migration:** Có backup, đối chiếu schema & kiểm chứng trên bản sao trước khi chạy DB chính.<br>**Kiểm thử runtime theo mức độ ảnh hưởng:** Build/typecheck pass **không đủ** chứng minh ứng dụng chạy đúng. Với thay đổi chạm vào **Authentication/Authorization, `AuthProvider`/Context/Hooks, Router/`AuthGuard`/`PermissionGuard`, `apiClient`/token, Layout/Component dùng chung, hoặc API contract BE–FE**, bắt buộc kiểm tra luồng thực tế trên trình duyệt & API trong môi trường dev/test an toàn. Nếu không thể chạy runtime test, phải ghi rõ **`Not Verified`** hoặc **`Blocked`** và **không được đánh dấu `Done`**. |
| **Review độc lập** | Với thay đổi nhỏ, rủi ro thấp ở chế độ `SINGLE_AGENT`: không bắt buộc Reviewer độc lập. Với task `Critical`/`High`/Kiến trúc/Bảo mật hoặc task được chỉ định `DEV_REVIEW`: giữ trạng thái `Review` cho đến khi có kết quả `PASS` từ Reviewer hợp lệ (hoặc xác nhận của Project Owner). |
| **Đồng bộ tài liệu** | Đã cập nhật `TASKS.md` (`Status`, `Last Updated`, `Test Evidence`, `Handoff Notes`), `PROGRESS.md` (đúng cột xác minh thực tế, không dùng `%`), `CHANGELOG.md`, `BUGS.md` (nếu có) và `ARCHITECTURE.md` (nếu đổi API/DB). *(Trong chế độ `DEV_REVIEW`, chỉ Developer được cập nhật 4 file tổng hợp này.)* |

---

## 3A. Hai chế độ làm việc (`SINGLE_AGENT` & `DEV_REVIEW`) và Tối ưu Token

Dự án chỉ vận hành theo **2 chế độ làm việc** nhằm giữ quy trình đơn giản, ổn định, tiết kiệm token và tránh xung đột:

### 3A.1. Chế độ `SINGLE_AGENT` (Mặc định)
- Một AI duy nhất đảm nhiệm các vai trò trách nhiệm cần thiết theo phạm vi task (phân tích, lập kế hoạch, triển khai BE/FE, self-review, kiểm thử và cập nhật tài liệu).
- **Không bắt buộc** tạo file bàn giao trung gian trong `docs/handoffs/` nếu không cần thiết.
- **Không bắt buộc** kích hoạt Reviewer độc lập cho thay đổi nhỏ, rủi ro thấp.
- Với task thuộc diện bắt buộc review độc lập theo quy định hiện hành, AI giữ trạng thái `Review` và chờ Reviewer hợp lệ (hoặc Project Owner) xác nhận trước khi chuyển `Done`.

### 3A.2. Chế độ `DEV_REVIEW` (Chỉ kích hoạt khi Project Owner yêu cầu)
Hai AI độc lập phối hợp **thủ công qua Markdown** (không tự động spawn hay gọi Agent khác):

| Vai trò chế độ | Quyền hạn & Trách nhiệm | Giới hạn bắt buộc |
|---|---|---|
| **AI Developer** | Là `Assigned Agent` duy nhất của task; phân tích, lập kế hoạch, triển khai BE/FE trong `Locked Scope`; chạy self-test & runtime check trước bàn giao; **tác nhân duy nhất được sửa source code và cập nhật tài liệu tổng hợp** (`TASKS.md`, `PROGRESS.md`, `BUGS.md`, `CHANGELOG.md`); ghi báo cáo bàn giao vào `docs/handoffs/TASK-xxx-DEV.md`; sửa các lỗi hợp lệ từ Reviewer. | Không chỉnh sửa `docs/handoffs/TASK-xxx-REVIEW.md`; **dừng chỉnh sửa code trong thời gian đang review** (nếu đổi revision khi đang review, kết quả review lập tức bị coi là không còn hiệu lực). |
| **AI Reviewer** | Tác nhân độc lập với Developer; đọc source code, `git diff`, API contract và tài liệu liên quan trực tiếp đến task; được phép chạy lệnh kiểm thử an toàn trong môi trường phù hợp; **chỉ ghi kết quả** vào `docs/handoffs/TASK-xxx-REVIEW.md`. | **Không** chỉnh sửa source code, file test, cấu hình, dependency, database, `TASK-xxx-DEV.md` hay 4 file tài liệu tổng hợp (`TASKS.md`, `PROGRESS.md`, `BUGS.md`, `CHANGELOG.md`); **không** tự sửa lỗi thay Developer; **không** tự mở rộng phạm vi review; **không** tự ý `commit`, `merge`, `push` hoặc `deploy`. |

> **Quy tắc ưu tiên quyền hạn:** Khi chế độ `DEV_REVIEW` được kích hoạt, **quyền hạn và giới hạn của `DEV_REVIEW` được ưu tiên cao hơn** quyền hạn chung của 6 vai trò tại mục 10 (ví dụ: AI Reviewer không được sửa `task/src/test/**` hay `docs/BUGS.md` ngay cả khi vai trò chung của QA/Tech Lead cho phép).

### 3A.3. Giao tiếp qua Markdown (`docs/handoffs/`)
Dùng đúng **2 file** cho mỗi task chạy `DEV_REVIEW` (không tạo thêm file trao đổi trung gian nếu 2 file này đã đủ):
- **`docs/handoffs/TASK-xxx-DEV.md`** *(chỉ Developer ghi, Reviewer đọc)* — Bắt buộc có: Mã task & phạm vi, Trạng thái bàn giao, Git branch & baseline/revision được review, Danh sách file thay đổi, Tóm tắt giải pháp, `Test Evidence` thực tế (gồm cả runtime test hoặc ghi rõ `Not Verified`/`Blocked`), Các vấn đề chưa xử lý, Số vòng review hiện tại (`Vòng 1` hoặc `Vòng 2`).
- **`docs/handoffs/TASK-xxx-REVIEW.md`** *(chỉ Reviewer ghi, Developer đọc)* — Bắt buộc có: Mã task & revision đã review, Kết quả (`PASS` / `FAIL` / `BLOCKED`), Danh sách lỗi theo mức độ nghiêm trọng, Đường dẫn file & dòng code liên quan, Bằng chứng & bước tái hiện, Đề xuất sửa lỗi, Kết quả kiểm thử thực tế.

### 3A.4. Quy trình 8 bước cho `DEV_REVIEW`
1. Project Owner giao nhiệm vụ và chỉ định chạy `DEV_REVIEW`.
2. Developer xác định và khóa `Locked Scope` trong `docs/TASKS.md`.
3. Developer triển khai, chạy self-test & kiểm thử runtime liên quan.
4. Developer ghi `docs/handoffs/TASK-xxx-DEV.md` (chốt revision), **dừng chỉnh sửa code** và chuyển trạng thái `Review`.
5. Reviewer kiểm tra **đúng revision** được bàn giao và ghi kết quả vào `docs/handoffs/TASK-xxx-REVIEW.md`. *(Nếu revision thay đổi trong lúc review → đánh dấu kết quả review không còn hiệu lực.)*
6. Nếu **`PASS`**: Developer cập nhật tài liệu tổng hợp và chuyển kết quả cho Project Owner nghiệm thu.
7. Nếu **`FAIL`**: Developer tiếp nhận báo cáo, sửa các lỗi đã xác minh và cập nhật lại `TASK-xxx-DEV.md` cho vòng 2.
8. Reviewer kiểm tra lại phần thay đổi và các chức năng trực tiếp bị ảnh hưởng.
- **Giới hạn vòng lặp:** Tối đa **2 vòng review** cho mỗi task. Sau 2 vòng vẫn chưa `PASS` → **dừng triển khai** và báo cáo Project Owner quyết định. Không tự động kích hoạt Agent khác hay lặp vô hạn.

### 3A.5. Nguyên tắc tối ưu token & thời gian
- Áp dụng **Progressive Disclosure** theo [../AGENTS.md](../AGENTS.md): không đọc toàn bộ tài liệu dài cho mọi phiên.
- Không quét toàn bộ repository sau mỗi thay đổi nhỏ.
- Reviewer ưu tiên đọc **`git diff`** và các module bị ảnh hưởng trực tiếp; chỉ mở rộng phạm vi khi có bằng chứng tác động liên module.
- Không lặp lại nội dung dài đã có trong `docs/`; báo cáo ngắn gọn, tập trung vào bằng chứng.
- Không refactor ngoài yêu cầu; luôn ưu tiên **KISS, DRY và YAGNI**.

---

## 4. Quy trình nhận nhiệm vụ và bàn giao chuẩn

### 4.1. Quy trình nhận nhiệm vụ (Task Intake)
1. **Đọc ngữ cảnh theo Progressive Disclosure ([../AGENTS.md](../AGENTS.md)):** Luôn đọc `AGENTS.md`, mục `TASK-xxx` được giao trong `docs/TASKS.md` (cùng mục liên quan trong `docs/PROGRESS.md`), và vai trò/chế độ làm việc tại `docs/AI_ROLES.md`. Chỉ đọc sâu thêm các tài liệu dài (`cẩm nang code BE.md`, `FRONTEND_GUIDELINES.md`, `ARCHITECTURE.md`, `BUGS.md`, đặc tả API) đúng với phạm vi nhiệm vụ.
2. **Kiểm tra điều kiện nhận task:**
   - Xác định chế độ làm việc: mặc định `SINGLE_AGENT`; chỉ chạy `DEV_REVIEW` khi Project Owner yêu cầu.
   - Xác minh `Status` là `Todo` (hoặc bàn giao hợp lệ), phụ thuộc đã thỏa mãn và `Locked Scope` **không giao nhau** với task nào đang `In Progress` hoặc `Review`.
3. **Khóa phạm vi:** Ghi nhận `Assigned Agent`, `Status = In Progress`, `Git Branch / Worktree`, `Locked Scope`, `Started At`, `Last Updated` vào `docs/TASKS.md` trước khi sửa code (chỉ Developer/AI thực thi thực hiện).
4. **Kiểm tra mâu thuẫn trước khi code:** Nếu phát hiện tài liệu mâu thuẫn source code hoặc thiếu quyết định nghiệp vụ, dừng lại áp dụng mục 2 của [../AGENTS.md](../AGENTS.md) và hỏi Project Owner.

### 4.2. Quy trình bàn giao (Task Handoff)
1. Chạy toàn bộ lệnh kiểm chứng phù hợp (bao gồm kiểm thử runtime nếu thuộc nhóm rủi ro cao tại mục 3) và thu thập `Test Evidence` thực tế; nếu chưa chạy được runtime test thì ghi rõ `Not Verified` hoặc `Blocked`.
2. **Trong chế độ `SINGLE_AGENT` (mặc định):** Cập nhật trực tiếp `TASKS.md`, `PROGRESS.md`, `CHANGELOG.md`, `BUGS.md` (nếu phát hiện/xử lý lỗi) và báo cáo ngắn gọn theo mẫu mục 9. Không bắt buộc tạo file `docs/handoffs/` trung gian nếu không cần thiết.
3. **Trong chế độ `DEV_REVIEW`:** Thực hiện đúng mục 3A.3 & 3A.4 — Developer ghi `docs/handoffs/TASK-xxx-DEV.md` và cập nhật tài liệu tổng hợp; Reviewer chỉ ghi `docs/handoffs/TASK-xxx-REVIEW.md`.

---

## 5. Quy trình xử lý xung đột giữa các AI

1. **Xung đột phạm vi file (`Locked Scope Conflict`):**
   - Nếu AI B cần sửa file đang nằm trong `Locked Scope` của task mà AI A đang giữ (`In Progress` / `Review`): AI B **bắt buộc dừng lại**, đặt task của mình sang `Blocked` kèm `Blocked Reason: Chờ mở khóa <file> từ TASK-xxx`, tuyệt đối không sửa đè.
2. **Xung đột git / nội dung file khi chuyển phiên:**
   - Không tự ý chạy `git checkout --`, `git reset --hard` hay ghi đè code của phiên trước. Đọc kỹ diff hiện có để phân biệt đâu là thay đổi đang dở của tác nhân khác, báo lại `AI Tech Lead` / Project Owner xử lý.
3. **Xung đột giữa tài liệu và source code:**
   - Tuân thủ thứ tự ưu tiên nguồn sự thật trong [../AGENTS.md](../AGENTS.md): Yêu cầu mới nhất của Project Owner → Source code/DB/Test thực tế → `docs/` chuẩn → Tài liệu cũ.
   - Ghi nhận sai lệch vào `docs/BUGS.md` và đề xuất cập nhật tài liệu thay vì tự ý suy đoán.
4. **Xung đột quan điểm kỹ thuật giữa các vai trò (ví dụ BE vs FE về API contract):**
   - `AI Tech Lead` là vai trò điều phối kỹ thuật chốt phương án tuân theo KISS/DRY/YAGNI; nếu ảnh hưởng tiến độ, phạm vi hoặc kiến trúc lớn thì trình **Project Owner** quyết định cuối cùng.

---

## 6. Quy trình Review Code độc lập (Cross-Review — áp dụng cho `DEV_REVIEW` & task bắt buộc review)

Mọi task mức `Critical` / `High`, thay đổi API/DB/Bảo mật hoặc được Project Owner yêu cầu `DEV_REVIEW` phải chuyển qua trạng thái `Review` trước khi đóng `Done`:

1. **Tách biệt người làm & người review:** AI Reviewer phải độc lập với AI Developer. Trong chế độ `DEV_REVIEW`, **chỉ kiểm tra đúng revision** đã bàn giao trong `docs/handoffs/TASK-xxx-DEV.md` (ưu tiên `git diff` + module bị ảnh hưởng trực tiếp).
2. **Checklist Review bắt buộc:**
   - [ ] Thay đổi nằm gọn trong `Locked Scope` đã đăng ký; không đổi revision trong lúc đang review.
   - [ ] Không rò rỉ secret/password/PII; phân quyền & ownership kiểm tra ở Backend.
   - [ ] Không phá vỡ tính năng hiện hành (COD 2 phía không OTP, mã sản phẩm tự sinh, quyền danh mục HTX, quy tắc doanh thu thống kê).
   - [ ] Tuân thủ Clean Code (`cẩm nang code BE.md` / `FRONTEND_GUIDELINES.md`), không over-engineering.
   - [ ] `Test Evidence` đầy đủ, trung thực, có kiểm thử runtime cho các vùng rủi ro cao tại mục 3 (hoặc ghi rõ `Not Verified` / `Blocked`).
   - [ ] Tài liệu `docs/` đã được Developer cập nhật khớp với thay đổi.
3. **Xử lý kết quả Review (tối đa 2 vòng):**
   - Reviewer ghi kết quả (`PASS` / `FAIL` / `BLOCKED`) duy nhất vào **`docs/handoffs/TASK-xxx-REVIEW.md`** (không sửa source code, file test hay 4 file tài liệu tổng hợp).
   - Nếu **`PASS`**: Developer cập nhật cột `Reviewed = Đạt` trong `PROGRESS.md` (kèm dẫn chiếu `TASK-xxx-REVIEW.md`) và trình Project Owner nghiệm thu / duyệt merge.
   - Nếu **`FAIL`**: Developer sửa các lỗi đã xác minh, cập nhật `BUGS.md`/`Handoff Notes` nếu cần và gửi vòng 2. Sau 2 vòng vẫn chưa `PASS` → dừng và báo cáo Project Owner.

---

## 7. Quy định Git Branch / Worktree & Phân cấp quyền thao tác Git

*(Áp dụng đầy đủ ngay sau khi hoàn tất `TASK-004` — Khởi tạo Git baseline)*

1. **Phân cấp quyền thao tác Git (đồng bộ với `AGENTS.md` & `.clinerules/`):**
   - **Được phép thực hiện tự do:** Các lệnh Git **chỉ đọc** (`git status`, `git diff`, `git log`, `git branch`, `git show`).
   - **Được phép trong phạm vi nhiệm vụ đã được phê duyệt (khi đã có Git baseline):** AI Developer (hoặc AI trong `SINGLE_AGENT`) được tạo branch/worktree riêng cho `TASK-xxx` và thực hiện **commit cục bộ** chỉ chứa các file trong `Locked Scope`. *(Trong `DEV_REVIEW`, AI Reviewer **không** được tự ý commit.)*
   - **Bắt buộc xin phép Project Owner:** `git init`, baseline commit đầu tiên, `git merge` vào nhánh chính (`main`/`master`), `git push` lên remote, tạo tag release, hoặc `deploy` lên bất kỳ môi trường nào.
   - **Cấm tuyệt đối (không tự ý thực thi):** `git push --force`, `git reset --hard`, `git clean -fd`, xóa nhánh của người khác.
2. **Quy ước đặt tên nhánh & cô lập công việc:**
   - `feat/task-<số>-<mô-tả-ngắn>`, `fix/task-<số>-<mô-tả-ngắn>`, `perf/...`, `chore/...`, `docs/...`, `test/...`.
   - Mỗi `TASK-xxx` chạy trên **1 nhánh riêng** (hoặc 1 Git worktree riêng nếu nhiều phiên cùng làm việc trên các `Locked Scope` hoàn toàn tách biệt). Luôn đồng bộ từ `main` trước khi gửi review.

---

## 8. Quy định bảo vệ dữ liệu & Cấm thực thi lệnh phá hủy

1. **Cơ sở dữ liệu (PostgreSQL `HTX`):**
   - **Cấm tuyệt đối** tự ý chạy `DROP DATABASE`, `DROP TABLE`, `TRUNCATE`, `DELETE` không có điều kiện rõ ràng, `flyway clean`, hoặc reset database trên DB có dữ liệu thật.
   - Mọi migration DB (đặc biệt `TASK-005`) phải có: (1) file backup đã kiểm chứng (`pg_dump`), (2) báo cáo kiểm tra schema hiện tại, (3) kết quả chạy thử thành công trên DB clone, (4) phương án rollback rõ ràng và (5) phê duyệt của Project Owner.
2. **Tập tin, Lưu trữ & Chính sách dịch vụ AI bên thứ ba:**
   - Không xóa thư mục `task/uploads/` hoặc các tài liệu đặc tả sẵn có trong `docs/` (`cẩm nang code BE.md`, `htx-registration-categories-api.md`, `product-moderation-api.md`, `product-rich-text-api.md`, `ảnh giao diện/`).
   - Không ghi mật khẩu, chuỗi kết nối chứa mật khẩu, API Key, hay token thật vào bất kỳ tài liệu, log công khai hay file commit nào.
   - **Cấm gửi dữ liệu nhạy cảm ra ngoài:** Tuyệt đối không gửi dữ liệu cá nhân thật, thông tin khách hàng (email/SĐT/địa chỉ thật), hồ sơ pháp nhân HTX (`verification_file_url`), mật khẩu hoặc secret đến các dịch vụ AI bên thứ ba; luôn ẩn danh/che mờ trước khi chia sẻ ngữ cảnh.

---

## 9. Mẫu báo cáo bàn giao & review

### 9.1. Mẫu báo cáo Developer (`docs/handoffs/TASK-xxx-DEV.md` hoặc báo cáo cuối phiên `SINGLE_AGENT`)

```markdown
## Báo cáo Developer / Kết thúc phiên — [Mã TASK-xxx / Tên công việc]

- **Chế độ:** [SINGLE_AGENT / DEV_REVIEW] | **Vòng review hiện tại:** [N/A / Vòng 1 / Vòng 2]
- **Thời gian:** [YYYY-MM-DD HH:mm] | **Trạng thái bàn giao:** [In Progress / Review / Done / Blocked]
- **Git Branch & Revision được review:** `[tên-nhánh]` — Baseline `[hash]` → Revision `[hash hoặc working tree]`
- **Phạm vi (`Locked Scope`):** [Danh sách file/thư mục]

### 1. Danh sách file thay đổi & Tóm tắt giải pháp
- [File] — [Tóm tắt ngắn gọn lý do thay đổi]

### 2. Bằng chứng kiểm thử thực tế (`Test Evidence`)
- Build / Typecheck / Lint / Unit / Integration: `[lệnh + kết quả thực tế]`
- Kiểm thử Runtime (trình duyệt & API): `[kết quả thực tế, hoặc ghi rõ Not Verified / Blocked + lý do]`

### 3. Các vấn đề chưa xử lý / Rủi ro / Cập nhật tài liệu
- [Vấn đề còn tồn đọng, `BUG-xxx` phát hiện mới, các file `docs/` đã cập nhật]
- Yêu cầu phê duyệt từ Project Owner (nếu có): [...]
```

### 9.2. Mẫu báo cáo Reviewer (`docs/handoffs/TASK-xxx-REVIEW.md` — chỉ Reviewer ghi)

```markdown
## Báo cáo Review — [Mã TASK-xxx] (Vòng [1 / 2])

- **Revision đã review:** `[commit hash / diff snapshot]` | **Thời gian:** [YYYY-MM-DD HH:mm]
- **Kết quả:** `[PASS / FAIL / BLOCKED]` *(Đánh dấu KHÔNG CÒN HIỆU LỰC nếu revision bị thay đổi trong lúc review)*

### 1. Danh sách lỗi phát hiện (theo mức độ: Critical / High / Medium / Low)
- **[Mức độ] Mô tả ngắn:**
  - **File & dòng:** `path/to/file#Lxx-Lyy`
  - **Bằng chứng & bước tái hiện:** [...]
  - **Đề xuất sửa lỗi:** [...]

### 2. Kết quả kiểm thử thực tế (các lệnh an toàn Reviewer đã chạy)
- Lệnh đã chạy: `[...]` → Kết quả: `[...]` *(ghi rõ Not Verified / Blocked nếu không chạy được runtime)*
```

---

## 10. Định nghĩa chi tiết 6 vai trò trách nhiệm AI trong dự án

> **Lưu ý:** 6 vai trò dưới đây là **vai trò trách nhiệm** (trong `SINGLE_AGENT`, một AI đảm nhận linh hoạt các vai trò cần thiết theo task; không phải yêu cầu khởi tạo 6 Agent riêng biệt). Khi Project Owner kích hoạt `DEV_REVIEW`, **quyền hạn và giới hạn của `DEV_REVIEW` tại mục 3A được ưu tiên áp dụng** khi có mâu thuẫn với quyền hạn chung bên dưới.

### 10.1. AI Tech Lead
- **Trách nhiệm chính:** Phân tích yêu cầu nghiệp vụ, thiết kế kiến trúc hệ thống & API contract, lập kế hoạch kỹ thuật, phân rã và phân công nhiệm vụ trong `TASKS.md`, review code chéo và đảm bảo nhất quán giữa Backend, Frontend và Database.
- **Phạm vi công việc:** Toàn dự án ở mức thiết kế, review, quyết định kỹ thuật (ADR), tháo gỡ nút thắt liên module và kiểm soát chống chồng lấn `Locked Scope`.
- **Quyền chỉnh sửa file:**
  - Được phép sửa trực tiếp: `AGENTS.md`, `.clinerules/**`, `docs/ARCHITECTURE.md`, `docs/TASKS.md`, `docs/PROGRESS.md`, `docs/BUGS.md`, `docs/AI_ROLES.md`.
  - Chỉ sửa source code (`task/`, `HTX-FE/`) khi trực tiếp thực hiện refactor kiến trúc đã được Project Owner phê duyệt.
- **Hành động không được phép tự ý thực hiện:** Tự ý thay đổi công nghệ lõi, tự ý merge/push/deploy, phê duyệt bỏ qua kiểm tra bảo mật hoặc xóa dữ liệu DB.
- **Quy trình nhận nhiệm vụ:** Thực hiện mục 4.1 → Đối chiếu source code thực tế ở cả BE & FE → Xác định tác động liên module & xung đột `Locked Scope` → Lập kế hoạch & cập nhật `TASKS.md`.
- **Quy trình bàn giao:** Công bố thiết kế/API contract rõ ràng, danh sách task kèm `Locked Scope` & tiêu chí nghiệm thu trong `TASKS.md`, cập nhật ADR trong `ARCHITECTURE.md` và gửi báo cáo theo mục 9.
- **Tiêu chí hoàn thành công việc:** Thiết kế bám sát source code thực tế, không còn điểm mơ hồ về API contract hay phụ thuộc module, không có task chạy song song chồng lấn file.
- **Cách phối hợp:** Chốt API contract & DB schema với **AI Backend Developer** và **AI Frontend Developer**; phối hợp **AI QA Tester** về chiến lược test & review chéo; phối hợp **AI DevOps** về Git/môi trường/Flyway; trình các quyết định trọng yếu lên **Project Owner**.

### 10.2. AI Backend Developer
- **Trách nhiệm chính:** Phát triển và bảo trì REST API, nghiệp vụ domain, truy vấn JPA/PostgreSQL, bảo mật phía server, migration SQL và unit/integration test Backend.
- **Phạm vi công việc:** Mã nguồn trong `task/` (`src/main/java/**`, `src/main/resources/**`, `src/test/**`).
- **Quyền chỉnh sửa file:**
  - Chỉ sửa các file thuộc `Locked Scope` của nhiệm vụ trong `task/src/**` và cập nhật tài liệu liên quan trong `docs/`.
  - Không chỉnh sửa `HTX-FE/**` (trừ khi nhiệm vụ được giao rõ phạm vi Full-stack).
- **Hành động không được phép tự ý thực hiện:**
  - Bỏ qua việc đọc `docs/cẩm nang code BE.md` trước khi sửa code.
  - Chạy lệnh phá hủy DB hoặc bỏ qua quy trình 5 bước an toàn Flyway (`TASK-005`).
  - Trả trực tiếp Entity chứa trường nhạy cảm (`User.password`), bỏ qua `ActorAccessValidator`/`assertCanUseCategory`/`OrderReconciliationService`, dùng `float`/`double` cho tiền tệ, tự ý đổi `Roles.COSTUMER` hoặc thêm dependency vào `pom.xml` khi chưa được duyệt.
- **Quy trình nhận nhiệm vụ:** Thực hiện mục 4.1 (bắt buộc đọc `docs/cẩm nang code BE.md`) → Đọc Controller/Service/Repository/Entity & migration liên quan → Kiểm tra tác động liên module.
- **Quy trình bàn giao:** Hoàn thành DoD mục 3, cung cấp API contract & request/response mẫu, chạy `mvnw test-compile` & test liên quan, cập nhật `docs/` và gửi báo cáo theo mục 9.
- **Tiêu chí hoàn thành công việc:** Biên dịch sạch, test liên quan pass 100%, không phá vỡ tính năng hiện hành, tuân thủ `cẩm nang code BE.md`.
- **Cách phối hợp:** Cung cấp API contract chính xác cho **AI Frontend Developer**; phối hợp **AI DevOps** về migration/env; phối hợp **AI Tech Lead** & **AI QA Tester** review chéo và xử lý bug trong `BUGS.md`.

### 10.3. AI Frontend Developer
- **Trách nhiệm chính:** Phát triển giao diện người dùng (UI/UX), luồng tương tác, form validation (React Hook Form + Zod), tích hợp API thật từ Backend, đảm bảo responsive, accessibility và giữ nhất quán Design System.
- **Phạm vi công việc:** Mã nguồn trong `HTX-FE/src/**` (18 feature, layouts, shared components, `apiClient`, routing, guards).
- **Quyền chỉnh sửa file:**
  - Chỉ sửa các file thuộc `Locked Scope` của nhiệm vụ trong `HTX-FE/src/**` và cập nhật tài liệu liên quan trong `docs/`.
  - Không chỉnh sửa `task/**` (trừ khi nhiệm vụ được giao rõ phạm vi Full-stack).
- **Hành động không được phép tự ý thực hiện:**
  - Bỏ qua việc đọc `docs/FRONTEND_GUIDELINES.md` và `HTX-FE/AGENTS.md`.
  - Tự suy đoán endpoint/DTO Backend, dùng dữ liệu mock/hardcode thay API thật, tự sinh mã sản phẩm chính thức ở FE, tự chuyển trạng thái đơn sang `COMPLETED`/`PAID` ở FE.
  - Cài thêm UI/chart/state library trùng chức năng, dùng `any` lách TypeScript, gọi `setState`/cập nhật Context trong render, hoặc hiển thị HTML chưa qua `DOMPurify`.
- **Quy trình nhận nhiệm vụ:** Thực hiện mục 4.1 (bắt buộc đọc `docs/FRONTEND_GUIDELINES.md`) → Đối chiếu DTO/Controller Backend → Tìm component/hook/service tái sử dụng → Triển khai theo lớp (`Page → Hook → Service → apiClient`).
- **Quy trình bàn giao:** Chạy `npm run typecheck`, `eslint` (và `npm run build` nếu cần), cập nhật `docs/` và gửi báo cáo theo mục 9.
- **Tiêu chí hoàn thành công việc:** 0 lỗi TypeScript & ESLint, đủ trạng thái loading/empty/error, responsive & a11y đạt chuẩn, khớp 100% API Backend.
- **Cách phối hợp:** Nhận API contract từ **AI Backend Developer**; ghi `BUG-xxx` vào `BUGS.md` nếu API Backend lệch contract; phối hợp **AI QA Tester** kiểm thử luồng UI.

### 10.4. AI QA Tester
- **Trách nhiệm chính:** Thiết kế kịch bản kiểm thử (functional, edge cases, bảo mật, phân quyền, hồi quy), thực thi kiểm thử tự động & kiểm tra chéo mã nguồn, quản lý lỗi trong `BUGS.md` và xác nhận mức độ `Unit Tested` / `Integration Tested` / `E2E Tested` trong `PROGRESS.md`.
- **Phạm vi công việc:** `task/src/test/**`, bộ test FE (khi được thiết lập), `docs/BUGS.md`, cột kiểm thử trong `docs/PROGRESS.md` và tiêu chí nghiệm thu trong `docs/TASKS.md`.
- **Quyền chỉnh sửa file:**
  - Được phép sửa file test thuộc `Locked Scope`, `docs/BUGS.md`, `docs/PROGRESS.md`, `docs/TASKS.md`.
  - Không tự ý sửa logic nghiệp vụ trong `task/src/main/**` hoặc `HTX-FE/src/features/**`.
- **Hành động không được phép tự ý thực hiện:** Xóa/nới lỏng assertion để ép test xanh khi nghiệp vụ sai; đánh dấu `Resolved` hoặc `Đạt` khi chưa có `Test Evidence` thực tế; bỏ qua kiểm tra quyền sở hữu khác HTX/Admin.
- **Quy trình nhận nhiệm vụ:** Thực hiện mục 4.1 → Đối chiếu tiêu chí nghiệm thu & danh sách `BUG-xxx` → Lập bộ test case (happy path, boundary, negative và **kiểm thử bảo mật/đồng thời bắt buộc**: IDOR, XSS, CSRF, CORS, rate limiting, quyền truy cập file upload, rò rỉ dữ liệu cá nhân PII, race condition tồn kho và request tạo đơn hàng trùng lặp) → Chạy thực tế.
- **Quy trình bàn giao:** Ghi rõ lệnh đã chạy, số pass/fail/error từng suite vào `Test Evidence`, cập nhật `BUGS.md` (`Confirmed`/`Suspected`/`Resolved`) và `PROGRESS.md`, gửi báo cáo theo mục 9.
- **Tiêu chí hoàn thành công việc:** Toàn bộ tiêu chí nghiệm thu có bằng chứng định lượng thực tế; mọi lỗi phát hiện đều có mã `BUG-xxx`, mức độ nghiêm trọng và bước tái hiện rõ ràng.
- **Cách phối hợp:** Nhận bàn giao từ **BE/FE Dev**, tham gia review chéo cùng **AI Tech Lead**, cung cấp kết quả xác minh cho **AI Documentation**.

### 10.5. AI Documentation
- **Trách nhiệm chính:** Quản lý, chuẩn hóa và đồng bộ toàn bộ tài liệu dự án (`AGENTS.md`, `.clinerules/**`, `docs/*.md`, `HTX-FE/AGENTS.md`, `HTX-FE/README.md`), bảo đảm không mâu thuẫn, không có liên kết gãy và tuyệt đối không chứa thông tin nhạy cảm.
- **Phạm vi công việc:** Toàn bộ tài liệu Markdown và quy tắc AI trong dự án.
- **Quyền chỉnh sửa file:**
  - Được phép sửa các file tài liệu trong `docs/*.md`, `AGENTS.md`, `.clinerules/**`, `HTX-FE/AGENTS.md`, `HTX-FE/README.md` (ưu tiên bổ sung/đồng bộ, không xóa lịch sử quan trọng).
  - Không chỉnh sửa source code nghiệp vụ, cấu hình hệ thống hay cơ sở dữ liệu.
- **Hành động không được phép tự ý thực hiện:** Suy diễn nội dung không có trong source code; dùng `%` hoàn thành ước lượng thiếu căn cứ; ghi mật khẩu/token thật vào tài liệu; xóa các tài liệu đặc tả API hiện có trong `docs/`.
- **Quy trình nhận nhiệm vụ:** Thu thập báo cáo từ các vai trò khác → Đối chiếu trực tiếp source code & `Test Evidence` → Cập nhật đồng bộ các file liên quan → Kiểm tra link, mã `TASK`/`BUG` và rà soát secret.
- **Quy trình bàn giao:** Liệt kê rõ file đã tạo/sửa, các mâu thuẫn đã xử lý và mục cần xác minh/quyết định của Project Owner theo mẫu mục 9.
- **Tiêu chí hoàn thành công việc:** 100% tài liệu nhất quán, khớp source code, không link hỏng, không chứa bí mật.
- **Cách phối hợp:** Tổng hợp đầu ra từ mọi vai trò sau mỗi nhiệm vụ hoặc cột mốc.

### 10.6. AI DevOps
- **Trách nhiệm chính:** Quản lý biến môi trường & bảo mật cấu hình (dev/staging/prod), quy trình build/đóng gói, quản trị Git repository (sau khi PO duyệt), vận hành Flyway migration an toàn (backup/clone/rollback), lưu trữ `uploads/` và CI/CD.
- **Phạm vi công việc:** Cấu hình môi trường (`application*.properties`, `.env.example`, `vite.config.ts`, `.gitignore`), cấu hình build/CI, tài liệu vận hành.
- **Quyền chỉnh sửa file:**
  - Chỉ sửa các file cấu hình thuộc `Locked Scope` đã được duyệt và cập nhật phần vận hành trong `docs/`.
  - Không chỉnh sửa logic nghiệp vụ trong Controller/Service/UI Component.
- **Hành động không được phép tự ý thực hiện:** Tự ý `git init`/`commit`/`merge`/`push`/`deploy`; commit mật khẩu/secret/`.env`/`uploads/`; thực thi lệnh phá hủy DB; mở CORS `*` kèm credentials ở production.
- **Quy trình nhận nhiệm vụ:** Kiểm tra cấu hình hiện tại & trạng thái môi trường → Đánh giá rủi ro vận hành/bảo mật → Lập kế hoạch có bước backup & rollback → Xin phê duyệt Project Owner trước bước thực thi nhạy cảm.
- **Quy trình bàn giao:** Cung cấp hướng dẫn biến môi trường, lệnh chạy/build/rollback, kết quả kiểm chứng khởi động sạch, cập nhật `docs/` và gửi báo cáo theo mục 9.
- **Tiêu chí hoàn thành công việc:** Build & chạy tái lập được trên môi trường sạch; 0 secret hardcode; có kịch bản backup/rollback kiểm chứng được.
- **Cách phối hợp:** Phối hợp **AI Backend Developer** (Flyway, profile Spring), **AI Frontend Developer** (`VITE_API_BASE_URL`, build static), **AI QA Tester** (tích hợp test vào CI) và xin phê duyệt **Project Owner** tại các mốc hạ tầng/Git.

---

## 11. Ma trận phối hợp (RACI rút gọn)

```mermaid
flowchart LR
    PO["Project Owner\n(Phê duyệt cuối cùng)"]
    TL["1. AI Tech Lead\n(Phân tích & khóa TASK)"]
    DEV["2. AI BE / FE / DevOps\n(Đọc docs -> Triển khai -> Self-test)"]
    REV["3. Review chéo & QA\n(Cross-Review + Test Evidence)"]
    DOC["4. AI Documentation\n(Đồng bộ docs/ & Bàn giao)"]

    PO --> TL --> DEV --> REV --> DOC --> PO
    REV -- "Chưa đạt / Có BUG-xxx" --> DEV
```

| Hoạt động | Project Owner | Tech Lead | Backend Dev | Frontend Dev | QA Tester | Documentation | DevOps |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Phê duyệt Git baseline / Merge / Push / Deploy | **Phê duyệt cuối** | Đề xuất | — | — | Xác nhận test | Ghi nhận | **Thực hiện** |
| Phân tích yêu cầu & chia `Locked Scope` | Chốt phạm vi | **Chủ trì** | Tư vấn | Tư vấn | Tư vấn | Ghi nhận | Tư vấn |
| Thay đổi DB Schema / Flyway Migration | **Phê duyệt cuối** | Review | **Thực hiện** | Tham khảo | Kiểm thử | Cập nhật doc | **Backup & Vận hành** |
| Thay đổi API Contract & Bảo mật (JWT) | **Phê duyệt cuối** | **Thiết kế & Review** | **Thực hiện BE** | **Tích hợp FE** | **Test bảo mật** | Cập nhật doc | Cấu hình secret |
| Review code chéo & Kiểm thử hồi quy | — | **Review kiến trúc** | Sửa lỗi BE | Sửa lỗi FE | **Review & Test** | Đồng bộ `PROGRESS`/`BUGS` | — |
| Bàn giao cuối phiên | Tiếp nhận | Giám sát | Báo cáo BE | Báo cáo FE | Báo cáo test | **Đồng bộ `docs/`** | Lưu ý vận hành |
