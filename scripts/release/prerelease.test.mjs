import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  RUNTIME_FILES, STAGES, parseReleaseTag, assertVersionMatch, assertAssetNames,
  hashRuntimeDir, compareAssets, promotionGate, stablePushPlan,
} from './prerelease-lib.mjs';

const hashes = {
  'main.js': { bytes: 10, sha256: 'a'.repeat(64) },
  'manifest.json': { bytes: 2, sha256: 'b'.repeat(64) },
  'styles.css': { bytes: 3, sha256: 'c'.repeat(64) },
};
const stage = () => ({ status: 'passed' });
function evidence(overrides = {}) {
  return {
    schemaVersion: 1, tag: '1.0.9-pre.1', version: '1.0.9', commit: 'abcdef1',
    stages: {
      prepare: { status: 'passed', assets: hashes },
      candidate: { status: 'passed', mode: 'github', assets: hashes },
      gates: stage(), 'device-install': stage(), 'device-smoke': stage(),
    },
    promotedAt: null,
    ...overrides,
  };
}

test('prerelease tags must be strict X.Y.Z or X.Y.Z-pre.N without a v prefix', () => {
  assert.deepEqual(parseReleaseTag('1.0.9-pre.1'), { tag: '1.0.9-pre.1', kind: 'prerelease', version: '1.0.9', sequence: 1 });
  assert.equal(parseReleaseTag('1.0.9').kind, 'stable');
  for (const bad of ['v1.0.9', '1.0.9-pre', '1.0.9-pre.0abc', '01.0.9', '1.0', '', null, '1.0.9-pre.1.2']) assert.equal(parseReleaseTag(bad), null, String(bad));
});

test('tag base must match the manifest and package versions', () => {
  const parsed = parseReleaseTag('1.0.9-pre.2');
  assert.equal(assertVersionMatch(parsed, '1.0.9', '1.0.9').version, '1.0.9');
  assert.throws(() => assertVersionMatch(parsed, '1.0.8', '1.0.8'), /does not match manifest/);
  assert.throws(() => assertVersionMatch(parsed, '1.0.9', '1.0.8'), /manifest .* package/);
  assert.throws(() => assertVersionMatch(parseReleaseTag('1.0.8'), '1.0.9', '1.0.9'), /stable tag/);
});

test('runtime asset set is exactly the three Obsidian files', () => {
  assert.deepEqual(assertAssetNames(['styles.css', 'main.js', 'manifest.json']), ['main.js', 'manifest.json', 'styles.css']);
  assert.throws(() => assertAssetNames(['main.js']), /exactly/);
  assert.throws(() => assertAssetNames([...RUNTIME_FILES, 'data.json']), /exactly/);
});

test('hashRuntimeDir rejects missing, empty and unexpected files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'km-prerelease-'));
  try {
    assert.throws(() => hashRuntimeDir(dir), /missing runtime asset: main.js/);
    for (const name of RUNTIME_FILES) fs.writeFileSync(path.join(dir, name), name);
    const assets = hashRuntimeDir(dir);
    assert.deepEqual(Object.keys(assets).sort(), [...RUNTIME_FILES].sort());
    fs.writeFileSync(path.join(dir, 'extra.txt'), 'x');
    assert.throws(() => hashRuntimeDir(dir), /unexpected files/);
    fs.rmSync(path.join(dir, 'extra.txt'));
    fs.writeFileSync(path.join(dir, 'main.js'), '');
    assert.throws(() => hashRuntimeDir(dir), /empty runtime asset: main.js/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('asset comparison fails closed on any byte difference', () => {
  assert.deepEqual(compareAssets(hashes, hashes), RUNTIME_FILES);
  const changed = { ...hashes, 'main.js': { bytes: 11, sha256: 'd'.repeat(64) } };
  assert.throws(() => compareAssets(hashes, changed), /asset bytes differ/);
  assert.throws(() => compareAssets(hashes, { ...hashes, 'styles.css': undefined }), /missing/);
});

test('promotion requires every stage, a GitHub-fetched candidate and matching bytes', () => {
  assert.equal(promotionGate(evidence()).ok, true);
  assert.equal(promotionGate(evidence({ promotedAt: 'now' })).ok, false);
  assert.equal(promotionGate(evidence({ tag: '1.0.9' })).ok, false);
  assert.equal(promotionGate(evidence({ version: '1.0.8' })).ok, false);
  const simulated = evidence();
  simulated.stages.candidate = { status: 'passed', mode: 'simulated', assets: hashes };
  assert.equal(promotionGate(simulated).ok, false);
  assert.match(promotionGate(simulated).problems.join('; '), /not fetched from the GitHub prerelease/);
  const skipped = evidence();
  skipped.stages['device-smoke'] = { status: 'pending' };
  const gate = promotionGate(skipped);
  assert.equal(gate.ok, false);
  assert.ok(gate.problems.includes(`stage not passed: device-smoke`));
  const tampered = evidence();
  tampered.stages.candidate.assets = { ...hashes, 'main.js': { bytes: 1, sha256: 'e'.repeat(64) } };
  assert.match(promotionGate(tampered).problems.join('; '), /asset bytes differ/);
});

test('stable push plan creates an annotated tag from the verified commit only', () => {
  const plan = stablePushPlan({ version: '1.0.9', commit: 'abcdef1234' });
  assert.equal(plan.tag, '1.0.9');
  assert.deepEqual(plan.commands[0], ['git', ['tag', '-a', '1.0.9', 'abcdef1234', '-m', 'Knowledge Map 1.0.9']]);
  assert.deepEqual(plan.commands[1], ['git', ['push', 'origin', 'refs/tags/1.0.9']]);
  assert.throws(() => stablePushPlan({ version: '1.0.9-pre.1', commit: 'abcdef1234' }), /invalid stable version/);
  assert.throws(() => stablePushPlan({ version: '1.0.9', commit: 'HEAD' }), /invalid commit/);
});

test('stage list used by the gate matches the evidence stages production writes', () => {
  assert.deepEqual([...STAGES], ['prepare', 'candidate', 'gates', 'device-install', 'device-smoke']);
  for (const name of STAGES) assert.equal(typeof evidence().stages[name], 'object');
});
