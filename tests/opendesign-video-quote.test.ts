import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { resolveChromeBinary } from './helpers/browser.ts';
import { createTv104Fixture, PLUS_MEDIA_MODELS } from './helpers/opendesign-workspace-fixture.ts';

test('token video dock displays exact AMR quotes, clears unavailable quotes and isolates the active take', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync(new URL('../web/dist/index.html', import.meta.url))) return t.skip('Requires build and Chrome');
  const { runtime, studio, url, state } = await createTv104Fixture(t);
  state.plusModels = [{ ...PLUS_MEDIA_MODELS[2], pricing: {
    unit: '1m_tokens', tiers: [{ label: '1080p / false', rate_usd: 12.8 }],
  } }];
  await studio.providers.setActiveOpenDesignWorkspace('ws_plus');
  const { project, canvas } = await studio.store.createProject({ name: 'Quotes' });
  const take = { createdAt: new Date().toISOString(), prompt: 'waves', providerId: 'opendesign-account' };
  await studio.store.addNode(project.id, canvas.id, {
    id: 'clip', type: 'video', position: { x: 240, y: 180 },
    data: { label: 'Clip', model: 'opendesign:magi-2', providerId: 'opendesign-account',
      mode: 'text-to-video', prompt: 'waves', resolution: '1080p', durationSec: 4, aspectRatio: '16:9',
      lastCostUsd: 0.32, activeTakeIndex: 1, takeHistory: [{ ...take, id: 'first', costUsd: 0.32 }, { ...take, id: 'last' }] },
  });
  const browser = await runtime.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto(url + '/projects/' + project.id + '/canvas/' + canvas.id);
  await page.waitForSelector('.react-flow__node[data-id="clip"]');
  await page.$eval('.react-flow__node[data-id="clip"]', el => (el as HTMLElement).click());
  await page.waitForFunction(() => document.querySelector('.otv-dock-cost')?.textContent === '~$0.320');
  await page.locator('[data-testid="dock-params-btn"]').click();
  const text = await page.$eval('.otv-spec-panel', panel => panel.textContent);
  assert.doesNotMatch(text ?? '', /\$0\.3200/);
  assert.match(text ?? '', /费用未知（以实际扣费为准）/);
  state.estimateStatus = 500;
  const failed = page.waitForResponse(response => response.url().endsWith('/api/models/estimate'));
  await page.locator('button.otv-chip::-p-text(5s)').click();
  assert.deepEqual(await (await failed).json(), { costUsd: null });
  await page.waitForFunction(() => document.querySelector('.otv-dock-cost')?.textContent === '费用未知（以实际扣费为准）');
  assert.equal(state.videoSubmissions.length, 0);
});

test('legacy account retakes show both unknown and settled zero costs in the dock', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync(new URL('../web/dist/index.html', import.meta.url))) return t.skip('Requires build and Chrome');
  const { runtime, studio, url } = await createTv104Fixture(t);
  await studio.providers.setActiveOpenDesignWorkspace('ws_plus');
  const { project, canvas } = await studio.store.createProject({ name: 'Legacy retakes' });
  const take = { createdAt: new Date().toISOString(), prompt: 'waves', modelId: 'opendesign:magi-2' };
  await studio.store.addNode(project.id, canvas.id, {
    id: 'clip', type: 'video', position: { x: 240, y: 180 },
    data: { label: 'Clip', model: take.modelId, prompt: take.prompt, mode: 'text-to-video',
      lastCostUsd: 0.32, activeTakeIndex: 0, takeHistory: [{ ...take, id: 'unknown' }, { ...take, id: 'free', costUsd: 0 }] },
  });
  const browser = await runtime.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto(url + '/projects/' + project.id + '/canvas/' + canvas.id);
  await page.waitForSelector('.react-flow__node[data-id="clip"]');
  await page.$eval('.react-flow__node[data-id="clip"]', el => (el as HTMLElement).click());
  await page.locator('[data-testid="dock-params-btn"]').click();
  assert.match(await page.$eval('.otv-spec-panel', panel => panel.textContent ?? ''), /费用未知（以实际扣费为准）/);
  await page.locator('.otv-spec-panel .otv-node-takes button:nth-child(2)').click();
  await page.waitForFunction(() => document.querySelector('.otv-spec-panel')?.textContent?.includes('$0.0000'));
});
