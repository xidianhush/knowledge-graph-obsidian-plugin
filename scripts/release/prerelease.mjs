import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  RUNTIME_FILES, STAGES, parseReleaseTag, assertVersionMatch, assertAssetNames,
  hashRuntimeDir, compareAssets, promotionGate, stablePushPlan, writeJson, readJson, evidenceFile,
} from './prerelease-lib.mjs';

// Re-runnable prerelease pipeline for the Knowledge Map plugin.
//
//   1. prepare         build + clean package the three runtime files and record hashes
//   2. candidate       fetch the GitHub prerelease assets (default) or simulate them locally
//   3. gates           run the repository regression suite (npm run check) [--browser adds DOM checks]
//   4. device-install  stage the assets for the iPad control vault and install them
//   5. device-smoke    run the existing iPad control smoke
//   6. promote         only when every stage passed: push the stable X.Y.Z tag (dry run by default)
//
// The workflow (.github/workflows/release.yml) publishes prerelease tags
// X.Y.Z-pre.N as GitHub prereleases; the stable tag X.Y.Z is pushed by the
// promote step after the candidate has been verified, so the published stable
// bytes are the same bytes that were validated. No step rewrites an existing
// Release, and every stage refuses to overwrite evidence from another tag.

const root = fileURLToPath(new URL('../..', import.meta.url));
const args = process.argv.slice(2);
const command = args[0];
const flag = name => args.includes(name);
const value = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const requireValue = name => { const v = value(name); if (!v) throw new Error(`missing ${name}`); return v; };

function run(exe, argv, extra = {}) {
  const result = spawnSync(exe, argv, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, ...extra });
  return { ok: result.status === 0 && !result.error, status: result.status, stdout: (result.stdout || '').trim(), stderr: (result.stderr || '').trim(), error: result.error?.code ?? null };
}
function runNpm(script, argv = []) {
  return run(process.execPath, [path.join(root, 'scripts', script), ...argv]);
}
// npm is a .cmd shim on Windows; spawning it directly returns EINVAL there.
function runNpmCli(line) {
  if (process.platform === 'win32') return run(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `npm ${line}`]);
  return run('npm', line.split(' '));
}
function git(...argv) { return run('git', argv); }

// The CI runner has gh installed, but a developer machine may not. The REST
// fallback keeps the pipeline re-runnable there; it only reads public Release
// metadata/assets, and verifies each asset's sha256 digest when GitHub reports
// one (GH_TOKEN is optional and only raises the anonymous rate limit).
function repositorySlug() {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  const url = git('remote', 'get-url', 'origin').stdout;
  const match = url.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?$/);
  if (!match) throw new Error('cannot derive the GitHub repository from the origin remote');
  return `${match[1]}/${match[2]}`;
}
function ghHeaders() {
  const headers = { 'User-Agent': 'knowledge-map-prerelease-pipeline', Accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
  return headers;
}
async function fetchOrThrow(url, attempts = 3) {
  let last;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fetch(url, { headers: ghHeaders() });
    } catch (error) {
      last = error;
      if (attempt < attempts) await new Promise(resolve => setTimeout(resolve, 500 * attempt));
    }
  }
  const cause = last.cause ? (last.cause.code || last.cause.message) : '';
  throw new Error(`network error for ${url}: ${last.message}${cause ? ` (${cause})` : ''}`);
}
async function restJson(url) {
  const response = await fetchOrThrow(url);
  if (!response.ok) throw new Error(`GitHub API HTTP ${response.status} for ${url}`);
  return response.json();
}
async function restRelease(tag) {
  return restJson(`https://api.github.com/repos/${repositorySlug()}/releases/tags/${encodeURIComponent(tag)}`);
}
async function downloadReleaseAssets(tag, dir) {
  const release = await restRelease(tag);
  assertAssetNames(release.assets.map(asset => asset.name));
  for (const name of RUNTIME_FILES) {
    const asset = release.assets.find(entry => entry.name === name);
    const response = await fetchOrThrow(asset.browser_download_url);
    if (!response.ok) throw new Error(`download failed for ${name}: HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    const expected = String(asset.digest || '').replace(/^sha256:/, '');
    if (expected) {
      const actual = crypto.createHash('sha256').update(bytes).digest('hex');
      if (actual !== expected) throw new Error(`digest mismatch for ${name}: expected ${expected}, actual ${actual}`);
    }
    fs.writeFileSync(path.join(dir, name), bytes);
  }
  return release;
}

function readManifest() {
  return { manifest: readJson(path.join(root, 'manifest.json')), pkg: readJson(path.join(root, 'package.json')) };
}
function evidenceFor(tag) { return evidenceFile(root, tag); }
function loadEvidence(tag) {
  const file = evidenceFor(tag);
  if (!fs.existsSync(file)) throw new Error(`no evidence for ${tag}; run prepare first`);
  const evidence = readJson(file);
  if (evidence.tag !== tag) throw new Error(`evidence tag ${evidence.tag} does not match ${tag}`);
  return evidence;
}
function saveEvidence(evidence) {
  evidence.updatedAt = new Date().toISOString();
  writeJson(evidenceFor(evidence.tag), evidence);
}
function newEvidence(tag, version, commit) {
  return {
    schemaVersion: 1, tag, version, commit, createdAt: new Date().toISOString(), updatedAt: null,
    stages: Object.fromEntries(STAGES.map(stage => [stage, { status: 'pending' }])),
    promotedAt: null, promotedStableTag: null,
  };
}
function runId(prefix) { return `${prefix}-${new Date().toISOString().replace(/[:.]/g, '-')}`; }

function cmdPrepare() {
  const tag = requireValue('--tag');
  const parsed = parseReleaseTag(tag);
  const { manifest, pkg } = readManifest();
  assertVersionMatch(parsed, manifest.version, pkg.version);
  const evidence = fs.existsSync(evidenceFor(tag)) ? loadEvidence(tag) : newEvidence(tag, parsed.version, git('rev-parse', 'HEAD').stdout);
  const dir = path.join(root, '.local', 'release-pipeline', tag);
  const packageDir = path.join(dir, 'package');
  fs.rmSync(packageDir, { recursive: true, force: true });
  const build = runNpm('build.mjs');
  if (!build.ok) throw new Error(`build failed (${build.error || build.status}): ${(build.stderr || build.stdout).split('\n').slice(-6).join('\n')}`);
  const notes = path.join(root, 'docs', `RELEASE_NOTES_${parsed.version}.md`);
  const packageArgs = ['--out', packageDir];
  if (fs.existsSync(notes)) packageArgs.push('--notes', notes);
  const packaged = runNpm('package.mjs', packageArgs);
  if (!packaged.ok) throw new Error(`package failed (${packaged.error || packaged.status}): ${(packaged.stderr || packaged.stdout).split('\n').slice(-6).join('\n')}`);
  const assets = hashRuntimeDir(packageDir);
  evidence.commit = git('rev-parse', 'HEAD').stdout;
  evidence.version = parsed.version;
  evidence.stages.prepare = {
    status: 'passed', builtAt: new Date().toISOString(), packageDir: path.relative(root, packageDir),
    releaseNotes: fs.existsSync(notes) ? path.relative(root, notes) : null, assets,
  };
  evidence.stages.candidate = { status: 'pending' };
  evidence.stages.gates = { status: 'pending' };
  evidence.stages['device-install'] = { status: 'pending' };
  evidence.stages['device-smoke'] = { status: 'pending' };
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'prepare', tag, version: parsed.version, commit: evidence.commit, assets }, null, 2));
}

function cmdCandidate() {
  return runCandidate();
}
async function runCandidate() {
  const tag = requireValue('--tag');
  const evidence = loadEvidence(tag);
  const dir = path.join(root, '.local', 'release-pipeline', tag);
  const assetsDir = path.join(dir, 'assets');
  fs.rmSync(assetsDir, { recursive: true, force: true });
  fs.mkdirSync(assetsDir, { recursive: true });
  if (flag('--simulate')) {
    const packageDir = path.join(dir, 'package');
    if (!fs.existsSync(packageDir)) throw new Error('no prepared package; run prepare first');
    for (const name of RUNTIME_FILES) fs.copyFileSync(path.join(packageDir, name), path.join(assetsDir, name));
    const assets = hashRuntimeDir(assetsDir);
    compareAssets(evidence.stages.prepare.assets, assets);
    evidence.stages.candidate = { status: 'passed', mode: 'simulated', fetchedAt: new Date().toISOString(), assets };
    saveEvidence(evidence);
    console.log(JSON.stringify({ command: 'candidate', mode: 'simulated', tag, assets, note: 'simulated assets cannot be promoted' }, null, 2));
    return;
  }
  const view = run('gh', ['--version']);
  if (view.ok) {
    const releaseView = run('gh', ['release', 'view', tag, '--json', 'isPrerelease,assets']);
    if (!releaseView.ok) throw new Error(`gh release view failed: ${releaseView.stderr || releaseView.stdout}`);
    const release = JSON.parse(releaseView.stdout);
    if (release.isPrerelease !== true) throw new Error(`${tag} is not a GitHub prerelease`);
    for (const name of RUNTIME_FILES) {
      const downloaded = run('gh', ['release', 'download', tag, '--pattern', name, '--dir', assetsDir]);
      if (!downloaded.ok) throw new Error(`download failed for ${name}: ${downloaded.stderr || downloaded.stdout}`);
    }
  } else {
    const release = await downloadReleaseAssets(tag, assetsDir);
    if (release.prerelease !== true) throw new Error(`${tag} is not a GitHub prerelease`);
  }
  assertAssetNames(fs.readdirSync(assetsDir));
  const assets = hashRuntimeDir(assetsDir);
  compareAssets(evidence.stages.prepare.assets, assets);
  evidence.stages.candidate = { status: 'passed', mode: 'github', fetchedAt: new Date().toISOString(), assets };
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'candidate', mode: 'github', tag, assets }, null, 2));
}

function cmdGates() {
  const tag = requireValue('--tag');
  const evidence = loadEvidence(tag);
  const checks = [{ name: 'npm run check', run: runNpmCli('run check') }];
  if (flag('--browser')) {
    for (const script of ['sync_notice_layout_stability_check.py', 'sync_structure_notice_browser_check.py']) {
      checks.push({ name: script, run: run(process.platform === 'win32' ? 'python' : 'python3', [path.join(root, 'scripts', script)], { timeout: 15 * 60 * 1000 }) });
    }
  }
  const failed = checks.filter(check => !check.run.ok).map(check => ({ name: check.name, status: check.run.status, error: check.run.error, tail: (check.run.stderr || check.run.stdout).split('\n').slice(-8).join('\n') }));
  evidence.stages.gates = {
    status: failed.length ? 'failed' : 'passed', ranAt: new Date().toISOString(),
    checks: checks.map(check => ({ name: check.name, ok: check.run.ok })),
    ...(failed.length ? { failures: failed } : {}),
  };
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'gates', tag, status: evidence.stages.gates.status, checks: evidence.stages.gates.checks }, null, 2));
  if (failed.length) process.exitCode = 1;
}

function ipadConfigFile() { return path.join(root, '.local', 'ipad-automation', 'config.json'); }
function stageCandidateForDevice(evidence, config) {
  const candidateDir = path.resolve(root, config.candidateDir || '.local/ipad-automation/candidate');
  fs.mkdirSync(candidateDir, { recursive: true });
  const assetsDir = path.join(root, '.local', 'release-pipeline', evidence.tag, 'assets');
  const hashes = {};
  for (const name of RUNTIME_FILES) {
    fs.copyFileSync(path.join(assetsDir, name), path.join(candidateDir, name));
    hashes[name] = evidence.stages.candidate.assets[name].sha256;
  }
  writeJson(path.join(root, '.local', 'ipad-automation', 'candidate-manifest.json'), { hashes });
  return { candidateDir: path.relative(root, candidateDir), hashes };
}

function runPrepareVault() {
  return run(process.execPath, [path.join(root, 'scripts', 'ipad', 'prepare-vault.mjs')], { timeout: 3 * 60 * 1000 });
}

function cmdDeviceInstall() {
  const tag = requireValue('--tag');
  const evidence = loadEvidence(tag);
  if (evidence.stages.candidate.status !== 'passed') throw new Error('candidate stage must pass before device install');
  if (!fs.existsSync(ipadConfigFile())) throw new Error('iPad automation config missing: .local/ipad-automation/config.json');
  const config = readJson(ipadConfigFile());
  const prepared = runPrepareVault();
  if (!prepared.ok) {
    evidence.stages['device-install'] = {
      status: 'failed', ranAt: new Date().toISOString(), phase: 'prepare-vault',
      tail: (prepared.stderr || prepared.stdout).split('\n').slice(-10).join('\n'),
    };
    saveEvidence(evidence);
    console.log(JSON.stringify({ command: 'device-install', tag, status: 'failed', phase: 'prepare-vault' }, null, 2));
    process.exitCode = 1;
    return;
  }
  const staged = stageCandidateForDevice(evidence, config);
  const install = run(process.execPath, [path.join(root, 'scripts', 'ipad', 'install-device.mjs')], { timeout: 10 * 60 * 1000 });
  evidence.stages['device-install'] = {
    status: install.ok ? 'passed' : 'failed', ranAt: new Date().toISOString(), staged,
    prepare: prepared.stdout.trim().split('\n').slice(-1)[0],
    ...(install.ok ? {} : { tail: (install.stderr || install.stdout).split('\n').slice(-10).join('\n') }),
  };
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'device-install', tag, status: evidence.stages['device-install'].status, staged }, null, 2));
  if (!install.ok) process.exitCode = 1;
}

function cmdDeviceSmoke() {
  const tag = requireValue('--tag');
  const evidence = loadEvidence(tag);
  const prepared = runPrepareVault();
  const prepareTail = prepared.stdout.trim().split('\n').slice(-1)[0] || '';
  if (!prepared.ok) {
    evidence.stages['device-smoke'] = {
      status: 'failed', ranAt: new Date().toISOString(), phase: 'prepare-vault', prepare: prepareTail,
      tail: (prepared.stderr || prepared.stdout).split('\n').slice(-10).join('\n'),
    };
    saveEvidence(evidence);
    console.log(JSON.stringify({ command: 'device-smoke', tag, status: 'failed', phase: 'prepare-vault' }, null, 2));
    process.exitCode = 1;
    return;
  }
  const smoke = run(process.execPath, [path.join(root, 'scripts', 'ipad', 'cli.mjs'), 'smoke'], { timeout: 10 * 60 * 1000 });
  evidence.stages['device-smoke'] = {
    status: smoke.ok ? 'passed' : 'failed', ranAt: new Date().toISOString(), prepare: prepareTail,
    ...(smoke.ok ? {} : { tail: (smoke.stderr || smoke.stdout).split('\n').slice(-10).join('\n') }),
  };
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'device-smoke', tag, status: evidence.stages['device-smoke'].status }, null, 2));
  if (!smoke.ok) process.exitCode = 1;
}

function cmdStatus() {
  const tag = requireValue('--tag');
  const evidence = loadEvidence(tag);
  const gate = promotionGate(evidence);
  console.log(JSON.stringify({ tag, version: evidence.version, commit: evidence.commit, stages: Object.fromEntries(Object.entries(evidence.stages).map(([name, stage]) => [name, stage.status])), promotionGate: gate }, null, 2));
}

function cmdPromote() {
  const tag = requireValue('--tag');
  const evidence = loadEvidence(tag);
  const gate = promotionGate(evidence);
  const version = gate.version;
  const stableTagInRepo = git('rev-parse', '-q', '--verify', `refs/tags/${version}`);
  const plan = {
    tag, version, commit: evidence.commit, gate,
    stableTagExistsLocally: stableTagInRepo.ok,
    commands: (() => { try { return stablePushPlan({ version, commit: evidence.commit }).commands; } catch { return null; } })(),
  };
  if (!gate.ok) {
    console.log(JSON.stringify({ command: 'promote', mode: 'refused', ...plan }, null, 2));
    process.exitCode = 1;
    return;
  }
  if (!flag('--push') || !flag('--yes')) {
    console.log(JSON.stringify({ command: 'promote', mode: 'dry-run', ...plan, note: 'add --push --yes to create and push the stable tag' }, null, 2));
    return;
  }
  if (stableTagInRepo.ok) throw new Error(`stable tag ${version} already exists locally; refusing to move it`);
  const releaseView = run('gh', ['release', 'view', version, '--json', 'tagName']);
  if (releaseView.ok) throw new Error(`stable release ${version} already exists; refusing to overwrite`);
  for (const [exe, argv] of plan.commands) {
    const result = run(exe, argv);
    if (!result.ok) throw new Error(`${exe} ${argv.join(' ')} failed: ${result.stderr || result.stdout}`);
  }
  evidence.promotedAt = new Date().toISOString();
  evidence.promotedStableTag = version;
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'promote', mode: 'pushed', tag, stableTag: version, commit: evidence.commit, next: 'CI publishes X.Y.Z; then run verify-stable --tag <prerelease> --version X.Y.Z' }, null, 2));
}

function cmdVerifyStable() {
  return runVerifyStable();
}
async function runVerifyStable() {
  const tag = requireValue('--tag');
  const version = requireValue('--version');
  const evidence = loadEvidence(tag);
  if (!evidence.promotedAt) throw new Error('promote has not run for this evidence');
  const dir = path.join(root, '.local', 'release-pipeline', tag, 'stable-assets');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  if (run('gh', ['--version']).ok) {
    for (const name of RUNTIME_FILES) {
      const downloaded = run('gh', ['release', 'download', version, '--pattern', name, '--dir', dir]);
      if (!downloaded.ok) throw new Error(`stable download failed for ${name}: ${downloaded.stderr || downloaded.stdout}`);
    }
  } else {
    await downloadReleaseAssets(version, dir);
  }
  const assets = hashRuntimeDir(dir);
  compareAssets(evidence.stages.candidate.assets, assets);
  evidence.stableVerifiedAt = new Date().toISOString();
  evidence.stages['stable-release'] = { status: 'passed', verifiedAt: evidence.stableVerifiedAt, assets, version };
  saveEvidence(evidence);
  console.log(JSON.stringify({ command: 'verify-stable', tag, version, assets }, null, 2));
}

const commands = {
  prepare: cmdPrepare, candidate: cmdCandidate, gates: cmdGates, 'device-install': cmdDeviceInstall,
  'device-smoke': cmdDeviceSmoke, status: cmdStatus, promote: cmdPromote, 'verify-stable': cmdVerifyStable,
};
try {
  if (!commands[command]) throw new Error('usage: node scripts/release/prerelease.mjs prepare|candidate|gates|device-install|device-smoke|status|promote|verify-stable --tag X.Y.Z-pre.N [...]');
  await commands[command]();
} catch (error) {
  console.error(error.message || String(error));
  process.exitCode = 1;
}
