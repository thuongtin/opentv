import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { readFile } from 'node:fs/promises';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';
import { localCertificates, tunnelProxy } from './fixtures/byok-tls.ts';
import dns from 'node:dns';
import { once } from 'node:events';
import { test } from 'node:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { configureCompatibleProxy, clearCompatibleModelsCache, listCompatibleModels, testCompatibleConnection } from '../server/providers/compatible.ts';
import { publicMedia } from '../server/providers/reference-inputs.ts';
import { externalVideo, reviewVideoUpscale } from '../server/providers/upscale-media.ts';
import { runwayVideoModel, runwayUrl } from '../shared/runway.ts';
import { fluxVideo, videoSourceUrl } from '../shared/video-upscale.ts';
import { selectMediaModel } from '../shared/model-capabilities.ts';
import { resolveNodeModeSwitchPatch } from '../web/src/components/canvas/nodeModeSelection.ts';
import type { ModelDescriptor, ProviderConfig } from '../shared/types.ts';

const runway: ProviderConfig = { id: runwayVideoModel.providerId, kind: 'runway', baseUrl: runwayUrl,
  name: 'Runway', enabled: true, apiKey: 'offline' };
const relay: ProviderConfig = { id: 'relay', kind: 'openai-compatible', baseUrl: 'https://relay.example/v1',
  name: 'Relay', enabled: true, apiKey: 'offline' };
const ordinary: ModelDescriptor = { ...runwayVideoModel, id: 'ordinary', providerId: relay.id, providerKind: relay.kind,
  categories: ['TEXT-TO-VIDEO'], supportedModes: ['text-to-video'], supportsAudioOutput: true,
  compatible: { source: 'manual', protocol: 'openai-videos', declared: {}, audioControl: 'always-on' },
  capabilities: { resolutions: ['720p'], durations: [6] } };

test('external media uses the configured CONNECT proxy, honors bypasses and never sends channel credentials', async t => {
  const connects: unknown[] = [];
  const proxy = createServer();
  proxy.on('connect', (request, socket) => {
    connects.push([request.url, request.headers.authorization]);
    socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n');
  });
  proxy.listen(0, '127.0.0.1');
  await once(proxy, 'listening');
  t.after(() => { configureCompatibleProxy({}); proxy.close(); });
  const address = proxy.address();
  assert.ok(address && typeof address === 'object');
  const env = { NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://127.0.0.1:' + address.port };
  const target = 'cdn.example';
  let lookups = 0;
  t.mock.method(dns, 'lookup', (_host: string, _options: unknown, callback: (error: null, addresses: dns.LookupAddress[]) => void) => {
    lookups++;
    callback(null, [{ address: '93.184.216.34', family: 4 }, { address: '10.0.0.1', family: 4 }]);
  });
  const run = () => externalVideo('https://' + target + '/result.mp4?signature=private', AbortSignal.timeout(2000));
  configureCompatibleProxy(env);
  await assert.rejects(run(), /Cannot download/);
  assert.deepEqual(connects, [[target + ':443', undefined]]);
  configureCompatibleProxy({ ...env, NO_PROXY: target });
  await assert.rejects(run(), /Cannot download/);
  assert.equal(connects.length, 1);
  assert.equal(lookups, 1);
  configureCompatibleProxy({});
  await assert.rejects(run(), /Cannot download/);
  assert.equal(lookups, 2);
  assert.equal(connects.length, 1);
});

test('OpenRouter video metadata shares inflight requests, expires, backs off and clears per channel', async t => {
  const opts = { providerId: 'video-catalog', baseUrl: 'https://openrouter.ai/api/v1', apiKey: 'offline' };
  t.after(() => clearCompatibleModelsCache(opts.providerId));
  let now = Date.now(), hits = 0, fail = false;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (input === opts.baseUrl + '/models') return Response.json({ data: [] });
    assert.equal(input, opts.baseUrl + '/videos/models');
    hits++;
    await new Promise(resolve => setImmediate(resolve));
    if (fail) return new Response(null, { status: 503 });
    return Response.json({ data: [{ id: fluxVideo, input_modalities: [{ type: 'video' }], upscale_factor: { min: 1.5, max: 3 } }] });
  });
  const load = async () => (await listCompatibleModels(opts)).some(m => m.id === fluxVideo && m.available !== false);
  assert.deepEqual(await Promise.all([load(), load()]), [true, true]);
  assert.equal(await load(), true);
  assert.equal(hits, 1);
  now += 60_001;
  fail = true;
  assert.equal(await load(), false);
  assert.equal(await load(), false);
  assert.equal(hits, 2);
  now += 5001;
  fail = false;
  assert.equal(await load(), true);
  assert.equal(hits, 3);
  clearCompatibleModelsCache('unrelated');
  await load();
  assert.equal(hits, 3);
  clearCompatibleModelsCache(opts.providerId);
  await load();
  assert.equal(hits, 4);
  clearCompatibleModelsCache();
  await load();
  assert.equal(hits, 5);
});

test('a missing video reports a stable validation error without a local path, cancellation wins', async () => {
  const data = { model: runwayVideoModel.id, providerId: runway.id, mode: 'upscale', resolution: '720p' };
  const review = (signal?: AbortSignal) => reviewVideoUpscale(runway, runwayVideoModel, data, join(tmpdir(), 'private-missing.mp4'), signal);
  await assert.rejects(review(), { code: 'media_input_missing', message: 'Check the source file before running.' });
  await assert.rejects(review(AbortSignal.abort()), { name: 'AbortError' });
});

test('leaving the dedicated Runway upscaler falls back to a model for the requested mode', () => {
  const patch = resolveNodeModeSwitchPatch({ nodeType: 'video', modeId: 'text-to-video', accountStatus: null,
    nodeData: { nodeType: 'video', label: 'video', status: 'idle', model: runwayVideoModel.id, providerId: runway.id, mode: 'upscale' },
    models: [runwayVideoModel, ordinary], providers: [runway, relay] });
  assert.equal(patch.model, ordinary.id);
  assert.equal(patch.providerId, relay.id);
});

test('leaving upscale on the same channel reconciles resolution, duration and native audio', () => {
  const current = { ...runwayVideoModel, providerId: relay.id, providerKind: relay.kind };
  const patch = resolveNodeModeSwitchPatch({ nodeType: 'video', modeId: 'text-to-video', accountStatus: null,
    nodeData: { nodeType: 'video', label: 'video', status: 'idle', model: current.id, providerId: relay.id, mode: 'upscale', resolution: '4k', generateAudio: false },
    models: [current, ordinary], providers: [relay] });
  assert.equal(patch.model, ordinary.id);
  assert.deepEqual([patch.resolution, patch.durationSec, patch.generateAudio], ['720p', 6, true]);
});

test('signed-in users can select a credentialed Runway upscaler ahead of keyless Atlas presets', () => {
  const atlas = { ...runwayVideoModel, id: 'atlascloud/video-upscaler', providerId: 'atlascloud', providerKind: 'atlascloud' as const };
  assert.equal(selectMediaModel([atlas, runwayVideoModel], [runway], true, 'video', undefined, 'upscale')?.id, runwayVideoModel.id);
});

test('source URL preflight rejects literal addresses and custom ports', () => {
  for (const host of ['127.0.0.1', '0x7f000001', '[::1]', 'media.example:8443', '8.8.8.8']) {
    assert.equal(videoSourceUrl('https://' + host + '/video.mp4'), undefined);
  }
  assert.ok(videoSourceUrl('https://media.example:443/a.mp4'));
});

test('Runway connection tests normalize host case and only read the organization', async t => {
  const calls: unknown[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push([url, init.method, init.redirect]);
    return Response.json({});
  });
  const result = await testCompatibleConnection({ baseUrl: 'https://API.DEV.RUNWAYML.COM/v1/', apiKey: 'offline' });
  assert.equal(result.ok, true);
  assert.deepEqual(calls, [[runwayUrl + '/organization', 'GET', 'error']]);
});

test('split DNS routes external media over localhost, private and IPv6 CONNECT proxies', async t => {
  const { cwd, root } = await localCertificates(t);
  const roots = tls.getCACertificates();
  tls.setDefaultCACertificates([await readFile(root, 'utf8')]);
  t.after(() => { configureCompatibleProxy({}); tls.setDefaultCACertificates(roots); });
  const hits: unknown[] = [];
  const origin = https.createServer({
    key: await readFile(join(cwd, 'server.key')), cert: await readFile(join(cwd, 'server.pem')),
  }, (req, res) => {
    hits.push([req.url, req.headers.authorization, req.headers['proxy-authorization']]);
    res.end(VALID_MP4_BUFFER);
  });
  async function listen(server: net.Server, host: string) {
    server.listen(0, host);
    await once(server, 'listening');
    t.after(() => { server.close(); });
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    return address.port;
  }
  const port = await listen(origin, '127.0.0.1');
  const tunnels: string[] = [];
  const ipv4 = await listen(tunnelProxy(port, tunnels), '127.0.0.1');
  const ipv6 = await listen(tunnelProxy(port, tunnels), '::1');
  const localLookups: string[] = [];
  const lookup = dns.lookup;
  t.mock.method(dns, 'lookup', (host: string, options: dns.LookupOptions, cb: (...args: unknown[]) => void) => {
    localLookups.push(host);
    if (host === 'api.example.invalid') return cb(Object.assign(new Error(), { code: 'ENOTFOUND' }));
    if (host === 'proxy.internal') return cb(null, '10.1.2.3', 4);
    return lookup(host, options, cb);
  });
  // Map the simulated private proxy to the fixture only at the socket boundary.
  const connect = net.connect;
  t.mock.method(net, 'connect', (options: net.TcpNetConnectOpts) => {
    if (options.host !== 'proxy.internal') return connect(options);
    assert.equal(options.lookup, undefined);
    return connect({ ...options, family: 4, lookup(host, _opts, done) {
      dns.lookup(host, { family: 4 }, (error, ip) => {
        assert.equal(ip, '10.1.2.3');
        done(error, '127.0.0.1', 4);
      });
    } });
  });
  for (const address of ['localhost:' + ipv4, 'proxy.internal:' + ipv4, '[::1]:' + ipv6]) {
    configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://' + address });
    const bytes = await externalVideo('https://api.example.invalid/clip.mp4', AbortSignal.timeout(5000));
    assert.deepEqual(bytes, VALID_MP4_BUFFER);
  }
  assert.ok(localLookups.includes('proxy.internal'));
  assert.ok(!localLookups.includes('api.example.invalid'));
  assert.deepEqual(tunnels, Array(3).fill('api.example.invalid:443'));
  assert.deepEqual(hits, Array(3).fill(['/clip.mp4', undefined, undefined]));

  // Signed reference results also rely on proxy-side DNS. Use a real CONNECT tunnel.
  configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://127.0.0.1:' + ipv4 });
  const result = await publicMedia('https://api.example.invalid/result.mp4', VALID_MP4_BUFFER.length, AbortSignal.timeout(5000), true);
  assert.deepEqual(result, VALID_MP4_BUFFER);
  assert.equal(tunnels.length, 4);
  assert.deepEqual(hits[3], ['/result.mp4', undefined, undefined]);
  assert.ok(!localLookups.includes('api.example.invalid'));
});
