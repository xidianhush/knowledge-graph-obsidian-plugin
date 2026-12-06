# SC-02 fresh-device diagnostics: 2026-12-03

## Native observation and current limit

The user prepared a fresh iPad synthetic vault with only candidate runtime files, synthetic notes and the complete existing shared history. Before enabling sync, A/B/Welcome were visible. The user later confirmed restarting/reloading before first enable, without saving scope or editing layout. First enable immediately opened a two-option range/layout review: shared two-note layout versus a three-note automatic local layout. This does not satisfy SC-02 automatic adoption. Copying complete existing shared history is intentional and not a setup error.

The supplied report shows `local-work-review`, no scoped acceptance, no local scope/layout draft or pending save, no recovery fault and no budget limit. All 57 embedded module hashes matched the then-current source. These facts narrow the hold to local-work classification, but the original report lacks origin provenance facts and cannot establish their values or root cause. Report, device identifiers and screenshot remain in ignored local evidence.

The original production bundle in a synthetic browser adopted successfully both directly and after plugin reload before first enable. This did not reproduce the physical iPad result and does not prove a full application cold start or the user's exact shared-history sequence.

## Diagnostic-only change

Only production `src/sync/obsidian-unified-host.mjs` changes: existing `diagnostics()` adds `scope.joinEvidence` with initial freshness plus persisted pre-origin and device-bound-origin booleans/provenance. No raw localStorage, new device identity, keys or note content are added. No source classification, authorization, adoption, conflict, recovery or renderer behavior is changed. The test change is limited to `scripts/sync_scoped_host_check.mjs`. All other 329 entries of the existing 331-file code/script manifest are unchanged.

Regression asserts bounded new/unknown/edited origin fields, `scope:null` before join, and unchanged scoped state after diagnostics. The old implementation failed the missing-field assertion, then the implementation passed. This is an instrumentation regression, not a reproduction or fix of the native adoption fault.

## Executed verification

- Workspace check and the existing policy/host scripts passed before editing.
- Targeted host and policy scripts passed after diagnostic changes.
- `npm run check`: passed, including build and 66 synthetic scripts.
- `npm run test:clean`: passed with the same 66 scripts; exported build matches the frozen current build.
- Production Chrome DOM/Workers/IndexedDB/locks, desktop and mobile modes: original scope UI/scroll/save/receive/cancel/IDB checks passed with additional runtime assertions of bounded diagnostic fields. This is not physical iPad validation or Nutstore transfer evidence.
- Independent read-only comparison against this batch's snapshots: no blocking finding. No independent rerun/native test. External replacement of sealed origin can still make the existing origin guard reject diagnostics; all damaged-origin cases are not certified.

## Frozen diagnostic candidate

Runtime ZIP: `Knowledge-Map-Fresh-Join-Diagnostics-20261203-1d4082db-runtime.zip`, three entries only: main.js, manifest.json, styles.css. Runtime version remains 1.0.1; identify by bytes.

main.js SHA-256: `1d4082db8b59d39c123c79c7ac83fdd349589b23e94ceb0a7525a56b80c35a23`.
ZIP SHA-256: `ae6d33eb9150a76f68ebb0346f44678a56691de4384ac06f2b11c153884b039b`.

CRC and exact dist/extracted/ZIP bytes verified. Manifest/styles remain identical to 89fef8e0. The original candidate remains retained; the new package is only the current diagnostic candidate for the fresh temporary vault.

Private evidence index: `.local/fresh-join-review-20261203/delivery.json`; includes the original report, screenshot, before snapshots, RED/GREEN, check/clean and browser logs, source manifest and exact diff. The diagnostic source overlay supplements the previously frozen verified source; it is not a full environment or identity backup.

## Next native step

In the same fresh iPad temporary vault, exit/reload the plugin and replace only three runtime files with this diagnostic package; keep data.json, private state and shared history. Reopen, leave sync authorization as-is, do not confirm any range/layout decision, and export sync status again. If a review appears, Handle later is sufficient to reach diagnostics. No reset, additional cloud sync or change to the original two test vaults is needed. SC-02 remains unresolved and not accepted; there is no commit/push/release or daily-vault upgrade.


## Native diagnostic follow-up: 2026-12-03

The user replaced the three files with 1d4082db and reopened twice. Both graph and settings retained the review warning; A/B/Welcome remain in automatic layout and sync remains enabled, consistent with existing authorization being kept. No range/layout decision was confirmed. All 57 embedded module hashes match the diagnostic source; device identity and selected shared map match the earlier report.

Both preOrigin and device-bound origin show fresh=false and uncertain=true. All scopeEdited/layoutEdited/restored flags are false, origin healthy=true, no scoped acceptance, no draft/pending save and no storage fault. Therefore the immediate join classification is unknown/origin-unverified, not positive proof of user edits. Current-load freshAtLoad=false is expected after the already-authorized restart and does not alone prove the initial load input.

The user confirms manually copying the three candidate files before first enable, without a community installation. The first onboarding prompt was not seen or not remembered; a restart/reload before enable was previously confirmed without edits. Constructed origin-input comparisons preserve pristine status on normal reload with intact pre-origin; absent/malformed pre-origin or bound pre-origin with missing sealed origin can yield the observed unknown flags. These are possible input paths, not proven iPad root causes. The original first-start conditions were not captured and cannot be inferred retrospectively.

The next controlled native segment retains the failed vault and prepares a separate synthetic probe using the same diagnostic candidate, synthetic notes and complete existing shared history, without carrying device config/identity. On first enable/open graph, do not reload, save scope, edit layout or enable sync yet; report whether first-use sync guidance is present. This separates first-start eligibility from later reload persistence. No new source/runtime changes, whole-suite rerun, cloud operation or acceptance claim in this follow-up.


## 17:36 controlled first-start observation

The user confirms the probe vault let data.json be generated and immediately showed first-use sync guidance with Later after first enable/open graph. The native screenshot shows A/B/Welcome and the sync checkbox unchecked. This establishes the visible first-start baseline only. Next, without reload or edits, dismiss with Later and enable once from settings to retain the prior entry path; inspect adoption and export a report in the same session. No adoption, persistence, new transport or root-cause conclusion yet. No runtime/source changes or engineering rerun in this segment; the screenshot remains ignored private evidence.


## 17:39–17:40 native same-session adoption passed

Without reload, the user dismissed Later and enabled once from settings. The user explicitly confirms automatic exclusion of B, retention of A/Welcome, Welcome upper-left of Synthetic and no choice request. Screenshots show green clean status, two-note graph and no first-use guidance. The attached JSON is a sync status report, not the raw plugin data.json.

Report facts: freshAtLoad=true; origin/preOrigin fresh=true and uncertain=false; no scope/layout/restored edits; scoped acceptance contains 22 records, current outcome noop, no draft/pending save or fault. All 57 embedded module hashes match this diagnostic source. The probe has a different installation from the preserved failure vault and the same shared map. This passes the scoped native same-session first-adoption and guidance-removal segment with pre-existing complete history. It is not a new Nutstore transport test or a fix/cause finding for the earlier uncertain-origin case.

Next only fully exit/reopen the probe and check retained B exclusion, A/Welcome upper-left layout, enabled/green sync, no first-use guidance and no conflict/recovery prompt. That restart is not yet reported. The original failed vault and unknown-origin finding remain retained; no origin promotion or new code/runtime/testing in this segment. Raw report and two screenshots stay ignored locally.


## Native post-adoption reopen passed

The user reports that all requested checks are normal after full reopen of the successful probe. This records retention of B exclusion, A/Welcome upper-left layout, enabled green sync and absence of first-use/conflict/recovery prompts based on explicit text confirmation. No new report/screenshot or engineering test in this segment.

The same-session first adoption plus post-adoption reopen path is now user-passed. The preserved original uncertain-origin failure is not fixed or explained. A post-adoption reopen does not test the original sequence of reloading before the first enable. Next prioritize that sequence in a separate synthetic reload probe with the same runtime/notes/complete history; first confirm initial onboarding before enabling sync, then control the pre-enable reload in the next segment. All existing vaults/identities and cloud state remain retained. No source/runtime changes.

## 2026-12-04 origin startup investigation

The original-history Direct/Restart physical controls did not reproduce the preserved failure. The next investigation now has 13 isolated memory controls using the original bytes and production entry/host: five constructed input conditions match the old bounded diagnostic signature and the local/shared two-option contents. A silent initial pre-origin write followed by automatic UI config persistence and reload is one verified hypothesis path. The installed Windows API can swallow storage write errors; this is not evidence of an iPad quota error or the original triggering event. No origin promotion, production fix or reset of the failed vault occurred. See [the investigation result](IPAD_ORIGIN_STARTUP_RESULT_2026-12-04.md) for executable evidence and limits.
