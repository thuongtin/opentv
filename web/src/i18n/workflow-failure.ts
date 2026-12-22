import type { Locale } from './locale.ts';

const summary: Record<Locale, (failed: string, skipped: string) => string> = {
  'zh-CN': (failed, skipped) => `${failed} 个节点失败，跳过 ${skipped} 个依赖节点。请重试 `,
  'en-US': (failed, skipped) =>
    `${failed} ${failed === '1' ? 'node' : 'nodes'} failed. ${skipped} dependent ${skipped === '1' ? 'node' : 'nodes'} skipped. Retry `,
  'ja-JP': (failed, skipped) => `${failed} 個のノードが失敗し、依存する ${skipped} 個のノードをスキップしました。再試行してください：`,
  'ko-KR': (failed, skipped) => `노드 ${failed}개가 실패하여 종속 노드 ${skipped}개를 건너뛰었습니다. 다시 시도하세요: `,
  'vi-VN': (failed, skipped) => `${failed} node thất bại, bỏ qua ${skipped} node phụ thuộc. Hãy thử lại `,
};

// Persisted workflow failures have a server-generated prefix followed by a user-defined node label.
export function localizeWorkflowSummary(message: string, locale: Locale) {
  return message.replace(/^(\d+) 个节点失败，跳过 (\d+) 个依赖节点。请重试 /,
    (_, failed, skipped) => summary[locale](failed, skipped));
}
