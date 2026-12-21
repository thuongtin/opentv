import type { WorkflowTemplateLocalization } from '../../shared/types.ts';

/**
 * Localized card text for the built-in starter templates (shown when the online catalog is
 * empty). The Chinese source stays in `BUILTIN_WORKFLOW_TEMPLATES`; localizeWorkflowTemplate
 * overlays these by locale.
 */
export const BUILTIN_TEMPLATE_I18N: Record<string, Record<string, WorkflowTemplateLocalization>> = {
  'tpl-short-drama-9x16': {
    'en-US': {
      name: '9:16 Urban Suspense Short Drama',
      description: 'Breaks a one-line premise into a 3-act storyboard, chaining Nano Banana 3 keyframes, MiniMax H3 video at 1/10 of the price, Gemini TTS dialogue and a vertical final cut.',
      tags: ['Short drama', 'AI director', '1/10 cost'],
    },
    'vi-VN': {
      name: 'Mẫu phim ngắn đô thị huyền nghi 9:16',
      description: 'Tự động tách một câu ý tưởng thành storyboard 3 hồi, nối keyframe Nano Banana 3, video MiniMax H3 giá chỉ 1/10, thoại Gemini TTS và bản dựng dọc hoàn chỉnh.',
      tags: ['Phim ngắn', 'Đạo diễn AI', 'Chi phí 1/10'],
    },
  },
  'tpl-comic-changan-16x9': {
    'en-US': {
      name: '16:9 Chinese-style Cyberpunk Comic Drama',
      description: 'Turns the script storyboard straight into Chinese-style cyberpunk comic panels (GPT Image 2.5 / Nano Banana 3), then adds MAGI-2 / H3 motion and TTS voiceover into a 16:9 comic drama.',
      tags: ['Comic drama', 'Chinese cyberpunk', 'Toonflow'],
    },
    'vi-VN': {
      name: 'Mẫu truyện tranh động cyberpunk phong cách Trung Hoa 16:9',
      description: 'Biến storyboard kịch bản thành khung truyện cyberpunk phong cách Trung Hoa (GPT Image 2.5 / Nano Banana 3), kết hợp chuyển động MAGI-2 / H3 và lồng tiếng TTS thành phim truyện tranh 16:9.',
      tags: ['Truyện tranh động', 'Cyberpunk Trung Hoa', 'Toonflow'],
    },
  },
  'tpl-digital-human-lipsync': {
    'en-US': {
      name: 'Digital Human Lip-Sync and Dialogue',
      description: 'Generates a presenter portrait as a moving base plate plus TTS dialogue audio, feeds both into a veed/lipsync node for precise lip sync, then outputs the final video.',
      tags: ['Digital human', 'Lip sync', 'Lip-Sync', 'Broadcast'],
    },
    'vi-VN': {
      name: 'Mẫu người ảo khớp khẩu hình và thoại',
      description: 'Tạo chân dung người dẫn thành nền chuyển động cùng âm thanh thoại TTS, đưa cả hai vào node veed/lipsync để khớp khẩu hình chính xác rồi xuất thành phẩm.',
      tags: ['Người ảo', 'Khớp khẩu hình', 'Lip-Sync', 'Dẫn chương trình'],
    },
  },
  'tpl-ab-compare-h3-happywan': {
    'en-US': {
      name: 'H3 vs HappyWan Same-Shot Model Comparison',
      description: 'Branches one keyframe into MiniMax H3 Dev ($0.015/s) and Alibaba HappyWan ($0.045/s) at once, for a one-click A/B blind test of motion quality and cost.',
      tags: ['A/B comparison', 'MiniMax H3', 'HappyWan', 'Model choice'],
    },
    'vi-VN': {
      name: 'Mẫu so sánh hai mô hình H3 và HappyWan trên cùng một cảnh',
      description: 'Rẽ cùng một keyframe sang MiniMax H3 Dev ($0.015/s) và Alibaba HappyWan ($0.045/s), chạy A/B mù chỉ bằng một cú bấm để so chất lượng chuyển động và chi phí.',
      tags: ['So sánh A/B', 'MiniMax H3', 'HappyWan', 'Chọn mô hình'],
    },
  },
};
