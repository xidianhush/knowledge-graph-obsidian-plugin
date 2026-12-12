import { createHash } from 'node:crypto';

const names = ['main.js', 'manifest.json', 'styles.css'];
const vaults = ['KM Automation', 'KM Automation Fresh', 'KM Automation Direct 1203', 'KM Automation Restart 1203'];
const roots = vaults.flatMap(name => ['/' + name, '/Documents/' + name, '/Vaults/' + name, '/Documents/Vaults/' + name]);
const sha = b => createHash('sha256').update(b).digest('hex');

// Only a first install into the explicitly confirmed, newly created control vault.
// A partial prior attempt is retained and refused, never reset or overwritten.
export async function installFreshRuntime(afc, options) {
  const { vaultRoot, syntheticVaultConfirmed, markerSha256, files, expectedHashes } = options;
  if (syntheticVaultConfirmed !== true || !roots.includes(vaultRoot) || !await afc.isdir(vaultRoot)) throw Error('Unconfirmed synthetic vault');
  if (!files || Object.keys(files).sort().join('|') !== [...names].sort().join('|')) throw Error('Exactly three runtime files required');
  for (const name of names) {
    if (!Buffer.isBuffer(files[name]) || !files[name].length || !/^[0-9a-f]{64}$/.test(expectedHashes?.[name] || '') || sha(files[name]) !== expectedHashes[name]) throw Error('Runtime hash mismatch');
  }
  const manifest = JSON.parse(files['manifest.json'].toString('utf8'));
  if (manifest.id !== 'knowledge-graph-smoke' || manifest.isDesktopOnly !== false || typeof manifest.version !== 'string') throw Error('Unexpected runtime manifest');
  const marker = await afc.getFileContents(vaultRoot + '/KM_AUTOMATION_ONLY.md');
  if (!/^[0-9a-f]{64}$/.test(markerSha256 || '') || sha(marker) !== markerSha256 || !marker.toString('utf8').startsWith('# KM_AUTOMATION_ONLY\n')) throw Error('Synthetic marker mismatch');
  const plugin = vaultRoot + '/.obsidian/plugins/knowledge-graph-smoke';
  if (await afc.exists(plugin)) throw Error('Plugin directory already exists; preserve prior state');
  const enabledPath = vaultRoot + '/.obsidian/community-plugins.json';
  if (await afc.exists(enabledPath)) {
    let enabled;
    try { enabled = JSON.parse((await afc.getFileContents(enabledPath)).toString('utf8')); }
    catch { throw Error('Unknown enabled plugin list'); }
    if (!Array.isArray(enabled) || enabled.some(id => typeof id !== 'string')) throw Error('Unknown enabled plugin list');
    if (enabled.includes(manifest.id)) throw Error('Plugin is already enabled');
  }
  for (const folder of [vaultRoot + '/.obsidian', vaultRoot + '/.obsidian/plugins']) {
    if (await afc.exists(folder)) { if (!await afc.isdir(folder)) throw Error('Expected a runtime parent directory'); }
    else await afc.mkdir(folder);
  }
  await afc.mkdir(plugin);
  const hashes = {};
  for (const name of names) {
    const target = plugin + '/' + name;
    if (await afc.exists(target)) throw Error('Runtime target appeared during installation');
    await afc.setFileContents(target, files[name]);
    hashes[name] = sha(await afc.getFileContents(target));
    if (hashes[name] !== expectedHashes[name]) throw Error('Device runtime readback hash mismatch');
  }
  if (await afc.exists(plugin + '/data.json')) throw Error('Unexpected plugin state during first install');
  return { installedHashesVerified: true, hashes, version: manifest.version, oldStateCopied: false, pluginEnabledBefore: false };
}
