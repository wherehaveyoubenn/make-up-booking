# Amee Bookings

## Luồng giao ca

Thợ 1 giao ca cho Thợ 2 với trạng thái Chờ xác nhận. Thợ 2 bấm Xác nhận rồi chọn Hoàn thành, Hủy hoặc Khách boom. Thợ 1 có thể hủy ca đang chờ hoặc đã xác nhận. Hủy và Boom cùng dùng trạng thái cancelled, phân biệt bằng cancel_kind. Thay đổi trạng thái không yêu cầu đặt lại giờ cho ca đã có.

## Bản đang vận hành

Dự án Supabase đang dùng đủ năm migration, supabase/server-push.sql và hàm supabase/notify-server.ts với xác minh JWT bật. Hàm gửi thông báo trong database dùng JWT anon từ Vault cùng khóa notify_secret. Không chạy lại bộ cài mới trên dự án này. Chỉ phát hành thư mục web đã build với khóa công khai. Dữ liệu CSV, bản mẫu chứa lịch sử và tệp riêng nằm ngoài Git.

Để chạy npm test và npm run mobile, cần tạo local/history.json và local/import.sql từ CSV gốc bằng node import.mjs /path/to/file.csv. Các bài thử thống kê dùng dữ liệu lịch sử gốc. Cài trình duyệt bằng npx playwright install chromium webkit trước khi thử.

Để thử hai iPhone bằng tài khoản riêng, dùng [hướng dẫn thử trên iPhone](IPHONE.md). Không chạy lại các bước cài đặt database bên dưới nếu đã dùng install-private.sql.

## Mở thử trên Mac

Mở Amee Bookings.html bằng Safari hoặc Chrome. Bản mẫu dùng giờ Việt Nam trên thiết bị. Lịch mặc định theo người đăng nhập. Chọn ngày bất kỳ trên lịch tháng để xem lại ca. Chỉ tạo lịch trong tương lai. Số ca dưới chấm màu là tổng theo bộ lọc, không tính ca hủy và giờ nghỉ. Đổi màu ở Cài đặt → Màu chấm của tôi. Lịch sử hiển thị 5 lịch mỗi trang. Chưa làm gồm chờ xác nhận và đã nhận. Hủy/Boom gồm ca đã hủy và ca được đánh dấu Khách boom. Chọn Thợ 2 để xem dữ liệu CSV. Nút + dành cho Thợ 1. Báo lỗi trong bản mẫu chỉ lưu trên máy. Bản kết nối Supabase lưu báo lỗi cho quản trị viên và có hộp thông báo riêng. Bấm T1 ở góc phải để đổi vai. Bấm Lịch sử rồi chọn tháng. Các ca ghi Mẫu chỉ để so lịch và không vào thống kê. Có thể đặt lại ở menu T1. Bản mẫu dùng localStorage, không cần mạng, không bảo mật và không đồng bộ. Chỉ dùng dữ liệu thử. Không đưa bản mẫu hoặc thư mục local lên hosting.

## Dữ liệu

File CSV được chuyển thành local/history.json và local/import.sql. File SQL dùng để nạp sau khi đã có đúng một lead và một artist hoạt động. source_id chống nhập lặp cho cùng bộ dữ liệu. Không dùng để gộp file mới có ID trùng. Ca scheduled được ánh xạ thành pending, ngày nghỉ và giờ nghỉ có entry_type riêng. Dữ liệu cũ giữ nguyên kể cả khi giờ giao nhau. Cờ full_day được giữ làm ghi chú. Dòng 122 có 0 khách. File không ghi tên hay số liên hệ. Chỉ đếm completed. Tháng 11/2026 có 55 ca, 55 khách. Tháng 12/2026 có 46 ca, 48 khách. Tháng 1/2027 chưa có ca hoàn thành.

## Đưa bản dùng chung lên mạng

1. Tạo dự án Supabase riêng. Tắt Allow new users to sign up, anonymous sign-ins và mọi nhà cung cấp ngoài email. Cấu hình mật khẩu tối thiểu 14 ký tự, chữ hoa, chữ thường, số, ký hiệu. Thiết lập Site URL theo tên miền HTTPS gốc, thêm đường dẫn /?welcome=1 vào Redirect URLs. File config.toml là cấu hình phát triển, cần kiểm tra lại các mục Auth trên dự án từ xa.
2. Bật Vault, pg_net và pg_cron. Trong Vault tạo contact_key ngẫu nhiên mạnh và sao lưu an toàn, project_url dạng https://PROJECT.supabase.co không có dấu / cuối, notify_secret ngẫu nhiên riêng. Có thể dùng openssl rand -hex 32 riêng cho từng bí mật. Không đổi contact_key nếu chưa mã hóa lại dữ liệu. Chạy năm file migrations theo thứ tự trong SQL Editor trên dự án mới, với cron dùng UTC. Khóa AES và dữ liệu được quản lý trong cùng dự án, người có quyền quản trị DB vẫn có thể truy cập.
3. Cách đơn giản cho hai người không cần SMTP riêng là tạo sẵn hai người bằng Authentication → Users → Add user với mật khẩu mạnh riêng, xác nhận email sau khi kiểm tra chủ sở hữu. Thay UUID dưới đây bằng ID của từng người rồi chạy trong SQL Editor.

~~~sql
insert into public.profiles(id, display_name, role) values
('UUID_1','Thợ 1','lead'),('UUID_2','Thợ 2','artist');
~~~

4. Chạy local/import.sql một lần. Đối chiếu số liệu bằng tài khoản đăng nhập. Không nhập các ca mẫu. Nếu muốn mời trực tiếp qua email trong app, cấu hình [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) cho địa chỉ ngoài tổ chức. Giới hạn năm hồ sơ bao gồm cả tài khoản bị khóa.
5. Tạo cặp khóa với npx web-push generate-vapid-keys. Trong Edge Function Secrets đặt APP_ORIGIN là URL HTTPS gốc không có dấu / cuối, VAPID_SUBJECT dạng mailto:diachi@example.com, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY và NOTIFY_SECRET trùng notify_secret trong Vault. Tùy chọn TELEGRAM_TOKEN và TELEGRAM_CHATS là chuỗi JSON ánh xạ UUID của từng thợ sang chat ID riêng đã xác minh sau khi họ mở bot và gửi /start. Xóa ánh xạ khi thay đổi người dùng.
6. Cài Node 22 trở lên và Supabase CLI, đăng nhập CLI rồi triển khai.

~~~sh
npm ci
supabase link --project-ref PROJECT
supabase functions deploy invite --no-verify-jwt
supabase functions deploy notify --no-verify-jwt
SUPABASE_URL=https://PROJECT.supabase.co SUPABASE_PUBLISHABLE_KEY=PUBLIC_KEY VAPID_PUBLIC_KEY=PUBLIC_VAPID npm run build
~~~

Hai hàm tự kiểm tra quyền. invite xác thực người dùng qua getUser và yêu cầu lead, notify kiểm tra bí mật từ Vault. Không dùng service role, token bot hay khóa bí mật trong lệnh build. Chỉ đưa nội dung public/ sau khi build lên hosting tĩnh HTTPS ở đường dẫn gốc. Bản build thiếu cấu hình sẽ không cho đăng nhập. Kiểm tra hạn mức gói miễn phí của từng dịch vụ trước khi dùng thật.

7. Trên [iPhone iOS 16.4 trở lên](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) mở Safari → Chia sẻ → Thêm vào Màn hình chính. Mở từ biểu tượng, đăng nhập, bấm chuông và bật thông báo. Cần mạng để xem và sửa dữ liệu. Sau khi đăng xuất cần bật lại thông báo. Không nhập SĐT vào tên hay ghi chú. Chỉ nhập số ở trường riêng.
8. Trước khi chuyển hẳn, thử bằng hai máy với số giả. Giao ca, đổi giờ, nhận ca, ghi chú và hoàn thành. Kiểm tra quyền mở số, contact_reads và khóa tài khoản. Tạo ca ngày mai và chạy select public.tomorrow() trong SQL Editor khi sẵn sàng gửi tin thử tới các thợ có lịch. Cron chạy 13:00 UTC tương ứng 20:00 Việt Nam, bỏ qua người không có ca. Xem cron.job_run_details, net._http_response và nhật ký Edge khi có lỗi. Việc nhận phụ thuộc kết nối, quyền thông báo, chế độ tập trung và tình trạng dịch vụ. Chưa có hàng đợi thử lại khi dịch vụ lỗi. Giữ lịch cũ trong giai đoạn thử.

## Kiểm thử cục bộ

~~~sh
npm ci
npx playwright install chromium --only-shell
npm test
~~~

Chạy lại chuyển đổi bằng node import.mjs /path/to/file.csv nếu dùng đúng cấu trúc file ban đầu. dbtest.mjs dùng PGlite với Auth, Vault, HTTP giả lập và tạo snapshot thử nghiệm trong local. Không đưa snapshot thử nghiệm lên production. test.mjs kiểm tra bản mẫu bằng Chromium. Cần thử riêng trên thiết bị thật và Supabase thật trước khi sử dụng.

[Tài liệu Vault](https://supabase.com/docs/guides/database/vault) · [Hẹn giờ Edge Function](https://supabase.com/docs/guides/functions/schedule-functions)
