// Bring Obsidian to the foreground in the dedicated synthetic vault, dismiss the
// first-open "Do you trust the author of this vault?" prompt by staying in
// Restricted Mode (the control smoke only needs note text, not plugins), and make
// the configured marker note visible. Prints one JSON line.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateConfig, capabilities, request } from './core.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const configPath = path.join(root, '.local', 'ipad-automation', 'config.json');
const c = validateConfig(JSON.parse(fs.readFileSync(configPath, 'utf8').replace(/^\uFEFF/, '')));

const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function findElements(prefix, using, value) {
  const found = await request(c.server, 'POST', prefix + '/elements', { using, value });
  return (found || []).map(item => item[ELEMENT]).filter(Boolean);
}

async function displayed(prefix, elementId) {
  const value = await request(c.server, 'GET', prefix + '/element/' + encodeURIComponent(elementId) + '/displayed');
  return value === true;
}

async function markerVisible(prefix) {
  const predicate = `label == '${c.vaultMarker}' OR name == '${c.vaultMarker}'`;
  const ids = await findElements(prefix, '-ios predicate string', predicate);
  const shown = [];
  for (const id of ids) if (await displayed(prefix, id)) return id;
  if (process.env.IPAD_PREPARE_DEBUG) console.error(JSON.stringify({ markerMatches: ids.length, shown }));
  return null;
}

async function tapFirst(prefix, searches) {
  for (const [using, value] of searches) {
    for (const id of await findElements(prefix, using, value)) {
      if (!(await displayed(prefix, id))) continue;
      await request(c.server, 'POST', prefix + '/element/' + encodeURIComponent(id) + '/click', {});
      return true;
    }
  }
  return false;
}

const session = await request(c.server, 'POST', '/session', { capabilities: { alwaysMatch: capabilities(c) } });
const id = session?.sessionId;
if (!id) throw new Error('Invalid owned WebDriver session');
const prefix = '/session/' + id;
let dismissedTrustPrompt = false;
try {
  await request(c.server, 'POST', prefix + '/execute/sync', { script: 'mobile: activateApp', args: [{ bundleId: 'md.obsidian' }] });
  await sleep(1200);
  // First open of a vault that carries plugins: decline plugin execution.
  dismissedTrustPrompt = await tapFirst(prefix, [
    ['-ios predicate string', "label == 'Browse vault in Restricted Mode' OR name == 'Browse vault in Restricted Mode'"],
    ['-ios class chain', "**/XCUIElementTypeButton[`label CONTAINS 'Restricted Mode'`]"],
    ['-ios class chain', "**/XCUIElementTypeStaticText[`label CONTAINS 'Restricted Mode'`]"],
  ]);
  let visible = null;
  for (let i = 0; i < 12 && !visible; i += 1) {
    await sleep(1000);
    visible = await markerVisible(prefix);
  }
  if (!visible) {
    // Only one note exists in the control vault: tap its name in the file list.
    for (const marker of [c.vaultMarker]) {
      for (const elementId of await findElements(prefix, '-ios class chain', `**/XCUIElementTypeStaticText[\`label == '${marker}'\`]`)) {
        if (!(await displayed(prefix, elementId))) continue;
        await request(c.server, 'POST', prefix + '/element/' + encodeURIComponent(elementId) + '/click', {});
        await sleep(1500);
        visible = await markerVisible(prefix);
        if (visible) break;
      }
    }
  }
  const active = await request(c.server, 'POST', prefix + '/execute/sync', { script: 'mobile: activeAppInfo', args: [] });
  const result = { command: 'prepare-vault', markerVisible: Boolean(visible), dismissedTrustPrompt, activeApp: active?.bundleId ?? null };
  console.log(JSON.stringify(result));
  if (!result.markerVisible || result.activeApp !== 'md.obsidian') process.exitCode = 1;
} finally {
  await request(c.server, 'DELETE', '/session/' + id).catch(() => {});
}
