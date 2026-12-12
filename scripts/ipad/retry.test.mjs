// Offline acceptance for the RED-107 P0 retry candidate (scripts/ipad/retry.mjs).
//
// A local node:http server mocks the Appium/command side: it creates/removes
// W3C sessions, answers mobile: terminateApp/activateApp, and routes the
// synthetic sync action through a receiver that deduplicates by operationId
// (a second delivery must be acknowledged as an idempotent duplicate and must
// not create a second record). No iPad, Appium server, tunnel or network
// access is needed.
//
// Covered:
//   1. default: timeout fails immediately, one send, no session rebuild
//   2. opt-in (--retry-once): timeout -> rebuild session -> single resend,
//      receiver keeps one record, second delivery is an idempotent duplicate,
//      duplicatesCreated === 0, evidence attempts === 2, retry.used === true
//   3. opt-in: both attempts time out -> failed, attempts === 2, never a third
//      send, retry.exhausted === true
//   4. opt-in but first attempt succeeds -> attempts === 1, retry.used === false
//   5. publish action with opt-in -> still one send, no retry
//
// Evidence: .local/red-107-20261211/device-retry/ (ignored, not deliverable).
// Run: node --test scripts/ipad/retry.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { request } from './core.mjs';
import { ActionTimeoutError, MAX_RETRY_ATTEMPTS, MAX_SEND_ATTEMPTS, NON_RETRYABLE_ACTIONS, RETRY_MODE_ENV, RETRY_SAFE_ACTIONS, isRetryableAction, resolveRetryMode, runAppiumActionWithRetry } from './retry.mjs';

const evidenceDir = fileURLToPath(new URL('../../.local/red-107-20261211/device-retry/', import.meta.url));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const capabilities = { platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': 'mock-device' };
const scenarios = [];
const contractChecks = [];

function check(name, condition, detail = null) {
  contractChecks.push({ name, pass: condition === true, detail });
}

// mode: 'processed' | 'ack-lost' | 'never'
//   processed -> first delivery is accepted and completed
//   ack-lost  -> first delivery is accepted but never completed; the duplicate
//                delivery completes it (the original ack was lost)
//   never     -> accepted but never completes
function createReceiver(mode) {
  const records = [];
  const state = { actions: 0, duplicateAcks: 0 };
  return {
    get records() { return records; },
    get actions() { return state.actions; },
    get duplicateAcks() { return state.duplicateAcks; },
    handle(operationId) {
      state.actions++;
      const existing = records.find(record => record.operationId === operationId);
      if (existing) {
        state.duplicateAcks++;
        if (mode === 'ack-lost') existing.processed = true;
        return { accepted: false, duplicate: true, idempotentAck: true, recordId: existing.recordId, processed: existing.processed };
      }
      const record = { operationId, recordId: `record-${records.length + 1}`, processed: mode === 'processed' };
      records.push(record);
      return { accepted: true, duplicate: false, recordId: record.recordId, processed: record.processed };
    },
    status(operationId) {
      const record = records.find(entry => entry.operationId === operationId);
      return { processed: record?.processed === true, recordId: record?.recordId ?? null, acceptedRecords: records.length };
    },
    // A correct receiver only ever accepts one record for one operationId.
    duplicatesCreated() { return Math.max(0, records.length - 1); },
  };
}

async function startMockAppium(t, { mode }) {
  const stats = { sessionCreates: 0, sessionDeletes: 0, terminateCalls: 0, activateCalls: 0 };
  const receiver = createReceiver(mode);
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    const body = raw ? JSON.parse(raw) : undefined;
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    const reply = payload => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ value: payload })); };
    if (path === '/session' && req.method === 'POST') {
      stats.sessionCreates++;
      return reply({ sessionId: `appium-session-${stats.sessionCreates}`, capabilities: {} });
    }
    if (/^\/session\/[^/]+$/.test(path) && req.method === 'DELETE') {
      stats.sessionDeletes++;
      return reply(null);
    }
    const executeMatch = /^\/session\/[^/]+\/execute\/sync$/.exec(path);
    if (executeMatch && req.method === 'POST') {
      const script = body?.script;
      if (script === 'mobile: terminateApp') { stats.terminateCalls++; return reply(null); }
      if (script === 'mobile: activateApp') { stats.activateCalls++; return reply({ bundleId: 'md.obsidian', pid: 1000 + stats.activateCalls }); }
      const operationId = body?.args?.[0]?.operationId;
      if (script === 'mobile: retryTestAction' && operationId) return reply(receiver.handle(operationId));
      if (script === 'mobile: retryTestCompletion' && operationId) return reply(receiver.status(operationId));
      return reply({ error: 'unknown-command', message: String(script) });
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ value: { error: 'unknown-command', message: path } }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, stats, receiver, api: (method, route, body) => request(base, method, route, body) };
}

async function runScenario(t, options) {
  const mock = await startMockAppium(t, { mode: options.mode });
  const operationId = options.operationId ?? 'op-1';
  const send = session => mock.api('POST', `${session.prefix}/execute/sync`, { script: 'mobile: retryTestAction', args: [{ operationId, payload: { text: 'continuity probe' } }] });
  const waitForCompletion = async session => (await mock.api('POST', `${session.prefix}/execute/sync`, { script: 'mobile: retryTestCompletion', args: [{ operationId }] }))?.processed === true;
  const evidence = await runAppiumActionWithRetry({
    api: mock.api, capabilities, action: options.action ?? 'sync-event', operationId, send, waitForCompletion,
    retryMode: options.retryMode ?? { enabled: false, source: 'default' }, retryOnce: options.retryOnce,
    timeoutMs: options.timeoutMs ?? 120, pollIntervalMs: 10,
    countDuplicates: () => mock.receiver.duplicatesCreated(),
  });
  const sendsAtReturn = mock.receiver.actions;
  await sleep(100); // a late retry or third send would show up here
  const result = {
    name: options.name, evidence, lateSend: mock.receiver.actions !== sendsAtReturn,
    stats: { ...mock.stats },
    receiver: { actions: sendsAtReturn, records: mock.receiver.records.length, duplicateAcks: mock.receiver.duplicateAcks, duplicatesCreated: mock.receiver.duplicatesCreated() },
    assertions: [],
  };
  result.assert = (label, condition, detail = null) => result.assertions.push({ assertion: label, pass: condition === true, detail });
  scenarios.push(result);
  return result;
}

function scenarioTest(options, assertions) {
  return async t => {
    const result = await runScenario(t, options);
    assertions(result);
    result.pass = result.assertions.length > 0 && result.assertions.every(row => row.pass);
    const failed = result.assertions.filter(row => !row.pass);
    if (failed.length) {
      for (const row of failed) console.log(`  FAILED: ${row.assertion}${row.detail === null ? '' : ` :: ${JSON.stringify(row.detail)}`}`);
    }
    assert.ok(result.pass, `${options.name}: ${failed.map(row => row.assertion).join('; ')}`);
  };
}

test('retry contract: hard limits, default-deny action lists and opt-in parsing', () => {
  check('MAX_RETRY_ATTEMPTS is exactly 1', MAX_RETRY_ATTEMPTS === 1, MAX_RETRY_ATTEMPTS);
  check('MAX_SEND_ATTEMPTS is exactly 2', MAX_SEND_ATTEMPTS === 2, MAX_SEND_ATTEMPTS);
  for (const action of RETRY_SAFE_ACTIONS) check(`retry-safe action ${action}`, isRetryableAction(action) === true);
  for (const action of NON_RETRYABLE_ACTIONS) check(`non-retryable action ${action}`, isRetryableAction(action) === false);
  check('unknown action is not retryable (default deny)', isRetryableAction('something-else') === false);
  check('empty action is not retryable', isRetryableAction('') === false);
  const cases = [
    ['default disabled', { argv: [], env: {} }, false, 'default'],
    ['--retry-once enables', { argv: ['--retry-once'], env: {} }, true, 'flag'],
    [`${RETRY_MODE_ENV}=1 enables`, { argv: [], env: { [RETRY_MODE_ENV]: '1' } }, true, 'env'],
    [`${RETRY_MODE_ENV}=0 stays disabled`, { argv: [], env: { [RETRY_MODE_ENV]: '0' } }, false, 'default'],
    ['flag+env records both sources', { argv: ['--retry-once'], env: { [RETRY_MODE_ENV]: 'true' } }, true, 'flag+env'],
  ];
  for (const [name, input, enabled, source] of cases) {
    const mode = resolveRetryMode(input);
    check(name, mode.enabled === enabled && mode.source === source, mode);
  }
  check('ActionTimeoutError is a timeout error', new ActionTimeoutError(5).timeout === true);
  assert.ok(contractChecks.every(row => row.pass), contractChecks.filter(row => !row.pass).map(row => row.name).join('; '));
});

test('default mode: one send, timeout fails immediately, no session rebuild', scenarioTest({ name: 'default-ack-timeout-no-retry', mode: 'ack-lost' }, result => {
  const { evidence, stats, receiver } = result;
  result.assert('run fails', evidence.ok === false);
  result.assert('exactly one attempt', evidence.attempts === 1, evidence.attempts);
  result.assert('retry disabled', evidence.retry.enabled === false);
  result.assert('retry not used', evidence.retry.used === false);
  result.assert('session rebuild absent', evidence.retry.sessionRebuild === null);
  result.assert('skip reason retry-not-enabled', evidence.retry.skippedReason === 'retry-not-enabled', evidence.retry.skippedReason);
  result.assert('attempt1 timeout', evidence.retry.attempt1?.timeout === true);
  result.assert('attempt2 absent', evidence.retry.attempt2 === null);
  result.assert('error is a timeout', /did not complete/.test(String(evidence.error)), evidence.error);
  result.assert('event sent exactly once', receiver.actions === 1 && receiver.records === 1, receiver);
  result.assert('no app relaunch', stats.terminateCalls === 0 && stats.activateCalls === 0, stats);
  result.assert('single Appium session', stats.sessionCreates === 1, stats.sessionCreates);
  result.assert('owned session closed', stats.sessionDeletes === 1, stats.sessionDeletes);
  result.assert('duplicatesCreated is 0', evidence.duplicatesCreated === 0, evidence.duplicatesCreated);
  result.assert('no late resend', result.lateSend === false);
}));

test('opt-in: timeout -> rebuild -> one resend; receiver accepts once and acks duplicate', scenarioTest({ name: 'opt-in-second-attempt-succeeds', mode: 'ack-lost', retryOnce: true }, result => {
  const { evidence, stats, receiver } = result;
  result.assert('run succeeds', evidence.ok === true);
  result.assert('exactly two attempts', evidence.attempts === 2, evidence.attempts);
  result.assert('retry enabled', evidence.retry.enabled === true);
  result.assert('retry used', evidence.retry.used === true);
  result.assert('retry source opt-in', evidence.retry.source === 'opt-in', evidence.retry.source);
  result.assert('maxAttempts 1', evidence.retry.maxAttempts === 1);
  result.assert('maxSendAttempts 2', evidence.retry.maxSendAttempts === 2);
  result.assert('no skipped retry', evidence.retry.skippedReason === null);
  result.assert('attempt1 timed out', evidence.retry.attempt1?.timeout === true);
  result.assert('attempt1 accepted once', evidence.retry.attempt1?.sent?.accepted === true && evidence.retry.attempt1?.sent?.duplicate === false, evidence.retry.attempt1?.sent);
  result.assert('attempt2 completed', evidence.retry.attempt2?.completion === true);
  result.assert('session rebuild recorded', evidence.retry.sessionRebuild?.newSessionId !== undefined && evidence.retry.attempt2?.sessionId === evidence.retry.sessionRebuild?.newSessionId, evidence.retry.sessionRebuild);
  result.assert('rebuild steps are terminate/activate/close/create', JSON.stringify(evidence.retry.sessionRebuild?.steps?.map(step => step.step)) === JSON.stringify(['terminate-app', 'activate-app', 'close-old-session', 'create-session']), evidence.retry.sessionRebuild?.steps);
  result.assert('event sent exactly twice', receiver.actions === 2 && receiver.duplicateAcks === 1, receiver);
  result.assert('exactly one app relaunch', stats.terminateCalls === 1 && stats.activateCalls === 1, stats);
  result.assert('two Appium sessions', stats.sessionCreates === 2, stats.sessionCreates);
  result.assert('all owned sessions closed', stats.sessionDeletes === 2, stats.sessionDeletes);
  result.assert('receiver kept exactly one record (idempotent)', receiver.records === 1, receiver);
  result.assert('second delivery acknowledged as duplicate', evidence.retry.attempt2?.sent?.duplicate === true && evidence.retry.attempt2?.sent?.idempotentAck === true, evidence.retry.attempt2?.sent);
  result.assert('both deliveries reference the same record', evidence.retry.attempt1?.sent?.recordId === evidence.retry.attempt2?.sent?.recordId, { first: evidence.retry.attempt1?.sent, second: evidence.retry.attempt2?.sent });
  result.assert('duplicatesCreated is 0', evidence.duplicatesCreated === 0, evidence.duplicatesCreated);
  result.assert('no late third send', result.lateSend === false);
}));

test('opt-in: both attempts time out, stops after two sends (no third)', scenarioTest({ name: 'opt-in-exhausted-no-third-send', mode: 'never', retryOnce: true }, result => {
  const { evidence, stats, receiver } = result;
  result.assert('run fails', evidence.ok === false);
  result.assert('exactly two attempts', evidence.attempts === 2, evidence.attempts);
  result.assert('retry used', evidence.retry.used === true);
  result.assert('retry exhausted', evidence.retry.exhausted === true);
  result.assert('attempt2 timed out', evidence.retry.attempt2?.timeout === true);
  result.assert('event sent exactly twice', receiver.actions === 2 && receiver.duplicateAcks === 1, receiver);
  result.assert('one app relaunch only', stats.terminateCalls === 1 && stats.activateCalls === 1, stats);
  result.assert('two Appium sessions', stats.sessionCreates === 2, stats.sessionCreates);
  result.assert('no third record', receiver.records === 1, receiver.records);
  result.assert('error is a timeout', /did not complete/.test(String(evidence.error)), evidence.error);
  result.assert('duplicatesCreated is 0', evidence.duplicatesCreated === 0, evidence.duplicatesCreated);
  result.assert('no late third send', result.lateSend === false);
}));

test('opt-in: first attempt succeeds, no retry and no rebuild', scenarioTest({ name: 'opt-in-first-attempt-succeeds', mode: 'processed', retryOnce: true }, result => {
  const { evidence, stats, receiver } = result;
  result.assert('run succeeds', evidence.ok === true);
  result.assert('exactly one attempt', evidence.attempts === 1, evidence.attempts);
  result.assert('retry not used', evidence.retry.used === false);
  result.assert('session rebuild absent', evidence.retry.sessionRebuild === null);
  result.assert('attempt2 absent', evidence.retry.attempt2 === null);
  result.assert('event sent once', receiver.actions === 1 && receiver.records === 1, receiver);
  result.assert('no app relaunch', stats.terminateCalls === 0 && stats.activateCalls === 0, stats);
  result.assert('single Appium session', stats.sessionCreates === 1, stats.sessionCreates);
  result.assert('duplicatesCreated is 0', evidence.duplicatesCreated === 0, evidence.duplicatesCreated);
  result.assert('no late resend', result.lateSend === false);
}));

test('opt-in never retries publish or destructive actions', scenarioTest({ name: 'non-retryable-action-not-retried', mode: 'ack-lost', retryOnce: true, action: 'publish-layout', operationId: 'op-publish-1' }, result => {
  const { evidence, stats, receiver } = result;
  result.assert('run fails', evidence.ok === false);
  result.assert('exactly one attempt', evidence.attempts === 1, evidence.attempts);
  result.assert('retry not used', evidence.retry.used === false);
  result.assert('skip reason action-not-retryable', evidence.retry.skippedReason === 'action-not-retryable', evidence.retry.skippedReason);
  result.assert('session rebuild absent', evidence.retry.sessionRebuild === null);
  result.assert('attempt2 absent', evidence.retry.attempt2 === null);
  result.assert('event sent once', receiver.actions === 1 && receiver.records === 1, receiver);
  result.assert('no app relaunch', stats.terminateCalls === 0 && stats.activateCalls === 0, stats);
  result.assert('single Appium session', stats.sessionCreates === 1, stats.sessionCreates);
  result.assert('duplicatesCreated is 0', evidence.duplicatesCreated === 0, evidence.duplicatesCreated);
  result.assert('no late resend', result.lateSend === false);
}));

test('evidence: write offline result and markdown summary', async () => {
  const contractPass = contractChecks.length > 0 && contractChecks.every(row => row.pass);
  const scenariosPass = scenarios.length === 5 && scenarios.every(row => row.pass);
  const summary = {
    generatedAt: new Date().toISOString(),
    node: process.version,
    command: 'node --test scripts/ipad/retry.test.mjs',
    scope: 'mock Appium/receiver over node:http; no iPad, Appium server, tunnel or network access',
    pass: contractPass && scenariosPass,
    contractChecks,
    scenarios: scenarios.map(row => ({ name: row.name, pass: row.pass, assertions: row.assertions, stats: row.stats, receiver: row.receiver, evidence: row.evidence })),
  };
  await mkdir(evidenceDir, { recursive: true });
  await writeFile(join(evidenceDir, 'retry-unit-result.json'), `${JSON.stringify(summary, null, 2)}\n`);
  const lines = [
    '# Device sync retry (RED-107 P0) — offline unit check',
    '',
    `- command: \`${summary.command}\``,
    `- node: ${summary.node}`,
    `- generated: ${summary.generatedAt}`,
    `- scope: ${summary.scope}`,
    `- result: ${summary.pass ? 'PASS' : 'FAIL'}`,
    '',
    `Contract checks: ${contractChecks.filter(row => row.pass).length}/${contractChecks.length} passed`,
    '',
    '| scenario | result | assertions | sends | relaunches | sessions | duplicatesCreated |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...summary.scenarios.map(row => `| ${row.name} | ${row.pass ? 'PASS' : 'FAIL'} | ${row.assertions.filter(entry => entry.pass).length}/${row.assertions.length} | ${row.receiver.actions} | ${row.stats.terminateCalls} | ${row.stats.sessionCreates} | ${row.evidence.duplicatesCreated} |`),
    '',
  ];
  for (const row of summary.scenarios.filter(entry => !entry.pass)) {
    lines.push(`## FAILED: ${row.name}`, '');
    for (const assertion of row.assertions.filter(entry => !entry.pass)) lines.push(`- ${assertion.assertion}`);
    lines.push('');
  }
  await writeFile(join(evidenceDir, 'retry-unit-summary.md'), `${lines.join('\n')}\n`);
  assert.equal(scenarios.length, 5, 'all five scenarios must have run');
  assert.ok(scenarios.every(row => row.pass), 'all five scenarios must pass');
  assert.ok(contractPass, 'all contract checks must pass');
});
