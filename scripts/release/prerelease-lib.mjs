import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Pure-ish helpers for the prerelease pipeline. Kept separate from the CLI so
// the rules below can be unit tested without git, GitHub, a device or a build.

export const RUNTIME_FILES = ['main.js', 'manifest.json', 'styles.css'];
export const STAGES = ['prepare', 'candidate', 'gates', 'device-install', 'device-smoke'];
export const PRERELEASE_TAG = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-pre\.(0|[1-9][0-9]*)$/;
export const STABLE_TAG = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;

export function parseReleaseTag(tag) {
  if (typeof tag !== 'string') return null;
  const pre = PRERELEASE_TAG.exec(tag);
  if (pre) return { tag, kind: 'prerelease', version: `${pre[1]}.${pre[2]}.${pre[3]}`, sequence: Number(pre[4]) };
  const stable = STABLE_TAG.exec(tag);
  if (stable) return { tag, kind: 'stable', version: tag, sequence: null };
  return null;
}

export function assertVersionMatch(parsed, manifestVersion, packageVersion) {
  if (!parsed) throw new Error('invalid release tag: must be X.Y.Z or X.Y.Z-pre.N');
  if (manifestVersion !== packageVersion) throw new Error(`version mismatch: manifest ${manifestVersion} vs package.json ${packageVersion}`);
  if (parsed.kind === 'prerelease' && parsed.version !== manifestVersion) {
    throw new Error(`prerelease tag base ${parsed.version} does not match manifest version ${manifestVersion}`);
  }
  if (parsed.kind === 'stable' && parsed.tag !== manifestVersion) {
    throw new Error(`stable tag ${parsed.tag} does not match manifest version ${manifestVersion}`);
  }
  return parsed;
}

export function assertAssetNames(names) {
  const actual = [...new Set(names)].sort();
  const expected = [...RUNTIME_FILES].sort();
  if (actual.join('|') !== expected.join('|')) throw new Error(`runtime asset set must be exactly ${expected.join(', ')}; got ${actual.join(', ') || '(none)'}`);
  return actual;
}

export function sha256File(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function hashRuntimeDir(dir) {
  const assets = {};
  for (const name of RUNTIME_FILES) {
    const file = path.join(dir, name);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`missing runtime asset: ${name}`);
    const bytes = fs.readFileSync(file);
    if (!bytes.length) throw new Error(`empty runtime asset: ${name}`);
    assets[name] = { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
  }
  const unexpected = fs.readdirSync(dir).filter(name => !RUNTIME_FILES.includes(name) && !['SHA256SUMS', 'RELEASE_NOTES.md'].includes(name));
  if (unexpected.length) throw new Error(`unexpected files in runtime package: ${unexpected.join(', ')}`);
  for (const forbidden of ['smoke-payload.json', 'data.json']) if (fs.existsSync(path.join(dir, forbidden))) throw new Error(`refusing private file: ${forbidden}`);
  return assets;
}

export function compareAssets(expected, actual) {
  if (!expected || !actual) throw new Error('missing asset evidence on one side');
  const names = assertAssetNames(Object.keys(actual));
  for (const name of names) {
    const a = expected[name];
    const b = actual[name];
    if (!a || !b) throw new Error(`asset evidence missing for ${name}`);
    if (a.sha256 !== b.sha256 || a.bytes !== b.bytes) throw new Error(`asset bytes differ for ${name}: expected ${a.sha256}/${a.bytes}, got ${b.sha256}/${b.bytes}`);
  }
  return names;
}

export function stagePassed(evidence, stage) {
  return evidence?.stages?.[stage]?.status === 'passed';
}

// Promotion is only allowed when every required stage passed, the candidate was
// fetched from the actual GitHub prerelease (not a local simulation), and the
// fetched bytes still hash to the candidate package.
export function promotionGate(evidence) {
  const problems = [];
  if (!evidence || evidence.schemaVersion !== 1) problems.push('evidence schema missing');
  const parsed = parseReleaseTag(evidence?.tag);
  if (!parsed || parsed.kind !== 'prerelease') problems.push('evidence tag is not a prerelease tag');
  if (evidence?.version !== parsed?.version) problems.push('evidence version does not match tag base');
  for (const stage of STAGES) if (!stagePassed(evidence, stage)) problems.push(`stage not passed: ${stage}`);
  const candidate = evidence?.stages?.prepare?.assets;
  const fetched = evidence?.stages?.candidate?.assets;
  if (evidence?.stages?.candidate?.mode !== 'github') problems.push('candidate assets were not fetched from the GitHub prerelease');
  try { compareAssets(candidate, fetched); } catch (error) { problems.push(error.message); }
  if (evidence?.promotedAt) problems.push('evidence already promoted');
  return { ok: problems.length === 0, problems, version: parsed?.version ?? null, tag: evidence?.tag ?? null };
}

export function stablePushPlan({ version, commit, remote = 'origin' }) {
  if (!STABLE_TAG.test(version || '')) throw new Error('invalid stable version for promotion');
  if (!/^[0-9a-f]{7,40}$/.test(commit || '')) throw new Error('invalid commit for promotion');
  return {
    tag: version,
    ref: commit,
    commands: [
      ['git', ['tag', '-a', version, commit, '-m', `Knowledge Map ${version}`]],
      ['git', ['push', remote, `refs/tags/${version}`]],
    ],
  };
}

export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function evidenceFile(root, tag) {
  return path.join(root, '.local', 'release-pipeline', tag, 'evidence.json');
}
