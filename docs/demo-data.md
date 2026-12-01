# Dữ liệu demo cho HotelManagement và HotelBooking

Seed cũ `seed:all` có sẵn nhưng xóa dữ liệu Users/RoomTypes/Rooms trước khi tạo lại.
Không dùng lệnh đó trên bộ dữ liệu đang kiểm thử.

Seed mới bổ sung theo `$setOnInsert`, không xóa dữ liệu, không reset mật khẩu,
không reset trạng thái booking/phòng khi chạy lại.

## HotelManagement

Chạy từ `backend/` với MongoDB replica set đã khởi động:

```powershell
$env:MONGODB_URL='mongodb://127.0.0.1:27017/hotel_management?directConnection=true'
npm.cmd run seed:demo
```

- 5 tài khoản nhân viên `manager`, `receptionist`, `accountant`, `housekeeper`,
  `maintenance` tại địa chỉ `<role>@hotel.com`. Tài khoản mới có mật khẩu `HotelDemo1`;
  tài khoản có sẵn được giữ nguyên mật khẩu. Script báo `demoPasswordMatches` để xác nhận.
- 5 loại phòng Single/Double/Twin/Suite/Deluxe.
- 33 phòng: 101–110, 201–210, 301–305, 401–403, 501–505; phòng mới được bật bán online.
- 5 booking nhân viên: sắp đến (201), đang ở (202), đã trả (203), đã hủy (204), tương lai (205).
- 4 hóa đơn: 2 pending, 1 paid, 1 cancelled; 1 yêu cầu bảo trì phòng 505.
- Phòng 203 dirty, 304 cleaning, 505 maintenance; có dữ liệu thử vai trò buồng phòng/bảo trì.
- Email mẫu để trống, không gửi email đến người thật.

Ngày được chọn tương đối lúc tạo fixture lần đầu; lần chạy sau không đổi lịch cũ.
Danh sách ngày/ID đã tạo được ghi tại `.local/demo-management.json` ở thư mục gốc.
Không chạy script demo trên production hoặc coi hóa đơn mẫu là thanh toán thật.

## HotelBooking đã kết nối

Backend CAP cần chạy ở `http://localhost:4004`, `.env` trỏ tới HotelManagement và có
cùng khóa dịch vụ. Từ thư mục gốc HotelManagement:

```powershell
node scripts/seed-booking-demo.js
```

Script tạo 2 booking qua CAP: phòng 206 confirmed và phòng 207 cancelled, kỳ nghỉ
7–9 ngày sau lúc tạo manifest lần đầu. CAP lưu OnlineRequests vào SQLite;
HotelManagement lưu Guest/Booking/BookingRequest vào MongoDB. Không tạo lịch phòng
riêng trong SQLite, không chạy lại `db:hotel`, không xóa booking local cũ.

Khóa request/tra cứu được lưu trước HTTP tại `.local/demo-booking.json` (gitignored).
Chạy lại dùng cùng khóa: không tạo thêm booking/Guest. Trên website, vào tra cứu
booking rồi nhập `reference` và `accessToken` tương ứng trong file đó.
Giữ file này riêng tư; không commit hoặc chia sẻ công khai.

Website: `http://localhost:4004`. Quản lý: `http://localhost:3000`.
Website không cần đăng nhập nhân viên; tài khoản nhân viên chỉ dùng màn hình quản trị.
Các booking SQLite cũ từ bản độc lập được giữ nguyên nhưng không tự chuyển thành
booking tích hợp. Dùng 2 mã mới trong manifest để kiểm thử luồng hiện tại.

Seed không reset các thao tác đã test. Nếu bạn hủy/checkout một booking demo,
chạy lại seed không đưa booking đó về trạng thái ban đầu.
