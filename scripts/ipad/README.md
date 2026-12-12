# Windows to iPad automation

This is a dedicated local test tool, not part of the plugin bundle. No daily vault, live cloud connection or existing failed fixture is reset. Never copy Apple credentials, pairing records, certificates or device identifiers into tracked files.

## Current gates

1. Host diagnostics and control-smoke runner are implemented. Synthetic tests do not prove a real device works.
2. On the current local device, signed WDA, RemoteXPC, Documents access and three live control rounds have been verified. A physical USB replug was followed by rebuilding the owned tunnel and passing three more control rounds; this is recovery verification, not automatic reconnection. Installed plugin identity remains a separate gate; see the dated implementation record.
3. `test:ipad:scenario` now runs the original-history workflow with persistent checkpoints and explicit assistance stops. The original-history Direct and Restart cases have completed with manual assistance on the calibrated device. Their reports match the independent replay, but the preserved old origin-unverified failure did not reproduce and remains unresolved. This is not unattended or user-experience acceptance.

## Isolated setup

From the active worktree, copy `toolchain.package.json` to `.local/ipad-automation/toolchain/package.json`, then run `npm install --prefix .local/ipad-automation/toolchain --no-audit --no-fund`. The exact versions are separate from the plugin development dependencies. Keep the resulting lockfile with the local environment.

In PowerShell, set `$env:APPIUM_HOME` to the absolute `.local/ipad-automation/appium-home` path. Run the toolchain's `node_modules/appium/index.js` using Node from the toolchain directory, so Appium discovers the npm-installed driver. Verify `driver list --installed --json` before continuing; if necessary use `driver install --source=local` with the installed XCUITest package's absolute path. Never use global install or overwrite an existing Appium home.

Use `driver run xcuitest list-real-devices -- --connection wired` for USB listing (this version has no `--json` option). The doctor uses `probe.mjs` for a separate read-only lockdown query of the actual OS and compares it with the configured UDID/version. Use `driver doctor xcuitest` to inspect prerequisites. `pnputil /enum-devices /connected /class WPD` only proves USB presence.

Download the matching real-device WDA using `driver run xcuitest download-wda -- --outdir=<new-local-directory> --platform=ios --kind=real`. Record the exact source/version/hash. Do not replace a missing release with an arbitrary IPA. For the preinstalled path, follow the driver documentation regarding XCTest frameworks and development disk image mounting; package changes must happen before signing.

Signing is a separate manual gate: Sideloadly's free Windows route is only a candidate until the signed XCTest runner actually starts. The user signs in locally. Do not uninstall or replace existing iCloud/iTunes without a separate explanation and authorization. Do not enable tweaks, change the Obsidian bundle or sideload Obsidian. Only the test runner is installed. No purchases or virtual machines.

Create the RemoteXPC tunnel via the documented driver command; it can require an elevated terminal. Keep its registry and Appium server on loopback. Track the processes started by this task. Start Appium bound to `127.0.0.1:4723`, with relaxed security disabled. The runner never stops another Appium or tunnel process.

## Dedicated control smoke

Copy `config.example.json` to `.local/ipad-automation/config.json`. Fill in actual UDID, OS, signed WDA bundle identifier and expiry, not estimates. The example cannot pass validation. Signing must remain valid for at least 30 minutes.

After WDA setup, manually create and open a **new synthetic vault** named `KM Automation`. A separate fresh control vault named `KM Automation Fresh` is also accepted for clean re-runs of the install stages; each vault must be created by the user and marked `syntheticVaultConfirmed: true`. Prepare a synthetic note named `KM_AUTOMATION_ONLY`, with enough synthetic text and numbered `Synthetic section 01` through `Synthetic section 60` headings to scroll. Preparation may use Documents access only within this new vault, with a byte-for-byte readback check. Leave the marker visible. Confirm it is not a daily or existing failure vault; then set `syntheticVaultConfirmed: true`. A device-side marker is checked before screenshots or interaction. Do not open another vault while the test runs.

Run `npm run test:ipad:doctor`, then `npm run test:ipad:smoke`. Smoke clicks the marker, swipes, terminates and reopens `md.obsidian` over three rounds. It requires a shared visible numbered heading to move more than 30 points after each swipe, checks the marker, and saves three screenshots per round (before, after swipe, reopened). Gesture acknowledgement alone cannot pass the scroll assertion. Initial vault creation is manual; synthetic note preparation may be automated within that confirmed vault. A missing marker stops the run. Failed runs retain evidence. Every run closes only the session it created. USB reconnect requires a separate actual rerun after replugging, never inferred from the three rounds.

Exit codes: 0 = that command passed; 1 = failed; 2 = blocked. Reports and screenshots live under ignored `.local/ipad-automation/runs/<run-id>/`. Local candidate SHA-256 values are **not** proof of iPad-installed bytes. No complete source dump or personal note is captured.

## One-shot sync retry candidate (RED-107 P0)

`retry.mjs` is a default-off harness candidate for one device-to-desktop sync action that times out. It sends the action, polls for its completion evidence, and only when that wait times out, the opt-in is present and the action is retry-safe, rebuilds the owned Appium session (terminate app, activate app, fresh W3C session) and sends the same logical event once more. Hard limits are exactly one retry and two sends with no third send. The opt-in is `--retry-once` or `IPAD_RETRY_ONCE=1` via `resolveRetryMode`; without it behaviour is unchanged and a timeout fails immediately. Only the allowlisted idempotent actions `note-update`, `structure-update` and `sync-event` may retry; `publish`, `publish-layout`, `publish-snapshot`, `layout-commit`, `snapshot`, `delete`, `move` and `restore` keep single-attempt semantics and fail directly. Evidence records `retry:{enabled,source,used,exhausted,maxAttempts,maxSendAttempts,skippedReason,attempt1,attempt2,sessionRebuild}` plus `duplicatesCreated`.

The receiver must deduplicate by the same `operationId` and acknowledge a second delivery as an idempotent duplicate. The offline check `node --test scripts/ipad/retry.test.mjs` runs a node:http mock Appium/command side and proves: default mode sends once and fails on timeout, opt-in rebuilds and retries once with one accepted record and `duplicatesCreated === 0`, an exhausted retry stops after two sends, a successful first attempt never retries, and a publish action is never retried. Offline evidence lives under ignored `.local/red-107-20261211/device-retry/`. It is not device, tunnel or plugin-runtime evidence.

P0 only adds this harness candidate. Connecting it to the scenario workflow and installing a candidate `main.js` belongs to P1, and real-iPad acceptance belongs to P2 when the user is present. A UI toggle whose second tap could invert state (for example `enable-sync`) must first be proven idempotent or be observed before any resend; until then it is not retry-safe.

## Release canary pipeline rehearsal (P2 prerelease automation)

`node scripts/release/prerelease.mjs prepare|candidate|gates|device-install|device-smoke|status|promote|verify-stable --tag X.Y.Z-pre.N` runs the same loop a release canary needs: build and package the tagged commit, download the published GitHub prerelease assets and compare them byte-for-byte with the local package, run `npm run check`, install the downloaded assets into the dedicated synthetic vault with device-side readback hashes, run the control smoke, and finally plan the stable promotion. `gh` is optional; asset download falls back to the GitHub REST API and verifies each returned `sha256` digest. Evidence accumulates in `.local/release-pipeline/<tag>/evidence.json` and records the commit the stages actually ran against. `promote` only plans unless `--push --yes` is supplied, and it refuses to create or move a stable tag that already exists. Actual stable promotion always needs explicit user authorization.

Rehearsal result (tag `1.0.8-pre.1`): `prepare` packaged commit `7bcadd1`, `candidate` downloaded the three published assets and matched them exactly, `gates` passed, `device-install` installed into `KM Automation Fresh` and verified all three readback hashes, `device-smoke` passed, and `promote` produced a dry-run plan. The dry run also demonstrated the guard: version `1.0.8` already has a stable tag, so promotion is refused until a new version is authorized.

Every device stage first runs `scripts/ipad/prepare-vault.mjs`. It activates Obsidian, declines the first-open "Do you trust the author of this vault?" prompt by choosing Restricted Mode (a control vault only needs note text), and opens the configured marker note if needed. This replaced the earlier manual trust-dialog answer. The installer still leaves the plugin disabled and never enables it.

The device-side fault injection from the original RED-107 follow-up plan (terminate inside the deferred-write window, then check automatic convergence) is covered by the original-history scenario workflow below; it is not part of this release canary rehearsal.

## Next product gate and fallback

After control and reconnect are verified, test Documents access with a disposable sentinel in the dedicated vault, then verify candidate installation hashes. Calibrate actual native UI locators before implementing SC-02 direct-enable and restart-before-enable cases. Start with only three plugin files and no old data/identity; compare range, B exclusion, Welcome layout, guidance and final restart. Simulated file copying is not Nutstore transport evidence.

Time-box active setup investigation to 120 minutes, excluding user/download waits. If signing/XCTest cannot work without extra hardware/payment or exceeds the budget, retain findings and switch to the Windows isolated-native plan. A partial control link is recorded as partial, not end-to-end automation.

References: [Non-macOS hosts](https://appium.github.io/appium-xcuitest-driver/latest/guides/non-macos-hosts/), [RemoteXPC](https://appium.github.io/appium-xcuitest-driver/latest/guides/remotexpc-tunnels-real-devices/), [Preinstalled WDA](https://appium.github.io/appium-xcuitest-driver/latest/guides/run-preinstalled-wda/), [Sideloadly](https://sideloadly.io/).

## Reproducible WDA packaging

Use Python prepare_wda.py with --app pointing to the downloaded WDA .app and --out to a new ignored .ipa path. It excludes all nested dSYM bundles and device-provided XC frameworks, retains source file attributes and runtime bytes, validates bundle executables and ZIP contents, and writes an unsigned SHA-256 manifest beside the IPA. Original debug symbols remain outside the IPA. Existing outputs are never overwritten. The combined test:ipad:unit entry runs Node control tests and Python packaging regressions.

## First runtime installation

`node scripts/ipad/install-device.mjs` performs a first installation only in a confirmed dedicated synthetic control vault (`KM Automation` or `KM Automation Fresh`, selected by `vaultName` in `config.json`). On the first open after installing into a brand-new vault, Obsidian shows a one-time "Do you trust the author of this vault?" dialog; `scripts/ipad/prepare-vault.mjs` now answers it for the control vault by choosing Restricted Mode, and the release pipeline runs that preparation before every device stage. The dialog is not a plugin enablement and the installer still leaves the plugin disabled. Set candidateDir to a frozen three-file directory and prepare ignored candidate-manifest.json with a hashes object mapping main.js, manifest.json and styles.css to their SHA-256 values. A prior verified synthetic-vault-preparation.json is required. The device marker and foreground app are checked before app termination or writes. Existing plugin state or an enabled/unknown community-plugin list is refused. No old data.json, identity or sync authorization is copied. Every runtime file is read back and hashed; partial attempts are retained and never reset automatically.

The lower-level installer also allows the explicitly named Direct/Restart 1203 case vaults. The original-history runner below creates uniquely named owned cases; both of its modes (Direct, Restart) have now completed live on the calibrated device with manually assisted checkpoints, and dynamic-control hardening continues as Obsidian native UI drifts. Dynamic native WebView switch values and visibility have proved unreliable on the current device. Gesture acknowledgement, stale reports and a ui-only data.json must not be used as adoption or persistence evidence. Use actual exported runtime reports, source/view layout comparisons and phase-specific file/hash evidence.

## Repeatable original-history workflow

Only the original independent synthetic test fixture is supported: 22 scoped operations, one bootstrap, Synthetic/A.md, Synthetic/B.md and root Welcome.md. The three note markers and canonical inventory digest are checked; a different replayable 22-record history is rejected. The runner recomputes the independent replay oracle instead of trusting an editable expected.json. Other paths and private plugin data are rejected. No daily-vault data, identity or cloud credentials are copied. The marker is placed in a hidden case folder so it cannot add a fourth Markdown node to the tested graph.

1. Freeze a new local fixture with `node scripts/ipad/freeze-fixture.mjs --source SYNTHETIC_VAULT --out .local/ipad-automation/frozen-original22 --synthetic-confirmed`. It refuses existing outputs, hashes and reads back all bytes, checks the source remained unchanged, and replays into an independent memory backend to produce expected.json. Deep source names are preserved inside payload.json without Windows path-length truncation.
2. Copy scenario.example.json into .local and fill a unique runId, Direct or Restart, the exact currently open synthetic vault name, and fixtureDir. Keep the signing/device/candidate configuration in the existing ignored config.json and candidate-manifest.json. The candidate must be the exact frozen three files.
3. Run `npm run test:ipad:scenario -- --config .local/CASE.json`. The current calibrated viewport is 1194×834 landscape. The command creates a new `KM Automation Repro RUN-ID MODE` device-local vault and refuses an existing name. It prepares only synthetic notes/history, a hidden marker and the three runtime files, verifies device readback and no pre-enabled plugin/data, then drives first-use guidance/Later, first sync, export and final full app restart. Restart mode adds full app exit/reopen before the first sync enable.
4. Exit 2 / needs-assistance is a preserved checkpoint, not a pass. Read REPORT.md for the exact control, assist only on that control, then run `npm run test:ipad:scenario -- --resume RUN-ID-MODE`. Already-issued sync or other unsafe actions are observed rather than clicked again. Manual assistance is counted and unattended becomes false. The runner never chooses a conflict winner. An uncertain-origin reproduction is preserved without changing freshness protection.

Run state, intent ledger, readback identities, screenshots, runtime reports and errors stay in `.local/ipad-automation/cases/`. Only the session created by that invocation is closed. A run.lock prevents concurrent resumes and a per-device lock prevents two cases controlling the same iPad; after an interrupted process, verify that the recorded owner is gone before manually removing that exact local lock. Never remove another process or reset a case to obtain a pass. An acknowledged gesture, an old report or ui-only data.json is insufficient: accepted history and both saved/rendered geometry must match the independent replay.

The original inventory digest is `c9473939ad7fce560a4ba58f95ebe2df2873daf65ddb28f9b1ab0b1286cef722` (SHA-256 of lexically sorted [relative path, file SHA-256] pairs serialized as compact JSON). It identifies the authorized synthetic fixture without publishing its contents. Candidate files are frozen in memory before transfer; partial writes can resume only with the exact persisted ownership intent and expected hash. Foreign files are preserved and rejected.

Each export phase persists its existing report names and hashes before clicking. Adoption evidence is excluded from final persistence evidence, even with clock skew. A qualifying report already present after an interrupted export is consumed before opening or scrolling settings. Resume similarly observes Later/sync completion before looking for vanished controls. Missing clear-state diagnostics and invalid process IDs cannot pass.

The calibrated active-vault guard requires one visible sidebar footer, rejects the vault picker, and checks the owned marker after preparation, before actions and captures. Keep the sidebar vault name visible. A command dialog or collapsed sidebar may prevent identity confirmation; the runner then requests help with that exact navigation step. Intermittent disclosure/export taps may also need help. Such runs are repeatable **assisted** workflows, not unattended certification. Do not weaken the guard, reset action attempts, or reopen an origin-unverified case to turn a stopped run into a pass.

## Startup-origin hypothesis investigation

`node scripts/ipad/origin-startup-check.mjs --fixture .local/FIXTURE --reference .local/OLD-DIAGNOSTIC.json --out .local/NEW-RESULT-DIR` runs 13 isolated memory experiments against the actual production entry/host and the canonical original history. It checks current module/entry hashes against the preserved diagnostic build, refuses existing outputs, records bounded event ordering and validates unchanged shared bytes. Five constructed conditions match the old bounded diagnostics; normal reload controls do not. No iPad, personal vault or cloud connection is used. These are hypothesis reproductions, not evidence that a storage loss occurred on the original iPad. The result and follow-up evidence limits are documented in docs/IPAD_ORIGIN_STARTUP_RESULT_2026-12-04.md.

## Diagnostic-only startup audit candidate

Build a new overlay with `node scripts/ipad/build-startup-audit.mjs --base .local/FROZEN-1d4082db --out .local/NEW-AUDIT-CANDIDATE`. The builder pins all three original byte hashes, refuses existing outputs, checks source bytes remain unchanged, and records the actual transformed entry/module provenance. Original candidates and production source files remain unchanged. The adjacent `.manifest.json` freezes the new three-file identity.

For a new Restart case only, set `startupAudit: true`, `candidateDir` and `candidateManifest` in its local scenario config. The global config/candidate manifest and old cases keep their existing candidate. The scenario captures first load, pre-sync restart, adoption and final restart. It validates the new-case origin, event sequence, log completeness, exact runtime build and a fresh per-phase request ID before consuming reports.

The overlay writes `startup-audit-v1.json` inside the dedicated plugin folder. Audit records contain fixed event names, booleans, type enums and sequence/time/boot numbers, never raw localStorage, note text or identity secrets. It preserves the first 384 events and marks truncation rather than silently discarding the causal beginning. Existing invalid/oversized logs are left unchanged. Audit I/O has a 2-second deadline and sticky failure; failure cannot authorize sync or repair origin. Native operations already sent cannot be cancelled, so a timed-out audit is invalid evidence and must not be reset or automatically reused for a passing run.

A fixed local `startup-audit-request.json` accepts only `{version:1,id:"32 lowercase hex characters"}`. It only reads the existing host diagnostics and returns a matching-ID `startup-engine-status-v1.json`; it has no action/enable/confirm/script facility. Responses use the same private bounded diagnostics as manual exports and may contain their installation/map identifiers; these files stay local. This avoids Advanced/Diagnostics/Export button interaction for state assertions. UI preparation still uses the foreground/active-vault/owned-marker guards.

Extra observation reads and audit initialization add bounded timing overhead. Successful immediate readback proves visibility at that instant, not durable disk commit or identical timing to the original failure. Never interpret a normal trace as proof that the old iPad fault is fixed.

Run the audit unit tests through `npm run test:ipad:unit`. The actual overlay can be checked in isolated headless Chrome using `python scripts/ipad/startup_audit_browser_check.py .local/AUDIT-CANDIDATE`; it uses synthetic notes and a new browser profile, not a user vault or physical iPad.

## Bounded startup interruption experiments

`build-startup-interrupt.mjs --base .local/FROZEN --out .local/NEW --target pre-returned|ui-returned` creates a separate pinned three-file lightweight candidate per target. It removes awaited audit initialization/flush/readback from the product path; it does not eliminate callback, metadata or asynchronous filesystem overhead. A causal gated-I/O test verifies the old observer waits while this constructor/original return does not; it is not a physical latency benchmark.

A scenario config with `startupInterrupt` and its own `candidateDir`/`candidateManifest` stops at **prepared**, before plugin activation. This is a handoff, not a product pass. `node scripts/ipad/startup-interrupt.mjs RUN-ID-Restart` then verifies the device, exact vault, marker and installed hashes and prints **armed**. Only after that message should the operator perform its specified enable/build action. The watch window is 120 seconds. An already-present signal, missing target, wrong foreground/vault/PID, or observation lost before issuing terminate is preserved and not rerun.

The controller persists one termination intent, confirms the stopped app, captures the stopped-state data-file witness, then records one activation intent and verifies a different positive PID. Every read-only response is tied to that PID, runtime build, run token and the same reopened boot. Unknown termination acknowledgments are never repeated. A source-only rapid pass requires a persisted negative data-file witness while the app is stopped; a missing witness after reopen stays uncovered.

The recorded observed-to-confirmed latency starts when the valid beacon has been read, includes the current-vault/PID guard, and ends with termination confirmation. The engineering budget is 3000 ms. This excludes producer/signal-transfer latency and cannot certify a millisecond crash window. Larger or unconfirmed timing is **completed-late** at best even if recovery assertions pass. Each target gets one new case and one attempt; preserve missed/aborted/reproduced cases instead of resetting ledgers for a pass.

After reopen, the fixed token/ID read-only channel supplies engine state. Build/open the graph if asked; dismiss Later if present; only one layout-sync enable is issued. Original22 range and accepted/rendered geometry must match the independent replay. A source-unverified signature is retained without choosing a winner. No full-audit Export UI is required. All beacons, random test tokens, engine responses and timings stay ignored.

`startup_interrupt_browser_check.py .local/CANDIDATE` validates the actual overlay/event source and normal adoption using synthetic DOM/IDB only; it does not simulate physical termination.

## Pre-origin write reliability checks

`node scripts/sync_pre_origin_write_check.mjs` is self-contained and included in `npm test`. It executes production pre-origin and unified-host APIs against storage-boundary faults, checks repeated-start/save denial after failure, keeps diagnostics exportable, and retains normal reload/unknown-origin protections. Failed origin instances require reload and re-evaluation; they never infer freshness from UI-only configuration.

`python scripts/pre_origin_write_browser_check.py` validates four initial-write faults against the current actual bundle in fresh headless contexts. An optional `.local/CANDIDATE` path tests a frozen old bundle as a negative control. The script creates its ignored output directory; no personal profile or vault is used. Normal DOM/IDB adoption uses `python scripts/sync_scope_entry_browser_check.py`. These checks do not prove iPad physical persistence or identify the original device incident.

## Layout-editing continuity check (P3, assisted device)

`node scripts/ipad/layout-smoke.mjs` (`npm run test:ipad:layout`) drives the dedicated synthetic vault on the iPad to reproduce the layout-adjustment path: it opens layout editing, drags one note bubble (releasing saves the layout change), then samples the accessibility tree for the transient "Updating the graph layout" banner during the save and after Undo. It also verifies that Undo becomes enabled (the drag really committed a change) and that layout editing stays active afterwards.

Preconditions: the Appium server, the USB tunnel and a signed WDA are up; Obsidian is foreground with the `KM_AUTOMATION_ONLY` synthetic vault and its Knowledge graph view open (the script enters layout editing itself). Reports and screenshots go to `.local/ipad-automation/runs/<runId>/`.

Limits: it asserts banner-text absence and control responsiveness only. It cannot judge reflow smoothness, drag feel or visual continuity, and it is not product or user-experience acceptance.
