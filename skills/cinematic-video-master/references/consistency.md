# Chiến lược thực chiến giữ nhất quán nhân vật

> Nguyên tắc trung thực: không có mẹo prompt nào có thể ép nền tảng khóa mặt nhân vật. Tính nhất quán là “kỷ luật + xác suất”, không phải bảo đảm.

## Biện pháp hiệu quả (xếp theo mức hiệu quả thực tế)

1. **Tái sử dụng nguyên văn mô tả nhân vật**: dán nguyên văn cùng một đoạn mô tả nhân vật vào prompt của mọi phân đoạn. Viết lại mô tả là nguyên nhân hàng đầu gây đổi mặt.
2. **Ảnh tham khảo (hiệu quả yếu)**: ảnh tham khảo của video tích hợp chỉ hỗ trợ khóa mặt ở mức hạn chế. Có thể dùng, nhưng không nên kỳ vọng quá cao.
3. **Chỉ dẫn khóa mặt mạnh** (tốt hơn là không có; chỉ thêm vào đầu prompt khi có ảnh tham khảo): người trong video phải là cùng một người trong ảnh tham khảo; hình dạng khuôn mặt, ngũ quan, khoảng cách mắt/lông mày, tỷ lệ mũi/môi và đường viền gương mặt phải khớp chặt với ảnh tham khảo; xuyên suốt video không được drift, không biến thành gương mặt khác và không bị biến thành gương mặt influencer khuôn mẫu; danh tính khuôn mặt trong ảnh tham khảo là ưu tiên cao nhất.
4. **Khai báo phạm vi ảnh tham khảo**: chỉ tham chiếu phần đã nêu rõ (ví dụ “chỉ tham chiếu đặc điểm khuôn mặt, không tham chiếu trang phục, phụ kiện, kiểu tóc, bối cảnh”) để tránh mô hình sao chép lung tung.
5. **Tạo nối tiếp**: với video dài nhiều đoạn, dùng continuation token của đoạn trước để tạo chuỗi liên tiếp.
6. **Neo bằng ràng buộc phủ định**: thêm vào danh sách hạn chế các yêu cầu như “không drift khuôn mặt, không thay đổi tỷ lệ cơ thể, không biến dạng trang phục, không dị dạng ngón tay”.

## Lộ trình nâng cấp (skill này không thực hiện, chỉ thông báo cho người dùng)

- Nhu cầu khóa mặt nghiêm túc → dùng mô hình video bên thứ ba, cần người dùng xác nhận riêng.
- Nhân vật dùng lâu dài → LoRA/FaceID (phương án nặng, cần đánh giá riêng).

## Mẫu thoại trước khi thực hiện

> Tính nhất quán nhân vật của video tích hợp là điểm yếu: nhân vật có thể đổi mặt giữa các đoạn và ảnh tham khảo có thể không giống. Tôi sẽ cố gắng ổn định bằng tái sử dụng nguyên văn mô tả, tạo nối tiếp và chỉ dẫn khóa mặt mạnh, nhưng không cam kết 100%. Nếu cần khóa mặt chặt, nên dùng giải pháp bên thứ ba.
