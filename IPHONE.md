# Amee Bookings · Thử trên hai iPhone

Bản HTML chạy trên máy là bản mẫu. Hai máy thật cần cùng một địa chỉ HTTPS và cùng một dự án Supabase. Đợt thử dùng tên giả, không nhập lịch thật và không bật Telegram. Chỉ chủ ứng dụng quản lý Supabase, Cloudflare và khóa bí mật.

## 1. Tạo nơi lưu dữ liệu của bạn

1. Đăng nhập [Supabase Dashboard](https://supabase.com/dashboard) bằng tài khoản của bạn, bật MFA, lưu mã khôi phục ngoài máy. Dùng tổ chức Free và dự án mới ở Singapore nếu còn chỗ. Không chuyển gói nếu hết hạn mức. Lưu mật khẩu PostgreSQL trong trình quản lý mật khẩu.
2. Trong Authentication → Sign In / Providers tắt đăng ký người dùng mới, đăng nhập ẩn danh và các nhà cung cấp ngoài email. Bật đăng nhập email bằng mật khẩu. Đặt yêu cầu mật khẩu 14 ký tự trở lên. Hai người dùng thử không cần quyền Dashboard.
3. Authentication → Users → Add user → Create new user. Tạo hai người bằng email bạn kiểm soát, mật khẩu riêng đủ mạnh. Chỉ xác nhận sẵn email đã kiểm tra chủ sở hữu. Sao chép hai User UID, ghi rõ ai là Thợ 1. Không cần SMTP khi tạo thủ công theo cách này.
4. Trong Connect hoặc Settings → API Keys, tìm Project URL và Publishable key bắt đầu bằng sb_publishable_. Không dùng secret key hay service_role. Kiểm tra Vault, pg_cron, pg_net, pgcrypto trong Database → Extensions. Bản cài tạo các extension cần thiết trừ Vault vốn có trên Supabase.

## 2. Tạo gói cài cho đúng dự án

Trong thư mục mã nguồn trên Mac có Node 22 và zip, chạy hai lệnh sau nếu là bản giải nén mới. Nếu đang dùng workspace đã có node_modules, chỉ cần lệnh thứ hai.

~~~sh
npm ci
npm run pilot
~~~

Nhập Project URL, publishable key, hai UID và email liên hệ của chủ dự án cho Web Push. Chương trình không cần mật khẩu. Nó tạo thư mục local/<mã dự án>/ với ba tệp cần thiết.

| Tệp | Chỉ dùng ở đâu |
|---|---|
| install-private.sql | Supabase SQL Editor trong dự án mới |
| private.env | Supabase Edge Functions → Secrets |
| Amee-Web.zip | Cloudflare Pages |

Giữ riêng hai tệp đầu. Chúng chứa khóa bí mật. Không gửi qua chat, đưa lên Git hoặc tải lên hosting. Không tải cả thư mục dự án hoặc Amee-Bookings.zip lên hosting. Không sử dụng local/dry-run/ vì đó là dữ liệu kiểm thử giả. Tạo lại gói cho cùng mã dự án sẽ giữ cặp khóa Web Push nếu private.env còn nguyên.

## 3. Cài backend và đưa giao diện lên HTTPS

1. Chạy nội dung install-private.sql đúng một lần trong SQL Editor của dự án mới có 2 người dùng đã tạo ở trên. Không chạy lại trên database đang sử dụng. File bao gồm 4 migrations, cấu hình Vault, lịch 20h giờ Việt Nam và tạo 2 hồ sơ theo UID. Không bao gồm dữ liệu khách. Nếu đã cài đủ V3, chỉ dùng migration 004 để nâng cấp database đã cấu hình hoàn chỉnh.
2. Trong [Edge Functions → Secrets](https://supabase.com/docs/guides/functions/secrets) lưu 4 biến từ private.env. Mở [Edge Functions → Deploy a new function → Via Editor](https://supabase.com/docs/guides/functions/quickstart-dashboard), đặt tên notify và dùng toàn bộ nội dung supabase/functions/notify/index.ts. Tắt Verify JWT cho riêng notify vì trigger xác thực bằng x-amee-key. Không tắt xác thực bảng hoặc RLS. Kiểm tra đã có các biến tích hợp SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY trong môi trường hàm. Đợt thử hai tài khoản tạo sẵn không cần hàm invite. Chưa dùng nút Mời thợ nếu chưa triển khai hàm invite và cấu hình SMTP.
3. Vào [Cloudflare Pages → Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) bằng tài khoản miễn phí. Tạo một dự án Pages, kéo thả duy nhất Amee-Web.zip. Dùng URL chính https://TEN-DU-AN.pages.dev cho cả hai máy. Ai có URL xem được màn hình đăng nhập. Dữ liệu được kiểm soát bằng Auth và RLS. Đặt Site URL trong Supabase Authentication → URL Configuration về URL chính. Không dùng đường dẫn preview thay đổi sau mỗi lần deploy.
4. Sau khi có URL, kiểm tra khi chưa đăng nhập không xem được lịch. Mở trên hai máy bằng Safari iOS 16.4 trở lên. Bấm Chia sẻ → Thêm vào Màn hình chính, bật mở như ứng dụng web nếu có tùy chọn. Mở lại từ biểu tượng rồi đăng nhập riêng. Mỗi máy vào Cài đặt → Thông báo → Bật thông báo → Cho phép. Bấm Gửi tin thử. Kiểm tra Trung tâm thông báo, chế độ Tập trung và quyền thông báo của Amee. Tin thử giới hạn 1 lần/phút cho mỗi tài khoản. Tin trong app không xác nhận Apple đã giao đến máy.

## 4. Bài thử chấp nhận

| Thao tác | Kết quả cần thấy |
|---|---|
| Để máy 2 ở màn hình khóa. Máy 1 bấm + và chọn rõ Thợ 2, giờ ngày mai, 2 khách, tên TEST | Máy 2 có thông báo. Lịch máy 2 hiện ca mới. |
| Mở chi tiết bằng máy 2 | Chỉ thấy 4 số cuối nếu đã nhập số giả. Không có nút xem số hoặc sửa giờ. |
| Máy 2 nhận ca, thêm ghi chú khi máy 1 khóa màn hình | Máy 1 nhận từng thay đổi. Kiểm tra cả tab Thông báo. |
| Thử tạo ca khác cùng giờ cùng thợ | Bị chặn. Hai thợ khác nhau có thể làm cùng giờ. |
| Máy 1 đổi giờ và thử để cả hai cùng mở ca trước khi lưu | Máy giữ phiên bản cũ phải mở lại ca. |
| Thử ca khác rồi hoàn thành, thử hủy một ca | Lịch sử và tổng theo tháng thay đổi đúng. |
| Để lại ít nhất 1 ca chờ hoặc đã nhận ngày mai | 20:00 giờ Việt Nam chỉ người có ca nhận bản tổng hợp. |

Có thể kiểm tra nội dung tổng hợp ngay bằng lệnh SQL dưới đây. Lệnh gửi thông báo thật cho mọi thợ có ca ngày mai, chỉ chạy trong dự án thử khi hai người sẵn sàng. Lệnh này không xác minh cron đã chạy đúng giờ.

~~~sql
select public.tomorrow();
~~~

Nếu không nhận push, kiểm tra lần lượt quyền iOS, bảng inbox, số thiết bị, kết quả pg_net và Edge Function Logs. Truy vấn sau không hiển thị endpoint, token hoặc SĐT.

~~~sql
select p.display_name, count(s.endpoint) as devices
from profiles p left join push_subscriptions s on p.id=s.user_id group by p.id;
select id,status_code,timed_out,error_msg from net._http_response order by id desc limit 10;
select jobname,schedule,active from cron.job where jobname='amee-evening';
select status,start_time,end_time from cron.job_run_details order by start_time desc limit 5;
~~~

HTTP 403 thường liên quan cấu hình secret hoặc xác thực, 502 cần xem nhật ký hàm. HTTP 200 chỉ xác nhận máy chủ xử lý, chưa chứng minh máy đã hiển thị. Nếu đăng xuất, đăng nhập lại cần bật lại thông báo.

## 5. Quản lý và chuyển sang dùng thật

- Dashboard → Table Editor xem bookings, profiles, inbox, contact_reads, bug_reports. Authentication → Users quản lý danh tính. Dùng app sửa lịch thường ngày để các kiểm tra và thông báo hoạt động. Thao tác quản trị trực tiếp có thể bỏ qua RLS, kiểm tra trùng và thông báo.
- Chỉ chủ dự án giữ quyền quản trị. Thợ 1 trong app không cần quyền quản trị database. Khóa tài khoản nghỉ việc bằng mục Thành viên. Thử khóa rồi xác nhận máy cũ không đọc được dữ liệu mới.
- [Supabase Free](https://supabase.com/pricing) giới hạn 500 MB database mỗi dự án, có thể tạm dừng sau 1 tuần không hoạt động. Kiểm tra Usage định kỳ. [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) có hạn mức riêng. Không dựa vào thông báo làm nguồn lịch duy nhất.
- [Sao lưu](https://supabase.com/docs/guides/platform/backups) định kỳ bằng Supabase CLI hoặc pg_dump. Giữ bản mã hóa ngoài dự án, sao lưu riêng contact_key từ Vault, cấu hình Auth, khóa Web Push và mã nguồn. Kiểm tra phục hồi trong môi trường riêng trước khi bỏ Google Sheet. Xuất CSV riêng từng bảng không đủ khôi phục đầy đủ.
- Giữ dự án thử tách khỏi dữ liệu thật. Khi sẵn sàng, dùng dự án trống mới nếu còn suất Free, hoặc làm sạch dữ liệu TEST có kiểm soát sau khi sao lưu. Chỉ chạy local/import.sql khi đúng một lead và một artist hoạt động. Kiểm tra 131 dòng và thống kê trước khi chuyển.
- Cần thống nhất người trực xử lý khi không nhận tin, cách khôi phục mật khẩu, thời gian lưu dữ liệu khách và lịch sao lưu. Chưa có cam kết giao tin, hàng đợi thử lại tự động hoặc sao lưu ngoài dự án chạy định kỳ.
