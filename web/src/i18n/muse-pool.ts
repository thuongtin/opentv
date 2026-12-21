import type { Locale } from './locale.ts';

export interface MusePoolCopy {
  title: string;
  subtitle: string;
  gateway: string;
  status: string;
  checking: string;
  connected: string;
  paused: string;
  unreachable: string;
  unauthorized: string;
  invalid: string;
  httpError: (status: number) => string;
  openHint: string;
  readyAccounts: string;
  accountsValue: (ready: string, total: string) => string;
  cooldown: string;
  runningJobs: string;
  concurrency: string;
  refresh: string;
  models: string;
  text: string;
  image: string;
  video: (durations: string) => string;
}

// vi-VN is listed ahead of the locale itself so the copy is ready when the Vietnamese locale lands.
const text = {
  'en-US': {
    title: 'Muse Pool gateway',
    subtitle: 'Runs through the accounts signed in to Muse Accounts on this Mac. No cloud cost.',
    gateway: 'Gateway address',
    status: 'Status',
    checking: 'Checking...',
    connected: 'Connected',
    paused: 'Connected, pool paused',
    unreachable: 'Muse Accounts is not running',
    unauthorized: 'The gateway rejected the saved API key',
    invalid: 'The gateway sent a response that could not be read',
    httpError: status => `The gateway returned HTTP ${status}`,
    openHint: 'Open Muse Accounts on this Mac to start the gateway, then press Test.',
    readyAccounts: 'Ready accounts',
    accountsValue: (ready, total) => `${ready} of ${total}`,
    cooldown: 'Cooling down',
    runningJobs: 'Running jobs',
    concurrency: 'Parallel limit',
    refresh: 'Refresh',
    models: 'Models and capabilities',
    text: 'Text, chat and storyboards',
    image: 'Images from text or reference images',
    video: durations => `Video with audio, ${durations} seconds`,
  },
  'zh-CN': {
    title: 'Muse Pool 网关',
    subtitle: '通过本机 Muse Accounts 中已登录的账号运行，无云端费用。',
    gateway: '网关地址',
    status: '状态',
    checking: '检测中...',
    connected: '已连接',
    paused: '已连接，账号池已暂停',
    unreachable: 'Muse Accounts 未运行',
    unauthorized: '网关拒绝了已保存的 API Key',
    invalid: '网关返回的内容无法解析',
    httpError: status => `网关返回 HTTP ${status}`,
    openHint: '请在本机打开 Muse Accounts 启动网关，然后点击测试连接。',
    readyAccounts: '可用账号',
    accountsValue: (ready, total) => `${ready} / ${total}`,
    cooldown: '冷却中',
    runningJobs: '运行中任务',
    concurrency: '并发上限',
    refresh: '刷新',
    models: '模型与能力',
    text: '文本、对话与分镜',
    image: '文生图或参考图生图',
    video: durations => `带音频视频，${durations} 秒`,
  },
  'ja-JP': {
    title: 'Muse Pool ゲートウェイ',
    subtitle: 'この Mac の Muse Accounts にサインインしたアカウントで実行します。クラウド費用はかかりません。',
    gateway: 'ゲートウェイのアドレス',
    status: '状態',
    checking: '確認中...',
    connected: '接続済み',
    paused: '接続済み、プールは一時停止中',
    unreachable: 'Muse Accounts が起動していません',
    unauthorized: 'ゲートウェイが保存済みの API キーを拒否しました',
    invalid: 'ゲートウェイの応答を読み取れませんでした',
    httpError: status => `ゲートウェイが HTTP ${status} を返しました`,
    openHint: 'この Mac で Muse Accounts を開いてゲートウェイを起動し、テストを押してください。',
    readyAccounts: '利用可能なアカウント',
    accountsValue: (ready, total) => `${ready} / ${total}`,
    cooldown: 'クールダウン中',
    runningJobs: '実行中のジョブ',
    concurrency: '同時実行の上限',
    refresh: '更新',
    models: 'モデルと機能',
    text: 'テキスト、チャット、絵コンテ',
    image: 'テキストまたは参照画像から画像生成',
    video: durations => `音声付き動画、${durations} 秒`,
  },
  'ko-KR': {
    title: 'Muse Pool 게이트웨이',
    subtitle: '이 Mac의 Muse Accounts에 로그인한 계정으로 실행됩니다. 클라우드 비용이 없습니다.',
    gateway: '게이트웨이 주소',
    status: '상태',
    checking: '확인 중...',
    connected: '연결됨',
    paused: '연결됨, 풀 일시 중지',
    unreachable: 'Muse Accounts가 실행 중이 아닙니다',
    unauthorized: '게이트웨이가 저장된 API 키를 거부했습니다',
    invalid: '게이트웨이 응답을 읽을 수 없습니다',
    httpError: status => `게이트웨이가 HTTP ${status}을(를) 반환했습니다`,
    openHint: '이 Mac에서 Muse Accounts를 열어 게이트웨이를 시작한 다음 테스트를 누르세요.',
    readyAccounts: '사용 가능한 계정',
    accountsValue: (ready, total) => `${ready} / ${total}`,
    cooldown: '쿨다운 중',
    runningJobs: '실행 중인 작업',
    concurrency: '동시 실행 한도',
    refresh: '새로 고침',
    models: '모델 및 기능',
    text: '텍스트, 채팅, 스토리보드',
    image: '텍스트 또는 참조 이미지로 이미지 생성',
    video: durations => `오디오 포함 동영상, ${durations}초`,
  },
  'vi-VN': {
    title: 'Cổng Muse Pool',
    subtitle: 'Chạy bằng các tài khoản đã đăng nhập trong Muse Accounts trên máy Mac này. Không tốn phí đám mây.',
    gateway: 'Địa chỉ cổng',
    status: 'Trạng thái',
    checking: 'Đang kiểm tra...',
    connected: 'Đã kết nối',
    paused: 'Đã kết nối, pool đang tạm dừng',
    unreachable: 'Muse Accounts chưa chạy',
    unauthorized: 'Cổng từ chối API key đã lưu',
    invalid: 'Không đọc được phản hồi từ cổng',
    httpError: status => `Cổng trả về HTTP ${status}`,
    openHint: 'Mở Muse Accounts trên máy Mac này để khởi động cổng, rồi bấm Kiểm tra.',
    readyAccounts: 'Tài khoản sẵn sàng',
    accountsValue: (ready, total) => `${ready} / ${total}`,
    cooldown: 'Đang chờ hồi',
    runningJobs: 'Job đang chạy',
    concurrency: 'Giới hạn song song',
    refresh: 'Làm mới',
    models: 'Model và khả năng',
    text: 'Văn bản, trò chuyện và kịch bản phân cảnh',
    image: 'Tạo ảnh từ văn bản hoặc ảnh tham chiếu',
    video: durations => `Video có âm thanh, ${durations} giây`,
  },
} satisfies Record<Locale | 'vi-VN', MusePoolCopy>;

export function musePoolText(locale: string): MusePoolCopy {
  return (text as Record<string, MusePoolCopy>)[locale] ?? text['en-US'];
}
