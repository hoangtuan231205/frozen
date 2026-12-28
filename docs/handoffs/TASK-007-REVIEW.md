# Báo cáo Review — TASK-007

- **Vòng** 1/2 · **Reviewer** Codex · **Developer** Antigravity · **Chế độ** `DEV_REVIEW`
- **Thời gian** 2026-12-16 14:34 UTC+07
- **Nhánh** `feat/task-007-password-reset`
- **Source baseline** `0d886b3` · **Commit cha** `42d8668b75d130bd0ab42eca97126efe21577958`
- **Frozen revision** `6e796cd10c8935de50a576afe2fbea1d6f1a614b`
- **Diff** `42d8668..6e796cd`, 36 file, +2.458/−170 dòng. Kiểm tra branch, HEAD, parent, log và `git diff --name-status` khớp bản bàn giao. Working tree không có thay đổi source, test hoặc cấu hình. File DEV là handoff cục bộ. Diff nằm trong Locked Scope của TASK-007. V11 giữ nguyên.
- **Kết quả** **FAIL**. Luồng hiện cho phép reset đối với tài khoản chưa có bằng chứng sở hữu email và để lộ trạng thái tồn tại của tài khoản khi SMTP lỗi. Hai lỗi vi phạm tiêu chí nghiệm thu, dù luồng thông thường và toàn bộ bộ kiểm thử tự động đã chạy đều đạt.

## Phạm vi đã review

OTP, SMTP, rate limit, DTO, lưu trữ và cleanup, khóa giao dịch, JWT và đăng ký/đăng nhập/đổi mật khẩu, matcher Spring Security, migration V12, trạng thái RAM và vòng đời route FE, chất lượng bằng chứng kiểm thử. Chỉ đọc các phụ thuộc trực tiếp, gồm kênh SSE để xác định phạm vi thu hồi phiên. Nguồn bàn giao: [Developer](./TASK-007-DEV.md) · [Locked Scope](../TASKS.md#task-007).

## Critical Findings

Chưa xác nhận phát hiện mức Critical.

## High Findings

### TASK007-H1 · High · Confirmed — Yêu cầu OTP phân biệt được tài khoản khi SMTP lỗi

- **Bằng chứng** `PasswordResetService.java:130–138,167–177` trả 200 sớm với email vắng mặt hoặc không đủ điều kiện. Nhánh đủ điều kiện đợi SMTP trong cùng giao dịch; lỗi SMTP ném `IllegalStateException`, được ánh xạ thành 409 ở `GlobalExceptionHandler.java:51–54`. `PasswordResetFlowIntegrationTest.java:100–123,432–446` chỉ so sánh nhóm có SMTP thành công và còn khẳng định 409 khi SMTP lỗi. Cả hai test hiện có đều pass độc lập trên H2 và PostgreSQL. SMTP đồng bộ cũng tạo chênh lệch đường xử lý khi relay khỏe; chưa đo mức phân biệt thời gian trong điều kiện triển khai.
- **Tác động** Phản hồi công khai có thể tiết lộ tài khoản nào đủ điều kiện khôi phục. Việc dùng cùng thông báo thành công và cùng quota không loại bỏ được chênh lệch HTTP hoặc độ trễ do SMTP.
- **Sửa tối thiểu và regression** Giữ status/body/headers giống nhau cho các nhóm hợp lệ về cú pháp trong cả tình huống relay lỗi. Đưa việc phân phối ra khỏi đường phản hồi, giữ nhất quán giữa phiên đã lưu và việc giao thư, và có telemetry nội bộ không chứa dữ liệu nhạy cảm. Bổ sung phép so sánh các nhóm dưới SMTP thành công, chậm và lỗi, gồm cooldown và 429.

### TASK007-H2 · High · Confirmed — Quyền khôi phục chưa gắn với email đã xác minh

- **Bằng chứng** `UserService.java:85–118,139–179` lưu email Customer/HTX sau kiểm tra cú pháp và trùng; không có bước xác minh email. `User.java:28–29,51–53` chỉ có email unique và cờ xác minh HTX. `PasswordResetService.java:130–138,222–227,300–307,363–365` không yêu cầu dấu xác minh email ở request, verify hoặc confirm. Đã kiểm tra bằng dữ liệu tổng hợp: tài khoản đăng ký qua API không có bước xác minh email vẫn nhận OTP và hoàn thành reset trên SMTP loopback.
- **Tác động** Chứng minh quyền truy cập hộp thư trong lúc reset chưa chứng minh tài khoản đã liên kết hợp lệ với hộp thư đó. Tài khoản cũ, đăng ký sai hoặc chưa từng xác minh có thể bị đặt lại mật khẩu dựa trên liên kết chưa được xác nhận. `isVerified` của HTX không thay thế được điều kiện này.
- **Sửa tối thiểu và regression** Project Owner cần chốt nguồn bằng chứng sở hữu email và chính sách tài khoản hiện hữu. Chặn phát hành và tiêu thụ thông tin khôi phục khi email hiện tại chưa có bằng chứng, với phản hồi công khai đồng nhất. Thêm ca cho Customer/HTX chưa xác minh, đã xác minh, và email thay đổi giữa các bước. Không bật tự phục vụ trong production cho tài khoản chưa đủ điều kiện.

## Medium Findings

### TASK007-M1 · Medium · Confirmed về thứ tự khóa · Runtime deadlock Not Verified

- **Bằng chứng** `PasswordResetService.java:135–147` khóa `User` rồi cập nhật các phiên đang hoạt động. Nhánh confirm khóa phiên trước tại dòng 288–290 rồi khóa `User` tại dòng 300–301. `PasswordResetRequestRepository.java:30–51` xác nhận truy vấn khóa và cập nhật. Hai transaction cùng tài khoản có thể chờ nhau với thứ tự ngược. Suite PostgreSQL đã chạy kiểm tra các cặp verify/verify, confirm/confirm và request/request. Chưa có ca chéo request/confirm.
- **Tác động và hướng sửa** PostgreSQL có thể hủy một yêu cầu, làm gián đoạn luồng hợp lệ. Dùng cùng thứ tự khóa cho mọi thao tác trên một tài khoản, sau đó đọc lại phiên dưới khóa. Bổ sung ca PostgreSQL đồng bộ hai thao tác khác loại và xác nhận kết quả nhất quán, không deadlock.

### TASK007-M2 · Medium · Confirmed — Bộ nhớ của rate limiter không có giới hạn vòng đời

- **Bằng chứng** `PasswordResetRateLimiter.java:75–88` tạo bucket email trước khi kiểm tra quota IP. `checkWindow` và `pruneOld` ở dòng 130–150 chỉ cắt timestamp của bucket được truy cập, không loại bỏ key. Đường vận hành không gọi `clearAll`; test gọi để dọn state. Việc giữ key trên yêu cầu bị từ chối là lỗi riêng với giới hạn vốn có của bộ đếm trong một JVM.
- **Tác động và hướng sửa** Mức dùng bộ nhớ có thể tiếp tục tăng dù các yêu cầu bị giới hạn. Từ chối theo IP trước khi cấp phát state email và dùng bộ chứa có TTL/dung lượng giới hạn, bảo toàn tính nguyên tử. Bổ sung test số bucket sau khi vượt quota và sau khi đồng hồ qua một cửa sổ. Chưa chạy stress test.

### TASK007-M3 · Medium · Confirmed về đường binding — Đăng ký có thể ghi metadata thu hồi phiên

- **Bằng chứng** `UserController.java:81–89` nhận entity `User` trực tiếp từ JSON. Hai trường mới ở `User.java:65–70,92–94` không bị loại khỏi input; callback chỉ mặc định hóa giá trị null. `UserService.java:85–118` lưu entity sau khi gán một số trường hệ thống, nhưng không đặt lại hai trường mới.
- **Tác động và hướng sửa** Dữ liệu đăng ký có thể làm sai version ban đầu và mốc đổi mật khẩu. Đây là dữ liệu hệ thống phục vụ kiểm tra phiên và audit. Giới hạn input bằng DTO hoặc đánh dấu hai trường là chỉ do server ghi và đặt giá trị ban đầu tại service. Thêm test binding xác nhận tài khoản mới luôn có version 0 và thời điểm đổi mật khẩu chưa được đặt. Chưa chạy ca HTTP bổ sung cho binding này.

### TASK007-M4 · Medium · Confirmed về vòng đời state — Rời route không luôn hủy phiên RAM

- **Bằng chứng** `AuthLayout.tsx:74–76` giữ provider qua các route con; `app/router.tsx:124–137` đặt login/forgot/reset dưới cùng layout. `ResetPasswordPage.tsx:47–59,91–95` chỉ dọn timer khi rời component và xóa phiên trong nút Hủy. `LoginPage.tsx:42–52` chỉ dọn thông báo. `ForgotPasswordPage.tsx:125–134` lưu phiên và điều hướng sau await, còn timeout tại `auth.service.ts:143–167` không được gắn với unmount. Trình duyệt đã xác nhận F5 xóa phiên. Back/Forward và phản hồi OTP tới trễ chưa chạy.
- **Tác động và hướng sửa** Điều hướng nội bộ có thể giữ phiên sau khi rời màn hình, hoặc phản hồi muộn có thể khôi phục luồng đã rời. Xóa state khi rời nhánh reset và hết hạn, hủy hoặc bỏ qua phản hồi khi unmount, giữ luồng chuyển từ verify sang reset. Thêm test Back/Forward, hủy khi đang xác thực và expiry.

## Low Findings

### TASK007-L1 · Low · Confirmed — Phân biệt claim JWT vắng mặt và claim null

- **Bằng chứng** `JwtService.java:102–108` coi `ver:null` như legacy version 0. Yêu cầu chỉ cho phép mặc định khi thiếu claim. JWT vẫn phải có chữ ký hợp lệ và filter vẫn so với version trong DB (`JwtAuthenticationFilter.java:50–63`).
- **Sửa và regression** Mặc định 0 khi claim vắng mặt, từ chối claim hiện diện nhưng null hoặc ngoài kiểu số nguyên hợp lệ. Thử chữ ký hợp lệ với fixture cho claim thiếu, null, sai kiểu và lệch version.

### TASK007-L2 · Low · Suspected — Lần đọc lại phiên login có thể dùng cùng persistence context

- **Bằng chứng** `UserService.java:274–287` gọi `findById` sau BCrypt trên cùng HTTP request. Spring Boot báo Open EntityManager in View đang bật trong lượt test. Một lần đọc theo ID có thể trả lại entity đã quản lý, nên chưa chứng minh được “đọc mới” version. JWT từ snapshot cũ vẫn bị filter từ chối sau khi version trong DB tăng. Không có bằng chứng JWT hợp lệ với version mới được phát từ mật khẩu cũ.
- **Sửa và regression** Dùng truy vấn scalar/version đọc từ DB hoặc xác định rõ hợp đồng cho phép trả token đã hết hiệu lực nếu reset đồng thời. Bổ sung test có hai giao dịch thật để phân biệt login bị từ chối và login trả token bị từ chối ngay.

## Test Evidence độc lập

| Phạm vi | Lệnh hoặc thao tác thực tế | Kết quả |
|---|---|---|
| BE trọng yếu · H2, SMTP mock | Maven 3.9.11 offline, `test -Dtest=PasswordResetFlowIntegrationTest,JwtServiceAndFilterTest,UserControllerSecurityTest,UserApiSecurityIntegrationTest`, JDK 25 và byte-buddy-agent 1.17.8 | Exit 0, **27/27 pass**, 0 fail/error/skip. |
| BE regression · H2 | Maven 3.9.11 offline, `test`, cùng JDK và javaagent | Exit 0, **111/111 pass**, 0 fail/error/skip. |
| V12 và concurrency · PostgreSQL 18.3 cô lập | Khởi tạo database thử từ snapshot chỉ có schema đã có sẵn, áp dụng V12 bằng `psql --single-transaction`, chạy `package -Dtest=PasswordResetFlowIntegrationTest` với datasource cô lập và Hibernate `validate` | Exit 0, **10/10 pass**, 0 fail/error/skip. Log xác nhận PostgreSQL dialect. Kiểm tra 5 lần sai được lưu, thu hồi phiên cũ, verify/confirm cùng loại chỉ có một thành công, cooldown đồng thời, mail mock lỗi và cleanup. |
| FE | `npm run typecheck`, `npm run lint`, `npm run build` | Exit 0 cả ba. Lint 0 lỗi, 5 cảnh báo Fast Refresh ngoài scope. Build có cảnh báo kích thước bundle. |
| API và SMTP qua loopback | JAR vừa build, PostgreSQL đã chạy V12, SMTP sink localhost chỉ nhận một hộp thư tổng hợp. Đăng ký fixture, đăng nhập, request–verify–confirm, đăng nhập lại và kiểm tra JWT cũ | Request/verify/confirm 200. Login mật khẩu cũ 400, login mật khẩu mới 200. JWT cũ trả 401 trên hồ sơ và khi xin stream token mới. Confirm không trả JWT. Sink nhận email thông báo sau commit. |
| Trình duyệt | Mở thẳng `/reset-password`, gửi OTP đến sink, xác thực qua UI và F5 | Mở thẳng hiển thị phiên không hợp lệ, OTP đúng mở form đặt lại, F5 quay về trạng thái không có phiên khôi phục. Bước lưu mật khẩu mới được kiểm chứng bằng API trên fixture. |

Đối chiếu code cũng xác nhận ba POST reset được mở công khai theo đường dẫn chính xác, giữ kiểm tra JWT/role của các namespace khác. OTP và reset token dùng `SecureRandom`, OTP định dạng 6 số, token tạo từ 32 byte. Mặc định OTP 300 giây, resend 60 giây, 5 lần xác thực sai, 5 lần gửi mỗi giờ/email, reset token 600 giây. OTP và token chỉ lưu HMAC, token được tiêu thụ cùng giao dịch tăng version. FE giữ token trong state RAM, không tìm thấy ghi vào storage/URL/console trong diff. V12 thêm cột mặc định và bảng/index mới dưới các tên độc lập với V11. Các phần đạt này không xóa các phát hiện trên.

## Not Verified

- Browser E2E bước xác nhận mật khẩu mới, Back/Forward, thao tác hủy khi đang gửi và lỗi 429/expiry qua UI. Hành vi reset và login sau reset đã chạy qua API.
- SMTP production, TLS thực tế, độ trễ trong nhiều điều kiện relay và các lỗi provider thật. Chỉ chạy SMTP loopback và mock lỗi.
- Deadlock giao dịch chéo và login đồng thời reset/change-password. PostgreSQL chỉ xác minh các cặp đồng thời đã nói ở trên.
- Thu hồi stream cũ trên trình duyệt sau khi reset. Trên API đã xác nhận JWT cũ không xin được stream token mới.
- Áp dụng V12 trên dữ liệu dev đang vận hành và kế hoạch rollout/rollback. Migration chỉ chạy trên bản sao schema cô lập.

## Out-of-scope Findings

- **TASK007-O1 · High · Confirmed bằng code, runtime Not Verified — SSE còn quyền từ phiên cũ.** `NotificationController.java:72–88` xác minh stream token riêng, `RealtimeTokenService.java:22,38–43,65–79` cho token hiệu lực tới **12 giờ** và không gắn `tokenVersion`. `RealtimeNotificationPublisher.java:54–64,81–97,194–217` dùng emitter không đặt thời hạn ở tầng ứng dụng và gửi nội dung thông báo theo user ID. Reset vô hiệu hóa JWT nhưng không thu hồi token SSE đã cấp hay đóng kết nối đang mở. Việc UI chuẩn tự đóng sau 401 không bảo vệ kết nối cũ ở server. Nếu mở rộng phạm vi, thêm version vào token và kiểm tra lúc subscribe, ngắt emitter theo phiên sau commit và đặt TTL. Regression cần xác minh token SSE cũ và stream mở trước reset đều bị thu hồi.
- **TASK007-O2 · Low · Confirmed về schema — Quy tắc email và mật khẩu hiện hữu còn lệch.** PostgreSQL snapshot có unique index trên `users.email` nguyên giá trị, trong khi login/reset tra cứu không phân biệt hoa thường; đăng ký hiện kiểm tra trùng ở service và trim, chưa có uniqueness theo khóa chuẩn hóa tại DB. Chưa xác minh dữ liệu dev có trùng khác hoa thường. FE đăng ký/đổi mật khẩu vẫn thiếu giới hạn 72 byte đồng nhất với reset; luồng reset dùng helper UTF-8/BCrypt. Rà soát dữ liệu và chuẩn hóa trên một kế hoạch được PO duyệt để giữ tương thích tài khoản legacy.

## Quyết định cần Project Owner phê duyệt

1. Chốt bằng chứng sở hữu email, xử lý tài khoản hiện hữu và cách tắt recovery cho tài khoản chưa đủ điều kiện trước khi triển khai production.
2. Xác định phạm vi thu hồi phiên có bao gồm SSE đang mở và stream token đã cấp. Nếu có, phê duyệt mở rộng cho `RealtimeTokenService`, `RealtimeNotificationPublisher`, `NotificationController` và regression test trực tiếp.
3. Giao Developer sửa các mục chặn trong phạm vi được duyệt, bổ sung bằng chứng runtime còn thiếu và bàn giao revision mới cho vòng 2/2. TASK-007 vẫn ở `Review`.


# TASK-007 — Review độc lập vòng 2/2

**Kết luận: FAIL.** Có lỗi bảo mật đã xác nhận trên source và một hồi quy đã quan sát trên trình duyệt Vite dev. TASK-007 tiếp tục ở trạng thái Review để Project Owner quyết định.

## Revision và Locked Scope

- Branch `feat/task-007-password-reset`. HEAD và revision được review `c5489d8da456ea2e671a803c3df7824400d781d6`. Parent và revision vòng 1 `6e796cd10c8935de50a576afe2fbea1d6f1a614b`.
- Diff vòng 2 gồm 45 file, +2.671/-459 dòng. Danh sách file khớp Locked Scope tại `docs/TASKS.md:216–236`, gồm Email Verification, V13, SSE invalidation và kiểm thử trực tiếp. V11/V12 giữ nguyên. Working tree trước review chỉ có hai handoff untracked như Developer đã báo.

## Đối chiếu phát hiện vòng 1

| ID | Trạng thái | Bằng chứng và giới hạn |
| --- | --- | --- |
| TASK007-H1 | **Partially Fixed** | `PasswordResetMailAsyncListener.java:56–112` xuất phát từ AFTER_COMMIT, chuyển SMTP sang executor và khi gửi lỗi chỉ thu hồi đúng ID/trạng thái bằng giao dịch riêng. Test request/mocked SMTP trên H2 và PostgreSQL bao phủ tài khoản đủ điều kiện, vắng mặt, chưa xác minh, LOCKED/DELETED và lỗi gửi, với phản hồi công khai chung. Khi executor từ chối, callback AFTER_COMMIT vẫn gọi thu hồi đồng bộ trên đường HTTP của nhánh đủ điều kiện. Không còn giữ khóa nghiệp vụ trong lúc SMTP chạy. Chưa đo độ phân biệt độ trễ, SMTP chậm/timeout, queue đầy hay rollback bằng runtime. Worker không kiểm tra phiên còn hiệu lực ngay trước khi gửi, nên SMTP bất đồng bộ có thể giao thư sai thứ tự. Test lỗi gửi hiện so sánh các tài khoản khác nhau, chưa xác minh OTP mới của cùng tài khoản khi tác vụ cũ thất bại. Các log lỗi listener dùng loại tác vụ và lớp lỗi, không có OTP/reset token trong đường log được đọc. |
| TASK007-H2 | **Partially Fixed** | `UserService.java:141–147,209–229,317–337` khởi tạo Customer/HTX mới cần xác minh, chặn login trước xác minh. `EmailVerificationService.java:162–184,271–351` kiểm tra tài khoản, email, mục đích, version và trạng thái phiên. Ba bước recovery trong `PasswordResetService.java` kiểm tra lại điều kiện email và luồng legacy dùng actor đã xác thực, mật khẩu hiện tại, OTP. Integration test bao phủ OTP khác mục đích và tài khoản chưa xác minh, còn runtime xác nhận Customer, HTX và legacy. Vẫn còn hai lỗi chặn R2-01/R2-02 bên dưới. Resend có cooldown, cleanup xóa phiên cũ. Không tìm thấy cơ chế thu hồi đăng ký dở để nhả email đã giữ ở bản ghi User. Với email chuẩn hóa trùng, recovery/xác minh chọn fail-closed. |
| TASK007-M1 | **Partially Fixed** | Các thao tác request/verify/confirm Password Reset và Email Verification có đường khóa User trước khi khóa hoặc cập nhật Session. Cleanup và revoke sau lỗi gửi cập nhật Session riêng. PostgreSQL 18.3 đã chạy verify/verify, confirm/confirm và request/confirm, không tái hiện deadlock. Bản test hiện thiếu assertion HTTP đồng thời request/request đã có ở vòng 1. Request/verify, verify hoặc reset đồng thời với email change, reset/changePassword và login/reset chưa được kiểm thử đồng thời. `UserService.java:261–300` sửa email và revoke phiên qua bulk update mà thiếu giao dịch bao quanh/khóa User. Không tìm thấy caller production của phương thức này. API profile hiện gọi `updateUserProfile` và không cho đổi email, nên không ghi nhận một lỗi runtime trên API này. |
| TASK007-M2 | **Partially Fixed** | `PasswordResetRateLimiter.java:170–191` áp quota IP trước cấp bucket email. Test `rateLimiterBoundsEmailBucketsOnIpFloodAndEvictsOnlyExpiredBuckets` pass. `PasswordResetRateLimiter.java:211–251,260–271` giới hạn riêng từng map, trong khi kiểm tra size và thêm key là hai thao tác riêng. Hai lần cấp key đồng thời có thể vượt trần của một map. Cleanup có thể gỡ bucket đang rỗng sau khi request giữ tham chiếu và trước khi request khóa bucket, làm lần ghi quota đó nằm ngoài map. Hai điều kiện cạnh tranh được xác nhận qua code, chưa đo dưới tải. Khi từng map hết dung lượng và chưa có key hết hạn, request hợp lệ cần key mới cũng bị từ chối. |
| TASK007-M3 | **Fixed** | `User.java:67–80` dùng READ_ONLY cho bốn trường bảo mật. Service tự khởi tạo metadata cho Customer/HTX và API profile dùng DTO riêng. Test HTTP `registrationBlocksMassAssignmentOfServerSecurityMetadata` cùng suite User API security pass trên cả H2 và PostgreSQL. |
| TASK007-M4 | **Partially Fixed** | `PasswordResetContext.tsx:25–32` giữ session trong RAM và xóa khi rời auth route hợp lệ. `ForgotPasswordPage.tsx:74–83,168–176` kiểm tra request còn hiệu lực trước khi set session. `ResetPasswordPage.tsx:51–72,90–129` abort, dọn session khi unmount, hết hạn hoặc hủy. Bản build preview vào được form sau OTP, F5 mất session, Hủy quay về login và mở lại route reset báo phiên không hợp lệ. Trong Vite dev, luồng hợp lệ hỏng ngay trước form (R2-04). Back/Forward đã thử sau F5, nhưng URL không đổi, nên chưa xác minh một vòng điều hướng lịch sử độc lập. Expiry thực tế, response muộn, 429 và submit mật khẩu trên UI chưa được xác minh. |
| TASK007-L1 | **Fixed** | `JwtService` chỉ mặc định version 0 khi claim `ver` vắng mặt. Fixture có chữ ký hợp lệ bao phủ null, string, boolean, số âm, phần thập phân và overflow. Cả hai lần chạy suite JWT pass 7/7. |
| TASK007-L2 | **Partially Fixed** | `UserService.java:329–337` giữ version snapshot dùng lúc kiểm tra mật khẩu, đối chiếu truy vấn scalar rồi phát JWT theo snapshot. Test `loginScalarTokenVersionQueryBypassesPersistenceContext` dùng giao dịch riêng và pass trên PostgreSQL. Chưa có ca hai giao dịch chạy đồng thời login với reset/changePassword. |
| TASK007-O1 | **Partially Fixed** | `RealtimeTokenService` ký token bốn phần có version và TTL. Controller so version khi mở stream, publisher dùng AFTER_COMMIT để đóng emitter cũ. Test trên H2/PG bao phủ revoke JWT/SSE và reject token legacy. HTTP runtime xác nhận stream cũ đóng, token cũ trả 403 và token mới nhận `connected`. Còn lỗi cấp token theo version vừa đọc (R2-03) và map version không giới hạn (R2-05). Chưa xác minh rollback và TTL bằng đồng hồ thật, subscription/credential race đồng thời, event nghiệp vụ notification/chat/badge hay FE reconnect trên trình duyệt. |
| TASK007-O2 | **Deferred** | Backlog email/Bcrypt ở TASK-009 và TASK-010 (`docs/TASKS.md:193,270`). V13 giữ unique constraint email hiện hữu. Chưa rà soát dữ liệu dev thật, nên chưa xác minh có email legacy trùng khác hoa/thường hay không. |

## Phát hiện mới và hồi quy

| ID | Mức độ | Bằng chứng, tác động và điều kiện xử lý |
| --- | --- | --- |
| TASK007-R2-01 | **High · Confirmed qua source** | `UserService.java:141–147,209–229` lưu mật khẩu do bên khởi tạo đăng ký chọn. Endpoint xác minh đăng ký nhận email/OTP, sau đó chỉ đặt `emailVerifiedAt` và tắt cờ bắt buộc xác minh tại `EmailVerificationService.java:162–184,331–351`. `UserService.java:326–337` tiếp tục dùng hash đã lưu. Do đó việc chủ hộp thư hoàn tất OTP có thể mở tài khoản mà bên tạo đăng ký vẫn biết mật khẩu. Khoảng đời của phiên OTP cũng không giải phóng email đã giữ bởi tài khoản chưa hoàn tất. Cần ràng buộc proof với quy trình đăng ký và thiết lập thông tin xác thực do chủ email kiểm soát khi kích hoạt, đồng thời có chính sách thu hồi đăng ký dở. |
| TASK007-R2-02 | **Medium · Confirmed qua source** | `UserService.java:317–330` trả lỗi công khai riêng cho tài khoản cần xác minh trước bước so mật khẩu, trong khi lookup email vắng mặt trả lỗi đăng nhập chung. Đây là khác biệt nội dung, độc lập với việc endpoint recovery trả cùng HTTP 200. Chuyển phản hồi công khai về thông báo chung và giữ thông tin điều hướng xác minh trong ngữ cảnh đủ tin cậy. |
| TASK007-R2-03 | **High · Confirmed qua source** | `JwtAuthenticationFilter.java:50–63` kiểm tra version của JWT rồi chuyển actor ID. `NotificationController.java:74–81` phát token SSE theo version DB đọc tại thời điểm cấp, không gắn version từ JWT đã xác thực. Nếu giao dịch đổi mật khẩu commit giữa hai lần đọc, request đã được nhận theo phiên cũ có thể nhận token SSE mang version mới và qua bước kiểm tra stream. Test tuần tự revoke/reconnect pass nhưng chưa kiểm tra cửa sổ này. Cần giữ version của phiên xác thực xuyên suốt bước cấp token. |
| TASK007-R2-04 | **Medium · Confirmed trên trình duyệt Vite dev** | Đăng ký và xác minh Customer fixture, mở Quên mật khẩu, nhận SMTP loopback và gửi OTP hợp lệ. URL chuyển ngay sang `/reset-password` nhưng form bị thay bằng thông báo phiên không hợp lệ hoặc hết hạn. `main.tsx:13–15` dùng StrictMode, `ResetPasswordPage.tsx:51–59` xóa session trong effect cleanup khi React chạy vòng thiết lập/dọn dẹp kiểm tra ở dev. Preview bản build dùng cùng API đã hiển thị form và pass F5/Hủy. Cần giữ việc xóa phiên khi rời luồng thật mà không làm mất phiên lúc mount transition hợp lệ trong dev. |
| TASK007-R2-05 | **Medium · Confirmed qua source** | `RealtimeNotificationPublisher.java:49–50,111–138,309–315` giữ version tối thiểu theo user ID sau mỗi lần đổi/reset mật khẩu, kể cả user không còn emitter. Xóa emitter không thu hồi map entry. State tăng theo số tài khoản từng đổi thông tin xác thực trong vòng đời process. Cần giới hạn vòng đời state mà vẫn giữ bảo vệ subscribe/revoke đồng thời. Chưa đo mức sử dụng heap. |
| TASK007-R2-06 | **Medium · Confirmed qua schema và source** | V13 dòng 12 tạo FK `email_verification_sessions.user_id` với mặc định NO ACTION, còn `EmailVerificationSession.java:35` khai báo `ON DELETE CASCADE`. `UserController.java:174–180` có API xóa cho Admin, và `UserService.java:645–648` gọi `userRepository.delete` thực sự. User còn dòng verification session bị FK V13 giữ tham chiếu, nên hard delete có thể thất bại cho đến khi cleanup. H2 theo mapping và Hibernate validate không kiểm chứng referential action. V12 đã có chênh lệch tương tự cho password reset. Không chạy xóa dữ liệu để kiểm chứng đường HTTP. |

## Migration V13 trên PostgreSQL 18.3

| Kịch bản | Kết quả |
| --- | --- |
| Snapshot baseline chỉ gồm schema → V12 → V13 | Cả hai SQL chạy thành công trên database cô lập. Không có user. Hibernate `validate` pass trong suite PostgreSQL. |
| Clone database QA V12 có dữ liệu legacy → V13 | Toàn bộ 14 user fixture giữ nguyên số lượng. 0 user được tự gán `email_verified_at`, 0 user bị bật `email_verification_required`. JAR với Hibernate `validate` khởi động và thực thi luồng legacy. |
| Kiểm tra DDL và lưu trữ | `email_verified_at` mặc định NULL, `email_verification_required` mặc định false. Service đăng ký mới đặt true. Session lưu hash OTP, có FK và index theo mục đích/trạng thái, email/thời gian và cleanup. Test cleanup pass. Sai lệch hành vi FK khi xóa được ghi tại R2-06. |

## Test Evidence độc lập trên revision vòng 2

| Hạng mục | Kết quả quan sát |
| --- | --- |
| Backend full regression và package H2 | **PASS — 112/112**, 0 fail/error/skip, 20 lớp test Maven báo chạy. Dùng Java 25, Maven 3.9.11 và override Byte Buddy 1.17.8 cho JDK này. Log `task/target/task-007-r2-h2.log`. |
| PostgreSQL độc lập | **PASS — 28/28**, 0 fail/error/skip, gồm PasswordResetFlowIntegrationTest, JWT, UserControllerSecurityTest, UserApiSecurityIntegrationTest. PostgreSQL 18.3, Hibernate validate, mail mock. Log `task/target/task-007-r2-pg.log`. |
| Frontend typecheck, lint, build | **PASS**. Lint có 5 cảnh báo sẵn có ngoài diff, build cảnh báo chunk lớn. Vite dùng config loader runner kèm khai báo `__dirname` trong process để tương thích sandbox. Không sửa config. |
| SMTP loopback và Customer browser | **PASS cho đăng ký, nhận OTP và xác minh email**. Sau đó Forgot Password và xác thực OTP hoạt động với SMTP loopback. **FAIL trên Vite dev** ở bước hiển thị form reset (R2-04). Bản build preview hiển thị form, F5 xóa phiên và Hủy về login. |
| HTX runtime PostgreSQL và SMTP loopback | **PASS qua HTTP**. Đăng ký 200 và PENDING, login trước OTP 400 không có JWT, xác minh 200, sau OTP login 200 với role HTX và status PENDING. Chưa chạy qua UI HTX. |
| Legacy profile verification và reset qua HTTP | **PASS**. Legacy đăng nhập 200, request xác minh với JWT/mật khẩu hiện tại và confirm OTP qua SMTP loopback thành công. Recovery request/verify/confirm thành công. JWT cũ bị từ chối khi xin stream token và mật khẩu mới đăng nhập được. Chưa chạy màn Hồ sơ trên UI hoặc submit mật khẩu mới trong trình duyệt. |
| SSE runtime qua HTTP thật | **PASS cho vòng đời tuần tự**. Stream cũ nhận event `connected`, đóng sau reset commit, reconnect bằng token cũ trả 403. Login mới rồi cấp token mới nhận `connected`. Chưa nhận event nghiệp vụ, chat hoặc badge trên trình duyệt. |
| Giới hạn runtime | **Not Verified** với SMTP production, timing tương đương dưới tải, queue bão hòa/timeout/rollback, các ca tranh chấp PostgreSQL còn thiếu, browser submit/reset toàn trình, Back/Forward độc lập, expiry, 429, late response và SSE frontend reconnect. SMTP kiểm thử là sink loopback với fixture tổng hợp. Không sử dụng dữ liệu hoặc relay production. |

### Thay đổi độ bao phủ so với vòng 1

- Suite PasswordResetFlow giảm 10 xuống 9. JWT thêm một test validation claim, UserControllerSecurity thêm một test chống mass assignment. Các test mới và assertion mở rộng bao phủ xác minh email, SSE, cross request/confirm và truy vấn version scalar. Đây là thay đổi ròng +1.
- Test SMTP cũ kỳ vọng rollback và mã lỗi riêng được thay bằng test kỳ vọng phản hồi chung và revoke sau lỗi bất đồng bộ. Các test chuyên biệt về OTP mới thu hồi reset token cũ, account bị khóa hoặc đổi email giữa chừng và request/request đồng thời có kiểm tra header đã bị bỏ. Test limiter mới kiểm tra dung lượng/eviction trực tiếp. Các assertion đó cần được giữ hoặc thay bằng kiểm thử tương đương có bằng chứng trước nghiệm thu.

## Quyết định chuyển Project Owner

**FAIL tại `c5489d8da456ea2e671a803c3df7824400d781d6`.** R2-01 và R2-03 vi phạm tiêu chí an toàn tài khoản và thu hồi phiên. R2-02 vi phạm tiêu chí phản hồi công khai và R2-04 làm hỏng luồng reset trên dev. Giữ TASK-007 ở Review. Project Owner quyết định phương án xử lý và tiêu chí nghiệm thu cho phần bằng chứng còn thiếu. Đây là vòng 2/2 và đã kết thúc quy trình review độc lập.
