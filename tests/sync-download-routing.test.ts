import assert from 'node:assert/strict';
import dns from 'node:dns';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { isIP, Socket } from 'node:net';
import { test, type TestContext } from 'node:test';
import tls from 'node:tls';
import { configureCompatibleProxy, proxyOptions } from '../server/providers/compatible-proxy.ts';
import { lookupSyncVideo } from '../server/providers/lipsync.ts';

const host = 'media.invalid';
function download(target = host) {
  return lookupSyncVideo({
    baseUrl: 'https://studio.invalid/v2', model: 'sync-3', apiKey: 'fixture', once: true,
    signal: AbortSignal.timeout(5000), update: async () => {},
  }, 'job', 'unused', 1, { id: 'job', status: 'COMPLETED', outputUrl: 'https://' + target + '/clip' });
}

async function localProxy(t: TestContext) {
  const server = createServer();
  const tunnels: string[] = [];
  server.on('connect', (req, socket) => {
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers['x-api-key'], undefined);
    tunnels.push(req.url ?? '');
    socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { configureCompatibleProxy({}); server.close(); });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return { url: 'http://127.0.0.1:' + address.port, tunnels };
}

for (const route of ['only HTTP_PROXY', 'switch to DIRECT', 'semicolon NO_PROXY', 'wildcard NO_PROXY']) {
  test('Sync uses one checked DNS result for each TLS connection with ' + route, async t => {
    const { url, tunnels } = await localProxy(t);
    let answers: string[] = [];
    const lookups: string[] = [];
    const checked: string[] = [];
    const selected: string[] = [];
    let switches = 0;
    t.mock.method(dns, 'lookup', (name: string, options: dns.LookupOptions, done: (err: null, result: dns.LookupAddress[]) => void) => {
      lookups.push(name);
      assert.equal(options.all, true);
      done(null, answers.map(address => ({ address, family: isIP(address) })));
    });
    // Keep real fetch, EnvHttpProxyAgent, Agent and buildConnector. Intercept only
    // the TLS socket boundary, recording the IP it would use without connecting.
    t.mock.method(tls, 'connect', (options: tls.ConnectionOptions) => {
      const socket = new Socket();
      queueMicrotask(() => {
        if (!options.host || !options.lookup) return socket.destroy(new Error('Missing guarded lookup'));
        options.lookup(options.host, {}, (err, address, family) => {
          if (!err) selected.push(String(address) + '/' + family);
          checked.push([options.host, options.servername, err ? 'blocked' : 'allowed'].join(' '));
          socket.destroy(new Error('Offline TLS fixture'));
        });
      });
      return socket;
    });
    for (const ips of [['127.0.0.1'], ['10.2.3.4'], ['169.254.169.254'], ['fd00::1'], ['::1'], ['fe80::1'],
      ['8.8.8.8', '10.2.3.4'], ['8.8.8.8', 'fd00::1'], ['8.8.8.8', '2606:4700:4700::1111'], ['2606:4700:4700::1111']]) {
      answers = ips;
      const allowed = ips.every(ip => ip === '8.8.8.8' || ip.startsWith('2606:'));
      configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTP_PROXY: url, HTTPS_PROXY: route === 'only HTTP_PROXY' ? '' : url,
        NO_PROXY: route === 'only HTTP_PROXY' ? '' : route === 'semicolon NO_PROXY' ? 'other.invalid;media.invalid:443' : '*.invalid' });
      if (route === 'switch to DIRECT') {
        assert.ok(proxyOptions);
        Object.defineProperty(proxyOptions, 'noProxy', { enumerable: true, get() {
          switches++;
          configureCompatibleProxy({});
          return 'media.invalid;other.invalid';
        } });
      }
      await assert.rejects(download(), /Sync output unavailable/);
      assert.deepEqual(tunnels, [], route);
      assert.deepEqual(lookups.splice(0), [host], ips.join(','));
      assert.deepEqual(checked.splice(0), [host + ' ' + host + (allowed ? ' allowed' : ' blocked')]);
      assert.deepEqual(selected.splice(0), allowed ? [ips[0] + '/' + isIP(ips[0])] : []);
    }
    if (route === 'switch to DIRECT') assert.equal(switches, 10);
  });
}

test('Sync keeps the configured CONNECT route if desktop proxy settings change during dispatch', async t => {
  const { url, tunnels } = await localProxy(t);
  configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: url });
  assert.ok(proxyOptions);
  Object.defineProperty(proxyOptions, 'noProxy', { enumerable: true, get() {
    configureCompatibleProxy({});
    return '';
  } });
  const lookups = t.mock.method(dns, 'lookup', () => { throw new Error('Unexpected direct connection'); });
  await assert.rejects(download(), /Sync output unavailable/);
  assert.deepEqual(tunnels, [host + ':443']);
  assert.equal(lookups.mock.callCount(), 0);
  assert.equal(proxyOptions, undefined);
});

test('NO_PROXY for a public IP and port connects directly without opening a tunnel', async t => {
  const { url, tunnels } = await localProxy(t);
  configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: url, NO_PROXY: '8.8.8.8:443' });
  const targets: string[] = [];
  t.mock.method(tls, 'connect', (options: tls.ConnectionOptions) => {
    targets.push(String(options.host));
    const socket = new Socket();
    queueMicrotask(() => socket.destroy(new Error('Offline TLS fixture')));
    return socket;
  });
  await assert.rejects(download('8.8.8.8'), /Sync output unavailable/);
  assert.deepEqual(targets, ['8.8.8.8']);
  assert.deepEqual(tunnels, []);
});
