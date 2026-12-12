// RED-107 P0 candidate: one-shot retry for a device-to-desktop sync action.
//
// The Appium scenario harness can call `runAppiumActionWithRetry` around one
// logical sync action. The action is sent once, then we wait (poll) for the
// completion evidence. Only when that wait times out, the retry is enabled by
// an explicit opt-in and the action is allowlisted as retry-safe, the owned
// Appium session is rebuilt (terminate app, activate app, fresh session) and
// the same logical event (same operationId) is sent exactly once more.
//
// Hard limits: max 1 retry, max 2 sends, no third send, no retry for
// publish/delete/move/layout commit actions. Default behaviour is unchanged:
// without `--retry-once` or `IPAD_RETRY_ONCE=1` a timeout fails immediately.
//
// The receiver is expected to deduplicate by operationId: a second delivery
// must be acknowledged as an idempotent duplicate and must not create a second
// record. `countDuplicates` lets the caller report that in the evidence as
// `duplicatesCreated`.

import { setTimeout as sleep } from 'node:timers/promises';

export const MAX_RETRY_ATTEMPTS = 1;
export const MAX_SEND_ATTEMPTS = 2;
export const RETRY_MODE_ENV = 'IPAD_RETRY_ONCE';
// Default deny: only actions known to be idempotent under resend are retried.
export const RETRY_SAFE_ACTIONS = Object.freeze(['note-update', 'structure-update', 'sync-event']);
// These keep single-attempt semantics even when the opt-in is present.
export const NON_RETRYABLE_ACTIONS = Object.freeze(['publish', 'publish-layout', 'publish-snapshot', 'layout-commit', 'snapshot', 'delete', 'move', 'restore']);
const SESSION_ID = /^[a-zA-Z0-9-]+$/;

export function isRetryableAction(action) {
  return typeof action === 'string' && RETRY_SAFE_ACTIONS.includes(action) && !NON_RETRYABLE_ACTIONS.includes(action);
}

export function resolveRetryMode({ argv = [], env = {} } = {}) {
  const flag = Array.isArray(argv) && argv.includes('--retry-once');
  const envValue = /^(1|true|yes)$/i.test(String(env?.[RETRY_MODE_ENV] ?? ''));
  const source = flag && envValue ? 'flag+env' : flag ? 'flag' : envValue ? 'env' : 'default';
  return { enabled: flag || envValue, source, flag, env: envValue };
}

export class ActionTimeoutError extends Error {
  constructor(timeoutMs) {
    super(`Sync action did not complete within ${timeoutMs}ms`);
    this.name = 'ActionTimeoutError';
    this.timeout = true;
    this.timeoutMs = timeoutMs;
  }
}

function errorRecord(error) {
  return { name: String(error?.name ?? 'Error'), message: String(error?.message ?? error) };
}

// api(method, route, body) mirrors core.mjs `request` bound to the Appium base
// URL. `send(session)` performs the device-side action. `waitForCompletion`
// returns true once the completion evidence is visible (for example the report
// or accepted record appears), so a timeout is decided here, not by the caller.
export async function runAppiumActionWithRetry({
  api, capabilities, action, operationId, send, waitForCompletion,
  retryMode = { enabled: false, source: 'default' }, retryOnce,
  timeoutMs = 20000, pollIntervalMs = 250, bundleId = 'md.obsidian',
  now = () => new Date(), wait = ms => sleep(ms), countDuplicates, closeSession = true, log = () => {},
} = {}) {
  for (const [name, value, type] of [['api', api, 'function'], ['send', send, 'function'], ['waitForCompletion', waitForCompletion, 'function']]) {
    if (typeof value !== type) throw TypeError(`runAppiumActionWithRetry requires ${name}()`);
  }
  if (!capabilities || typeof capabilities !== 'object') throw TypeError('runAppiumActionWithRetry requires Appium capabilities');
  if (typeof action !== 'string' || !action) throw TypeError('runAppiumActionWithRetry requires an action name');
  if (typeof operationId !== 'string' || !operationId) throw TypeError('runAppiumActionWithRetry requires an idempotency operationId');
  const retry = typeof retryOnce === 'boolean'
    ? { enabled: retryOnce, source: retryOnce ? 'opt-in' : 'default' }
    : { enabled: retryMode?.enabled === true, source: retryMode?.source ?? 'default' };
  const startedAt = now();
  const evidence = {
    version: 1, generatedAt: startedAt.toISOString(), ok: false, action, operationId, attempts: 0,
    duplicatesCreated: null, error: null,
    timing: { startedAt: startedAt.toISOString(), finishedAt: null, durationMs: null },
    retry: { enabled: retry.enabled, source: retry.source, used: false, exhausted: false,
      maxAttempts: MAX_RETRY_ATTEMPTS, maxSendAttempts: MAX_SEND_ATTEMPTS, skippedReason: null,
      attempt1: null, attempt2: null, sessionRebuild: null, warnings: [] },
    cleanup: null,
  };
  const warnings = evidence.retry.warnings;
  const recordWarning = message => {
    warnings.push({ at: now().toISOString(), message: String(message) });
    log(`retry: warning: ${message}`);
  };
  const draftSession = created => {
    const id = created?.sessionId;
    if (typeof id !== 'string' || !SESSION_ID.test(id)) throw Error('Invalid owned WebDriver session');
    return { id, prefix: `/session/${id}`, createdAt: now().toISOString() };
  };
  const createSession = async () => draftSession(await api('POST', '/session', { capabilities: { alwaysMatch: capabilities } }));
  const attemptOnce = async (index, session, sessionRebuilt) => {
    const record = {
      attempt: index, startedAt: now().toISOString(), sessionId: session.id, sessionRebuilt,
      sentAt: null, sent: null, waitStartedAt: null, completedAt: null, completion: null,
      error: null, timeout: false, durationMs: null,
    };
    if (index === 1) evidence.retry.attempt1 = record;
    else evidence.retry.attempt2 = record;
    evidence.attempts = index;
    const attemptStarted = Date.now();
    try {
      record.sentAt = now().toISOString();
      record.sent = await send(session);
      record.waitStartedAt = now().toISOString();
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        record.completion = await waitForCompletion(session);
        if (record.completion === true) {
          record.completedAt = now().toISOString();
          return record;
        }
        if (Date.now() >= deadline) throw new ActionTimeoutError(timeoutMs);
        await wait(pollIntervalMs);
      }
    } catch (error) {
      record.error = errorRecord(error);
      record.timeout = error?.timeout === true;
      throw error;
    } finally {
      record.durationMs = Date.now() - attemptStarted;
    }
  };
  let session = null, failure = null;
  try {
    session = await createSession();
    log(`retry: owned Appium session ${session.id} created`);
    try {
      await attemptOnce(1, session, false);
      evidence.ok = true;
      log(`retry: action ${action} completed on the first attempt`);
    } catch (firstError) {
      failure = firstError;
      if (firstError?.timeout !== true) {
        evidence.retry.skippedReason = 'non-timeout-error';
        log(`retry: action ${action} failed with a non-timeout error; not retrying`);
      } else if (!retry.enabled) {
        evidence.retry.skippedReason = 'retry-not-enabled';
        log(`retry: action ${action} timed out; retry opt-in is not enabled`);
      } else if (!isRetryableAction(action)) {
        evidence.retry.skippedReason = 'action-not-retryable';
        log(`retry: action ${action} timed out; action is not retry-safe, failing as before`);
      } else {
        log(`retry: action ${action} timed out after ${timeoutMs}ms; rebuilding the session for exactly one retry`);
        const rebuild = { oldSessionId: session.id, newSessionId: null, steps: [], durationMs: null };
        evidence.retry.sessionRebuild = rebuild;
        const rebuildStarted = Date.now();
        try {
          rebuild.steps.push({ step: 'terminate-app', at: now().toISOString() });
          await api('POST', `${session.prefix}/execute/sync`, { script: 'mobile: terminateApp', args: [{ bundleId }] });
          rebuild.steps.push({ step: 'activate-app', at: now().toISOString() });
          await api('POST', `${session.prefix}/execute/sync`, { script: 'mobile: activateApp', args: [{ bundleId }] });
          rebuild.steps.push({ step: 'close-old-session', at: now().toISOString() });
          try {
            await api('DELETE', session.prefix);
          } catch (closeError) {
            recordWarning(`close-old-session: ${errorRecord(closeError).message}`);
          }
          rebuild.steps.push({ step: 'create-session', at: now().toISOString() });
          const rebuilt = await createSession();
          rebuild.newSessionId = rebuilt.id;
          session = rebuilt;
          evidence.retry.used = true;
          try {
            await attemptOnce(2, session, true);
            evidence.ok = true;
            failure = null;
            log(`retry: action ${action} completed on the single retry`);
          } catch (secondError) {
            failure = secondError;
            evidence.retry.exhausted = true;
            log(`retry: action ${action} still failed after the single retry; stopping`);
          }
        } catch (rebuildError) {
          failure = rebuildError;
          evidence.retry.skippedReason = 'session-rebuild-failed';
          log(`retry: session rebuild failed; not sending a second attempt`);
        } finally {
          rebuild.durationMs = Date.now() - rebuildStarted;
        }
      }
    }
  } catch (startError) {
    failure = startError;
    if (!evidence.attempts) evidence.retry.skippedReason ??= 'session-create-failed';
  } finally {
    if (session && closeSession) {
      evidence.cleanup = { sessionId: session.id, closed: false, error: null };
      try {
        await api('DELETE', session.prefix);
        evidence.cleanup.closed = true;
      } catch (closeError) {
        evidence.cleanup.error = errorRecord(closeError);
        recordWarning(`close-session: ${errorRecord(closeError).message}`);
      }
    }
    const finishedAt = now();
    evidence.timing.finishedAt = finishedAt.toISOString();
    evidence.timing.durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime());
    evidence.error = failure ? `${errorRecord(failure).name}: ${errorRecord(failure).message}` : null;
    if (typeof countDuplicates === 'function') {
      try {
        evidence.duplicatesCreated = await countDuplicates(evidence);
      } catch (duplicateError) {
        recordWarning(`count-duplicates: ${errorRecord(duplicateError).message}`);
      }
    }
  }
  return evidence;
}
