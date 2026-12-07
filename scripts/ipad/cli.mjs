import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { validateConfig, request, runSmoke, candidateHashes, matchesDevice } from './core.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const local = path.join(root, '.local/ipad-automation');
const toolchain = path.join(local, 'toolchain');
const command = process.argv[2];
const configFile = path.join(local, 'config.json');
const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
const out = path.join(local, 'runs', runId);
const report = { schemaVersion: 1, command, startedAt: new Date().toISOString(), status: 'blocked', checks: [], steps: [], limitations: ['USB reconnect not verified', 'No real cloud transport verification', 'No product acceptance inferred'], candidateHashes: null, installedHashesVerified: false };
await fs.mkdir(out, { recursive: true });

function run(exe, args, options = {}) {
  const result = spawnSync(exe, args, { cwd: toolchain, encoding: 'utf8', timeout: 30000, windowsHide: true, maxBuffer: 1024 * 1024, env: { ...process.env, APPIUM_HOME: path.join(local, 'appium-home') }, ...options });
  return { ok: result.status === 0 && !result.error, stdout: result.stdout || '', stderr: result.stderr || '', error: result.error?.code || null };
}
async function appiumBin() {
  const pkg = JSON.parse(await fs.readFile(path.join(toolchain, 'node_modules/appium/package.json'), 'utf8'));
  return path.join(toolchain, 'node_modules/appium', typeof pkg.bin === 'string' ? pkg.bin : pkg.bin.appium);
}
async function save(name, data) { await fs.writeFile(path.join(out, name), data); }

try {
  if (command === 'doctor') {
    let discoveredDevices = null;
    report.checks.push({ name: 'Node', ok: Number(process.versions.node.split('.')[0]) >= 24, version: process.versions.node });
    for (const pkg of ['appium', 'appium-xcuitest-driver']) {
      try {
        const p = JSON.parse(await fs.readFile(path.join(toolchain, 'node_modules', pkg, 'package.json'), 'utf8'));
        report.checks.push({ name: pkg, ok: true, version: p.version });
      } catch { report.checks.push({ name: pkg, ok: false, reason: 'Isolated toolchain not installed' }); }
    }
    if (process.platform === 'win32') {
      const devices = run('pnputil.exe', ['/enum-devices', '/connected', '/class', 'WPD']);
      await save('usb-devices.txt', devices.stdout + devices.stderr);
      report.checks.push({ name: 'Apple USB presence (not pairing proof)', ok: devices.ok && /VID_05AC|Apple iPad/i.test(devices.stdout) });
    } else report.checks.push({ name: 'Windows host', ok: false, reason: 'This tool targets Windows real-device setup' });
    try {
      const listed = run(process.execPath, [await appiumBin(), 'driver', 'list', '--installed', '--json']);
      await save('installed-drivers.txt', listed.stdout + listed.stderr);
      report.checks.push({ name: 'XCUITest registered', ok: listed.ok && listed.stdout.includes('xcuitest') });
      const devices = run(process.execPath, [path.join(root, 'scripts/ipad/probe.mjs')]);
      await save('paired-device-probe.txt', devices.stdout + devices.stderr);
      try { discoveredDevices = JSON.parse(devices.stdout); } catch { /* logs or unknown formats must not pass */ }
      report.checks.push({ name: 'Paired device discovery', ok: devices.ok && Array.isArray(discoveredDevices) && discoveredDevices.some(d => d.paired === true), reason: 'Read-only lockdown query; USB presence alone is insufficient' });
    } catch { report.checks.push({ name: 'Appium discovery', ok: false, reason: 'Toolchain unavailable' }); }
    try {
      const c = JSON.parse(await fs.readFile(configFile, 'utf8'));
      validateConfig(c);
      report.checks.push({ name: 'Configured target UDID and OS match', ok: matchesDevice(discoveredDevices, c) });
      report.deviceToken = createHash('sha256').update(c.udid).digest('hex').slice(0, 12);
      report.checks.push({ name: 'Local configuration and signing date', ok: true });
      const status = await request(c.server, 'GET', '/status', undefined, 5000);
      report.checks.push({ name: 'Appium server ready', ok: status?.ready === true });
    } catch { report.checks.push({ name: 'Local configuration / signing / server', ok: false, reason: 'Not ready; follow scripts/ipad/README.md' }); }
    report.status = report.checks.every(c => c.ok) ? 'passed' : 'blocked';
  } else if (command === 'smoke') {
    const c = validateConfig(JSON.parse(await fs.readFile(configFile, 'utf8')));
    report.deviceToken = createHash('sha256').update(c.udid).digest('hex').slice(0, 12);
    if (c.candidateDir) report.candidateHashes = await candidateHashes(path.resolve(root, c.candidateDir));
    report.control = await runSmoke(c, (method, route, body) => request(c.server, method, route, body), save, step => report.steps.push(step));
    report.status = 'passed';
  } else if (command === 'scenario') {
    // Intentionally fail closed until live native controls and file identity can be
    // calibrated. A control smoke or desktop fixture cannot certify an iPad join.
    report.reason = 'Product scenarios require verified WDA, dedicated-vault preparation, installed-byte verification and live native locator calibration. Not yet validated.';
  } else {
    throw Error('Usage: node scripts/ipad/cli.mjs doctor|smoke|scenario');
  }
} catch (error) {
  report.status = 'failed';
  // Avoid echoing server messages or configuration containing personal identifiers.
  report.reason = error?.code === 'ENOENT' ? 'Required local configuration or candidate file is missing' : 'Command failed; check environment, dedicated-vault marker and WebDriver availability';
  report.errorType = error.name;
} finally {
  report.finishedAt = new Date().toISOString();
  report.elapsedMs = Date.parse(report.finishedAt) - Date.parse(report.startedAt);
  await save('report.json', JSON.stringify(report, null, 2) + '\n');
  const lines = [`# iPad automation: ${command}`, '', `Status: ${report.status}`, `Elapsed: ${report.elapsedMs} ms`, '', ...report.checks.map(c => `- ${c.ok ? 'PASS' : 'BLOCKED'} ${c.name}${c.reason ? ': ' + c.reason : ''}`), '', report.reason || '', '', 'Control smoke is not product, reconnect, file-delivery or user-experience acceptance.'];
  await save('REPORT.md', lines.join('\n') + '\n');
  console.log(`iPad ${command}: ${report.status}; report: ${path.relative(root, path.join(out, 'report.json'))}`);
  process.exitCode = report.status === 'passed' ? 0 : report.status === 'blocked' ? 2 : 1;
}
