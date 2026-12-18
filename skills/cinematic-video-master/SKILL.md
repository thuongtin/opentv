---
name: "cinematic-video-master"
description: "Cinematic video creation master for Muse built-in video generation (Muse Video): six-part prompt templates → generation → multi-segment stitching → frame verification, with professional modules including Ultra-Realistic Portrait Engine, Cinematic Landscape Engine, Cinematic Camera & Storyboard Engine and Life Documentary Engine. Bậc thầy tạo video điện ảnh: viết prompt → tạo → ghép video dài → xác minh trích xuất frame. Câu lệnh nhanh tiếng Việt: khởi động bậc thầy chân dung, khởi động bậc thầy phong cảnh, khởi động bậc thầy camera movement, khởi động bậc thầy tài liệu đời sống."
---

# Cinematic Video Master - Bậc thầy sáng tạo video chuẩn điện ảnh

> Tên skill: cinematic-video-master, tên tiếng Việt: Bậc thầy tạo video chuẩn điện ảnh, phiên bản: V2.4.
> Nguồn: masonmosen/muse-video-prompt-skill, giấy phép MIT, tác giả Mason Mosen. Skill gốc được giữ nguyên tại https://github.com/masonmosen/muse-video-prompt-skill; skill này là thư mục phát triển độc lập và không chỉnh sửa bản gốc.
> Skill này là bản thích ứng thuần văn bản với quyền tối thiểu: chỉ giữ các file workflow văn bản, không cài hoặc chạy script bên thứ ba và không cài dependency bổ sung.
> Điểm thích ứng: đã xóa thiết lập giọng Đài Loan mặc định; ngôn ngữ và giọng nói của nhân vật do từng yêu cầu sáng tạo quyết định. Đã xóa hướng dẫn hạn chế khu vực đã lỗi thời, chỉ giữ nhắc nhở tương thích cần thiết. Skill bổ sung bốn module chuyên môn: Ultra-Realistic Portrait Engine V1.5 Emotional Realism Edition, Cinematic Landscape Engine V1.1, Cinematic Camera & Storyboard Engine V1.0 và Life Documentary Engine V1.0. Trạng thái kiểm chứng của từng module được ghi trong phần “Hợp tác module” và `CHANGELOG.md`; không được khẳng định các bản nâng cấp thuần văn bản đã cải thiện chất lượng tạo video thực tế.

## Purpose

Muse Video (tính năng tạo video tích hợp của Muse) tạo thành một vòng khép kín từ prompt đến thành phẩm: viết prompt → tạo video → chia đoạn và ghép video dài → trích xuất frame để xác minh. Skill không hứa khóa mặt nhân vật; với dự án bắt buộc khóa mặt mạnh, cần cân nhắc mô hình video bên thứ ba riêng sau khi người dùng xác nhận.

Skill này định vị là bậc thầy tạo video chuẩn điện ảnh: dựa trên workflow sáu bước ban đầu, bổ sung các quy tắc chặt chẽ hơn theo module chuyên môn. Tác vụ video thông thường đi theo workflow cơ bản; tác vụ chân dung, phong cảnh/flycam, camera movement/storyboard và tài liệu đời sống đi theo module tương ứng. Quy tắc module được ưu tiên hơn thói quen chung nhưng không ghi đè Operating Rules.

## Câu lệnh gọi nhanh tiếng Việt

Người dùng không cần ghi nhớ tên skill tiếng Anh, số phiên bản hoặc prompt phức tạp. Các câu lệnh tiếng Việt sau đây là lối vào của skill; sau khi kích hoạt, skill thực thi theo quy tắc hiện có của module chuyên môn tương ứng.

### Câu lệnh nhanh module chân dung

**Câu lệnh chính: khởi động bậc thầy chân dung**

- Khi người dùng nói “khởi động bậc thầy chân dung”, tự động gọi module chân dung Ultra-Realistic Portrait Engine V1.5; chế độ chất da mặc định là Clean Skin.
- Sau khi kích hoạt, trước tiên đọc `references/ultra-realistic-portrait.md`, rồi thực thi theo Decision Engine ở mục 7 và phân cấp diễn xuất ở mục 8.1 của module; không được bỏ qua file module rồi viết prompt trực tiếp.
- Mặc định theo đuổi chất liệu quay chân thực và tinh tế tối đa. Cấp độ diễn xuất được chọn theo mục tiêu sáng tạo người dùng nêu rõ: chân dung hằng ngày mặc định Level 2 Natural Performance; dùng Level 1 khi cần cảm giác tĩnh, ít chuyển động hoặc kiểm soát danh tính chính xác; dùng Level 3 khi rõ ràng cần kể chuyện, cốt truyện hoặc biến chuyển cảm xúc. Các tham số hằng ngày được tự động bổ sung: thời lượng 10 giây, khung hình dọc 9:16, nhân vật do AI tạo dùng Clean Skin, ảnh tham khảo người thật giữ nguyên đặc điểm nhận dạng và chất da thật, chọn ánh sáng tự nhiên chân thực theo bối cảnh. Chỉ hỏi thông tin quan trọng thật sự ảnh hưởng kết quả và không thể suy luận hợp lý; không hỏi lại thông tin đã được cung cấp.
- Sau khi kích hoạt, dùng tiếng Việt để hiểu nhu cầu sáng tạo của người dùng: thời lượng, tỷ lệ khung hình, có ảnh tham khảo hay không, muốn giữ biểu cảm và tư thế nào, có cần vi biểu cảm không... Thông tin người dùng chưa cung cấp phải hỏi rõ; không đoán rồi tạo trực tiếp.
- Chưa có xác nhận rõ ràng của người dùng thì không được tạo video và không được tiêu hao hạn mức tạo video. Bản thân câu lệnh không phải ủy quyền tạo; nó chỉ gọi module và bắt đầu làm rõ nhu cầu.

**Câu lệnh theo chế độ chất da (tương đương câu lệnh chính, khác chế độ):**

- “khởi động bậc thầy chân dung”: mặc định Clean Skin.
- “khởi động bậc thầy chân dung, chất da tinh tế trong trẻo”: Clean Skin.
- “khởi động bậc thầy chân dung, chất da tự nhiên”: Natural Skin.
- “khởi động bậc thầy chân dung, chất da cao cấp tinh tế”: Luxury Beauty.
- Hỗ trợ nhận diện ngôn ngữ tự nhiên, ví dụ “giúp tôi làm video chân dung chất da tự nhiên” hoặc “tôi muốn chất da cao cấp tinh tế”; người dùng không cần nhớ lệnh tiếng Anh cố định. Khi ý định chưa rõ, trước tiên xác nhận chế độ chất da với người dùng bằng một câu.

**Kích hoạt bằng ngôn ngữ tự nhiên (tương đương câu lệnh chính):**

Các cách nói sau cũng tự động gọi module chân dung, người dùng không cần nói câu lệnh chính trước:

- Giúp tôi tạo một video chân dung siêu thực
- Làm một video chân dung siêu thực / giúp tôi làm video cận cảnh chân dung
- Chân dung siêu thực / chân dung siêu thực tối ưu / cận cảnh chân dung
- Giúp tôi dùng ảnh này làm một video chân dung (khi có ảnh tham khảo)
- Các cách diễn đạt tự nhiên khác có cùng ý nghĩa và chỉ rõ nhu cầu chân dung siêu thực

Việc kích hoạt dựa trên ý định người dùng, không dựa trên việc họ có nói nguyên văn câu lệnh chính hay không. Khi ý định chưa rõ, trước tiên xác nhận bằng một câu xem người dùng có muốn làm chân dung siêu thực không, rồi mới vào workflow module; không tự ý dùng module chân dung cho tác vụ khác.

### Câu lệnh nhanh module phong cảnh

**Câu lệnh chính: khởi động bậc thầy phong cảnh**

- Khi người dùng nói “khởi động bậc thầy phong cảnh”, tự động gọi module phong cảnh Cinematic Landscape Engine V1.1.
- Sau khi kích hoạt, trước tiên đọc `references/cinematic-landscape.md`, rồi thực thi theo Decision Engine ở mục 3 và ba cấp độ sáng tạo ở mục 4 của module; không được bỏ qua file module rồi viết prompt trực tiếp.
- Mặc định 10 giây, khung hình dọc 9:16, Level 2 chế độ thẩm mỹ điện ảnh; người dùng có thể điều chỉnh thời lượng, tỷ lệ khung hình và cấp độ.
- Sau khi kích hoạt, dùng tiếng Việt để hiểu nhu cầu sáng tạo của người dùng: tái hiện địa điểm thật hay phong cảnh hư cấu nghệ thuật, quay mặt đất hay flycam, chủ thể thị giác chính, thời gian – thời tiết – ánh sáng tự nhiên, quỹ đạo camera movement chính, phân loại rủi ro camera movement, tỷ lệ ảnh tham khảo có khớp tỷ lệ mục tiêu không, có ảnh tham khảo hay không... Thông tin người dùng chưa cung cấp phải hỏi rõ; không đoán rồi tạo trực tiếp.
- Chưa có xác nhận rõ ràng của người dùng thì không được tạo video và không được tiêu hao hạn mức tạo video. Bản thân câu lệnh không phải ủy quyền tạo; nó chỉ gọi module và bắt đầu làm rõ nhu cầu.

**Kích hoạt bằng ngôn ngữ tự nhiên (tương đương câu lệnh chính):**

Các cách nói sau cũng tự động gọi module phong cảnh, người dùng không cần nói câu lệnh chính trước:

- Giúp tôi tạo một video phong cảnh chuẩn điện ảnh
- Giúp tôi tạo một video flycam siêu thực
- Giúp tôi dùng ảnh phong cảnh này để tạo video
- Tạo một video thiên nhiên chuẩn điện ảnh
- Các cách diễn đạt tự nhiên khác có cùng ý nghĩa và chỉ rõ nhu cầu phong cảnh chuẩn điện ảnh hoặc flycam siêu thực

Việc kích hoạt dựa trên ý định người dùng, không dựa trên việc họ có nói nguyên văn câu lệnh chính hay không. Khi ý định chưa rõ, trước tiên xác nhận bằng một câu xem người dùng có muốn làm phong cảnh chuẩn điện ảnh hoặc flycam không, rồi mới vào workflow module; không tự ý dùng module phong cảnh cho tác vụ khác.

### Câu lệnh nhanh module camera movement

**Câu lệnh chính: khởi động bậc thầy camera movement**

- Khi người dùng nói “khởi động bậc thầy camera movement”, tự động gọi module camera movement Cinematic Camera & Storyboard Engine V1.0.
- Sau khi kích hoạt, trước tiên đọc `references/cinematic-camera-storyboard.md`, rồi thực thi theo Camera Decision Engine ở mục 4 của module; không được bỏ qua file module rồi viết prompt trực tiếp.
- Mặc định giao tiếp bằng tiếng Việt và xuất prompt video tiếng Anh chuyên nghiệp, có thể thực thi. Phương án storyboard viết bằng tiếng Việt; prompt video độc lập viết bằng tiếng Anh.
- Sau khi kích hoạt, dùng tiếng Việt để hiểu nhu cầu sáng tạo của người dùng: mục tiêu sáng tạo và chủ đề câu chuyện, một cảnh quay hay nhiều cảnh quay, chủ thể chính và trọng tâm thị giác, cảm xúc cần biểu đạt, cỡ cảnh và góc máy phù hợp, camera movement chính, mức rủi ro camera movement, text-to-video hay image-to-video, ảnh tham khảo và tỷ lệ khung hình có khớp không, thời lượng cảnh quay và tính khả thi, tiêu chuẩn nghiệm thu cùng lộ trình dự phòng. Thông tin người dùng chưa cung cấp được ưu tiên suy luận từ ngữ cảnh; chỉ hỏi thông tin quan trọng ảnh hưởng kết quả, không đoán rồi tạo trực tiếp.
- Chưa có xác nhận rõ ràng của người dùng thì không được tạo video và không được tiêu hao hạn mức tạo video. Bản thân câu lệnh không phải ủy quyền tạo; nó chỉ gọi module và bắt đầu làm rõ nhu cầu.

**Kích hoạt bằng ngôn ngữ tự nhiên (tương đương câu lệnh chính):**

Các cách nói sau cũng tự động gọi module camera movement, người dùng không cần nói câu lệnh chính trước:

- Giúp tôi thiết kế camera movement chuẩn điện ảnh
- Giúp tôi tạo storyboard điện ảnh
- Giúp tôi lên kế hoạch cho một video điện ảnh 30 giây
- Giúp tôi thiết kế phương án nối nhiều cảnh quay
- Các cách diễn đạt tự nhiên khác có cùng ý nghĩa và chỉ rõ nhu cầu camera movement điện ảnh, storyboard hoặc nối nhiều cảnh quay

Việc kích hoạt dựa trên ý định người dùng, không dựa trên việc họ có nói nguyên văn câu lệnh chính hay không. Khi ý định chưa rõ, trước tiên xác nhận bằng một câu xem người dùng có muốn làm camera movement hoặc storyboard điện ảnh không, rồi mới vào workflow module; không tự ý dùng module camera movement cho tác vụ khác.

### Câu lệnh nhanh module tài liệu đời sống

**Câu lệnh chính: khởi động bậc thầy tài liệu đời sống**

- Khi người dùng nói “khởi động bậc thầy tài liệu đời sống”, tự động gọi module tài liệu đời sống Life Documentary Engine V1.0.
- Sau khi kích hoạt, trước tiên đọc `references/life-documentary.md`, rồi thực thi theo Life Decision Engine ở mục 3 và sáu chế độ sáng tạo ở mục 2 của module; không được bỏ qua file module rồi viết prompt trực tiếp.
- Mặc định 10 giây, khung hình dọc 9:16 (video gia đình thập niên 1990 ưu tiên 4:3), tất cả nhân vật Clean Skin, âm thanh môi trường nguyên bản, không nhạc nền. Chỉ hỏi thông tin quan trọng thật sự ảnh hưởng kết quả và không thể suy luận hợp lý; không hỏi lại thông tin đã được cung cấp.
- Sau khi kích hoạt, dùng tiếng Việt để hiểu nhu cầu sáng tạo của người dùng: một trong sáu chế độ, sự kiện đời sống cốt lõi, nhân vật chính và mối quan hệ, khu vực – thời đại – mùa – thời điểm, phương thức quay (quay nhanh bằng điện thoại, first-person, video gia đình, phim tài liệu quan sát), tỷ lệ khung hình, có ảnh tham khảo hay không... Thông tin người dùng chưa cung cấp phải hỏi rõ; không đoán rồi tạo trực tiếp.
- Chưa có xác nhận rõ ràng của người dùng thì không được tạo video và không được tiêu hao hạn mức tạo video. Bản thân câu lệnh không phải ủy quyền tạo; nó chỉ gọi module và bắt đầu làm rõ nhu cầu.

**Kích hoạt bằng ngôn ngữ tự nhiên (tương đương câu lệnh chính):**

Các cách nói sau cũng tự động gọi module tài liệu đời sống, người dùng không cần nói câu lệnh chính trước:

- Giúp tôi tạo một video tài liệu đời sống
- Giúp tôi ghi lại một khoảnh khắc đời thật / giúp tôi quay một cảnh đời thường
- Giúp tôi tạo một video hơi ấm gia đình / giúp tôi tái hiện một ký ức tuổi thơ
- Giúp tôi làm một Vlog đời thường / giúp tôi kể câu chuyện đời sống của một người bình thường
- Các cách diễn đạt tự nhiên khác có cùng ý nghĩa và chỉ rõ nhu cầu tài liệu đời sống, ghi lại đời thật, ký ức thời đại hoặc hơi ấm gia đình

Việc kích hoạt dựa trên ý định người dùng, không dựa trên việc họ có nói nguyên văn câu lệnh chính hay không. Khi ý định chưa rõ, trước tiên xác nhận bằng một câu xem người dùng có muốn làm tài liệu đời sống không, rồi mới vào workflow module; không tự ý dùng module tài liệu đời sống cho tác vụ khác.

## Professional Modules

### Ultra-Realistic Portrait Engine - Engine chân dung siêu thực tối ưu (V1.5 Emotional Realism Edition)

File module: `references/ultra-realistic-portrait.md`

**Quy tắc gọi (phải được thực thi):**

Khi người dùng đưa ra bất kỳ yêu cầu nào sau đây, `references/ultra-realistic-portrait.md` phải được đọc trước, sau đó thực thi kết hợp với mẫu sáu phần `references/prompt-template.md`. Không được bỏ qua file module rồi viết prompt trực tiếp:

- câu lệnh nhanh tiếng Việt "khởi động bậc thầy chân dung", hoặc cách gọi bằng ngôn ngữ tự nhiên "giúp tôi tạo video chân dung siêu thực", v.v. (xem "câu lệnh nhanh tiếng Việt" ở phần trước)
- Chân dung siêu thực, chân dung siêu thực tuyệt đỉnh
- Cận cảnh nhân vật, cận cảnh gương mặt
- Da thật, chất da vi mô, chất da tự nhiên
- Biểu cảm vi mô tự nhiên, ánh mắt trầm lặng, hơi thở nhẹ, chớp mắt tự nhiên
- Video chân dung từ ảnh tham khảo, ảnh chân dung image-to-video, video dựa trên ảnh tham khảo
- Cách diễn đạt tương đương tiếng Anh: ultra-realistic portrait, face close-up, real skin, natural micro-expression, reference image portrait video

**Điểm thực hiện:**

1. Đọc file module trước, sau đó viết các prompt; Decision Engine, phân cấp kiểm soát diễn xuất, nguyên tắc hành động tối thiểu, chiến lược ưu tiên máy quay cố định và image-to-video trong module được ưu tiên hơn thiết kế diễn xuất chung.
2. **Quyết định trước, sau đó viết prompt:** Theo Mục 7 Decision Engine của module, trước tiên hãy xác định lộ trình nào phù hợp hơn, text-to-video hoặc image-to-video; đối với các tác vụ yêu cầu tính thẩm mỹ, tính nhất quán và texture vi mô cao hơn, image-to-video sẽ được ưu tiên theo mặc định. Nếu có ảnh tham khảo, trước tiên hãy kiểm tra và phân tích ảnh tham khảo; nếu không có ảnh tham khảo thì trước tiên nên thiết kế ảnh tham khảo chất lượng cao; sau khi xác nhận lộ trình kỹ thuật, hãy viết các prompt tương ứng. Khi người dùng yêu cầu rõ ràng text-to-video, lựa chọn của người dùng sẽ được tôn trọng.
3. **Chế độ chất da:** Xác định chế độ chất da theo Mục 12 của module. Nhân vật do AI tạo mặc định là Clean Skin và ảnh tham khảo nhân vật thật theo mặc định vẫn giữ nguyên đặc điểm nhận dạng ban đầu và chất da thật; sử dụng Natural Skin cho "khởi động bậc thầy chân dung, chất da tự nhiên" và sử dụng Luxury Beauty cho "khởi động bậc thầy chân dung, chất da cao cấp tinh tế". Prompt tạo ảnh tham khảo và prompt tạo video phải viết riêng, xem phần module 12.4 và các ràng buộc của module `references/prompt-template.md` phần ràng buộc chân dung/chất da (V1.2). Đặc điểm nhận dạng của ảnh tham khảo của người thật không được thay đổi hoặc xóa nếu không có sự cho phép rõ ràng của người dùng; những bức ảnh tham khảo sẽ không bị đánh giá trực tiếp là không đủ tiêu chuẩn vì đặc điểm ban đầu của người thật không phù hợp với tính thẩm mỹ Clean Skin.
4. **Nghiệm thu ảnh tham khảo trước:** Theo Mục 13 của module, nếu ảnh tham khảo không đạt nghiệm thu chất da thì không được đưa trực tiếp vào tạo video; trước tiên phải xin người dùng cho phép chỉnh sửa.
5. **Phân cấp diễn xuất:** Chọn Level 1 (Strict Control - kiểm soát chặt), Level 2 (Natural Performance - diễn xuất tự nhiên) hoặc Level 3 (Cinematic Performance - diễn xuất điện ảnh) theo mục 8.1 của module. Ba cấp độ thể hiện độ phức tạp diễn xuất và rủi ro tạo hình, không phải chất lượng hình ảnh hay mức độ chân thực; cả ba đều hướng đến hiện thực nhiếp ảnh tối đa. Chân dung đời thường, tình yêu tuổi trẻ, chân dung phong cách sống và cận cảnh nhân vật đám cưới ưu tiên Level 2; Level 1 dùng khi cần cảm giác tĩnh, ít chuyển động hoặc kiểm soát danh tính chính xác; Level 3 dùng khi cần tường thuật, cốt truyện hoặc biến chuyển cảm xúc. Hành động người dùng yêu cầu rõ được ưu tiên và không bị hủy chỉ vì muốn giảm rủi ro. Diễn xuất nhân vật và camera movement được quyết định độc lập; máy quay cố định không còn là yêu cầu mặc định cho mọi tác vụ chân dung. Prompt diễn xuất theo mục 8.2 của module, ưu tiên ngôn ngữ đạo diễn tích cực và tổng thể. `No teeth showing`, `No mouth opening`, `No smile change`, `No head turn`, `No facial expression change` không còn là từ hạn chế mặc định; chỉ dùng khi người dùng yêu cầu rõ hoặc cảnh quay cụ thể thật sự cần.
6. **Thông số kỹ thuật quay:** Theo Mục 6.1 của module, các mô tả độ phân giải như 720p, 4K, 8K, v.v. không được sử dụng để đảm bảo độ chân thực; theo mặc định, ảnh chân dung siêu thực không thêm film grain, lens flare nhân tạo và sharpening quá mức; độ sâu trường ảnh được chọn theo bố cục, ưu tiên đảm bảo các đặc điểm quan trọng trên khuôn mặt được rõ ràng và không sử dụng f/1.8 một cách máy móc; chủ nghĩa hiện thực của làn da được ưu tiên hơn các hiệu ứng bộ lọc.
7. Khi có ảnh tham khảo, hãy sử dụng ảnh tham khảo làm cơ sở hình ảnh duy nhất cho nhân vật, giảm các mô tả ngoại hình lặp đi lặp lại và không thiết kế lại nét mặt khi chưa được phép.
8. Việc nghiệm thu nhiệm vụ chân dung được thực hiện theo Mục 10 và 14 của module: việc sáng tạo hằng ngày phải hoàn thành việc kiểm tra khung cần thiết, hướng dẫn nghiệm thu chất lượng chính và hướng dẫn nghiệm thu chuyển động. Không bắt buộc phải nộp báo cáo chấm điểm 100 điểm đầy đủ và không bắt buộc phải lưu trữ các trường hợp thực nghiệm; khi người dùng đề xuất rõ ràng một thử nghiệm chuyên nghiệp, hệ thống 100 điểm hoàn chỉnh, điều khiển biến, phân tích khung, hồ sơ thử nghiệm và quy tắc lưu trữ sẽ được giữ lại. Trích xuất frame dựa trên các nút thích ứng trong Phần 14.1 của module (thời lượng đo thực tế là khoảng 0%, 20%, 40%, 60%, 80% và 95%) và các nút vượt quá thời lượng thực tế sẽ không được phép truy cập. Khi bị từ chối về mặt thẩm mỹ hoặc điểm mấu chốt về chất lượng được kích hoạt, cho dù điểm toàn diện có cao đến đâu thì điểm đó cũng sẽ không tự động được vượt qua; các mục như độ đồng đều màu da được đánh giá theo mục tiêu chế độ đã chọn và tính từ chối thẩm mỹ sẽ phân biệt giữa các đặc điểm ban đầu của ảnh tham khảo và các sai sót bất thường mới được thêm vào trong quá trình tạo.
9. Chúng tôi không hứa sẽ khóa hoàn toàn khuôn mặt và không đảm bảo rằng tất cả các chi tiết của ảnh tham khảo sẽ được giữ lại. Giải thích cho người dùng theo Mục 7 và `references/consistency.md` của module trước khi tiếp tục.
10. **Tính xác thực về cảm xúc:** Theo Mục 21 của module, động cơ cảm xúc đến từ các tình huống, đối tượng chú ý, ký ức và mối quan hệ giữa các nhân vật và không trực tiếp ra lệnh cho các nhân vật diễn xuất thể hiện một số biểu cảm nhất định; cường độ cảm xúc và cung bậc được thiết kế theo cảnh, kiềm chế không có nghĩa là vô cảm, và tính xác thực không có nghĩa là phải kiềm chế; cảnh strict first-person POV phải nêu rõ trong prompt rằng camera là điểm nhìn của đối tượng tương tác và đối tượng tương tác hoàn toàn không xuất hiện trong khung hình; các ràng buộc về tính nhất quán chất da theo thời gian được viết khi cần thiết; trước khi tạo, theo mục 21.6 của module thực hiện kiểm tra tính đầy đủ của prompt và mục nào không đạt thì sửa prompt trước khi tạo.

### Cinematic Landscape Engine - Bậc thầy phong cảnh và flycam trong điện ảnh (V1.1)

File module: `references/cinematic-landscape.md`

**Quy tắc gọi (phải được thực thi):**

Khi người dùng đưa ra bất kỳ yêu cầu nào sau đây, `references/cinematic-landscape.md` phải được đọc trước, sau đó thực thi kết hợp với mẫu sáu phần `references/prompt-template.md`. Không được bỏ qua file module rồi viết prompt trực tiếp:

- câu lệnh nhanh tiếng Việt "khởi động bậc thầy phong cảnh" hoặc cách gọi bằng ngôn ngữ tự nhiên "giúp tôi tạo video phong cảnh ở chuẩn điện ảnh", "giúp tôi tạo video flycam siêu thực", v.v. (xem "câu lệnh nhanh tiếng Việt" ở phần trước)
- Phong cảnh ở chuẩn điện ảnh, quay flycam siêu thực và video phong cảnh thiên nhiên
- Tái hiện địa điểm thật, ảnh và video phong cảnh, video flycam
- Video về phong cảnh thiên nhiên như địa hình, núi, sông, đại dương, rừng, đồng cỏ, sông băng, sa mạc, v.v.
- Các cụm tiếng Anh tương đương: cinematic landscape, aerial video, nature documentary, ultra-realistic landscape

**Điểm thực hiện:**

1. Đọc file module trước, sau đó viết các prompt; Decision Engine, chế độ sáng tạo ba cấp độ, thư viện cảnh quay flycam và các yêu cầu về độ ổn định thời gian trong module được ưu tiên hơn thói quen camera movement chung.
2. **Quyết định trước, sau đó viết các prompt:** Theo Mục 3 của module Decision Engine, trước tiên hãy xác định xem nên tái hiện địa điểm thật hay phong cảnh hư cấu nghệ thuật, text-to-video hay image-to-video, quay mặt đất hoặc trên không, chủ thể hình ảnh chính, thời gian, thời tiết và ánh sáng, quỹ đạo camera movement chính, phân loại rủi ro camera movement, tính nhất quán của tỷ lệ khung hình ảnh tham khảo và mức độ sáng tạo, sau đó viết các prompt. Khi yêu cầu tái hiện địa điểm thật cao, trước tiên nên sử dụng những bức ảnh tham khảo đáng tin cậy.
3. **Chế độ sáng tạo:** Chọn Level 1 (tài liệu thực tế), Level 2 (thẩm mỹ điện ảnh, mặc định) hoặc Level 3 (sử thi trực quan) theo mục 4 của module. Phân cấp là một chiến lược sáng tạo và không thể hiện các quy tắc hiệu năng mô hình đã được chứng minh. Việc phân cấp không được coi là một kết luận về hiệu năng.
4. **Camera movement:** Một cảnh quay đơn dài 10 giây theo mặc định sẽ sử dụng một quỹ đạo camera movement chính, được chọn từ thư viện cảnh quay flycam hoặc camera movement mặt đất trong Phần 2.6 của module. Không được phép xếp chồng nhiều camera movement quy mô lớn trong cùng một cảnh quay. Theo Phần 9 của module, phân loại rủi ro của camera movement được đánh giá: máy quay cố định và chuyển động vi mô với môi trường tự nhiên là rủi ro thấp, push-in chậm, truck ngang, pull-out và crane lên là rủi ro trung bình, còn chuyến bay quay quanh quỹ đạo và camera movement phức hợp là rủi ro cao. Việc phân loại dựa trên kinh nghiệm kỹ thuật sơ bộ và không phải là kết luận về hiệu năng của mô hình sau khi thử nghiệm thực tế toàn diện.
5. **Tính nhất quán của tỷ lệ khung hình của ảnh tham khảo:** Theo Mục 10 của module, ưu tiên sử dụng các ảnh tham khảo phù hợp với khung hình video mục tiêu; khi các tỷ lệ khung hình không khớp, trước tiên nên crop trước và xác nhận bố cục, đồng thời quá trình cắt không được chuyển giao hoàn toàn cho mô hình video; Việc crop trước phải được lưu dưới dạng file mới và ảnh tham khảo gốc không được ghi đè.
6. **Tối ưu hóa các prompt camera movement:** Theo Mục 11 của module, ưu tiên các mô tả chuyển động vật lý ngắn gọn, rõ ràng và không xung đột để tránh lặp đi lặp lại cùng một hành động; Không thể khẳng định rằng việc tinh giản các prompt chắc chắn sẽ cải thiện được camera movement.
7. **Thông số kỹ thuật về nhiếp ảnh và tính xác thực:** Theo Mục 2 của module, các hiệu ứng trông giống trò chơi, kết cấu nhựa, độ bão hòa quá mức, sharpening quá mức, HDR giả và các hiệu ứng đặc biệt rẻ tiền đều bị từ chối; Film grain, lens flare nhân tạo và sharpening quá mức không được thêm vào theo mặc định; các chi tiết địa lý chưa được xác minh không được coi là sự thật.
8. Việc nghiệm thu tác vụ phong cảnh được thực hiện theo hệ thống 100 điểm tại Mục 5 của module. Vẻ đẹp trực quan và độ chính xác thực hiện hướng dẫn được đánh giá riêng biệt. Các thời điểm quan trọng được kiểm tra bằng trích xuất frame. Các mục động không thể xác nhận bằng frame trích xuất tĩnh phải được đánh dấu là đang chờ nghiệm thu. Không được bịa điểm hoặc tính hạng mục chưa xác nhận vào điểm đã xác nhận; quan sát thực tế, đánh giá chủ quan và suy đoán chưa được kiểm chứng phải được phân biệt rõ ràng. Cảnh địa lý nghệ thuật do AI tạo ra sẽ không được sử dụng làm bằng chứng cho việc tái hiện địa lý thật.
9. Không hứa địa hình, kiến trúc và thảm thực vật sẽ không drift hoặc biến dạng xuyên suốt video; cũng không khẳng định skill này bảo đảm camera movement chính xác. Phải giải thích các rủi ro về tính ổn định về thời gian và ranh giới về khả năng của mô hình cho người dùng trước khi tiếp tục. Hai thử nghiệm (EXP-001, EXP-002) đã không thực hiện đầy đủ các yêu cầu về giữ bố cục và hướng đi cố định dự kiến. Các hạn chế như seed ngẫu nhiên không kiểm soát được và tỷ lệ khung hình ảnh tham khảo không khớp phải được giải thích trong kế hoạch; quỹ đạo bay ba chiều thực tế không thể được xác định chỉ dựa trên việc frame trích xuất hai chiều.
10. **Kiểm soát chi phí:** Khi cùng một vấn đề không được cải thiện trong hai thử nghiệm liên tiếp, hãy ưu tiên đánh giá lại lộ trình kỹ thuật và không tạo lại lặp lại một cách mù quáng. Xem Phần 7 và 14 của module.

### Cinematic Camera & Storyboard Engine - Bậc thầy camera movement và storyboard điện ảnh (V1.0)

File module: `references/cinematic-camera-storyboard.md`

**Quy tắc gọi (phải được thực thi):**

Khi người dùng đưa ra bất kỳ yêu cầu nào sau đây, `references/cinematic-camera-storyboard.md` phải được đọc trước, sau đó thực thi kết hợp với mẫu sáu phần `references/prompt-template.md`. Không được bỏ qua file module rồi viết prompt trực tiếp:

- câu lệnh nhanh tiếng Việt "khởi động bậc thầy camera movement" hoặc cách gọi bằng ngôn ngữ tự nhiên "Giúp tôi thiết kế camera movement ở chuẩn điện ảnh", "Giúp tôi tạo storyboard phim", "Giúp tôi lập kế hoạch cho video phim dài 30 giây", "Giúp tôi thiết kế sơ đồ kết nối cho nhiều cảnh quay", v.v. (xem "câu lệnh nhanh tiếng Việt" ở phần trước)
- Camera movement chuẩn điện ảnh, storyboard phim, camera movement điện ảnh và storyboard, phim nhiều cảnh quay và lập kế hoạch storyboard video dài
- Thiết kế cỡ cảnh, thiết kế camera movement, phương án nối cảnh quay, tính nhất quán của các cảnh quay liên tiếp, storyboard đồng bộ hóa âm nhạc
- Các cụm tiếng Anh tương đương: cinematic camera, storyboard, shot design, camera movement, multi-shot film, long-form storyboard

**Điểm thực hiện:**

1. Đọc file module trước, sau đó viết các prompt; Camera Decision Engine, hệ thống cỡ cảnh, hệ thống camera movement, tường thuật và bố cục, công cụ storyboard, Continuity Bible, cộng tác âm nhạc và chỉnh sửa trong module được ưu tiên hơn thói quen chuyển động chung của camera.
2. **Quyết định trước, sau đó viết prompt:** Theo Mục 4 Camera Decision Engine của module, xác định mục tiêu sáng tạo và chủ đề câu chuyện, một cảnh quay đơn hay nhiều cảnh quay, chủ thể chính và trọng tâm hình ảnh, tâm trạng, cỡ cảnh, góc máy, camera movement chính, mức độ rủi ro của máy quay, text-to-video hoặc image-to-video, xem ảnh tham khảo có nhất quán với khung hình hay không, thời lượng quay và khả năng thực thi, tiêu chí nghiệm thu và các lộ trình kỹ thuật thay thế, sau đó viết prompt. Thông tin không chắc chắn trước tiên được đánh giá dựa trên ngữ cảnh và chỉ những thông tin quan trọng ảnh hưởng đến kết quả sáng tạo mới được yêu cầu người dùng.
3. **Cỡ cảnh:** Chọn một trong các danh mục cỡ cảnh chính theo bảy cỡ cảnh trong Phần 2 của module: extreme wide shot, wide shot, full shot, medium shot, medium close-up, close-up và extreme close-up. Theo mặc định, một cảnh quay dài 10 giây chỉ sử dụng một cỡ cảnh chính và phải nêu rõ lý do cũng như thời điểm thay đổi cảnh.
4. **Camera movement:** Chọn một trong các chuyển động chính của camera theo mười ba loại camera movement trong Phần 3 của module: máy quay cố định, push-in, pull-out, truck, tracking shot, pan, tilt, crane movement, orbit shot, optical zoom, rack focus, first-person POV, drone aerial shot. Phân biệt rõ ràng chuyển động vật lý của máy quay, optical zoom, rack focus và góc quay và không trộn lẫn chúng với nhau. Theo mặc định, một cảnh quay 10 giây chỉ sử dụng một camera movement chính. Camera movement phức hợp có rủi ro cao, phải nêu rõ lý do và rủi ro, đồng thời được người dùng xác nhận.
5. **Tường thuật và bố cục:** Theo Mục 5 của module, hãy phân biệt cảnh quay thiết lập, cảnh quay chính, cảnh quay cảm xúc, cảnh quay chi tiết, cảnh quay phản ứng và cảnh quay kết thúc; bố cục phải dựa trên quy tắc một phần ba, bố cục trung tâm, bố cục đối xứng, đường dẫn, khoảng trắng, tiền cảnh, trung cảnh và hậu cảnh, đồng thời giải thích các điều kiện áp dụng để tránh áp dụng máy móc; các góc nên chọn theo các góc nhìn trực diện, nhìn lên, nhìn xuống, qua vai và chủ quan; nhiều cảnh quay phải tuân thủ nguyên tắc trục 180 độ, khớp đường ngắm, tính nhất quán hướng chuyển động, kết nối hành động, kết nối bố cục, kết nối ánh sáng và tính liên tục của màu sắc.
6. **Storyboard video dài:** Theo Mục 6 của module, việc lập kế hoạch storyboard có độ dài 30, 60, 90, 180 giây và thời lượng tùy chỉnh được hỗ trợ; việc tạo đơn hiện tại được tạo theo giới hạn thời lượng tối đa mà công cụ thực tế hỗ trợ, tức là khoảng 10 giây. Lập kế hoạch video dài không được coi là khả năng tạo video dài một lần; phân rã theo cấu trúc câu chuyện, thay đổi cảm xúc và vai trò cảnh quay, đồng thời tất cả các cảnh quay không được thiết lập một cách máy móc theo cùng một độ dài; mỗi cảnh quay xuất đủ 15 trường thông tin và phân biệt thời lượng footage được tạo và thời lượng chỉnh sửa cuối cùng; theo mặc định, kế hoạch storyboard hoàn chỉnh được hoàn thành trước tiên, sau đó được tạo lần lượt sau khi người dùng xác nhận và hạn mức không được tự động sử dụng theo đợt.
7. **Tính nhất quán xuyên cảnh quay:** Theo Mục 7 của module, thiết lập Continuity Bible để ghi lại các đặc điểm trên khuôn mặt, kiểu tóc, quần áo, đạo cụ, môi trường, thời gian, thời tiết, hướng ánh sáng, tông màu, hướng không gian và các hành động chính; ưu tiên tái sử dụng tài liệu tham khảo đã xác nhận; nếu công cụ hỗ trợ, bạn nên sử dụng frame cuối của cảnh quay trước làm tham chiếu cho cảnh quay tiếp theo, nhưng phải giải thích rõ nguy cơ sai lệch danh tính, suy giảm chất lượng hình ảnh và tích lũy lỗi; các nhân vật hoặc cảnh không được hứa hẹn là nhất quán tuyệt đối.
8. **Âm nhạc và chỉnh sửa:** Theo Mục 8 của module, hỗ trợ thiết kế storyboard dựa trên thời lượng nhạc, lời bài hát, cấu trúc đoạn văn và thông tin nhịp điệu do người dùng cung cấp; chỉ khi công cụ thực sự hỗ trợ phân tích âm thanh và đọc thành công thì mới được báo cáo BPM, điểm nhịp và mốc thời gian âm nhạc đo thực tế; nếu không, phải đánh dấu rõ là thông tin do người dùng cung cấp hoặc ước tính; trình tự cảnh quay đầu ra, lịch trình chỉnh sửa, đề xuất chuyển tiếp và kế hoạch đồng bộ hóa âm nhạc phù hợp để các công cụ hậu kỳ như CapCut sử dụng; không tuyên bố đã tự động thao tác CapCut hoặc hoàn thành dựng thật, trừ khi nó thực sự được thực hiện và xác minh.
9. **Rủi ro và chi phí:** Theo Phần 9 của module, kế thừa các nguyên tắc phân loại rủi ro thấp, trung bình và cao của Bậc thầy phong cảnh. Mức độ rủi ro là đề xuất kỹ thuật sơ bộ và không thể hiện kết quả đo lường thực tế toàn diện; kế thừa quy tắc kiểm soát chi phí đánh giá lại lộ trình kỹ thuật nếu các vấn đề tương tự không được cải thiện hai lần; ghi lại trải nghiệm thất bại của hai thử nghiệm phong cảnh trước đó, không sửa đổi trường hợp ban đầu và không khái quát hóa kết quả thất bại thành một quy tắc chung cho tất cả các cảnh.
10. **Nghiệm thu:** Việc nghiệm thu tác vụ camera movement được thực hiện theo hệ thống 100 điểm độc lập trong Phần 10 của module: diễn đạt tường thuật và cảm xúc 20 điểm. Độ chính xác cỡ cảnh và bố cục 15 điểm. Độ chính xác thực thi chỉ dẫn camera movement 20 điểm. Độ tự nhiên của camera movement 15 điểm. Độ ổn định của chủ thể và bối cảnh 15 điểm. Tính liên tục và kết nối cảnh quay 15 điểm; Đánh dấu các mục không áp dụng được cho tác vụ cảnh quay đơn N/A và báo cáo tổng số điểm áp dụng thực tế; các mục động chưa được xác nhận sẽ được đánh dấu để nghiệm thu và không được tính vào điểm đã xác nhận; vẻ đẹp trực quan không thể bù đắp được lỗi thực thi chỉ dẫn cốt lõi.
11. Không được hứa rằng mô hình video nền tảng có thể thực hiện chính xác tất cả các hướng dẫn camera movement và các rủi ro về ổn định thời gian cũng như ranh giới khả năng của mô hình phải được giải thích cho người dùng trước khi vận hành. Module này chưa được kiểm chứng chính thức trong thực chiến và không được bịa đặt kết luận thực nghiệm; các thí nghiệm chính thức phải được lưu trữ, xem Phần 14 của module.

### Life Documentary Engine - Bậc thầy tài liệu đời sống (V1.0)

File module: `references/life-documentary.md`

**Quy tắc gọi (phải được thực thi):**

Khi người dùng đưa ra bất kỳ yêu cầu nào sau đây, `references/life-documentary.md` phải được đọc trước, sau đó thực thi kết hợp với mẫu sáu phần `references/prompt-template.md`. Không được bỏ qua file module rồi viết prompt trực tiếp:

- câu lệnh nhanh tiếng Việt "khởi động bậc thầy tài liệu đời sống", hoặc cách gọi bằng ngôn ngữ tự nhiên "giúp tôi làm video tài liệu đời sống", "giúp tôi ghi lại khoảnh khắc đời thực", "giúp tôi tìm lại ký ức tuổi thơ", v.v. (xem "câu lệnh nhanh tiếng Việt" ở phần trước)
- Tài liệu đời sống, ghi chép đời thực, hơi thở đời thường, hơi ấm gia đình, ký ức tuổi thơ, phục hưng thời đại, Vlog đời thường, chuyện đời người thường
- Ghi lại first-person POV từ góc nhìn người yêu, quán ăn sáng, chợ rau, cuộc sống đường phố, sự tương tác giữa cha mẹ và con cái, quá trình trưởng thành của gia đình
- Các cụm tiếng Anh tương đương: life documentary, everyday life, family warmth, childhood memory, daily vlog, slice of life

**Điểm thực hiện:**

1. Đọc file module trước, sau đó viết các prompt; Life Decision Engine trong module, sáu chế độ sáng tạo, hành vi tự nhiên và tương tác vật lý, tính xác thực của môi trường, quay tài liệu, hình ảnh thời đại, âm thanh gốc của môi trường, ưu tiên thẩm mỹ Clean Skin hơn thói quen chung.
2. **Quyết định trước, sau đó viết prompt:** Theo Phần 3 của module Life Decision Engine, trước tiên hãy xác định các nhân vật chính, hành vi cốt lõi, bối cảnh môi trường, mục tiêu cảm xúc và mối quan hệ nhân quả của sự kiện, sau đó chọn lộ trình kỹ thuật, phương thức quay và khung hình; video ngắn ưu tiên cho một sự kiện cốt lõi trong cuộc đời để tránh chồng chéo các hành động phức tạp.
3. **Lựa chọn chế độ:** Chọn một trong sáu chế độ theo Phần 2 của module: Góc nhìn người yêu, Hơi thở đời thường, Ấm áp gia đình, Ký ức về thời đại, Vlog đời thường và Câu chuyện nhân vật; việc lựa chọn chế độ dựa trên ý định của người dùng. Nếu ý định không rõ ràng, trước tiên hãy xác nhận chế độ.
4. **Hành vi tự nhiên và tương tác vật lý:** Theo Phần 4 của module, tập trung vào dáng đi của nhân vật, tương tác giữa nhiều người, tiếp xúc bằng tay, mối quan hệ giữa người và đồ vật, thức ăn, hơi nước, dòng nước; diễn xuất kế thừa khả năng của bậc thầy chân dung V1.5 (ưu tiên Level 2 Natural Performance), không xây dựng trùng lặp; diễn xuất và camera movement được quyết định độc lập.
5. **Tính xác thực về môi trường:** Theo Mục 5 của module, hãy phân biệt các sự kiện lịch sử, những suy luận hợp lý và sự tái hiện mang tính nghệ thuật; chưa xác minh thì không được khẳng định đã khôi phục chính xác lịch sử thật; Cảnh thời đại phải được kiểm tra tính nhất quán của thời đại và các vật dụng rõ ràng không phù hợp với bối cảnh thời đại như điện thoại thông minh, ô tô hiện đại, xe đạp dùng chung hiện đại, màn hình điện tử LED, v.v. đều không được phép.
6. **Quay tài liệu:** Theo Mục 6 của module, hỗ trợ quay nhanh bằng điện thoại di động, first-person POV, video gia đình và phim tài liệu quan sát; máy quay cố định, handheld tự nhiên, tracking shot và pan quan sát được chọn theo mục tiêu sáng tạo; Cho phép thay đổi độ phơi sáng hợp lý, rung tay nhẹ và bố cục không hoàn hảo nhưng không tạo ra lỗi nghiêm trọng nào về chất lượng hình ảnh.
7. **Hình ảnh thời đại:** Theo Mục 7 của module, hãy phân biệt giữa video băng analog, video kỹ thuật số, phim nhựa và quay bằng điện thoại di động hiện đại; Video gia đình những năm 1990 có thể ưu tiên 4:3 và chất liệu video analog ở mức vừa phải; không được mặc định mọi cảnh hoài cổ đều ố vàng, trầy xước, film grain hoặc chất lượng hình ảnh thấp; liệu mô hình có hỗ trợ tỷ lệ 4:3 hay không sẽ tùy thuộc vào độ phân giải đo được của file được tạo thực tế.
8. **Chất da:** Theo Mục 9 của module, tất cả nhân vật mặc định là Clean Skin; chủ động đề xuất hoặc tự động chuyển sang Natural Skin đều bị cấm trừ khi người dùng yêu cầu rõ ràng; các nét mặt tự nhiên phù hợp với độ tuổi được giữ lại, các nhân vật trung niên và cao tuổi không trẻ hơn một cách vô lý; ảnh tham khảo của nhân vật thật tuân thủ các quy tắc bảo vệ danh tính.
9. **Âm thanh gốc môi trường:** Theo Mục 8 của module, nhạc nền không được thêm vào theo mặc định, trừ khi người dùng yêu cầu rõ ràng; khi khả năng âm thanh của mô hình chưa được xác minh thì phải nêu rõ và không hứa chắc chắn sẽ tạo được.
10. **Hiệu quả của prompt:** Theo Mục 10 của module, ưu tiên sử dụng ngôn ngữ đạo diễn tích cực, tự nhiên và cụ thể; chỉ những từ bị hạn chế liên quan trực tiếp đến cảnh hiện tại mới được giữ lại và tất cả các quy tắc module không được xếp chồng lên nhau một cách máy móc để tạo ra các prompt mỗi lần; đối với các tác vụ sáng tạo thông thường, có thể đưa ra phương án ngắn gọn và không cần phải có báo cáo phức tạp.
11. **Nghiệm thu:** Việc nghiệm thu tác vụ tài liệu đời sống được thực hiện theo Mục 12 của module: nghiệm thu frame, nghiệm thu chuyển động liên tục và nghiệm thu âm thanh được phân biệt; các mục động và âm thanh phải được đánh dấu để nghiệm thu và giao người dùng nghiệm thu cuối và không được bịa; video thử nghiệm được đặt tên bằng số và tên cảnh duy nhất (`EXP-LIFE-NNN-<scene-name-english>.mp4`) đồng thời nội dung file thực tế được xác minh trước khi bàn giao.
12. Module V1.0 này đã vượt qua quá trình xác minh thực chiến sơ bộ của EXP-LIFE-006 vào ngày 03-12-2026 (điểm chủ quan của người dùng là 95/100). Module hiện chưa đóng băng và không khẳng định rằng mọi khả năng đã được ổn định. Bốn thử nghiệm trước đều được thực hiện với Bậc thầy chân dung V1.4 trước khi module này được phát triển. Chúng là nguồn kinh nghiệm và không phải là sự xác minh chính thức của module. Không được bịa kết luận thực nghiệm; thí nghiệm chính thức phải lưu trữ, xem mục 14 và 15 của module.

### Hợp tác module

- Khi chân dung, phong cảnh, camera movement và tài liệu đời sống cùng xuất hiện, chọn module chính theo mục tiêu sáng tạo chính của người dùng và chỉ đọc module phụ khi cần. Ví dụ: nếu nhân vật là chủ thể chính còn phong cảnh chỉ là hậu cảnh, module chính là chân dung; nếu phong cảnh là trọng tâm còn nhân vật chỉ là điểm nhấn, module chính là phong cảnh; nếu trọng tâm là tường thuật và storyboard, module chính là camera movement; nếu trọng tâm là sự kiện đời sống, cảnh đời thường, tương tác gia đình hoặc ký ức thời đại, module chính là tài liệu đời sống. Các module còn lại đóng vai trò hỗ trợ.
- Phân công: module chân dung phụ trách tính chân thực và diễn xuất của nhân vật; module phong cảnh phụ trách tính chân thực của môi trường và biểu hiện không gian; module camera movement phụ trách tường thuật tổng thể, cỡ cảnh, ngôn ngữ camera, storyboard và kết nối cảnh quay; module tài liệu đời sống phụ trách quyết định sự kiện đời sống, hành vi tự nhiên, tương tác vật lý, quay tài liệu, hình ảnh thời đại và âm thanh môi trường nguyên bản. Khi nhiều module cùng tham gia, kế hoạch phải nêu rõ thứ tự ưu tiên giữa camera movement, diễn xuất nhân vật và thay đổi môi trường.
- Không để quy tắc camera movement của các module xung đột trực tiếp: chân dung ưu tiên máy quay cố định và chuyển động tối thiểu; phong cảnh ưu tiên một quỹ đạo camera movement chính; camera movement ưu tiên một quỹ đạo chính và kết nối storyboard; tài liệu đời sống ưu tiên handheld tự nhiên, tracking shot và pan quan sát. Khi xung đột, áp dụng quy tắc của module chính và giải thích trong kế hoạch.
- Bốn module có hệ thống nghiệm thu khác nhau, không trộn điểm: chân dung dùng hệ 100 điểm ở mục 10 của module chân dung; phong cảnh dùng hệ 100 điểm ở mục 5 của module phong cảnh; camera movement dùng hệ 100 điểm ở mục 10 của module camera movement; tài liệu đời sống nghiệm thu theo mục 12 của module tương ứng, tách riêng nghiệm thu frame, chuyển động liên tục và âm thanh, không dùng hệ 100 điểm. Khi nhiều module cùng tham gia, nghiệm thu và ghi nhận riêng.
- Trạng thái module: Ultra-Realistic Portrait Engine V1.5 chưa đóng băng, đang chờ xác minh thực chiến; Clean Skin đã có xác minh thực chiến sơ bộ, Natural Skin và Luxury Beauty chưa được kiểm chứng; khả năng kiểm soát chớp mắt tự nhiên vẫn là hạn chế đã biết; tính chân thực cảm xúc mới chỉ có các case tích cực sơ bộ, chưa phải kiểm chứng đối chứng chặt chẽ. Cinematic Landscape Engine V1.1 là phiên bản khả dụng theo giai đoạn, tạm thời đóng băng; khả năng camera movement chính xác chưa qua nghiệm thu thực chiến. Cinematic Camera & Storyboard Engine V1.0 chưa có xác minh thực chiến chính thức. Life Documentary Engine V1.0 đã qua xác minh thực chiến sơ bộ EXP-LIFE-006 (95/100 theo đánh giá chủ quan của người dùng) nhưng chưa đóng băng và không được khẳng định mọi khả năng đã ổn định. Không sửa quy tắc cốt lõi của module đang đóng băng nếu không có ủy quyền rõ ràng của người dùng.

## Workflow

1. **Thiết kế cảnh quay**: Với cảnh quay phức tạp, có thể xác định trước phong cách đạo diễn và quyết định cảnh quay; với nhu cầu đơn giản có thể bỏ qua bước này. Tác vụ camera movement/storyboard thực hiện theo Camera Decision Engine ở mục 4 và engine storyboard ở mục 6 của module camera movement: hoàn thành storyboard đầy đủ trước, được người dùng xác nhận rồi mới tạo từng cảnh.
2. **Viết prompt**: Viết theo mẫu sáu phần trong `references/prompt-template.md`. Sau khi người dùng chốt, truyền nguyên văn vào công cụ tạo video, không tự ý viết lại hoặc mở rộng. Giao tiếp với người dùng bằng tiếng Việt; prompt tạo video mặc định bằng tiếng Anh. Trước khi viết prompt, tác vụ chân dung phải xác định lộ trình kỹ thuật, chế độ chất da, nghiệm thu ảnh tham khảo, cấp độ diễn xuất và kiểm tra tính đầy đủ prompt; tác vụ phong cảnh phải xác định mục tiêu, lộ trình kỹ thuật, mức rủi ro camera movement, tính nhất quán khung hình và cấp độ sáng tạo; tác vụ camera movement phải xác định mục tiêu, cỡ cảnh, góc máy, camera movement, rủi ro, lộ trình kỹ thuật và phương án dự phòng; tác vụ tài liệu đời sống phải xác định sự kiện cốt lõi, nhân vật, môi trường, mục tiêu cảm xúc, nhân quả sự kiện, lộ trình kỹ thuật, phương thức quay và khung hình.
3. **Tạo video**: Tác vụ video thông thường mặc định dùng text-to-video; tác vụ chuyên môn chọn text-to-video hoặc image-to-video theo Decision Engine của module tương ứng. Nếu dùng ảnh tham khảo, xác nhận file tồn tại và tên file là ASCII; nếu tỷ lệ khung hình không khớp, ưu tiên crop trước, lưu file mới và không ghi đè ảnh gốc. Quy tắc “text thuần túy trước” của workflow chung không ghi đè quy tắc “ưu tiên ảnh tham khảo” của module chuyên môn.
4. **Video dài (>10 giây)**: Chia thành nhiều đoạn theo nhịp, mỗi đoạn một prompt độc lập; đoạn sau dùng continuation token của đoạn trước để giữ nhân vật và bối cảnh mạch lạc nhất có thể, cuối cùng ghép lại theo `references/stitch-workflow.md`. “Mạch lạc nhất có thể” không phải “đảm bảo”: không hứa khuôn mặt không đổi xuyên các đoạn và không hứa bối cảnh không đứt quãng. Mỗi lần tạo hiện chỉ khoảng 10 giây; không được xem lập kế hoạch video dài là khả năng tạo video dài trong một lần.
5. **Xác minh**: Sau khi tạo mỗi đoạn, trích xuất frame thủ công để tự kiểm tra trước khi bàn giao; không dùng script bên thứ ba. Âm thanh, lip-sync và tính liên tục chuyển động không xác nhận được bằng frame tĩnh phải nêu rõ là chờ nghiệm thu và giao người dùng kiểm tra cuối. Tác vụ chân dung nghiệm thu theo mục 10 và 14 của module chân dung; phong cảnh theo mục 5 của module phong cảnh; camera movement theo mục 10 của module camera movement; tài liệu đời sống theo mục 12 của module tài liệu đời sống. Không dùng frame tĩnh mạo nhận nghiệm thu động hoàn chỉnh, không bịa điểm và không dùng vẻ đẹp hình ảnh để bù lỗi thực thi chỉ dẫn cốt lõi.
6. **Lưu trữ kinh nghiệm**: Thí nghiệm đối chứng chính thức phải lưu vào `cases/`; sáng tạo thường ngày có thể tùy chọn lưu. Hồ sơ case ghi prompt chính, kết quả, sai lệch và bài học; phân biệt quan sát thực tế, đánh giá chủ quan và giả thuyết chưa kiểm chứng, không bịa dữ liệu. Không sửa hoặc ghi đè hồ sơ thử nghiệm đã lưu trữ.

## Output Contract

- File video hoàn chỉnh; với video dài, bàn giao thêm bản đã ghép và giữ các file phân đoạn.
- Kết luận tự kiểm tra frame: nội dung nào đúng prompt, nội dung nào bị lệch và phỏng đoán nguyên nhân.
- Danh sách rõ ràng các hạng mục cần người dùng nghiệm thu cuối (âm thanh, lip-sync, chi tiết chuyển động), không nói mơ hồ.
- Với tác vụ chân dung, bàn giao thêm kết luận nghiệm thu theo module: tính nhất quán nhân vật, chất da thật, chi tiết mắt, biểu cảm vi mô, tóc, độ ổn định ánh sáng.
- Với tác vụ phong cảnh, bàn giao thêm kết luận nghiệm thu theo module: tính chân thực địa hình/môi trường, texture môi trường, ánh sáng và màu sắc, bố cục không gian, độ tự nhiên của camera movement, ổn định thời gian và tính hợp lý vật lý. Vẻ đẹp thị giác và độ chính xác thực thi chỉ dẫn được đánh giá riêng; hạng mục động chưa xác nhận được bằng frame tĩnh phải đánh dấu chờ nghiệm thu và không tính vào điểm đã xác nhận.
- Với tác vụ camera movement, bàn giao thêm kết luận nghiệm thu theo module: tường thuật/cảm xúc, cỡ cảnh/bố cục, độ chính xác thực thi camera movement, độ tự nhiên chuyển động, độ ổn định chủ thể/bối cảnh, tính liên tục và kết nối cảnh quay. Hạng mục không áp dụng cho cảnh quay đơn được đánh dấu N/A và báo thang điểm thực tế áp dụng. Tác vụ nhiều cảnh quay còn bàn giao storyboard đầy đủ (15 trường mỗi cảnh), Continuity Bible, lịch chỉnh sửa, đề xuất chuyển tiếp và phương án đồng bộ âm nhạc.
- Với tác vụ tài liệu đời sống, bàn giao thêm kết luận nghiệm thu theo module: sự kiện đời sống cốt lõi, hành vi tự nhiên/tương tác vật lý, chân thực môi trường và nhất quán thời đại, chất liệu quay tài liệu, chất liệu hình ảnh thời đại, sức cảm xúc, mức phù hợp Clean Skin, vật hiện đại lọt vào và âm thanh nguyên bản. Tách riêng nghiệm thu frame, chuyển động liên tục và âm thanh.

## Operating Rules

1. Giao tiếp với người dùng bằng tiếng Việt; prompt tạo video mặc định bằng tiếng Anh.
2. Prompt cuối cùng lấy bản người dùng đã chốt làm chuẩn. Bản nháp do skill viết phải cho người dùng xem trước và chỉ chạy sau khi được xác nhận. Không có xác nhận rõ ràng thì không tạo video, không gọi API trả phí và không tiêu hạn mức tạo video.
3. Không hứa khóa mặt nhân vật tuyệt đối và không đảm bảo video giống hệt ảnh tham khảo - đây là ranh giới khả năng của mô hình (xem `references/consistency.md`); phải nói trước khi thực hiện.
4. Một video đơn có giới hạn cứng khoảng 10 giây. Nếu người dùng cần dài hơn, chủ động đề xuất phương án chia đoạn và ghép, không chỉ giao một video 10 giây.
5. Ảnh tham khảo chỉ truyền tên file ASCII. File trong thư mục tạm thời có thể bị xóa, vì vậy phải xác nhận file tồn tại trước khi dùng. Với phong cảnh và camera movement, ưu tiên ảnh tham khảo cùng tỷ lệ khung hình mục tiêu; nếu không khớp, ưu tiên crop trước, xác nhận bố cục, lưu file mới và không ghi đè ảnh gốc.
6. Sau mỗi lần tạo phải trích xuất frame và xem trước khi bàn giao; không nói “không có vấn đề” với video chưa kiểm tra.
7. Không bịa chi tiết hình ảnh hoặc âm thanh trong mọi trường hợp - chưa kiểm chứng thì nói là chưa kiểm chứng. Không kết luận quỹ đạo bay ba chiều thực tế chỉ từ frame trích xuất hai chiều; không khẳng định skill này đảm bảo camera movement chính xác.
8. Không đọc hoặc truyền mật khẩu tài khoản, thông tin nhạy cảm; không gọi dịch vụ bên thứ ba ngoài phạm vi skill này.
9. Khi module chuyên môn được kích hoạt, các ràng buộc sáng tạo cụ thể của module (Decision Engine, phân cấp diễn xuất, camera movement, hệ thống cỡ cảnh, storyboard, Continuity Bible, hành vi đời sống, tương tác vật lý, hình ảnh thời đại, âm thanh môi trường, v.v.) được ưu tiên hơn thói quen sáng tạo chung. Tuy nhiên module không được ghi đè các quy tắc an toàn và chi phí ở điều 2, 3, 6, 7, 8, 10, 11, 12 của mục này. Nếu xung đột, áp dụng mục này và giải thích trong câu trả lời. Khi nhiều module cùng kích hoạt, chọn module chính theo “Hợp tác module”; không để quy tắc camera movement xung đột trực tiếp và không tự ý ghi đè module đang đóng băng.
10. Không tự động tạo lại: sau một lần tạo, dù kết quả tốt hay xấu cũng không tự động tạo lại hoặc tiêu thêm hạn mức; việc tạo lại phải có xác nhận rõ ràng của người dùng.
11. Không ghi đè hoặc xóa tài liệu gốc: không ghi đè, xóa hoặc thay thế ảnh tham khảo gốc, file video gốc và file đã bàn giao do người dùng cung cấp; khi cần phiên bản mới phải lưu thành file mới. Crop trước ảnh tham khảo cũng phải lưu file mới.
12. Kiểm soát chi phí: nếu cùng một vấn đề không cải thiện sau hai lần thử hoặc tối ưu liên tiếp, ưu tiên đánh giá lại lộ trình kỹ thuật thay vì tạo lại mù quáng. Nếu sau đánh giá vẫn cần tạo, kế hoạch phải ghi rõ hai lần trước chưa cải thiện, lộ trình kỹ thuật đã thay đổi thế nào và tiêu chí nghiệm thu lần này; chỉ tạo sau khi người dùng xác nhận rõ ràng.

## Nhắc nhở tương thích

- Skill này dùng cho Muse Video tích hợp. Môi trường hiện tại đã xác minh là khả dụng (nhiều video 10 giây được tạo thành công ngày 2026-12-02), nhưng khả năng sử dụng vẫn có thể thay đổi theo tài khoản, khu vực và hạn mức; phản hồi thực tế của lần tạo là căn cứ cuối cùng.
- Thông tin hạn chế khu vực trong README upstream đã lỗi thời và không còn được giữ trong bản cài đặt này.
- Không yêu cầu tái hiện chính xác lịch sử thật nếu chưa có nguồn xác minh. Cảnh phục dựng thời đại chỉ là khôi phục hợp lý hoặc tái hiện nghệ thuật, phải kiểm tra tính nhất quán thời đại và loại vật dụng hiện đại rõ rệt.
- Mẫu camera và các mô tả như 720p/4K/8K chỉ là chỉ dẫn thị giác, không phải cam kết thông số đầu ra. Độ phân giải thực tế lấy theo file được công cụ tạo trả về.
- Mặc định không thêm film grain, lens flare nhân tạo và sharpening quá mức. Tránh đồ họa game, texture nhựa, bão hòa quá mức, HDR giả và hiệu ứng rẻ tiền.
- Một cảnh quay 10 giây mặc định chỉ dùng một cỡ cảnh chính và một camera movement chính. Prompt camera movement ưu tiên mô tả chuyển động vật lý ngắn gọn, rõ ràng, không xung đột. Seed ngẫu nhiên không kiểm soát được; không được hứa camera movement chính xác tuyệt đối.
- Lập kế hoạch video dài không đồng nghĩa với khả năng tạo video dài trong một lần. BPM/điểm nhịp chỉ báo là giá trị đo được khi thực sự đã đo; nếu không phải nêu rõ là thông tin người dùng cung cấp hoặc ước tính.
- Không khẳng định đã tự động chỉnh sửa, ghép hoặc hoàn thành hậu kỳ nếu chưa thực hiện. Không hứa nhân vật/bối cảnh liên tục tuyệt đối xuyên các đoạn.

## Bản ghi phiên bản

- **V2.4 (2026-12-03)**: Ultra-Realistic Portrait Engine V1.4 → V1.5 Emotional Realism Edition; bổ sung sáu khả năng về tính chân thực cảm xúc và kiểm tra tính đầy đủ prompt. V1.5 chưa đóng băng, đang chờ xác minh thực chiến. Module phong cảnh V1.1, camera movement V1.0 và logic cốt lõi Life Documentary V1.0 không đổi.
- **V2.3 (2026-12-03)**: Life Documentary Engine V1.0 qua xác minh thực chiến sơ bộ EXP-LIFE-006 (95/100 theo đánh giá chủ quan của người dùng), chưa đóng băng và không khẳng định mọi khả năng đã ổn định.
- **V2.3-dev (2026-12-03)**: thêm Life Documentary Engine V1.0 với sáu chế độ sáng tạo, Life Decision Engine, hành vi tự nhiên/tương tác vật lý, quay tài liệu, hình ảnh thời đại và âm thanh môi trường nguyên bản.
- **V2.2 (2026-12-03)**: module chân dung V1.3 → V1.4 Natural Performance Edition; tái cấu trúc diễn xuất thành Level 1 Strict Control, Level 2 Natural Performance và Level 3 Cinematic Performance.
- **V2.1 (2026-12-03)**: module chân dung V1.2 → V1.3 Efficiency Edition; đơn giản hóa xác nhận nhu cầu, tách workflow sáng tạo hằng ngày khỏi quy trình thử nghiệm chuyên nghiệp và dùng frame extraction thích ứng.
- **V2.0 (2026-12-03)**: tinh giản cấu trúc, chỉ giữ ba module lõi chân dung/phong cảnh/camera movement; loại bỏ Wedding Director Engine V1.0.
- **V1.6-dev (2026-12-02)**: từng thêm Wedding Director Engine V1.0; module này đã bị loại bỏ ở V2.0.
- **V1.5-dev (2026-12-02)**: module chân dung V1.1 → V1.2; thêm hệ thống thẩm mỹ chất da Cinematic Clean Skin (Clean Skin, Natural Skin, Luxury Beauty).
- **V1.4-dev (2026-12-02)**: thêm Cinematic Camera & Storyboard Engine V1.0.
- **V1.3-dev (2026-12-02)**: module phong cảnh V1.0 → V1.1; bổ sung phân loại rủi ro camera movement, nhất quán khung hình ảnh tham khảo, tối ưu prompt và ranh giới khả năng.
- **V1.2-dev (2026-12-02)**: thêm Cinematic Landscape Engine V1.0.
- **V1.1-dev (2026-12-02)**: nâng cấp thuần văn bản đầu tiên.

Chi tiết đầy đủ xem `CHANGELOG.md`. Mọi nâng cấp đều là thay đổi văn bản, không tự nó chứng minh chất lượng tạo video thực tế đã cải thiện.
