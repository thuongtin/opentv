import type { InteractiveTemplateMeta } from '../../../../shared/interactive-types.ts';

/**
 * Vietnamese overlay for interactive film templates. Bundled templates live in
 * `shared/interactive-templates.json` and the rest arrive from the remote catalog
 * (Prism CMS), so the upstream data is never edited: the overlay is looked up by
 * template id, with Han keyed fallbacks for category names and tags. A template that
 * has no entry keeps its original text.
 */
type TemplateText = { title: string; subtitle?: string; description?: string };

const TEMPLATE_TEXT: Record<string, TemplateText> = {
  'ig-three-heirs-shura': {
    title: 'Tu la trường tim đập: Ba chàng tranh sủng',
    subtitle: 'Phim tương tác có âm thanh gốc AI',
    description: 'Phim tương tác ngôn tình đô thị góc nhìn thứ nhất: ba nam thần phong cách khác nhau lần lượt theo đuổi bạn, có thanh hảo cảm HUD, kéo thả tín vật trong bữa tối nến và tuyến ẩn nữ chính tự lập. Mở khóa 5 kết thúc ngọt ngào và giàu sang.',
  },
  'ig-silent-wedding-hall': {
    title: 'Hỷ đường lặng im: Cuộc gọi nửa đêm',
    subtitle: 'Phim huyền nghi dọc chân thực',
    description: 'Phim tương tác huyền nghi dân gian Trung Hoa dọc 9:16: chọn điểm chạm ở bốn hướng trong hỷ đường nến đỏ, bấm liên tục để thoát khỏi giếng cạn, đếm ngược sinh tử 8 giây lúc giờ Tý. Lần theo manh mối để mở khóa 5 kết thúc huyền nghi.',
  },
  'midnight-station': {
    title: 'Chuyến tàu cuối đêm',
    subtitle: 'Sau nửa đêm, mọi chuyến tàu đều chạy về hôm qua.',
    description: 'Cô em gái mất tích mười năm đứng dưới mưa, đưa bạn một tấm vé chỉ có chiều đi. Bạn có đúng một chuyến tàu để làm rõ sự thật năm xưa.',
  },
  'palace-reborn-vertical': {
    title: 'Biến cố kim loan',
    subtitle: 'Trở lại đêm bị ban chết, chỉ còn tám giây trước khi đóng ấn.',
    description: 'Có kẻ đã tráo di chiếu ngay trước ngự tiền. Bạn sẽ đoạt ấn giữa triều đường, hay ép người cầm bút tự nói ra kẻ chủ mưu?',
  },
  'neon-rain-drama': {
    title: 'Đêm mưa neon: Lựa chọn con chip',
    subtitle: 'Nhặt được con chip ký ức phát sáng trong hẻm mưa, bạn có 30 giây để quyết định số phận của nó.',
    description: 'Phim ngắn tương tác dọc 9:16 dựng từ video AI quay thật của OpenTV, trải nghiệm lựa chọn bằng nút kiểu phim ngắn kinh điển với nhiều nhánh kết thúc.',
  },
  'fork-road': {
    title: 'Ngã ba đường',
    subtitle: 'Một bức thư, hai con đường.',
    description: 'Theo chân người đưa thư, chọn giữa tiếng chuông và đom đóm để đến hai điểm cuối khác nhau.',
  },
  'quiz-gauntlet': {
    title: 'Ba chặng vượt ải tính giờ',
    subtitle: 'Mỗi câu tám giây, thắp sáng đài thiên văn.',
    description: 'Trả lời đúng liên tiếp ba câu thiên văn để giành quán quân; sai hoặc hết giờ là phải quay về.',
  },
  'personality-test': {
    title: 'Trắc nghiệm tính cách ẩn',
    subtitle: 'Sống một ngày theo đúng kiểu của bạn.',
    description: 'Từ đi làm đến bữa tối, ba lựa chọn đời thường lặng lẽ cộng điểm, cuối cùng hé lộ chân dung tính cách của bạn.',
  },
  'unboxing-showcase': {
    title: 'Mở hộp sản phẩm mới tương tác',
    subtitle: 'Bóc seal, thắp sáng, chọn màu bạn thích.',
    description: 'Chạm vào tem niêm phong hộp quà, chạm liên tục ba lần để đánh thức loa, rồi chọn màu yêu thích để xem chi tiết.',
  },
};

/** Genre / category labels, keyed by the label the server sends (Chinese or English). */
const CATEGORY: Record<string, string> = {
  '恋爱': 'Ngôn tình',
  '悬疑': 'Huyền nghi',
  '古风': 'Cổ trang',
  '科幻': 'Khoa học viễn tưởng',
  '冒险': 'Phiêu lưu',
  '测评': 'Đánh giá',
  '营销': 'Marketing',
  '短剧': 'Phim ngắn',
  Romance: 'Ngôn tình',
  Suspense: 'Huyền nghi',
  Historical: 'Cổ trang',
  'Sci-Fi': 'Khoa học viễn tưởng',
  Adventure: 'Phiêu lưu',
  Quiz: 'Đánh giá',
};

const TAG: Record<string, string> = {
  'AI原声真片': 'Phim thật AI có tiếng gốc',
  '好感度': 'Hảo cảm',
  '信物拖拽': 'Kéo thả tín vật',
  '多结局': 'Nhiều kết thúc',
  '画面点选': 'Chọn điểm trên khung hình',
  '连点挑战': 'Thử thách bấm liên tục',
  '8秒倒计时': 'Đếm ngược 8 giây',
  '信任度': 'Độ tin cậy',
  '隐藏结局': 'Kết thúc ẩn',
  '角色操控': 'Điều khiển nhân vật',
  '悬疑': 'Huyền nghi',
  '重生': 'Trọng sinh',
  '宫廷': 'Cung đình',
  '限时抉择': 'Quyết định giới hạn thời gian',
  'AI实拍视频': 'Video AI quay thật',
  '短剧模式': 'Chế độ phim ngắn',
  '赛博悬疑': 'Huyền nghi cyberpunk',
  '分支选择': 'Rẽ nhánh lựa chọn',
  '入门模板': 'Mẫu nhập môn',
  '二选一': 'Chọn một trong hai',
  '限时选择': 'Chọn trong thời hạn',
  '答题闯关': 'Vượt ải trả lời câu hỏi',
  '知识互动': 'Tương tác kiến thức',
  '隐藏数值': 'Chỉ số ẩn',
  '多结局测评': 'Trắc nghiệm nhiều kết thúc',
  '画面点击': 'Chạm vào khung hình',
  '快速连点': 'Bấm liên tục nhanh',
  '种草营销': 'Marketing gợi mua',
  'AI 原声真片': 'Phim thật AI có tiếng gốc',
  '竖屏悬疑真片': 'Phim huyền nghi dọc chân thực',
  'AI Video': 'Video AI',
  'AI Sound Film': 'Phim thật AI có tiếng gốc',
  'Vertical Thriller': 'Phim huyền nghi dọc chân thực',
  'Affection HUD': 'Hảo cảm',
  'Prop Drag': 'Kéo thả tín vật',
  '5 Endings': '5 kết thúc',
  Hotspots: 'Chọn điểm trên khung hình',
  '8s Countdown': 'Đếm ngược 8 giây',
};

const HAN = /[\u3400-\u9fff]/;

function mapTag(value: string): string {
  return TAG[value] ?? value;
}

/** Returns Vietnamese display fields for a template, leaving unknown ones untouched. */
export function localizeInteractiveTemplateForVi(template: InteractiveTemplateMeta): InteractiveTemplateMeta {
  const text = TEMPLATE_TEXT[template.id];
  const category = template.category ? (CATEGORY[template.category] ?? template.category) : template.category;
  return {
    ...template,
    title: text?.title ?? template.title,
    subtitle: text?.subtitle ?? (template.subtitle ? mapTag(template.subtitle) : template.subtitle),
    description: text?.description ?? template.description,
    tags: template.tags.map(mapTag),
    ...(category ? { category } : {}),
  };
}

export function localizeInteractiveTemplatesForVi(templates: InteractiveTemplateMeta[]): InteractiveTemplateMeta[] {
  return templates.map(localizeInteractiveTemplateForVi);
}

/** Han text that a localized template still shows, for tests and diagnostics. */
export function templateHanLeftovers(template: InteractiveTemplateMeta): string[] {
  return [template.title, template.subtitle, template.description, template.category, ...template.tags]
    .filter((value): value is string => typeof value === 'string' && HAN.test(value));
}
