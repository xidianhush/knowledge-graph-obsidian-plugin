// Read-only USB + lockdown probe. No pairing, app launch or vault access commands.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { probeDevices } from './core.mjs';
const root = fileURLToPath(new URL('../../', import.meta.url));
const nm = path.join(root, '.local/ipad-automation/toolchain/node_modules');
let entry;
for (const base of [path.join(nm, 'appium-xcuitest-driver/node_modules'), nm]) {
  const candidate = path.join(base, 'appium-ios-remotexpc/build/src/index.js');
  try { await fs.access(candidate); entry = candidate; break; } catch { /* next pinned dependency location */ }
}
if (!entry) throw Error('Pinned appium-ios-remotexpc dependency unavailable');
const devices = await probeDevices(await import(pathToFileURL(entry).href));
console.log(JSON.stringify(devices));
