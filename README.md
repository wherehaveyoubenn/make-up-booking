# Make Up Booking

Ứng dụng Flutter dùng MVVM, Riverpod và GoRouter, dựa trên
[namanh11611/flutter_mvvm_riverpod](https://github.com/namanh11611/flutter_mvvm_riverpod/tree/731dac6182de81514baa3a826361cec72bc9c610) (MIT).

## Chạy thử

Dùng Flutter 3.50.1 và máy ảo hoặc thiết bị Android/iOS. Từ thư mục dự án chạy

```sh
./bootstrap.sh
flutter test
flutter run
```

Script tạo .env nếu chưa có, tải dependencies và sinh mã Dart.
Khi chưa cấu hình Supabase, app cho chọn dịch vụ mẫu, chưa lưu lịch hẹn.
Để dùng luồng đăng nhập mẫu, điền SUPABASE_URL và SUPABASE_ANON_KEY
trong .env rồi chạy lại ./bootstrap.sh. Chỉ dùng khóa công khai dành cho client.
Google và RevenueCat cần cấu hình riêng nếu sử dụng. Kiểm tra lại liên kết
chính sách, cửa hàng và hỗ trợ trong lib/constants/constants.dart trước khi phát hành.
