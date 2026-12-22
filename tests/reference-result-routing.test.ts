import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { syncBuiltinESMExports } from 'node:module';
import { isIP } from 'node:net';
import tls from 'node:tls';
import { test } from 'node:test';
import { configureCompatibleProxy } from '../server/providers/compatible.ts';
import { publicMedia } from '../server/providers/reference-inputs.ts';

const host = 'output.example.invalid';
const result = () => publicMedia('https://' + host + '/video.mp4', 1024, AbortSignal.timeout(3000), true);

for (const route of ['HTTP_PROXY only', 'NO_PROXY', 'semicolon NO_PROXY', 'switch to direct']) {
  test('Runway result checks every direct DNS answer with ' + route, async t => {
    const tunnels: string[] = [];
    const proxy = createServer();
    proxy.on('connect', (req, socket) => {
      tunnels.push(req.url!);
      socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n');
    });
    proxy.listen(0, '127.0.0.1');
    await once(proxy, 'listening');
    t.after(() => { configureCompatibleProxy({}); proxy.close(); });
    const address = proxy.address();
    assert.ok(address && typeof address === 'object');
    const endpoint = 'http://127.0.0.1:' + address.port;
    const options = { NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: endpoint };

    let answer = '';
    const lookup = t.mock.method(dns, 'lookup', async (name: string, opts: { all: boolean }) => {
      assert.equal(name, host);
      assert.equal(opts.all, true);
      return [{ address: '2606:4700:4700::1111', family: 6 }, { address: answer, family: isIP(answer) }];
    });
    syncBuiltinESMExports();
    t.after(() => { lookup.mock.restore(); syncBuiltinESMExports(); });

    // Exercise Undici's real route selection, but never open a socket to a simulated DNS answer.
    const connect = tls.connect;
    const permitted: unknown[] = [];
    let checked = 0;
    t.mock.method(tls, 'connect', (opts: tls.ConnectionOptions) => {
      if (!opts.lookup) throw new Error('Expected a validated lookup');
      const guarded = opts.lookup;
      return connect({ ...opts, lookup(name, options, done) {
        guarded(name, options, (error, ip, family) => {
          if (error) checked++;
          else permitted.push(ip);
          done(error ?? new Error('Offline fixture'), '', family);
        });
      } });
    });

    if (route === 'switch to direct') {
      configureCompatibleProxy(options);
      const pending = result();
      configureCompatibleProxy({});
      await assert.rejects(pending);
      assert.deepEqual(tunnels.splice(0), [host + ':443']);
      assert.equal(lookup.mock.callCount(), 0);
    } else {
      configureCompatibleProxy(route === 'HTTP_PROXY only' ? { NODE_USE_ENV_PROXY: '1', HTTP_PROXY: endpoint }
        : { ...options, NO_PROXY: (route === 'NO_PROXY' ? 'unused.invalid,' : 'unused.invalid;') + host });
    }
    const privateAnswers = ['127.0.0.1', '10.0.0.9', '169.254.169.254', 'fd00::4', 'fe80::1', '::1'];
    for (answer of privateAnswers) await assert.rejects(result(), { code: 'UNSAFE_URL' });
    assert.deepEqual(tunnels, []);
    assert.deepEqual(permitted, []);
    assert.equal(checked, privateAnswers.length);
    assert.equal(lookup.mock.callCount(), privateAnswers.length);
  });
}
