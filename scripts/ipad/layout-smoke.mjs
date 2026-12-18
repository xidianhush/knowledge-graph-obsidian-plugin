// P3 device check: layout editing on the dedicated synthetic vault must stay
// continuous — a drag that saves a layout must not surface the transient
// "Updating the graph layout" banner, and the editing controls must keep working.
//
// This is an assisted real-device check, not product/experience acceptance:
// it asserts banner-text absence and control responsiveness only. It cannot
// judge reflow smoothness or drag feel, and it intentionally fails closed when
// the graph view or layout-editing switch cannot be found.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { validateConfig, request, capabilities } from './core.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const local = path.join(root, '.local/ipad-automation');
const configFile = path.join(local, 'config.json');
const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
const out = path.join(local, 'runs', runId);
const startedAt = new Date().toISOString();
const report = {
  schemaVersion: 1, command: 'layout-smoke', startedAt, status: 'failed', checks: [], steps: [], screenshots: [],
  limitations: [
    'No assertion on visual continuity, reflow or drag smoothness',
    'Assisted real-device check; not product or user-experience acceptance',
    'Synthetic KM Automation vault only',
  ],
  deviceToken: null,
};
await fs.mkdir(out, { recursive: true });

const elementKey = 'element-6066-11e4-a52e-4f735466cecf';
let sessionId;
let api;

async function findOne(prefix, predicate) {
  try {
    const r = await api('POST', `${prefix}/element`, { using: '-ios predicate string', value: predicate });
    return r?.[elementKey] ?? null;
  } catch { return null; }
}
async function enabledOf(prefix, id) {
  if (!id) return null;
  try { return await api('GET', `${prefix}/element/${encodeURIComponent(id)}/enabled`); } catch { return null; }
}
async function save(name, data) {
  await fs.writeFile(path.join(out, name), data);
  if (name.endsWith('.png')) report.screenshots.push(name);
}
async function shot(prefix, name) {
  const png = Buffer.from(await api('GET', `${prefix}/screenshot`), 'base64');
  if (!png.length) throw Error('Empty screenshot');
  await save(name, png);
}
async function sampleBanner(prefix, label, rounds = 5, gap = 800) {
  const samples = [];
  for (let i = 0; i < rounds; i++) {
    const xml = await api('GET', `${prefix}/source`);
    samples.push({ round: i + 1, banner: /Updating the graph layout/i.test(xml) });
    if (i < rounds - 1) await new Promise(r => setTimeout(r, gap));
  }
  report.checks.push({ name: `no transient banner during ${label}`, ok: samples.every(s => !s.banner), samples });
  return samples.every(s => !s.banner);
}
async function click(prefix, id) { await api('POST', `${prefix}/element/${encodeURIComponent(id)}/click`, {}); }

try {
  const config = validateConfig(JSON.parse(await fs.readFile(configFile, 'utf8')));
  report.deviceToken = createHash('sha256').update(config.udid).digest('hex').slice(0, 12);
  api = (method, route, body) => request(config.server, method, route, body);
  const session = await api('POST', '/session', { capabilities: { alwaysMatch: capabilities(config) } });
  sessionId = session?.sessionId;
  if (typeof sessionId !== 'string' || !/^[a-zA-Z0-9-]+$/.test(sessionId)) throw Error('Invalid owned WebDriver session');
  const prefix = `/session/${sessionId}`;
  await api('POST', `${prefix}/execute/sync`, { script: 'mobile: activateApp', args: [{ bundleId: 'md.obsidian' }] });
  await new Promise(r => setTimeout(r, 800));

  if (!(await findOne(prefix, "label == 'Finish layout editing'"))) {
    const enter = await findOne(prefix, "label == 'Adjust layout'");
    if (!enter) throw Error('Open the Knowledge graph view, then rerun this check');
    await click(prefix, enter);
    await new Promise(r => setTimeout(r, 1200));
    report.checks.push({ name: 'entered layout editing', ok: true });
  } else report.checks.push({ name: 'already in layout editing', ok: true });

  const canvas = await findOne(prefix, "label == 'Knowledge graph canvas'");
  if (!canvas) throw Error('Graph canvas not found');
  const rect = await api('GET', `${prefix}/element/${encodeURIComponent(canvas)}/rect`);
  report.canvas = rect;
  await shot(prefix, 'before-drag.png');

  const fromX = Math.round(rect.x + rect.width / 2);
  const fromY = Math.round(rect.y + rect.height / 2);
  await api('POST', `${prefix}/execute/sync`, {
    script: 'mobile: dragFromToForDuration',
    args: [{ duration: 0.9, fromX, fromY, toX: fromX + 60, toY: fromY + 110 }],
  });
  report.steps.push({ step: 'drag note bubble in layout editing', from: { x: fromX, y: fromY }, to: { x: fromX + 60, y: fromY + 110 } });
  await new Promise(r => setTimeout(r, 900));

  const undo = await findOne(prefix, "label == 'Undo'");
  const undoEnabled = await enabledOf(prefix, undo);
  report.checks.push({ name: 'layout change committed (Undo enabled)', ok: undoEnabled === true, undoEnabled });
  const afterDrag = await sampleBanner(prefix, 'after-drag');
  await shot(prefix, 'after-drag.png');

  if (undo && undoEnabled === true) { await shot(prefix, 'before-undo.png'); await click(prefix, undo); await new Promise(r => setTimeout(r, 900)); }
  const afterUndo = await sampleBanner(prefix, 'after-undo');
  await shot(prefix, 'after-undo.png');

  const stillEditing = Boolean(await findOne(prefix, "label == 'Finish layout editing'"));
  report.checks.push({ name: 'still in layout editing after interactions', ok: stillEditing });
  const finish = await findOne(prefix, "label == 'Finish layout editing'");
  if (finish) { await click(prefix, finish); await new Promise(r => setTimeout(r, 500)); }
  await shot(prefix, 'after-exit.png');

  report.status = report.checks.every(c => c.ok) && afterDrag && afterUndo ? 'passed' : 'failed';
} catch (error) {
  report.status = 'failed';
  report.reason = error?.message || 'Device layout smoke failed; check graph view, layout editing and WebDriver state';
} finally {
  if (sessionId) { try { await api('DELETE', `/session/${sessionId}`); } catch { /* owned session cleanup */ } }
  report.finishedAt = new Date().toISOString();
  report.elapsedMs = Date.parse(report.finishedAt) - Date.parse(report.startedAt);
  await save('report.json', JSON.stringify(report, null, 2) + '\n');
  const lines = [
    '# iPad layout smoke', '', `Status: ${report.status}`, `Elapsed: ${report.elapsedMs} ms`, '',
    ...report.checks.map(c => `- ${c.ok ? 'PASS' : 'FAIL'} ${c.name}`), '',
    report.reason || '', '',
    'Banner-text absence and control responsiveness only; not product or user-experience acceptance.',
  ];
  await save('REPORT.md', lines.join('\n') + '\n');
  console.log(`iPad layout-smoke: ${report.status}; report: ${path.relative(root, path.join(out, 'report.json'))}`);
  process.exitCode = report.status === 'passed' ? 0 : 1;
}
