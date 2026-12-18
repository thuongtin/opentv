# Cinematic Landscape Engine - Bậc thầy về phong cảnh điện ảnh và quay flycam

> Tên module: Cinematic Landscape Engine
> Tên tiếng Việt: Bậc thầy về phong cảnh điện ảnh và quay flycam
> Phiên bản module: V1.1
> Skill liên kết: cinematic-video-master V1.3-dev
> Trạng thái: Có sẵn theo từng giai đoạn, phiên bản tạm thời bị đóng băng (được nghiệm thu thủ công vào ngày 2026-12-02); Điều khiển camera movement chính xác vẫn chưa được nghiệm thu trong thực chiến và các quy tắc cốt lõi sẽ không được sửa đổi nếu không có sự cho phép rõ ràng từ người dùng
> Ngày tạo: 2026-12-02
> Cập nhật mới nhất: 2026-12-02, V1.1, được nâng cấp dựa trên kết quả thử nghiệm của Landscape EXP-001 và EXP-002
> Nguồn: masonmosen/muse-video-prompt-skill, giấy phép MIT, tác giả Mason Mosen
> Bản chất: Kiến thức chuyên môn thuần văn bản và thông số thực thi, không có tập lệnh, không có phụ thuộc bổ sung.
> Câu lệnh nhanh tiếng Việt: khởi động bậc thầy phong cảnh

## 1. Tiêu chuẩn thẩm mỹ cốt lõi

Việc theo đuổi hiện thực tột cùng, cực kỳ tinh tế, độ sâu không gian cực cao và sức mạnh thị giác ở chuẩn điện ảnh.

Chủ nghĩa hiện thực, kết cấu môi trường, chiều sâu không gian và tính hợp lý của ánh sáng và bóng tối được ưu tiên hơn các mánh lới quảng cáo hình ảnh, hiệu ứng đặc biệt phóng đại và camera movement phức tạp.

**Các mục bị loại bỏ:**

- Đồ họa game, kết cấu nhựa, quá bão hòa, quá sắc nét, giả HDR, hiệu ứng đặc biệt rẻ tiền.
- Các cạnh phát sáng giả, bloom quá mức, clip màu không tự nhiên, thảm thực vật hoặc nước hoạt hình.
- phong cảnh theo phong cách cắt dán không phù hợp với địa hình, thảm thực vật, thủy văn và khí hậu thực tế, trừ khi người dùng yêu cầu rõ ràng tính hư cấu mang tính nghệ thuật.

## 2. Hệ thống kiến thức chuyên môn

### 2.1 Tính xác thực về mặt địa lý

- Tôn trọng các đặc điểm địa hình, thảm thực vật, thủy văn, kiến trúc, khí hậu của địa điểm thực tế.
- Khi người dùng chỉ định vị trí thực, thông tin và ảnh tham khảo đáng tin cậy do người dùng cung cấp sẽ được ưu tiên áp dụng; các chi tiết địa lý chưa được xác minh sẽ không giả vờ là sự thật và tên địa điểm cụ thể, đặc điểm địa hình, kiểu thảm thực vật, phong cách kiến trúc hoặc dữ liệu khí hậu của địa điểm sẽ không bịa đặt trong các prompt hoặc câu trả lời.
- Khi không thể kiểm chứng được các chi tiết cụ thể thì thay những khẳng định cụ thể bằng những mô tả khái quát, chính xác về tính chất và chỉ rõ trong kế hoạch những chi tiết nào chưa được kiểm chứng.
- phong cảnh hư cấu nghệ thuật phải được đánh dấu rõ ràng là hư cấu trong kế hoạch và không được thể hiện dưới tên địa điểm có thật.

### 2.2 Kết cấu môi trường

- Bảo tồn các chi tiết thực của vật liệu tự nhiên như đá, cỏ, rừng, nước biển, bãi biển, băng tuyết.
- Đá: Các vết nứt, lớp nền, bề mặt phong hóa, bám rêu phải phù hợp với chất liệu, không được nhẵn bóng như nhựa.
- Đồng cỏ và rừng: các phiến cỏ, tầng tán cây, điểm sáng dưới tán phải có sự thay đổi mật độ tự nhiên để tránh kết cấu đồng nhất.
- Nước biển và bãi biển: gợn nước, bọt, đường thủy triều, hạt cát phải tuân thủ thủy văn, không được phép sử dụng mặt nước giả kiểu nhựa/gương.
- Băng và tuyết: Các vết nứt băng, hạt tuyết, mép tuyết và vết nước tan chảy phải có họa tiết thực tế để tránh vùng trắng chết thiếu chi tiết.
- Nghiêm cấm các kết cấu sai do làm mịn và làm sắc nét quá mức.

### 2.3 Vật lý tự nhiên

- Sóng, mây, thảm thực vật, sự phản chiếu, chuyển động của ánh sáng và bóng tối phải hợp lý về mặt vật lý.
- Sóng: Hướng sóng, nhịp đập, tiêu bọt phải phù hợp với hướng gió và hình dạng bờ biển.
- Mây và sương mù: mây di chuyển, sương núi dâng lên hoặc hạ xuống và sự thay đổi nồng độ sương mù phải diễn ra chậm, liên tục, không được xuất hiện hoặc biến mất đột ngột.
- Thảm thực vật: Sự đu đưa của thảm thực vật phải phù hợp với hướng và lực gió, không được lắc lư nhiều hoặc đồng bộ khi không có gió.
- Phản xạ: Sự phản chiếu trên mặt nước phải cùng hướng với chủ thể và nguồn sáng. Sự phản chiếu trong gợn sóng được phép phá vỡ, nhưng không được có sự phản chiếu không liên quan gì đến chủ thể.
- Chuyển động của ánh sáng và bóng tối: Sự chuyển động của bóng mây và sự xuyên thấu của ánh sáng mặt trời phải phù hợp với thời gian và hướng của mặt trời.

### 2.4 Khoa học về ánh sáng và bóng tối

- Hướng nắng, độ phơi sáng tự nhiên, phối cảnh khí quyển, bóng mây và độ ổn định màu sắc phải tuân theo quy luật tự nhiên.
- Hướng của mặt trời phải nhất quán trong toàn bộ video và hướng của nguồn sáng không được thay đổi; chiều dài và hướng của bóng phải tương ứng với thời gian.
- Ưu tiên phơi sáng tự nhiên: tránh phơi sáng quá mức với màu trắng và thiếu phơi sáng với màu đen, đồng thời giữ lại các chi tiết nổi bật và bóng tối.
- Phối cảnh khí quyển: tầm nhìn xa phải có cảm giác không khí tự nhiên, màu nhạt dần và độ tương phản giảm, đồng thời không được sắc nét hoặc bão hòa như nhau ở gần và xa.
- Bóng mây: Các điểm sáng mặt đất phải di chuyển chậm, liên tục và màu sắc phải phù hợp với môi trường xung quanh.
- Độ ổn định màu sắc: Nhiệt độ màu và độ bão hòa của toàn bộ video phải ổn định, không được hiện tượng nhấp nháy, nhảy màu.
- Không sử dụng mô tả độ phân giải để đảm bảo tính hiện thực; Film grain, lens flare nhân tạo và sharpening quá mức không được thêm vào theo mặc định. Ràng buộc này không chỉ áp dụng cho chất da/chân dung mà cũng áp dụng cho nhiệm vụ phong cảnh; nếu cần ngoại lệ phải do người dùng yêu cầu rõ ràng.

### 2.5 Bố cục không gian

- Tiền cảnh, trung cảnh, hậu cảnh phải có mức độ rõ ràng, không nên chỉ có một mặt phẳng.
- Đường hướng dẫn trực quan: Có thể sử dụng dòng sông, bờ biển, rặng núi, con đường và hàng cây làm đường hướng dẫn để hướng tầm nhìn vào chiều sâu khung hình. Các đường dẫn xung đột với địa hình không được xuất hiện.
- Tỷ lệ không gian và chiều sâu: Tỷ lệ chủ thể và môi trường phải chân thực, kích thước, độ nét của các vật thể gần và xa phải phù hợp với phối cảnh, không được có các vật thể tiền cảnh khổng lồ hoặc lơ lửng không cân xứng.
- Bố cục phải mang tính điện ảnh: khoảng trắng, hướng nhìn, vị trí đường chân trời phải phù hợp với bố cục ảnh. Đường chân trời không được căn giữa hoặc nghiêng trừ khi người dùng yêu cầu rõ ràng.

### 2.6 Thư viện cảnh quay flycam

Theo mặc định, một cảnh quay dài 10 giây sử dụng một quỹ đạo camera movement chính và không được phép xếp chồng nhiều camera movement lớn trong cùng một cảnh quay.

- Push-in chậm: Tiếp cận chủ thể từ từ dọc theo đường ngắm, với tốc độ đều, không tăng tốc đột ngột.
- Crane lên reveal: Nâng lên từ từ để lộ dần phạm vi địa hình, chiều sâu hoặc toàn cảnh lớn hơn.
- Lướt ngang: lướt chậm theo hướng ngang để lộ phần mở rộng theo chiều ngang của cảnh quan.
- Top-down shot dọc: Từ từ đi xuống từ trên xuống dưới hoặc tiếp tục nhìn xuống, nhấn mạnh kết cấu và kiểu dáng của địa hình.
- Giảm độ cao chậm: Từ từ hạ độ cao và dần dần tiếp cận các chi tiết trên mặt đất.
- Bay theo quỹ đạo: quay chậm quanh đối tượng, góc thay đổi đều và không được phép nhảy.
- Bay dọc địa hình: Bay dọc theo các rặng núi, sông, bờ biển và các địa hình khác. Độ cao và tốc độ phải phối hợp với địa hình nhấp nhô.
- Quay mặt đất và quay flycam không được trộn lẫn với cùng một bộ mô tả máy quay; ảnh chụp mặt đất chủ yếu là máy quay cố định, xoay chậm hoặc tiến chậm.
- Việc lựa chọn phạm vi phải đi kèm với đánh giá phân loại rủi ro, xem Phần 9. máy quay cố định và chuyển động vi mô với môi trường là rủi ro thấp, push-in chậm, truck ngang, pull-out và crane lên reveal là rủi ro trung bình, còn chuyến bay quay quanh quỹ đạo và chuyển động phức hợp là rủi ro cao. Việc phân loại rủi ro dựa trên kinh nghiệm kỹ thuật sơ bộ và không phải là kết luận về hiệu năng của mô hình sau khi thử nghiệm thực tế toàn diện.

### 2.7 Độ ổn định về thời gian

- Tránh biến dạng địa hình, tan chảy các tòa nhà, thảm thực vật nhấp nháy, trôi dạt bờ biển và thị sai không gian bất hợp lý.
- Địa hình: Núi, đá, bờ biển phải giữ nguyên hình dạng trên toàn bộ khu vực và không bị biến dạng, tan chảy, dịch chuyển trong quá trình di chuyển.
- Công trình: Nếu có công trình xây dựng thì hình dáng, cửa sổ, mái nhà phải ổn định xuyên suốt, không bị tan chảy, biến dạng hoặc biến mất.
- Thảm thực vật: Cây cỏ không được rung chuyển, nhảy vọt hoặc tăng giảm đột ngột.
- Đường bờ và mặt nước: Vị trí đường bờ và phạm vi mặt nước phải ổn định, không bị trôi; gợn sóng trên mặt nước có thể di chuyển được nhưng ranh giới của mặt nước không được nhảy.
- Thị sai không gian: Tốc độ di chuyển tương đối của tiền cảnh, trung cảnh và xa phải tuân theo phối cảnh, nhanh gần và chậm xa, không được xảy ra thị sai ngược.

### 2.8 Tính nhất quán tỷ lệ khung hình của ảnh tham khảo

- Ưu tiên sử dụng ảnh tham khảo phù hợp với khung hình video mục tiêu. Đối với video 9:16, ảnh tham khảo 9:16 được sử dụng trước tiên và đối với video 16:9, ảnh tham khảo 16:9 được sử dụng trước tiên.
- Khi tỷ lệ khung hình không khớp, trước tiên bạn nên crop trước và xác nhận bố cục thay vì để toàn bộ quá trình cắt cho mô hình video. Việc crop trước phải được lưu dưới dạng file mới và ảnh tham khảo gốc không được ghi đè.
- Bản thân sự không nhất quán tỷ lệ khung hình là một hạn chế thử nghiệm đã biết và phải được nêu trong kế hoạch. Đừng giả vờ rằng giới hạn này không tồn tại trong quá trình nghiệm thu. Xem Phần 10 để biết chi tiết.

## 3. Decision Engine (engine quyết định sáng tạo)

Khi người dùng đưa ra nhu cầu quay phong cảnh hoặc quay flycam, **trước tiên hãy đưa ra quyết định về mục tiêu sáng tạo và lộ trình kỹ thuật, sau đó viết prompt bằng video**. Trình tự ra quyết định như sau. Đừng bỏ qua việc ra quyết định và viết prompt trực tiếp:

1. **Đánh giá mục tiêu sáng tạo:** Khôi phục vị trí thực hoặc tạo khung cảnh hư cấu mang tính nghệ thuật. Việc xây dựng lại địa điểm thực phải dựa trên thông tin đáng tin cậy; phong cảnh hư cấu nghệ thuật phải được đánh dấu rõ ràng và không được giả vờ là địa điểm có thật.
2. **Đánh giá lộ trình kỹ thuật:** text-to-video hoặc image-to-video. Khi yêu cầu tái hiện địa điểm thật cao, nên ưu tiên những bức ảnh tham khảo đáng tin cậy; nếu có ảnh tham khảo, trước tiên hãy kiểm tra và phân tích ảnh tham khảo (file tồn tại, tên file là ASCII và không có trong thư mục tạm thời, phân tích địa hình, thảm thực vật, thủy văn, kiến trúc, ánh sáng, bố cục và bầu không khí), sau đó thiết kế camera movement. Khi không có ảnh tham khảo, trước tiên người dùng nên cung cấp hoặc thiết kế ảnh tham khảo chất lượng cao; nếu người dùng không chấp nhận, người dùng vẫn sẽ đi theo lộ trình text-to-video và chỉ ra những rủi ro của lựa chọn này trong kế hoạch.
3. **Xác định phương pháp chụp:** Quay mặt đất hoặc quay flycam. Các thư viện camera movement dành cho quay mặt đất và quay flycam là khác nhau và không thể trộn lẫn được.
4. **Xác định chủ thể hình ảnh chính:** Chủ thể cốt lõi của ảnh này là gì (chẳng hạn như núi, bờ biển, rừng, sông băng, đồng cỏ, đường chân trời thành phố), các yếu tố khác là môi trường và không được có hai chủ thể cạnh tranh.
5. **Xác định thời gian, thời tiết và ánh sáng tự nhiên:** Bình minh, hoàng hôn, trưa, mây, sau mưa, v.v.; nắng, mây, sương mù, tuyết, v.v.; hướng ánh sáng và nhiệt độ màu phải phù hợp với thời gian và thời tiết.
6. **Xác định quỹ đạo camera movement chính:** Chọn quỹ đạo chính từ thư viện cảnh quay flycam hoặc camera movement mặt đất trong Phần 2.6. Một cảnh quay 10 giây mặc định là một. Đồng thời, đánh giá việc phân loại rủi ro của camera movement theo mục 9, ghi lại việc phân loại và lý do vào kế hoạch; camera movement có rủi ro cao phải nêu rõ tính xác thực, tính ổn định của rủi ro trong kế hoạch và kết quả không được "đảm bảo".
7. **Xác định cấp độ sáng tạo:** Theo mục 4 để chọn Level 1, Level 2 hoặc Level 3, mặc định là Level 2.
8. **Kiểm tra tính nhất quán của tỷ lệ khung hình của ảnh tham khảo:** Thực hiện theo Phần 10 để kiểm tra xem tỷ lệ khung hình của ảnh tham khảo có nhất quán với khung hình video mục tiêu hay không. Khi các tỷ lệ khung hình không khớp, trước tiên bạn nên crop trước và xác nhận bố cục, lưu file mới và không ghi đè lên ảnh tham khảo ban đầu; người dùng không chấp nhận crop trước mà vẫn đi theo lộ trình image-to-video, đồng thời chỉ ra những rủi ro của lựa chọn này trong kế hoạch.
9. **Sau khi xác nhận lộ trình kỹ thuật, hãy viết các prompt trong video tương ứng:** Lộ trình image-to-video sử dụng ảnh tham khảo làm cơ sở trực quan duy nhất để giảm các mô tả môi trường lặp lại; tuyến đường text-to-video sử dụng nguyên văn các mô tả môi trường được sử dụng lại. Không sử dụng cùng một mô tả cho cả hai tuyến đường. Prompt camera movement được viết theo Mục 11. Ưu tiên mô tả ngắn gọn, rõ ràng và không xung đột về các chuyển động vật lý để tránh lặp đi lặp lại cùng một hành động.
10. **Tôn trọng lựa chọn rõ ràng của người dùng:** Khi người dùng yêu cầu rõ ràng text-to-video, quay mặt đất hoặc camera movement nhất định, hãy tôn trọng lựa chọn của người dùng và giải thích trung thực những rủi ro của lựa chọn đó trong kế hoạch.

## 4. Chế độ sáng tạo ba cấp độ

**Phân cấp là một chiến lược sáng tạo và không đại diện cho các quy tắc hiệu năng của mô hình đã được chứng minh.** Tác động của từng loại đối với tính xác thực và độ ổn định vẫn chưa được xác minh và cấp độ không được thể hiện dưới dạng kết luận về hiệu năng, chẳng hạn như "Level 2 phải gây sốc hơn Level 1".

**Level 1: Chế độ tài liệu thực tế**

- Màu sắc tự nhiên, môi trường chân thực, hạn chế camera movement.
- Ưu tiên tính chân thực của địa hình, thảm thực vật, thủy văn, ánh sáng và bóng tối, đồng thời không theo đuổi ánh sáng và bóng tối kịch tính hoặc camera movement quy mô lớn.
- Chuyển động chính của máy quay là tiến chậm, máy quay cố định và truck ngang chậm.

**Level 2: Chế độ thẩm mỹ điện ảnh (mặc định)**

- Có tính đến chủ nghĩa hiện thực, bố cục điện ảnh, chiều sâu không gian và tác động thị giác.
- Trên cơ sở chân thực, tăng cường tiền cảnh, trung cảnh, tầm nhìn xa và đường hướng dẫn thị giác, đồng thời cho phép ánh sáng tự nhiên vừa phải (chẳng hạn như ánh sáng bình minh, hoàng hôn, tia nắng xuyên khe mây), nhưng không được vi phạm khoa học về ánh sáng và bóng tối.
- Bạn có thể chọn di chuyển camera lên xuống, tiến lên từ từ, bay xung quanh, bay dọc theo địa hình, v.v. Một cảnh quay đơn vẫn chỉ sử dụng một quỹ đạo chính. Theo Mục 9, crane lên reveal và push-in chậm là rủi ro trung bình, trong khi các chuyến bay quay quanh quỹ đạo có rủi ro cao và việc phân loại phải được nêu trong kế hoạch.
- Khi người dùng không chỉ định cấp độ thì mặc định là Level 2.

**Level 3: Chế độ sử thi trực quan**

- Địa hình tráng lệ, ánh sáng và bóng tối tự nhiên ấn tượng cũng như camera movement phức tạp.
- Cho phép kết hợp camera movement lớn hơn và độ tương phản ánh sáng và bóng tối mạnh hơn, nhưng rủi ro về tính xác thực và độ ổn định phải được nêu rõ trong kế hoạch: địa hình, kiến trúc và thảm thực vật có thể biến dạng, nhấp nháy hoặc trôi dạt; Nhiệm vụ video dài không thể hứa hẹn kết quả với "sự mạch lạc được đảm bảo" và quy tắc skill toàn cầu là "duy trì sự mạch lạc nhất có thể".
- Nhiệm vụ video dài mặc định là Level 3 để đánh giá rủi ro.

**Quy tắc chọn cấp:**

- Khi người dùng không chỉ định cấp độ thì mặc định là Level 2; người dùng rõ ràng muốn ghi lại thực tế, xác thực và hạn chế → Level 1; người dùng rõ ràng muốn hoành tráng, gây sốc và bom tấn → Level 3.
- Sau khi chọn cấp độ, dòng thời gian của prompt, danh sách camera movement và danh sách hạn chế phải phù hợp với cấp độ đó. Chuyển động lớn của Level 3 không thể trộn lẫn vào prompt Level 1.

## 5. Nghiệm thu chất lượng

Sử dụng hệ thống đánh giá chủ quan 100 điểm:

- Tính xác thực về địa hình, môi trường: 25 điểm
- Chi tiết kết cấu môi trường: 20 điểm
- Độ chân thực của ánh sáng, bóng tối và màu sắc: 15 điểm
- Thành phần và phân cấp không gian: 15 điểm
- Độ tự nhiên của camera movement: 15 điểm
- Tính ổn định về mặt thời gian và tính hợp lý về mặt vật lý: 10 điểm

Phát hiện độ phân giải thực tế, tốc độ khung hình, thời lượng và tốc độ bit của video gốc. Trích xuất frame để kiểm tra các thời điểm quan trọng và phân biệt rõ ràng giữa quan sát thực tế, đánh giá chủ quan và suy đoán chưa được xác minh.

**Vẻ đẹp hình ảnh và độ chính xác thực thi chỉ dẫn được đánh giá riêng.** Vẻ đẹp hình ảnh đề cập đến việc liệu độ chân thực, kết cấu, ánh sáng và bóng tối cũng như bố cục của bản thân bức ảnh có đẹp và tự nhiên hay không; Độ chính xác thực hiện lệnh đề cập đến việc liệu hướng, độ cao, tốc độ và bố cục của máy quay có được thực hiện theo prompt hay không. Không được gộp hai mục thành một điểm tổng để che đậy sai lệch: ví dụ hình ảnh đẹp nhưng hướng camera movement sai thì phải ghi riêng, không được dùng điểm thẩm mỹ cao để bù đắp cho sai lệch trong thực hiện chỉ dẫn.

**Các mục động không thể được xác nhận bằng cách frame tĩnh trích xuất phải được đánh dấu là đang chờ nghiệm thu và điểm không được bịa đặt hoặc đưa vào điểm đã xác nhận.** Bao gồm nhưng không giới hạn ở: độ mượt của camera movement, sự hiện diện hay vắng mặt của hiện tượng giật, chuyển động liên tục của sóng và mây, mức độ dao động tự nhiên của thảm thực vật, tính liên tục của chuyển động ánh sáng và bóng tối, và tính hợp lý của thị sai không gian. Các mục trên phải được gửi cho người dùng để xem xét lần cuối sau khi xem phim hoặc ghi riêng trong kiểm tra động. Điểm xác nhận chỉ tính các hạng mục phụ có thể xác nhận từ frame trích xuất tĩnh và phải ghi đầy đủ số điểm đã xác nhận; các hạng mục phụ được nghiệm thu sẽ không được tính vào điểm xác nhận và điểm xác nhận không được quy đổi trực tiếp thành tổng điểm 100. **Cảnh địa lý nghệ thuật do AI tạo ra sẽ không được sử dụng làm bằng chứng cho sự phục hồi địa lý thực sự.** Ngay cả khi việc sáng tạo cảnh quan nghệ thuật được lấy cảm hứng từ một địa điểm có thật thì trong kết luận nghiệm thu nó cũng không được nêu là sự phục hồi địa lý thực sự của địa điểm đó và các hình ảnh được tạo ra không được sử dụng để chứng minh địa hình, thủy văn, thảm thực vật hoặc đặc điểm kiến trúc của địa điểm.

Không được phép tạo ra kết quả kiểm tra hoặc chi tiết video trong quá trình nghiệm thu; các mục chưa được xác minh phải được đánh dấu là chưa được xác minh và gửi cho người dùng để xác minh lần cuối. Các mục như sự kết hợp âm thanh và động không thể được xác nhận đầy đủ trong quá trình trích xuất frame cũng được đưa vào để người dùng xác minh lần cuối.

## 6. Câu lệnh nhanh tiếng Việt

**Câu lệnh chính: khởi động bậc thầy phong cảnh**

- Module này được gọi tự động khi người dùng nói "khởi động bậc thầy phong cảnh".
- Sau khi kích hoạt, hãy đọc file module này trước, sau đó thực thi nó ở chế độ sáng tạo của Phần 3 Decision Engine và Phần 4. Đừng bỏ qua file module và viết trực tiếp prompt.
- Mặc định 10 giây, khung hình dọc 9:16, chế độ thẩm mỹ điện ảnh Level 2, cho phép người dùng điều chỉnh thời lượng, khung hình và mức độ.
- Sau khi kích hoạt, hãy sử dụng tiếng Việt để hiểu nhu cầu của người dùng: vị trí thực hoặc phong cảnh hư cấu, quay mặt đất hoặc trên không, chủ thể chính, thời gian và thời tiết, camera movement chính, liệu có ảnh tham khảo hay không, v.v. Hỏi rõ thông tin quan trọng mà người dùng chưa cung cấp; không tự đoán rồi tạo ngay.

**Kích hoạt ngôn ngữ tự nhiên (tương đương với câu lệnh chính):**

- Giúp mình làm video phong cảnh đậm chất điện ảnh
- Giúp tôi tạo video flycam siêu thực
- Giúp mình làm video sử dụng ảnh phong cảnh này nhé
- Tạo video thiên nhiên chuẩn điện ảnh
- Các cách diễn đạt ngôn ngữ tự nhiên khác có cùng ý nghĩa hướng rõ ràng đến phong cảnh ở chuẩn điện ảnh hoặc flycam siêu thực

Người dùng không cần phải ghi nhớ tên skill tiếng Anh, thông số quay hay những prompt phức tạp. Câu lệnh nhanh không phải là quyền để tạo và không thể tạo video nếu không có xác nhận.

## 7. Kiểm soát an toàn và chi phí

- Sẽ không có video nào được tạo mà không có xác nhận của người dùng.
- Không tự động tạo lại.
- Không ghi đè hoặc xóa file gốc.
- Không có tập lệnh của bên thứ ba hoặc phần phụ thuộc bổ sung nào được cài đặt.
- Không thực hiện các cuộc gọi trái phép đến các dịch vụ của bên thứ ba.
- Không bịa kết quả kiểm tra hoặc chi tiết video.
- Không bịa đặt các sự kiện địa lý chưa được xác minh; nếu chưa xác minh được chi tiết vị trí thực tế thì phải ghi vào quy hoạch.
- Kiểm soát chi phí: Khi cùng một vấn đề không được cải thiện trong hai lần thử nghiệm liên tiếp, lộ trình kỹ thuật sẽ được đánh giá lại trước và không lặp lại một cách mù quáng. Đánh giá lại bao gồm nhưng không giới hạn ở: thay đổi quỹ đạo của máy quay, chuyển sang máy quay cố định, chuyển sang quay mặt đất, crop trước ảnh tham khảo, điều chỉnh mức độ sáng tạo, tạm dừng hướng và yêu cầu người dùng quyết định bước tiếp theo. Việc tạo lặp lại phải được người dùng xác nhận rõ ràng và giải thích thực tế là hai lần trước không cải thiện.
- Không khẳng định rằng skill này có thể đảm bảo camera movement chính xác; có các ranh giới về khả năng của mô hình để thực hiện camera movement, xem Phần 12.

> Phần này phù hợp với skill toàn cầu Operating Rules và các quy tắc chung sẽ được áp dụng. Các thí nghiệm chính thức phải được ghi lại, phân biệt giữa các sự kiện, đánh giá chủ quan và giả thuyết cần kiểm tra.

## 8. Trải nghiệm thực nghiệm

- Module này mới dành cho V1.0 và đã hoàn thành hai thử nghiệm chính thức kể từ ngày 2026-12-02, xem bên dưới. Các thí nghiệm chính thức phải được nộp vào `cases/`, phân biệt giữa quan sát thực tế, đánh giá chủ quan và giả thuyết cần kiểm tra và không tạo nên dữ liệu.
- Các kết luận trong phần này chỉ được lấy từ hồ sơ thí nghiệm đã lưu trữ, không được viết kết luận thực nghiệm chưa được kiểm chứng trước khi thí nghiệm.

### 8.1 Landscape EXP-001（2026-12-02）

- Chủ đề: Phim quay nghệ thuật trên không Hồ Sailimu Tân Cương, image-to-video, 10 giây, 9:16, Level 2, từ từ tiến lên.
- Ảnh tham khảo: Ảnh banner 1320×743, khung hình dọc mục tiêu 9:16, tỷ lệ khung hình không khớp, đã crop theo mẫu, không crop trước.
- File gốc đo được: 720×1280, 24fps, 10,00 giây, 8.108.952 byte, H.264.
- Đánh giá chủ quan (ước lượng chủ quan, ước lượng thủ công, không dùng công cụ đo): 83/100, chia theo địa hình 22/25, kết cấu 17/20, ánh sáng và bóng tối 14/15, bố cục 12/15, camera movement 10/15, ổn định thời gian 8/10.
-Độ lệch chính: Prompt yêu cầu tiến chậm và quan sát khung hình cho thấy nó pull-out/crane lên từ từ, đường phía trước thu hẹp dần và di chuyển sang mép trái, đồng thời tỷ lệ của hồ tiếp tục mở rộng.
- File trường hợp: Hồ sơ thí nghiệm, không có trong gói phát hành này

### 8.2 Landscape EXP-002（2026-12-02）

- Đề tài: Thí nghiệm đối chứng điều khiển camera movement với cùng ảnh tham khảo, cùng cảnh và cùng cấp độ với EXP-001, chỉ tối ưu hóa các prompt camera movement: xóa phần mô tả đẩy vào lặp đi lặp lại được phân đoạn và thay đổi thành một đoạn hướng dẫn chuyển động vật lý (độ cao/tốc độ không đổi, góc tilt/hướng bay/tiêu cự cố định, tiến thẳng theo hướng chung của bờ hồ, không thay đổi hướng đi theo khúc cua của bờ hồ, gimbal ổn định, không bị giật, không crane lên/lùi/trôi ngang/pull-out/orbit/xoay).
- File gốc đo được: 720×1280, 24fps, 10,00 giây, 7.718.493 byte, H.264.
- Phương pháp chấm điểm: Theo yêu cầu của người dùng, các hạng mục động đang chờ nghiệm thu và sẽ không được tính vào điểm đã xác nhận. Điểm được xác nhận là 63/75 (địa hình 22/25, kết cấu 16/20, ánh sáng và bóng tối 14/15, bố cục 11/15); 15 điểm camera movement và 10 điểm ổn định thời gian đang chờ được nghiệm thu và sẽ không được tính. Bốn mục được xác nhận có thể so sánh được của EXP-001 là 65/75, chênh lệch 2 điểm, nằm trong phạm vi dao động chủ quan.
-Độ lệch chính: chưa thực hiện bay về phía trước, quan sát khung hình vẫn đang thu nhỏ/nâng lên từ từ và sự thay đổi từ 0 đến 2 giây rõ ràng hơn EXP-001. Mối quan hệ trái phải (đường bên trái, hồ bên phải) được duy trì nhưng tỷ lệ trước sau không ổn định.
- File trường hợp: Hồ sơ thí nghiệm, không có trong gói phát hành này

## 9. Cơ chế kiểm soát rủi ro camera movement

Thiết lập phân loại rủi ro ba cấp độ thấp, trung bình và cao, đánh giá chúng ở bước 6 của Decision Engine và ghi lại phân loại và lý do trong kế hoạch.

**Cấp rủi ro thấp:**

- máy quay cố định.
- Chuyển động vi mô trong môi trường tự nhiên: những dao động tinh tế trên mặt hồ, chuyển động chậm của mây, thảm thực vật dao động nhẹ, v.v., không liên quan đến những thay đổi về vị trí, độ cao hoặc hướng của máy quay.

**Cấp rủi ro trung bình:**

- Tiến lên từ từ.
- Trượt sang một bên.
- Thu nhỏ.
- Crane lên reveal.

**Cấp rủi ro cao:**

- Chuyến bay quỹ đạo.
- Camera movement phức hợp: kết hợp hai hoặc nhiều camera movement quy mô lớn trong cùng một cảnh quay hoặc thay đổi độ cao, tiêu cự, góc tilt cùng một lúc.

**Mô tả:**

- Phân loại trên là kinh nghiệm kỹ thuật sơ bộ, xuất phát từ những quan sát hạn chế của EXP-001 và EXP-002, chứ không phải là kết luận về hiệu năng của mô hình sau khi thử nghiệm thực tế toàn diện. Việc phân loại không nên được thể hiện dưới dạng kết luận về hiệu quả hoạt động chẳng hạn như "các hoạt động có rủi ro trung bình chắc chắn sẽ thất bại" hoặc "các hoạt động có rủi ro thấp chắc chắn sẽ thành công".
- Các camera movement có rủi ro cao phải nêu rõ các rủi ro về tính xác thực, tính ổn định trong kế hoạch và không được "đảm bảo" kết quả.
- Khi cùng một vấn đề không được cải thiện trong hai lần thử nghiệm liên tiếp thì nên ưu tiên đánh giá lại lộ trình kỹ thuật. Xem Phần 7 Kiểm soát chi phí. Đừng thử vận may của mình bằng cách liên tục tạo ra những camera movement cùng mức rủi ro.

## 10. Tính nhất quán tỷ lệ khung hình của ảnh tham khảo

- Ưu tiên sử dụng ảnh tham khảo phù hợp với khung hình video mục tiêu. Đối với video 9:16, ảnh tham khảo 9:16 được sử dụng trước tiên và đối với video 16:9, ảnh tham khảo 16:9 được sử dụng trước tiên.
- Khi tỷ lệ khung hình không khớp, trước tiên bạn nên crop trước và xác nhận bố cục thay vì để toàn bộ quá trình cắt cho mô hình video. Các bước crop trước:
 1. Xác nhận tỷ lệ khung hình mục tiêu và mức độ ưu tiên của khung hình (ví dụ: khung hình dọc ưu tiên giữ lại phần dưới của đường cao tốc tiền cảnh, vòng cung bờ hồ, mặt hồ và những ngọn núi phủ tuyết ở xa).
 2. Lưu ảnh tham khảo đã cắt dưới dạng file mới. Tên file phải là ASCII và ảnh tham khảo gốc không được ghi đè.
 3. Hiển thị ảnh tham khảo đã cắt cho người dùng để xác nhận bố cục, sau đó thực hiện theo lộ trình image-to-video để tạo hình ảnh đó.
- Khi người dùng không chấp nhận crop trước, vẫn đi theo lộ trình image-to-video và cho biết nguy cơ tỷ lệ khung hình không khớp trong kế hoạch: bố cục toàn cảnh banner không thể được giữ nguyên hoàn toàn trong khung hình dọc, phạm vi bên trái và bên phải chắc chắn sẽ bị cắt khi tạo khung hình dọc và mức độ ưu tiên khung hình có thể thay đổi trong quá trình di chuyển.
- Cả EXP-001 và EXP-002 đều sử dụng tham chiếu banner 1320×743 image-to-video để tạo video khung hình dọc 9:16 mà không cần crop trước. Hạn chế này đã được ghi vào hai hồ sơ case. Bản nâng cấp này sẽ không còn yêu cầu truy crop bổ sung nữa nhưng các thử nghiệm tiếp theo phải được thực hiện theo phần này.

## 11. Tối ưu prompt camera movement

- Ưu tiên mô tả chuyển động vật lý ngắn gọn, rõ ràng và không xung đột. Ví dụ: độ cao không đổi, tốc độ không đổi, góc tilt cố định, hướng cố định, tiêu cự cố định, tiến thẳng theo đường thẳng, không nâng, không lùi, không trôi ngang, không pull-out, không orbit và không xoay.
- Tránh xếp lặp đi lặp lại cùng một hành động: cùng một camera movement không được mô tả lặp đi lặp lại trong dòng thời gian, Ngôn ngữ camera và danh sách hạn chế; khi dòng thời gian được thay đổi thành một đoạn duy nhất từ 0-10 giây, camera movement sẽ chỉ xuất hiện một lần trong phần Ngôn ngữ camera.
- Tránh mâu thuẫn hướng dẫn: Ví dụ: không được yêu cầu đồng thời "đi theo đường cong của bờ hồ để chuyển hướng" và "cố định hướng"; nếu cần tiến dọc theo bờ hồ cong, bạn phải nói rõ nên tiến theo hướng chung là đường thẳng hay đi theo đường cong để thay đổi hướng đi, đồng thời chọn một trong hai và giải thích lựa chọn trong kế hoạch.
- Khi bổ sung các ràng buộc về độ ổn định, hãy sử dụng các biểu thức rõ ràng, ví dụ: `Smooth and stable gimbal-stabilized camera movement. No camera shake or jitter.`
- **Đừng khẳng định rằng việc đơn giản hóa các prompt chắc chắn sẽ cải thiện camera movement.** Đơn giản hóa prompt là một chiến lược sáng tạo. Mẫu EXP-002 duy nhất nhận thấy rằng các hướng dẫn mới không điều chỉnh xu hướng pull-out/crane lên. Vì vậy, không thể kết luận rằng những prompt được sắp xếp hợp lý nói chung là có hiệu quả hay không. Các thử nghiệm tiếp theo phải ghi lại các giới hạn ngẫu nhiên theo Mục 12.

## 12. Ranh giới khả năng của mô hình và giới hạn thử nghiệm

- Ghi nhận cả hai thí nghiệm đều không đạt được đầy đủ các yêu cầu push-in và duy trì thành phần cố định dự kiến:
 - EXP-001: yêu cầu push-in chậm, quan sát thực tế là pull-out/crane lên chậm.
 - EXP-002: yêu cầu độ cao không đổi, hướng cố định, tiến thẳng về phía trước, không crane lên/lùi/pull-out; quan sát vẫn là pull-out/crane lên chậm, thay đổi rõ hơn trong 0–2 giây.
- Làm rõ những hạn chế của thí nghiệm:
 - Seed ngẫu nhiên không kiểm soát được: Công cụ tạo video không hiển thị seed ngẫu nhiên, nhiệt độ, tốc độ khung hình, độ phân giải, tốc độ bit và các thông số khác, không thể sửa seed ngẫu nhiên và không thể loại trừ tác động của tính ngẫu nhiên của mô hình đến kết quả.
 - Khung hình tham khảo không nhất quán: EXP-001 và EXP-002 đều sử dụng tham chiếu banner image-to-video để tạo thành video dọc, không được crop trước và mức độ ưu tiên khung hình có thể thay đổi trong quá trình di chuyển.
 - Mẫu đơn, lần tạo đơn: Mỗi thí nghiệm chỉ có một mẫu, lần tạo duy nhất, không chứng minh được quy luật phổ quát.
- **Không khẳng định quỹ đạo bay ba chiều thực tế chỉ dựa trên việc frame trích xuất hai chiều.** Trích xuất frame chỉ có thể quan sát sự thay đổi vị trí và kích thước tương đối của các đối tượng trên màn hình. "Thu nhỏ/nâng lên" và "tiến/lùi" được suy ra từ đây là mô tả về quan sát hai chiều, không phải quỹ đạo bay ba chiều đo được. Trong kết luận nghiệm thu phải nêu rõ rằng cơ sở cho suy luận này là sự thay đổi vị trí theo từng khung hình và được gửi cho người dùng để xác minh lần cuối sau khi xem phim.
- **Không cho rằng skill này có thể đảm bảo chuyển động chính xác của máy quay.** Skill này cung cấp các thông số kỹ thuật sáng tạo và kiểm soát rủi ro, đồng thời không đảm bảo rằng mô hình sẽ thực hiện chính xác hướng, độ cao, tốc độ hoặc bố cục của máy quay theo các prompt. Giới hạn của khả năng này phải được giải thích cho người dùng trước khi hành động.

## 13. Bổ sung nghiệm thu chất lượng

- Vẻ đẹp trực quan và độ chính xác thực hiện lệnh được đánh giá riêng, xem Phần 5.
- Các hạng mục động không thể xác nhận sẽ không được tính vào điểm xác nhận, xem Mục 5.
- Cảnh địa lý nghệ thuật do AI tạo ra sẽ không được sử dụng làm bằng chứng cho sự phục hồi địa lý thực sự, xem Phần 5.
- Kết luận nghiệm thu của thí nghiệm đối chứng chính thức phải ghi đồng thời các điểm đã được xác nhận, các hạng mục được nghiệm thu và baseline đối chứng. Không được chỉ báo một tổng điểm để che đậy sai lệch.

## 14. Kiểm soát chi phí

- Khi cùng một vấn đề không được cải thiện trong hai thí nghiệm liên tiếp, sẽ ưu tiên đánh giá lại lộ trình kỹ thuật và không lặp lại tạo lại mù quáng. Xem Phần 7.
- Nếu nó vẫn cần được tạo sau khi đánh giá lại, thực tế là nó không được cải thiện trong hai lần trước, lộ trình kỹ thuật của thay đổi này và tiêu chí nghiệm thu phải được nêu trong kế hoạch và phải được người dùng xác nhận rõ ràng trước khi nó được tạo một lần và nó sẽ không được tự động tạo lại.
