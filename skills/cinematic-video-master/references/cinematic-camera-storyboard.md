# Cinematic Camera & Storyboard Engine - Bậc thầy camera movement và storyboard điện ảnh

> Tên module: Cinematic Camera & Storyboard Engine
> Tên tiếng Việt: Bậc thầy camera movement và storyboard
> Phiên bản module: V1.0
> Skill liên kết: cinematic-video-master V1.4-dev
> Ngày tạo: 2026-12-02
> Tình trạng: chưa có xác minh thực chiến chính thức; không được bịa kết luận thử nghiệm. Thí nghiệm chính thức phải lưu trữ trước khi có thể dùng làm căn cứ nâng cấp
> Nguồn: masonmosen/muse-video-prompt-skill, giấy phép MIT, tác giả Mason Mosen
> Bản chất: Kiến thức chuyên môn thuần văn bản và thông số thực thi, không có tập lệnh, không có phụ thuộc bổ sung.
> Câu lệnh nhanh tiếng Việt: khởi động bậc thầy camera movement

## 1. Nguyên tắc sáng tạo cốt lõi

Các cảnh quay nhằm mục đích kể chuyện, cảm xúc và thể hiện hình ảnh thay vì chỉ thể hiện skill.

- Mỗi camera movement, mỗi lần chuyển cảnh đều phải trả lời một câu hỏi: Câu chuyện nào khiến khán giả hiểu rõ hơn, hay cảm xúc nào khiến họ cảm thấy mạnh mẽ hơn? Nếu bạn không thể trả lời câu hỏi này, đừng dùng camera movement này.
- Ưu tiên sự ổn định của chủ thể, hình ảnh chân thực, bố cục hợp lý, chuyển động tự nhiên và tính liên tục của cảnh quay. Chủ thể bị drift, bố cục không cân bằng, chuyển động đột ngột và đứt kết nối đều là những vấn đề nghiêm trọng hơn là "máy quay không đủ đẹp mắt".
- Camera movement phức tạp không đồng nghĩa với quay phim cao cấp. Một cảnh máy quay cố định đúng sẽ cao cấp hơn một orbit shot sai; một push-in chính xác mang lại cảm giác điện ảnh hơn ba chuyển động quy mô lớn xung đột nhau.
- **Không có gì hứa hẹn rằng mô hình video nền tảng có thể thực hiện chính xác tất cả các hướng dẫn camera movement.** Module này cung cấp các thông số kỹ thuật sáng tạo, quy trình ra quyết định và kiểm soát rủi ro. Nó không đảm bảo rằng mô hình sẽ thực hiện chính xác mối quan hệ hướng, tốc độ, biên độ, điểm bắt đầu, điểm kết thúc hoặc bố cục của máy quay theo các prompt. Giới hạn của khả năng này phải được giải thích cho người dùng trước khi vận hành, xem Phần 9 và 12.
- Camera movement, cỡ cảnh, tường thuật, diễn xuất và môi trường là một tổng thể sáng tạo giống nhau. Bạn không chỉ phải tối ưu hóa camera movement mà gây ảnh hưởng đến tính xác thực của nhân vật, tính xác thực của môi trường hoặc tính liên tục của cảnh quay. Khi sử dụng nhiều module cùng lúc, hãy xác định module chính và mức độ ưu tiên theo Mục 11.
- Tất cả các quy tắc trong module này thuộc về các chiến lược sáng tạo và đề xuất kỹ thuật sơ bộ và không đại diện cho các quy tắc hiệu năng mô hình đã được chứng minh. Các phương pháp phân loại, đánh giá rủi ro hoặc nghiệm thu của module này không được thể hiện dưới dạng kết luận về hiệu năng.

## 2. Hệ thống cỡ cảnh chuyên nghiệp

Cỡ cảnh quyết định khoảng cách, lượng thông tin và cường độ cảm xúc giữa khán giả và chủ thể. Nếu chọn sai cảnh thì dù camera movement tốt đến đâu cũng không cứu được. Bảy cỡ cảnh sau đây tạo thành một nền tảng kiến thức hoàn chỉnh. Mỗi cỡ cảnh phải được hiểu về mặt định nghĩa, đặc điểm bố cục, chức năng tường thuật, biểu hiện cảm xúc, kịch bản áp dụng, cách diễn đạt prompt bằng tiếng Anh và những rủi ro thất bại thường gặp. Bạn không chỉ phải nhớ một từ tiếng Anh.

### 2.1 Extreme wide shot (EWS)

- **Định nghĩa:** Chủ thể trong khung hình cực kỳ nhỏ và môi trường hoàn toàn chiếm ưu thế. Nó thường được sử dụng để thể hiện không gian rộng lớn, địa hình, thời tiết và vị trí nhỏ bé của các nhân vật trong môi trường.
- **Đặc điểm bố cục:** Vị trí của đường chân trời quyết định tâm trạng; chủ thể thường nằm ở điểm một phần ba hoặc cuối đường hướng dẫn trực quan; các lớp tiền cảnh, trung cảnh và hậu cảnh phải rõ ràng, nếu không ảnh sẽ bị thu gọn thành một mặt phẳng.
- **Chức năng tường thuật:** Kiến tạo thế giới, giải thích các mối quan hệ địa lý, thiết lập giọng điệu mở đầu, để lại những khoảng trống cảm xúc và những đoạn chuyển tiếp.
- **Biểu hiện cảm xúc:** Cô đơn, nhỏ bé, bàng hoàng, hoang vắng, bao la, chờ đợi.
- **Các cảnh áp dụng:** Cảnh mở đầu, vùng hoang dã, đại dương, sa mạc, núi tuyết, đường chân trời của thành phố và cảnh quay đầu tiên các nhân vật bước vào một môi trường xa lạ.
- **Biểu cảm prompt tiếng Anh:** `extreme wide shot, vast landscape, tiny human figure in the distance, epic scale, deep spatial layers`. Vị trí tương đối của chủ thể và môi trường cũng phải được nêu rõ, chẳng hạn như `the hiker is a small silhouette at the lower third, mountains dominate the frame`.
- **Rủi ro thất bại thường gặp:** Chủ đề quá nhỏ nên không thể nhận ra và không có ý định tường thuật; đường chân trời nghiêng; việc thiếu tiền cảnh dẫn đến một không gian phẳng; các chi tiết môi trường được mô hình ghép lại thành một cảnh quan phi thực tế. Trong quá trình nghiệm thu, trước tiên hãy xác nhận tính xác thực của môi trường và cấp độ không gian, sau đó thảo luận về động lượng.

### 2.2 Wide shot (WS)

- **Định nghĩa:** Toàn thân chủ thể được hiển thị, thông tin về môi trường đầy đủ và mối quan hệ giữa nhân vật và môi trường rõ ràng.
- **Đặc điểm bố cục:** Toàn bộ cơ thể của chủ thể được đưa vào khung hình, có khoảng trắng thích hợp trên đỉnh đầu và lòng bàn chân; môi trường cung cấp bối cảnh tường thuật và không lấn át chủ thể.
- **Chức năng tường thuật:** Giải thích mối quan hệ giữa nhân vật và cảnh, toàn bộ quá trình hành động và mối quan hệ nhóm.
- **Biểu hiện cảm xúc:** Quan sát, bình tĩnh, khoảng cách, áp bức môi trường hoặc trú ẩn môi trường.
- **Cảnh áp dụng:** Nhân vật vào cảnh, đi, chạy, nhảy, chuyển động toàn thân và tương tác nhóm.
- **Biểu cảm prompt tiếng Anh:** `wide shot, full body in frame, subject in the environment, clear spatial relationship`. Phạm vi toàn thân phải được nêu rõ, ví dụ `head to toe fully visible, feet on the ground`.
- **Rủi ro thất bại thường gặp:** Đỉnh đầu hoặc lòng bàn chân bị crop; tỷ lệ của toàn bộ cơ thể bị bóp méo; các chi tiết về môi trường chiếm trọng tâm; chủ thể quá nhỏ trong khung hình, làm giảm nó thành một khung cảnh lớn mà không có ý định về không gian của khung cảnh lớn.

### 2.3 Full shot (FS)

- **Định nghĩa:** Toàn thân chủ thể chiếm toàn bộ chiều cao của khung hình và thông tin về môi trường được giảm xuống chỉ còn các yếu tố tường thuật cần thiết.
- **Tính năng bố cục:** Chủ thể gần như lấp đầy chiều cao của khung hình từ đầu đến chân, với khoảng trắng tối thiểu ở trên và dưới; bối cảnh đơn giản, làm nổi bật tư thế và trang phục của nhân vật.
- **Chức năng tường thuật:** Thể hiện tổng thể hình ảnh, tư thế, trang phục, phong cách hành động của nhân vật.
- **Biểu hiện cảm xúc:** Thể hiện, tự tin, lễ phép, ngoại hình nhân vật.
- **Cảnh áp dụng:** Ngoại hình nhân vật, trưng bày quần áo, khiêu vũ, võ thuật, dáng đi.
- **Biểu cảm prompt tiếng Anh:** `full shot, head-to-toe framing, subject fills the frame vertically, clean background`. Quần áo và tư thế phải được nêu rõ, chẳng hạn như `long coat, standing upright, full body centered`.
- **Rủi ro thất bại thường gặp:** Phần đỉnh đầu hoặc lòng bàn chân bị cắt cụt; chi tiết quần áo bị biến dạng; vật dụng nền lộn xộn cản trở đường nét của nhân vật; bị nhầm với wide shot và mục đích phân biệt cảnh không rõ ràng.

### 2.4 Medium shot (MS)

- **Định nghĩa:** Chủ thể đi vào khung hình từ đỉnh đầu đến thắt lưng hoặc đầu gối là cảnh tường thuật được sử dụng phổ biến và ổn định nhất.
- **Đặc điểm bố cục:** Nhân vật ở trên thắt lưng hoặc trên đầu gối, đồng thời có thể nhìn thấy chuyển động của khuôn mặt và tay; nền giữ lại thông tin phù hợp và không chiếm trọng tâm.
- **Chức năng tường thuật:** Đối thoại, tương tác hàng ngày, nhấn mạnh đồng đều vào hành động và lời thoại, đồng thời là xương sống của câu chuyện.
- **Biểu hiện cảm xúc:** Bình đẳng, tự nhiên, gần gũi không xâm phạm, thực tế đời thường.
- **Các tình huống áp dụng:** Đối thoại, giải thích, hoạt động hằng ngày, tương tác ở khoảng cách trung bình giữa các nhân vật và môi trường.
- **Biểu cảm prompt tiếng Anh:** `medium shot, waist-up framing, face and hands visible, natural conversation distance`. Vị trí cắt phải được chỉ định, chẳng hạn như `framed from the waist up`, để ngăn mô hình bị cắt ngẫu nhiên giữa đầu gối và thắt lưng.
- **Rủi ro thất bại thường gặp:** Vị trí cắt rơi vào các khớp (đầu gối, cổ tay, khuỷu tay), trông giống như bị cắt cụt chi; động tác tay bị ra khỏi khung; khuôn mặt quá nhỏ và biểu cảm không thể đọc được.

### 2.5 Medium close-up (MCU)

- **Định nghĩa:** Đối tượng được lấy khung từ đỉnh đầu đến ngực, lấy biểu cảm khuôn mặt làm trọng tâm và cử động tay là phụ trợ.
- **Đặc điểm bố cục:** Khuôn mặt chiếm diện tích chính trong khung hình, đôi mắt rõ nét; phông nền được làm mờ hoặc đơn giản hóa để làm nổi bật cảm xúc của nhân vật.
- **Vai trò tường thuật:** Điểm khởi đầu cho quá trình chuyển đổi cảm xúc, phản ứng, lắng nghe và thay đổi nội tâm.
- **Biểu hiện cảm xúc:** Quan tâm, căng thẳng, dịu dàng, nghi ngờ, mong chờ, kiềm chế.
- **Cảnh áp dụng:** Cảnh quay phản ứng trong đoạn hội thoại, bước đầu tiên của cận cảnh cảm xúc và lời độc thoại của nhân vật.
- **Biểu cảm prompt tiếng Anh:** `medium close-up, chest-up framing, face clearly visible, eyes in sharp focus, soft background`. Chiều hướng cảm xúc phải được nêu rõ, chẳng hạn như `listening intently, slight frown, eyes fixed on the speaker`.
- **Rủi ro thất bại thường gặp:** Khuôn mặt quá lớn và làm mất bối cảnh môi trường; mắt bị mất tiêu điểm hoặc bị biến dạng; mô tả cảm xúc xung đột với chuyển động trên khuôn mặt, chẳng hạn như các prompt nói "nụ cười" và "nỗi buồn" cùng một lúc.

### 2.6 Close-up (CU)

- **Định nghĩa:** Khuôn mặt của chủ thể hoặc đối tượng chính lấp đầy khung hình và chi tiết mang tính tường thuật.
- **Đặc điểm bố cục:** Các chi tiết của khuôn mặt hoặc vật thể rõ ràng và có thể đọc được kết cấu, ánh sáng và bóng tối cũng như các biểu cảm vi mô; nền gần như bị mờ hoặc bị loại trừ hoàn toàn.
- **Chức năng tường thuật:** bộc lộ nội tâm, nhấn mạnh các tình tiết chính, tạo sự hồi hộp, đỉnh cao cảm xúc.
- **Biểu hiện cảm xúc:** Dữ dội, thân mật, ngột ngạt, sốc, dễ bị tổn thương.
- **Các cảnh áp dụng:** Mắt, môi, cử động tay, đạo cụ chính, khoảnh khắc trước khi bộc phát cảm xúc.
- **Biểu hiện prompt tiếng Anh:** `close-up, face fills the frame, detailed skin texture, eyes in sharp focus` hoặc cận cảnh đồ vật `close-up on the hands, detailed texture, shallow depth of field`. Đối tượng cận cảnh và các chi tiết được giữ lại phải được nêu rõ, chẳng hạn như `close-up on her eyes, natural skin texture, no beauty filter`.
- **Rủi ro thất bại thường gặp:** Biến dạng tỷ lệ khuôn mặt, các đặc điểm trên khuôn mặt bị trôi, làm mịn da quá mức hoặc sharpening quá mức; đối tượng cận cảnh không rõ ràng và mô hình dao động giữa khuôn mặt và đối tượng; nhầm lẫn với các cảnh quay giữa và cận cảnh, cũng như mục đích phân biệt cảnh không rõ ràng.

### 2.7 Extreme close-up (ECU)

- **Định nghĩa:** Một phần khuôn mặt hoặc đối tượng lấp đầy gần như toàn bộ khung hình, chỉ để lại một tiêu điểm thị giác.
- **Đặc điểm bố cục:** Chỉ có một tiêu điểm duy nhất như con mắt, giọt nước mắt, chiếc nhẫn, ngón tay run rẩy; phần còn lại bị loại bỏ hoặc làm mờ.
- **Chức năng tường thuật:** Cảm xúc cực độ, manh mối chính, đóng băng thời gian, khuếch đại giác quan.
- **Biểu hiện cảm xúc:** Cực kỳ thân mật, cực kỳ căng thẳng, cực kỳ dễ bị tổn thương, cực kỳ tập trung.
- **Các cảnh áp dụng:** Sự phản chiếu của đôi mắt, sự run rẩy của đôi tay, các chi tiết chính của đạo cụ và cảm xúc cuối cùng.
- **Biểu cảm prompt tiếng Anh:** `extreme close-up, single eye in frame, detailed iris and eyelashes, shallow depth of field`. Trọng tâm và loại trừ duy nhất phải được nêu rõ, ví dụ `only the eye is in focus, everything else out of frame`.
- **Rủi ro thất bại thường gặp:** Trọng tâm không phải là duy nhất và có hai điểm trọng tâm cạnh tranh nhau trong khung hình; biến dạng tỷ lệ cục bộ; mô hình diễn giải những khung hình cận cảnh cực độ như những khung hình cận cảnh thông thường và không có tính năng nhận dạng cảnh; chi tiết bị làm sắc nét quá mức, mất đi tính chân thực.

### Quy tắc chọn cỡ cảnh

- Theo mặc định, một cảnh quay dài 10 giây chỉ sử dụng một cỡ cảnh chính. Bản thân sự thay đổi cỡ cảnh đã là một bước ngoặt của câu chuyện. Lý do và thời điểm thay đổi phải được nêu trong storyboard. Không được phép cắt từ extreme wide shot sang extreme close-up mà không có lý do gì trong cùng một cảnh quay.
- Cỡ cảnh và camera movement không được triệt tiêu lẫn nhau: wide shot với push-in mạnh sẽ làm mất cảm giác về không gian, close-up với orbit lớn sẽ mất ổn định tiêu điểm. Sự kết hợp giữa cỡ cảnh và camera movement phải được xác nhận đồng thời ở bước 5 và 7 của Decision Engine.
- Phần mô tả cỡ cảnh phải được viết bằng phần ngôn ngữ quay của prompt và nhất quán với phần miêu tả chính. Không chỉ viết cỡ cảnh trong kế hoạch tiếng Việt mà bỏ sót cỡ cảnh trong các prompt tiếng Anh.
- Để nghiệm thu lựa chọn cỡ cảnh, xem Phần 10: Độ chính xác của việc lựa chọn cỡ cảnh và bố cục là 15 điểm. Việc lựa chọn cỡ cảnh thực tế phải được kiểm tra từng mục theo prompt. "Trông giống nhau" không được sử dụng thay cho nghiệm thu.

## 3. Hệ thống camera movement chuyên nghiệp

Camera movement quyết định cách mắt khán giả chuyển động, thời gian trôi qua và cảm xúc dâng trào như thế nào. Mười ba loại camera movement sau đây tạo thành một cơ sở kiến thức hoàn chỉnh. **Bốn loại chuyển động có tính chất khác nhau phải được phân biệt rõ ràng và không được nhầm lẫn: chuyển động vật lý của máy quay (máy quay tự di chuyển trong không gian), optical zoom (rack focus, vị trí máy quay không di chuyển), thay đổi tiêu điểm (chuyển động rõ ràng của mặt phẳng, vị trí máy quay và tiêu cự có thể không thay đổi), góc quay (vị trí máy quay và lựa chọn điểm quan sát, không phải chuyển động thực chất).** Việc nhầm lẫn bốn loại này là nguyên nhân gây lỗi phổ biến nhất trong các prompt camera movement. Ví dụ: viết "push-in" là "phóng to" và viết "rack focus" là "di chuyển camera" sẽ khiến mô hình không thể thực thi.

Mỗi phương pháp phải được hiểu theo bảy khía cạnh: định nghĩa chuyển động, hiệu ứng hình ảnh, hiệu ứng cảm xúc, kịch bản áp dụng, hướng dẫn bằng tiếng Anh, rủi ro khi thực hiện mô hình và cách nghiệm thu.

### 3.1 Máy quay cố định - Static shot

- **Định nghĩa chuyển động:** Vị trí, góc, tiêu cự và tiêu điểm của camera đều cố định, không di chuyển, rung lắc, tilt hoặc thu phóng. Chuyển động trong khung hình chỉ đến từ chủ thể và chính môi trường.
- **Hiệu ứng hình ảnh:** Ổn định, chân thực, gò bó và có cảm giác mạnh mẽ về thời gian; sự chú ý của khán giả hoàn toàn tập trung vào nội dung của khung hình.
- **Hiệu ứng cảm xúc:** Bình tĩnh, quan sát, chờ đợi, cảm giác thực tế, cảm giác nghi lễ.
- **Cảnh áp dụng:** Cận cảnh chân dung, cuộc trò chuyện, khoảnh khắc tĩnh lặng về mặt cảm xúc, những cảnh quay yêu cầu chủ thể phải ổn định tuyệt đối.
- **Lệnh tiếng Anh:** `static camera, fixed frame, no camera movement, locked-off shot`.
- **Rủi ro khi thực hiện mô hình:** Rủi ro thấp. Đây là một trong những camera movement dễ dàng nhất để mô hình thực hiện nhưng vẫn có thể bị trôi nhẹ hoặc push/pull chậm mà không có hướng dẫn. Cần kiểm tra xem các cạnh của khung hình có ổn định từng khung hình trong quá trình nghiệm thu hay không.
- **Cách nghiệm thu:** So sánh khung với vị trí của đối tượng tham chiếu cố định trong khung. Nếu vị trí không thay đổi thì sẽ qua; nếu có hiện tượng push/pull hoặc trôi chậm sẽ được ghi là sai lệch.

### 3.2 Push-in - Dolly in

- **Định nghĩa chuyển động:** Vị trí của máy quay vật lý tiến theo đường thẳng về phía chủ thể dọc theo trục quang, tiêu cự không đổi, chủ thể dần lớn hơn trong khung hình và mối quan hệ phối cảnh hậu cảnh thay đổi một cách tự nhiên.
- **Hiệu ứng hình ảnh:** Cách tiếp cận, độ sâu, tiêu điểm và độ căng tăng lên; nền bị nén và chủ thể tăng trọng lượng khung hình hơn.
- **Hiệu ứng cảm xúc:** Sự chú ý, cách tiếp cận, sự khám phá và sự ấm áp về mặt cảm xúc.
- **Kịch bản áp dụng:** Nhập tâm nhân vật từ môi trường, tiết lộ những chi tiết chính và những bước ngoặt cảm xúc.
- **Lệnh tiếng Anh:** `slow dolly in, camera moves forward toward the subject at a constant speed, fixed focal length, no zoom`. Nó phải viết là "camera tiến vật lý, tiêu cự không đổi", chứ không phải chỉ có `zoom in`.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. module phong cảnh Cả EXP-001 và EXP-002 đều yêu cầu push-in nhưng quan sát là pull-out/crane lên, xem Phần 9. Mô hình có thể dễ dàng thực hiện push-in khi phóng to, pull-out hoặc tăng lên. Kế hoạch rủi ro và dự phòng này phải được ghi trong kế hoạch.
- **Cách nghiệm thu:** Kiểm tra xem kích thước của đối tượng có tiếp tục tăng hay không, phối cảnh nền có thay đổi tự nhiên hay không và đối tượng tham chiếu ở rìa ảnh có di chuyển theo quy luật push-in hay không; nếu có cảm giác zoom (đối tượng trở nên lớn hơn nhưng phối cảnh không thay đổi) hoặc chuyển động ngược lại sẽ được ghi nhận là sai lệch.

### 3.3 Pull-out - Dolly out

- **Định nghĩa chuyển động:** Camera vật lý lùi dần ra xa chủ thể theo đường thẳng dọc theo trục quang học, tiêu cự không đổi, chủ thể nhỏ dần trong khung hình và thông tin môi trường dần lộ ra.
- **Hiệu ứng hình ảnh:** Cảm giác về khoảng cách, sự mặc khải, sự nhẹ nhõm và cô đơn tăng lên; môi trường tăng thêm sức nặng thị giác.
- **Hiệu ứng cảm xúc:** Ra đi, chia tay, giác ngộ, tầm thường, nhẹ nhõm.
- **Cảnh áp dụng:** Tiết lộ cảnh, sự ra đi của nhân vật, cái kết đầy cảm xúc, cái kết của phim.
- **Lệnh tiếng Anh:** `slow dolly out, camera moves backward away from the subject at a constant speed, fixed focal length, no zoom`.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. Mô hình dễ dàng thực hiện pull-out thành zoom-out, phối cảnh không thay đổi và cảm giác không gian bị bóp méo; cũng dễ dàng thêm độ cao hoặc xoay trong quá trình pull-out.
- **Cách nghiệm thu:** Kiểm tra khung hình để kiểm tra xem kích thước chủ thể có tiếp tục giảm hay không, môi trường có diễn ra tự nhiên hay không và phối cảnh có thay đổi hay không; nếu có cảm giác thu phóng thuần túy hoặc xoay thêm, nó sẽ được ghi là sai lệch.

### 3.4 Truck - truck

- **Định nghĩa chuyển động:** Camera vật lý di chuyển ngang theo hướng vuông góc với trục quang, tiêu cự và góc tilt không thay đổi, chủ thể giữ nguyên truck hoặc duy trì vị trí tương đối trong khung hình trong khi hậu cảnh chảy ngang.
- **Hiệu ứng hình ảnh:** Quét, theo dõi, tiết lộ, mở rộng không gian; nền tạo ra thị sai bên.
- **Chức năng cảm xúc:** Quan sát, theo dõi, song song và bộc lộ môi trường.
- **Các tình huống áp dụng:** Đi theo nhân vật, quan sát môi trường, di chuyển từ chủ đề này sang chủ đề khác.
- **Lệnh tiếng Anh:** `slow truck left / truck right, camera moves laterally at a constant speed, fixed height and angle, no pan`. Hướng đi phải được nêu rõ ràng bằng "Camera dịch, không phải pan" và không được nhầm lẫn với Pan.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. Mô hình dễ dàng chuyển đổi truck thành pan (vị trí camera đứng yên và góc quay), gây ra lỗi thị sai nền; nó cũng dễ dàng thêm độ trôi về phía trước và phía sau trong quá trình di chuyển ngang.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem thị sai nền có tuân theo quy luật truck hay không (cảnh gần di chuyển nhanh, cảnh xa di chuyển chậm) và cạnh của ảnh có thay đổi theo quy luật truck hay không; nếu có cảm giác quay góc thì ghi là sai lệch.

### 3.5 Tracking shot

- **Định nghĩa chuyển động:** Vị trí camera vật lý và chủ thể chuyển động duy trì vị trí tương đối và di chuyển đồng bộ. Chủ thể tương đối ổn định trong khung hình và hậu cảnh tiếp tục chảy qua.
- **Hiệu ứng hình ảnh:** Sự đồng hành, hòa nhập, ổn định năng động; khán giả đi cùng chủ thể.
- **Hiệu ứng cảm xúc:** Tình bạn, sự đồng hành, sự theo dõi mãnh liệt và sự đắm chìm.
- **Các cảnh áp dụng:** Theo dõi cảnh các nhân vật đi bộ, chạy, cưỡi ngựa và điều khiển phương tiện.
- **Lệnh tiếng Anh:** `tracking shot, camera moves with the subject at the same speed, subject stays in frame, background flows past naturally`. Chế độ di chuyển và tốc độ của đối tượng phải được nêu rõ, chẳng hạn như `the camera tracks the walking woman from the side at walking speed`.
- **Rủi ro khi thực thi mô hình:** Rủi ro từ trung bình đến cao. Tốc độ chủ thể và tốc độ vị trí camera phải được đồng bộ hóa. Mô hình dễ bị trôi phần chủ thể, tốc độ không nhất quán và lỗi tốc độ dòng nền.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem vị trí tương đối của chủ thể trong khung hình có ổn định hay không và tốc độ dòng nền có khớp với tốc độ của chủ thể hay không; nếu đối tượng rõ ràng bị drift hoặc đột ngột di chuyển nhanh hơn hoặc chậm hơn, nó sẽ được ghi là sai lệch.

### 3.6 Pan

- **Định nghĩa chuyển động:** Vị trí camera cố định, camera xoay trái phải quanh trục tung và quét khung hình theo chiều ngang.
- **Hiệu ứng hình ảnh:** Quét, tìm kiếm, tiết lộ, hướng dẫn thị giác; chuyển đổi ngang của nội dung khung hình.
- **Hiệu ứng cảm xúc:** Tìm kiếm, khám phá, nhìn xung quanh, hồi hộp.
- **Các tình huống áp dụng:** Xoay từ chủ đề này sang chủ đề khác, quét môi trường và quan sát xung quanh nhân vật.
- **Lệnh tiếng Anh:** `slow pan left / pan right, camera pans horizontally from a fixed position, no lateral movement`. Phải viết là "vị trí cố định, góc quay" và không được nhầm lẫn với Truck.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. Mô hình có xu hướng chuyển đổi pan thành truck, dẫn đến lỗi thị sai; nó cũng có xu hướng có tốc độ lắc lư không đồng đều và khởi động và dừng đột ngột.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem hình ảnh có xoay quanh điểm nhìn cố định hay không và các điểm nhìn cận cảnh và xa có di chuyển theo quy tắc xoay hay không; sự xuất hiện của thị sai tịnh tiến được ghi nhận là độ lệch.

### 3.7 Tilt

- **Định nghĩa chuyển động:** Vị trí camera cố định và camera di chuyển lên xuống tilt quanh trục ngang, từ thấp đến cao hoặc từ cao xuống thấp.
- **Hiệu ứng hình ảnh:** Nhìn lên, nhìn xuống, bộc lộ mối quan hệ về chiều cao, di chuyển mắt lên xuống.
- **Hiệu ứng cảm xúc:** Kinh ngạc, áp bức, khám phá, cảm giác cao độ.
- **Cảnh áp dụng:** Tilt từ mặt đất lên bầu trời, tilt từ khuôn mặt nhân vật xuống bàn tay và để lộ chiều cao của tòa nhà.
- **Lệnh tiếng Anh:** `slow tilt up / tilt down, camera tilts vertically from a fixed position, no height change`. Phải ghi "Độ cao camera không đổi và góc là tilt" và không được nhầm lẫn với crane movement.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. Mô hình dễ dàng chuyển đổi tilt thành crane movement (thay đổi độ cao của camera) hoặc góc của tilt quá lớn dẫn đến bố cục không cân bằng.
- **Cách nghiệm thu:** Chọn các khung để kiểm tra xem ảnh có quay quanh độ cao cố định tilt hay không và đường chân trời có di chuyển theo quy tắc tilt hay không; nếu có cảm giác thay đổi độ cao sẽ được ghi nhận là sai lệch.

### 3.8 Crane movement / Pedestal

- **Định nghĩa chuyển động:** Vị trí camera vật lý tăng hoặc giảm theo hướng thẳng đứng, góc và tiêu cự có thể không thay đổi và hình ảnh thay đổi nhiều.
- **Hiệu ứng hình ảnh:** Tiết lộ, thăng hoa, bao quát, cảm nhận về độ cao; môi trường mở ra từ góc thấp đến toàn cảnh góc cao.
- **Hiệu ứng cảm xúc:** Thăng hoa, bộc lộ, tách biệt và nhìn bao quát.
- **Cảnh áp dụng:** Từ mặt đất crane lên toàn cảnh trên không, từ trên cao hạ xuống nhân vật, reveal chiều cao của tòa nhà và địa hình.
- **Lệnh tiếng Anh:** `slow crane up / pedestal down, camera rises / descends smoothly at a constant speed, fixed angle and focal length`. Chiều cao bắt đầu và kết thúc phải được nêu rõ, ví dụ `from eye level to a high aerial view`.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. Mô hình có thể dễ dàng triển khai crane movement dưới dạng tilt hoặc thêm độ lệch và xoay phía trước và phía sau vào crane movement.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem chiều cao của ảnh có tiếp tục thay đổi hay không và vị trí tương đối của đường chân trời và chủ thể có thay đổi theo quy tắc crane movement hay không; nếu có cảm giác tilt hoặc xoay thêm, nó sẽ được ghi là sai lệch.

### 3.9 Orbit shot

- **Định nghĩa chuyển động:** Camera vật lý di chuyển theo hình vòng cung hoặc vòng tròn lấy chủ thể làm trung tâm, luôn hướng về phía chủ thể, góc tiếp tục thay đổi và phông nền chảy xung quanh.
- **Hiệu ứng hình ảnh:** Xung quanh, kiểm tra, đóng băng thời gian, mở rộng không gian; chủ thể ổn định trong khi môi trường xoay chuyển.
- **Tác dụng cảm xúc:** Kiểm tra, chóng mặt, cảm giác nghi lễ, thời gian ứ đọng, khoảnh khắc quyết định.
- **Cảnh áp dụng:** Những khoảnh khắc quyết định của nhân vật, cảnh trưng bày sản phẩm, điệu múa và nghi lễ.
- **Lệnh tiếng Anh:** `slow orbit around the subject, camera circles the subject at a constant radius and speed, always facing the subject, no zoom`. Phạm vi góc bao quanh phải được nêu rõ, chẳng hạn như `orbit 90 degrees around the subject` và không được yêu cầu toàn bộ góc bao quanh 360 độ mà không giải thích các rủi ro.
- **Rủi ro khi thực thi mô hình:** Rủi ro cao. Một trong những camera movement khó thực hiện nhất đối với mô hình vì nó dễ bị trôi chủ thể, nhảy góc, rách hậu cảnh và lỗi phối cảnh. module phong cảnh Xung quanh đã được phân loại là có nguy cơ cao, xem Phần 9.
- **Cách nghiệm thu:** Kiểm tra xem chủ thể có luôn được căn giữa và ổn định hay không, hậu cảnh có được bao quanh liên tục hay không và góc có thay đổi đều hay không; nếu chủ thể trôi, nhảy hoặc xé rách hậu cảnh sẽ bị ghi là sai lệch và vẻ đẹp thị giác không thể bù đắp được cho sai lệch này.

### 3.10 Optical zoom

- **Định nghĩa về chuyển động:** Vị trí camera không di chuyển, tiêu cự thay đổi, trường nhìn của ảnh thu hẹp (phóng to) hoặc mở rộng (pull-out) và quan hệ phối cảnh về cơ bản không thay đổi.
- **Hiệu ứng hình ảnh:** Trường nhìn được thu hẹp hoặc mở rộng nhưng phối cảnh không gian không thay đổi; về cơ bản nó khác với sự thay đổi phối cảnh của push-in/pull-out.
- **Hiệu ứng cảm xúc:** Tập trung, khám phá, chú ý đột ngột, thu hẹp hoặc mở rộng tầm nhìn.
- **Các tình huống áp dụng:** Khi bạn cần lấy nét nhanh vào chi tiết nhưng vị trí camera không thể di chuyển, trường nhìn đột nhiên thu hẹp hoặc mở rộng.
- **Lệnh tiếng Anh:** `slow zoom in / zoom out, camera stays fixed, focal length changes smoothly, no dolly movement`. Phải nêu rõ "Vị trí camera không di chuyển, tiêu cự thay đổi" và không được trộn lẫn với Dolly In/Dolly Out.
- **Rủi ro thực thi mô hình:** Rủi ro trung bình. Mô hình có xu hướng thực hiện thu phóng dưới dạng push/pull, dẫn đến lỗi phối cảnh; nó cũng có xu hướng có tốc độ thu phóng không đồng đều và khởi động và dừng đột ngột.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem phối cảnh về cơ bản có thay đổi hay không và kích thước chủ thể có thay đổi theo quy tắc thu phóng hay không. Nếu phối cảnh thay đổi nghĩa là mô hình đã bị đẩy và kéo, điều này được ghi nhận là sai lệch.

### 3.11 Rack focus

- **Định nghĩa chuyển động:** Vị trí và tiêu cự của máy quay có thể không thay đổi, mặt phẳng rõ ràng chuyển từ chủ thể này sang chủ thể khác và mối quan hệ rõ ràng/mờ giữa tiền cảnh và hậu cảnh được hoán đổi cho nhau.
- **Hiệu ứng hình ảnh:** Chuyển sự chú ý, tiết lộ, hồi hộp, hướng dẫn thị giác; nội dung của khung hình không thay đổi nhưng mối quan hệ rõ ràng đã thay đổi.
- **Hiệu ứng cảm xúc:** Khám phá, chuyển giao, nhận ra, chuyển đổi sự chú ý.
- **Các tình huống áp dụng:** Chuyển sự chú ý từ nhân vật ở nền trước sang nhân vật ở nền, từ nhân vật sang đạo cụ chính và trong các cuộc hội thoại.
- **Lệnh tiếng Anh:** `rack focus from the foreground subject to the background subject, camera stays fixed, focus shifts smoothly`. Tiêu điểm bắt đầu và tiêu điểm kết thúc phải được nêu rõ, chẳng hạn như `focus shifts from her face in the foreground to the man in the background`.
- **Rủi ro khi thực thi mô hình:** Rủi ro cao. Mô hình có xu hướng bị nhảy nét, làm mờ hoàn toàn, rõ ràng hoàn toàn và lỗi đối tượng lấy nét.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem mối quan hệ rõ ràng giữa tiêu điểm bắt đầu và tiêu điểm kết thúc có bị hoán đổi cho nhau hay không và quá trình chuyển đổi có suôn sẻ hay không; nếu có bước nhảy vọt hoặc toàn bộ quá trình không rõ ràng, nó sẽ được ghi nhận là sai lệch.

### 3.12 First-person POV

- **Định nghĩa chuyển động:** Camera là mắt của nhân vật, góc nhìn phù hợp với hướng nhìn của nhân vật và camera movement là chuyển động của đầu và cơ thể nhân vật.
- **Hiệu ứng hình ảnh:** Đắm chìm, thay thế, trải nghiệm chủ quan; khán giả là nhân vật.
- **Hiệu ứng cảm xúc:** Thay thế, căng thẳng, thân mật, trải nghiệm chủ quan.
- **Các tình huống áp dụng:** Đi bộ, chạy, khám phá, góc nhìn chủ quan trong đối thoại và dòng chảy cuộc sống.
- **Lệnh tiếng Anh:** `first-person POV, the camera is the character's eyes, natural head movement, hands occasionally visible at the frame edge`. Phải nêu rõ những ràng buộc mạnh mẽ như "người cầm máy tuyệt đối không xuất hiện trong khung hình" hay "chỉ thỉnh thoảng bàn tay hoặc cẳng tay mới được phép xuất hiện ở rìa khung hình". Xem `references/prompt-template.md` POV để biết các biến thể.
- **Rủi ro khi thực thi mô hình:** Rủi ro cao. Mô hình dễ khiến người xuất hiện trong khung hình, góc nhìn nhảy vọt, vị trí đặt tay sai, phạm vi chuyển động quá lớn gây chóng mặt.
- **Cách nghiệm thu:** Trích xuất frame để kiểm tra xem góc nhìn có luôn nhất quán hay không, người sở hữu góc nhìn/người cầm máy có lọt vào khung hình hay không và bàn tay có xuất hiện đúng ràng buộc hay không; nếu người sở hữu góc nhìn/người cầm máy lọt vào khung hình thì ghi là sai lệch nghiêm trọng.

### 3.13 Drone aerial shot

- **Định nghĩa chuyển động:** Camera di chuyển trong không trung. Có thể thay đổi chiều cao, hướng bay và góc nghiêng của máy quay. Trường nhìn là chế độ xem mắt chim ở độ cao lớn hoặc chế độ xem mắt chim xiên.
- **Hiệu ứng hình ảnh:** Tầm nhìn bao quát, sự rộng lớn, sự mở rộng không gian và sự khám phá về địa hình.
- **Hiệu ứng cảm xúc:** Tự do, bao la, kính sợ và tách biệt.
- **Các tình huống áp dụng:** Địa hình, đại dương, rừng, thành phố và khám phá không gian đường dài.
- **Lệnh tiếng Anh:** `aerial shot, drone flies slowly forward at a constant altitude, fixed pitch and heading, smooth gimbal-stabilized movement`. Phải nêu rõ các ràng buộc về độ cao, hướng bay, góc tilt và độ ổn định. Đừng chỉ viết `drone shot`.
- **Rủi ro khi thực thi mô hình:** Rủi ro từ trung bình đến cao. module phong cảnh Cả EXP-001 và EXP-002 đều không nhận ra đầy đủ chuyển động về phía trước dự kiến trên một hướng cố định và cả hai đều được quan sát thấy đang pull-out/crane lên từ từ, xem Phần 9. Mô hình dễ bị mất ổn định độ cao, trôi hướng và pull-out thay vì push-in.
- **Cách nghiệm thu:** Trích xuất frame được sử dụng để kiểm tra xem độ cao có ổn định hay không, hướng đi cố định và đối tượng tham chiếu mặt đất có chuyển động theo quy luật push-in hay không; nếu pull-out/crane lên thay vì push-in thì nó được ghi nhận là độ lệch. Xem Phần 12 của module phong cảnh. Quỹ đạo bay ba chiều thực tế không thể được xác định chỉ dựa trên việc trích xuất frame 2D.

### Quy tắc chọn camera movement

- Theo mặc định, một cảnh quay 10 giây chỉ sử dụng một camera movement chính. Camera movement phức hợp (kết hợp hai hoặc nhiều camera movement quy mô lớn trong cùng một cảnh quay hoặc thay đổi độ cao, hướng, tiêu cự, góc tilt cùng lúc) là rủi ro cao và lý do cũng như rủi ro phải được nêu trong bước 7 và 8 của Decision Engine và phải được người dùng xác nhận rõ ràng.
- Ưu tiên sử dụng các mô tả chuyển động vật lý ngắn gọn, rõ ràng và không xung đột cho prompt camera movement để tránh lặp đi lặp lại cùng một hành động; khi dòng thời gian được thay đổi thành một đoạn duy nhất từ 0-10 giây, camera movement sẽ chỉ xuất hiện một lần trong phần Ngôn ngữ camera. Đừng cho rằng việc đơn giản hóa các prompt chắc chắn sẽ cải thiện camera movement, xem module phong cảnh Phần 11.
- Hướng dẫn camera movement phải được viết trong phần Ngôn ngữ camera của prompt và phải phù hợp với cỡ cảnh, chủ thể, ánh sáng. Không được chỉ viết camera movement trong phương án tiếng Việt rồi bỏ sót camera movement trong prompt tiếng Anh.
- Về Việc nghiệm thu camera movement, xem Phần 10: 20 điểm về độ chính xác khi thực hiện các hướng dẫn camera movement và 15 điểm về tính tự nhiên của camera movement. Các chuyển động thực tế phải được kiểm tra từng mục theo prompt. Không được sử dụng "Trông giống nhau" thay cho nghiệm thu.

## 4. Camera Decision Engine

Trước khi tạo prompt, hãy đánh giá 12 mục sau theo trình tự. Không được bỏ qua trình tự đánh giá và không được viết prompt trước rồi mới bổ sung quyết định. Thông tin chưa chắc chắn ưu tiên suy luận theo ngữ cảnh; chỉ hỏi người dùng những thông tin quan trọng ảnh hưởng đến kết quả sáng tạo, tránh làm gián đoạn người dùng liên tục vì chi tiết nhỏ.

1. **Mục tiêu sáng tạo của người dùng và chủ đề câu chuyện.** Trong một câu, hãy mô tả nội dung của video này, ai nên xem video và bạn muốn khán giả cảm nhận được điều gì. Khi mục tiêu không rõ ràng, hãy hỏi trước khi tiếp tục.
2. **Video một cảnh quay hoặc video nhiều cảnh quay.** Với một cảnh quay đơn, chỉ sử dụng một cỡ cảnh và một camera movement; đối với nhiều cảnh quay, hãy sử dụng Phần 6 của công cụ tạo storyboard để hoàn thành phương án storyboard đầy đủ trước, sau khi người dùng xác nhận mới tạo từng cảnh.
3. **Chủ thể chính và trọng tâm hình ảnh.** Chủ thể là ai hoặc cái gì, điểm nhấn thị giác là vào khuôn mặt, bàn tay, chuyển động, môi trường hay đạo cụ. Khi chủ thể chưa rõ thì không thể quyết định camera movement.
4. **Cảm xúc cần thể hiện.** Viết cảm xúc trong một câu, chẳng hạn như bình tĩnh, hồi hộp, sợ hãi, dịu dàng, cô đơn. Cảm xúc quyết định khung cảnh, góc quay và tốc độ camera movement. Không được chọn camera movement trước rồi mới ghép cảm xúc vào sau.
5. **Cỡ cảnh phù hợp.** Chọn một trong những cỡ cảnh chính từ bảy cỡ cảnh ở phần 2 và ghi rõ lý do lựa chọn. Cỡ cảnh, cảm xúc và khoảng cách chủ thể phải nhất quán.
6. **Góc máy phù hợp.** Theo Mục 5, hãy chọn góc nhìn trực diện, hướng lên trên, trên cao, qua vai hoặc chủ quan và viết ra lý do cho sự lựa chọn của mình. Quan điểm phải phù hợp với cảm xúc và mối quan hệ quyền lực.
7. **Camera movement chính.** Chọn một trong các chuyển động chính của camera theo mười ba loại camera movement trong Phần 3 và ghi rõ lý do lựa chọn. Những lý do và rủi ro đối với camera movement composite phải được giải thích riêng.
8. **Mức độ rủi ro phạm vi.** Đánh giá rủi ro thấp, trung bình và cao theo Mục 9, đồng thời ghi lại cách phân loại và cơ sở lý luận trong kế hoạch. Camera movement rủi ro cao phải nêu rõ rủi ro về tính xác thực và tính ổn định, không được "đảm bảo" kết quả.
9. **Text-to-video hoặc image-to-video.** Khi yêu cầu cao về tính nhất quán nhân vật, texture vi mô hoặc độ chân thực địa hình, mặc định ưu tiên đề xuất image-to-video. Nếu có ảnh tham khảo, trước tiên kiểm tra và phân tích ảnh; nếu chưa có, trước tiên đề xuất thiết kế ảnh tham khảo chất lượng cao; chỉ viết prompt sau khi lộ trình kỹ thuật đã xác nhận. Khi người dùng yêu cầu rõ text-to-video, tôn trọng lựa chọn đó. Tác vụ chân dung theo mục 7 của module chân dung, tác vụ phong cảnh theo mục 3 của module phong cảnh; module này không ghi đè Decision Engine của các module đó.
10. **Ảnh tham khảo có phù hợp với tỷ lệ khung hình mục tiêu hay không.** Ưu tiên sử dụng ảnh tham khảo phù hợp với khung hình video mục tiêu; Video 9:16 ưu tiên cho ảnh tham khảo 9:16, video 16:9 ưu tiên cho ảnh tham khảo 16:9. Khi các tỷ lệ khung hình không khớp, trước tiên bạn nên crop trước và xác nhận bố cục, lưu file mới và không ghi đè lên ảnh tham khảo ban đầu. Nếu người dùng không chấp nhận crop trước, vẫn có thể tiếp tục nhưng phải ghi rõ rủi ro do tỷ lệ khung hình không khớp trong kế hoạch.
11. **Thời lượng cảnh quay và khả năng thực hiện.** Một cảnh quay đơn được tạo theo giới hạn thời lượng tối đa mà công cụ thực tế hỗ trợ, hiện tại là khoảng 10 giây, xem `references/model-notes.md`. Nếu thời lượng vượt quá giới hạn trên, hãy chuyển đến Phần 6 để lập storyboard và chia nhỏ. Việc lập kế hoạch video dài không được coi là khả năng tạo video dài một lần. Biên độ và thời lượng camera movement phải phù hợp: không được phép có quá ba chuyển động lớn của camera trong vòng 10 giây.
12. **Tiêu chuẩn nghiệm thu và các lộ trình kỹ thuật thay thế.** Theo Mục 10, nêu tiêu chí nghiệm thu, thang điểm tối đa áp dụng và các hạng mục chờ nghiệm thu; đồng thời, nêu lộ trình kỹ thuật thay thế, chẳng hạn như chuyển sang máy quay cố định, chuyển sang quay mặt đất, chuyển sang camera movement có rủi ro thấp hơn, ảnh tham khảo được crop trước và điều chỉnh mức độ sáng tạo. Các lộ trình thay thế phải được viết trước khi tạo, không được bịa tạm thời sau khi thất bại.

**Xử lý thông tin không chắc chắn:** Ưu tiên phán đoán dựa trên ngữ cảnh. Ví dụ: nếu người dùng nói "Quay video về bãi biển cho tôi", đánh giá mặc định có thể là thẩm mỹ điện ảnh Level 2, 9:16 hoặc 16:9 dựa trên sở thích lịch sử của người dùng và cảm xúc dựa trên cảnh đó. Tuy nhiên, những nhận định mặc định này phải được ghi vào kế hoạch và người dùng phải xác nhận. Chỉ hỏi người dùng những thông tin quan trọng ảnh hưởng đến kết quả sáng tạo, chẳng hạn như chủ đề câu chuyện bị thiếu hoàn toàn, nội dung chính bị thiếu hoàn toàn, thời lượng và khung hình bị thiếu hoàn toàn, yêu cầu đồng bộ hóa âm nhạc không rõ ràng và người dùng yêu cầu rõ ràng đồng bộ hóa âm nhạc. Thông tin phụ (chẳng hạn như hình dạng đám mây cụ thể, màu sắc của đạo cụ phụ) không được hỏi lặp lại nhiều lần.

## 5. Tường thuật và bố cục điện ảnh

### 5.1 Cỡ cảnh quay

- **Thiết lập cảnh quay:** Giải thích về thời gian, địa điểm, mối quan hệ không gian và quy luật của thế giới, thường là wide shot hoặc extreme wide shot, đặt ở đầu phim hoặc ở chuyển cảnh.
- **Cảnh quay chính:** Bao gồm toàn bộ hành động và mối quan hệ không gian của một cảnh, thường là wide shot hoặc medium shot và dùng làm cảnh quay tham chiếu để chỉnh sửa.
- **Cảnh quay cảm xúc:** Tập trung vào những thay đổi cảm xúc của nhân vật, thường là medium close-up hoặc close-up, đặt ở bước ngoặt cảm xúc.
- **Cảnh quay chi tiết:** Tập trung vào các đạo cụ chính, chuyển động của tay hoặc các chi tiết môi trường, thường là close-up hoặc extreme close-up, để tiết lộ manh mối hoặc tạo cảm giác hồi hộp.
- **Cảnh phản ứng:** Thể hiện phản ứng của nhân vật trước một sự kiện, thường là medium close-up hoặc close-up, kết hợp với cảnh quay hành động.
- **Cảnh kết thúc:** Kết thúc cảm xúc và câu chuyện, thường pull-out, máy quay cố định hoặc cảnh quay dài, để lại khoảng trống cho khán giả suy ngẫm.

Sáu kiểu cảnh quay không phải là danh sách bắt buộc phải sử dụng đầy đủ mà là một danh sách kiểm tra khi xây dựng storyboard: mỗi cảnh quay phải ghi rõ nó thuộc loại nào, hoặc nêu rõ không thuộc loại nào nhưng vẫn có lý do để tồn tại.

### 5.2 Nguyên tắc bố cục

- **Quy tắc phần ba:** Chủ thể nằm gần giao điểm của các đường chia ba, hình ảnh cân đối và có hơi thở. Điều kiện áp dụng: hầu hết các cảnh quay tường thuật; điều kiện không thể áp dụng: những khung hình đòi hỏi cảm giác trang trọng hoặc vẻ đẹp đối xứng.
- **Bố cục trung tâm:** Chủ thể nằm ở trung tâm khung hình, ổn định, trang trọng, nhìn thẳng. Điều kiện áp dụng: ngoại hình nhân vật, nghi lễ, cảnh đối xứng; điều kiện không áp dụng được: những khung hình cần có chuyển động hoặc khoảng trống.
- **Bố cục đối xứng:** Đối xứng trái và phải hoặc lên xuống đối xứng, mang lại cảm giác trật tự và hình thức mạnh mẽ. Điều kiện áp dụng: kiến trúc, nghi lễ, không gian đối xứng; Điều kiện không áp dụng được: tính ngẫu nhiên và động lực của cảnh quan thiên nhiên tracking shot.
- **Đường dẫn:** Đường, sông, ánh sáng và đường kiến trúc dẫn đường ngắm tới đối tượng. Điều kiện áp dụng: cảnh quan, tiết lộ không gian, cảm giác về chiều sâu; điều kiện không áp dụng: cận cảnh trong đó chủ thể đủ nổi bật và không cần hướng dẫn.
- **Khoảng trắng:** Để lại một vùng trống trên khung hình để dành không gian cho cảm xúc và trí tưởng tượng. Điều kiện áp dụng: cô đơn, chờ đợi, sợ hãi, kết thúc; Điều kiện không thể áp dụng: cảnh nhóm với lượng thông tin lớn, cảnh hành động cần lấp đầy khung hình.
- **Tiền cảnh, trung cảnh và hậu cảnh:** Không gian ba chiều của tiền cảnh, giữa và ảnh xa mang lại cảm giác sâu sắc. Điều kiện áp dụng: cảnh quan, tiết lộ không gian, tường thuật môi trường; điều kiện không áp dụng được: cận cảnh, extreme close-up, cảnh quay cảm xúc với hậu cảnh mờ.

Các nguyên tắc trên phải nêu rõ các điều kiện áp dụng để tránh áp dụng cơ học. Không được phép nhấn mạnh vào quy tắc một phần ba, bố cục trung tâm và bố cục đối xứng cùng một lúc trong cùng một khung hình. Nếu cả ba xung đột với nhau thì sự lựa chọn và lý do phải được giải thích trong kế hoạch.

### 5.3 Góc quay

- **Eye Level - ngang tầm mắt:** Máy quay ngang tầm mắt với chủ thể, bình đẳng, tự nhiên và đời thường. Điều kiện áp dụng: Hầu hết các đoạn hội thoại và câu chuyện đời thường.
- **Góc thấp:** Máy quay ở thấp hơn chủ thể và chụp hướng lên trên. Đối tượng có vẻ cao lớn, mạnh mẽ và áp bức. Điều kiện áp dụng: hero entrance, sức mạnh, sự kính phục; điều kiện không áp dụng: đối thoại đòi hỏi sự bình đẳng và thân mật.
- **Góc cao:** Máy quay cao hơn chủ thể và chụp hướng xuống dưới. Đối tượng có vẻ nhỏ bé, mong manh và đang bị quan sát. Điều kiện áp dụng: cô đơn, tầm thường, bị khinh thường; điều kiện không thể áp dụng: những nhân vật cần có cảm giác quyền lực để xuất hiện.
- **Góc nhìn qua vai:** Camera nhìn qua vai người này để quay người khác, mối quan hệ không gian và mối quan hệ đối thoại rất rõ ràng. Điều kiện áp dụng: đối thoại, đàm phán, đối đầu; điều kiện không thể áp dụng: độc thoại một người, cảnh quay không có đối tác đối thoại.
- **Góc nhìn chủ quan/POV:** Camera là mắt của nhân vật, xem Mục 3.12. Điều kiện áp dụng: nhập vai, đắm chìm, trải nghiệm chủ quan; điều kiện không áp dụng: những cảnh quay cần thể hiện chính các nhân vật.

Góc quay phải phù hợp với cảm xúc và mối quan hệ quyền lực, không được chọn góc độ một cách tùy tiện. Góc quay phải được viết bằng phần ngôn ngữ camera của prompt, chẳng hạn như `eye-level shot`, `low-angle shot`, `high-angle shot`, `over-the-shoulder shot`.

### 5.4 Trục và tính liên tục

- **Nguyên tắc trục 180 độ:** Trong cùng một cảnh, camera phải nằm về một phía của trục hành động và không được cắt ngang trục mà không có lý do. Việc vượt qua trục sẽ khiến vị trí trái phải của nhân vật bị hoán đổi cho nhau và hướng nhìn bị nhầm lẫn. Khi một cảnh quay ngoài trục thực sự cần thiết, thì cảnh quay chuyển tiếp ngoài trục phải được nêu rõ trong storyboard (ví dụ: nên chèn một góc trung tính cận cảnh hoặc toàn cảnh làm đệm) và không được cắt trực tiếp cảnh quay ngoài trục.
- **Khớp đường ngắm:** Khi nhân vật nhìn ra ngoài khung hình, vật thể được nhìn trong cảnh tiếp theo phải xuất hiện theo hướng nhìn; nếu hướng nhìn sai, khán giả sẽ tưởng rằng nhân vật đang nhìn vào không trung.
- **Tính nhất quán về hướng chuyển động:** Trong cùng một cảnh, hướng chuyển động của nhân vật hoặc phương tiện phải nhất quán. Ví dụ: nếu một cảnh quay đang đi từ trái sang phải thì cảnh quay tiếp theo vẫn phải từ trái sang phải và không được đảo ngược mà không có lý do.
- **Kết nối hành động:** Hành động giống nhau trong nhiều cảnh quay phải được cắt ở điểm giữa của hành động. Sự kết thúc của hành động trong lần quay trước phải liên tục với sự bắt đầu của hành động ở lần quay tiếp theo. Không được phép cắt và khởi động lại khi hành động vẫn còn.
- **Kết nối bố cục:** Bố cục các cảnh quay liền kề phải có mục đích tạo tiếng vang hoặc tương phản, không được nhảy vọt về vị trí chủ thể, cảnh quay mà không có lý do tường thuật.
- **Kết nối ánh sáng:** Hướng ánh sáng, nhiệt độ màu, ánh sáng và bóng râm của các ảnh liền kề phải nhất quán, ngày và hoàng hôn không được xen kẽ mà không có lý do trong cùng một cảnh.
- **Tính liên tục của màu sắc:** Tông màu của các ảnh chụp liền kề phải nhất quán và không được có sự nhảy vọt vô lý giữa tông màu ấm và lạnh. Bản thân sự thay đổi màu sắc có thể là một công cụ kể chuyện, nhưng lý do và thời gian của sự thay đổi phải được nêu trong storyboard.

Các nguyên tắc trên áp dụng cho phim có nhiều cảnh quay và storyboard video dài; khi các trục và kết nối không được áp dụng cho các nhiệm vụ một cảnh quay đơn, N/A phải được đánh dấu trong phần chấp nhận và phải báo cáo thang điểm tối đa áp dụng thực tế, xem Phần 10.

## 6. Engine storyboard tự động cho video dài

### 6.1 Thời lượng được hỗ trợ và giới hạn cứng

- Hỗ trợ lập kế hoạch storyboard 30 giây, 60 giây, 90 giây, 180 giây và thời lượng do người dùng xác định. Thời lượng lập kế hoạch là thời lượng mục tiêu của bộ phim cuối cùng, không phải thời lượng của một lần tạo.
- **Việc tạo đơn hiện tại được tạo theo giới hạn thời lượng tối đa mà công cụ thực tế hỗ trợ. Lần tạo đơn kéo dài khoảng 10 giây và thời lượng không thể kiểm soát được. Xem `references/model-notes.md`.** Phim 30 giây phải chia thành ít nhất 3 phân đoạn, phim 60 giây phải chia thành ít nhất 6 phân đoạn, v.v. **Không được bỏ qua việc lập kế hoạch video dài vì khả năng tạo video dài một lần và các biểu thức như "tạo một lần trong 30 giây" hoặc "tạo một lần trong 60 giây" có thể không được ghi trong kế hoạch hoặc câu trả lời.**
- Sau khi tạo mỗi đoạn, tiếp tục thêm dấu tiếp nối để giữ cho các nhân vật và cảnh được mạch lạc nhất có thể, cuối cùng là ghép chúng lại, xem `references/stitch-workflow.md`. "Giữ càng nhiều càng tốt" ở đây không phải là "đảm bảo": nó không hứa rằng khuôn mặt sẽ không thay đổi giữa các phân đoạn và nó không hứa rằng các cảnh quay sẽ không bị vỡ.
- **Phân biệt giữa thời gian tạo tài liệu và thời gian chỉnh sửa cuối cùng.** Thời lượng của vật liệu được tạo là thời lượng được tạo thực tế của từng phân đoạn (khoảng 10 giây); thời lượng chỉnh sửa cuối cùng là thời lượng thực tế của phân đoạn được sử dụng trong phim hoàn chỉnh (có thể ngắn hơn 10 giây, chẳng hạn chỉ lấy 4 giây). Cả hai phải được nêu đồng thời trong storyboard và không được nhầm lẫn.

### 6.2 Nguyên tắc phân rã storyboard

- Chia nhỏ video theo cấu trúc câu chuyện, thay đổi tâm trạng và hiệu ứng cảnh quay mà không cần thiết lập một cách máy móc tất cả các cảnh quay có cùng độ dài. Cảnh quay mở đầu có thể dài, cảnh chuyển tiếp cảm xúc có thể ngắn, cảnh cao trào hành động có thể bị cắt nhanh và cảnh kết thúc có thể dài.
-Mỗi cảnh quay chỉ phục vụ một mục đích tường thuật chính. Cùng một cảnh quay không thể phục vụ bốn mục đích là xây dựng thế giới, chuyển tiếp cảm xúc, cao trào hành động và kết thúc.
- Số lượng cảnh quay phải phù hợp với tổng thời lượng: phim 30 giây thường có 3-5 cảnh quay, phim 60 giây thường có 5-8 cảnh quay, phim 90 giây thường có 7-10 cảnh quay, phim 180 giây thường có 12-18 cảnh quay. Quá nhiều cảnh quay sẽ khiến mỗi cảnh quay quá ngắn và câu chuyện bị rời rạc; quá ít cảnh quay sẽ khiến mỗi cảnh quay quá dài và nhịp điệu chậm lại. Trên đây là phạm vi tham khảo, không phải là quy tắc cứng nhắc. Nó phải được điều chỉnh theo cấu trúc câu chuyện và phải giải thích lý do trong kế hoạch.
- Cỡ cảnh, góc máy, camera movement trong mỗi cảnh quay phải có chủ ý thay đổi. Không được có tình huống cảnh, góc, camera movement của ba cảnh quay liên tiếp giống hệt nhau mà không có lý do tường thuật.

### 6.3 Trường đầu ra cho mỗi cảnh quay

Mỗi cảnh quay phải xuất ra 15 mục sau. Nếu thiếu một cái, kế hoạch storyboard chưa hoàn chỉnh:

1. **Số cảnh quay:** Cảnh quay 01, Cảnh quay 02...được đánh số theo thứ tự thời gian, không được phép bỏ qua.
2. **Thời gian bắt đầu và kết thúc:** Ví dụ: 0-8 giây, 8-15 giây, phải liên tục bao trùm toàn bộ thời lượng và không được phép có khoảng trống hoặc chồng chéo.
3. **Thời lượng cảnh quay:** Thời lượng sử dụng cảnh quay này trong phim hoàn chỉnh, ví dụ: 8 giây.
4. **Mục đích tường thuật:** Trong một câu, hãy nêu nội dung của cảnh quay, chẳng hạn như "Thiết lập một thế giới bên bờ biển và giải thích nỗi cô đơn của nhân vật".
5. **Cỡ cảnh và góc quay chụp:** Ví dụ: "ảnh rộng, nhìn trực diện" hoặc "cảnh cận cảnh, nhìn qua vai" phải nhất quán với Mục 2 và 5.
6. **Nội dung khung hình:** Nội dung trong khung hình, mô tả cụ thể về chủ thể, môi trường, ánh sáng và màu sắc.
7. **Hành động của chủ thể:** Chủ thể đang làm gì, điểm bắt đầu và điểm kết thúc của hành động, chẳng hạn như "đi từ trái sang phải khung hình, dừng lại và nhìn lại".
8. **Phương pháp camera movement:** Camera movement chính, chẳng hạn như "push-in chậm" hoặc "máy quay cố định", phải nhất quán với Mục 3.
9. **Ánh sáng và màu sắc:** Hướng ánh sáng, nhiệt độ màu, ánh sáng và bóng râm, tông màu, chẳng hạn như "ánh sáng lúc hoàng hôn, tông màu ấm".
10. **Yêu cầu về tính nhất quán nhân vật hoặc môi trường:** Các trường Continuity Bible phải được sử dụng lại, xem Phần 7, ví dụ: "Quần áo: áo khoác màu xanh đậm; kiểu tóc: tóc ngắn; hướng sáng: trái".
11. **Yêu cầu về ảnh tham khảo:** Có cần ảnh tham khảo hay không, tên file ảnh tham khảo (ASCII), mục đích của ảnh tham khảo (nhân vật/môi trường/bố cục), nếu không có ảnh tham khảo, hãy viết "không có, text-to-video".
12. **Prompt video tiếng Anh độc lập:** Cảnh quay này có thể được chuyển trực tiếp vào prompt tiếng Anh hoàn chỉnh của công cụ tạo video, được viết theo mẫu sáu đoạn `references/prompt-template.md`, bao gồm thời lượng/khung hình, chủ đề, cảnh, cốt truyện/nhịp điệu, ngôn ngữ quay, âm thanh, mô tả ảnh tham khảo và danh sách hạn chế.
13. **Kế hoạch kết nối ảnh trước và ảnh sau:** Cách ảnh trước đi vào ảnh này và ảnh này đi vào ảnh tiếp theo như thế nào, chẳng hạn như "kết nối hành động: điểm giữa hành động đi bộ của ảnh trước cắt vào ảnh này" hoặc "kết nối bố cục: chủ thể của ảnh trước ở bên phải và chủ thể của ảnh này vẫn ở bên phải."
14. **Gợi ý về âm nhạc hoặc âm thanh môi trường:** Để biết các đoạn nhạc, âm thanh môi trường và gợi ý hội thoại cho cảnh quay này, hãy xem Phần 8. Khi không có âm nhạc, hãy viết "Âm thanh môi trường: âm thanh của sóng, không có âm nhạc".
15. **Mức độ rủi ro và phương án dự phòng:** Đánh giá mức độ rủi ro thấp, trung bình và cao theo Mục 9 và ghi ra phương án dự phòng như "Rủi ro cao: orbit shot, phương án dự phòng là máy quay cố định + chậm push-in".

### 6.4 Workflow của storyboard

- **Theo mặc định, kế hoạch storyboard hoàn chỉnh được hoàn thành trước, sau đó được tạo tuần tự sau khi người dùng xác nhận và hạn mức không được tự động sử dụng theo đợt.** Bản thân kế hoạch storyboard không tiêu tốn hạn mức tạo video; việc tạo phải được người dùng xác nhận rõ ràng từng cái một và tất cả các cảnh quay không được tự động tạo theo đợt khi người dùng chỉ xác nhận kế hoạch storyboard.
- Sau khi kế hoạch storyboard được xác nhận, mỗi cảnh quay sẽ được tạo tuần tự. Sau khi mỗi phân đoạn được tạo ra, các khung sẽ được trích xuất để tự kiểm tra. Chỉ cần trích xuất frame theo cách thủ công mà không cần sử dụng bất kỳ tập lệnh nào của bên thứ ba. Âm thanh, lip-sync và tính mạch lạc của chuyển động phải được nêu rõ ràng và gửi cho người dùng để xác minh lần cuối.
- Thứ tự lần tạo được mặc định tạo tuần tự theo thứ tự thời gian; khi người dùng yêu cầu tạo các ảnh chụp chính trước, lựa chọn của người dùng sẽ được tôn trọng, nhưng thứ tự tạo và rủi ro kết nối phải được ghi chú trong kế hoạch.
- Nếu bạn cần sửa đổi cảnh quay sau khi kế hoạch storyboard được xác nhận, bạn phải xác nhận lại storyboard đã sửa đổi. Bạn không được trực tiếp tạo ảnh đã sửa đổi mà không có xác nhận.

### 6.5 Mẫu storyboard (dạng mẫu, kết luận phi thực nghiệm)

```
| Cảnh quay | Mốc thời gian | Thời lượng | Mục đích tường thuật | Cỡ cảnh và góc quay | Camera movement | Rủi ro |
| Shot 01 | 0-8s | 8s | Thiết lập thế giới | Extreme wide shot, eye level | Máy quay cố định | Thấp |
| Shot 02 | 8-16s | 8s | Nhân vật xuất hiện | Wide shot, eye level | Push-in chậm | Trung bình |
| Shot 03 | 16-24s | 8s | Chuyển cảm xúc | Medium close-up, eye level | Máy quay cố định | Thấp |
| Shot 04 | 24-30s | 6s | Kết thúc | Wide shot, high angle | Pull-out chậm | Trung bình |
```

Bảng trên chỉ là một ví dụ về định dạng, không phải là kết quả của thử nghiệm và không được trích dẫn làm kết luận về hiệu năng đã được xác minh.

## 7. Hệ thống nhất quán xuyên cảnh quay

### 7.1 Continuity Bible - hồ sơ nhất quán

Mỗi dự án nhiều camera phải tạo một Continuity Bible ghi lại các trường sau. Khi thiếu các trường, tính nhất quán xuyên cảnh quay là không thể:

- **Đặc điểm khuôn mặt của nhân vật:** Đường nét khuôn mặt, mắt, mũi, môi, màu da, tuổi tác. Không được sử dụng những từ mơ hồ như "đẹp" và "đẹp" để thay thế những đặc điểm cụ thể.
- **Kiểu tóc:** Độ dài, màu sắc, kiểu tóc, đường chân tóc, dù đội mũ hay vương miện.
- **Quần áo:** Áo, quần, giày, màu sắc, kiểu dáng, chất liệu, phụ kiện. Không được thay quần áo mà không có lý do trong những cảnh quay khác nhau.
- **Đạo cụ:** Tên, hình dáng, màu sắc, vị trí và mục đích của đạo cụ chính.
- **Môi trường:** Vị trí, địa hình, tòa nhà, thảm thực vật, thủy văn và vật liệu nền đất.
- **Thời gian:** Thời gian trong ngày, mùa, thời tiết.
- **Thời tiết:** Nắng, mây, mưa, tuyết, sương mù, gió, không được thay đổi vô cớ trong cùng một khung cảnh.
- **Hướng ánh sáng:** Hướng nguồn sáng (trái, phải, trước, sau, trên), nhiệt độ màu, ánh sáng và bóng râm.
- **Tông màu:** Tông lạnh, tông ấm, tông trung tính, tông màu chủ đạo cụ thể.
- **Hướng không gian:** Vị trí bên trái và bên phải của nhân vật, hướng di chuyển, hướng nhìn và vị trí trục.
- **Các hành động chính:** Các hành động, tư thế và cử chỉ chính xuyên suốt bộ phim.

Continuity Bible phải được thiết lập trước khi kế hoạch storyboard được xác nhận và các trường liên quan phải được tham chiếu trong Mục 10 "Yêu cầu về tính nhất quán của nhân vật hoặc môi trường" của mỗi cảnh quay. Mô tả nhân vật được sử dụng lại nguyên văn trong mọi phần của phim. Viết lại là nguyên nhân hàng đầu gây đổi mặt. Xem `references/prompt-template.md` Kỷ luật viết.

### 7.2 Tái sử dụng tài liệu tham khảo

- Ưu tiên tái sử dụng các ảnh/tài liệu tham khảo đã xác nhận. Ảnh tham khảo đã được xác nhận, khung hình cuối cùng được tạo của các cảnh quay chính và mô tả nhân vật đã được xác nhận sẽ được ưu tiên sử dụng lại trong các cảnh quay tiếp theo. Nhân vật hoặc môi trường không được phép thiết kế lại cho mỗi lần quay.
- Chỉ tên file ASCII của ảnh tham khảo được truyền đi; các file trong thư mục tạm thời có thể bị xóa, vì vậy hãy xác nhận rằng file đó tồn tại trước khi tải ảnh lên. Khi crop trước ảnh tham khảo, hãy lưu file mới và không ghi đè lên ảnh tham khảo gốc.
- Tác vụ chân dung sử dụng ảnh tham khảo làm cơ sở trực quan duy nhất cho nhân vật, giảm bớt những mô tả ngoại hình lặp đi lặp lại và không thiết kế lại nét mặt khi chưa được phép. Việc chỉ định phong cảnh dựa trên các khung hình tham khảo đáng tin cậy và các chi tiết địa lý chưa được xác minh không được coi là thực tế.

### 7.3 Tiếp tục khung cuối và rủi ro

- Nếu công cụ hỗ trợ, nên sử dụng khung hình cuối cùng của cảnh quay trước làm tham chiếu cho cảnh quay tiếp theo, nhưng phải giải thích cùng lúc ba rủi ro: **trôi lệch danh tính** (khuôn mặt nhân vật có thể lệch dần so với tham chiếu ban đầu), **suy giảm chất lượng hình ảnh** (chất lượng hình ảnh có thể giảm sau nhiều kết nối) và **tích lũy lỗi** (những sai lệch nhỏ trong mỗi phân đoạn sẽ tích lũy thành sai lệch lớn).
- Mục tiêu của việc tiếp tục khung hình cuối cùng là duy trì tính liên tục nhiều nhất có thể nhưng tính liên tục hoàn toàn không được đảm bảo. Mã continuation có thể tiếp tục bối cảnh tạo tương tự, xem `references/model-notes.md`.
- **Không hứa hẹn sự nhất quán tuyệt đối về nhân vật hoặc cảnh quay.** Chúng tôi không hứa rằng khuôn mặt sẽ không thay đổi giữa các phân đoạn, cảnh quay sẽ không bị gián đoạn cũng như quần áo và kiểu tóc sẽ không thay đổi trong toàn bộ quá trình. Giới hạn của khả năng này phải được giải thích cho người dùng trước khi hành động.
- Để nghiệm thu tính nhất quán xuyên cảnh quay, xem Phần 10: 15 điểm cho độ ổn định của chủ thể và cảnh, 15 điểm cho tính liên tục và kết nối của ảnh và phải được kiểm tra từng mục theo Continuity Bible. "Trông giống nhau" không được dùng thay cho nghiệm thu.

## 8. Hợp tác âm nhạc và chỉnh sửa

### 8.1 Storyboard dựa trên âm nhạc

- Hỗ trợ thiết kế storyboard dựa trên thời lượng nhạc, lời bài hát, cấu trúc đoạn văn và thông tin beat do người dùng cung cấp. Thông tin âm nhạc phải do người dùng cung cấp hoặc được người dùng ủy quyền rõ ràng để được đọc từ các file nhạc do người dùng cung cấp.
- Phân cảnh phải phù hợp với cấu trúc của các đoạn nhạc: phần giới thiệu, đoạn thơ, đoạn điệp khúc, nhịp cầu, phần kết tuần tự tương ứng với tiết tấu cảnh quay và cường độ cảm xúc khác nhau. Đoạn điệp khúc thường tương ứng với những đoạn cao trào đầy cảm xúc và những đoạn cắt nhanh hơn, trong khi phần giới thiệu và kết thúc thường tương ứng với những cảnh mở đầu và kết thúc dài hơn.
- Câu then chốt của lời bài hát phải tương ứng với cảnh quay, nội dung cảnh quay cụ thể. Ví dụ: lời bài hát "Back to the Beach" tương ứng với cảnh nhân vật đang đi bộ đến bãi biển. Nếu lời bài hát không phù hợp với hình ảnh thì phải giải thích trong kế hoạch.

### 8.2 BPM và điểm nhịp

- **Số đo thực tế BPM, điểm nhịp và nút thời gian âm nhạc chỉ có thể được báo cáo nếu công cụ thực sự hỗ trợ phân tích âm thanh và đọc thành công.** Tên công cụ, thời gian đọc, giá trị đo được và mức độ tin cậy phải được nêu rõ khi báo cáo.
- **Thông tin được đánh dấu rõ ràng là được cung cấp thủ công hoặc ước tính.** BPM do người dùng cung cấp được đánh dấu là "Người dùng cung cấp: 120 BPM"; BPM ước tính dựa trên phong cách âm nhạc được đánh dấu là "ước tính: khoảng 120 BPM, không đo được"; các giá trị ước tính không được biểu thị dưới dạng giá trị đo được và các điểm nhịp và nút thời gian âm nhạc không được chế tạo.
- Skill này không chấp nhận input âm thanh, xem `references/model-notes.md`. Không thể khẳng định rằng file nhạc mà người dùng chưa cung cấp đã được đọc qua phân tích âm thanh.

### 8.3 Đầu ra clip

- Xuất ra trình tự cảnh quay, lịch trình chỉnh sửa, đề xuất chuyển tiếp và kế hoạch đồng bộ hóa âm nhạc phù hợp để sử dụng với các công cụ hậu kỳ như CapCut. Lịch trình chỉnh sửa phải bao gồm thời gian bắt đầu và kết thúc của mỗi cảnh quay, thời lượng sử dụng, phương pháp chuyển tiếp và mối quan hệ tương ứng giữa các đoạn nhạc.
- Gợi ý chuyển tiếp phải nêu rõ loại chuyển tiếp (cắt cứng, mờ dần, hòa tan, kết nối hành động) và thời gian chuyển tiếp. Đừng chỉ viết "chuyển tiếp tự nhiên".
- Phương án đồng bộ âm nhạc phải xác định rõ sự tương ứng giữa các đoạn nhạc, điểm beat, lời chủ đạo của từng cảnh quay và nội dung cảnh quay.
- **Không tuyên bố đã chỉnh sửa tự động hoặc hoàn thành dựng thật trừ khi nó thực sự được thực hiện và xác minh.** Skill này không thực hiện cắt, không gọi cắt API và không tự động chỉnh sửa. Đầu ra là kế hoạch và tiến độ chỉnh sửa chứ không phải sản phẩm chỉnh sửa hoàn chỉnh. Người dùng phải thực hiện kế hoạch chỉnh sửa theo cách thủ công hoặc ủy quyền cho thao tác chỉnh sửa thực tế.

## 9. Kiểm soát rủi ro và chi phí camera movement

### 9.1 Phân loại rủi ro (Kế thừa từ Bậc thầy phong cảnh)

Kế thừa các nguyên tắc phân loại rủi ro thấp, trung bình và cao của Bậc thầy phong cảnh, xem module phong cảnh Phần 9. Việc phân loại áp dụng cho tất cả 13 loại chuyển động trong module này và không được thiết lập các phân loại xung đột:

- **Cấp rủi ro thấp:** máy quay cố định, môi trường tự nhiên có chuyển động nhẹ. Mô hình này dễ thực hiện nhất và có độ ổn định cao nhất.
- **Cấp rủi ro trung bình:** Push-in chậm, truck ngang, pull-out, crane lên reveal, pan, tilt, optical zoom. Mô hình có thể được thực hiện nhưng dễ bị sai lệch về phương hướng, tốc độ và phối cảnh. Rủi ro và phương án dự phòng phải được ghi rõ trong kế hoạch.
- **Cấp rủi ro cao:** Bay vòng tròn, camera movement phức hợp, rack focus, first-person POV và camera movement lớn trong drone aerial shot. Mô hình này là khó thực hiện nhất vì nó dễ bị lệch chủ thể, lệch góc, lỗi lấy nét và người xuất hiện trong khung hình. Rủi ro về tính xác thực và ổn định phải được nêu rõ trong kế hoạch và kết quả không được "đảm bảo". **Mức độ rủi ro là khuyến nghị kỹ thuật sơ bộ và không thể hiện kết quả đo lường thực tế toàn diện.** Việc phân cấp xuất phát từ khả năng quan sát hạn chế của module phong cảnh EXP-001 và EXP-002, cũng như trải nghiệm sáng tạo chưa được xác minh của module này. Việc phân cấp không nên được thể hiện dưới dạng một kết luận về hiệu năng chẳng hạn như "camera movement có rủi ro trung bình chắc chắn sẽ thất bại" hoặc "camera movement có rủi ro thấp chắc chắn sẽ thành công". Việc phân cấp phải được đánh giá trong Decision Engine Bước 8, đồng thời việc chấm điểm và cơ sở lý luận phải được ghi lại trong quy trình.

### 9.2 Kiểm soát chi phí (Kế thừa Bậc thầy phong cảnh và Global Rules)

- Kế thừa quy tắc kiểm soát chi phí đánh giá lại lộ trình kỹ thuật nếu các vấn đề tương tự không được cải thiện hai lần, xem module phong cảnh Mục 7 và 14, SKILL.md Operating Rules Điều 12. Khi cùng một vấn đề không được cải thiện trong hai lần thử nghiệm liên tiếp, lộ trình kỹ thuật sẽ được đánh giá lại trước và không lặp lại một cách mù quáng. Đánh giá lại bao gồm nhưng không giới hạn ở: thay đổi quỹ đạo của máy quay, chuyển sang máy quay cố định, chuyển sang quay mặt đất, crop trước ảnh tham khảo, điều chỉnh mức độ sáng tạo, tạm dừng hướng và yêu cầu người dùng quyết định bước tiếp theo.
- Nếu nó vẫn cần được tạo sau khi đánh giá lại, thực tế là nó không được cải thiện trong hai lần trước, lộ trình kỹ thuật của thay đổi này và tiêu chí nghiệm thu phải được nêu trong kế hoạch và phải được người dùng xác nhận rõ ràng trước khi nó được tạo một lần và nó sẽ không được tự động tạo lại.
- Theo mặc định, kế hoạch storyboard hoàn chỉnh được hoàn thành trước, sau đó được tạo tuần tự sau khi người dùng xác nhận. Hạn mức không được tự động tiêu thụ theo đợt. Xem Phần 6.4. Bản thân kế hoạch storyboard không tiêu tốn hạn mức; việc tạo ra nó phải được người dùng xác nhận rõ ràng từng cái một.

### 9.3 Kinh nghiệm thất bại từ hai thử nghiệm phong cảnh trước

Ghi lại trải nghiệm thất bại của hai thử nghiệm phong cảnh trước đó mà không sửa đổi các trường hợp ban đầu và khái quát hóa kết quả thất bại thành các quy tắc chung cho tất cả các cảnh:

- **EXP-001 (2026-12-02):** Yêu cầu push-in chậm. Việc quan sát khung hình cho thấy kết quả là pull-out/crane lên chậm. Con đường phía trước dần dần thu hẹp và di chuyển sang mép trái, tỷ lệ của hồ tiếp tục mở rộng. Đánh giá chủ quan 83/100, camera movement 10/15, ổn định thời gian 8/10. Hồ sơ case: Hồ sơ thử nghiệm, không có trong gói phát hành này
- **EXP-002 (2026-12-02):** Chỉ các prompt camera movement được tối ưu hóa, thay đổi thành một đoạn hướng dẫn chuyển động vật lý (độ cao/tốc độ không đổi, góc tilt/hướng bay/tiêu cự cố định, tiến tuyến tính dọc theo hướng chung của bờ hồ, không theo khúc cua của bờ hồ để thay đổi hướng, gimbal ổn định, không rung, không nâng/lùi/pull-out), chuyến bay về phía trước chưa được thực hiện và quan sát khung hình vẫn pull-out/crane lên chậm, với tỷ lệ thay đổi từ 0 đến 2 giây EXP-001 rõ ràng hơn. Điểm được xác nhận là 63/75, 15 điểm cho camera movement và 10 điểm cho ổn định thời gian đang chờ nghiệm thu và sẽ không được tính. File trường hợp: Hồ sơ thử nghiệm, không có trong gói phát hành này
- **Nguyên tắc ghi chép:** Hai nội dung trên là quan sát thực tế đã được lưu trữ, hồ sơ case gốc không được sửa đổi. "Cả hai thử nghiệm đều không thể tiến lên phía trước" không nên khái quát hóa thành một quy tắc chung như "Tất cả các kịch bản không thể tiến lên phía trước" hoặc "push-in phải thất bại trong tất cả các kịch bản". Đối với các hạn chế như mẫu đơn, lần tạo đơn, khung hình tham khảo không nhất quán và seed ngẫu nhiên không thể kiểm soát, hãy xem Phần 12 của module phong cảnh, cũng áp dụng cho các trích dẫn kinh nghiệm của module này.
- **Cảm hứng cho module này:** push-in, push-in flycam, orbit shot phải được đánh giá là rủi ro cao hoặc rủi ro trung bình và phải ghi các phương án thay thế trong kế hoạch (chẳng hạn như chuyển sang máy quay cố định, chuyển sang pull-out từ từ, chuyển sang quay mặt đất). Đừng viết những lời hứa hẹn như "lần này chúng ta nhất định sẽ có thể tiến về phía trước" trong kế hoạch.

## 10. Hệ thống nghiệm thu chất lượng

### 10.1 Hệ thống đánh giá 100 điểm độc lập

Module này thiết lập hệ thống đánh giá 100 điểm độc lập và không thể trộn điểm với module chân dung Phần 10 và module phong cảnh Phần 5. Khi sử dụng nhiều module cùng lúc, chúng phải được nghiệm thu và ghi riêng.

| Mục phụ | Điểm đầy đủ | Những điểm chính để nghiệm thu |
| --- | --- | --- |
| Diễn đạt tường thuật và cảm xúc | 20 | Câu chuyện có rõ ràng hay không, cảm xúc có chính xác hay không, cảnh quay có phục vụ cho câu chuyện hơn là thể hiện skill hay không |
| Độ chính xác của cỡ cảnh và bố cục | 15 | Loại cỡ cảnh thực tế có phù hợp với prompt hay không, bố cục có hợp lý hay không và vị trí cắt có chính xác hay không |
| Độ chính xác thực hiện của hướng dẫn camera movement | 20 | Chuyển động thực tế của camera có phù hợp với prompt hay không, hướng, tốc độ, biên độ, điểm bắt đầu và điểm kết thúc có tuân theo hướng dẫn hay không |
| Tính tự nhiên của camera movement | 15 | Chuyển động có mượt mà hay không, tốc độ có đồng đều hay không, điểm bắt đầu và kết thúc có tự nhiên hay không, có giật/rung không |
| Sự ổn định của chủ thể và cảnh | 15 | Liệu đối tượng có bị trôi, biến dạng, thay đổi khuôn mặt hay không và cảnh có bị trôi, biến dạng và cắt dán hay không |
| Tính liên tục và kết nối cảnh quay | 15 | Liệu hành động, bố cục, ánh sáng, màu sắc, trục, đường ngắm và hướng chuyển động có liên tục trong các cảnh quay hay không |
| **Tổng cộng**| **100** | |

### 10.2 N/A và điểm đã xác nhận

- **Các mục không áp dụng cho nhiệm vụ một cảnh quay đơn sẽ được đánh dấu N/A và báo cáo điểm đầy đủ thực tế áp dụng.** Ví dụ: "tính liên tục và kết nối của cảnh quay" của nhiệm vụ một cảnh quay đơn không được áp dụng và được đánh dấu N/A. Điểm tối đa áp dụng thực tế là 85 điểm (100 - 15). Điểm được xác nhận được báo cáo là điểm đầy đủ 85 điểm và không thể chuyển đổi trực tiếp thành thang điểm 100.
- Khi một mục phụ nhất định trong tác vụ nhiều cảnh quay bị thiếu và không thể xác nhận, mục đó cũng sẽ được đánh dấu N/A hoặc đang chờ nghiệm thu và điểm đầy đủ thực tế áp dụng sẽ được báo cáo.
- **Các hạng mục động chưa được xác nhận sẽ được đánh dấu để nghiệm thu và sẽ không được tính vào điểm đã xác nhận.** Các mục động không thể xác nhận bằng cách frame tĩnh trích xuất (chẳng hạn như độ mượt của camera movement, tính liên tục của mây và mặt nước, thị sai động, âm thanh) phải được đánh dấu là đang chờ nghiệm thu và điểm không được bịa đặt hoặc đưa vào điểm đã xác nhận. Điểm được xác nhận chỉ tính các mục có thể xác nhận từ khung tĩnh và phải ghi rõ điểm đầy đủ được xác nhận.
- **Vẻ đẹp hình ảnh không thể bù đắp được lỗi thực thi lệnh cốt lõi.** Ảnh dù đẹp đến đâu nhưng nếu hướng camera movement sai (ví dụ khi yêu cầu đẩy camera về phía trước nhưng vẫn thực hiện zoom), cảnh quay sai (ví dụ yêu cầu cận cảnh nhưng lại thực hiện cảnh quay dài), chủ thể bị lệch hoặc đứt kết nối, phải bị trừ điểm về độ chính xác của hướng dẫn camera movement và tính liên tục của cảnh quay. Điểm cao về diễn đạt tường thuật và cảm xúc không được dùng để che đậy sự thất bại của các hướng dẫn cốt lõi. Kết luận nghiệm thu phải đồng thời ghi lại điểm đã xác nhận, các hạng mục chờ nghiệm thu và baseline đối chứng. Không được chỉ báo một tổng điểm để che đậy sai lệch.
- Kết luận nghiệm thu của thí nghiệm đối chứng chính thức phải phân biệt giữa quan sát thực tế, đánh giá chủ quan và giả thuyết cần kiểm chứng, không bịa đặt dữ liệu. Các thí nghiệm chính thức phải được nộp trong `cases/`, xem Phần 14.

## 11. Hợp tác module

- **Người vẽ chân dung chịu trách nhiệm về tính xác thực và diễn xuất của các nhân vật.** Các đặc điểm trên khuôn mặt, kết cấu vi mô của da, chi tiết mắt, tóc, biểu cảm vi mô, phân loại diễn xuất, máy quay cố định và chuyển động tối thiểu đều phải tuân theo module chân dung.
- **Bậc thầy phong cảnh chịu trách nhiệm về tính chân thực của môi trường và sự thể hiện không gian.** Landforms, vegetation, hydrology, architecture, light, color, spatial hierarchy, and temporal stability are subject to module phong cảnh.
- **Module camera movement chịu trách nhiệm về hệ thống cỡ cảnh, ngôn ngữ camera, storyboard tường thuật và kết nối cảnh quay.** Hệ thống cỡ cảnh, hệ thống camera movement, Decision Engine, tường thuật và bố cục, công cụ storyboard, Continuity Bible, cộng tác âm nhạc và biên tập đều tuân theo module này.
- **Khi sử dụng nhiều module cùng lúc, hãy xác định module chính theo mục tiêu sáng tạo chính của người dùng và làm rõ mức độ ưu tiên giữa camera movement, nhân vật diễn xuất và những thay đổi về môi trường.** Ví dụ: khi nhân vật là chủ thể chính và phong cảnh là hậu cảnh, module chính là chân dung và camera movement phải tuân theo diễn xuất máy quay cố định của nhân vật và các chuyển động tối thiểu. camera movement lớn không được phá hủy độ ổn định của nhân vật; khi phong cảnh là chủ thể chính và các nhân vật chỉ là vật trang trí thì module chính là phong cảnh và camera movement phải tuân theo tính xác thực của môi trường và biểu hiện không gian; khi tường thuật và storyboard là trọng tâm, module chính là module camera movement, còn module chân dung và phong cảnh hỗ trợ. Module chính và mức độ ưu tiên phải được nêu trong kế hoạch.
- **Không ghi đè các quy tắc cốt lõi của module cố định mà không được phép.** Module chân dung V1.1 và module phong cảnh V1.1 đều là các phiên bản tạm thời đóng băng. Nếu không có sự cho phép rõ ràng từ người dùng, các file module cốt lõi của họ có thể không được sửa đổi và phân loại Decision Engine, diễn xuất, phân loại rủi ro vận hành máy quay, tính nhất quán của tỷ lệ khung hình của ảnh tham khảo, hệ thống nghiệm thu hoặc quy tắc kiểm soát chi phí có thể không bị các quy tắc của module này ghi đè. Nếu có xung đột thì nguyên tắc đóng băng module sẽ được áp dụng và ghi rõ trong kế hoạch; khi thực sự cần điều chỉnh, việc sửa đổi phải được thực hiện với sự cho phép rõ ràng của người dùng.
- Hệ thống nghiệm thu của ba module là khác nhau và không được trộn lẫn điểm số: ảnh chân dung dựa trên hệ thống 100 điểm ở Mục 10 của module chân dung, phong cảnh dựa trên hệ thống 100 điểm ở Mục 5 của module phong cảnh và camera movement dựa trên hệ thống 100 điểm ở Mục 10 của module này; nếu chúng xuất hiện cùng lúc thì sẽ được nghiệm thu riêng và ghi riêng.

## 12. Câu lệnh nhanh tiếng Việt

**Câu lệnh chính: khởi động bậc thầy camera movement**

- Khi người dùng nói "khởi động bậc thầy camera movement", module camera movement Cinematic Camera & Storyboard Engine V1.0 sẽ tự động được gọi.
- Sau khi kích hoạt, đọc `references/cinematic-camera-storyboard.md` trước, sau đó thực thi theo Mục 4 Camera Decision Engine của module này. Đừng bỏ qua file module và viết prompt trực tiếp.
- giao tiếp bằng tiếng Việt được sử dụng theo mặc định để xuất ra các prompt tiếng Anh chuyên nghiệp có thể thực thi được. Kế hoạch storyboard được viết bằng tiếng Việt và prompt video độc lập bằng tiếng Anh được viết bằng tiếng Anh.
- Sau khi kích hoạt, hãy sử dụng tiếng Việt để hiểu nhu cầu sáng tạo của người dùng: mục tiêu sáng tạo và chủ đề câu chuyện, một cảnh quay đơn hay nhiều cảnh quay, chủ thể chính và trọng tâm hình ảnh, cảm xúc cần thể hiện, cỡ cảnh và góc quay thích hợp, camera movement chính, mức độ rủi ro của camera, text-to-video hoặc image-to-video, liệu ảnh tham khảo có nhất quán với khung hình hay không, thời lượng quay và khả năng thực thi, tiêu chí nghiệm thu và lộ trình thay thế. Thông tin không do người dùng cung cấp sẽ được đánh giá dựa trên ngữ cảnh trước tiên. Chỉ những thông tin quan trọng ảnh hưởng đến kết quả tạo mới được yêu cầu người dùng. Đừng đoán và tạo ra nó trực tiếp.
- Video không được tạo và hạn mức tạo video không được sử dụng nếu không có xác nhận rõ ràng từ người dùng. Bản thân câu lệnh không tạo ra ủy quyền, nó chỉ gọi module và bắt đầu hiểu các yêu cầu.

**Kích hoạt ngôn ngữ tự nhiên (tương đương với câu lệnh chính):**

Câu lệnh sau cũng tự động gọi module camera movement mà không cần người dùng phải nói câu lệnh chính trước:

- Giúp tôi thiết kế camera movement điện ảnh
- Giúp tôi tạo storyboard phim
- Giúp mình dàn dựng video phim 30 giây
- Giúp tôi thiết kế sơ đồ kết nối cho nhiều cảnh quay
- Các cách diễn đạt ngôn ngữ tự nhiên khác có cùng ý nghĩa chỉ rõ camera movement ở chuẩn điện ảnh, storyboard phim hoặc kết nối nhiều cảnh quay

Phán quyết kích hoạt dựa trên ý định của người dùng chứ không phải câu lệnh chính có được nói nguyên văn hay không. Khi ý định không rõ ràng, trước tiên hãy sử dụng một câu để xác nhận với người dùng xem bạn muốn thực hiện camera movement phim hay storyboard, sau đó tham gia quy trình module. Không tự ý gọi module camera movement để thực hiện các tác vụ khác khi chưa được phép.

## 13. Quản lý phiên bản và bảo mật

- Sao lưu các file liên quan trước khi sửa đổi và đặt bản sao lưu ngoài phạm vi skill tự động khám phá. Bản sao lưu của quá trình phát triển V1.4-dev này có thể được tìm thấy tại `(local backup, not included in this release)`, chứa các phiên bản V1.3-dev `SKILL.md`, `CHANGELOG.md`, `INSTALL-NOTES.md`, `references/cinematic-landscape.md`, `references/prompt-template.md`, `references/ultra-realistic-portrait.md`, cũng như các file case gốc của EXP-001, EXP-002 và EXP-002 chân dung. Phương pháp khôi phục: ghi đè file tương ứng bằng file trong thư mục sao lưu và xóa `references/cinematic-camera-storyboard.md` mới được thêm vào; file trường hợp sẽ chỉ được lưu trong thư mục sao lưu và các bản ghi thử nghiệm được lưu trữ trong `cases/` sẽ không bị ghi đè trong quá trình khôi phục.
- Cập nhật `SKILL.md`, `CHANGELOG.md`, `INSTALL-NOTES.md` và các mẫu prompt cần thiết. Bản cập nhật này có sẵn trong `CHANGELOG.md` V1.4-dev.
- Phiên bản skill chính được nâng cấp lên V1.4-dev. module phong cảnh giữ V1.1 đóng băng, module chân dung giữ V1.1 đóng băng, module này là V1.0.
- Bảo quản tất cả các thí nghiệm lịch sử và tài liệu gốc. Không ghi đè, xóa hoặc thay thế ảnh tham khảo gốc, file video gốc và file đã bàn giao do người dùng cung cấp; khi cần phiên bản mới phải lưu thành file mới. Khi crop trước ảnh tham khảo, một file mới cũng được lưu và ảnh tham khảo gốc không được ghi đè.
- **Module này chưa được xác minh chính thức trong thực chiến và không được phép đưa ra kết luận thử nghiệm bịa đặt.** Tất cả các quy tắc trong module này là các chiến lược sáng tạo và đề xuất kỹ thuật sơ bộ và không được thể hiện dưới dạng kết luận về hiệu năng mô hình đã được xác minh. Các thí nghiệm chính thức phải được nộp trong `cases/`, xem Phần 14.
- Tuân thủ SKILL.md Operating Rules về an toàn và chi phí: Điều 2 không tạo hoặc tiêu tốn hạn mức nếu không có xác nhận rõ ràng của người dùng; Điều 10 không tự động tái tạo; Điều 11 không ghi đè hoặc xóa tài liệu gốc; Điều 12. Ưu tiên đánh giá lại lộ trình kỹ thuật khi cùng một vấn đề chưa được cải thiện trong hai lần thử nghiệm liên tiếp.
- Sự phát triển này là sự phát triển văn bản thuần túy, không có hình ảnh hoặc video nào được tạo ra, không tiêu tốn hạn mức, không cài đặt tập lệnh hoặc phần phụ thuộc và không có dịch vụ bên ngoài nào được gọi. Dừng ngay khi gặp cảnh báo an toàn.

## 14. Trải nghiệm thực nghiệm

- Module này mới dành cho V1.0 và chưa hoàn thành thử nghiệm chính thức kể từ ngày 2026-12-02. Các thí nghiệm chính thức phải được nộp vào `cases/`, phân biệt giữa quan sát thực tế, đánh giá chủ quan và giả thuyết cần kiểm tra và không tạo nên dữ liệu.
- Các kết luận trong phần này chỉ được lấy từ hồ sơ thí nghiệm đã lưu trữ, không được viết kết luận thực nghiệm chưa được kiểm chứng trước khi thí nghiệm. Các phương pháp phân loại, đánh giá và chấp nhận rủi ro trong Phần 2, 3, 9 và 10 của module này đều là các chiến lược sáng tạo và đề xuất kỹ thuật sơ bộ, chưa được xác minh kết luận về hiệu năng mô hình.
- Trong các thử nghiệm sau này, phải ưu tiên tích lũy kinh nghiệm thông qua các cảnh khác nhau và ảnh tham khảo khung gốc. Trải nghiệm phải được lưu trữ trước khi có thể sử dụng làm cơ sở cho việc nâng cấp. Việc kiểm soát camera movement chính xác vẫn chưa được nghiệm thu trong thực chiến. Xem Phần 12 và 8 của module phong cảnh. Kết luận này cũng áp dụng cho module này. Không nên viết các kết luận như "Module này đã xác minh camera movement chính xác" trong module này.
- Đối với thí nghiệm chính thức đầu tiên của module này, điểm xác nhận, các hạng mục chờ nghiệm thu và baseline đối chứng phải được ghi đồng thời vào hồ sơ case và phải báo cáo toàn bộ điểm thực tế áp dụng theo quy định tại Mục 10. Không được chỉ báo một tổng điểm để che đậy sai lệch.
