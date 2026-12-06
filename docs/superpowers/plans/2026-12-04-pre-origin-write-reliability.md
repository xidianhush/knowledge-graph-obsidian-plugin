# Pre-origin Write Reliability Implementation Plan

> Inline execution using superpowers:executing-plans; TDD and one fresh final reviewer. User approved proceeding with the stated bounded hardening; no new product choice required.

**Goal:** Reject unconfirmed pre-origin writes before local work or sync can depend on them.
**Architecture:** Synchronous write/readback before in-memory commit, with failed-instance latch; existing fail-closed join rules unchanged.
**Tech Stack:** ESM, node assert/test, production unified host with synthetic storage adapters.
**Spec:** docs/superpowers/specs/2026-12-04-pre-origin-write-reliability-design.md

## Global constraints
Reuse isolated5025; preserve unrelated dirty files and old candidate bytes. No origin repair, retries, schema changes, UI-only freshness promotion, daily-vault/cloud writes, commit/push/release. Immediate readback is not a disk flush. Old original22 script remains identity-pinned and is not rerun against altered source as if original.

## Task 1 — Verified writes and fail-closed integration
- [x] Add `scripts/sync_pre_origin_write_check.mjs` using real pre-origin API and unified host. RED: silently dropped initial write must reject instead of return fresh; dropped/mismatched mark/bind must reject without permitting subsequent trusted state; thrown read/write errors preserved. Positive controls verify reload and unknown/malformed provenance protection.
- [x] Run the new script against unchanged production module; record expected assertion failures, not import/setup errors.
- [x] Modify only `src/sync/scope-origin.mjs`: synchronous readback, commit after equality, latch failure for state/mark/bind. Preserve existing initial/raw parsing and pre-change check.
- [x] Verify real host initial failure cannot save UI or mint sync consent; mark failure cannot save settings/layout or later silently bind. Check healthy UI save/reload and edited/unknown origin remain protected.
- [x] Register the self-contained check in `scripts/test.mjs`. Run focused policy/host tests, full `npm run check`, and `npm run test:ipad:unit`; inspect all outputs.
- [x] Freeze a separate candidate with three-file identity and retain old candidates. Fresh reviewer evaluates only this round's diff and adjacent safety contracts; one necessary fix pass with RED/GREEN checks.
- [x] Update TODO/result with evidence, limits and pending native/user acceptance; do not claim old iPad root fixed.

## Review focus
Initial write failure must stop before first UI auto-save; update failure must not expose old pristine state to a later join; readback exception and valid-but-different marker must not count as success; existing malformed/UI-only state must not gain fresh privilege; normal bind/reload and original bound origin protection must remain valid. All are owned by Task1 tests.

Ledger: baseline workspace check passed; existing linked worktree codex/baseline-convergence confirmed and dirty inventory preserved. Baseline npm test running. Pre-flight: one task, no cross-task interface conflict. Native short test deferred until engineering evidence and candidate ready; no device action in this implementation task.

Ledger 2026-12-05: Task1 engineering complete:23 targeted tests GREEN after6 review regressions RED; fullcheck67 scripts, actual bundle four faults and two DOM/IDB modes GREEN. Fresh review one pass; retained failed-scope initialization blocks repeated start/save, falsy errors latch, diagnostics remain exportable. Native rw1 dedicated audited overlay prepared and identity/readbacks verified; native acceptance pending. No commit/push; scratch/evidence retained for recovery.

Native ledger 2026-12-05: rw1 audited candidate completed fresh install/first graph, pre-sync full restart, manual single sync enable, verified adoption, post-sync full restart. Five snapshots26/39/64/65/111 have matching prefixes across3 boots, no unavailable/mismatched readback; accepted22 scope and accepted/view geometry verified twice by independent replay. Runner4 assistance recoveries; settings occlusion remains a separate automation limitation. No original-root-cause/disk-flush or UX acceptance claim.
