# Ultra-Realistic Portrait Engine - Engine chân dung siêu thực tối ưu

> Tên module: Ultra-Realistic Portrait Engine
> Tên tiếng Việt: Engine chân dung siêu thực tối ưu
> Phiên bản module: V1.5 Emotional Realism Edition
> Skill liên kết: cinematic-video-master V2.4
> Ngày tạo: 2026-12-02
> Ngày nâng cấp: 2026-12-02 (V1.1-dev; V1.2, xem Phần 12-16); 2026-12-03 (V1.3 Efficiency Edition, xem Phần 18; V1.4 Natural Performance Edition, xem Phần 20; V1.5 Emotional Realism Edition, xem Phần 21-22)
> Nguồn: masonmosen/muse-video-prompt-skill, giấy phép MIT, tác giả Mason Mosen
> Bản chất: Kiến thức chuyên môn thuần văn bản và thông số thực thi, không có tập lệnh, không có phụ thuộc bổ sung.
> Thay đổi ở phiên bản 1.1: Đã thêm Phần 7 Decision Engine (Công cụ quyết định sáng tạo), Phần 8 phân cấp kiểm soát diễn xuất Level 1–3, Thông số kỹ thuật quay chân dung Phần 6 được nâng cấp. Để biết chi tiết, hãy xem thư mục gốc skill `CHANGELOG.md` V1.1-dev.
> Thay đổi ở phiên bản V1.2: Đã thêm Phần 12 Điện ảnh Clean Skin (Ba chế độ chất da và giới hạn chất lượng không được phá vỡ), Phần 13 Ảnh tham khảo chất da Nghiệm thu trước, Phần 14 Bổ sung nghiệm thu chất lượng (phân chia điểm, quy tắc khấu trừ, từ chối thẩm mỹ), Phần 15 Clean Skin Thử nghiệm có kiểm soát EXP-001 (A/B hai giai đoạn), Phần 16 Phiên bản và Quản lý an toàn. Văn bản gốc của Phần 1-11 được giữ lại và điểm lịch sử V1.1 sẽ không được sửa đổi hồi tố. Để biết chi tiết, hãy xem thư mục gốc skill `CHANGELOG.md` V1.5-dev.
> Các thay đổi của V1.3 (Efficiency Edition, 2026-12-03, được triển khai sau khi dỡ bỏ ủy quyền người dùng khỏi giai đoạn đóng băng theo giai đoạn V1.2): Đơn giản hóa việc xác nhận yêu cầu (bước 8 mới trong Mục 7.1, các tham số mặc định hàng ngày được tự động bổ sung); chủ nghĩa hiện thực trực quan riêng biệt và độ phức tạp diễn xuất (Phần 8.1); đánh giá độ đồng đều màu da và các mục khác theo chế độ chất da đã chọn (Mục 10.2, 14.1, 14.2); nghiệm thu và chỉnh sửa ảnh tham khảo nhân vật thật (Mục 13); phân biệt sáng sáng tạo hằng ngày với quy trình thử nghiệm chuyên nghiệp (Phần 18); trích xuất frame thích ứng để thay thế các nút cố định (Phần 14.1). Văn bản gốc của Phần 1-6, 9, 11, 12 và 15 được giữ lại và kế hoạch ban đầu của Phần 15 được giữ lại với trạng thái xác minh hiện tại được đánh dấu ở đầu phần. Để biết chi tiết, xem Thư mục gốc skill `CHANGELOG.md` V2.1. Đây là một sự tối ưu hóa văn bản thuần túy và không được phép khẳng định rằng nó đã cải thiện chất lượng tạo video thực tế.
> Các thay đổi của V1.4 (Natural Performance Edition, 2026-12-03, được triển khai sau khi dỡ bỏ ủy quyền người dùng khỏi giai đoạn đóng băng theo giai đoạn V1.3): Xây dựng lại cơ chế diễn xuất trong Phần 8 (Level 1 Strict Control, Level 2 Natural Performance, Level 3 Cinematic Performance; Level 2 là chế độ ưu tiên cho chân dung thông thường; diễn xuất và camera movement được quyết định độc lập); thêm Mục 8.2 Mục thiết kế prompt diễn xuất (ngôn ngữ đạo diễn chuyển tiếp, loại bỏ năm từ hạn chế mặc định); Các quy tắc cốt lõi từ phần 1-7, 9-19 được giữ lại, hệ thống Clean Skin chất da, bảo vệ danh tính nhân vật thực, tiêu chuẩn quay siêu thực, quản lý tính nhất quán nhân vật, ra quyết định lộ trình kỹ thuật, ủy quyền do người dùng tạo, bảo vệ tài liệu gốc, cấm thử lại tự động và kiểm soát chi phí chưa được sửa đổi. Để biết chi tiết, hãy xem Thư mục gốc skill `CHANGELOG.md` V2.2 và Phần 20 của module này. Đây là bản nâng cấp chỉ có văn bản và không được phép khẳng định rằng nó đã cải thiện chất lượng tạo video thực tế.
> Thay đổi ở phiên bản V1.5 (Emotional Realism Edition, 2026-12-03, phiên bản phát triển được người dùng ủy quyền V2.4): nâng cấp dần dần, tích hợp sáu khả năng tính chân thực cảm xúc, xem Phần 21 (động lực cảm xúc, cường độ cảm xúc, thay đổi sự chú ý, vòng đời cảm xúc, tính nhất quán chất da theo thời gian, kiểm tra tính đầy đủ của prompt); Đã thêm bản ghi nâng cấp Phần 22; Quy tắc cốt lõi từ phần 1-20 được giữ lại, phân loại Level 1/2/3 diễn xuất, hệ thống Clean Skin chất da, bảo vệ danh tính nhân vật thực, tiêu chuẩn quay siêu thực tối ưu, quản lý tính nhất quán nhân vật, ra quyết định lộ trình kỹ thuật, ủy quyền do người dùng tạo, bảo vệ tài liệu gốc, cấm thử lại tự động và kiểm soát chi phí chưa được sửa đổi; sẽ không có động cơ chính thứ năm nào được thêm vào và sẽ không có việc mở rộng chức năng không liên quan nào được thực hiện. Để biết chi tiết, hãy xem Thư mục gốc skill `CHANGELOG.md` V2.4 và Phần 22 của module này. Đây là bản nâng cấp chỉ có văn bản và không được phép khẳng định rằng nó đã cải thiện chất lượng tạo video thực tế.
> Trạng thái đóng băng: V1.3 đã được đánh dấu là đóng băng theo giai đoạn vào ngày 03/12/2026 và có thể được đưa vào sản xuất hằng ngày, xem Phần 19; Việc đóng băng V1.3 đã được dỡ bỏ theo ủy quyền rõ ràng của người dùng trong cùng ngày và được nâng cấp lên V1.4 Natural Performance Edition, xem Phần 20. V1.4 hiện tại không bị đóng băng, đang chờ xác minh thực chiến; V1.5 tạm thời cũng không bị đóng băng, chờ xác minh thực chiến. Sáu khả năng của V1.5 dựa trên bốn thử nghiệm trước khi nghiên cứu về tính xác thực của cảm xúc (EXP-EMOTION-001/002/003/003B/004). Đây là những ca dương tính sơ bộ và chưa được kiểm soát, xác minh chặt chẽ. Chúng không nên được mô tả như những khả năng phổ quát đã được xác minh.

## 1. Ý tưởng sáng tạo cốt lõi

Theo đuổi chân dung chuẩn điện ảnh gần với nhiếp ảnh thật, không phải gương mặt AI khuôn mẫu kiểu mạng. Chủ nghĩa hiện thực, tính nhất quán của nhân vật và kết cấu vi mô được ưu tiên hơn các chuyển động phức tạp, biểu cảm phóng đại và hiệu ứng hình ảnh đặc biệt.

## 2. Thẩm mỹ nhân vật

- Xác định độ tuổi, khí chất, phong cách thẩm mỹ của nhân vật người lớn dựa trên yêu cầu của người dùng.
- Giữ được tỷ lệ khuôn mặt tự nhiên và độ bất đối xứng nhẹ.
- Tránh gương mặt khuôn mẫu kiểu mạng, đôi mắt bị phóng đại quá mức và tỷ lệ khuôn mặt không tự nhiên.
- Nếu có ảnh tham khảo thì lấy ảnh tham khảo làm cơ sở trực quan cho nhân vật chính và không được thiết kế lại nét mặt khi chưa được phép.

## 3. Cấu trúc vi mô của da

- Bảo tồn lỗ chân lông tự nhiên, lông nhung mịn, đường viền môi và thay đổi tông màu da.
- Thể hiện độ xuyên sáng hợp lý của da, sắc hồng tự nhiên và highlight tự nhiên.
- Nghiêm cấm làm mịn da quá mức, tạo bề mặt da bằng nhựa, dạng sáp và độ bóng nhân tạo.
- Tránh lỗ chân lông bị phóng đại, texture giả và sharpening quá mức.
- Bổ sung V1.2: Phần này là điểm mấu chốt chung của ba phần chế độ chất da, xem Phần 12. Phần "sạch và đều" của Clean Skin được giới hạn bởi điểm mấu chốt của phần này và Phần 12.1. Không được phép làm phẳng lỗ chân lông, lông tơ và đường viền môi với lý do loại bỏ vết đốm và độ đều màu.

## 4. Chi tiết mắt

- Duy trì kết cấu mống mắt tự nhiên, hình dạng đồng tử và độ phản chiếu giác mạc.
- Phản xạ của mắt phải phù hợp với hướng của nguồn sáng cảnh.
- Giữ lông mi tự nhiên và độ ẩm hợp lý của mắt.
- Nghiêm cấm mắt thủy tinh, phản xạ phóng đại, trôi nhãn cầu và biến dạng mống mắt.

## 5. Tóc và thực tế cơ thể

- Bảo tồn đường chân tóc tự nhiên, từng sợi riêng lẻ và các sợi tóc con rải rác.
- Chuyển động của tóc phải tuân theo hướng gió, trọng lực và quán tính.
- Tránh tình trạng dính tóc, xuyên vật thể, nhấp nháy bất thường và chuyển động lớn không rõ nguyên nhân.

## 6. Ánh sáng, bóng tối và nhiếp ảnh

- Ưu tiên sử dụng ánh sáng cửa sổ dịu nhẹ tự nhiên, ánh sáng khuếch tán và đèn nền hai bên hợp lý.
- Duy trì các chuyển tiếp sáng và tối thực tế trên khuôn mặt cũng như cấu trúc ba chiều.
- Để quay chân dung cận cảnh, bạn có thể sử dụng ngôn ngữ hình ảnh của ống kính 85mm hoặc 100mm và chọn độ sâu trường ảnh phù hợp tùy theo bố cục.
- Model camera và mô tả độ phân giải chỉ mang tính hướng dẫn trực quan và không thể hiện thông số kỹ thuật đầu ra thực tế; đầu ra thực tế tùy thuộc vào độ phân giải đo được của file được công cụ tạo trả về.

### 6.1 Nâng cấp thông số quay chân dung (V1.1-dev)

- **Không sử dụng độ phân giải để đảm bảo độ chân thực:** Không sử dụng các mô tả độ phân giải như 720p, 4K, 8K, v.v. để đảm bảo độ chân thực. Mô tả độ phân giải không đồng nghĩa với độ chân thực của da, chi tiết mắt hoặc tính nhất quán của nhân vật và các prompt không được sử dụng logic "4K / 8K để nó chân thực hơn" để mô tả độ chân thực.
- **Không xử lý bộ lọc theo mặc định:** Theo mặc định, ảnh chân dung siêu thực không thêm film grain, lens flare nhân tạo và sharpening quá mức. Khi cần thiết, nó phải được người dùng yêu cầu rõ ràng và được nêu riêng trong prompt và không được viết dưới dạng mục mặc định.
- **Độ sâu trường ảnh được chọn theo bố cục:** Chọn độ sâu trường ảnh hợp lý theo bố cục, ưu tiên đảm bảo các đặc điểm quan trọng trên khuôn mặt được rõ ràng và không sử dụng f/1.8 một cách máy móc. Đối với cận cảnh khuôn mặt, ưu tiên giữ nét cùng lúc cho mắt, mũi và môi; khi cần làm mờ hậu cảnh, nên thu nhỏ depth of field và không nên hy sinh độ rõ nét của các đặc điểm khuôn mặt để theo đuổi hiện tượng mờ.
- **Tính chân thực của làn da được ưu tiên hơn các hiệu ứng bộ lọc:** Mọi lựa chọn về ánh sáng, bóng, tông màu, hạt và độ nét đều được ưu tiên để giữ lại kết cấu vi mô của da; khi chúng xung đột với chủ nghĩa hiện thực của làn da, các hiệu ứng bộ lọc sẽ nhường chỗ.

## 7. Decision Engine và chiến lược ưu tiên image-to-video

### 7.1 Decision Engine - Công cụ quyết định sáng tạo (mới trong V1.1-dev)

Khi người dùng theo đuổi chân dung siêu thực, trước tiên, hãy quyết định kỹ thuật trước rồi mới viết prompt video. Trình tự ra quyết định như sau. Đừng bỏ qua việc ra quyết định và viết prompt trực tiếp:

1. **Đánh giá lộ trình kỹ thuật:** Trước tiên, hãy xác định lộ trình kỹ thuật nào text-to-video hoặc image-to-video phù hợp hơn cho nhiệm vụ này. Việc đánh giá dựa trên yêu cầu về tính thẩm mỹ của nhân vật, tính nhất quán và kết cấu vi mô, hơn là viết prompt nào thuận tiện hơn trước.
2. **Khuyến nghị ưu tiên mặc định image-to-video:** Đối với các tác vụ yêu cầu cao về tính thẩm mỹ, tính nhất quán và họa tiết vi mô của nhân vật, image-to-video được ưu tiên theo mặc định và giải thích lý do cho người dùng: khi có ảnh tham khảo, cơ sở hình ảnh nhân vật rõ ràng hơn; khi không có ảnh tham khảo, các chi tiết nhân vật text-to-video thuần túy hoàn toàn dựa vào mô hình và rủi ro về tính nhất quán sẽ cao hơn.
3. **Nếu có ảnh tham khảo, trước tiên hãy kiểm tra và phân tích ảnh tham khảo:** Xác nhận rằng file tồn tại, tên file là ASCII và nó không có trong thư mục tạm thời, phân tích các đặc điểm khuôn mặt, màu da, kiểu tóc, quần áo, ánh sáng, bố cục và bầu không khí nền của ảnh tham khảo, sau đó thiết kế hành động video. Thiết kế hành động không được thay đổi đặc điểm nhân vật được thiết lập trong ảnh tham khảo.
4. **Khi không có ảnh tham khảo, trước tiên nên thiết kế ảnh tham khảo chất lượng cao:** Trước khi viết prompt video, người dùng nên thiết kế ảnh tham khảo chất lượng cao (trước tiên bạn có thể lập sơ đồ hình ảnh hoặc do người dùng cung cấp ảnh) và giải thích cách ảnh tham khảo giúp đạt được tính nhất quán và kết cấu vi mô. Người dùng sẽ chấp nhận nó trước khi tiếp tục; nếu người dùng không chấp nhận thì quy trình vẫn sẽ được thực hiện theo lộ trình text-to-video và các rủi ro của lựa chọn này sẽ được ghi chú trong kế hoạch.
5. **Sau khi xác nhận lộ trình kỹ thuật, hãy viết các prompt trong video tương ứng:** Lộ trình image-to-video sử dụng mô tả nhân vật đơn giản + ảnh tham khảo làm cơ sở trực quan duy nhất; tuyến đường text-to-video sử dụng mô tả nhân vật được sử dụng lại nguyên văn. Không sử dụng cùng một mô tả cho cả hai tuyến đường.
6. **Tôn trọng lựa chọn rõ ràng của người dùng:** Khi người dùng yêu cầu rõ ràng text-to-video, hãy tôn trọng lựa chọn của người dùng và không còn thuyết phục người dùng chuyển sang image-to-video nhiều lần; tuy nhiên, rủi ro về tính nhất quán của tuyến đường text-to-video phải được nêu trung thực trong kế hoạch.
7. **chế độ chất da và kiểm tra tính năng nhận dạng (mới trong V1.2):** Sau khi xác nhận lộ trình kỹ thuật và trước khi viết prompt, trước tiên hãy xác nhận chế độ chất da theo Mục 12 (mặc định Clean Skin), sau đó kiểm tra ảnh tham khảo chất da và tính năng nhận dạng theo Mục 13. Các vết tàn nhang, nốt ruồi, vết sẹo, vết bớt, màu da và các đặc điểm nhận dạng khác của ảnh tham khảo của người thật không thể thay đổi hoặc xóa nếu không có sự cho phép rõ ràng của người dùng; nếu ảnh tham khảo chất da không được nghiệm thu trước thì không được đưa trực tiếp vào quá trình tạo video mà trước tiên phải xin chỉnh sửa theo Mục 13.
8. **Tự động bổ sung các thông số mặc định để sáng tạo hằng ngày (mới trong V1.3):** Ưu tiên tự động bổ sung các thông số hợp lý dựa trên ngôn ngữ tự nhiên, ngữ cảnh và sở thích thẩm mỹ hiện có của người dùng mà không yêu cầu người dùng nhiều lần về thông tin đã cung cấp. Mặc định dự kiến cho việc tạo ảnh chân dung hàng ngày là: thời lượng 10 giây (người dùng có thể chỉ định các khoảng thời gian được hỗ trợ khác); kích thước khung 9:16; chất da mặc định là các nhân vật do AI tạo ra Clean Skin và ảnh tham khảo của các nhân vật thật vẫn giữ nguyên các đặc điểm nhận dạng ban đầu và chất da thật theo mặc định; ánh sáng và bóng tối chọn ánh sáng quay tự nhiên, chân thực theo cảnh quay cụ thể; chuyển động và camera movement được tự động lựa chọn theo mục tiêu sáng tạo được người dùng thể hiện rõ ràng. Chỉ yêu cầu những thông tin quan trọng sẽ ảnh hưởng đáng kể đến kết quả sáng tạo và không thể suy luận một cách hợp lý. Nội dung được người dùng yêu cầu rõ ràng sẽ được ưu tiên hơn các giá trị mặc định thông thường.

### 7.2 Chiến lược ưu tiên image-to-video (giữ lại trong V1.0, có trong V1.1 Decision Engine)

- Đối với những công việc đòi hỏi tính thẩm mỹ và tính nhất quán cao về nhân vật thì nên sử dụng ảnh tham khảo chất lượng cao trước tiên.
- Người dùng có thể thiết kế các hành động video sau khi xác nhận ảnh tham khảo.
- Giảm các mô tả ngoại hình lặp đi lặp lại khi sử dụng ảnh tham khảo để tránh khiến mô hình phải thiết kế lại nhân vật.
- Chúng tôi không hứa sẽ khóa khuôn mặt hoàn toàn và không đảm bảo rằng mọi chi tiết của ảnh tham khảo sẽ được giữ nguyên.

## 8. Cơ chế diễn xuất và phân cấp kiểm soát diễn xuất (tái tạo V1.4)

Khái niệm cốt lõi: Ổn định bản sắc + Tự do biểu diễn + Chủ nghĩa hiện thực điện ảnh (ngoại hình ổn định, tự do diễn xuất, hiện thực tối thượng).

- Ra quyết định độc lập giữa nhân vật diễn xuất và camera movement: camera movement được xác định độc lập dựa trên nhu cầu sáng tạo và không bị ràng buộc chặt chẽ với nhân vật cấp độ diễn xuất; máy quay cố định không còn là yêu cầu mặc định cho tất cả tác vụ chân dung.
- Theo mặc định, các đặc điểm nhân vật đã thiết lập của ảnh tham khảo sẽ được giữ nguyên; thiết kế diễn xuất nhận dạng nhân vật của ảnh tham khảo sẽ không bị thay đổi.
- Phức tạp hơn diễn xuất và camera movement cần được thiết kế riêng biệt theo mục đích sáng tạo.

### 8.1 Phân cấp kiểm soát diễn xuất (mới trong V1.1-dev, sửa trong V1.3, tái cấu trúc trong V1.4)

**Cơ chế ba cấp thể hiện độ phức tạp diễn xuất và rủi ro tạo hình, không phải chất lượng hình ảnh hay mức độ chân thực.** Cả ba cấp đều hướng đến hiện thực nhiếp ảnh tối đa. Không được diễn giải việc phân cấp thành kết luận hiệu năng kiểu “Level 1 chắc chắn giống hơn Level 2” hoặc “Level 1 chân thực hơn”; tác động của từng cấp đến tính nhất quán vẫn chưa được xác minh. Hành động người dùng yêu cầu rõ ràng được ưu tiên và không bị hủy chỉ vì muốn giảm rủi ro.

**Level 1 - Strict Control (kiểm soát chặt chẽ)**
- Phù hợp với ảnh chân dung tĩnh, kiểm soát nhận dạng chính xác và những cảnh rõ ràng yêu cầu ít chuyển động.
- máy quay cố định, giữ nguyên biểu cảm và tư thế ban đầu.
- Cho phép chớp mắt, thở tự nhiên và các chuyển động vi mô sinh lý cần thiết.
- Không thay đổi nụ cười, không quay đầu, không há miệng, không lộ răng.

**Level 2 - Natural Performance (diễn xuất tự nhiên)**
- Chế độ ưu tiên cho ảnh chân dung thông thường, ảnh tình yêu tuổi trẻ, chân dung phong cách sống và chân dung đám cưới.
- Cho phép mỉm cười tự nhiên, lộ răng vừa phải, ánh mắt sinh động, chớp mắt tự nhiên, vi biểu cảm liền mạch, thay đổi nhẹ tư thế đầu, chuyển động miệng tự nhiên và nhịp cơ thể.
- Không bắt nhân vật thực hiện mọi hành động; phải chọn diễn xuất hợp lý theo bối cảnh quay cụ thể.
- Trong kế hoạch phải nêu rõ: Khi biên độ diễn xuất tăng, rủi ro mất nhất quán có thể tăng và cần trích xuất frame để nghiệm thu.

**Level 3 - Cinematic Performance (diễn xuất điện ảnh)**
- Phù hợp với cốt truyện phim, MV ca nhạc, diễn biến cảm xúc và nhân vật có diễn xuất phức tạp.
- Thiết kế các hành động và cảm xúc tự nhiên, mạch lạc dựa trên câu chuyện và nhu cầu của người dùng, chẳng hạn như quay đầu, chuyển ánh nhìn, đi quanh khung cảnh và chuyển đổi giữa nhiều cảnh quay.
- Rủi ro về tính nhất quán của nhân vật phải được nêu rõ trong kế hoạch: nhân vật, trang phục và bối cảnh có thể drift hoặc nhảy biến giữa các hành động và cảnh quay.
- Đánh giá rủi ro mặc định cho các tác vụ video dài là Level 3 và kết quả không thể được hứa hẹn bằng việc "đảm bảo tính liên tục"; quy tắc skill chung là "giữ cho các nhân vật và cảnh quay mạch lạc nhất có thể".

**Quy tắc chọn cấp:**
- Khi người dùng không chỉ định cấp độ, hãy chọn theo ý định sáng tạo: yêu cầu rõ ràng cảm giác tĩnh, ít chuyển động hoặc kiểm soát nhận dạng chính xác → Level 1; chân dung đời thường, tình yêu tuổi trẻ, chân dung sống động như thật, cận cảnh nhân vật trong đám cưới → ưu tiên Level 2; yêu cầu rõ ràng về cách kể chuyện, cốt truyện, diễn biến cảm xúc → Level 3.
- Sau khi chọn cấp độ, dòng thời gian, danh sách hành động, danh sách hạn chế của prompt phải phù hợp với cấp độ đó và không được trộn lẫn hành động Level 3 vào prompt Level 1.

### 8.2 Thiết kế prompt diễn xuất (mới trong V1.4)

- Ưu tiên sử dụng ngôn ngữ đạo diễn tích cực, tổng thể để dẫn dắt trạng thái diễn xuất của nhân vật, thay vì điều khiển từng cơ mặt một.
- Đề xuất ngôn ngữ diễn xuất: `Natural, relaxed and emotionally believable performance, subtle organic facial expressions, expressive eyes, spontaneous micro-expressions, anatomically natural facial movement, authentic human presence, effortless cinematic realism.`
- Các hạn chế sau không còn là yêu cầu mặc định đối với ảnh chân dung thông thường: `No teeth showing`, `No mouth opening`, `No smile change`, `No head turn`, `No facial expression change`. Chỉ được sử dụng khi người dùng yêu cầu rõ ràng hoặc thực sự cần cho một cảnh quay cụ thể.
- Tránh những từ hạn chế lặp lại, mâu thuẫn và quá chi tiết. Duy trì tính nhất quán cần thiết về nhận dạng, giải phẫu, chất da và các ràng buộc về chất lượng hình ảnh.
- Không dùng ngôn từ quá cảm xúc hoặc mơ hồ để ép nhân vật khóc, đau đớn hay biểu cảm cường điệu không phù hợp bối cảnh.

## 9. Trải nghiệm thực nghiệm

Ghi lại trải nghiệm thử nghiệm chân dung ngày 2026-12-02:

- Video này được điều khiển bởi ảnh tham khảo chất lượng cao vượt trội so với các video text-to-video trước đó về mặt thẩm mỹ nhân vật và đặc điểm khuôn mặt.
- image-to-video Tính nhất quán và chi tiết của nhân vật được giữ nguyên tốt ở phần đầu. Tuy nhiên, khi nụ cười và chuyển động đầu tăng lên ở phần sau, các chi tiết sẽ giảm đi và răng bất thường xuất hiện.
- Việc giảm thêm phạm vi chuyển động có thể cải thiện tính nhất quán, nhưng việc xác nhận kiểm soát vẫn chưa được hoàn thành.
- Kết luận trên xuất phát từ một mẫu đơn lẻ và không nên coi đó là một quy luật chung.

Nguồn bằng chứng cho các kết luận trong phần này được tìm thấy trong `cases/`, trong đó có sự phân biệt rõ ràng giữa quan sát thực tế, đánh giá chủ quan và giả thuyết cần kiểm tra.

## 10. Nghiệm thu chất lượng

Áp dụng hệ thống đánh giá chủ quan 100 điểm và hệ thống hoàn chỉnh phù hợp cho các thí nghiệm chuyên nghiệp (xem Phần 18); sáng sáng tạo hằng ngày sử dụng kiểm tra khung cần thiết, hướng dẫn nghiệm thu chất lượng quan trọng và nghiệm thu chuyển động. Không bắt buộc phải nộp báo cáo chấm điểm 100 điểm đầy đủ và lưu trữ các trường hợp thực nghiệm. Cả hai quy trình đều không làm suy giảm điểm mấu chốt của chất lượng cốt lõi trong Mục 12.1.

- Tính nhất quán của nhân vật: 30 điểm
- Độ chân thực của da: 25 điểm
- Chi tiết mắt: 15 điểm
- Tính tự nhiên của biểu cảm vi mô: 15 điểm
- Chi tiết tóc: 10 điểm
- Độ ổn định ánh sáng và bóng tối: 5 điểm

Phát hiện độ phân giải thực tế, tốc độ khung hình, thời lượng và tốc độ bit của video gốc. Trích xuất frame để kiểm tra các thời điểm quan trọng và phân biệt rõ ràng giữa quan sát thực tế, đánh giá chủ quan và suy đoán chưa được xác minh.

Không được phép tạo ra kết quả kiểm tra hoặc chi tiết video trong quá trình nghiệm thu; các mục chưa được xác minh phải được đánh dấu là chưa được xác minh và gửi cho người dùng để xác minh lần cuối. Các mục như âm thanh, lip-sync, tính mạch lạc của chuyển động, v.v. không thể được xác nhận hoàn toàn bằng cách trích xuất frame cũng được đưa vào để người dùng xác minh lần cuối.

### 10.1 Chia nhỏ điểm chất da (mới trong V1.2, xem mục 14)

Độ chân thực của da 25 được chia thành: độ đồng đều của tông màu da 8 điểm, độ chân thực của kết cấu 7 điểm, độ ổn định động 6 điểm, độ bóng và độ tự nhiên của lớp trang điểm 4 điểm. Điểm tối thiểu cho mỗi mục phụ tính điểm là 0 và không được phép có điểm âm.

### 10.2 Thang điểm và ngưỡng đạt (mới trong V1.2, xem mục 14)

- 90-100 điểm: đậu; 80 đến dưới 90 điểm: đạt và nhận xét; dưới 80 điểm: trượt.
- Các mục chấm điểm như độ đồng đều tông màu da được đánh giá hợp lý theo mục tiêu của chế độ đã chọn (mới ở V1.3): kết cấu tự nhiên, tàn nhang và sự thay đổi màu da của Natural Skin vốn tồn tại một cách hợp lý trong bản thân nó không được phép coi là khuyết điểm bất thường; Clean Skin được đánh giá theo mục tiêu rõ ràng và đồng đều, còn Luxury Beauty được đánh giá theo mục tiêu nâng cao và tinh tế; các tiêu chuẩn đánh giá cho cùng một hiện tượng thị giác được dựa trên chế độ đã chọn tại thời điểm đó và không được phép khấu trừ tiêu chuẩn từ các chế độ khác.
- Cùng một vấn đề không được trừ điểm nhiều lần nếu không có cơ sở: cùng một vết, cùng màu da bị trôi, cùng mất họa tiết, điểm sẽ chỉ bị trừ một lần. Cùng một dữ kiện sẽ không được khấu trừ nhiều lần trong nhiều tiểu mục, trừ khi dữ kiện đó ảnh hưởng đến hai mục có thể quan sát độc lập cùng một lúc và cơ sở được ghi vào hồ sơ.
- Khi chưa hoàn thành việc nghiệm thu các chỉ tiêu động, chỉ báo điểm đã xác nhận, mẫu số áp dụng và các hạng mục được chấp nhận, không cho trước tổng điểm đầy đủ.
- Xếp hạng lịch sử V1.1 vẫn được giữ nguyên và sẽ không được sửa đổi trở về trước.

## 11. Kiểm soát an toàn và chi phí

- Sẽ không có video nào được tạo mà không có xác nhận của người dùng.
- Không tự động tạo lại.
- Không ghi đè hoặc xóa file gốc.
- Không có tập lệnh của bên thứ ba hoặc phần phụ thuộc bổ sung nào được cài đặt.
- Không thực hiện các cuộc gọi trái phép đến các dịch vụ của bên thứ ba.
- Không bịa kết quả kiểm tra hoặc chi tiết video.

> Điều 2 và 3 của phần này (không tự động tái tạo, không ghi đè hoặc xóa tài liệu gốc) đã được nâng cấp lên Skill Global Operating Rules trong V1.1-dev, xem thư mục gốc skill `SKILL.md`; phần này được dành riêng dưới dạng trình bày lại trong module và các quy tắc chung sẽ được áp dụng.

## 12. Cinematic Clean Skin - Module sở thích thẩm mỹ dành riêng cho người dùng (mới trong V1.2)

Người dùng rõ ràng không thích số lượng lớn tàn nhang, vết nám, thâm mụn, lỗ chân lông to và tông màu da không đồng đều trên khuôn mặt của nhân vật. Từ giờ trở đi, tiêu chuẩn tạo chân dung mặc định là: sạch sẽ, trắng trẻo, tinh tế, trong veo và đều màu màu da; không có tàn nhang, vết nám, thâm mụn và khuyết điểm trên khuôn mặt rõ ràng; giữ lại chất da thật tinh tế mà không cố tình nhấn mạnh lỗ chân lông; độ bóng da tự nhiên và ẩm; trang điểm nude trong trẻo và chất lượng gương mặt chuẩn điện ảnh cao cấp.

### 12.1 Điểm mấu chốt của chất lượng

Da nhựa, hiệu ứng tượng sáp, làm mịn da quá mức và sharpening nhân tạo đều bị cấm, được đặt làm điểm mấu chốt về chất lượng không thể phá vỡ và sẽ không bị vô hiệu do mức độ ưu tiên Clean Skin. Ưu tiên là: các quy tắc về chi phí và an toàn toàn cầu > điểm mấu chốt về chất lượng > yêu cầu rõ ràng của người dùng vào thời điểm đó > đặc điểm nhận dạng của ảnh tham khảo thực > tiêu chuẩn mặc định Clean Skin > các quy tắc về ảnh thực tế chung V1.1.

Nhận định điểm mấu chốt: lỗ chân lông, lông nhung mịn và đường viền môi đều đã biến mất hoặc da có phản xạ đồng nhất như sáp, đó là ngưỡng kích hoạt. Khi chạm ngưỡng, thay đổi prompt, thay đổi chế độ hoặc dừng lại và yêu cầu người dùng quyết định. Kết quả của việc chạm ngưỡng không được ghi là đã thông qua.

"Thủy lực sáng" chỉ được viết là làn da sáng tự nhiên do ánh sáng mang lại, không có điểm nhấn kiểu bộ lọc hay sự sharpening nhân tạo. "Công bằng" chỉ áp dụng cho các nhân vật do AI tạo ra và không áp dụng cho những thay đổi trái phép đối với màu da của ảnh tham khảo của nhân vật thật (xem Phần 12.3).

### 12.2 Ba chế độ chất da

- **Clean Skin (Mặc định):** Sạch, trắng, tinh tế, trong veo và đều màu; không có tàn nhang, vết nám, thâm mụn và khuyết điểm trên khuôn mặt rõ ràng; giữ lại chất da thật tinh tế mà không cố tình nhấn mạnh lỗ chân lông; dưỡng ẩm tự nhiên và bóng; trang điểm nude trong trẻo và chất lượng gương mặt chuẩn điện ảnh cao cấp.
- **Natural Skin:** Quay trở lại hiện thực ban đầu của V1.1, giữ lại lỗ chân lông tự nhiên, màu da thay đổi và không đối xứng nhẹ, đồng thời không chủ động loại bỏ các khuyết điểm nhỏ tự nhiên; phù hợp với phim tài liệu, người thật, chân dung người già hoặc nam giới.
- **Luxury Beauty:** Chất fashion editorial cao cấp, tinh tế hơn, trong trẻo hơn, trang điểm hoàn thiện hơn nhưng vẫn tuân theo điểm mấu chốt của Mục 12.1, không nhựa, không làm mịn, không sharpening nhân tạo.

Chế độ được gọi theo tác vụ và mặc định là Clean Skin; chế độ không thay đổi ở giữa cùng một video và việc thay đổi chế độ phải được người dùng xác nhận rõ ràng; chế độ phải được ghi trong prompt và bản ghi trường hợp. Video dài nhiều đoạn sử dụng lại nguyên văn cùng một mẫu mô tả da trong mỗi phân đoạn.

### 12.3 Ảnh tham khảo người thật

Không thể thay đổi hoặc xóa các vết tàn nhang, nốt ruồi, vết bớt, màu da và các đặc điểm nhận dạng khác trong ảnh tham khảo của người thật nếu không có sự cho phép rõ ràng của người dùng. Tiêu chuẩn Clean Skin đầy đủ chỉ áp dụng cho các nhân vật và ảnh tham khảo do AI tạo ra; ảnh thật chỉ dùng làm tham chiếu nhất quán cho video và không được làm đẹp. Nếu người dùng muốn tạo một phiên bản sạch của người thật, người dùng phải ủy quyền rõ ràng, lưu phiên bản đã sửa đổi, giữ nguyên hình ảnh gốc và thực hiện lại Phần 13 Nghiệm thu trước sau khi chỉnh sửa.

### 12.4 Prompt (được thiết kế riêng theo từng giai đoạn, không xếp chồng giới hạn một cách máy móc)

**Tham khảo giai đoạn image-to-video (mô tả da tĩnh):**

```
Clear, luminous, even-toned complexion, naturally fair skin, refined delicate skin texture, subtle realistic pores, clean and blemish-free skin, fresh natural makeup, soft translucent skin glow, cinematic beauty portrait, realistic human skin without excessive retouching.
```

Từ hạn chế: `No freckles, no dark spots, no acne, no acne scars, no hyperpigmentation, no enlarged pores, no uneven skin tone, no plastic skin, no waxy skin, no excessive smoothing.`

**Giai đoạn tạo video (mô tả độ ổn định động):**

```
Maintain clear, luminous, even-toned skin throughout the shot, subtle realistic skin texture, natural soft skin glow, fresh natural makeup, cinematic beauty portrait.
```

Từ hạn chế: `No new freckles, no new dark spots, no new blemishes appearing during movement or expression changes, no uneven skin tone, no plastic skin, no waxy skin, no excessive smoothing, no artificial sharpening.`

Natural Skin và Luxury Beauty đều sử dụng các prompt riêng và không dùng chung bộ Clean Skin; để biết mẫu prompt, hãy xem Ràng buộc `references/prompt-template.md` Chân dung chất da (V1.2).

## 13. Nghiệm thu trước chất da của ảnh tham khảo (mới trong V1.2)

Trước khi tạo video, các ảnh tham khảo phải được kiểm tra riêng lẻ chất da. Nếu không đủ tiêu chuẩn sẽ không được trực tiếp tham gia sản xuất video.

- Kiểm tra các mục: độ đồng đều của màu da, có vết tàn nhang/ vết thâm/ thâm mụn rõ ràng hay không, lỗ chân lông có tự nhiên hay không, màu da có khớp với chính người đó hay không, độ bóng có tự nhiên hay không và có đặc điểm nhận dạng nào không.
- Nghiệm thu ảnh tham khảo của người thật (bản sửa đổi V1.3): Màu da, nốt ruồi, tàn nhang, vết bớt, vết sẹo và các đặc điểm nhận dạng khác của người thật theo mặc định được giữ nguyên. Ảnh tham khảo không được trực tiếp đánh giá là không đạt chất lượng vì đặc điểm nguyên bản của người thật không đáp ứng được tính thẩm mỹ Clean Skin; các đặc điểm nguyên bản và các sai sót bất thường mới được thêm vào trong quá trình tạo phải được đánh giá riêng và các bất thường mới vẫn được xử lý theo Mục 14. Việc làm đẹp các nhân vật thật phải được người dùng ủy quyền rõ ràng. Phiên bản sửa đổi sẽ được lưu dưới dạng file mới và hình ảnh gốc sẽ được giữ lại. Sau khi chỉnh sửa phải nghiệm thu lại.
- Kết quả được chia làm 3 cấp độ: đạt, đạt có nhận xét và không đạt.
- Nếu không vượt qua thì sẽ không được tạo trực tiếp. Trước tiên, bạn phải xin phép chỉnh sửa từ người dùng. Phương pháp chỉnh sửa do người dùng chọn: tạo lại ảnh tham khảo, lưu phiên bản sửa đổi với sự cho phép của người dùng, thay đổi chế độ chất da hoặc chấp nhận nguyên bản và ghi lại dưới dạng ngoại lệ.
- Lưu bản đã sửa thành file mới và không bao giờ ghi đè lên ảnh tham khảo gốc; chấp nhận lại sau khi sửa.

## 14. Bổ sung nghiệm thu chất lượng: quy tắc trừ điểm và phủ quyết thẩm mỹ (mới ở V1.2)

### 14.1 Quy tắc trừ điểm (ví dụ phải nêu cơ sở)

- Da hơi không đều màu: bị trừ 1-3 điểm.
- Nếu xuất hiện các đốm nhỏ trong một khung hình: bị trừ 3-5 điểm; nếu điểm không mong muốn xuất hiện liên tục trong nhiều khung hình: sẽ bị trừ 5-8 điểm.
- Lỗ chân lông bị nhẵn hoặc có vẻ dẻo: trừ 5-10 điểm.
- Chuyển tone da: trừ 5-8 điểm.
- Không được trừ điểm nhiều lần cho cùng một vấn đề nếu không có căn cứ (xem Mục 10.2); điểm tối thiểu cho mỗi tiểu mục tính điểm là 0 điểm.

Nút trích xuất frame (trích xuất frame thích ứng V1.3, thay thế các nút 0, 2, 4, 6, 8, 9,5 giây cố định): Dựa trên thời lượng đo thực tế của video, các khung hình hợp lệ được chọn gần 0%, 20%, 40%, 60%, 80% và 95% theo mặc định và các khung được trích xuất tại các vị trí có thay đổi biểu thức, sai sót bất thường hoặc thay đổi chuyển động. Không truy cập các nút vượt quá thời lượng thực tế của video và không dùng frame tĩnh trích xuất để mạo nhận nghiệm thu chuyển động hoàn chỉnh. Khi trích xuất frame, hãy tập trung vào việc liệu các điểm có xuất hiện xuất hiện từ hư không hay không và liệu texture có càng chuyển động càng giả hay không.

### 14.2 Cơ chế phủ quyết thẩm mỹ người dùng độc lập

Từ chối được tính điểm riêng biệt. Khi bị từ chối về mặt thẩm mỹ hoặc điểm mấu chốt cứng rắn về chất lượng được kích hoạt, cho dù điểm tổng thể có cao đến đâu, nó cũng sẽ không tự động được thông qua.

Tình trạng đào thải: Tàn nhang, đốm và thâm mụn rõ ràng xuất hiện bất ngờ trong chuyển động hoặc khi biểu cảm thay đổi; xuất hiện các mảng màu hoặc màu da không đồng đều; da trở nên dẻo hoặc như sáp; màu da drift đáng kể; đặc điểm vốn có của chính người đó bị làm mịn mất để xóa đốm. Loại bỏ thẩm mỹ dựa trên chế độ đã chọn và ảnh tham khảo (mới trong V1.3): Phân biệt giữa các đặc điểm ban đầu của ảnh tham khảo và các sai sót bất thường mới được thêm vào trong quá trình tạo. Các đặc điểm ban đầu không phải là lý do để từ chối và các điểm bất thường mới sẽ được xử lý theo phần này.

Sau khi kích hoạt sẽ ghi là "từ chối thẩm mỹ, không thành công" và bước tiếp theo do người dùng quyết định: tạo lại, sửa ảnh tham khảo hoặc thay đổi chế độ; sẽ không có thử lại tự động.

## 15. Clean Skin Thí nghiệm kiểm soát EXP-001 (mới ở V1.2, đang được thử nghiệm)

> Cập nhật trạng thái (2026-12-03, V1.3): Phần này là bản ghi kế hoạch ban đầu và văn bản gốc được giữ lại. Giai đoạn A và Giai đoạn B thực tế đã được triển khai vào ngày 02-12-2026 (Clean Skin ảnh tham khảo EXP-001-A, video EXP-001-B), xem `cases/clean-skin-exp001-a/` và `cases/clean-skin-exp001-b/`; việc so sánh ba chế độ (Natural Skin, Luxury Beauty) vẫn chưa được triển khai, xem Phần 17 và 18.

Thí nghiệm này vẫn chưa được thực hiện. Sau đây là một kế hoạch và không thể rút ra kết luận về hiệu năng. Kết quả của một mẫu không nên khái quát hóa thành các quy tắc chung.

### 15.1 Giai đoạn A: thử nghiệm đối chứng chế độ chất da của ảnh tham khảo

Cùng một nhân vật, cùng bố cục, cùng ánh sáng, chỉ thay đổi chế độ chất da, Clean Skin / Natural Skin / Luxury Beauty, mỗi thứ tạo ra một ảnh tham khảo; so sánh độ đồng đều của màu da, các đốm bất ngờ, độ chân thực của kết cấu và rủi ro về độ dẻo; mỗi ảnh tham khảo đều đi qua Phần 13 để được nghiệm thu trước.

### 15.2 Giai đoạn B: thử nghiệm đối chứng độ ổn định chất da động trong video

Sử dụng cùng một ảnh tham khảo được chấp nhận, kiểm soát các biến khác (cảnh, camera movement, cấp độ diễn xuất, ánh sáng, thời lượng) không thay đổi, chỉ điều chỉnh các prompt video chất da và so sánh độ ổn định động của ba chế độ: liệu tàn nhang, vết nám hoặc khuyết điểm trên da có được thêm vào trong quá trình thay đổi chuyển động và biểu cảm hay không, liệu kết cấu có ổn định hay không và màu da có bị trôi hay không.

### 15.3 Yêu cầu ghi lại

Ghi lại các thông số seed, phiên bản mô hình và lần tạo ngẫu nhiên; các tham số không thể lấy được sẽ được đánh dấu rõ ràng là không xác định. Mỗi lần tạo phải được người dùng ủy quyền riêng. Sẽ không có lần thử lại tự động và không có việc tạo hàng loạt tự động. Kết quả thí nghiệm được lưu trữ trong `cases/`, phân biệt giữa quan sát thực tế, đánh giá chủ quan và giả thuyết cần xác minh.

## 16. Quản lý phiên bản và bảo mật (mới ở V1.2)

- V1.2 là bản nâng cấp chỉ có văn bản. Không có hình ảnh hoặc video nào được tạo ra, không tiêu tốn hạn mức, không cài đặt tập lệnh hoặc phần phụ thuộc nào và không có dịch vụ bên ngoài nào được gọi.
- V1.4-dev đã được sao lưu đầy đủ trước khi nâng cấp. Để biết đường dẫn sao lưu, hãy xem thư mục gốc skill `CHANGELOG.md` V1.5-dev.
- Xếp hạng lịch sử V1.1 vẫn giữ nguyên và không bị sửa đổi về trước; tất cả các phiên bản lịch sử và trường hợp thử nghiệm đều được giữ lại.
- V1.2 đã được đánh dấu là đóng băng giai đoạn vào ngày 2026-12-02 và có thể được đưa vào quá trình tạo thực tế, xem Phần 17. Thử nghiệm cuộc gọi giữa các phiên và thử nghiệm tạo thực tế (Clean Skin EXP-001-A, EXP-001-B, EXP-002) đã được hoàn thành trước khi đóng băng.

## 17. Hồ sơ đóng băng theo giai đoạn (2026-12-02, V1.2)

- Trạng thái: Ultra-Realistic Portrait Engine V1.2 được đánh dấu là **đóng băng theo giai đoạn, sẵn sàng để tạo thực tế**.
- Phạm vi đóng băng: Không sửa đổi các quy tắc tạo cốt lõi hiện có; những sáng tạo tiếp theo sẽ chỉ sử dụng các quy tắc V1.2 hiện có khi được người dùng ủy quyền rõ ràng và không được phép nâng cấp hoặc thay đổi trái phép đối với các module. Việc giải phóng phải được người dùng ủy quyền rõ ràng.
- Căn cứ chấp nhận:
 - Clean Skin EXP-001-A: Đã hoàn thành với tham chiếu đến image-to-video, được phê duyệt có nhận xét, điểm chất da tĩnh gốc của Muse 17/19, chính thức được xác nhận là nhân vật chính EXP-001.
 - Clean Skin EXP-001-B: Video 10 giây, độ ổn định động của da đã đạt (23/25), điều khiển Level 1 diễn xuất không thành công, điểm trích xuất frame sơ bộ của Muse 80/100.
 - Clean Skin EXP-002: Video gốc 5 giây, độ ổn định động của da đạt (23/25), vượt qua trích xuất frame sơ bộ Level 1, điểm trích xuất frame sơ bộ của Muse 90/100.
- Ghi rõ:
 - Clean Skin đã hoàn tất xác minh thực chiến sơ bộ.
 - Natural Skin và Luxury Beauty chưa được thử nghiệm.
 - Việc tạo video 5 giây thành công một lần nhưng thời lượng vẫn không được đảm bảo.
 - Các cảnh quay ngắn 5 giây có thể được sử dụng làm chiến lược sản xuất ưu tiên và không được khẳng định là ổn định hơn 10 giây.
 - Lưu giữ tất cả các thí nghiệm lịch sử và hồ sơ lỗi.
 - Không sửa đổi các quy tắc sáng tạo cốt lõi hiện có.
- Bản chất của thao tác này: Chỉ trạng thái chấp nhận và các tài liệu liên quan mới được cập nhật, các quy tắc tạo cốt lõi trong Phần 1-15 của module này không được sửa đổi, các bản ghi thử nghiệm trong `cases/` không được sửa đổi, không có hình ảnh hoặc video nào được tạo, không tiêu tốn hạn mức và không có tập lệnh hoặc phần phụ thuộc nào được cài đặt.

## 18. Bản ghi tối ưu hóa hiệu quả (V1.3 Efficiency Edition, 2026-12-03)

- Ủy quyền: Người dùng ủy quyền rõ ràng việc dỡ bỏ tình trạng đóng băng theo giai đoạn V1.2 và chỉ được phép sửa đổi nội dung được chỉ định trong bảy tối ưu hóa này; tình trạng đóng băng theo giai đoạn V1.2 sẽ được dỡ bỏ sau bản nâng cấp này. V1.3 đã được người dùng xác nhận là đóng băng theo giai đoạn vào ngày 2026-12-03 và có thể được đưa vào workflow sáng tạo hằng ngày, xem Phần 19; việc giải phóng phải được người dùng cho phép rõ ràng và các nâng cấp có mục tiêu sẽ chỉ được xem xét khi phát sinh các vấn đề rõ ràng và đáng cải thiện.
- Bảy cách tối ưu hóa này (tối ưu hóa văn bản thuần túy, không khẳng định là đã cải thiện chất lượng tạo video thực tế):
 1. Xác nhận yêu cầu đơn giản hóa: Bước 8 được thêm vào Mục 7.1 và các thông số mặc định hàng ngày (10 giây, 9:16, nhân vật AI Clean Skin, người thật giữ nguyên đặc điểm nhận dạng và chất da thật, chọn ánh sáng tự nhiên và thực tế theo cảnh, tự động chọn chuyển động và hành động của camera theo mục tiêu sáng tạo của người dùng) được tự động bổ sung; chỉ những thông tin quan trọng ảnh hưởng đáng kể đến kết quả và không thể suy luận một cách hợp lý mới được hỏi; thông tin đã được cung cấp không được hỏi nhiều lần; yêu cầu rõ ràng của người dùng được ưu tiên hơn các giá trị mặc định.
2. Tách biệt hiện thực trực quan và độ phức tạp diễn xuất: Phần 8.1 làm rõ rằng Level 1–3 thuộc về độ phức tạp diễn xuất và phân loại rủi ro, không phải cấp độ hiện thực trực quan; cả ba cấp độ đều theo đuổi kết cấu nhiếp ảnh chân thực tối ưu; các hành động như chạy, mỉm cười, quay đầu, v.v. được người dùng yêu cầu rõ ràng không được hủy bỏ khi chưa được phép do theo đuổi chủ nghĩa hiện thực tối thượng; máy quay cố định, chuyển động tối thiểu là một chiến lược có độ phức tạp thấp, điều đó không có nghĩa là nó đã được chứng minh là tốt hơn trong mọi tình huống.
 3. Ba điều chỉnh logic chấp nhận chế độ chất da: Các phần 10.2, 14.1 và 14.2 được đánh giá theo mục tiêu chế độ đã chọn. Kết cấu tự nhiên, tàn nhang và sự thay đổi màu da của Natural Skin không bị coi là khuyết điểm bất thường; sự bác bỏ về mặt thẩm mỹ giúp phân biệt những đặc điểm ban đầu và những bất thường mới.
 4. Tiếp nhận và chỉnh sửa ảnh tham khảo của người thật: Mục 13 Đặc điểm nhận dạng của người thật theo mặc định được giữ nguyên và không bị đánh giá trực tiếp là không đủ tiêu chuẩn vì đặc điểm ban đầu không đáp ứng được tính thẩm mỹ Clean Skin; việc làm đẹp phải được người dùng ủy quyền rõ ràng và phiên bản sửa đổi sẽ được lưu riêng.
 5. Phân biệt giữa quá trình sáng sáng tạo hằng ngày và quá trình thử nghiệm chuyên nghiệp: xem bên dưới.
 6. Trích xuất frame thích ứng: Mục 14.1 trích xuất các khung khoảng 0%, 20%, 40%, 60%, 80% và 95% thời lượng đo thực tế và bổ sung các khung khi có thay đổi; các nút vượt quá thời lượng thực tế sẽ không được phép truy cập và các khung tĩnh không được phép chuyển thành nghiệm thu chuyển động hoàn toàn.
 7. Đơn giản hóa skill chính: Xóa phần "Quy tắc câu lệnh cho các module chuyên môn mới trong tương lai" trong SKILL.md; Skill chính chỉ giữ lại các mô tả skill cần thiết, lối vào cuộc gọi cho ba module, quy tắc lập lịch, workflow công cộng, chuẩn bàn giao, quy tắc kiểm soát chi phí và bảo mật toàn cầu; hạn chế trùng lặp giữa Skill chính và module chân dung được giảm bớt; hồ sơ lịch sử được lưu thống nhất bởi CHANGELOG.md.
- Sáng tạo hằng ngày (quy trình mặc định): Việc ra quyết định chuyên nghiệp được tự động hoàn thành trong nội bộ và các kế hoạch tạo ngắn gọn cũng như prompt thực thi được cung cấp cho người dùng, được tạo sau khi xác nhận; sau khi tạo, việc kiểm tra khung cần thiết, nghiệm thu chất lượng khóa và hướng dẫn nghiệm thu chuyển động được hoàn thành. Không bắt buộc phải nộp báo cáo điểm 100 đầy đủ và không bắt buộc phải lưu trữ các trường hợp thực nghiệm. Việc sáng tạo hằng ngày không được làm giảm điểm mấu chốt của chất lượng cốt lõi trong Phần 12.1; nó được tạo sau khi người dùng xác nhận, không tự động thử lại, không ghi đè lên tài liệu gốc và các quy tắc kiểm soát chi phí được giữ lại.
- Thí nghiệm chuyên nghiệp (được thực hiện khi người dùng yêu cầu rõ ràng): Lưu giữ toàn bộ hệ thống 100 điểm, kiểm soát biến số, phân tích khung, hồ sơ thí nghiệm và quy tắc lưu trữ, xem Phần 10, 14, 15 và Thư mục gốc skill `SKILL.md` Workflow Điều 6.
- Trạng thái xác minh hiện tại: Clean Skin đã hoàn thành xác minh thực chiến sơ bộ (EXP-001-A, EXP-001-B, EXP-002); Natural Skin và Luxury Beauty chưa được thử nghiệm; tạo video 5 giây thành công một lần nhưng thời lượng vẫn không được đảm bảo; Các cảnh quay ngắn 5 giây có thể được sử dụng làm chiến lược sản xuất ưu tiên và không được khẳng định là ổn định hơn 10 giây; Phần 15 của thí nghiệm điều khiển ba chế độ vẫn chưa được thực hiện. 2026-12-03 Chân dung bên cửa sổ lớp học (cô gái 18 tuổi, Clean Skin, Level 1) được trích xuất và phát hiện mắt tiếp tục nhắm trong 2-6 giây và đối tượng từ từ tiến lại gần. Level 1 không thành công. Kết quả này là bản ghi sáng tạo hằng ngày và chưa được lưu trữ dưới dạng trường hợp thử nghiệm chính thức.
- Bản chất của thao tác này: Chỉ các phần 7.1, 8.1, 10, 10.2, 13, 14.1, 14.2 của module này, phần 18 mới và thông tin phiên bản tiêu đề file được cập nhật đồng thời các phần chính SKILL.md, CHANGELOG.md, INSTALL-NOTES.md; các file lõi của module phong cảnh và module camera movement không được sửa đổi và phiên bản gốc không được sửa đổi. `muse-video-prompt-skill`, kết quả thử nghiệm được lưu trữ chưa được sửa đổi, không có hình ảnh hoặc video nào được tạo, không có khoản hạn mức nào được sử dụng và không có tập lệnh hoặc phần phụ thuộc nào được cài đặt.

## 19. Hồ sơ đóng băng theo giai đoạn (2026-12-03, V1.3)

- Trạng thái: Ultra-Realistic Portrait Engine V1.3 Efficiency Edition được đánh dấu là **đóng băng theo giai đoạn, sẵn sàng sáng tạo hằng ngày**.
- Phạm vi cố định: Không sửa đổi các quy tắc tạo cốt lõi hiện có; trong tương lai, bạn sẽ chỉ sử dụng các quy tắc V1.3 hiện có để sáng tạo hằng ngày theo sự cho phép rõ ràng của người dùng và không nâng cấp hoặc sửa đổi các module mà không được phép. Việc giải phóng phải được người dùng cho phép rõ ràng và các nâng cấp có mục tiêu sẽ chỉ được xem xét khi phát sinh các vấn đề rõ ràng và đáng cải thiện; trong tương lai, việc sáng tạo thực tế sẽ là trọng tâm chính.
- Cơ sở chấp nhận: 2026-12-03 tác phẩm hàng ngày V1.3 đầu tiên (cận cảnh khuôn mặt phụ nữ trưởng thành trẻ trung và ngọt ngào của Trung Quốc, 9:16, Clean Skin, Level 1), ảnh tham khảo và phim thành phẩm (file media, không có trong bản phát hành này). Kết luận nghiệm thu của người dùng: Nghiệm thu chất lượng hình ảnh và thẩm mỹ nhân vật đã đạt, điều khiển Level 1 diễn xuất không thành công, chấp nhận kết quả hiện tại và không tạo lại.
- Trải nghiệm sáng tạo thực tế (hồ sơ sáng sáng tạo hằng ngày, trường hợp thử nghiệm không chính thức):
 - Tính nhất quán của nhân vật, chất da, ánh sáng và bóng tối tự nhiên và độ ổn định của máy quay cố định đều tốt.
 - Chớp mắt tự nhiên vẫn có thể gây nhắm mắt liên tục: hai lần nhắm mắt liên tục trong video này khoảng 1–1,5 giây (khoảng 1,5–2,5 giây, 8,0–9,0 giây), vượt quá chớp mắt tự nhiên; kiểu nhắm mắt liên tục tương tự cũng xảy ra trong lần thử Level 1 trước đó (chân dung bên cửa sổ lớp học, Clean Skin EXP-001-B).
 - Hiện tượng này được liệt kê là **hạn chế kiểm soát của mô hình hiện tại cần được giải quyết** và không thể khẳng định là đã được giải quyết; Việc sáng tạo hằng ngày tiếp theo phải giải thích trung thực rủi ro trong kế hoạch và kiểm tra nó một cách trung thực theo trích xuất frame thích ứng trong quá trình nghiệm thu.
- Ghi rõ:
 - Clean Skin đã hoàn thành việc xác minh thực chiến sơ bộ; Natural Skin và Luxury Beauty chưa được thử nghiệm.
 - Việc tạo video 5 giây thành công một lần nhưng thời lượng vẫn không được đảm bảo; Các cảnh quay ngắn 5 giây có thể được sử dụng làm chiến lược sản xuất ưu tiên và không thể khẳng định là ổn định hơn 10 giây.
 - Lưu giữ tất cả các thí nghiệm lịch sử và hồ sơ chỉnh sửa; giữ ảnh tham khảo này, hồ sơ sản xuất và nghiệm thu.
 - Không sửa đổi các quy tắc sáng tạo cốt lõi hiện có.
- Bản chất của thao tác này: chỉ cập nhật trạng thái phiên bản (phần này, mô tả tiêu đề file, các bản ghi liên quan đến SKILL.md, CHANGELOG.md, INSTALL-NOTES.md chính), không sửa đổi các quy tắc tạo cốt lõi của Phần 1-18 của module này, không thêm chức năng mới, không sửa đổi các bản ghi thử nghiệm trong `cases/`, không tạo hình ảnh hoặc video, không tiêu tốn hạn mức và không cài đặt tập lệnh hoặc phần phụ thuộc.

## 20. Bản ghi nâng cấp V1.4 Natural Performance Edition (2026-12-03)

- Ủy quyền: Người dùng ủy quyền rõ ràng dỡ bỏ tình trạng đóng băng theo giai đoạn của V1.3 và nâng cấp lên V1.4 Natural Performance Edition; chỉ nội dung liên quan đến bản nâng cấp này sẽ được sửa đổi, các module khác sẽ không được xây dựng lại và phiên bản gốc `muse-video-prompt-skill` sẽ không được sửa đổi.
- Khái niệm cốt lõi: Ổn định bản sắc + Tự do biểu diễn + Chủ nghĩa hiện thực điện ảnh (ngoại hình ổn định, tự do diễn xuất, hiện thực tối thượng).
- Sự thay đổi này:
1. Xây dựng lại cơ chế diễn xuất tại Mục 8: Level 1 - Strict Control (chân dung tĩnh, kiểm soát nhận dạng chính xác, cảnh động ít), Level 2 - Natural Performance (các chế độ ưu tiên chụp chân dung đời thường, tình yêu tuổi trẻ, chân dung đời thường, cận cảnh nhân vật đám cưới), Level 3 - Cinematic Performance (kể chuyện phim, MV ca nhạc, chuyển biến cảm xúc, nhân vật có diễn xuất phức tạp); ba cấp độ đại diện cho độ phức tạp diễn xuất và tạo ra rủi ro, nhưng không đại diện cho chất lượng hình ảnh hoặc mức độ chân thực; các hành động do người dùng yêu cầu rõ ràng sẽ được ưu tiên và không được hủy nếu không được phép với lý do giảm thiểu rủi ro; diễn xuất nhân vật và camera movement được quyết định độc lập, máy quay cố định không còn là yêu cầu mặc định cho tất cả các tác vụ chân dung.
 2. Đã thêm thiết kế prompt phần 8.2 diễn xuất: ưu tiên sử dụng ngôn ngữ đạo diễn tích cực và toàn diện để hướng dẫn trạng thái diễn xuất; khuyến nghị ngôn ngữ diễn xuất xem phần 8.2; không còn sử dụng `No teeth showing`, `No mouth opening`, `No smile change`, `No head turn`, `No facial expression change` Là yêu cầu mặc định cho ảnh chân dung thông thường, nó chỉ được sử dụng khi người dùng yêu cầu rõ ràng hoặc khi cảnh quay cụ thể thực sự yêu cầu; tránh những từ ngữ hạn chế lặp đi lặp lại, mâu thuẫn và quá chi tiết; không dùng từ ngữ mạnh mẽ, mơ hồ để gợi cảm xúc khóc, đau đớn hoặc biểu cảm cường điệu không phù hợp với bối cảnh.
3. Giữ lại các ưu điểm cốt lõi ban đầu: Clean Skin hệ thống chất da, bảo vệ các đặc điểm nhận dạng nhân vật thực, tiêu chuẩn quay siêu thực tối ưu, ánh sáng và bóng tối ở chuẩn điện ảnh và bố cục, quản lý tính nhất quán của nhân vật, ra quyết định theo lộ trình kỹ thuật của text-to-video và image-to-video, ủy quyền do người dùng tạo, bảo vệ tài liệu gốc, cấm tự động thử lại, kiểm soát chi phí và các nguyên tắc ưu tiên hiệu quả; Không được đánh đổi tính nhất quán về nhận dạng nhân vật, chất da thật hoặc cấu trúc cơ thể con người để có được những màn trình diễn tự nhiên.
4. Workflow hàng ngày: Người dùng có thể độc lập thêm các chi tiết chuyên môn sau khi đề xuất ý tưởng; chỉ yêu cầu những thông tin có ảnh hưởng đáng kể đến kết quả và không thể suy luận một cách hợp lý; ưu tiên xuất các giải pháp ngắn gọn và prompt có thể thực hiện được trong quá trình sáng sáng tạo hằng ngày và không xuất các báo cáo thử nghiệm dài dòng theo mặc định; đánh giá ngắn gọn dựa trên hiệu ứng hình ảnh thực tế sau khi tạo; khi cùng một vấn đề vẫn chưa được giải quyết thông qua hai lần tối ưu hóa liên tiếp, hãy ngừng tạo lặp lại và đánh giá lại chiến lược sáng tạo (xem Danh mục gốc skill `SKILL.md` Operating Rules Điều 12).
 5. Cập nhật đồng bộ: Chính SKILL.md (phiên bản V2.2, cấp độ mặc định của câu lệnh nhanh chân dung, điểm thực hiện mục 5, cộng tác module, Operating Rules mục 12, bản ghi phiên bản), `references/prompt-template.md` (phần mới của prompt diễn xuất chân dung prompt V1.4), CHANGELOG.md, INSTALL-NOTES.md.
- Kiểm tra xung đột quy tắc cũ: Phần 8 "Nguyên tắc chuyển động tối thiểu" ban đầu (Ưu tiên cận cảnh siêu thực cuối cùng máy quay cố định, nụ cười mím môi mặc định, cấm lộ răng/há miệng/quay đầu làm yêu cầu mặc định) đã được cơ cấu lại theo bản nâng cấp này và không còn là quy tắc mặc định cho ảnh chân dung thông thường; chỉ có Level 1 giữ được sự kiểm soát chặt chẽ. `references/prompt-template.md` Sau khi kiểm tra không có mục từ hạn chế nào xung đột với phiên bản mới của cơ chế diễn xuất. Chỉ một phần mới của prompt V1.4 diễn xuất được thêm vào. module phong cảnh V1.1, module camera movement V1.0 chưa được sửa đổi; Module giám đốc đám cưới đã bị xóa trong phiên bản V2.0, phiên bản này không tồn tại và không có nội dung để thay đổi.
- Trạng thái xác minh: V1.4 chưa bị đóng băng, đang chờ xác minh thực chiến. Bản nâng cấp này là bản nâng cấp chỉ có văn bản. Không có hình ảnh hoặc video nào được tạo ra và không có khoản hạn mức nào được sử dụng. Ba bài kiểm tra chỉ có văn bản (cận cảnh ánh mắt trầm lặng, cô gái trẻ mỉm cười tự nhiên trên bãi biển và chú rể mỉm cười hạnh phúc trong đám cưới) chỉ xác minh logic lựa chọn chế độ và không được mô tả là chất lượng video thực tế đã được xác minh.
- Bản chất của thao tác này: chỉ cập nhật Mục 8 của module này, thêm Mục 8.2 và Mục 20, thông tin phiên bản tiêu đề file và đồng thời cập nhật chính SKILL.md, prompt-template.md, CHANGELOG.md, INSTALL-NOTES.md; các file lõi module phong cảnh, module camera movement không được sửa đổi, phiên bản gốc `muse-video-prompt-skill` không được sửa đổi, kết quả thử nghiệm được lưu trữ không được sửa đổi, không có hình ảnh hoặc video nào được tạo, không tiêu tốn hạn mức và không có tập lệnh hoặc phần phụ thuộc nào được cài đặt.

## 21. Chủ nghĩa hiện thực cảm xúc - Tính xác thực về cảm xúc (mới ở V1.5)

Phần này tích hợp kinh nghiệm của nghiên cứu sơ bộ đặc biệt về tính xác thực của cảm xúc (2026-12-03, bốn thử nghiệm: EXP-EMOTION-001 Cửa sổ yên tĩnh, nụ cười kiềm chế EXP-EMOTION-002, tiếng cười quán cà phê EXP-EMOTION-003/003B, lời chia tay không lời EXP-EMOTION-004) vào sáu khả năng của công cụ chụp chân dung. Sáu khả năng này là một phần của module chân dung V1.5, **không thêm công cụ thứ năm**; module tài liệu đời sống kế thừa các phần áp dụng thông qua cơ chế thực thi chung, xem `references/life-documentary.md` Mục 16.

Tình trạng bằng chứng được nêu trung thực: 4 thí nghiệm đều là những ca dương tính sơ bộ, chưa được kiểm chứng chặt chẽ; Việc sửa chữa phối cảnh và chất da của 003B cũng như sự chấp nhận trực quan sơ bộ của 004 đều là kết quả của một lần tạo duy nhất và không nên khái quát hóa để có nghĩa là mọi lần tạo đều có thể thành công. Phần này chỉ thay đổi cách thiết kế cảm xúc và cách viết prompt. Nó không thay đổi khả năng của mô hình video nền tảng và không được phép khẳng định rằng nó đã cải thiện chất lượng tạo video thực tế.

### 21.1 Emotional Motivation - động lực cảm xúc

- Ưu tiên hình thành động cơ cảm xúc tự nhiên thông qua hoàn cảnh, đối tượng chú ý, ký ức và các mối quan hệ của nhân vật, thay vì trực tiếp ra lệnh cho nhân vật diễn xuất thể hiện một biểu cảm nào đó.
- Khi viết động lực bằng prompt, hãy dùng những lý do bên trong để diễn đạt, chẳng hạn như "nghĩ đến một người từng yêu sâu đậm nhưng giờ đã rời xa" "thấy người đi đường cầm ô ngoài cửa sổ khiến mình nhớ về một kỷ niệm ấm áp". Sẽ không có cảnh hồi ức mới nào được thêm vào và cảnh hiện tại sẽ không bị thay đổi trừ khi người dùng yêu cầu rõ ràng.
- Động cơ phải được khán giả cảm nhận qua ánh mắt và hành động chứ không dựa vào lời kể hay giải thích. Khi không thể cảm nhận được động lực, kế hoạch được coi là chưa hoàn thành và không thể che đậy bằng các biểu tượng cảm xúc mạnh hơn.
- Động lực phù hợp với lựa chọn Cấp độ: ưu tiên động lực yên tĩnh, kiềm chế Level 1; niềm vui tự nhiên và tương tác đời thường nên dùng Level 2; biến chuyển cảm xúc trong tường thuật phức tạp thì dùng Level 3.

### 21.2 Emotional Intensity - cường độ cảm xúc

- Lựa chọn thích ứng cường độ cảm xúc theo nhu cầu và kịch bản của người dùng: bình tĩnh, mỉm cười, cười tự nhiên, buồn bã, v.v.; cường độ phải được ghi rõ trong kế hoạch và đưa đúng vào prompt, không để prompt tự ứng biến ngoài cường độ đã chọn.
- **Kiềm chế không có nghĩa là vô cảm, và tính chân thực không có nghĩa là phải kiềm chế.** Trong những cảnh bị kiềm chế, sau khi bình tĩnh lại, mắt vẫn phải giữ lại dư vị cảm xúc mờ nhạt (EXP-EMOTION-004: 9,5 giây để lấy lại bình tĩnh nhưng vẫn còn dư vị u sầu, chấp nhận đã qua); trong các cảnh thực, được phép cười tự nhiên, lộ răng và nheo mắt (EXP-EMOTION-003B: tiếng cười tối đa là 4~7 giây, chấp nhận đã qua).
- Không áp dụng lại các hạn chế cơ học chung về lộ răng, nhắm mắt, quay đầu, cau mày, thay đổi biểu cảm; Định nghĩa kiểm soát chặt chẽ của riêng Level 1 (phần 8.1) là yêu cầu cấp độ do người dùng chọn, không phải là hạn chế mặc định và không được khái quát hóa thành quy tắc mặc định cho tất cả các chân dung.
- Mô tả đồng bộ về cường độ và rủi ro: cường độ càng cao thì nguy cơ lệch danh tính, chất da mất kiểm soát, mất kiểm soát ánh nhìn càng cao. Điều này phải được ghi vào kế hoạch và được nghiệm thu theo Mục 10 và 14.

### 21.3 Attention Dynamics - thay đổi sự chú ý

- Kế hoạch làm rõ mối quan hệ hợp lý giữa ánh mắt nhân vật và đối tượng chú ý: ai đang nhìn, đang nhìn gì, khi nào cần chuyển sự chú ý, sự chú ý có luôn đổ dồn vào cùng một đối tượng hay không; việc thay đổi sự chú ý phải có động cơ (cười đùa, nghĩ đến ai đó, nghe một câu nào đó), không được trôi dạt vô cớ.
- **Cảnh first-person POV nghiêm ngặt, prompt phải nêu cùng lúc hai điểm, một điểm không thể thiếu:** (1) Máy quay là góc nhìn của đối tượng tương tác; (2) Đối tượng tương tác hoàn toàn không có trong khung hình và chỉ người được quay mới là chủ thể tiền cảnh. Văn bản ràng buộc có sẵn (xem `references/prompt-template.md` Mẫu ràng buộc tính chân thực cảm xúc chân dung):
 - `Strict First-Person POV: The camera represents her boyfriend's point of view. Her boyfriend remains completely off-camera throughout the entire video. Only the woman is visible as the foreground subject.`
- Biểu thức yếu không hợp lệ: nếu chỉ viết "nghe bạn trai" và "nhìn bạn trai" mà không viết ràng buộc ngoài khung hình, mô hình sẽ vẽ đối tượng tương tác vào màn hình. Bài học từ EXP-EMOTION-003: Kế hoạch yêu cầu bạn trai không xuất hiện trong khung hình, nhưng prompt thực hiện không được chỉ định và khuôn mặt của bạn trai sẽ lọt vào mép phải màn hình sau 2 giây; 003B được sửa sau khi thêm các ràng buộc mạnh.
- Kiểm tra trong quá trình nghiệm thu: đối tượng tương tác có nằm trong khung không (nếu có khung nào xuất hiện sẽ không vượt qua); liệu đường ngắm của nhân vật có rơi vào đối tượng chú ý đã thiết lập hay bị lệch mà không có lý do hay không (vấn đề 003B được chấp nhận: 2 ~ 3 giây và 9,5 giây, đường ngắm hơi lệch so với hướng của ống kính).

### 21.4 Emotional Arc - vòng đời cảm xúc

- Thiết kế sự hình thành, phát triển, đỉnh cao, nhạt phai, dư vị của cảm xúc theo nhu cầu của cảnh quay; viết vòng cung vào kế hoạch chứ không phải danh sách các hành động cơ học từng giây.
- **Không bắt buộc mọi cảnh quay đều phải có cung bậc cảm xúc hoàn chỉnh**: ảnh chân dung tĩnh, cận cảnh danh tính và ảnh phản ứng ngắn chỉ có thể có các trạng thái cảm xúc mà không có cung bậc cảm xúc hoàn chỉnh; chúng không được tạo ra để hiển thị các biểu thức vi mô diễn xuất.
- Đỉnh phải có động lực và quá trình lắng xuống: tiếng cười phải lên dần và dịu xuống tự nhiên (003B: nụ cười nhẹ → nở rộng → đỉnh điểm 4~7 giây → nhạt dần → dư vị nhẹ nhàng); nỗi buồn phải có cảm xúc ấm dần phai nhạt và trở lại bình tĩnh (004: bình tĩnh có chút ấm áp → cảm xúc ấm dần lắng xuống, thoáng cô đơn → hơi thở nhẹ nhàng → khôi phục lại sự bình tĩnh và giữ lại dư vị).
- Dư vị là một phần của cung cảm xúc: sau khi cảm xúc lắng xuống, đôi mắt phải giữ lại dư vị nhẹ phù hợp với động cơ, không được trở về 0 trong chốc lát hoặc trở nên trống rỗng, buồn tẻ.

### 21.5 Temporal Skin Consistency - tính nhất quán chất da theo thời gian

- Tăng cường các quy định về giai đoạn video ở Mục 12.4: **Giữ chất da của ảnh tham khảo gốc và danh tính nhân vật được kế thừa hoàn toàn xuyên suốt video**, bao gồm toàn bộ quá trình mỉm cười, cười lớn, cử động đầu và những thay đổi cảm xúc tinh tế; chất da; việc nghiệm thu dựa trên việc trích xuất frame thích ứng theo Mục 14.1 và các khung được thêm vào khi biểu thức thay đổi.
- Không tự ý thêm tàn nhang, đốm đỏ, mụn trứng cá, nám hoặc khuyết điểm da nhân tạo: sự xuất hiện của các đốm mới rời rạc trong bất kỳ khung hình nào sẽ gây ra sự từ chối thẩm mỹ ở Mục 14.2. Bài học từ EXP-EMOTION-003: Những đốm đỏ mới xuất hiện trên cả hai má bắt đầu từ 2 giây và kéo dài cho đến hết. Tính nhất quán về thời gian Clean Skin không thành công; sau khi 003B thêm các ràng buộc rõ ràng, không thấy lỗi mới nào trong 11 điểm khung.
- Cho phép đỏ ửng tự nhiên trên da, chất da thật và thay đổi biểu cảm hợp lý; không sử dụng phương pháp làm mịn da quá mức hoặc chất da bằng nhựa quá mức; Phần 12.1 Điểm mấu chốt của chất lượng được ưu tiên hơn tất cả các mô tả về chất da.
- Văn bản ràng buộc có sẵn (xem `references/prompt-template.md` Mẫu ràng buộc tính chân thực cảm xúc chân dung):
 - `Temporal Skin Consistency: Preserve the original clean, clear and even-toned complexion from the reference image consistently throughout the entire video, including during smiling, laughing and head movement. Maintain the original skin details and identity. Natural subtle facial flushing is allowed, but do not introduce new freckles, red spots, acne, pigmentation, blemishes or artificial skin imperfections. Preserve realistic delicate skin texture without excessive smoothing.`
- Ràng buộc này không đảm bảo lần tạo nào cũng thành công: có trường hợp sửa chữa sơ bộ (003B) và cũng không đảm bảo lần tạo nào cũng thành công; trong trường hợp không thành công, nó sẽ được xử lý theo Mục 14.2 và người dùng sẽ quyết định có tạo lại hay không.

### 21.6 Prompt Integrity Check - kiểm tra tính đầy đủ của prompt

- **Trước khi tạo, hãy xác minh xem prompt thực hiện cuối cùng có thực sự kế thừa các yêu cầu rõ ràng của người dùng, các ràng buộc module chính, tính nhất quán của ảnh tham khảo, phối cảnh, camera movement, chất da và các yêu cầu về âm thanh hay không.** Sự tồn tại của quy tắc skill không có nghĩa là prompt đã được kế thừa - việc bỏ sót prompt của EXP-EMOTION-003 (kế hoạch yêu cầu bạn trai không có trong khung hình, prompt không được viết) là lý do trực tiếp cho sự tồn tại của kiểm tra này.
- Việc kiểm tra được thực hiện sau khi viết prompt và trước khi tạo ra nó. Sử dụng Mẫu ràng buộc tính chân thực cảm xúc chân dung `references/prompt-template.md` và danh sách trong phần Kiểm tra tính đầy đủ của prompt để kiểm tra từng mục. Nếu bất kỳ mục nào bị lỗi, hãy sửa prompt trước rồi tạo nó. Đừng mong đợi mô hình sẽ tự bù đắp sau lần tạo này.
- Cơ chế kiểm tra phải đơn giản, hiệu quả: chỉ ghi những ràng buộc thực sự cần thiết cho kịch bản hiện tại, không máy móc dồn tất cả các quy tắc module vào việc tạo ra các prompt mỗi lần; không gây ra sự mở rộng vô nghĩa của các prompt.

## 22. Bản ghi nâng cấp V1.5 Emotional Realism Edition (2026-12-03)

- Ủy quyền: Người dùng ủy quyền rõ ràng cho việc phát triển V2.4 (Phiên bản chân dung tính chân thực cảm xúc V1.5) và chính thức kết thúc nghiên cứu trước đặc biệt về tính tính chân thực cảm xúc (đã chấp nhận sơ bộ hình ảnh EXP-EMOTION-004, thay đổi lông mày nhẹ hợp lý và dòng cảnh đường phố tự nhiên ngoài cửa sổ được chấp nhận và sẽ không được tái tạo). Nâng cấp gia tăng, không viết lại các Skill hiện có, không bổ sung công cụ chính thứ năm và không mở rộng các chức năng không liên quan; V2.3 đã được sao lưu đầy đủ trước khi nâng cấp và đường dẫn sao lưu (sao lưu cục bộ, không có trong bản phát hành này) (146 file, danh sách file và băm file chính đã được xác minh là nhất quán).
- Sự thay đổi này:
 1. Đã thêm phần 21 tính xác thực về cảm xúc (sáu khả năng: động lực cảm xúc, cường độ cảm xúc, thay đổi sự chú ý, vòng đời cảm xúc, tính nhất quán chất da theo thời gian, kiểm tra tính đầy đủ của prompt) và bản ghi nâng cấp phần 22 của module này; thông tin phiên bản tiêu đề file được cập nhật lên V1.5 Emotional Realism Edition và các skill liên quan V2.4.
 2. module tài liệu đời sống Đã thêm Mục 16 (Kế thừa tính xác thực của cảm xúc và Kiểm tra tính đầy đủ của prompt), logic cốt lõi vẫn không thay đổi và chỉ các khả năng áp dụng mới được kế thừa thông qua cơ chế thực thi chung; mối quan hệ kế thừa tiêu đề file và tham chiếu phiên bản chân dung trong Phần 13 được đồng bộ hóa với V1.5.
 3. `references/prompt-template.md` Đã thêm phần mới về mẫu ràng buộc tính chân thực cảm xúc chân dung và kiểm tra tính đầy đủ của prompt (tính nhất quán về thời gian của chất da, hai đoạn văn bản ràng buộc nghiêm ngặt first-person POV và danh sách kiểm tra trước khi tạo).
 4. Phiên bản chính SKILL.md V2.4, lời nói đầu, câu lệnh nhanh chân dung, điểm thực thi module chân dung, điểm thực thi module tài liệu đời sống, trạng thái cộng tác module, quy trình văn bản nhắc nhở chân dung workflow, cập nhật đồng bộ hóa bản ghi phiên bản.
 5. CHANGELOG.md, INSTALL-NOTES.md được cập nhật đồng bộ; phiên bản của gói phát hành README.md (gói phát hành README.md) và phiên bản module chân dung được đồng bộ hóa với V2.4/V1.5. Chỉ các tài liệu được cập nhật và các file khác của gói phát hành không được làm mới. GitHub chưa được xuất bản hoặc đồng bộ hóa.
- Cơ chế diễn xuất tự nhiên được giữ lại: Level 1/2/3 diễn xuất Việc phân loại không thay đổi; các hạn chế cơ học chung về lộ răng, nhắm mắt, quay đầu, cau mày và thay đổi biểu cảm không được áp dụng lại; các hành động sinh lý bình thường (chớp mắt tự nhiên, thở, thay đổi tư thế đầu nhẹ) và diễn xuất bất thường được đánh giá tùy theo bối cảnh cụ thể; máy quay cố định không đồng nghĩa với đóng băng hậu cảnh và cho phép chuyển động tự nhiên hợp lý của môi trường (004: người đi bộ và luồng phương tiện bên ngoài cửa sổ là tự nhiên).
- Những hạn chế đã biết (ghi trung thực):
 - Còn chưa chắc chắn trong việc kiểm soát chớp mắt tự nhiên và nhắm mắt liên tục: 001 chớp 2 lần chậm khoảng 0,5~1 giây; 003B tiếng cười đỉnh điểm từ 4~6 giây với đôi mắt nhắm hoàn toàn (dễ cười); 004 nhắm mắt một khung trong khoảng 3 giây (không thể phân biệt chớp mắt tự nhiên với chớp mắt lâu hơn).
 - Tính xác thực của bước chạy và các chuyển động phức tạp của con người vẫn chưa được khám phá (Chạy cô dâu EXP-MOTION-001/002: chiều dài váy không nhất quán, dáng đi không đều và lệch vị trí camera).
 - Chiến lược tạo động lực cảm xúc có những trường hợp tích cực sơ bộ (002 mắt trước nụ cười, 003B vòng cung cười, 004 kiềm chế hối tiếc), nhưng chưa được kiểm chứng chặt chẽ.
 - Tính nhất quán chất da theo thời gian và strict first-person POV có trường hợp sửa chữa sơ bộ (003B) và không có gì đảm bảo rằng mọi lần tạo sẽ thành công.
 - Việc nghiệm thu trích xuất frame không thể thay thế Việc nghiệm thu động và âm thanh liên tục; Việc nghiệm thu độc lập về động lực, hơi thở và âm thanh môi trường của 004 vẫn chưa được hoàn thành và Việc nghiệm thu độc lập về đồng bộ hóa nghe nhìn của 003B vẫn chưa được hoàn thành.
 - Không tuyên bố đã giải quyết được các hạn chế về khả năng của mô hình video nền tảng.
- Trạng thái xác minh: V1.5 chưa bị đóng băng, đang chờ xác minh thực chiến. Bản nâng cấp này là bản nâng cấp chỉ có văn bản. Không có hình ảnh hoặc video nào được tạo ra và không có khoản hạn mức nào được sử dụng. Xem `CHANGELOG.md` V2.4 để biết bài kiểm tra hồi quy văn bản thuần túy, bài kiểm tra này không được mô tả vì chất lượng video thực tế đã được xác minh.
- Bản chất của thao tác này: Chỉ cập nhật thông tin phiên bản tiêu đề file của module này, thêm phần 21 và 22, đồng thời cập nhật module tài liệu đời sống (phần 16 mới, tiêu đề file và tham chiếu phiên bản phần 13), `references/prompt-template.md` (phần mới), chính SKILL.md, CHANGELOG.md, INSTALL-NOTES.md, gói phát hành README.md; Các file lõi module phong cảnh, module camera movement chưa được sửa đổi và phiên bản gốc chưa được sửa đổi `muse-video-prompt-skill`, kết quả thử nghiệm được lưu trữ chưa được sửa đổi, không có hình ảnh hoặc video nào được tạo, không có khoản hạn mức nào được sử dụng và không có tập lệnh hoặc phần phụ thuộc nào được cài đặt.
