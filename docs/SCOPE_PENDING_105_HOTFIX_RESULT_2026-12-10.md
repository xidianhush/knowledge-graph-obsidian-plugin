# 1.0.5 scoped pending hotfix — 2026-12-10

## Scope and current status

User approved branch/worktree `codex/hotfix-105-scope-pending`, based on formal 1.0.5 / 228118e3d23cb67f6d186925cf6ab7a827f40aa9. No 5025 code, test vault or service was modified. Source, Windows and the independent iPad receive/reopen gates passed. Formal1.0.6 is now published and its actual three assets match the frozen candidate; see RELEASE_PREP_1.0.6.md. Existing daily incident recovery remains unperformed.

## Defect and changes

A legitimate unpublished scoped layout can coexist with a requested scope edit. Allocating another scope intent throws scoped-pending-work and sends the host into recovery. Saved pending work is deliberately retained, but ordinary pending layout was incorrectly routed to scope review by the advanced UI; the normal UI could omit its publication action.

The bridge now returns a held review result before allocating a second intent or marking scope provenance. Same-scope local preference saves remain available. Ordinary scoped layout pending uses explicit publication review; scope pending retains scope review. Existing publication/causal/conflict checks remain responsible for completing or retaining the operation. No automatic pending deletion, identity reset or forced remote acceptance is added. Legacy queued status remains unchanged.

## Executed verification

- Baseline npm test: formal production build and 70 synthetic scripts passed before behavior changes.
- New sync_scope_pending_hotfix_check.mjs: RED with real durable structural pending, throwing scoped-pending-work on scope save; GREEN after guard. Covers pending identity/content after session reopen, local preference saves, concurrent new scope, explicit publication then scope resolution retaining archived pending, and pending scope save protection.
- New sync_scope_pending_hotfix_browser_check.py: RED with absent normal publication action and advanced UI showing range selection; GREEN with both opening publication review. Uses actual production bundle and DOM with injected host state/publication response; routing coverage, not a full native pending fixture.
- npm run workspace:check, npm run check (71 synthetic scripts), npm run test:clean: passed. Clean export rebuild is byte-identical without private state or node_modules. Initial metadata formatting failures were corrected. A broad status change initially changed legacy queued to draftReview; it was narrowed to scoped pending and the legacy idle-status regression passed.
- Existing sync_settings_browser_check.py, sync_scope_live_review_browser_check.py and sync_scope_pending_review_browser_check.py passed. Stale input, preview cancel and view-close protection remain tested.
- Fresh independent read-only whole-change review and final limited follow-up: no Critical/Important finding. Reviewer independently reran the new host test and checked scoped-vs-legacy status boundaries.
- Windows Obsidian 1.15.1: dedicated generated profile/vault, real manual layout publication, controlled immutable-write invalidation producing a durable structural pending layout, range save held while ready and pending unchanged, full normal app exit via Electron app.quit and reopen with identical pending, explicit pending completion followed by Projects scope save, and another normal exit/reopen with exact accepted snapshot and Projects scope preserved. Five checks passed. Reproducible runner: scripts/sync_scope_pending_native_check.py. Earlier tooling attempts failed on initialization waits, JS quoting, a rapidly completed pending, CDP close handling and abrupt termination before localStorage flush; none was counted as passing. Initial successful evidence is retained in ignored .local/hotfix-105/native-_86fkek0/result.json. The promoted tracked runner was then rerun successfully: .local/hotfix-105/native-bu4qyoe9/result.json records the same five checks and exact candidate runtime SHA. The public-material scan after adding this runner also passed (326 files).

## Candidate and device gate

main.js SHA-256 e3c9c28298881ba5a7d2babb4e1674709c6b4864bcb12e15bee1399be4fe0222; styles.css 666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26; manifest.json 4ace66405bcfaad73c673729c4624f563edee408375257ada39fe259642a0916. Those were the device-verified1.0.5-metadata candidate bytes. Final1.0.6 main/styles are exactly unchanged; final manifest SHA-256 is1d9e83beab44bf6f5ae04e5131f4aaa2ee157b662ab5e50a025078c54aa5bc73. Final full check71, clean export and three-runtime-file package passed; not published.

User created and opened a new independent local iPad vault. Empty-vault/absent-plugin guards passed, candidate runtime and three synthetic notes were installed with exact readback; no device identity was copied. User then reported enabling plugin/sync and exporting a status report. Subsequent USB discovery returned no devices; initial collection was blocked; the follow-up below supersedes that point. No iPad acceptance, received Projects scope, layout retention, full reopen or controlled roundtrip is claimed. An automatic approval call was also rejected due account usage, with no action executed; later user-directed retry restored approval availability.

## iPad follow-up after USB reconnection

The native candidate report was collected successfully after user reconnected USB: 2026-12-10T11:48:52Z baseline ready, no error/recovery/pending/draft, accepted synthetic two-note scope. Installed runtime hash was rechecked before shared-file writes.

Controlled USB transfer of the independent Windows manual layout was read back exactly. The next iPad report (2026-12-10T13:31:33Z) is ready, accepted the intended manual operation, and its one group has exact PC point coordinates and shapes; no pending or local draft. This establishes an actual native-device manual-layout baseline.

Only then were the synthetic note update, structural layout record and Projects scope record transferred with exact readback. The user reported seeing Projects/** after checking shared layout, then terminated Obsidian from the task switcher and reopened the same vault. Reports at2026-12-10T13:34:51Z and13:35:40Z were both collected and validated: ready, same latest scope head1cca8acd, all four records accepted, exact PC coordinates/shapes, same installation, no pending/draft, error or recovery reason. No daily vault or identity files were written.

## Final preparation and remaining gates

- User-approved independent tests and1.0.6 preparation are complete. Final package is ignored .local/release-1.0.6/candidate, with only main.js/manifest.json/styles.css as runtime assets and separate SHA256SUMS.
- Native runner review caught a failure-cleanup ownership gap. A negative unit probe first failed, then passed after adding vault/profile/main-PID verification, reset per connection, before any trust action. Unverified endpoints only disconnect the Playwright client. Verified exit also waits for actual main PID disappearance. Original manual-point equality was added across structure/range transitions. Important finding was closed on re-review; strengthened native run passed at ignored native-ut7evab6/result.json; final guard ordering was also rerun successfully at native-p0zsw1wf/result.json with final1.0.6 metadata.
- iPad evidence is native receive/reopen over controlled USB and same main/styles as final1.0.6, with1.0.5 metadata at test time. The specific pending interruption was exercised natively on Windows, not injected on iPad. No fresh cloud-provider evidence or full-device compatibility certification is claimed.
- Formal publication was explicitly authorized and has completed. Before daily iPad installation/recovery, preserve its current runtime/config/full recovery material, verify the current pending and shared inputs in a copy, then install final runtime with app completely exited. Preserve identity and pending work; reopen and explicitly review original pending/layout and latest scope. No daily file has been changed in this hotfix task.
