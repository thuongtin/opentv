import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BUILTIN_LOCAL_AGENTS } from '../server/agents/discovery.ts';
import { getLocalAgentProbeState } from '../shared/agent-utils.ts';
import type { LocalAgentInfo } from '../shared/types.ts';
import { getLocalAgentProbeCopy } from '../web/src/i18n/local-agents.ts';
import { createTestViteModuleLoader } from './helpers/vite-loader.ts';

const dsh: LocalAgentInfo = {
  id: 'dsh', bin: 'dsh', label: 'DSH', installed: true, models: [], supportsMcp: false,
  auth: 'unknown', probeState: 'ready',
};

test('runnable agents need explicit login evidence for the sign-in pill', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { LocalAgentAuthPill, localAgentAuthStatus } = await vite.ssrLoadModule('/src/components/settings/LocalAgentAuthPill.tsx');
  const render = (agent: LocalAgentInfo, locale = 'en-US', inspecting = false) =>
    renderToStaticMarkup(React.createElement(LocalAgentAuthPill, { agent, copy: getLocalAgentProbeCopy(locale), inspecting }));

  for (const def of BUILTIN_LOCAL_AGENTS) {
    const agent = { ...dsh, id: def.id, discovery: def.discovery };
    for (const auth of ['unknown', undefined, 'missing', 'ready'] as const) {
      const sample = { ...agent, auth };
      const confirmed = auth === 'ready' && ['codex', 'claude', 'openclaude'].includes(def.id);
      const expected = auth === 'missing' ? 'auth_required' : confirmed ? 'ready' : 'unknown';
      assert.equal(localAgentAuthStatus(sample), expected, def.id);
      assert.equal(getLocalAgentProbeState(sample), 'ready');
      for (const locale of ['en-US', 'zh-CN', 'fr-FR']) {
        const html = render(sample, locale);
        assert.ok(html.includes(`data-auth-status="${expected}"`));
        assert.equal(/Signed in|已登录/.test(html), confirmed);
        assert.equal(html.includes('--success'), confirmed);
        assert.equal(html.includes('--warning'), auth === 'missing');
      }
    }
  }

  const codex = { ...dsh, id: 'codex', discovery: 'codex', auth: 'ready' } as const;
  assert.match(render(codex), />Signed in</);
  assert.match(render(dsh), />Sign-in status unknown</);
  assert.match(render(dsh, 'zh-CN'), />登录状态未知</);
  assert.match(render({ ...codex, probeState: undefined, auth: undefined, models: ['cached'] }), />Sign-in status unknown</);
  assert.match(render({ ...codex, isCustom: true }), />Sign-in status unknown</);
  assert.match(render(codex, 'en-US', true), />Checking…</);
  assert.match(render({ ...codex, probeState: 'failed' }), /--danger">Check failed</);
  assert.match(render({ ...codex, probeState: 'unchecked' }), />Not checked</);
  assert.match(render({ ...codex, probeState: 'auth_required' }), /--warning">Sign-in required</);
  assert.match(render({ ...codex, installed: false }), />Sign-in managed by Agent</);
  assert.match(render(codex, 'zh-CN'), />已登录</);
});
