import assert from 'node:assert/strict';
import { validateBaselineRecord } from './baseline-contract.mjs';
const value = {
  experience: 'a'.repeat(40),
  recovery: 'b'.repeat(40),
  published: 'c'.repeat(40),
  maintenance: 'd'.repeat(40),
  activeBranch: 'main',
  runtimeVersion: '1.1.5',
  syncMode: 'one-switch',
};
assert.doesNotThrow(() => validateBaselineRecord(value));
for (const change of [
  { experience: 'HEAD' },
  { syncMode: 'manual' },
  { runtimeVersion: '0.0.17' },
  { runtimeVersion: '1.0.1' },
  { runtimeVersion: '1.0.2' },
  { runtimeVersion: '1.0.3' },
  { runtimeVersion: '1.0.4' },
  { runtimeVersion: '1.0.5' },
  { runtimeVersion: '1.0.8' },
  { runtimeVersion: '1.1.3' },
  { runtimeVersion: '1.1.4' },
  { activeBranch: 'codex/baseline-convergence' },
  { activeBranch: 'codex/sync-v2-refactor' },
  { maintenance: 'HEAD' },
])
  assert.throws(() => validateBaselineRecord({ ...value, ...change }));
console.log('Baseline identity contract passed');
