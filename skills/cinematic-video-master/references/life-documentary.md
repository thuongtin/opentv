# Life Documentary Engine - Bậc thầy tài liệu đời sống (V1.0)

> Tên module: Life Documentary Engine, tên tiếng Việt: Bậc thầy tài liệu đời sống, Version: V1.0.
> Skill liên kết: cinematic-video-master V2.4.
> Trạng thái: **V1.0 đã vượt qua xác minh thực chiến sơ bộ (EXP-LIFE-006, 2026-12-03, điểm chủ quan của người dùng 95/100), hiện tại nó không bị đóng băng và không khẳng định rằng tất cả các khả năng đã được ổn định.** Bốn thử nghiệm trước của module này (Quay đường phố từ góc nhìn người yêu, Cửa hàng ăn sáng EXP-LIFE-003, Cuộc đi dạo của cha con EXP-LIFE-004, Ký ức tuổi thơ EXP-LIFE-005 năm 1998) đều được thực hiện bằng Bậc thầy chân dung V1.4 trước khi phát triển module, xem Phần 11; chúng là nguồn kinh nghiệm cho module này, **không** là nguồn xác minh chính thức của module này. EXP-LIFE-006 (Mối tình đầu trong đêm mưa) là triển khai chính thức đầu tiên của module này sau khi phát triển, xem Phần 15.
> Mối quan hệ kế thừa: Khả năng diễn xuất tự nhiên kế thừa từ Bậc thầy chân dung V1.5 (Level 2 Natural Performance được ưu tiên), khả năng quay tài liệu và camera movement kế thừa từ Bậc thầy camera movement V1.0 và khả năng thể hiện môi trường có thể được gọi là Bậc thầy phong cảnh V1.1 làm trợ lý. Module này không trùng lặp các khả năng nêu trên và không sửa đổi các quy tắc cốt lõi của các module nêu trên. Điểm mới trong V2.4: Khả năng tính chân thực cảm xúc và kiểm tra tính đầy đủ của prompt của Bậc thầy chân dung V1.5 được kế thừa thông qua cơ chế thực thi chung, xem Phần 16; logic cốt lõi của module này vẫn không thay đổi.

## §1 Khái niệm sáng tạo cốt lõi

Làm cho mọi khung hình trông giống như đời thực.

Tính xác thực của cuộc sống đến từ hành vi tự nhiên, chi tiết môi trường, tương tác vật lý, quay tài liệu và cảm xúc thực, **không** khuyết điểm trên da, chất lượng hình ảnh kém hoặc sự không hoàn hảo có chủ ý. Không có xung đột giữa chủ nghĩa hiện thực và vẻ đẹp: Tài liệu đời sống mặc định là Clean Skin và làn da của tất cả các nhân vật đều sạch sẽ, thanh tú và tự nhiên; hơi thở của cuộc sống đến từ hành vi và môi trường, thay vì thêm những khuyết điểm vào khung hình.

Đối tượng sáng tạo của module này là những khoảnh khắc đời thực của những con người bình thường. Nó không quay quảng cáo thương mại, phim bom tấn hay MV giật gân. Cảm xúc đến từ chính sự tương tác thực sự, thay vì dựa vào những màn trình diễn hay nhạc phim cường điệu để rơi nước mắt.

## §2 Sáu chế độ sáng tạo

Chọn chế độ dựa trên mục tiêu sáng tạo chính của người dùng. Các video ngắn ưu tiên sử dụng **sự kiện cốt lõi trong đời** để tránh chồng chéo các hành động phức tạp.

| Mẫu | Ví dụ kích hoạt | Sự kiện cốt lõi | Phương thức quay | Rủi ro chính |
|---|---|---|---|---|
| Góc nhìn người yêu | Bạn trai quay first-person nụ cười của bạn gái khi nhìn lại; kỷ niệm tình yêu | quay first-person, tương tác tự nhiên và thân mật | first-person điện thoại di động POV, handheld tracking shot | diễn xuất có nguy cơ kết hợp với camera movement; tính nhất quán về danh tính (không có ảnh tham khảo) |
| Hơi thở đời thường | Mở nồi hấp cho bữa sáng; Mua rau ở chợ; Cuộc sống đường phố | Cuộc sống đời thường của người dân, ẩm thực và chi tiết đường phố | Quay nhanh bằng điện thoại, cầm tay ở cự ly gần | Các tương tác vật lý như hơi nước và kết cấu thực phẩm; tính nhất quán của nhiều nhân vật |
| Ấm áp gia đình | Cha và con gái đi dạo; ông bà và cháu làm bánh bao; khoảnh khắc trưởng thành của gia đình | Sự tương tác, đồng hành và tình cảm giữa cha mẹ và con cái | Mẹ cầm điện thoại nghiêng về phía sau tracking shot | Tiếp xúc tay giữa hai/nhiều người; Tỷ lệ chiều cao; Đặc điểm độ tuổi |
| Ký ức thời đại | Những bi ve nảy trong sân năm 1998; ký ức tuổi thơ; phục hồi thời đại | Ký ức tuổi thơ, cảnh đời một thời | Góc nhìn máy quay gia đình của cha/mẹ, lia máy quan sát | Tính nhất quán của thời đại (pha trộn các đồ vật hiện đại); xử lý chất liệu hình ảnh thời đại quá tay |
| Hàng ngày Vlog | Ghi lại ở nhà, đi dạo, du lịch | Những mảnh ghép đời thường | Quay nhanh bằng điện thoại di động, rung tay nhẹ | Những cảnh đơn giản thiếu các sự kiện cốt lõi; bố cục quá ngẫu nhiên |
| Câu chuyện nhân vật | Người đưa thư phân loại vào sáng sớm; hành vi nghề nghiệp của người bình thường | sự kiện đời sống, ứng xử nghề nghiệp, truyện tài liệu | phim tài liệu quan sát, tracking shot | tính xác thực của hành động nghề nghiệp; nguyên nhân và kết quả của sự việc không rõ ràng |

Việc lựa chọn chế độ dựa trên ý định của người dùng chứ không phải việc tên chế độ có được đọc nguyên văn hay không. Khi ý định không rõ ràng, hãy xác nhận chế độ với người dùng bằng một câu trước khi bắt đầu quá trình. Sáu chế độ này có chung các khả năng chung của Phần 3–10 và chỉ khác nhau ở các sự kiện cốt lõi, phương thức quay và các rủi ro chính.

## §3 Life Decision Engine (ra quyết định sự kiện trong đời)

Sau khi kích hoạt, trước tiên hãy đọc file module này, sau đó đưa ra quyết định theo thứ tự sau. Đừng bỏ qua việc viết trực tiếp các prompt:

1. **Xác định các nhân vật chính**: số người, tuổi tác, mối quan hệ, trang phục; nếu có nhiều nhân vật thì làm rõ nhân vật chính và vai phụ.
2. **Xác định hành vi cốt lõi**: một sự kiện cốt lõi trong cuộc sống (chẳng hạn như mở nồi hấp, nắm tay nhau đi dạo, ném bi ve); hành vi phải cụ thể, có thể thực thi được và có thể hoàn thành hoặc trình bày trong vòng 10 giây.
3. **Xác định bối cảnh môi trường**: vùng, tuổi, mùa, thời gian, địa điểm, nghề nghiệp; bổ sung các chi tiết hợp lý theo Mục 5.
4. **Xác định mục tiêu cảm xúc**: ấm áp, thân mật, hoài niệm, thư giãn, v.v.; cảm xúc đến từ những tương tác thực tế chứ không phải cường điệu diễn xuất.
5. **Đánh giá mối quan hệ nhân quả của các sự kiện**: Nguyên nhân và kết quả của hành vi có rõ ràng hay không (chẳng hạn như mở nồi hấp → hơi nước bốc lên → bánh bao lộ ra; nắm tay → ngẩng đầu → nhìn nhau và mỉm cười); nếu nguyên nhân và kết quả không rõ ràng, trước tiên hãy hoàn thành nó và sau đó viết các prompt.
6. **Chọn lộ trình kỹ thuật**: text-to-video hoặc image-to-video. Khi không có ảnh tham khảo thì mặc định là text-to-video; khi yêu cầu tính nhất quán nhân vật cao (nhiều phiên bản của cùng một nhân vật, cận cảnh), trước tiên nên tạo character master cho nhân vật trước khi tiếp tục image-to-video; khi người dùng yêu cầu rõ ràng text-to-video, hãy tôn trọng lựa chọn của người dùng.
7. **Chọn chế độ quay và khung hình**: Theo mục 6 và 7, mặc định là 9:16 khi quay bằng điện thoại di động và 4:3 cho video gia đình vào những năm 1990; khi người dùng chỉ định rõ ràng khung thì lựa chọn của người dùng sẽ được ưu tiên.

Các thông số mặc định hàng ngày được tự động bổ sung: thời lượng 10 giây, tỷ lệ khung hình 9:16 (ngoại trừ hình ảnh thời đại), tất cả nhân vật Clean Skin, ánh sáng tự nhiên chân thực, âm thanh môi trường nguyên bản, không có nhạc nền; chỉ yêu cầu những thông tin quan trọng ảnh hưởng đáng kể đến kết quả sáng tạo và không thể suy luận một cách hợp lý, đồng thời không yêu cầu nhiều lần những thông tin đã được cung cấp.

## §4 Hành vi tự nhiên và tương tác vật lý

Kế thừa khả năng diễn xuất tự nhiên của Bậc thầy chân dung V1.5 (ưu tiên Level 2 Natural Performance), không trùng lặp về mặt xây dựng. Tài liệu đời sống tập trung vào các tương tác sau và mỗi mục đều được kiểm tra trong quá trình nghiệm thu:

- **Dáng đi của nhân vật**: Đi, nhảy, ngồi xổm, chạy phải phù hợp với độ tuổi và thể trạng; dáng đi của trẻ 3 tuổi khác với dáng đi của người lớn và không được trộn lẫn.
- **Tương tác nhiều người**: nắm tay, ôm, đi cạnh nhau, ngắm nhìn; tương tác phải thoải mái, tự nhiên và không cố ý diễn xuất.
- **Tương tác bằng tay**: Nắm tay, mở nồi hấp, nảy bi ve, làm bánh bao, phân loại gói hàng; Cấu trúc ngón tay, điểm tiếp xúc và lực tiếp xúc phải tự nhiên, tập trung vào việc kiểm tra nhiều ngón tay, xuyên vật thể và độ bám dính.
- **Mối quan hệ giữa con người và đồ vật**: Sự tiếp xúc giữa con người và nồi hơi, xe đạp, chậu rửa và dụng cụ phải tuân theo quy luật vật lý; các vật thể không được xuất hiện hoặc biến mất từ hư không.
- **Thực phẩm**: Bánh hấp và bữa ăn phải có kết cấu thực phẩm thật, không phát sáng hoặc bị bị nhựa hóa; hơi nước, dòng nước và khói phải bốc lên, lan rộng và tiêu tan theo vật lý tự nhiên và không được đứng yên, đóng băng hoặc sáng bóng.
- **diễn xuất và camera movement được xác định độc lập**: nhân vật cấp độ diễn xuất và camera movement được xác định riêng biệt; handheld là một lựa chọn quay chứ không phải là một yêu cầu diễn xuất; máy quay cố định không phải là yêu cầu mặc định đối với tài liệu đời sống.

Rủi ro đã biết (xem Phần 11): Tiếp xúc bằng tay là điểm hư hỏng phổ biến nhất; hơi nước có thể dễ dàng quá mỏng, quá dày hoặc đứng yên; cảnh nhiều nhân vật có rủi ro nhất quán cao hơn so với cảnh quay cận cảnh một người.

## §5 Tính xác thực về môi trường

Thêm các chi tiết hợp lý dựa trên khu vực, độ tuổi, mùa, thời gian, nghề nghiệp và hoàn cảnh sống. Có ba cấp độ chi tiết phải được phân biệt trong kế hoạch:

- **Sự kiện lịch sử**: Thông tin đã được xác minh (như tòa nhà gạch đỏ, cửa sổ khung gỗ, xe đạp 28 in, chậu rửa tráng men, quạt mo cau của khu dân cư ở miền bắc Trung Quốc năm 1998) có thể được viết trực tiếp vào prompt.
- **Suy luận hợp lý**: Những chi tiết phù hợp với lẽ thường thời đại và khu vực nhưng chưa được xác minh từng mục (như bảng giá, quần áo đang phơi, bảng thông báo) có thể viết được nhưng không thể khẳng định là khôi phục chính xác.
- **Tái tạo nghệ thuật**: Những hư cấu hợp lý phục vụ tâm trạng và bố cục (chẳng hạn như màu sắc quần áo của nhân vật, đồ trang trí cửa hàng cụ thể) phải được đánh dấu là tái hiện nghệ thuật trong kế hoạch.

**Chưa được xác minh và không yêu cầu khôi phục chính xác lịch sử thực sự.** Cảnh thời đại phải được kiểm tra tính nhất quán của thời đại: điện thoại thông minh, ô tô hiện đại, xe đạp dùng chung hiện đại, màn hình điện tử LED, quần áo hiện đại, tòa nhà hiện đại và các vật dụng khác rõ ràng không phù hợp với bối cảnh của thời đại sẽ không xuất hiện; kết quả kiểm tra được ghi vào biên bản nghiệm thu.

## §6 Quay tài liệu

Nó hỗ trợ quay bằng điện thoại di động, first-person POV, video gia đình, phim tài liệu quan sát và các phương thức quay khác, kế thừa các khả năng của Bậc thầy camera movement V1.0. Chọn theo mục tiêu sáng tạo:

- **máy quay cố định**: ghi hình quan sát, cảnh đời sống tĩnh; rủi ro thấp.
- **Handheld tự nhiên**: Quay nhanh bằng điện thoại, tracking shot; rung lắc nhẹ, thay đổi độ phơi sáng tự nhiên và bố cục không hoàn hảo đều có thể chấp nhận được; rủi ro trung bình.
- **tracking shot**: Nhân vật đang đi bộ hoặc tản bộ; chủ thể phải được giữ trong khung hình và nhịp bước phải phối hợp với tốc độ camera; rủi ro trung bình.
- **Pan quan sát**: Lia máy chậm từ nhóm nhân vật này sang nhóm nhân vật khác (ví dụ từ đứa trẻ sang cụ ông đang ngồi hóng mát); lý do của việc lia máy phải được nêu rõ. Việc chủ thể ban đầu ra khỏi khung sau khi lia máy phải được ghi trong kế hoạch, không được để đến khi xem thành phẩm mới phát hiện.

Được phép thay đổi độ phơi sáng hợp lý, rung tay nhẹ và bố cục không hoàn hảo, **nhưng không chủ động tạo ra các khiếm khuyết nghiêm trọng về chất lượng hình ảnh**: hiện tượng mờ nghiêm trọng, ố vàng quá mức, nhiều vết xước và chất lượng hình ảnh thấp không được thêm vào theo mặc định; mọi quá trình xử lý kết cấu phải được người dùng yêu cầu rõ ràng hoặc được thực hiện theo các quy tắc tạo ảnh theo độ tuổi trong Phần 7.

## §7 Hình ảnh thời đại

Chọn khung hình, màu sắc và kết cấu hình ảnh theo thời đại và thiết bị quay. Phân biệt bốn loại, **không được phép trộn lẫn**:

- **Video băng analog** (chẳng hạn như máy ghi video gia đình vào những năm 1990): ưu tiên định dạng 4:3, chất liệu video analog ở mức vừa phải - nhiễu băng video analog nhẹ, chi tiết nhẹ nhàng hơn một chút và phản hồi màu tự nhiên của máy quay gia đình; **không phải** hiệu ứng phim nhựa; không dùng ngôn ngữ film như film grain, vết xước và vignette.
- **Video kỹ thuật số**: Chọn khung và màu sắc theo độ tuổi của thiết bị, với họa tiết hạn chế.
- **Phim nhựa**: Chỉ được sử dụng khi người dùng yêu cầu rõ ràng cảm giác điện ảnh. Các hạt và vết trầy xước phải được người dùng yêu cầu rõ ràng.
- **Quay bằng điện thoại di động hiện đại**: Khung hình dọc 9:16, độ phơi sáng tự nhiên, kết cấu điện thoại di động chân thực, không cố ý lỗi thời.

**Không được mặc định mọi cảnh hoài cổ đều ố vàng, trầy xước, có film grain hoặc chất lượng thấp.** Nỗi nhớ đến từ chính khung cảnh và hành động chứ không phải bộ lọc. Vào những năm 1990, video gia đình có thể ưu tiên 4:3 và chất liệu video analog ở mức vừa phải; liệu mô hình có hỗ trợ tỷ lệ 4:3 hay không sẽ tùy thuộc vào độ phân giải đo được của file được tạo thực tế. Nếu được hỗ trợ, nó sẽ được ghi nhận là một trường hợp thành công duy nhất và sẽ không được mô tả là khả năng ổn định.

## §8 Âm thanh môi trường nguyên bản

Thiết kế âm thanh môi trường tự nhiên, tiếng bước chân, âm thanh cuộc trò chuyện và âm thanh đồ vật theo khung cảnh: tiếng cười của trẻ em, tiếng va chạm của bi ve, tiếng ve sầu, hơi nước, tiếng va chạm của bộ đồ ăn, âm thanh môi trường đường phố, lá cây, v.v. Life Documentary **không thêm nhạc nền theo mặc định**, trừ khi người dùng yêu cầu rõ ràng.

**Khi khả năng âm thanh của mô hình chưa được xác minh, nó phải được nêu rõ và sẽ không có đảm bảo nào về việc tạo ra nó.** Ba mục được phân biệt trong quá trình nghiệm thu: âm thanh có tồn tại hay không, nội dung âm thanh có khớp với cảnh hay không và có nhạc nền hay không. Âm thanh không thể được xác nhận bằng cách trích xuất frame và phải được gửi cho người dùng để xác minh lần cuối.

## §9 Thẩm mỹ chất da độc quyền

Tất cả nhân vật được mặc định là **Clean Skin**, phù hợp với sở thích thẩm mỹ lâu dài của người dùng.

- **Đề xuất chủ động hoặc tự động chuyển đổi Natural Skin** bị cấm trừ khi người dùng yêu cầu rõ ràng. Natural Skin đã bị người dùng từ chối rõ ràng trong thử nghiệm quay đường phố (xem Phần 11) và sẽ không được khuyến nghị tích cực nữa.
- Da mịn màng, sạch sẽ, tinh tế và mềm mại, tông da tự nhiên, đều màu, giữ lại chất da thật vô cùng tinh tế.
- Không tích cực gây mụn, thâm mụn, vết nám, lỗ chân lông to và mẩn đỏ.
- Giữ được nét mặt tự nhiên phù hợp với lứa tuổi: làn da trẻ em mỏng manh không có nếp nhăn, người trung niên và người cao tuổi giữ được nét tự nhiên như nếp nhăn, tóc bạc; **Không trẻ hóa một cách vô lý các nhân vật trung niên và cao tuổi**. Sai lệch về độ tuổi (chẳng hạn như yêu cầu khoảng 50 tuổi và tạo ra kết quả trông giống như 60 tuổi) phải được ghi lại một cách trung thực trong quá trình nghiệm thu và để người dùng tự đánh giá.
- Tránh texture da nhựa, hiệu ứng tượng sáp và làm mịn da quá mức.
- Ảnh tham khảo của người thật tiếp tục tuân thủ các quy tắc bảo vệ danh tính: các đặc điểm nhận dạng của ảnh tham khảo (tàn nhang, nốt ruồi, vết sẹo, vết bớt, màu da) không được thay đổi hoặc xóa nếu không có sự cho phép rõ ràng của người dùng; ảnh tham khảo sẽ không bị đánh giá trực tiếp là không đủ tiêu chuẩn vì các đặc điểm ban đầu không đáp ứng được tính thẩm mỹ Clean Skin.

Mô tả chất da Clean Skin (do người dùng cung cấp, tùy thuộc vào phiên bản cuối cùng của người dùng):
`Naturally beautiful, clear, smooth and refined skin, even natural skin tone, soft healthy luminosity, extremely subtle realistic skin microtexture, naturally flattering complexion without visible blemishes, acne marks or prominent pores. Authentic human skin, without artificial beauty filters, plastic texture or excessive smoothing.`

## §10 Hiệu quả của prompt

- Ưu tiên sử dụng ngôn ngữ đạo diễn tích cực, tự nhiên, cụ thể; đề xuất ngôn ngữ cuộc sống của đạo diễn phim tài liệu: `Natural, relaxed and emotionally believable performance, subtle organic facial expressions, expressive eyes, spontaneous micro-expressions, anatomically natural facial movement, authentic human presence, authentic everyday smartphone footage.` (cảnh quay bằng điện thoại di động) hoặc `authentic everyday home video footage.` (cảnh quay video tại nhà).
- **Chỉ giữ lại những từ hạn chế liên quan trực tiếp đến cảnh hiện tại**. Đừng máy móc dồn tất cả các quy tắc của module vào việc tạo ra các prompt mỗi lần. Các từ hạn chế được lựa chọn theo cảnh: cảnh thời đại cộng với các hạn chế nhất quán thời đại (điện thoại thông minh, ô tô hiện đại, xe đạp dùng chung, màn hình LED); cảnh cận cảnh bàn tay cộng với hạn chế về cấu trúc bàn tay (nhiều ngón tay, xuyên vật thể, bám dính); các cảnh khác không trùng lặp.
- Báo cáo phức tạp là không bắt buộc; đối với các tác vụ sáng tạo thông thường, chỉ cần xuất ra một kế hoạch ngắn gọn: chế độ, sự kiện cốt lõi, lộ trình kỹ thuật, phương thức quay, khung hình, chất da, prompt rủi ro và các prompt có thể thực thi được.
- Phân biệt giữa sáng tạo hằng ngày và thử nghiệm chuyên nghiệp: Sáng tạo hằng ngày là mặc định (kế hoạch ngắn gọn, prompt thực thi, kiểm tra frame cần thiết và nghiệm thu hạng mục then chốt, không có báo cáo 100 điểm đầy đủ, không lưu trữ bắt buộc); khi người dùng đề xuất rõ ràng một thử nghiệm chuyên nghiệp, nghiệm thu đầy đủ, kiểm soát biến, phân tích khung, ghi và lưu trữ thử nghiệm sẽ được thực hiện. Cả hai workflow đều không được làm giảm các điểm chất lượng cốt lõi.

## §11 Tích lũy kinh nghiệm thực nghiệm

Bốn thử nghiệm sau đây đã được thực hiện với Bậc thầy chân dung V1.4 trước khi phát triển module và là nguồn kinh nghiệm cho module này. Phân biệt giữa **xác minh thực chiến** (xác nhận frame trích xuất), **đánh giá chủ quan** (trải nghiệm trên màn hình) và **các vấn đề chưa được xác minh** (yêu cầu xác minh người dùng cuối cùng hoặc chưa được kiểm tra).

### Góc nhìn người yêu: quay đường phố (2026-12-03)

- Nhiệm vụ: Cô gái Trung Quốc 24 tuổi, áo phông trắng, quần jean xanh nhạt, trên con phố bình thường vào buổi tối mùa hè, bạn trai first-person điện thoại di động POV, cô gái nhìn lại và mỉm cười tự nhiên; thực tế cuộc sống được ưu tiên.
- Phiên bản Natural Skin: file media (không có trong bản phát hành này), 720×1280, 24fps, 10,00s, MD5 `[hash removed]`. Xác minh thực chiến: đạt cung diễn xuất (lưng → xoay → cười), Natural Skin lỗ chân lông lộ rõ, hơi đỏ, không có texture da nhựa; đường phố cực kỳ chân thực. **Người dùng đã từ chối rõ ràng Natural Skin, điều này không phù hợp với thẩm mỹ cá nhân của người dùng** và yêu cầu chuyển sang Clean Skin. Đây là nguồn trực tiếp của tùy chọn dài hạn Clean Skin: từ nay trở đi, tất cả tác phẩm chân dung sẽ mặc định là Clean Skin và chủ động đề xuất hoặc tự động chuyển sang Natural Skin đều bị cấm.
- Phiên bản Clean Skin: file media (không có trong bản phát hành này), 720×1280, 24fps, 10,00s, MD5 `[hash removed]`. Xác minh thực chiến: đạt được Clean Skin (sạch, mịn, tinh tế, đều, không có khuyết điểm nhìn thấy được, không có texture da nhựa), đạt được vòng cung diễn xuất, thời gian nhắm mắt 9,5 giây ở cuối là bản thân mắt nheo lại khi cười lớn chứ không phải lỗi nhắm mắt liên tục.
- Bài học quan trọng: **Hai phiên bản là những người phụ nữ khác nhau** (khuôn mặt khác nhau, đường phố khác nhau). text-to-video Khi không có ảnh tham khảo, tính nhất quán bị giới hạn ở một video đơn; nhiều phiên bản của cùng một nhân vật trước tiên phải tạo một nhân vật chính trước khi tiếp tục image-to-video. **Sự cố gửi file trùng lặp**: Người dùng liên tục gửi cùng một thông báo xác nhận hai lần và trợ lý không tạo lại thông báo đó. Video đã tạo được giao lại và bị đánh dấu là trùng lặp; cùng một xác nhận sẽ không được coi là ủy quyền tạo mới.

### EXP-LIFE-003: Quán ăn sáng (2026-12-03)

- Nhiệm vụ: Vào lúc 7 giờ sáng mùa hè, tại một quán ăn sáng truyền thống trong một khu dân cư cũ, bà chủ khoảng 50 tuổi mở một chiếc nồi hấp bằng tre, hơi nóng bốc lên để lộ ra những chiếc bánh tươi; chờ đợi khách hàng và người đi xe đạp thỉnh thoảng; quay cận cảnh cầm tay bằng điện thoại ở cự ly gần.
- Video thành phẩm: file media (không có trong bản phát hành này), 720×1280, 24fps, 10.00s, MD5 `[hash removed]`.
- Xác minh thực chiến: Tay và nồi hấp tiếp xúc tự nhiên; hơi nước bốc lên và lan truyền theo quy luật vật lý tự nhiên; hình dạng bánh mì và kết cấu thực phẩm giống như thật; khách hàng nền và người qua đường là tự nhiên; không khí cuộc sống đường phố Trung Quốc rất sôi động; kết cấu của điện thoại di động đã đạt được.
- **Độ lệch tuổi**: Bà chủ trông già hơn "khoảng 50 tuổi", giống 60 tuổi hơn (tóc bạc, nếp nhăn); trên mặt có những đốm đen nhỏ giống như vết đồi mồi, điều này là hợp lý theo tiêu chí "bảo tồn các đặc điểm tự nhiên trên khuôn mặt phù hợp với độ tuổi", nhưng không hoàn toàn sạch theo tiêu chuẩn nghiêm ngặt Clean Skin "sạch và không tì vết". Cả hai điểm đều đã được báo cáo trung thực và tùy theo đánh giá của người dùng. Bài học: Sự thiên vị về tuổi tác là rủi ro thường gặp trong tài liệu đời sống và Việc nghiệm thu phải được ghi lại rõ ràng.
- **Hạn chế khi tạo chữ trong hình**: Một số văn bản trên bảng hiệu bị crop (chữ trên biểu ngữ lớn màu đỏ bị méo và lặp đi lặp lại, một số bảng giá bị crop). Đây là vấn đề phổ biến khi AI tạo chữ trong hình và Việc nghiệm thu phải ở các cột riêng biệt.
- Các mục chưa được xác minh: Độ mượt mà và tự nhiên khi handheld, âm thanh gốc (cuộc trò chuyện của khách hàng, âm thanh môi trường đường phố, âm thanh va chạm giữa bát đĩa, không có nhạc nền) phải được người dùng xác minh cuối cùng; phán quyết của người dùng vẫn chưa được đưa ra.

### EXP-LIFE-004: Hai cha con đi dạo (2026-12-03)

- Nhiệm vụ: Vào một buổi tối mùa hè, một người cha người Trung Quốc 35 tuổi nắm tay cô con gái 3 tuổi đi dạo trong một khu dân cư bình thường; cô con gái nhảy cẫng lên trong bộ váy màu vàng nhạt, ngước nhìn bố cúi đầu mỉm cười tự nhiên; người mẹ dùng điện thoại quay bất chợt từ phía sau.
- Video thành phẩm: file media (không có trong bản phát hành này), 720×1280, 24fps, 10,00s, MD5 `[hash removed]`; file bàn giao `EXP-LIFE-004-Family-Walk.mp4` (MD5 nhất quán).
- Xác minh thực chiến: Việc cầm tay liên tục trong suốt quá trình, cấu trúc bàn tay bình thường, không có ngón thừa, không xuyên vật thể, không bị bám dính; chiều cao của con gái cao hơn đầu gối của bố, phù hợp với tỷ lệ thực tế của trẻ 3 tuổi và nam giới trưởng thành; con gái ngẩng đầu lên, người cha cúi đầu mỉm cười, ánh mắt cùng một hướng, đạt được giao tiếp bằng mắt; quần áo và kiểu tóc của cả hai người đều nhất quán trong suốt quá trình; đạt được chất liệu footage đời thường quay bằng điện thoại; Clean Skin đã vượt qua.
- **Vấn đề bàn giao file trùng lặp**: Xác minh nội dung file thực tế trước khi bàn giao (trích xuất frame xác nhận rằng đó là hai cha con đang đi bộ chứ không phải tài liệu thử nghiệm trước đó), sau đó cung cấp lối vào tải xuống; tên file `EXP-LIFE-004-Family-Walk.mp4`, MD5 phù hợp với file được tạo ban đầu.
- Các mục chưa được xác minh: Âm thanh gốc (tiếng cười của trẻ em, tiếng bước chân, tiếng lá cây, âm thanh môi trường cộng đồng, không có nhạc nền) yêu cầu xác minh người dùng cuối cùng; phán quyết của người dùng vẫn chưa được đưa ra.

### EXP-LIFE-005: Ký ức tuổi thơ từ năm 1998 (2026-12-03)

- Nhiệm vụ: Năm 1998, tại một khu dân cư bình thường ở miền bắc Trung Quốc, vào buổi tối mùa hè, những đứa trẻ bảy, tám tuổi tung những bi ve lên; xe đạp 28 in cổ, sàn xi măng, nhà gạch đỏ, cửa sổ khung gỗ, phơi quần áo, chậu rửa tráng men, người già hóng mát, quạt mo cau; góc nhìn của máy ghi hình tại nhà của cha mẹ; mô phỏng chất liệu máy quay video gia đình năm 1998 (không phải hiệu ứng phim nhựa); ưu tiên cho định dạng 4:3.
- Video thành phẩm: file media (không có trong bản phát hành này), **1088×816 (4:3), 24fps, 10,00s**, MD5 `[hash removed]`; file bàn giao `EXP-LIFE-005-Childhood-1998.mp4` (MD5 nhất quán).
- **Trường hợp thành công định dạng 4:3**: Model hỗ trợ lựa chọn ưu tiên 4:3 và độ phân giải đo được là 1088×816. **Thành công đơn lẻ không thể coi là khả năng ổn định**; các thí nghiệm tiếp theo phải tiếp tục ghi lại hỗ trợ khung.
- Xác thực thực tế: đạt tính nhất quán thời đại (nhà gạch đỏ, cửa sổ khung gỗ, xe đạp 28 in, chậu rửa tráng men, quạt mo cau, ghế tre, quần áo thập niên 1990); không có điện thoại thông minh, ô tô hiện đại, xe đạp dùng chung, màn hình LED; cử chỉ bắn bi ve tự nhiên và nhỏ gọn; đạt được kết cấu của máy quay video gia đình (hình ảnh hơi mềm, màu ấm và tối, có tiếng ồn nhẹ, không bị nhòe nghiêm trọng, không bị ố vàng quá mức, không có vết xước nhân tạo); nụ cười của trẻ em là thật và cảm xúc của chúng rất dễ lây lan; Clean Skin đã vượt qua.
- **Quan sát cấu trúc camera**: Camera lia chậm từ trẻ em (0–2 giây) đến cụ ông đang hóng mát (6–9,5 giây). Trò chơi bi ve về cơ bản bắt đầu sau 4 giây. Ở nửa sau, nhân vật chính trở thành một ông già trò chuyện. Với góc máy gia đình của cha/mẹ có thể hiểu là nhiếp ảnh gia tự nhiên chuyển ánh nhìn, nhưng lý do lia máy và việc chủ thể ban đầu ra khỏi khung phải được nêu trong kế hoạch, không được phát hiện sau khi thực tế.
- Vấn đề chưa được xác minh: Tính liên tục của bi ve lăn (không thể xác nhận hoàn toàn chỉ bằng frame tĩnh), âm thanh gốc (tiếng cười của trẻ em, tiếng va chạm của bi ve, tiếng ve sầu, tiếng trò chuyện của cư dân, không có nhạc nền), yêu cầu xác minh người dùng cuối cùng; phán quyết của người dùng vẫn chưa được đưa ra.

### Bài học chung (đặc điểm chung của 4 thí nghiệm)

- **Đừng mô tả một thành công duy nhất là khả năng ổn định**: Tỷ lệ 4:3, vật lý hơi nước và tính liên tục khi cầm tay đều là những thành công duy nhất. Seed không kiểm soát được và không thể được coi là khả năng ổn định kiểu mẫu.
- **Rủi ro tương tác vật lý**: Tiếp xúc bằng tay, hơi nước, bi ve và kết cấu thực phẩm là những khó khăn cốt lõi của tài liệu đời sống. Việc nghiệm thu phải được kiểm tra từng mục một và không thể được thông qua dựa trên ấn tượng tổng thể.
- **Hạn chế khi tạo chữ trong hình**: chữ trong hình như biển hiệu, bảng giá dễ bị crop nên Việc nghiệm thu phải nằm trong một cột duy nhất và không thể bỏ qua.
- **Rủi ro sai lệch độ tuổi**: Cảm nhận về độ tuổi của các nhân vật được tạo có thể sai lệch so với cài đặt. Việc nghiệm thu phải ghi rõ độ tuổi quy định và độ tuổi cảm nhận.
- **Vấn đề gửi file trùng lặp**: Người dùng không được phép tạo lại khi gửi cùng một xác nhận nhiều lần; xác minh nội dung file thực tế trước khi bàn giao (trích xuất frame để xác nhận sự phù hợp với nhiệm vụ này), sau đó cung cấp lối vào tải xuống; video thử nghiệm được đặt tên bằng một số và tên cảnh duy nhất.

## §12 Nghiệm thu chất lượng và an toàn

Kế thừa cơ chế ủy quyền tạo, kiểm soát chi phí và dừng sự cố hiện có (SKILL.md Operating Rules Điều 2, 6, 7, 10, 11, 12):

- **Không được phép tạo video nếu không có xác nhận của người dùng**; Bản thân Câu lệnh nhanh không tạo ra ủy quyền, nó chỉ gọi module và bắt đầu hiểu nhu cầu.
- **Không tự động thử lại**: Sau một lần tạo, dù kết quả có lý tưởng hay không cũng không được phép tự động tái tạo hoặc tiêu tốn hạn mức bổ sung; việc tái tạo phải được người dùng xác nhận rõ ràng.
- **Đánh giá lại lộ trình sau hai lần thất bại liên tiếp cho cùng một vấn đề**: Ưu tiên đánh giá lại lộ trình kỹ thuật và không tạo lại một cách mù quáng; nếu nó vẫn cần được tạo ra sau khi đánh giá lại thì thực tế là nó chưa được cải thiện trong hai lần trước, lộ trình kỹ thuật lần này đã thay đổi và tiêu chí chấp nhận phải được ghi trong kế hoạch và phải được người dùng xác nhận rõ ràng trước khi nó được tạo.
- **Giữ nguyên tài liệu gốc, không xóa hoặc ghi đè**: Không được ghi đè, xóa hoặc thay thế các ảnh tham khảo gốc, file video gốc và file đã giao do người dùng cung cấp; lưu các file mới khi cần một phiên bản mới.
- **Video thử nghiệm được đặt tên bằng số và tên cảnh duy nhất**: định dạng `EXP-LIFE-NNN-<scene-name-english>.mp4` (chẳng hạn như `EXP-LIFE-004-Family-Walk.mp4`); xác minh nội dung file thực tế trước khi bàn giao (trích xuất frame để xác nhận rằng nó phù hợp với nhiệm vụ này), sau đó cung cấp lối vào tải xuống.
- **Chia thành ba loại chấp nhận**: nghiệm thu frame (các mục hiển thị trong khung tĩnh: nhân vật, quần áo, cảnh, chất da, tính nhất quán thời đại, cấu trúc bàn tay), nghiệm thu chuyển động liên tục (các mục không thể xác nhận trong khung: phối hợp nhịp độ, động lực của hơi nước/dòng nước, độ tự nhiên của camera movement, tính liên tục khi bi ve lăn), nghiệm thu âm thanh (không thể xác nhận khung hình: âm thanh môi trường, tiếng cười, tiếng bước chân, sự hiện diện hay vắng mặt của nhạc nền); các mục động và âm thanh phải được đánh dấu để nghiệm thu và gửi cho người dùng để kiểm tra lần cuối và không được chế tạo.
- Các hạng mục nghiệm thu tài liệu đời sống (chọn các hạng mục áp dụng theo nhiệm vụ): Các sự kiện cốt lõi trong cuộc đời có được thiết lập hay không; hành vi tự nhiên và tương tác vật lý (dáng đi, tiếp xúc bằng tay, con người và đồ vật, thức ăn, hơi nước, dòng nước); tính xác thực của môi trường và tính nhất quán của thời đại; kết cấu quay tài liệu (cầm tay, phơi sáng, bố cục); chất liệu hình ảnh thời đại (khung, màu sắc, loại nhiễu); sự hấp dẫn về mặt cảm xúc; tuân thủ thẩm mỹ chất da Clean Skin; liệu có những đồ vật hiện đại rõ ràng hay không (cảnh thời đại); liệu âm thanh gốc có đáp ứng yêu cầu hay không.
- Kết luận nghiệm thu phân biệt giữa xác minh thực chiến, đánh giá chủ quan và vấn đề chưa được xác minh; không bịa điểm; không sử dụng vẻ đẹp trực quan để bù đắp những lỗi thực hiện lệnh cốt lõi.

## §13 Quan hệ gọi với các module khác

- **Lựa chọn module chính**: Khi trọng tâm là các sự kiện trong cuộc sống, cảnh đời thường, sự tương tác trong gia đình và ký ức của thời đại, module chính là bậc thầy về tài liệu đời sống; khi trọng tâm là cận cảnh nhân vật, diễn xuất và chất da, module chính là module chân dung; khi tập trung vào môi trường tự nhiên, địa hình và quay flycam, module chính là module phong cảnh; khi tập trung vào tường thuật nhiều cảnh, lập kế hoạch phân cảnh và thiết kế camera movement, module chính là bậc thầy camera movement.
- **Kế thừa và hỗ trợ**: Trong tác vụ tài liệu đời sống, nhân vật diễn xuất kế thừa Bậc thầy chân dung V1.5 (Level 2 Natural Performance được ưu tiên, Level 1/3 được chọn tùy theo cảnh); quay tài liệu và camera movement kế thừa Bậc thầy camera movement V1.0 (phong cảnh, camera movement, phân loại rủi ro); khả năng thể hiện môi trường có thể gọi Bậc thầy phong cảnh V1.1 là một công cụ hỗ trợ (tái hiện địa điểm thật, ánh sáng tự nhiên, biểu hiện không gian); Tài liệu đời sống nhiều cảnh quay có thể sử dụng công cụ lập kế hoạch storyboard của bậc thầy camera movement, nhưng phải nói rõ rằng một lần tạo duy nhất có thời lượng khoảng 10 giây và việc lập kế hoạch storyboard không được coi là khả năng tạo video dài một lần.
- **Không được phép xung đột trực tiếp với các quy tắc module**: Khi handheld, tracking shot và quay phim quan sát tài liệu đời sống có thể xung đột với máy quay cố định và các chuyển động tối thiểu của module chân dung, thì các quy tắc quay của module chính sẽ được áp dụng và được giải thích trong kế hoạch; theo mặc định, Clean Skin tài liệu đời sống không xung đột với ba chế độ chất da của module chân dung (module chân dung cũng mặc định là Clean Skin, Natural Skin và Luxury Beauty chỉ được sử dụng khi người dùng yêu cầu rõ ràng); chất liệu hình ảnh thời đại của tài liệu đời sống (nhiễu băng analog) không xung đột với module chân dung "film grain không được thêm theo mặc định" (nhiễu băng analog không phải là film grain và phải được người dùng yêu cầu rõ ràng hoặc thực hiện theo quy định về độ tuổi trong Phần 7).
- **Hệ thống nghiệm thu**: Tài liệu đời sống được nghiệm thu theo Mục 12 của module này (ba loại: trích xuất frame/động/âm thanh) và không trộn lẫn hệ thống 100 điểm cho ảnh chân dung, phong cảnh và camera movement; khi có nhiều module tham gia cùng lúc thì được chấp nhận và ghi riêng; Tiêu chuẩn nghiệm thu của module chân dung có thể được trích dẫn cho các phần chân dung diễn xuất và chất da, nhưng hệ thống 100 điểm cho ảnh chân dung không được áp dụng trực tiếp cho toàn bộ video tài liệu cuộc đời.
- **Các quy tắc cốt lõi của module bị đóng băng sẽ không được sửa đổi nếu không có sự cho phép rõ ràng từ người dùng**: Portrait V1.5 hiện không bị đóng băng và đang chờ xác minh thực chiến; phong cảnh V1.1 có sẵn theo từng giai đoạn và tạm thời bị đóng băng; module camera movement V1.0 vẫn chưa được kiểm chứng chính thức trong thực chiến. Việc giải phóng phải được người dùng cho phép rõ ràng và các nâng cấp có mục tiêu sẽ chỉ được xem xét khi phát sinh các vấn đề rõ ràng và đáng cải thiện; trong tương lai, việc sáng tạo thực tế sẽ là trọng tâm chính.

## §14 Tình trạng và vấn đề cần xác minh

- V1.0 đã vượt qua quá trình xác minh thực chiến sơ bộ (EXP-LIFE-006, 2026-12-03). Hiện tại nó không bị đóng băng và không khẳng định rằng mọi khả năng đã được ổn định. Module này hoàn toàn dựa trên văn bản và có thể không khẳng định là đã cải thiện chất lượng tạo video thực tế.
- Kế thừa V2.4: Logic cốt lõi của module này không thay đổi. Nó chỉ kế thừa khả năng chân thực về mặt cảm xúc và khả năng kiểm tra tính đầy đủ của prompt của Bậc thầy chân dung V1.5 thông qua cơ chế thực thi chung, xem Phần 16; Việc nghiệm thu vẫn được thực hiện theo Mục 12 của module này và hệ thống 100 điểm chân dung không bị trộn lẫn.
- Bốn thử nghiệm trước (Quay đường phố từ góc nhìn người yêu, EXP-LIFE-003, EXP-LIFE-004, EXP-LIFE-005) đều được thực hiện bằng Bậc thầy chân dung V1.4 trước khi phát triển module. Chúng là nguồn kinh nghiệm và không phải là sự xác minh chính thức của module; các bản ghi thử nghiệm được giữ lại trong các bản ghi thực thi ban đầu và chưa được sửa đổi.
- Mục cần được xác minh: Hiệu ứng tạo thực tế của sáu chế độ sáng tạo trong module này (chỉ góc nhìn người yêu đã hoàn thành một lần xác minh thực chiến chính thức, năm chế độ còn lại chưa được xác minh trong thực chiến); tính nhất quán của các cảnh nhiều nhân vật và sự ổn định khi tiếp xúc bằng tay; tính lặp lại của các tương tác vật lý như hơi nước, thức ăn, dòng nước, v.v.; sự hỗ trợ lặp lại của tỷ lệ 4:3; khả năng tạo thực tế của âm thanh gốc (chưa được xác minh, không có cam kết; EXP-LIFE-006 Âm thanh và động lực liên tục vẫn chưa hoàn thành quá trình nghiệm thu độc lập); tỷ lệ đạt lặp lại của tính nhất quán thời đại; khả năng cải thiện chữ trong hình bị crop (EXP-LIFE-006 Biển hiệu có thể đọc được rõ ràng, một kết quả duy nhất và sẽ không được quảng cáo là khả năng văn bản được cải thiện).

## §15 Biên bản xác minh sơ bộ thực chiến (EXP-LIFE-006, 2026-12-03)

- Nhiệm vụ: Đó là một đêm mưa của mối tình đầu, một cơn mưa nhẹ trong buổi tối mùa hè, một cô gái Trung Quốc 24 tuổi cùng bạn trai chung một chiếc ô đi trên một con phố bình thường. Cô gái thỉnh thoảng quay lại nhìn bạn trai, mỉm cười vui vẻ tự nhiên; bạn trai first-person quay bằng điện thoại di động; ánh sáng ấm áp của những hàng quán ven đường và ánh đèn phản chiếu trên con đường ướt. Chế độ: Góc nhìn người yêu. Lộ trình kỹ thuật: text-to-video, được tạo một lần, không tự động thử lại.
- Video thành phẩm: file media (không có trong bản phát hành này), 10,00 giây, 9:16, 720×1280, 24fps, 7.523.098 byte, MD5 `[hash removed]`; file bàn giao `EXP-LIFE-006-First-Love-Rain.mp4` (MD5 nhất quán).
- Nghiệm thu frame (0, 2, 4, 6, 8, 9,5 giây): Tổng cộng bảy hạng mục đạt: cảm xúc mối tình đầu, Clean Skin chất da, quay đầu mỉm cười, tính chân thực của footage first-person quay bằng điện thoại, tính hợp lý vật lý của việc dùng chung ô, hạt mưa và ánh đèn đường ướt, tính nhất quán của các nhân vật và hơi thở của cuộc sống; Không thể xác nhận việc trích xuất frame âm thanh gốc và đang chờ người dùng xác minh lần cuối.
- Kết luận nghiệm thu của người dùng: **Chính thức xác nhận rằng Việc nghiệm thu màn hình đã được thông qua, với điểm chủ quan toàn diện là 95/100**; người dùng đã kiểm tra độc lập các thông số kỹ thuật của video, MD5 và sáu khung hình chính; âm thanh và động lực liên tục vẫn chưa hoàn thành sự chấp nhận độc lập.
- Kết luận: V1.0 được đánh dấu là đã vượt qua xác minh thực chiến sơ bộ và không bị đóng băng trong thời điểm hiện tại. Nó không cho rằng tất cả các khả năng đã được ổn định. Để có bản ghi đầy đủ, hãy xem Bản ghi thử nghiệm (không có trong gói phát hành này).

## §16 Kế thừa tính chân thực cảm xúc và kiểm tra tính đầy đủ của prompt (mới trong V2.4)

- Logic cốt lõi của module này không thay đổi (sáu chế độ sáng tạo chính, Life Decision Engine, hành vi tự nhiên và tương tác vật lý, tính chân thực của môi trường, quay tài liệu, hình ảnh thời đại, âm thanh gốc của môi trường, thẩm mỹ Clean Skin, hiệu quả prompt, nghiệm thu chất lượng và an toàn chưa được sửa đổi); chỉ những khả năng áp dụng cho các cảnh đời sống trong Phần 21 của Bậc thầy chân dung V1.5 mới được kế thừa thông qua cơ chế thực thi chung và không có sự trùng lặp về cấu trúc cũng như không sửa đổi các quy tắc cốt lõi của module chân dung.
- Kế thừa khả năng áp dụng:
 - **Động lực cảm xúc (Phần 21.1)**: Bản thân sự kiện trong đời là nguồn gốc của động lực (chia tay, ăn sáng, đi dạo); động lực đến từ mối quan hệ giữa các nhân vật và nhân quả của sự kiện, chứ không dựa vào cường điệu diễn xuất hay âm nhạc giật gân.
 - **Cường độ cảm xúc (Phần 21.2)**: Chọn cường độ dựa trên sức nặng thực sự của các sự kiện trong cuộc sống; kiềm chế không có nghĩa là vô cảm, và tính xác thực không có nghĩa là cần phải kiềm chế.
 - **Thay đổi về sự chú ý (Mục 21.3)**: Phải có mối quan hệ hợp lý giữa tầm nhìn của nhân vật và đối tượng chú ý (người yêu, trẻ em, đồ ăn, khung cảnh đường phố); **Chế độ góc nhìn người yêu phải nêu rõ trong prompt rằng camera là góc nhìn của bạn trai và bạn trai hoàn toàn không có trong khung hình** (bài học từ EXP-EMOTION-003/003B). Tuyên bố yếu là không hợp lệ.
 - **Vòng đời cảm xúc (Phần 21.4)**: Cảm xúc của các sự kiện trong cuộc đời được thiết kế theo sự sinh ra, phát triển, đỉnh cao, lắng đọng và dư vị; không bắt buộc mỗi cảnh quay phải có một vòng cung hoàn chỉnh và nó không được tạo ra để thể hiện những biểu cảm vi mô diễn xuất.
 - **Tính nhất quán chất da theo thời gian (Mục 21.5)**: Áp dụng cho tất cả nhân vật; duy trì ảnh tham khảo chất da ban đầu và nhận dạng nhân vật, đồng thời không tự ý thêm tàn nhang, đốm đỏ, mụn trứng cá, nám hoặc các khuyết điểm trên da nhân tạo; cho phép đỏ ửng tự nhiên và chất da thật.
 - **Kiểm tra tính đầy đủ của prompt (Phần 21.6)**: Xác minh từng mục theo danh sách kiểm tra `references/prompt-template.md` trước khi tạo, đặc biệt kiểm tra xem các ràng buộc first-person POV, ràng buộc chất da và ràng buộc nhất quán thời đại có thực sự được ghi vào các prompt hay không.
- Việc nghiệm thu vẫn thực hiện theo Mục 12 của module này (ba loại trích khung/động/âm thanh) và hệ thống 100 điểm cho ảnh chân dung không trộn lẫn; tiêu chí chấp nhận của module chân dung có thể được trích dẫn cho các phần diễn xuất chân dung và chất da.
