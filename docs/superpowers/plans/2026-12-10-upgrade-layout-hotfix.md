# 1.0.1 to 1.0.3 layout incident

User approved the three-step workflow on 2026-12-10: preserve private stores, use an isolated 1.0.3 worktree, verify recovery in copies before proposing daily-vault recovery. Implement inline. No daily-vault overwrite, iPad upgrade, publication, or changes to 5025.

1. Close the daily PC app normally; copy IndexedDB and Local Storage with hashes. Restore those copies into a separate profile pointing only at an empty owned lab vault, with every plugin disabled; export the selected plugin namespace using read-only transactions. Keep secrets and original snapshots ignored.
2. Reproduce an existing joined legacy session reopening in the scoped host: stale data.json differs from durable accepted geometry. Assert graph geometry comes from accepted/draft state, old source bytes remain archived, and repeated graph readiness / cold reopen preserve it. Add missing/stale local identity coverage without weakening shared validators.
3. Implement the smallest migration correction in the scope host boundary. Re-run RED/GREEN, existing scoped host and legacy host checks, mixed-version late-work blocking, full checks and clean build. Restore/reopen the actual preserved selected session in an isolated offline harness and compare coordinates.
4. Record exact tested artifacts, positions retained/omitted, private restore proof, and remaining native/iPad limits. Present a concrete daily-vault recovery procedure. Installation and publishing are separate actions.

Review focus: newer accepted geometry versus stale source; unpublished layout drafts; genuine malformed shared records; old 1.0.1 client writing after migration; reopen with no graph, hidden graph, or incompatible notes.
