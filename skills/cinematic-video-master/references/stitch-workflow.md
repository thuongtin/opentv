# Workflow tạo theo phân đoạn → ghép → xác minh

> V1.1-dev: mục tiêu của video dài là “giữ nhân vật và bối cảnh mạch lạc nhất có thể”, không phải “đảm bảo mạch lạc”. Không hứa nhân vật không đổi mặt xuyên các đoạn và không hứa bối cảnh không đứt quãng.

## Chia đoạn

- Chia theo nhịp tường thuật; mỗi đoạn tối đa khoảng 10 giây và thường gồm 2–3 cảnh quay.
- Khai báo quan hệ nối tiếp ở đầu prompt của từng đoạn (xem mẫu nhiều đoạn trong `prompt-template.md`).

## Tạo video

- Tạo đoạn đầu tiên như bình thường với bộ `reference_images` (nếu có) và lưu file phân đoạn đầu (`<topic>-seg1.mp4`).
- Đoạn N+1 trên OpenTV / Muse Pool: dùng một trong hai cách được hỗ trợ thay vì tham số continuation token (không có trong hợp đồng API OpenTV):
  1. Truyền clip đoạn trước qua `video_mode: "extend"` (`reference_videos`) hoặc trích xuất frame cuối của đoạn trước làm `input_reference` (first-frame) để nối chuyển động.
  2. Hoặc tạo phân đoạn độc lập với cùng `reference_images` và mô tả nhất quán nhân vật/ánh sáng, sau đó ghép bằng `opentv_stitch_video` / FFmpeg.
- Xác nhận kích thước/tỷ lệ của các đoạn giống nhau. Nếu không khớp, không ghép trực tiếp.

## Ghép video

- Dùng công cụ xử lý video cục bộ hiện có để ghép lossless: nếu cùng codec và cùng kích thước thì ghép trực tiếp; nếu một đoạn khác kích thước thì chuẩn hóa/transcode trước rồi mới ghép.
- Sau khi ghép, kiểm tra tổng thời lượng của thành phẩm.

## Xác minh

- Trích xuất frame thủ công cho từng đoạn để kiểm tra nhân vật/trang phục/bối cảnh có đúng prompt không. Không dùng script bên thứ ba để trích xuất frame.
- Với thành phẩm ghép, trích xuất frame ngay trước và sau điểm nối mỗi đoạn, cùng các nhịp tường thuật quan trọng: kiểm tra đổi mặt, trang phục thay đổi bất thường và bối cảnh đứt quãng.
- Viết kết luận theo cấu trúc: nội dung đúng prompt / nội dung sai lệch / phỏng đoán nguyên nhân. Chi tiết âm thanh và chuyển động chưa xác minh được phải xếp vào “chờ người dùng nghiệm thu cuối”.

## Bàn giao

- Giữ lại các file phân đoạn (người dùng có thể muốn xem riêng từng đoạn) và dùng file đã ghép làm bản bàn giao chính.
- Lưu trong thư mục thí nghiệm theo ngày của workspace, đặt tên `<topic>-segN.mp4` / `<topic>-full.mp4`.
