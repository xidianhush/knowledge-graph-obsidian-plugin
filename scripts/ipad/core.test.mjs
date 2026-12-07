import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { validateConfig, capabilities, request, runSmoke, candidateHashes, matchesDevice, probeDevices, visibleSections, scrollMoved } from './core.mjs';

const config = () => ({ server: 'http://127.0.0.1:4723', udid: 'test-device', platformVersion: '26.5.2', wdaBundleId: 'local.test.wda', signingExpiresAt: '2099-01-01T00:00:00Z', vaultName: 'KM Automation', vaultMarker: 'KM_AUTOMATION_ONLY', syntheticVaultConfirmed: true });
test('reject remote endpoints, invalid signing, and unconfirmed synthetic vaults', () => {
  for (const server of ['http://example.com', 'http://127.0.0.1.evil.test', 'http://user:pass@127.0.0.1', 'http://127.0.0.1/a', 'http://127.0.0.1?x=y']) assert.throws(() => validateConfig({ ...config(), server }));
  for (const bad of [{ udid: '' }, { signingExpiresAt: '2020-01-01' }, { platformVersion: '17.5' }, { syntheticVaultConfirmed: false }, { vaultMarker: '' }]) assert.throws(() => validateConfig({ ...config(), ...bad }));
  assert.doesNotThrow(() => validateConfig(config()));
});
test('Windows capabilities never request xcodebuild, app install, reset or auto launch', () => {
  const c = capabilities(config());
  assert.equal(c['appium:usePreinstalledWDA'], true);
  assert.equal(c['appium:autoLaunch'], false);
  assert.equal(c['appium:noReset'], true);
  assert.equal(c['appium:fullReset'], false);
  assert.equal(c['appium:udid'], 'test-device');
  assert.equal(c['appium:usePrebuiltWDA'], undefined);
});
test('HTTP W3C errors and request timeouts cannot be reported as success', async t => {
  const server = http.createServer((req, res) => {
    if (req.url === '/hang') return;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ value: { error: 'invalid session id', message: 'synthetic failure' } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  await assert.rejects(request(base, 'GET', '/status'), /invalid session id/);
  await assert.rejects(request(base, 'GET', '/hang', undefined, 30));
});
test('smoke refuses app operations until dedicated vault is verified; closes only its own session', async () => {
  const calls = [];
  const api = async (method, route) => {
    calls.push([method, route]);
    if (route === '/session') return { sessionId: 'owned' };
    if (route.endsWith('/execute/sync')) return { bundleId: 'md.obsidian' };
    if (route.endsWith('/elements')) return [];
    return null;
  };
  await assert.rejects(runSmoke(config(), api, async () => {}), /dedicated vault/);
  assert.equal(calls.filter(([m, p]) => p.endsWith('/element/marker/click')).length, 0);
  assert.deepEqual(calls.at(-1), ['DELETE', '/session/owned']);
});
test('successful smoke checks marker before screenshot or interaction and retains three full rounds', async () => {
  const calls = [], artifacts = []; let sourceCalls = 0;
  const api = async (method, route, body) => {
    calls.push([method, route, body]);
    if (route === '/session') return { sessionId: 'owned' };
    if (body?.script === 'mobile: activeAppInfo') return { bundleId: 'md.obsidian' };
    if (route.endsWith('/elements')) return [{ 'element-6066-11e4-a52e-4f735466cecf': 'marker' }];
    if (route.endsWith('/displayed')) return true;
    if (route.endsWith('/source')) return `<XCUIElementTypeStaticText label="Synthetic section 05" visible="true" y="${sourceCalls++ % 2 === 0 ? 790 : 185}"/>`;
    if (route.endsWith('/screenshot')) return Buffer.from('synthetic').toString('base64');
    return null;
  };
  const result = await runSmoke(config(), api, async (...a) => artifacts.push(a));
  assert.equal(result.rounds, 3);
  assert.equal(result.reconnectVerified, false);
  assert.equal(artifacts.length, 9);
  assert.equal(result.scrollVerified, true);
  const firstShot = calls.findIndex(([, p]) => p.endsWith('/screenshot'));
  assert(calls.slice(0, firstShot).some(([, p]) => p.endsWith('/elements')));
  assert.equal(calls.filter(([, , b]) => b?.script === 'mobile: terminateApp').length, 3);
});
test('scroll proof excludes offscreen sections and rejects acknowledged gestures without movement', () => {
  const before = visibleSections('<XCUIElementTypeStaticText label="Synthetic section 05" visible="true" y="790"/><XCUIElementTypeStaticText label="Synthetic section 06" visible="false" y="900"/>');
  assert.equal(before.length, 1);
  assert.equal(scrollMoved(before, before), false);
  assert.equal(scrollMoved(before, []), false);
  assert.equal(scrollMoved(before, visibleSections('<XCUIElementTypeStaticText name="Synthetic section 05" visible="true" y="185"/>')), true);
});
test('hidden marker cannot authorize a screenshot or interaction', async () => {
  const calls = [];
  const api = async (method, route, body) => {
    calls.push([method, route, body]);
    if (route === '/session') return { sessionId: 'owned' };
    if (body?.script === 'mobile: activeAppInfo') return { bundleId: 'md.obsidian' };
    if (route.endsWith('/elements')) return [{ 'element-6066-11e4-a52e-4f735466cecf': 'marker' }];
    if (route.endsWith('/displayed')) return false;
    return null;
  };
  await assert.rejects(runSmoke(config(), api, async () => assert.fail('must not save')), /dedicated vault/);
  assert.equal(calls.filter(([, p]) => p.endsWith('/screenshot') || p.endsWith('/click')).length, 0);
});
test('device diagnostics require the exact configured UDID and OS version', () => {
  assert.equal(matchesDevice([{ udid: 'other', productVersion: '26.5.2' }], config()), false);
  assert.equal(matchesDevice([{ udid: 'test-device', productVersion: '26.4' }], config()), false);
  assert.equal(matchesDevice([{ udid: 'test-device', productVersion: '26.5.2' }], config()), false);
  assert.equal(matchesDevice([{ udid: 'test-device', productVersion: '26.5.2', paired: true }], config()), true);
  assert.equal(matchesDevice('unparsed output', config()), false);
});
test('read-only probe distinguishes actual lockdown access from USB presence and closes handles', async () => {
  const closed = [];
  const devices = await probeDevices({
    createUsbmux: async () => ({ listDevices: async () => [
      { Properties: { SerialNumber: 'good', ConnectionType: 'USB' } },
      { Properties: { SerialNumber: 'locked', ConnectionType: 'USB' } },
      { Properties: { SerialNumber: 'wifi', ConnectionType: 'Network' } },
    ], close: async () => closed.push('mux') }),
    createLockdownServiceByUDID: async udid => {
      if (udid === 'locked') throw Error('Pairing not available');
      return { lockdownService: { getProductVersion: async () => '26.5.2', close: () => closed.push(udid) } };
    },
  });
  assert.deepEqual(devices, [{ udid: 'good', productVersion: '26.5.2', paired: true }, { udid: 'locked', paired: false }]);
  assert.deepEqual(closed, ['mux', 'good']);
});
test('marker shown outside Obsidian never authorizes interaction or screenshots', async () => {
  const calls = [];
  const api = async (method, route, body) => {
    calls.push([method, route, body]);
    if (route === '/session') return { sessionId: 'owned' };
    if (body?.script === 'mobile: activeAppInfo') return { bundleId: 'com.apple.mobilesafari' };
    if (route.endsWith('/elements')) return [{ 'element-6066-11e4-a52e-4f735466cecf': 'marker' }];
    return null;
  };
  await assert.rejects(runSmoke(config(), api, async () => assert.fail('must not save')), /Obsidian/);
  assert.equal(calls.filter(([, p]) => p.endsWith('/elements')).length, 0);
  assert.equal(calls.filter(([, , b]) => b?.script === 'mobile: swipe').length, 0);
});
test('candidate manifest only hashes the three actual runtime files', async () => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'ipad-hash-'));
  try {
    await assert.rejects(candidateHashes(dir));
    for (const name of ['main.js', 'manifest.json', 'styles.css']) await writeFile(join(dir, name), name);
    const hashes = await candidateHashes(dir);
    assert.equal(Object.keys(hashes).length, 3);
    assert(Object.values(hashes).every(v => /^[a-f0-9]{64}$/.test(v)));
  } finally { await rm(dir, { recursive: true }); }
});
