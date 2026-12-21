import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTestViteModuleLoader } from './helpers/vite-loader.ts';

test('DSH session failures use the current UI language even for stored mixed messages', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { AgentErrorNotice } = await vite.ssrLoadModule('/src/components/agent/AgentFeedback.tsx');
  const { initializeStore } = await vite.ssrLoadModule('/src/store/useAppStore.ts');
  Object.assign(globalThis, {
    window: { location: { search: '' }, matchMedia: () => ({ matches: false }) },
    document: { documentElement: { setAttribute() {}, style: {} } },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'document');
  });
  const render = (locale: string, code: string, message: string, partialAnswer = false) => {
    // A ?lang= override is the only way to select a locale the fork picker hides.
    window.location.search = '?lang=' + locale;
    const mount = initializeStore({ get: (key: string) => key === 'locale' ? locale : null, set() {} });
    try {
      return renderToStaticMarkup(React.createElement(AgentErrorNotice, { error: { code, message }, partialAnswer }));
    } finally {
      mount.dispose();
    }
  };
  for (const [code, message, zh, en, partial] of [
    ['dsh_empty_output', 'DSH exited without a response or completed tool.', '未返回', 'no response'],
    ['dsh_nonzero_exit', 'DSH response incomplete. 本地 Agent 执行失败。', '回复不完整', 'incomplete', true],
    ['dsh_terminal_error', 'DSH response incomplete. 本地 Agent 执行失败。', '回复不完整', 'incomplete', true],
    ['dsh_reported_error', '本地 Agent 执行失败。', '执行失败', 'failed'],
    ['dsh_missing_credential', 'DeepSeek Harness 缺少凭据。', '凭据', 'credentials'],
    ['dsh_timeout', 'No progress for 120s. Check job status before retrying.', '先检查任务状态', 'Check job status before retrying'],
    ['dsh_timeout', 'DSH response incomplete. No progress for 120s. Check job status before retrying.', '回复不完整', 'incomplete', true],
    ['dsh_launch_error', 'Could not launch', '无法启动', 'Could not start'],
    ['dsh_cli_unavailable', 'CLI missing', '无法启动', 'Could not start'],
    ['dsh_missing_provider', 'DSH response incomplete. Missing provider', '回复不完整', 'incomplete', true],
    ['dsh_config_error', '当前 Agent 的模型列表已更新，请确认所选模型后重新发送。', '确认所选模型', 'confirm the selected model'],
    ['dsh_config_error', 'Check the configuration', '临时目录', 'temporary directory'],
  ] as const) {
    const chinese = render('zh-CN', code, message, partial);
    assert.ok(chinese.includes(zh), chinese);
    assert.doesNotMatch(chinese, /incomplete|exited without/);
    const english = render('en-US', code, message, partial);
    assert.ok(english.includes(en), english);
    assert.doesNotMatch(english, /\p{Script=Han}/u);
  }
  assert.match(render('en-US', 'other', 'Unrelated failure'), /Unrelated failure/);
});
