import assert from 'node:assert/strict';
import test from 'node:test';
import interactiveCopy from '../shared/interactive-copy.json' with { type: 'json' };
import dshTextErrors from '../shared/dsh-text-errors.json' with { type: 'json' };
import videoErrorCopy from '../shared/video-error-copy.json' with { type: 'json' };
import serverErrorCopy from '../web/src/i18n/server-error-copy.json' with { type: 'json' };
import { setInteractiveCopyLocale } from '../shared/interactive-copy-locale.ts';
import { createBlankStory } from '../shared/interactive-templates.ts';
import { createPlaySession, stepPlaySession } from '../shared/interactive-engine.ts';
import { videoDownloadFailureMessage } from '../shared/video-download-error.ts';
import { formatUserError } from '../web/src/utils/errorDisplay.ts';

const HAN = /[\u3400-\u9fff]/;

function leaves(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') for (const child of Object.values(value)) leaves(child, out);
  return out;
}

test('interactive copy has complete en-US and vi-VN blocks without Han text', () => {
  for (const [base, locales] of [
    [interactiveCopy.engine, interactiveCopy.engineLocales],
    [interactiveCopy.story, interactiveCopy.storyLocales],
    [interactiveCopy.validation, interactiveCopy.validationLocales],
  ] as const) {
    for (const locale of ['en-US', 'vi-VN'] as const) {
      const block = locales[locale] as Record<string, unknown>;
      assert.deepEqual(Object.keys(block).sort(), Object.keys(base).sort(), locale);
      assert.deepEqual(leaves(block).filter(text => HAN.test(text)), [], locale);
    }
  }
});

test('video and DSH error copy carry vi-VN without Han text', () => {
  // Upstream nests some groups (video-error-copy.json `upscale`); every leaf block still needs vi-VN.
  const blocks = (groups: object[]): Record<string, string>[] => groups.flatMap(group =>
    Object.values(group).every(value => typeof value === 'string') ? [group as Record<string, string>] : blocks(Object.values(group)));
  for (const group of blocks([...Object.values(videoErrorCopy), ...Object.values(dshTextErrors)])) {
    assert.ok(group['vi-VN'] && !HAN.test(group['vi-VN']), JSON.stringify(group));
  }
  assert.match(videoDownloadFailureMessage('vi-VN'), /Video đã tạo xong/);
});

test('engine labels and server story defaults follow the locale', () => {
  const story = createBlankStory({ projectId: 'p' });
  assert.equal(story.title, 'Phim tương tác chưa đặt tên');
  assert.equal(createBlankStory({ projectId: 'p', locale: 'zh-CN' }).title, interactiveCopy.story.untitled);
  try {
    for (const [locale, expected] of [['vi-VN', 'Bắt đầu phát'], ['en-US', 'Playback started'], ['zh-CN', '开始播放']] as const) {
      setInteractiveCopyLocale(locale);
      const session = createPlaySession(story);
      const step = stepPlaySession(story, session, { type: 'start' } as never);
      assert.ok(JSON.stringify(step).includes(expected), `${locale}: ${expected}`);
    }
  } finally {
    setInteractiveCopyLocale('zh-CN');
  }
});

test('server errors with Han text never reach a non-Chinese UI', () => {
  for (const locale of ['vi-VN', 'en-US'] as const) {
    for (const row of serverErrorCopy as { match: string; en: string; vi: string; regex?: boolean }[]) {
      assert.ok(!HAN.test(row.en) && !HAN.test(row.vi), row.match);
    }
    const samples = [
      'Volcengine Ark API key is missing. 请在模型供应商设置中启用火山方舟并配置 API Key。',
      '请先指定视频模型。',
      'Video order unavailable / 视频订单不可用',
      '某个完全未知的中文错误信息',
      '请上传一张角色图片。',
    ];
    for (const raw of samples) assert.ok(!HAN.test(formatUserError(new Error(raw), locale)), `${locale}: ${raw}`);
  }
  assert.equal(formatUserError(new Error('请先指定视频模型。'), 'vi-VN'), 'Hãy chọn model video trước.');
  assert.equal(formatUserError(new Error('请先指定视频模型。'), 'en-US'), 'Choose a video model first.');
  assert.equal(formatUserError(new Error('请先指定视频模型。'), 'zh-CN'), '请先指定视频模型。');
});

test('price units are localized in the display layer only', async () => {
  const { displayPriceLabel } = await import('../web/src/utils/priceLabel.ts');
  assert.equal(displayPriceLabel('$0.04/张', 'vi-VN'), '$0.04/ảnh');
  assert.equal(displayPriceLabel('$0.1/次', 'vi-VN'), '$0.1/lần');
  assert.equal(displayPriceLabel('$0.2/首', 'vi-VN'), '$0.2/bài');
  assert.equal(displayPriceLabel('$0.04/张', 'en-US'), '$0.04/image');
  assert.equal(displayPriceLabel('$0.2/首', 'en-US'), '$0.2/song');
  assert.equal(displayPriceLabel('$0.04/张', 'zh-CN'), '$0.04/张');
  assert.equal(displayPriceLabel(undefined, 'vi-VN'), undefined);
});

test('terminal job messages keep completion semantics', async () => {
  const { localizeJobMessage } = await import('../web/src/utils/jobMessage.ts');
  assert.equal(localizeJobMessage('\u5df2\u5b8c\u6210', 'vi-VN'), 'Đã hoàn tất');
  assert.equal(localizeJobMessage('\u5df2\u5b8c\u6210', 'en-US'), 'Completed');
  assert.equal(localizeJobMessage('\u5df2\u53d6\u6d88', 'vi-VN'), 'Đã hủy');
  assert.equal(localizeJobMessage('\u751f\u6210\u5b8c\u6210', 'en-US'), 'Generation complete');
});

test('running job progress lines are localized and never leak Han or provider English', async () => {
  const { localizeJobMessage } = await import('../web/src/utils/jobMessage.ts');
  const { containsHan } = await import('../web/src/utils/serverErrorCopy.ts');
  const lines = [
    '生成图片中 (Generating image via Muse Pool gateway... · 0s)...',
    '生成视频中 (processing · 12s)...',
    '生成视频中 (queued · 3s)...',
    '云端生成中（已等待 1 分 5 秒）',
    '已提交云端，正在排队生成视频...',
    '视频已生成，正在下载成片...',
    'Muse Pool rendering 40% (running)...',
    'Waiting for Muse Accounts to reconnect. Keep Muse Accounts open...',
    '正在执行 Image...',
    '已完成 2/5 个节点',
    'submitting',
    'Some unknown provider status text',
  ];
  for (const raw of lines) {
    for (const locale of ['vi-VN', 'en-US']) {
      const out = localizeJobMessage(raw, locale)!;
      assert.ok(out && !containsHan(out), `${locale}: ${raw} -> ${out}`);
      if (locale === 'vi-VN') assert.doesNotMatch(out, /gateway|Generating image|rendering/i, out);
    }
  }
  assert.equal(
    localizeJobMessage('生成图片中 (Generating image via Muse Pool gateway... · 0s)...', 'vi-VN'),
    'Đang tạo ảnh (qua Muse Pool · 0 giây)...',
  );
  assert.equal(localizeJobMessage('云端生成中（已等待 1 分 5 秒）', 'vi-VN'), 'Đám mây đang tạo (đã chờ 1 phút 5 giây)');
  assert.equal(localizeJobMessage('生成图片中 (x · 0s)...', 'zh-CN'), '生成图片中 (x · 0s)...');
});

test('agent panel tool rows read as Vietnamese at vi-VN and never show raw tool ids or Han', async () => {
  const { registerLocaleReader } = await import('../web/src/i18n/vi/runtime.ts');
  const { classifyAgentTool, formatAgentToolSummary, localizeAgentToolLabel } = await import('../shared/agent-utils.ts');
  const { formatStepDuration, formatWorkingElapsed } = await import('../web/src/utils/agentDuration.ts');
  const { withAgentLanguageInstruction, agentLanguageInstruction } = await import('../server/agents/language-instruction.ts');
  let locale = 'vi-VN';
  registerLocaleReader(() => locale);
  const session = [
    { tool: 'opentv_get_job', args: { jobId: 'job-242c' }, summary: '\u4efb\u52a1 job-242c' },
    { tool: 'opentv_list_jobs', args: {}, summary: undefined },
    { tool: 'opentv_inspect_media', args: {}, summary: '\u8282\u70b9 node-1' },
    { tool: 'opentv_add_node', args: { label: 'Cảnh 1' }, summary: 'Cảnh 1' },
    { tool: 'Bash', args: { command: 'sleep 180' }, summary: 'Bash completed with no output' },
  ];
  for (const call of session) {
    const classified = classifyAgentTool(call.tool, call.args);
    const label = localizeAgentToolLabel(classified.label, false);
    const summary = call.summary ? formatAgentToolSummary({ tool: call.tool, summary: call.summary }, false) : '';
    for (const text of [label, summary ?? '']) {
      assert.ok(!HAN.test(text), text);
      assert.doesNotMatch(text, /opentv get|opentv list|completed with no output/i, text);
    }
  }
  assert.equal(localizeAgentToolLabel(classifyAgentTool('opentv_get_job', {}).label, false), 'Kiểm tra job');
  assert.equal(formatAgentToolSummary({ tool: 'opentv_get_job', summary: '\u4efb\u52a1 job-242c' }, false), 'Job job-242c');
  assert.equal(formatAgentToolSummary({ tool: 'Bash', summary: 'Bash completed with no output' }, false), 'Hoàn tất, không có đầu ra');
  assert.equal(formatStepDuration(185_000, 'vi-VN'), '3 phút 5 giây');
  assert.equal(formatWorkingElapsed(4_000, 'en-US'), '4s');
  locale = 'en-US';
  assert.equal(localizeAgentToolLabel(classifyAgentTool('opentv_get_job', {}).label, false), 'Checked job status');
  assert.equal(formatAgentToolSummary({ tool: 'opentv_get_job', summary: '\u4efb\u52a1 job-242c' }, false), 'Job job-242c');
  assert.match(withAgentLanguageInstruction('base', 'vi-VN'), /^base\n\n.*tiếng Việt/);
  assert.match(withAgentLanguageInstruction('base', 'en-US'), /English/);
  assert.equal(withAgentLanguageInstruction('base', 'zh-CN'), 'base');
  assert.equal(agentLanguageInstruction(undefined), '');
});

test('built-in starter templates carry en-US and vi-VN card text', async () => {
  const { BUILTIN_WORKFLOW_TEMPLATES } = await import('../server/projects/templates.ts');
  const { BUILTIN_TEMPLATE_I18N } = await import('../server/projects/builtin-template-i18n.ts');
  const { localizeWorkflowTemplate } = await import('../server/projects/templates-interactive.ts');
  for (const template of BUILTIN_WORKFLOW_TEMPLATES) {
    const entry = BUILTIN_TEMPLATE_I18N[template.id];
    assert.ok(entry, template.id);
    for (const locale of ['en-US', 'vi-VN']) {
      const text = entry[locale]!;
      assert.ok(text.name && text.description && text.tags?.length, `${template.id} ${locale}`);
      assert.deepEqual(leaves(text).filter(value => HAN.test(value)), []);
      const localized = localizeWorkflowTemplate({ ...template, i18n: entry }, locale);
      assert.equal(localized.name, text.name);
    }
  }
});
