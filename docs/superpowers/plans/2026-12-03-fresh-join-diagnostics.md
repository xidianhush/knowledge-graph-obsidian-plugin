# Fresh join evidence diagnostics implementation plan

> **For agentic workers:** Use superpowers:executing-plans inline; reuse the existing isolated 5025 worktree.

**Goal:** Explain SC-02 local-work-review without changing adoption or protection decisions.
**Architecture:** Extend the existing read-only host diagnostics with bounded booleans for initial freshness, persisted pre-consent origin and device-bound origin. No new identity, storage key/value, note content or authorization is exported.
**Tech Stack:** Existing JavaScript unified host and Node regression scripts.
**Spec:** TODO.md SCOPE-JOIN-AUTO; scope-join-policy.mjs existing safety contract.

## Global constraints

Keep current sync/restore/render contracts, version 1.0.1, existing data and device identity. No device/cloud edits, push or release. Existing 89fef8e0 candidate stays available. This is diagnostic instrumentation, not a claimed fix.

## Review focus

Fresh origin; old/unknown origin; edited origin; no scoped session; no raw identity or localStorage export. Readout never marks or repairs provenance.

## Task 1: Bounded origin diagnostics and diagnostic candidate

- [x] Snapshot the two affected source/test files and retain the native report privately.
- [x] Add exact bounded origin assertions for fresh and unknown installations; run the host script and record expected failure.
- [x] Add scope.joinEvidence with freshAtLoad, preOrigin (fresh/bound/provenance), origin (fresh/healthy/provenance); clone booleans only. Assert edited provenance and unchanged state after diagnostics.
- [x] Run targeted host/policy checks, full npm run check and clean-export verification; retain actual logs.
- [x] Freeze a unique three-file diagnostic candidate, verify ZIP bytes and retain before/after hashes and diff. Update TODO and result with limits and remaining native investigation.
