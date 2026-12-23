import assert from 'node:assert/strict';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { LOGIN_TIMEOUT_MS } from '../../shared/account-login.ts';
import { pollBrowserLogin } from '../../web/src/store/login-poll.ts';
import type { Page } from 'puppeteer-core';
import type { OpenTvServerHandle } from '../../server/index.ts';
import { getAccountStatus } from '../../server/providers/opendesign.ts';

type LoginBrowser = (t: TestContext) => Promise<{
  page: Page;
  url: string;
  home: string;
  studio: OpenTvServerHandle;
  amr: string;
  signInAs: (user: 'bob', clear: boolean) => Promise<void>;
  finish: (code: 0) => Promise<void>;
} | undefined>;

export function registerLoginTests(loginBrowser: LoginBrowser) {
  test('OPEND-7633: returning at the deadline checks for completed authorization before expiring', async t => {
    let now = Date.now();
    t.mock.method(Date, 'now', () => now);
    const win = Object.assign(new EventTarget(), { setTimeout: () => 1, clearTimeout: () => {} });
    const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    const stopped = Promise.withResolvers<boolean>();
    let checks = 0;
    pollBrowserLogin(async refresh => {
      assert.equal(refresh, true);
      checks++;
      return true;
    }, win as unknown as Window & typeof globalThis, doc as unknown as Document, stopped.resolve);
    now += LOGIN_TIMEOUT_MS;
    win.dispatchEvent(new Event('focus'));
    assert.equal(await stopped.promise, false);
    assert.equal(checks, 1);
  });

  test('OPEND-7633: a slow login start keeps peers busy without inventing a network error', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url } = fixture;
    await page.goto(url + '/settings/account');
    await page.waitForSelector('[data-testid="opendesign-login"]');
    const sender = await page.browserContext().newPage();
    const release = Promise.withResolvers<void>();
    await sender.setRequestInterception(true);
    sender.on('request', async request => {
      if (!request.url().endsWith('/api/account/login')) return request.continue();
      await release.promise;
      await request.respond({ status: 503 });
    });
    await sender.goto(url);
    try {
      await sender.locator('[data-testid="sidebar-quick-signin-btn"]').click();
      await page.waitForSelector('[data-state="starting"]');
      // A cold account lookup can outlast the connector's 2.5 s URL wait.
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 3500)));
      assert.ok(await page.$('[data-state="starting"]'));
      assert.ok(await page.$('[data-testid="opendesign-login"]:disabled'));
    } finally {
      release.resolve();
    }
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>('[data-testid="opendesign-login"]')?.disabled,
      { polling: 'mutation' });
    assert.equal(await page.$('[data-state="network_error"]'), null);
  });

  test('OPEND-7633: two tabs share startup, cancellation, expiration and a fresh link without losing setup', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url, amr, signInAs, finish } = fixture;
    await page.goto(url);
    const input = '[data-testid="home-composer-input"][data-draft-ready="true"]';
    await page.waitForSelector(input);
    await page.type(input, 'Keep this project');
    await page.keyboard.press('Enter');
    const start = '[data-testid="provider-setup-signin-btn"]';
    await page.waitForSelector(start);
    const peer = await page.browserContext().newPage();
    peer.setDefaultTimeout(page.getDefaultTimeout());
    await peer.evaluateOnNewDocument(() => { window.open = () => null; });
    await peer.goto(url + '/settings/account');
    const button = '[data-testid="opendesign-login"]';
    await peer.waitForSelector(button);
    // Background tabs suspend animation frames, including Puppeteer's visibility and scroll checks.
    const clickInBackground = (selector: string) => page.$eval(selector, el => (el as HTMLButtonElement).click());
    const manual = '[data-testid="login-manual"]';
    const release = Promise.withResolvers<void>();
    await page.setRequestInterception(true);
    page.on('request', async request => {
      if (request.url().endsWith('/api/account/login')) await release.promise;
      await request.continue();
    });
    try {
      await clickInBackground(start);
      await peer.waitForSelector('[data-state="starting"]');
      assert.ok(await peer.$(button + ':disabled'));
    } finally {
      release.resolve();
    }
    const both = (selector: string) => Promise.all([page, peer].map(tab => tab.waitForSelector(selector)));
    await both(manual);
    assert.equal(await peer.$eval(manual, el => el.getAttribute('href')), await page.$eval(manual, el => el.getAttribute('href')));
    await peer.click('[data-testid="login-cancel"]');
    await both('[data-state="cancelled"]');
    await clickInBackground(start);
    await both(manual);
    const first = (await getAccountStatus(true)).loginId;
    assert.ok(first);
    await writeFile(path.join(amr, 'expired'), '');
    await both('[data-state="timeout"]');
    assert.match(await page.$eval('[data-testid="login-retry"]', el => el.textContent ?? ''), /重新获取链接|Get a new link/);
    await rm(path.join(amr, 'expired'));
    assert.equal(await page.$(manual), null);
    await clickInBackground('[data-testid="login-retry"]');
    await both(manual);
    const next = (await getAccountStatus(true)).loginId;
    assert.ok(next);
    assert.notEqual(first, next);
    await signInAs('bob', false);
    await finish(0);
    await peer.waitForSelector('[data-testid="account-workspace-row"]');
    await page.waitForSelector('[data-testid="provider-setup-ready"]');
    assert.ok(await page.$('[data-testid="provider-setup-continue-btn"]'));
    for (const tab of [page, peer]) assert.equal(await tab.$('[data-testid="login-notice"]'), null);
  });

  test('OPEND-7633: rapid clicks across standalone sign-in buttons share the request and the wait', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url } = fixture;
    const release = Promise.withResolvers<void>();
    let requests = 0;
    await page.setRequestInterception(true);
    page.on('request', async request => {
      if (request.url().endsWith('/api/account/login')) {
        requests++;
        await release.promise;
      }
      await request.continue();
    });
    await page.goto(url);
    const button = '[data-testid="sidebar-quick-signin-btn"]';
    const busy = ':disabled[aria-busy="true"]';
    await page.waitForSelector(button);
    try {
      await page.$eval(button, el => {
        (el as HTMLButtonElement).click();
        (el as HTMLButtonElement).click();
      });
      await page.waitForSelector('[data-testid="login-notice"][data-state="starting"]');
      assert.ok(await page.$(button + busy));
    } finally {
      release.resolve();
    }
    await page.waitForSelector('[data-testid="login-manual"]');
    await page.click(button);
    await page.click('[data-testid="sidebar-user-btn"]');
    await page.waitForSelector('[data-testid="sidebar-menu-signin-btn"]');
    assert.ok(await page.$('[data-testid="sidebar-menu-signin-btn"]' + busy));
    assert.ok(await page.$(button + busy));
    assert.equal(requests, 1);
    await page.keyboard.press('Escape');
    await page.click('[data-testid="login-cancel"]');
    await page.waitForSelector(button + ':enabled');
  });

  test('OPEND-7633: copying the validated link keeps the original browser authorization active', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url } = fixture;
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (text: string) => {
        if (document.documentElement.dataset.copied) throw new Error('Clipboard unavailable');
        document.documentElement.dataset.copied = text;
      } } });
    });
    await page.goto(url);
    const started = page.waitForResponse(r => r.url().endsWith('/api/account/login'));
    await page.locator('[data-testid="sidebar-quick-signin-btn"]').click();
    const { account } = await (await started).json();
    await page.waitForSelector('[data-testid="login-manual"]');
    const copy = '[data-testid="login-copy"]';
    assert.ok(await page.$(copy));
    await page.click(copy);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.copied), account.authUrl);
    await page.click(copy);
    await page.waitForSelector('[data-testid="login-notice"] [role="alert"]');
    const reopened = await page.$eval('[data-testid="login-manual"]', el => {
      const link = el as HTMLAnchorElement;
      link.addEventListener('click', event => event.preventDefault(), { once: true });
      link.click();
      return { href: link.href, target: link.target, rel: link.rel, label: link.textContent };
    });
    assert.equal(reopened.href, account.authUrl);
    assert.equal(reopened.target, '_blank');
    assert.equal(reopened.rel, 'noopener noreferrer');
    assert.match(reopened.label ?? '', /重新打开浏览器|Reopen browser/);
    assert.equal((await getAccountStatus(true)).loginId, account.loginId);
    await page.click('[data-testid="login-cancel"]');
    await page.waitForSelector('[data-state="cancelled"]');
    assert.equal(await page.$(copy), null);
  });

  test('OPEND-7633: desktop clipboard denial exposes a selectable read-only link until cancellation', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url } = fixture;
    await page.evaluateOnNewDocument(() => {
      Object.assign(window, { __OPENTV_DESKTOP__: { platform: 'win32' } });
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {
        throw new Error('Clipboard denied');
      } } });
    });
    await page.goto(url);
    await page.locator('[data-testid="sidebar-quick-signin-btn"]').click();
    const field = '[data-testid="login-notice"] input[readonly]';
    const copy = '[data-testid="login-copy"]';
    await page.waitForSelector('[data-testid="login-manual"]');
    assert.equal(await page.$(field), null);
    assert.ok(await page.$(copy));
    await page.click(copy);
    await page.waitForSelector('[data-testid="login-notice"] [role="alert"]');
    assert.ok(await page.$(field));
    await page.click(field);
    assert.equal(await page.$eval(field, el => {
      const input = el as HTMLInputElement;
      return input.value.slice(input.selectionStart!, input.selectionEnd!);
    }), 'https://open-design.ai/mock');
    await page.click('[data-testid="login-cancel"]');
    await page.waitForSelector('[data-state="cancelled"]');
    assert.equal(await page.$(field), null);
  });

  test('OPEND-7633: narrow canvas keeps busy sign-in within the icon button', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url, studio } = fixture;
    const { project, canvas } = await studio.store.createProject({ name: 'Narrow sign-in', aspectRatio: '9:16' });
    await page.setViewport({ width: 580, height: 780 });
    await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}`);
    const button = '[data-testid="canvas-header-signin-btn"]';
    await page.locator(button).click();
    await page.waitForSelector('[data-testid="login-manual"]');
    assert.ok(await page.$(button + ':disabled[aria-busy="true"]'));
    const size = await page.$eval(button, el => ({
      fits: el.scrollWidth <= el.clientWidth,
      label: (el as HTMLElement).innerText.trim(),
      name: el.getAttribute('aria-label'),
    }));
    assert.ok(size.fits);
    assert.equal(size.label, '');
    assert.match(size.name ?? '', /Signing in|登录中/);
    await page.setViewport({ width: 960, height: 780 });
    await page.waitForFunction((selector, label) =>
      (document.querySelector(selector) as HTMLElement)?.innerText.trim() === label, {}, button, size.name);
    await page.click('[data-testid="login-cancel"]');
  });

  test('OPEND-7633: a pending login without a link keeps restart available', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url, home } = fixture;
    const bin = path.join(home, 'vela');
    const original = await readFile(bin);
    await writeFile(bin, '#!/bin/sh\n[ "$1" = login ] || exit 1\nexec sleep 60\n');
    await page.goto(url);
    await page.locator('[data-testid="sidebar-quick-signin-btn"]').click();
    await page.waitForSelector('[data-state="pending"] [data-testid="login-retry"]:enabled');
    assert.equal(await page.$('[data-testid="login-copy"]'), null);
    const first = (await getAccountStatus(true)).loginId;
    assert.ok(first);
    await writeFile(bin, original);
    await page.click('[data-testid="login-retry"]');
    await page.waitForSelector('[data-testid="login-manual"]');
    assert.ok(await page.$('[data-testid="login-copy"]:enabled'));
    const second = (await getAccountStatus(true)).loginId;
    assert.ok(second);
    assert.notEqual(second, first);
    await page.click('[data-testid="login-cancel"]');
    await page.waitForSelector('[data-state="cancelled"]');
  });

  test('OPEND-7633: device authorization creation failure explains retry and clears on the next attempt', async t => {
    const fixture = await loginBrowser(t);
    if (!fixture) return;
    const { page, url, home } = fixture;
    const bin = path.join(home, 'vela');
    const original = await readFile(bin);
    const frame = JSON.stringify({ schema_version: 1, auth_attempt_id: '$OPEN_DESIGN_AMR_AUTH_ATTEMPT_ID',
      stage: 'device_auth_create_result', result: 'failed', error_kind: 'network_error' });
    await writeFile(bin, `#!/bin/sh
[ "$1" = login ] || exit 1
printf 'OPEN_DESIGN_AMR_AUTH_STAGE\\t%s\\n' "${frame.replaceAll('"', '\\"')}"
exit 1
`);
    await page.goto(url);
    await page.locator('[data-testid="sidebar-quick-signin-btn"]').click();
    await page.waitForSelector('[data-testid="login-retry"]');
    assert.match(await page.$eval('[data-testid="login-notice"] [role="status"]', el => el.textContent ?? ''),
      /authorization link.*try again|授权链接.*重试/i);
    assert.equal((await getAccountStatus(true)).loginCreateFailed, true);
    await writeFile(bin, original);
    await page.click('[data-testid="login-retry"]');
    await page.waitForSelector('[data-testid="login-manual"]');
    assert.equal((await getAccountStatus(true)).loginCreateFailed, undefined);
    await page.click('[data-testid="login-cancel"]');
  });
}
