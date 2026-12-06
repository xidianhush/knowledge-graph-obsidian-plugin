import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export function validateConfig(c, now = Date.now()) {
  const url = new URL(c.server);
  if (url.protocol !== 'http:' || !['127.0.0.1', '[::1]'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Appium server must be a plain loopback HTTP endpoint');
  for (const name of ['udid', 'platformVersion', 'wdaBundleId', 'vaultName', 'vaultMarker']) if (typeof c[name] !== 'string' || !c[name].trim()) throw Error(`Missing ${name}`);
  if (!/^\d+(\.\d+){0,2}$/.test(c.platformVersion) || Number(c.platformVersion.split('.')[0]) < 18) throw Error('Windows real-device path requires iPadOS 18+');
  if (!/^[a-zA-Z0-9_.-]{8,80}$/.test(c.vaultMarker)) throw Error('Use a distinctive ASCII synthetic vault marker');
  if (!/^[a-zA-Z0-9_.-]+$/.test(c.wdaBundleId)) throw Error('Invalid signed WDA bundle identifier');
  if (c.syntheticVaultConfirmed !== true) throw Error('Dedicated synthetic vault must be explicitly confirmed');
  const expires = Date.parse(c.signingExpiresAt);
  if (!Number.isFinite(expires) || expires - now < 30 * 60 * 1000) throw Error('WDA signing expiry must be known and more than 30 minutes away');
  return c;
}

export function capabilities(c) {
  validateConfig(c);
  return { platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': c.udid,
    'appium:platformVersion': c.platformVersion, 'appium:usePreinstalledWDA': true,
    'appium:updatedWDABundleId': c.wdaBundleId, 'appium:updatedWDABundleIdSuffix': '',
    'appium:autoLaunch': false, 'appium:noReset': true, 'appium:fullReset': false,
    'appium:newCommandTimeout': 120, 'appium:wdaLaunchTimeout': 60000,
    'appium:showXcodeLog': false };
}

export function matchesDevice(devices, c) {
  return Array.isArray(devices) && devices.some(d => d?.paired === true && d?.udid === c.udid && d?.productVersion === c.platformVersion);
}

export async function probeDevices(mod) {
  const mux = await mod.createUsbmux();
  let listed;
  try { listed = await mux.listDevices(); } finally { await mux.close(); }
  const result = [];
  const udids = [...new Set(listed.filter(d => d.Properties?.ConnectionType === 'USB').map(d => d.Properties?.SerialNumber).filter(Boolean))];
  for (const udid of udids) {
    let lockdown;
    try {
      ({ lockdownService: lockdown } = await mod.createLockdownServiceByUDID(udid));
      const productVersion = await lockdown.getProductVersion();
      result.push({ udid, productVersion, paired: true });
    } catch { result.push({ udid, paired: false }); }
    finally { lockdown?.close(); }
  }
  return result;
}

export async function request(base, method, route, body, timeout = 90000) {
  const response = await fetch(new URL(route, base), { method, redirect: 'error',
    signal: AbortSignal.timeout(timeout), headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const json = await response.json();
  if (!response.ok || json.value?.error) throw Error(`WebDriver ${json.value?.error || response.status}`);
  return json.value;
}

export async function candidateHashes(dir) {
  const result = {};
  for (const name of ['main.js', 'manifest.json', 'styles.css']) {
    const bytes = await readFile(join(dir, name));
    if (!bytes.length) throw Error(`Empty runtime file: ${name}`);
    result[name] = createHash('sha256').update(bytes).digest('hex');
  }
  return result;
}

export function visibleSections(xml) {
  const result = [];
  for (const match of String(xml).matchAll(/<XCUIElementTypeStaticText\b[^>]*\/>/g)) {
    const tag = match[0], label = tag.match(/(?:label|name)="(Synthetic section \d{2})"/), y = tag.match(/\sy="([^"]+)"/);
    if (/visible="true"/.test(tag) && label && y && Number.isFinite(Number(y[1]))) result.push({ label: label[1], y: Number(y[1]) });
  }
  return result;
}

export function scrollMoved(before, after) {
  return before.some(b => after.some(a => a.label === b.label && Math.abs(a.y - b.y) > 30));
}

// No screenshots, UI actions, or app activation before the dedicated-vault guard.
// The user initially opens the marker note in the dedicated synthetic vault.
export async function runSmoke(c, api, saveArtifact, record = () => {}) {
  validateConfig(c);
  let id;
  const elementKey = 'element-6066-11e4-a52e-4f735466cecf';
  const session = await api('POST', '/session', { capabilities: { alwaysMatch: capabilities(c) } });
  id = session?.sessionId;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9-]+$/.test(id)) throw Error('Invalid owned WebDriver session');
  const prefix = `/session/${id}`;
  const marker = async (wait = false) => {
    const deadline = Date.now() + (wait ? 20000 : 0);
    do {
      const active = await api('POST', `${prefix}/execute/sync`, { script: 'mobile: activeAppInfo', args: [] });
      if (active?.bundleId !== 'md.obsidian' && !wait) throw Error('Obsidian must be foreground in the dedicated synthetic vault');
      if (active?.bundleId === 'md.obsidian') {
        const items = await api('POST', `${prefix}/elements`, { using: '-ios predicate string', value: `label == '${c.vaultMarker}' OR name == '${c.vaultMarker}'` });
        for (const item of items || []) {
          const element = item[elementKey];
          if (element && await api('GET', `${prefix}/element/${encodeURIComponent(element)}/displayed`) === true) return element;
        }
      }
      if (!wait || Date.now() >= deadline) break;
      await new Promise(resolve => setTimeout(resolve, 500));
    } while (true);
    throw Error('Expected dedicated vault marker is not visible; open the synthetic marker note manually');
  };
  const shot = async name => {
    const data = await api('GET', `${prefix}/screenshot`);
    if (typeof data !== 'string' || !data.length) throw Error('Empty screenshot');
    await saveArtifact(name, Buffer.from(data, 'base64'));
  };
  let failure;
  try {
    for (let round = 1; round <= 3; round++) {
      const element = await marker();
      await shot(`round-${round}-before.png`);
      await api('POST', `${prefix}/element/${encodeURIComponent(element)}/click`, {});
      const before = visibleSections(await api('GET', `${prefix}/source`));
      if (!before.length) throw Error('Synthetic numbered sections are not visible');
      await api('POST', `${prefix}/execute/sync`, { script: 'mobile: swipe', args: [{ direction: 'up' }] });
      await marker();
      const after = visibleSections(await api('GET', `${prefix}/source`));
      if (!scrollMoved(before, after)) throw Error('Swipe acknowledged but synthetic content movement was not verified');
      await shot(`round-${round}-after-swipe.png`);
      await api('POST', `${prefix}/execute/sync`, { script: 'mobile: terminateApp', args: [{ bundleId: 'md.obsidian' }] });
      await api('POST', `${prefix}/execute/sync`, { script: 'mobile: activateApp', args: [{ bundleId: 'md.obsidian' }] });
      await marker(true);
      await shot(`round-${round}-reopened.png`);
      record({ round, status: 'passed', scrollVerified: true, before, after });
    }
    return { rounds: 3, scrollVerified: true, reconnectVerified: false, productScenariosVerified: false };
  } catch (error) { failure = error; throw error; }
  finally {
    try { await api('DELETE', prefix); }
    catch (error) { record({ cleanup: 'failed' }); if (!failure) throw error; }
  }
}
