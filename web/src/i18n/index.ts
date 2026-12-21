import { jaStageActors, koStageActors } from './stage3d.ts';
import { en as enBase } from './en.ts';
import { zh as zhBase } from './zh.ts';
import { enCanvasDraft, zhCanvasDraft } from './canvas-draft.ts';
import { musePoolText } from './muse-pool.ts';
import { openskydiveJa, voiceCompanionKo, voiceCompanionJa, openskydiveKo } from './openskydive.ts';
import {
  enSeedanceBanner,
  jaSeedanceBanner,
  koSeedanceBanner,
  zhSeedanceBanner,
} from './seedance-banner.ts';
import { isVietnamese, viTree } from './vi/runtime.ts';
import type { Locale } from './locale.ts';
export type { Locale } from './locale.ts';

const en = { ...enBase, canvasDraft: enCanvasDraft, seedanceBanner: enSeedanceBanner, musePool: musePoolText('en-US') };
const zh = { ...zhBase, canvasDraft: zhCanvasDraft, seedanceBanner: zhSeedanceBanner, musePool: musePoolText('zh-CN') };
export type TranslationDict = typeof zh;

const jaNavigation = {
  cloudBalanceLabel: 'クラウド残高', apiBalanceLabel: 'API 残高',
  home: 'ホーム', projects: 'プロジェクト', assets: '素材', plugins: 'プラグイン',
  community: 'コミュニティ', academy: 'アカデミー', featured: 'おすすめ', challenge: 'クリエイターチャレンジ',
  language: '言語', feedback: 'フィードバック', settings: '設定', signIn: 'OpenDesign でログイン',
  signOut: 'ログアウト', byokMode: 'ローカル API キー', help: 'ヘルプ', shortcuts: 'ショートカット',
  darkMode: 'ダークモード', lightMode: 'ライトモード', newProject: '新規プロジェクト', projectSwitcher: 'プロジェクトを切り替える',
} satisfies Partial<Record<keyof typeof en.app, string>>;
const koNavigation = {
  cloudBalanceLabel: '클라우드 잔액', apiBalanceLabel: 'API 잔액',
  home: '홈', projects: '프로젝트', assets: '에셋', plugins: '플러그인',
  community: '커뮤니티', academy: '아카데미', featured: '추천', challenge: '크리에이터 챌린지',
  language: '언어', feedback: '피드백', settings: '설정', signIn: 'OpenDesign으로 로그인',
  signOut: '로그아웃', byokMode: '로컬 API 키', help: '도움말', shortcuts: '단축키',
  darkMode: '다크 모드', lightMode: '라이트 모드', newProject: '새 프로젝트', projectSwitcher: '프로젝트 전환',
} satisfies Partial<Record<keyof typeof en.app, string>>;

export const navigationOverrides = { 'ja-JP': jaNavigation, 'ko-KR': koNavigation };
const ja = { ...en,
  invalidScultaOutput: (format: string) => `生成された ${format} ファイルの形式が無効なため保存されませんでした。モデリングツールのバージョンを確認して再試行してください。`,
  emptyScultaOutput: (format: string) => `生成された ${format} ファイルが空のため保存されませんでした。モデルを確認して再試行してください。`,
  plugins: { ...en.plugins, repair: '修復', staleSession: 'HTTP セッションの認証情報またはアドレスが無効です。「修復」を選んでこのアプリに再接続してください。' },
  desktopControls: { projects: '開いているプロジェクト', model: 'モデル名', script: 'モデリングスクリプト' },
  openskydive: openskydiveJa,
  voiceCompanion: voiceCompanionJa,
  stageActors: jaStageActors,
  seedanceBanner: jaSeedanceBanner,
  musePool: musePoolText('ja-JP'),
  review: { captions: '字幕', version: 'バージョン', download: 'ダウンロード' },
  agentStatus: {
    step: '毎回確認', auto: '自動承認', change: '承認方法を変更',
    unread: (count: number) => `未読 ${count} 件`,
  },
  app: { ...en.app,
  mediaPreview: { original: 'オリジナルをプレビュー', insertHint: 'キャンバスにドラッグするか、＋をクリックして追加', add: 'キャンバスに追加', saved: '保存しました', failed: 'ファイルを保存できませんでした。もう一度お試しください。' },
  ...jaNavigation,
} };
const ko = { ...en,
  invalidScultaOutput: (format: string) => `생성된 ${format} 파일 형식이 잘못되어 저장되지 않았습니다. 모델링 도구 버전을 확인하고 다시 시도하세요.`,
  emptyScultaOutput: (format: string) => `생성된 ${format} 파일이 비어 있어 저장되지 않았습니다. 모델을 확인하고 다시 시도하세요.`,
  plugins: { ...en.plugins, repair: '복구', staleSession: 'HTTP 세션 인증 정보 또는 주소가 유효하지 않습니다. ‘복구’를 선택해 이 앱에 다시 연결하세요.' },
  desktopControls: { projects: '열린 프로젝트', model: '모델 이름', script: '모델링 스크립트' },
  openskydive: openskydiveKo,
  voiceCompanion: voiceCompanionKo,
  stageActors: koStageActors,
  seedanceBanner: koSeedanceBanner,
  musePool: musePoolText('ko-KR'),
  review: { captions: '자막', version: '버전', download: '다운로드' },
  agentStatus: {
    step: '단계별 확인', auto: '자동 승인', change: '승인 방식 변경',
    unread: (count: number) => `읽지 않음 ${count}개`,
  },
  app: { ...en.app,
  mediaPreview: { original: '원본 미리보기', insertHint: '캔버스로 드래그하거나 +를 클릭하여 추가', add: '캔버스에 추가', saved: '저장됨', failed: '파일을 저장하지 못했습니다. 다시 시도해 주세요.' },
  ...koNavigation,
} };
// Vietnamese is derived from the English dictionary through the en -> vi catalog,
// so upstream copy changes only need a catalog entry (see docs/i18n-vi.md).
const vi = viTree(en, {
  musePool: musePoolText('vi-VN'),
  invalidScultaOutput: (format: string) => `Công cụ dựng model đã tạo tệp ${format} không hợp lệ. Chưa lưu gì. Hãy kiểm tra phiên bản công cụ và thử lại.`,
  emptyScultaOutput: (format: string) => `Tệp ${format} được tạo ra bị trống. Chưa lưu gì. Hãy kiểm tra model và thử lại.`,
  stageActors: { limit: (count: number) => `Tối đa ${count} diễn viên blocking` },
  agentStatus: { unread: (count: number) => `${count} chưa đọc` },
  app: {
    workspaceRemoved: (name: string) => `Workspace trước đây của bạn không còn khả dụng. Hãy xác nhận “${name}” cho các khoản phí tạo nội dung sau này. Xác nhận là miễn phí.`,
    verifyBillingWorkspace: (name: string) => `Mở liên kết là miễn phí. Hãy xác nhận “${name}” trước khi thanh toán.`,
    runOtherBranches: (count: number) => `Thao tác này cũng sẽ chạy ${count} node ở các nhánh khác. Có thể phát sinh thêm phí. Tiếp tục?`,
  },
  workspace: {
    cloudBalanceTooltip: (kind: string, name: string, bal: string, spend: string) => `Số dư đám mây OpenDesign (${kind}: ${name} ${bal}) · Chi tiêu dự án ước tính ${spend}`,
    projectSpendTooltip: (spend: string) => `Chi tiêu dự án cục bộ ước tính ${spend} (không phải số dư đám mây)`,
    creditsBreakdown: (plan: string, credits: string) => `Gói ${plan} · Credit ${credits}`,
    billedToWorkspace: (kind: string, name: string) => `Tính phí vào: ${kind} “${name}”`,
    switchedWorkspaceToast: (kind: string, name: string, bal: string) => `Đã chuyển sang ${kind}: ${name}${bal}`,
    regenerateNodes: (count: number) => `Tạo lại ${count} node`,
    regenerateNodeHint: (reason?: string) => `${reason || 'Đầu vào đã thay đổi'}. Chỉ tạo lại node này.`,
  },
  seedanceBanner: { toastFallback: (modelName: string) => `Đã mở một node video (đã chọn ${modelName} cho tới khi 2.6 ra mắt). Hãy chỉnh prompt và tạo.` },
});
const dictionaries = { 'zh-CN': zh, 'en-US': en, 'ja-JP': ja, 'ko-KR': ko, 'vi-VN': vi };
export function getTranslations(locale: Locale): TranslationDict {
  return dictionaries[locale] as unknown as TranslationDict;
}
/** Locale for components that only receive an `isZh` flag: Vietnamese when the UI is Vietnamese. */
export function localeForZhFlag(isZh: boolean): Locale {
  return isZh ? 'zh-CN' : isVietnamese() ? 'vi-VN' : 'en-US';
}
export { zh, en };
