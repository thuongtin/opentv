# Cinematic Video Master - Bậc thầy sáng tạo video chuẩn điện ảnh

> **Version / Phiên bản: V2.4** · Skill thuần văn bản cho tính năng tạo video tích hợp của Muse (Muse Video) · Không script, không phụ thuộc bổ sung
>
> Mỗi phần tiếng Việt đều có tiếng Anh đi kèm. English is provided alongside each Vietnamese section.

---

## Giới thiệu dự án / Introduction

**Cinematic Video Master (Bậc thầy sáng tạo video chuẩn điện ảnh)** là một skill thuần văn bản dành cho tính năng tạo video tích hợp của Muse. Skill đưa bạn từ prompt đến phim hoàn chỉnh: viết prompt, tạo clip, ghép video dài nhiều đoạn và xác minh kết quả theo từng frame.

Cinematic Video Master is a pure-text skill for Muse built-in video generation. It takes you from prompt to finished film: writing prompts, generating clips, stitching multi-segment long videos, and verifying results frame by frame.

Skill được xây dựng trên mẫu prompt sáu phần và bổ sung bốn module chuyên nghiệp với quy tắc sáng tạo chặt chẽ hơn. Skill không cam kết khóa khuôn mặt và không bảo đảm camera movement chính xác; thay vào đó, nó cung cấp một workflow kỷ luật, tiêu chuẩn nghiệm thu trung thực và hồ sơ rõ ràng về những gì đã thực sự được xác minh.

The skill is built on a six-part prompt template and adds four professional modules with stricter creative rules. It makes no face-lock promise and no precise-camera guarantee - what it does offer is a disciplined workflow, honest acceptance criteria, and a clear record of what has actually been validated.

---

## Bốn module cốt lõi / Four Core Modules

### 1. Ultra-Realistic Portrait Engine V1.5 - Engine chân dung siêu thực tối ưu

- **Decision Engine (engine quyết định sáng tạo)**: quyết định lộ trình kỹ thuật (text-to-video / image-to-video) trước rồi mới viết prompt; với tác vụ đòi hỏi thẩm mỹ và tính nhất quán cao, ưu tiên đề xuất image-to-video.
- **Cinematic Clean Skin**: ba chế độ chất da - Clean Skin (mặc định), Natural Skin, Luxury Beauty; cấm da nhựa, hiệu ứng tượng sáp, làm mịn da quá mức và sharpening nhân tạo (đây là ranh giới chất lượng không được phá vỡ).
- **Phân cấp kiểm soát diễn xuất Level 1–3**: Level 1 Strict Control (kiểm soát danh tính chặt, cảnh ít chuyển động), Level 2 vi biểu cảm tự nhiên, Level 3 tường thuật điện ảnh. Đây là phân cấp độ phức tạp diễn xuất và rủi ro, **không phải** phân cấp độ chân thực hình ảnh.
- **Emotional Realism / tính chân thực cảm xúc (mới trong V1.5)**: sáu khả năng - động lực cảm xúc (tình huống / đối tượng chú ý / ký ức / mối quan hệ, không ra lệnh trực tiếp cho biểu cảm), cường độ cảm xúc (kiềm chế không đồng nghĩa với vô cảm), thay đổi sự chú ý (cảnh first-person nghiêm ngặt phải làm rõ góc nhìn camera và đối tượng tương tác không vào khung hình), vòng đời cảm xúc (hình thành, phát triển, đỉnh điểm, lắng xuống, dư vị), tính nhất quán chất da theo thời gian (không tự thêm khuyết điểm trong suốt video), kiểm tra tính đầy đủ của prompt (trước khi tạo, xác minh prompt có thực sự kế thừa toàn bộ ràng buộc quan trọng hay không).
- **Nghiệm thu trước chất da của ảnh tham khảo**: ảnh tham khảo không đạt yêu cầu không được đưa trực tiếp vào tạo video; các đặc điểm nhận dạng của người thật trong ảnh tham khảo (tàn nhang, nốt ruồi, sẹo, vết bớt, màu da) không được thay đổi hoặc xóa nếu chưa được ủy quyền rõ ràng.
- **Tách riêng sáng tạo hằng ngày và thử nghiệm chuyên nghiệp**: sáng tạo hằng ngày là workflow mặc định (phương án ngắn gọn, kiểm tra frame cần thiết và nghiệm thu then chốt); thử nghiệm chuyên nghiệp chỉ chạy khi người dùng nêu rõ (hệ thống 100 điểm đầy đủ, kiểm soát biến, lưu trữ).
- **Trích xuất frame thích ứng**: theo thời lượng đo thực tế của video, trích frame quanh các mốc 0%, 20%, 40%, 60%, 80%, 95%, đồng thời bổ sung frame tại vị trí có thay đổi.

### 2. Cinematic Landscape Engine V1.1 - Bậc thầy phong cảnh và flycam chuẩn điện ảnh

- Ba cấp độ sáng tạo: Level 1 tài liệu chân thực, Level 2 thẩm mỹ điện ảnh (mặc định), Level 3 sử thi thị giác.
- Thư viện cảnh quay flycam và quy tắc camera movement mặt đất; một cảnh quay 10 giây mặc định chỉ dùng một quỹ đạo camera movement chính.
- Phân loại rủi ro camera movement (thấp / trung bình / cao), tính nhất quán tỷ lệ khung hình của ảnh tham khảo, tối ưu prompt camera movement, mô tả ranh giới khả năng của mô hình.
- Đánh giá riêng vẻ đẹp hình ảnh và độ chính xác thực thi prompt; các hạng mục động không thể xác nhận bằng frame tĩnh phải được đánh dấu là chờ nghiệm thu.

### 3. Cinematic Camera & Storyboard Engine V1.0 - Bậc thầy camera movement và storyboard điện ảnh

- 7 loại cỡ cảnh và 13 loại camera movement (phân biệt rõ chuyển động vật lý của máy quay, optical zoom, rack focus và góc quay).
- Camera Decision Engine (12 bước), tường thuật và bố cục điện ảnh (trục 180 độ, khớp ánh nhìn, nhất quán hướng chuyển động).
- Engine storyboard cho video dài: hỗ trợ 30 / 60 / 90 / 180 giây và thời lượng tùy chỉnh; mỗi cảnh quay xuất ra 15 trường thông tin.
- Hệ thống nhất quán xuyên cảnh quay Continuity Bible, cộng tác nhạc và dựng (BPM và điểm nhịp chỉ được báo cáo khi đo được trong thực tế).

### 4. Life Documentary Engine V1.0 - Bậc thầy tài liệu đời sống

- **Sáu chế độ sáng tạo chính**: góc nhìn người yêu, hơi thở đời thường, hơi ấm gia đình, ký ức thời đại, Vlog đời thường, câu chuyện nhân vật; video ngắn ưu tiên một sự kiện đời sống cốt lõi.
- **Life Decision Engine**: trước tiên xác định nhân vật chính, hành vi cốt lõi, bối cảnh môi trường, mục tiêu cảm xúc và quan hệ nhân quả của sự kiện, sau đó chọn lộ trình kỹ thuật, phương thức quay và tỷ lệ khung hình.
- **Hành vi tự nhiên và tương tác vật lý**: kế thừa khả năng diễn xuất tự nhiên của bậc thầy chân dung; tập trung vào dáng đi, tương tác nhiều người, tiếp xúc tay, đồ ăn, hơi nước và dòng nước.
- **Tính chân thực của môi trường**: phân biệt sự kiện lịch sử, suy luận hợp lý và tái dựng nghệ thuật; khi chưa xác minh, không tuyên bố đã tái hiện chính xác lịch sử thật.
- **Quay tài liệu và hình ảnh thời đại**: quay nhanh bằng điện thoại, first-person POV, home video, phim tài liệu quan sát; phân biệt video băng analog, video kỹ thuật số, phim nhựa và quay bằng điện thoại hiện đại. Home video thập niên 1990 ưu tiên 4:3 và chất liệu video analog ở mức vừa phải.
- **Thẩm mỹ chất da riêng**: tất cả nhân vật thống nhất mặc định Clean Skin; cấm chủ động đề xuất hoặc tự động chuyển sang Natural Skin.
- **Âm thanh môi trường nguyên bản**: mặc định không thêm nhạc nền; nếu khả năng âm thanh chưa được xác minh thì phải nêu rõ, không được hứa chắc chắn sẽ tạo được.

### Cộng tác giữa các module / Module collaboration

Khi chân dung, phong cảnh, camera movement và tài liệu đời sống xuất hiện cùng lúc, module chính được chọn theo mục tiêu sáng tạo chính của người dùng; các module còn lại đóng vai trò hỗ trợ. Mỗi module được nghiệm thu bằng hệ thống riêng - không được trộn điểm.

When portrait, landscape, camera and life documentary work appear together, the main module is chosen by the user's primary creative goal; the others assist. Each module is accepted with its own system - scores are never mixed.

---

## Cấu trúc thư mục / Directory Structure

```
cinematic-video-master/
├── README.md # File này / this file
├── LICENSE # MIT License (giữ nguyên từ dự án gốc)
├── SKILL.md # Skill chính: lối vào gọi, quy tắc điều phối, workflow chung, chuẩn bàn giao
├── CHANGELOG.md # Lịch sử phiên bản và trạng thái xác minh
├── INSTALL-NOTES.md # Hướng dẫn cài đặt và kết luận rà soát
├── .gitignore
└── references/
 ├── ultra-realistic-portrait.md # Module chân dung V1.5 Emotional Realism Edition
 ├── cinematic-landscape.md # Module phong cảnh V1.1
 ├── cinematic-camera-storyboard.md # Module camera movement V1.0
 ├── life-documentary.md # Module tài liệu đời sống V1.0
 ├── prompt-template.md # Mẫu prompt sáu phần và ràng buộc từng module
 ├── consistency.md # Quy tắc nhất quán nhân vật
 ├── model-notes.md # Ranh giới khả năng của mô hình
 └── stitch-workflow.md # Workflow ghép nhiều đoạn
```

Gói phát hành này không bao gồm: hồ sơ thử nghiệm (`cases/`), bản sao lưu cục bộ (`backups/`), hình ảnh / video / âm thanh đã tạo và ảnh tham khảo.

Not included in this release: experiment records (`cases/`), local backups (`backups/`), generated images / videos / audio, and reference photos.

---

## Cài đặt / Installation

### Muse (khuyến nghị / recommended)

1. Clone hoặc tải repository này.
2. Sao chép thư mục `cinematic-video-master` vào thư mục custom skills của bạn, ví dụ thư mục custom-skills (vị trí tùy theo cài đặt - hãy dùng vị trí custom-skills mà Muse của bạn đọc).
3. Không cần cài script, không cần thêm dependency, không cần cấu hình. Skill này thuần văn bản.
4. Nếu môi trường của bạn yêu cầu, hãy khởi động lại hoặc reload skills, sau đó nói một trong các câu lệnh nhanh tiếng Việt bên dưới.

1. Clone or download this repository.
2. Copy the `cinematic-video-master` folder into your custom skills directory, e.g. your custom-skills directory (the location varies by installation - use the custom-skills location your Muse setup reads).
3. No scripts to install, no dependencies to add, no configuration needed. The skill is pure text.
4. Restart or reload skills if your setup requires it, then say one of the Vietnamese quick commands below.

### Ghi chú chung / General notes

- Skill này là file thuần văn bản: không cài đặt hoặc thực thi script bên thứ ba, không gọi dịch vụ bên ngoài.
- Việc tạo, ghép và trích xuất frame video do các công cụ cục bộ sẵn có của Muse thực hiện; khả năng và hạn mức phụ thuộc vào môi trường cũng như gói Muse của bạn.
- This skill is pure text: no scripts, no dependencies, no external services. Video generation itself depends on your Muse environment and plan.

---

## Câu lệnh nhanh tiếng Việt / Vietnamese Quick Commands

Không cần ghi nhớ tên module tiếng Anh hay số phiên bản. Chỉ cần nói:

You do not need to remember English module names or version numbers. Just say:

| Câu lệnh / Command | Module được gọi / Module |
|---|---|
| khởi động bậc thầy chân dung | Ultra-Realistic Portrait Engine V1.5 |
| khởi động bậc thầy chân dung, chất da tự nhiên | module chân dung · Natural Skin |
| khởi động bậc thầy chân dung, chất da cao cấp tinh tế | module chân dung · Luxury Beauty |
| khởi động bậc thầy phong cảnh | Cinematic Landscape Engine V1.1 |
| khởi động bậc thầy camera movement | Cinematic Camera & Storyboard Engine V1.0 |
| khởi động bậc thầy tài liệu đời sống | Life Documentary Engine V1.0 |

---

## Ví dụ kích hoạt bằng ngôn ngữ tự nhiên / Natural-Language Examples

Skill cũng tự động kích hoạt bằng ngôn ngữ tự nhiên - tương đương các câu lệnh nhanh ở trên.

The skill also triggers on plain natural language - the same as the quick commands above.

**Chân dung / Portrait**

- Giúp tôi tạo một video chân dung siêu thực
- Làm một video chân dung siêu thực / giúp tôi làm video cận cảnh chân dung
- Giúp tôi dùng ảnh này để tạo một video chân dung (khi có ảnh tham khảo)

**Phong cảnh / Landscape**

- Giúp tôi tạo một video phong cảnh chuẩn điện ảnh
- Giúp tôi tạo một video flycam siêu thực
- Giúp tôi dùng ảnh phong cảnh này để tạo video

**Camera movement và storyboard / Camera & Storyboard**

- Giúp tôi thiết kế camera movement chuẩn điện ảnh
- Giúp tôi tạo storyboard điện ảnh
- Giúp tôi lên kế hoạch cho video điện ảnh 30 giây
- Giúp tôi thiết kế phương án nối nhiều cảnh quay

**Tài liệu đời sống / Life Documentary**

- Giúp tôi tạo một video tài liệu đời sống
- Giúp tôi ghi lại một khoảnh khắc đời thật / giúp tôi quay một cảnh đời thường
- Giúp tôi tạo video hơi ấm gia đình / giúp tôi tái hiện một ký ức tuổi thơ
- Giúp tôi làm một Vlog đời thường / giúp tôi kể câu chuyện đời sống của một người bình thường

**Workflow điển hình / Typical workflow**

1. Nêu nhu cầu sáng tạo của bạn (thời lượng, tỷ lệ khung hình, ảnh tham khảo, biểu cảm và hành động...).
2. Nhận phương án sáng tạo ngắn gọn và prompt có thể thực thi, xác nhận rồi mới tạo.
3. Sau khi tạo, trích frame để kiểm tra, xác nhận phần nào khớp prompt và phần nào lệch, đồng thời để bạn nghiệm thu cuối cùng âm thanh, lip-sync và chi tiết chuyển động.

---

## Lưu ý sử dụng / Notes

- **Xác nhận trước khi tạo**: khi chưa có xác nhận rõ ràng của bạn, skill không tạo video, không gọi API trả phí và không tiêu hao hạn mức tạo video.
- **Không tự động tạo lại**: sau một lần tạo, dù kết quả có lý tưởng hay không, skill cũng không tự động tạo lại; việc tạo lại phải được bạn xác nhận rõ.
- **Không ghi đè nguyên liệu gốc**: không được ghi đè, xóa hoặc thay thế ảnh tham khảo gốc, video gốc và thành phẩm đã bàn giao; phiên bản mới phải lưu thành file mới.
- **Tên file ảnh tham khảo**: chỉ truyền tên file ASCII; trước khi truyền ảnh phải xác nhận file tồn tại.
- **Thời lượng một clip**: khoảng 10 giây là giới hạn hiện tại của công cụ; thành phẩm dài hơn cần dùng phương án chia đoạn rồi ghép.
- **Kiểm soát chi phí**: nếu cùng một vấn đề sau hai lần thử vẫn không cải thiện, ưu tiên đánh giá lại lộ trình kỹ thuật thay vì tạo lại mù quáng.
- **Không bịa**: chi tiết hình ảnh / âm thanh chưa xác minh thì phải nói là chưa xác minh; frame tĩnh không được mạo nhận là nghiệm thu chuyển động đầy đủ.
- **Confirm before generating**; no automatic regeneration; never overwrite originals; one clip is about 10 seconds - longer films are stitched from segments.

---

## Giới hạn đã biết của mô hình / Known Model Limitations

Trước khi dùng, hãy hiểu rõ đây là ranh giới khả năng của mô hình video nền tảng, không phải lỗi của skill này.

Please read before use - these are limits of the underlying video model, not of this skill.

- **Không cam kết khóa khuôn mặt**: không bảo đảm giữ nguyên toàn bộ chi tiết ảnh tham khảo; nhân vật, trang phục, bối cảnh có thể trôi hoặc nhảy khi qua đoạn khác hoặc đổi hành động.
- **Không bảo đảm camera movement chính xác**: seed ngẫu nhiên không kiểm soát được; các yêu cầu camera movement chính xác như giữ hướng bay cố định tiến về phía trước hay giữ bố cục chưa được hiện thực đầy đủ trong thử nghiệm.
- **Chớp mắt tự nhiên có thể biến thành nhắm mắt kéo dài**: Level 1 chỉ cho phép chớp mắt tự nhiên, nhưng thực nghiệm nhiều lần xuất hiện nhắm mắt liên tục khoảng 1–1,5 giây (xem trạng thái xác minh thực chiến). Đây là giới hạn điều khiển hiện tại của mô hình, **không được tuyên bố là đã giải quyết**.
- **Không bảo đảm thời lượng**: cảnh quay 5 giây từng tạo thành công trong một lần, nhưng thời lượng vẫn không được bảo đảm; không được tuyên bố 5 giây chắc chắn ổn định hơn 10 giây.
- **Không có phân tích âm thanh tự động**: BPM, điểm nhịp và mốc thời gian âm nhạc chỉ có thể báo cáo giá trị đo thực tế khi công cụ thật sự hỗ trợ và đọc thành công; nếu không phải ghi là do người dùng cung cấp hoặc ước lượng.
- **Bối cảnh địa lý do AI nghệ thuật hóa không được dùng làm bằng chứng tái hiện địa lý thật**.

---

## Trạng thái xác minh thực chiến / Validation Status

Tình trạng trung thực tính đến 2026-12-03. Kết quả một mẫu đơn lẻ không bao giờ được trình bày như quy luật chung.

Honest status as of 2026-12-03. Single-sample results are never presented as general rules.

| Module | Phiên bản | Trạng thái / Status |
|---|---|---|
| Ultra-Realistic Portrait Engine | V1.5 Emotional Realism Edition | **Tạm thời không đóng băng, đang chờ xác minh thực chiến**. Level 2 là chế độ ưu tiên cho chân dung thông thường, tình yêu tuổi trẻ, chân dung đời sống và cận cảnh nhân vật đám cưới; Clean Skin đã hoàn thành xác minh thực chiến sơ bộ (ảnh tham khảo + video 10 giây + video 5 giây); Natural Skin và Luxury Beauty **chưa được thực nghiệm**; lần sáng tạo hằng ngày đầu tiên của V1.4 (bên cửa sổ buổi sáng sau mưa, Level 2) đạt được tiến triển nụ cười, kết thúc với khoảng 1,5 giây cười nhắm mắt; chớp mắt tự nhiên vẫn có thể biến thành nhắm mắt kéo dài và được liệt kê là giới hạn điều khiển hiện tại của mô hình. Sáu khả năng chân thực cảm xúc đã có ca tích cực sơ bộ (EXP-EMOTION-001/002/003B/004), nhưng chưa phải xác minh đối chứng nghiêm ngặt; tính nhất quán chất da theo thời gian và first-person POV nghiêm ngặt không bảo đảm thành công trong mọi lần tạo. |
| Cinematic Landscape Engine | V1.1 | **Có thể dùng theo giai đoạn, tạm thời đóng băng**. Đã hoàn thành hai thử nghiệm chính thức (EXP-001, EXP-002), cả hai đều chưa hiện thực đầy đủ yêu cầu giữ hướng bay cố định tiến về phía trước và giữ bố cục; **điều khiển camera movement chính xác chưa vượt qua nghiệm thu thực chiến**. |
| Cinematic Camera & Storyboard Engine | V1.0 | **Chưa trải qua xác minh thực chiến chính thức**. Toàn bộ quy tắc là chiến lược sáng tạo và đề xuất kỹ thuật sơ bộ, không được diễn đạt như kết luận đã xác minh về hiệu năng mô hình. |
| Life Documentary Engine | V1.0 | **Đã vượt qua xác minh thực chiến sơ bộ, tạm thời không đóng băng, không tuyên bố mọi khả năng đã ổn định**. Lần thực chiến chính thức đầu tiên EXP-LIFE-006 (đêm mưa mối tình đầu, chế độ góc nhìn người yêu) đạt nghiệm thu hình ảnh, điểm chủ quan của người dùng 95/100; âm thanh và chuyển động liên tục chưa hoàn thành nghiệm thu độc lập; năm chế độ còn lại chưa xác minh thực chiến; khả năng âm thanh nguyên bản chưa xác minh, không được hứa. |

---

## Nguồn dự án gốc và lời cảm ơn tác giả / Origin & Credits

- **Dự án nền / Base project**: [masonmosen/muse-video-prompt-skill](https://github.com/masonmosen/muse-video-prompt-skill) - tác giả / author **Mason Mosen**, giấy phép MIT.
- Skill này được phát triển độc lập dựa trên dự án đó: giữ lại mẫu prompt sáu phần, ngôn ngữ camera, lập kế hoạch nhiều đoạn và quy trình kiểm tra chất lượng; xóa thiết lập lời thoại giọng Đài Loan mặc định và các hướng dẫn hạn chế khu vực đã lỗi thời; bổ sung bốn module chuyên nghiệp nêu trên.
- Chân thành cảm ơn công lao mã nguồn mở của Mason Mosen. Nếu không có dự án nền của anh ấy, sẽ không có skill này.
- The original project is kept intact separately and is not modified by this skill. This skill is an independent derivative built on top of it.

## Giấy phép mã nguồn mở / License

- Dự án này dùng **MIT License**; toàn văn giấy phép xem tại [`LICENSE`](LICENSE).
- `LICENSE` là nguyên văn giấy phép MIT của dự án gốc (masonmosen/muse-video-prompt-skill), giữ đầy đủ thông báo bản quyền của tác giả gốc: **Copyright (c) 2026 Mason Mosen**.
- Theo yêu cầu của MIT License, thông báo bản quyền và giấy phép nêu trên phải có trong mọi bản sao hoặc phần quan trọng của dự án. Nội dung phái sinh của skill này cũng tuân theo MIT License.
- This project is licensed under the **MIT License** - see [`LICENSE`](LICENSE). The license file is the original project's MIT license, retained verbatim with its copyright notice.

---

## Ghi chú gói phát hành / Release Notes

- Gói phát hành này là bản sao đã chỉnh lý của V2.4; skill đang dùng thực tế không bị chỉnh sửa và các quy tắc sáng tạo cốt lõi không bị thay đổi.
- Đã dọn sạch: đường dẫn tuyệt đối cục bộ, tên file media cá nhân và hash, ID thùng rác, các bản ghi liên quan đến sử dụng cá nhân; hồ sơ thử nghiệm (`cases/`), bản sao lưu cục bộ, video lịch sử và ảnh tham khảo đều không được đưa vào.
- Tham chiếu thư mục `cases/` trong các file module chỉ là quy ước lưu trữ thử nghiệm; các file ca lịch sử cụ thể không có trong gói phát hành này.
- This release package is a cleaned copy of V2.4. The live skill was not modified and no core creative rules were changed.
