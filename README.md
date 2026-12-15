# Ví An — quản lý tiền cá nhân

Ứng dụng tiếng Việt, VND, mobile-first, không tài khoản và không backend dữ liệu. HTML/CSS/JavaScript thuần, kèm thư viện đọc sao kê, chạy cục bộ không cần build. Dữ liệu ban đầu trống; không trộn số liệu mẫu với dữ liệu thật.

## Chạy

Cần Node.js 20 trở lên. Tại thư mục dự án:

```sh
npm start
```

Mở http://localhost:5173. Trên PowerShell chặn npm.ps1, dùng `npm.cmd start` hoặc `node server.mjs`. Server chỉ phục vụ tệp tĩnh, không nhận hoặc lưu dữ liệu tài chính. Dừng bằng Ctrl+C.

```sh
npm test
npm run check
```

Trên PowerShell có thể dùng `npm.cmd test` và `npm.cmd run check`. Bộ test bao gồm nghiệm thu, bảo toàn tiền khi chuyển, số nguyên, thiếu số dư, sửa/xóa/lùi ngày, khóa tháng, chốt trùng, tự chốt tuần tự và kiểm tra sao lưu.

## Cài lên điện thoại và offline

Đưa các tệp ứng dụng lên một hosting tĩnh có HTTPS: index.html, style.css, app.js, core.js, db.js, sw.js, manifest.webmanifest, icon.svg, icon-192.png, icon-512.png. Giữ các tệp cùng thư mục. Không cần máy chủ xử lý dữ liệu. Không đưa bản sao lưu cá nhân lên hosting.

1. Mở địa chỉ HTTPS trên điện thoại khi đang có mạng, chờ tải trang hoàn tất.
2. Android/Chrome: menu ⋮ → Cài đặt ứng dụng / Thêm vào màn hình chính.
3. iOS/Safari: Chia sẻ → Thêm vào Màn hình chính.
4. Mở lại từ biểu tượng, sau đó thử bật chế độ máy bay. Các màn hình, nhập giao dịch và báo cáo chạy từ cache; dữ liệu nằm trong IndexedDB.

HTTP qua IP mạng LAN chỉ dùng xem giao diện: hầu hết trình duyệt không cho Service Worker trên địa chỉ này. `localhost` là ngoại lệ trên chính máy đang chạy server; localhost trên điện thoại không trỏ về máy tính. Phiên bản bàn giao chưa được đưa lên HTTPS công khai.

Service Worker cache toàn bộ tài nguyên nội bộ, không tải font, thư viện hay biểu tượng từ CDN. Khi phát hành phiên bản mới, tăng CACHE trong sw.js; đóng tất cả cửa sổ ứng dụng rồi mở lại để worker mới kích hoạt. IndexedDB dùng phiên bản 1. Dữ liệu phiên bản 2 tự nâng cấp sổ và bản sao lưu phiên bản 1 khi đọc.

## Sử dụng

- Thu nhập luôn vào tiền chung. Tạo quỹ trong Quỹ → Tạo quỹ; tự nhập số tiền muốn chuyển, không chia phần trăm.
- Nhấn một quỹ để xem lịch sử, đổi tên/màu/biểu tượng, chuyển tiền hoặc lưu trữ. Chỉ lưu trữ khi số dư bằng 0. Có thể khôi phục quỹ.
- Dòng tiền: lọc theo tháng, loại, danh mục, nguồn/quỹ; tìm ghi chú, tên danh mục/quỹ. Nhấn giao dịch để xem, sửa, xóa.
- Báo cáo: thu, chi, chênh lệch và biểu đồ thanh chi theo danh mục, nguồn/quỹ. Chuyển tiền và chốt tháng không ảnh hưởng thu chi.
- Cài đặt: danh mục, ngày tự chốt 1–28, bật tự chốt, xuất/nhập JSON, hướng dẫn cài PWA, xóa dữ liệu bằng cách gõ XÓA.

## Quy tắc và chốt tháng

Số dư được tính từ toàn bộ giao dịch, không có trường số dư độc lập. Số tiền là số nguyên VND dương trong miền số nguyên an toàn JavaScript. Giao dịch được sắp theo ngày địa phương YYYY-MM-DD và thứ tự tạo ổn định trong ngày. Không nhập giao dịch tương lai. Mọi sửa/xóa tính lại toàn bộ lịch sử và bị từ chối nếu làm âm bất kỳ nguồn nào tại bất kỳ thời điểm nào. Ngày cùng ngày dùng thứ tự tạo; sửa không đổi thứ tự này.

Chốt tháng tạo các giao dịch chuyển từ từng quỹ chi tiêu về tiền chung, lưu tháng, thời điểm và các khoản hoàn quỹ. Tháng cũ chốt ở ngày cuối tháng; tháng hiện tại chốt ở ngày hôm nay. Xem trước và xác nhận là bắt buộc cho chốt thủ công. Sau khi chốt, tháng đó và các tháng trước bị khóa chỉnh sửa, không thể chốt lại. Vì vậy chỉ chốt tháng hiện tại khi đã ghi đủ giao dịch; không thể nhập thêm trong tháng sau khi chốt.

Tự chốt chạy khi khởi động app từ ngày đã thiết lập trong tháng mới (mặc định ngày 1). Xử lý từ tháng có giao dịch đầu tiên đến tháng vừa kết thúc theo thứ tự, bỏ qua các tháng đã khóa. Không chạy nền khi app đóng. Không xóa lịch sử. Nếu chốt một tháng cũ làm thiếu tiền cho giao dịch tháng sau, thao tác bị từ chối toàn bộ, hiển thị lỗi; cần điều chỉnh các giao dịch chưa khóa trước khi chốt. Thiết lập bật tự chốt áp dụng lần mở tiếp theo.

## Sao lưu và riêng tư

Bản JSON gồm schemaVersion, revision, accounts, bills, funds, categories, transactions, closings, settings. Nhập kiểm tra cấu trúc, tham chiếu, ngày, số tiền, lịch sử chốt và số dư trước khi hiện xem trước; tối đa 10 MB. Không hỗ trợ gộp: nhập thay thế toàn bộ sau khi gõ THAY THẾ; có nút xuất dữ liệu hiện tại trước khi thay thế. Không tự chuyển đổi schema chưa hỗ trợ.

IndexedDB lưu nguyên trạng trong một transaction nguyên tử. Revision ngăn hai tab ghi đè âm thầm; tab cũ cần tải lại nếu xảy ra xung đột. Dữ liệu và bản JSON chưa mã hóa. Không có analytics, đồng bộ hoặc truyền dữ liệu tài chính ra mạng.

Dữ liệu gắn với thiết bị, trình duyệt, profile và origin (giao thức + tên miền + cổng). Đổi địa chỉ, trình duyệt hoặc thiết bị không tự chuyển dữ liệu. Xóa dữ liệu website, dùng chế độ riêng tư, mất máy hoặc trình duyệt thu hồi lưu trữ có thể làm mất dữ liệu. Gỡ/cài lại PWA không đảm bảo giữ dữ liệu. Hãy xuất sao lưu thường xuyên, cất ở nơi riêng tư và thử phục hồi. App không thay thế sao kê ngân hàng.

## Cấu trúc

- core.js: mô hình, kiểm tra dữ liệu, tính số dư, cập nhật giao dịch, báo cáo và chốt tháng.
- db.js: IndexedDB, ghi nguyên tử và kiểm tra revision.
- app.js: màn hình, form, lọc, sao lưu, thông báo và cài đặt.
- style.css: giao diện responsive, thanh điều hướng dưới, dialog và trạng thái trống.
- sw.js, manifest.webmanifest, icon*: PWA và offline.
- core.test.js: kiểm thử bằng Node test runner.
- server.mjs: server tĩnh phục vụ phát triển, không phải backend dữ liệu.

## Nghiệm thu thủ công

1. Thêm thu nhập 10.000.000; tạo Ăn trưa và Đi chơi.
2. Chuyển tiền chung → Ăn trưa 1.000.000; → Đi chơi 500.000.
3. Chi 100.000 từ Ăn trưa. Tổng quan: tiền chung 8.500.000; Ăn trưa 900.000; Đi chơi 500.000; tổng 9.900.000.
4. Quỹ → chọn tháng giao dịch → Xem trước chốt → xác nhận. Tiền hoàn 1.400.000; tiền chung 9.900.000; hai quỹ 0. Báo cáo chi vẫn 100.000.
5. Xuất JSON, kiểm tra nhập bằng xem trước; thử giao dịch thiếu số dư; thử offline sau lần tải đầu; kiểm tra bàn phím và bố cục trên thiết bị thật.

Đã kiểm tra nghiệp vụ bằng test tự động và cú pháp JavaScript. Môi trường bàn giao không có trình duyệt kết nối: chưa kiểm chứng trực quan, IndexedDB/Service Worker trên trình duyệt thật hoặc cài PWA trên iOS/Android. Cần chạy checklist thủ công trên thiết bị mục tiêu trước khi phát hành rộng rãi.

## Triển khai Vercel

Chọn nhánh main, thư mục gốc của kho mã và Framework Other. vercel.json chạy node build.mjs và phục vụ dist. Giữ nguyên tên miền để tiếp tục truy cập IndexedDB cũ. Nên xuất bản sao lưu trước khi cập nhật.

## Tài khoản và sao kê

- Trong Tổng quan, chọn Quản lý tài khoản để thêm tiền mặt, ngân hàng hoặc ví điện tử. Schema 4 đưa thu chi cũ vào Tài khoản ban đầu. Nếu tiền đã có trong sổ, hãy chuyển giữa tài khoản để tránh cộng hai lần. Quỹ thể hiện mục đích sử dụng, tài khoản thể hiện nơi giữ tiền.
- Chọn tài khoản để đối chiếu số dư thực tế. Kiểm tra giao dịch thiếu hoặc trùng trước khi xác nhận điều chỉnh. Số dư ban đầu, điều chỉnh và chuyển giữa tài khoản không được tính vào báo cáo thu chi.
- Trong Dòng tiền, chọn Nhập sao kê Excel / CSV. Chọn tài khoản và cột ngày, số tiền có dấu hoặc cặp ghi nợ và ghi có. Ưu tiên CSV UTF-8, ngày dạng dd/mm/yyyy. Tối đa 1.000 dòng dữ liệu mỗi lần. Kiểm tra dấu phân cách, thứ tự và các dòng nghi trùng trước khi lưu. Bỏ chọn chuyển khoản nội bộ và ghi bằng Chuyển giữa tài khoản.
- Tệp được xử lý cục bộ bằng SheetJS CE 0.20.3 (giấy phép trong vendor). Ứng dụng không kết nối trực tiếp với ngân hàng.
## Lập kế hoạch và ghi nhanh

- Tổng quan → Ghi chi nhanh. Nhập 35k, 1tr5 hoặc số nguyên VND. Dùng nút nghìn/triệu trên điện thoại. Chọn một khoản gần đây để điền lại rồi kiểm tra trước khi lưu.
- Tổng quan → Quản lý hoặc Quỹ → Khoản cố định. Nhập khoản lặp hằng tháng, ngày 1–31, danh mục và số dự trù. Tháng ngắn dùng ngày cuối tháng. App nhắc trong màn hình, chỉ theo dõi dự trù tháng hiện tại và không tự ghi nợ. Dùng Ghi đã trả một lần trong tháng, có thể sửa số thực trả. Giao dịch nhập ngoài luồng này không tự khớp hóa đơn. Dừng lặp giữ nguyên chi phí đã ghi.
- Quỹ → Mục tiêu tiết kiệm. Tạo mục tiêu, góp từ tiền chung, rút về tiền chung. Các lần chuyển không tính vào thu chi. Mục tiêu giữ số dư qua kỳ chốt. Xem lịch sử trong chi tiết quỹ.
- Mức còn có thể chi hôm nay là gợi ý. Với mỗi nguồn, lấy số dư hiện tại cộng khoản chi linh hoạt hôm nay, trừ dự trù chưa trả của tháng (chỉ cho tiền chung), chia số ngày còn lại kể cả hôm nay, làm tròn xuống rồi trừ chi linh hoạt hôm nay. Cộng các kết quả không âm, bỏ qua tiết kiệm. Dự trù không khóa tiền thật trong sổ.
- Báo cáo → Thói quen chi tiêu. Mức trung bình tính cả ngày không chi, so sánh số ngày tương ứng giữa hai tháng dựa trên sổ đã nhập. Dữ liệu thiếu có thể ảnh hưởng kết quả.

Đã gỡ luồng quét QR và mở VCB. Các tính năng lập kế hoạch của V2 vẫn được giữ. Schema dữ liệu 4 tiếp tục đọc được sổ và bản sao lưu từ phiên bản VCB. Khoản chi đã xác nhận vẫn nằm trong Dòng tiền. Thông tin khoản chờ cũ chỉ được giữ trong dữ liệu/sao lưu, không tự ghi chi và không còn giao diện thanh toán.
