# API tích hợp HotelBooking

## Phạm vi và xác thực

Base URL khi chạy local: `http://localhost:5000/api/integrations/hotel-booking`.
Đây là API giữa **backend CAP HotelBooking** và **backend HotelManagement**.
Không đưa khóa dịch vụ vào React, biến `VITE_*`, mã nguồn công khai hoặc localStorage.
Khi triển khai ngoài máy cá nhân phải dùng HTTPS.

Mọi request cần header:

```http
Authorization: Bearer <HOTEL_BOOKING_API_KEY>
```

Đặt cùng một khóa ngẫu nhiên ít nhất 32 ký tự ở root `.env` (Docker) hoặc
`backend/.env` (chạy Node trực tiếp), và cấu hình bí mật tương ứng ở backend CAP.
Không có khóa hợp lệ: `401`. Chưa cấu hình khóa hoặc khóa dưới 32 ký tự: `503`.
API quản trị vẫn dùng JWT và quyền nhân viên như trước.
Phiên bản này cấp một danh tính dịch vụ duy nhất `hotelbooking`; chưa có nhiều đối tác.

## Chọn phòng bán trên website

Room có thêm `isBookableOnline`, mặc định `false`. Phòng cũ không tự động được công khai.
Quản lý dùng JWT gọi API hiện có:

```http
PUT /api/rooms/<roomId>
Authorization: Bearer <JWT_MANAGER>
Content-Type: application/json

{"isBookableOnline": true}
```

Khi tạo phòng bằng `POST /api/rooms`, cũng có thể gửi `isBookableOnline: true`.
Chỉ gửi boolean JSON `true`/`false`, không gửi chuỗi. Chưa thêm nút bật/tắt vào UI quản trị.

## 1. Danh mục phòng: GET /rooms

Không cần query. Chỉ trả phòng đã bật bán online và có loại phòng hợp lệ.
Không bảo đảm phòng trống; phòng đang bảo trì vẫn có thể nằm trong danh mục nhưng
không xuất hiện trong kết quả tìm phòng trống.

```json
{
  "rooms": [{
    "roomId": "<MongoDB ObjectId>",
    "name": "Room 101",
    "roomNumber": "101",
    "roomType": {"id": "<ObjectId>", "name": "Deluxe"},
    "description": "...",
    "imageUrl": null,
    "averageRating": null,
    "reviewCount": 0,
    "commentCount": 0,
    "capacity": 2,
    "amenities": ["wifi", "tv"],
    "nightlyRate": 650000,
    "currency": "VND"
  }]
}
```

`imageUrl` là ảnh đại diện dùng chung của loại phòng. Hai API danh sách phòng trả `null` nếu loại phòng chưa có ảnh. Ba trường đánh giá được tính riêng theo từng phòng và chỉ tính các đánh giá đang hiển thị.

Không trả trạng thái dọn phòng, thông tin khách hoặc nhân viên. Mảng rỗng là kết quả hợp lệ.

## 2. Tìm phòng trống: GET /rooms/available

```http
GET /rooms/available?checkIn=2026-12-20&checkOut=2026-12-22&guests=2
```

- Ngày bắt buộc dạng `YYYY-MM-DD`, là ngày thực, không nhận ngày nhận phòng quá khứ
  theo múi giờ `Asia/Ho_Chi_Minh`.
- Số khách nguyên từ 1–10; kỳ nghỉ 1–30 đêm.
- Chỉ trả phòng đã bật online, đủ sức chứa, trạng thái vận hành thuộc
  `available`, `dirty`, `cleaning`, không có booking `confirmed`/`checked_in` trùng lịch.
- Quy tắc này khớp chính sách đặt trước hiện có của hệ thống nhân viên;
  phòng `occupied`/`maintenance` hiện không được bán, kể cả tìm ngày tương lai.
- Khoảng ở là `[checkIn, checkOut)`: trả ngày 22 và nhận ngày 22 không trùng.

Kết quả `{ "rooms": [...] }` giống danh mục, mỗi phòng thêm `nights` và `totalPrice`.
Giá tìm kiếm chỉ là báo giá, không giữ phòng. Backend kiểm tra/tính lại khi đặt.

## 3. Tạo booking: POST /bookings

```http
POST /bookings
Authorization: Bearer <HOTEL_BOOKING_API_KEY>
Idempotency-Key: 6e1fd9b4-f31f-41b3-a695-28e9b6238ea2
Content-Type: application/json

{
  "roomId": "<roomId lấy từ API phòng>",
  "checkIn": "2026-12-20",
  "checkOut": "2026-12-22",
  "guests": 2,
  "guestName": "Nguyễn Văn An",
  "phone": "+84 901 234 567",
  "email": "an@example.com",
  "note": "Đến khoảng 15 giờ"
}
```

`guestName`, `phone`, `roomId`, ngày và số khách là bắt buộc. `email`, `note` tùy chọn.
Tên tối đa 100 ký tự, điện thoại đầu vào tối đa 25 ký tự, email tối đa 200 ký tự,
ghi chú tối đa 500 ký tự. Điện thoại được chuẩn hóa về dạng `0...`, dài 10–11 chữ số.
Không gửi `price`, `totalPrice`, `createdBy`, `status` hoặc UUID phòng cục bộ CAP;
field không thuộc hợp đồng sẽ bị từ chối `400`.

Backend tạo Guest riêng cho mỗi booking online (điện thoại chưa được xác minh không
phải bằng chứng cùng một người), kiểm tra phòng online, sức chứa, lịch trống,
tính tổng tiền theo giá RoomType tại lúc đặt, lưu ghi chú và thông tin khách lúc đặt.
Booking mới có nguồn `hotelbooking`, không giả danh nhân viên. Ngày được lưu dạng
Date tại `00:00:00Z` cho nhãn ngày đã gửi; API trả lại nhãn `YYYY-MM-DD`.

Lần đầu thành công: `201`, header `Idempotency-Replayed: false`:

```json
{
  "bookingId": "<ObjectId>",
  "reference": "HB-...",
  "roomId": "<ObjectId>",
  "roomName": "Room 101",
  "guestName": "Nguyễn Văn An",
  "phone": "0901234567",
  "email": "an@example.com",
  "checkIn": "2026-12-20",
  "checkOut": "2026-12-22",
  "guests": 2,
  "nights": 2,
  "nightlyRate": 650000,
  "totalPrice": 1300000,
  "currency": "VND",
  "status": "confirmed",
  "note": "Đến khoảng 15 giờ",
  "canCancel": true,
  "cancelReasonCode": null,
  "cancelReason": null
}
```

### Gửi lại khi mất mạng

Khóa dài 8–128 ký tự, gồm chữ, số, `.`, `_`, `:`, `-`; nên dùng UUID.
CAP lưu khóa cùng payload trước lần gửi đầu tiên, chỉ tạo khóa mới cho một thao tác đặt mới.

- Cùng khóa + dữ liệu đã chuẩn hóa giống nhau: `200`, header
  `Idempotency-Replayed: true`, trả kết quả tạo ban đầu. Các trường liên hệ được lấy
  từ payload gốc đã xác thực bằng hash, không lấy email có thể bị kế thừa trong cache cũ.
- Cùng khóa + dữ liệu khác: `409`.
- Khóa và kết quả tạo được ghi cùng transaction với Guest/Booking. Có unique index
  `{client, key}`; không tự hết hạn và không xóa lịch sử request khi booking bị hủy.
- Kết quả replay không phải trạng thái mới nhất. Gọi API chi tiết sau đó nếu cần biết
  booking đã check-in hoặc hủy hay chưa.
- Booking thật sự bị từ chối thì không được lưu kết quả thành công. Nếu mạng lỗi,
  chưa biết kết quả: thử lại cùng khóa, không kết luận chắc chắn thất bại.

Chưa có API tra request riêng vì cơ chế replay đáp ứng trường hợp này.
API tích hợp này chưa gửi email xác nhận; CAP có thể triển khai gửi thông báo sau khi
nhận thành công và tự chống gửi email lặp. Scheduler email nhắc lịch hiện có vẫn chạy độc lập.

## 4. Thông tin mới nhất: GET /bookings/:bookingId

Chỉ truy cập booking có `source=hotelbooking`, `integrationClient=hotelbooking`.
Booking nhân viên hoặc ID không tồn tại trả `404`. Kết quả cùng cấu trúc booking ở trên,
nhưng giá trị trạng thái/chính sách hủy được đọc mới tại lúc gọi.

Trạng thái hỗ trợ: `pending`, `confirmed`, `checked_in`, `checked_out`, `cancelled`.
CAP cần hiển thị riêng từng trạng thái, không gộp mọi trạng thái thành đã xác nhận.
Giá `nightlyRate` và thông tin khách là dữ liệu chụp lúc đặt, tránh thay đổi ngầm
khi quản lý chỉnh loại phòng hoặc hồ sơ Guest.

API này **không xác minh khóa tra cứu của khách**: CAP phải xác minh mã/khóa của
khách trước khi dùng thông tin dịch vụ để gọi. CAP lưu ánh xạ `reference -> bookingId`
và hash khóa tra cứu trong nơi lưu bền vững. Không công khai bookingId như bằng chứng sở hữu.

## 5. Hủy: POST /bookings/:bookingId/cancel

Gửi body `{}` hoặc không có body. CAP phải xác minh quyền tra cứu của khách trước.

- Chỉ booking `pending`/`confirmed`, chưa có hóa đơn đã thanh toán, và trước ngày nhận
  phòng theo múi giờ Việt Nam được hủy online.
- Hóa đơn `pending` được chuyển sang `cancelled` cùng transaction với booking.
- Thành công trả `200` và booking trạng thái `cancelled`.
- Gửi lại khi đã hủy trả `200`, không thực hiện tác động hủy hóa đơn lần nữa.
- Đã nhận/trả phòng, đã thanh toán hoặc quá hạn: `409`, không thay đổi dữ liệu.

`canCancel` chỉ phục vụ hiển thị; API hủy vẫn kiểm tra lại. Mã lý do:
`ALREADY_CANCELLED`, `BOOKING_STARTED`, `INVOICE_PAID`, `CANCELLATION_DEADLINE_PASSED`.
Nhân viên vẫn có quyền xử lý hủy trước check-in theo quy trình nội bộ, không bị áp
thời hạn hủy online; điều kiện trạng thái và hóa đơn dùng chung.

## Mã lỗi và vận hành

### Thông tin liên hệ và dữ liệu online cũ

Booking online mới chỉ lưu tên/điện thoại/email người đặt vừa gửi. Email không nhập
được lưu thành `''`, không lấy từ Guest có cùng số điện thoại. Mỗi booking online
tạo Guest riêng; retry cùng idempotency key không tạo thêm Guest. Không tự gộp
hoặc cập nhật hồ sơ cũ qua số điện thoại chưa xác minh. Luồng nhân viên chọn
`customerId` vẫn có thể dùng hồ sơ đã chọn theo nghiệp vụ nội bộ.

`contactSnapshotVersion: 1` đánh dấu snapshot được tạo theo quy tắc mới, **không**
có nghĩa email/số điện thoại đã được OTP xác minh. Các email xác nhận, check-in,
check-out/hóa đơn, thanh toán và nhắc lịch đều dùng contact của booking online;
email trống thì bỏ qua, tuyệt đối không fallback sang Guest.

Booking online cũ chưa có marker có thể đã lưu email kế thừa. Bản sửa không tự
xóa/đổi dữ liệu: API chi tiết và các luồng gửi email tạm không sử dụng email đó.
Idempotency replay chỉ trả thông tin liên hệ từ payload khớp hash gốc. Chưa tự
sửa dữ liệu snapshot/cache lịch sử vì chưa có bằng chứng email nào do khách nhập.
Không gán marker cho bản ghi cũ khi chưa rà soát nguồn thông tin.

Rà soát thống kê chỉ đọc (không in dữ liệu cá nhân):

```powershell
cd backend
node scripts/audit-online-contact.js
```

Script dùng `MONGODB_URL` cấu hình của backend và không thay đổi bản ghi.

- `400`: payload/ngày/số khách không hợp lệ, vượt sức chứa, thiếu khóa chống trùng.
- `401`: khóa dịch vụ thiếu/sai; `503`: chưa cấu hình khóa dịch vụ.
- `404`: phòng không được công khai hoặc booking không thuộc phạm vi tích hợp.
- `409`: trùng lịch, phòng không được đặt theo trạng thái, trùng khóa khác payload,
  hoặc không đủ điều kiện hủy.
- `429`: vượt giới hạn request hiện có của backend; tôn trọng thời gian retry.
- `500`: lỗi nội bộ; với thao tác tạo hãy giữ nguyên idempotency key để retry.

Lỗi có dạng `{ "message": "..." }`. API không nhận JWT nhân viên thay cho khóa dịch vụ.
Không gọi seed để kích hoạt tích hợp: seed có thể xóa dữ liệu mẫu đang sử dụng.

Chạy bản Docker mới sau khi thêm khóa root `.env`:

```powershell
docker compose --profile prod up -d --build backend
```

## 6. Đánh giá theo phòng

- `GET /api/integrations/hotel-booking/rooms/:roomId/reviews?offset=0` dùng cùng xác thực tích hợp như danh sách phòng. API chỉ trả đánh giá cho phòng đang được mở bán online.
- Phản hồi gồm `averageRating` (hoặc `null`), `reviewCount`, `commentCount`, `nextOffset` (hoặc `null` khi hết trang) và tối đa 20 đánh giá gồm `rating`, `comment`, `createdAt`. Đánh giá được sắp xếp mới nhất trước. Đánh giá đã ẩn được loại khỏi danh sách và số liệu tổng hợp.
- Email check-out có liên kết `/review#<token>` hết hạn sau 30 ngày. `REVIEW_FRONTEND_URL` có thể chỉ định web công khai chứa trang này. Nếu bỏ trống, backend dùng mục đầu tiên trong `FRONTEND_URL`.
- Trang gửi `POST /api/reviews/submit` với `{ token, rating, comment }`. Booking phải ở trạng thái `checked_out`, mỗi booking có một đánh giá. HotelBooking có thể liên kết tới trang đánh giá hoặc triển khai biểu mẫu riêng với cùng hợp đồng.

## Kiểm thử

```powershell
cd backend
npm.cmd run lint
npm.cmd test
$env:MONGODB_TEST_URL='mongodb://localhost:27017/?directConnection=true'
npm.cmd run test:hotel-booking
```

Kiểm thử HTTP thật tạo database ngẫu nhiên tên `hotel_integration_test_...` rồi xóa
chính database đó; không dùng database nghiệp vụ. MongoDB test phải hỗ trợ transaction/replica set.
Kiểm tra xác thực, phòng ẩn, sức chứa, tính giá, gửi đồng thời cùng/khác khóa,
trùng lịch, hóa đơn, hủy lặp, trạng thái mới nhất, race giữa lễ tân/website và phạm vi truy cập.
