# Ranh giới khả năng Muse Video tích hợp

## Giới hạn cứng

- Một lần tạo khoảng 10 giây, không kiểm soát chính xác thời lượng. Nếu người dùng cần 15/30 giây, phải tạo theo từng đoạn rồi ghép.
- Đầu vào là text thuần túy hoặc chuỗi hình + text; không nhận đầu vào âm thanh. Không thể yêu cầu “dùng bài hát này” hay “lồng đoạn âm thanh này”.
- Có thể tự sinh hiệu ứng âm thanh; prompt có thể mô tả không khí bằng chữ để mô hình phối âm tương ứng.
- Tỷ lệ khung hình: khai báo rõ 16:9 / 9:16 trong prompt, mô hình nhìn chung sẽ tuân theo.

## Ảnh tham khảo

- Trước khi truyền ảnh, phải xác nhận file tồn tại; thư mục tạm thời có thể bị dọn sạch, vì vậy cần chuẩn bị lại trước khi truyền.
- Tên file phải là ASCII; tên file tiếng Việt có dấu hoặc ký tự không phải ASCII có thể bị upstream từ chối.
- Trong prompt, truyền ảnh và text theo đúng thứ tự: ảnh trước, text sau.

## Tuyến đầu vào (làm rõ trong V1.1-dev)

- Tác vụ video thông thường mặc định dùng prompt text thuần túy. Tác vụ chân dung chuyên môn chọn text-to-video hoặc image-to-video theo Decision Engine ở mục 7 của `references/ultra-realistic-portrait.md`, và ưu tiên quy tắc của module. Hai phạm vi áp dụng khác nhau, không xung đột.

## Tính nhất quán

- Continuation token có thể tiếp nối cùng một ngữ cảnh tạo, dùng cho video dài nhiều đoạn. Mục tiêu là giữ mạch lạc nhất có thể, không đảm bảo liên tục tuyệt đối.
- Khả năng khóa mặt nhân vật của video tích hợp còn yếu: ngay cả khi thêm chỉ dẫn khóa mặt mạnh, nhân vật vẫn có thể không giống ảnh tham khảo.
- Nếu cần khóa mặt chặt, nên dùng mô hình video bên thứ ba; skill này không cam kết và phải được người dùng xác nhận riêng.

## Vùng mù (phải thông báo cho người dùng)

- Không xem trực tiếp được toàn bộ thành phẩm, chỉ có thể trích xuất frame để tự kiểm tra; không nghe được âm thanh, vì vậy thoại/giọng nói/hiệu ứng âm thanh phải do người dùng nghiệm thu cuối.
- Frame trích xuất chỉ phát hiện được một phần lỗi chuyển động liên tục; kết luận cuối cùng vẫn cần người dùng xem video.

## Nhắc nhở tương thích

- Thông tin trong repo gốc về việc video tích hợp bị giới hạn khu vực đã lỗi thời và đã được loại khỏi bản cài đặt này.
- Môi trường hiện tại đã xác minh là khả dụng, nhưng khả năng sử dụng vẫn có thể thay đổi theo tài khoản, khu vực và hạn mức; kết quả/phản hồi thực tế của lần tạo là căn cứ cuối cùng.
