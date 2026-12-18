# Mẫu prompt sáu phần

> Sau khi viết xong, đưa bản chốt cuối cho người dùng; bản chốt được truyền nguyên văn vào công cụ tạo video. Mặc định giao tiếp với người dùng bằng tiếng Việt, còn prompt tạo video mặc định bằng tiếng Anh.

## Mẫu chung

```
[Thời lượng / tỷ lệ khung hình] [Một câu mô tả bối cảnh]

Nhân vật: tuổi / giới tính / ngoại hình / trang phục / kiểu tóc (chính xác đến màu sắc và kiểu dáng)
Bối cảnh: địa điểm / thời gian / ánh sáng / không khí

Cốt truyện / nhịp (có timeline):
 0-2 giây: ...
 2-5 giây: ...

Ngôn ngữ camera: vị trí máy quay / camera movement / cỡ cảnh / handheld hoặc ổn định / camera movement bị cấm

Âm thanh: âm thanh môi trường / Foley / lời thoại (ghi rõ)
Ngôn ngữ lời thoại: xác định theo yêu cầu sáng tạo cụ thể; nếu không có lời thoại thì xóa mục này

Ghi chú ảnh tham khảo: (chỉ tham khảo phần nào của nhân vật / trang phục / bối cảnh; tên file phải là ASCII)

Giới hạn: không... (liệt kê từng điều cấm: xuyên vật thể, biến dạng, làm mịn da, nội dung cụ thể...)
```

## Mẫu biến thể

### POV đời thường

- Mở đầu phải tuyên bố: toàn bộ video là first-person nghiêm ngặt, camera chính là mắt của (bạn trai / bạn bè), người cầm máy tuyệt đối không vào khung hình, chỉ cho phép bàn tay hoặc cẳng tay thỉnh thoảng xuất hiện ở rìa hình.
- Nếu cần điều kiện “người cầm máy cấm vào khung hình”, hãy viết thành ràng buộc mạnh và tách riêng một đoạn; ràng buộc yếu sẽ bị mô hình bỏ qua.

### Talking-head

- Nhân vật đối diện camera và nhìn thẳng vào camera; ghi rõ “không phải selfie, trong hình không xuất hiện camera/điện thoại”.
- Lời thoại đặt trong dấu ngoặc kép, đồng thời nêu yêu cầu về ngữ khí, âm cuối và đồng bộ lip-sync.

### Video dài nhiều đoạn (>10 giây)

- Mỗi đoạn dùng một prompt độc lập. Đầu đoạn tuyên bố: đây là đoạn thứ N (X-Y giây) của video ngắn 30 giây, tiếp nối cùng nhân vật / bối cảnh / ánh sáng / chất liệu của đoạn trước; trang phục, kiểu tóc và khuôn mặt nhân vật phải giữ nhất quán nghiêm ngặt.
- Mỗi đoạn chỉ viết 2-3 cảnh quay của đoạn đó, không viết toàn bộ video.
- Khi tạo, dùng định danh tiếp nối của đoạn trước để nối mạch.

## Kỷ luật viết

- Mô tả nhân vật phải được tái sử dụng nguyên văn trong mọi đoạn của video; viết lại là nguyên nhân lớn nhất gây đổi khuôn mặt.
- Timeline viết theo từng đoạn 10 giây, không viết trục dài 15/30 giây (mô hình sẽ nén thời gian).
- Danh sách giới hạn thà nhiều còn hơn thiếu; các lỗi từng xảy ra (xuyên vật thể, vào khung hình, làm mịn da) phải được liệt kê tường minh.

## Ràng buộc quay phong cảnh (V1.3-dev, xem `references/cinematic-landscape.md` mục 2, 9, 10, 11)

- Từ chối cảm giác hình game, chất liệu nhựa, bão hòa quá mức, sharpening quá mức, HDR giả và hiệu ứng rẻ tiền.
- Mặc định không thêm film grain, lens flare nhân tạo và sharpening quá mức; nếu cần phải do người dùng yêu cầu rõ.
- Không dùng mô tả độ phân giải 720p, 4K, 8K... như bảo chứng cho độ chân thực; mô tả độ phân giải chỉ là định hướng thị giác, không đại diện cho thông số đầu ra thực tế.
- Chi tiết địa lý chưa xác minh không được mạo nhận là sự thật; việc tái hiện địa điểm thật phải dựa trên thông tin đáng tin và ảnh tham khảo, còn phong cảnh hư cấu phải ghi rõ. Bối cảnh địa lý do AI nghệ thuật hóa không được dùng làm bằng chứng tái hiện địa lý thật.
- Một cảnh quay 10 giây mặc định chỉ dùng một quỹ đạo camera movement chính, không chồng nhiều camera movement lớn.
- Trong prompt phong cảnh, mục “nhân vật” đổi thành mục “chủ thể”: chủ thể thị giác chính / địa hình / thực vật / thủy văn / kiến trúc / ánh sáng / không khí; cấu trúc sáu phần còn lại giữ nguyên.
- Tính nhất quán tỷ lệ khung hình của ảnh tham khảo: ưu tiên ảnh tham khảo cùng tỷ lệ với video mục tiêu; video 9:16 ưu tiên ảnh 9:16, video 16:9 ưu tiên ảnh 16:9. Khi tỷ lệ khác nhau, ưu tiên đề xuất crop trước và xác nhận bố cục, không giao toàn bộ việc crop cho mô hình video; file crop trước phải lưu thành file mới, không ghi đè ảnh tham khảo gốc.
- Phân loại rủi ro camera movement: máy quay cố định và chuyển động nhỏ tự nhiên của môi trường là rủi ro thấp; push-in chậm, truck ngang, pull-out, crane lên reveal là rủi ro trung bình; bay orbit và camera movement tổng hợp là rủi ro cao. Đây là kinh nghiệm kỹ thuật sơ bộ, không phải kết luận hiệu năng mô hình đã được kiểm chứng toàn diện.
- Tối ưu prompt camera movement: ưu tiên mô tả chuyển động vật lý ngắn gọn, rõ ràng, không xung đột; tránh lặp chồng cùng một hành động. Khi timeline đổi thành một đoạn 0-10 giây, camera movement chỉ xuất hiện một lần trong mục ngôn ngữ camera. Không được tuyên bố prompt ngắn gọn chắc chắn cải thiện camera movement.
- Nghiệm thu chất lượng: đánh giá riêng vẻ đẹp thị giác và độ chính xác thực thi prompt; hạng mục động không thể xác nhận bằng frame tĩnh phải đánh dấu chờ nghiệm thu, không bịa điểm và không tính vào điểm đã xác nhận.

## Ràng buộc camera movement và storyboard (V1.4-dev, xem `references/cinematic-camera-storyboard.md` mục 1-3, 5-10)

- Cảnh quay phục vụ tường thuật, cảm xúc và biểu đạt thị giác, không phải để khoe kỹ thuật; camera movement phức tạp không đồng nghĩa với quay phim cao cấp.
- Bảy loại cỡ cảnh: extreme wide shot, wide shot, full shot, medium shot, medium close-up, close-up, extreme close-up; một cảnh quay 10 giây mặc định chỉ dùng một cỡ cảnh chính.
- Mười ba loại camera movement: máy quay cố định, push-in, pull-out, lateral camera movement, tracking shot, pan, tilt, crane movement, orbit shot, optical zoom, rack focus, first-person POV, drone aerial shot; một cảnh quay 10 giây mặc định chỉ dùng một chuyển động vật lý chính của máy quay, camera movement tổng hợp thuộc rủi ro cao.
- Phân biệt rõ chuyển động vật lý của máy quay, optical zoom, thay đổi focus và góc quay; không được trộn lẫn. Push-in không được viết là `zoom in`, lateral camera movement không được viết thành pan, tilt không được viết thành crane movement.
- Phân loại rủi ro camera movement: máy quay cố định và chuyển động nhỏ tự nhiên của môi trường là rủi ro thấp; push-in chậm, truck ngang, pull-out, crane lên reveal, pan, tilt, optical zoom là rủi ro trung bình; bay orbit, camera movement tổng hợp, rack focus, first-person POV và chuyển động tổng hợp lớn trong drone aerial shot là rủi ro cao. Đây là đề xuất kỹ thuật sơ bộ, không phải kết luận hiệu năng mô hình đã được kiểm chứng toàn diện.
- Storyboard video dài: hỗ trợ lập kế hoạch 30, 60, 90, 180 giây và thời lượng tùy chỉnh. Mỗi lần tạo hiện tại chạy theo giới hạn thời lượng thực tế của công cụ, một clip khoảng 10 giây; không được mạo nhận kế hoạch video dài là khả năng tạo video dài một lần. Phân biệt thời lượng footage được tạo và thời lượng cuối cùng dùng trong dựng. Mặc định hoàn thành toàn bộ phương án storyboard trước, sau khi người dùng xác nhận mới tạo từng đoạn; không tự động tiêu hao hạn mức hàng loạt.
- Tính nhất quán xuyên cảnh quay: lập Continuity Bible ghi lại đặc điểm khuôn mặt, kiểu tóc, trang phục, đạo cụ, môi trường, thời gian, thời tiết, hướng sáng, tông màu, phương hướng không gian và hành động then chốt; ưu tiên tái sử dụng tài liệu tham khảo đã xác nhận; không hứa nhân vật hoặc bối cảnh nhất quán tuyệt đối.
- Âm nhạc và dựng: chỉ khi công cụ thực sự hỗ trợ phân tích âm thanh và đọc thành công mới được báo cáo BPM, điểm nhịp và mốc thời gian âm nhạc đo thực tế; nếu không phải ghi rõ là do người dùng cung cấp hoặc ước lượng. Không được tuyên bố đã tự động thao tác Jianying/CapCut hoặc hoàn thành dựng thật trừ khi đã thực thi và xác minh.
- Nghiệm thu chất lượng: đánh giá riêng vẻ đẹp thị giác và độ chính xác thực thi prompt; vẻ đẹp thị giác không thể bù cho lỗi thực thi prompt cốt lõi. Hạng mục không áp dụng cho một cảnh quay đơn được đánh dấu N/A và báo cáo tổng điểm áp dụng thực tế. Hạng mục động không thể xác nhận bằng frame tĩnh phải đánh dấu chờ nghiệm thu, không bịa điểm và không tính vào điểm đã xác nhận.
- Không được hứa mô hình video nền tảng có thể thực thi chính xác mọi camera movement; không được tuyên bố skill này bảo đảm camera movement chính xác.

## Ràng buộc quay chân dung (V1.3, xem `references/ultra-realistic-portrait.md` mục 6.1, 12-14)

- Không dùng mô tả độ phân giải 720p, 4K, 8K... như bảo chứng cho độ chân thực; mô tả độ phân giải chỉ là định hướng thị giác, không đại diện cho thông số đầu ra thực tế.
- Chân dung siêu thực mặc định không thêm film grain, lens flare nhân tạo và sharpening quá mức; nếu cần phải do người dùng yêu cầu rõ.
- Depth of field chọn theo bố cục, ưu tiên bảo đảm các đặc điểm khuôn mặt quan trọng rõ nét, không cứng nhắc dùng f/1.8.
- Độ chân thực của da quan trọng hơn hiệu ứng filter.
- Ranh giới chất lượng không được phá vỡ: cấm da nhựa, hiệu ứng tượng sáp, làm mịn da quá mức và sharpening nhân tạo; không được vô hiệu hóa vì ưu tiên Clean Skin.

## Ràng buộc chất da chân dung (V1.3, xem `references/ultra-realistic-portrait.md` mục 12-13)

- Ba chế độ chất da: Clean Skin (mặc định cho nhân vật do AI tạo), Natural Skin, Luxury Beauty. Ảnh tham khảo người thật mặc định giữ nguyên đặc điểm nhận dạng và chất da thật, không đánh giá đặc điểm vốn có theo chuẩn Clean Skin. Không đổi chế độ giữa chừng trong cùng một video; chế độ phải ghi vào prompt và hồ sơ ca.
- Prompt da cho tạo ảnh tham khảo và tạo video phải viết riêng, không chất đống từ hạn chế một cách máy móc.
- Tạo ảnh tham khảo (Clean Skin): `Clear, luminous, even-toned complexion, naturally fair skin, refined delicate skin texture, subtle realistic pores, clean and blemish-free skin, fresh natural makeup, soft translucent skin glow, cinematic beauty portrait, realistic human skin without excessive retouching.` Từ hạn chế: `No freckles, no dark spots, no acne, no acne scars, no hyperpigmentation, no enlarged pores, no uneven skin tone, no plastic skin, no waxy skin, no excessive smoothing.`
- Tạo video (Clean Skin): `Maintain clear, luminous, even-toned skin throughout the shot, subtle realistic skin texture, natural soft skin glow, fresh natural makeup, cinematic beauty portrait.` Từ hạn chế: `No new freckles, no new dark spots, no new blemishes appearing during movement or expression changes, no uneven skin tone, no plastic skin, no waxy skin, no excessive smoothing, no artificial sharpening.`
- Natural Skin: giữ lỗ chân lông tự nhiên, thay đổi màu da và độ không đối xứng nhẹ, không chủ động xóa khuyết điểm nhỏ tự nhiên; Luxury Beauty: cảm giác editorial thời trang cao cấp, tinh tế hơn, trong trẻo hơn, makeup hoàn chỉnh hơn nhưng vẫn chịu ranh giới chất lượng.
- Tàn nhang, nốt ruồi, sẹo, vết bớt, màu da... là đặc điểm nhận dạng trong ảnh tham khảo người thật; chưa được người dùng ủy quyền rõ ràng thì không được thay đổi hoặc xóa.
- Ảnh tham khảo không vượt qua nghiệm thu trước về chất da thì không được đưa trực tiếp vào tạo video; phải xin người dùng cho phép chỉnh sửa trước. Bản chỉnh sửa lưu thành file mới, không ghi đè ảnh tham khảo gốc. Đặc điểm vốn có của người thật không hợp thẩm mỹ Clean Skin không cấu thành lỗi không đạt; khuyết điểm bất thường mới thêm vẫn xử lý theo mục 14 của module.

## Prompt diễn xuất chân dung (V1.4, xem `references/ultra-realistic-portrait.md` mục 8.1, 8.2)

- Ưu tiên dùng ngôn ngữ đạo diễn điện ảnh tích cực, tổng thể để dẫn trạng thái diễn xuất, không điều khiển từng cơ mặt một cách máy móc.
- Ngôn ngữ diễn xuất khuyến nghị: `Natural, relaxed and emotionally believable performance, subtle organic facial expressions, expressive eyes, spontaneous micro-expressions, anatomically natural facial movement, authentic human presence, effortless cinematic realism.`
- Không còn dùng `No teeth showing`, `No mouth opening`, `No smile change`, `No head turn`, `No facial expression change` làm từ hạn chế mặc định cho chân dung thông thường; chỉ dùng khi người dùng yêu cầu rõ hoặc cảnh quay cụ thể thật sự cần.
- Cấp độ diễn xuất: Level 1 Strict Control (chân dung tĩnh, kiểm soát danh tính chính xác, cảnh ít chuyển động), Level 2 Natural Performance (chế độ ưu tiên cho chân dung thông thường, tình yêu tuổi trẻ, chân dung đời sống, cận cảnh nhân vật đám cưới), Level 3 Cinematic Performance (tường thuật điện ảnh, music video, thay đổi cảm xúc, diễn xuất nhân vật phức tạp). Ba cấp độ thể hiện độ phức tạp diễn xuất và rủi ro tạo hình, không phải cấp độ chất lượng hình ảnh hay độ chân thực.
- Tránh từ hạn chế lặp lại, mâu thuẫn hoặc quá chi tiết; giữ các ràng buộc cần thiết về nhất quán danh tính, cấu trúc cơ thể, chất da và chất lượng thị giác; không dùng từ cảm xúc mạnh, mơ hồ gây khóc, đau khổ hoặc biểu cảm cường điệu không hợp bối cảnh.

## Mẫu ràng buộc chân thực cảm xúc chân dung và kiểm tra tính đầy đủ của prompt (V1.5, xem `references/ultra-realistic-portrait.md` mục 21)

- Hai đoạn ràng buộc dưới đây chỉ chọn theo nhu cầu bối cảnh, không chất đống vào mọi prompt; không dùng thì không viết.
- Temporal Skin Consistency: `Temporal Skin Consistency: Preserve the original clean, clear and even-toned complexion from the reference image consistently throughout the entire video, including during smiling, laughing and head movement. Maintain the original skin details and identity. Natural subtle facial flushing is allowed, but do not introduce new freckles, red spots, acne, pigmentation, blemishes or artificial skin imperfections. Preserve realistic delicate skin texture without excessive smoothing.`
- Strict First-Person POV: `Strict First-Person POV: The camera represents her boyfriend's point of view. Her boyfriend remains completely off-camera throughout the entire video. Only the woman is visible as the foreground subject.` (Nếu đối tượng tương tác không phải bạn trai, thay bằng danh tính tương ứng; không được bỏ điều kiện “chỉ người được quay là chủ thể tiền cảnh”.)
- Kiểm tra tính đầy đủ của prompt (trước khi tạo, kiểm từng mục; nếu một mục không đạt thì sửa prompt trước rồi mới tạo):
 1. Mọi yêu cầu rõ ràng của người dùng đã được viết vào prompt chưa (bối cảnh, nhân vật, thời lượng, tỷ lệ khung hình, cấp độ diễn xuất, chất da, âm thanh)?
 2. Cấp độ diễn xuất có khớp với hành động trong prompt không (Level 1 không bị trộn hành động Level 3; hành động người dùng yêu cầu rõ được ưu tiên)?
 3. Nhất quán ảnh tham khảo: prompt có lấy ảnh tham khảo làm căn cứ thị giác duy nhất và không thiết kế lại đặc điểm nhân vật không?
 4. Góc nhìn: cảnh first-person nghiêm ngặt đã viết rõ “camera là góc nhìn của đối tượng tương tác” và “đối tượng tương tác hoàn toàn không vào khung hình” chưa?
 5. Camera movement: chuyển động máy quay có khớp phương án không (máy quay cố định / push-pull / tracking), và chỉ dùng một chuyển động vật lý chính?
 6. Chất da: mô tả Clean Skin và ràng buộc Temporal Skin Consistency đã được viết chưa (với cảnh có nhân vật)?
 7. Cảm xúc: động lực có là nguyên nhân bên trong (tình huống / đối tượng chú ý / ký ức / mối quan hệ) thay vì ra lệnh trực tiếp cho biểu cảm không? Cường độ và cung cảm xúc có khớp bối cảnh không?
 8. Âm thanh: âm thanh môi trường / không nhạc nền đã ghi rõ chưa?
- Việc kiểm tra phải ngắn gọn, hiệu quả: chỉ bổ sung ràng buộc thật sự cần cho bối cảnh hiện tại, không nhét máy móc toàn bộ quy tắc module vào mọi prompt; không làm prompt phình to vô nghĩa.

## Prompt tài liệu đời sống (V1.0, xem `references/life-documentary.md` mục 2-10)

- Trước tiên quyết định theo Life Decision Engine ở mục 3 của module: một sự kiện đời sống cốt lõi, nhân vật chính, bối cảnh môi trường, mục tiêu cảm xúc, quan hệ nhân quả của sự kiện, lộ trình kỹ thuật, phương thức quay và tỷ lệ khung hình; sau đó mới viết prompt.
- Chọn một trong sáu chế độ: góc nhìn người yêu, hơi thở đời thường, hơi ấm gia đình, ký ức thời đại, Vlog đời thường, câu chuyện nhân vật; chế độ phải ghi trong phương án, không chồng nhiều chế độ.
- Ưu tiên ngôn ngữ đạo diễn tích cực, tự nhiên và cụ thể. Ngôn ngữ đạo diễn tài liệu đời sống khuyến nghị: `Natural, relaxed and emotionally believable performance, subtle organic facial expressions, expressive eyes, spontaneous micro-expressions, anatomically natural facial movement, authentic human presence, authentic everyday smartphone footage.` (cảnh quay nhanh bằng điện thoại) hoặc `authentic everyday home video footage.` (cảnh home video).
- Chất da: tất cả nhân vật thống nhất mặc định Clean Skin; mô tả da dùng câu Clean Skin người dùng đã chốt. Cấm chủ động đề xuất hoặc tự động chuyển sang Natural Skin trừ khi người dùng yêu cầu rõ.
- Chỉ giữ từ hạn chế liên quan trực tiếp đến bối cảnh hiện tại: cảnh thời đại thêm ràng buộc nhất quán thời đại (smartphone, xe hơi hiện đại, xe đạp chia sẻ, màn hình LED, trang phục hiện đại, kiến trúc hiện đại); cảnh cận tay thêm ràng buộc cấu trúc bàn tay (thừa ngón, xuyên vật thể, dính liền); các cảnh khác không chất đống toàn bộ quy tắc module.
- Hình ảnh thời đại: home video thập niên 1990 ưu tiên 4:3 và chất liệu video analog vừa phải - `subtle analog videotape noise, slightly softened detail and natural camcorder color response`; đây không phải hiệu ứng phim nhựa, không dùng film grain, vết trầy, vignette hay ngôn ngữ phim nhựa; không mặc định mọi cảnh hoài cổ đều vàng ố, trầy xước, film grain hoặc chất lượng thấp.
- Âm thanh môi trường nguyên bản: tài liệu đời sống mặc định không thêm nhạc nền trừ khi người dùng yêu cầu rõ; nếu khả năng âm thanh chưa xác minh phải nêu rõ, không hứa chắc chắn sẽ tạo được.
- Nghiệm thu chất lượng: phân biệt nghiệm thu frame trích xuất, nghiệm thu chuyển động liên tục và nghiệm thu âm thanh; hạng mục chuyển động và âm thanh phải đánh dấu chờ nghiệm thu, giao người dùng kiểm tra cuối cùng.

## Thuật ngữ cho video dài nhiều đoạn (V1.1-dev)

- Trong prompt nhiều đoạn dùng “giữ nhân vật và bối cảnh liên tục hết mức có thể”, không dùng “bảo đảm nhân vật và bối cảnh liên tục”. Không hứa không đổi mặt xuyên đoạn, không hứa bối cảnh không đứt mạch.
