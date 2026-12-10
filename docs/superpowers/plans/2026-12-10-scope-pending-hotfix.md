# Scope pending hotfix implementation plan

Approved sequence: user 2026-12-10; execute inline in codex/hotfix-105-scope-pending only, based on 1.0.5 (228118e). Preserve 5025 and daily data. Public tests are synthetic; private evidence stays ignored.

1. Regression: extend scoped host tests with interrupted pending layout followed by range Save and apply; assert held response, pending identity/content unchanged, ready lifecycle, no shared write. Add production DOM regression for ordinary pending layout routing and status. Capture RED before edits.
2. Preserve and continue: guard pending scope/layout before save allocates another intent in scoped-host-bridge. Distinguish pending ordinary layout from scope decision in normal/advanced UI. Route publication review to the existing explicit confirmed queue, preserve all concurrency/recovery protections. Test concurrent newer shared scope, unchanged pending, published pending and conflict resolution, interrupted retry and close/reopen. Do not clear pending automatically.
3. Recover existing incident: investigate narrowly scoped restart recovery for the known scoped-pending-work error; avoid hiding unrelated recovery errors. Exercise production journal/projection and realistic retained pending before considering device installation. Record any ruling in result ledger.
4. Verify: baseline and full npm run check, changed browser/disk paths and clean export. Fresh whole-change review. Independent Windows synthetic profile/vault, then independent iPad synthetic vault using this tree's own services/config and only after current device ownership is clear. Check layouts and Projects range in both directions plus full app reopen; do not stop or reuse 5025 sessions/services.
5. Delivery: record hashes, exact executed checks and remaining device/product gates in TODO and result. Prepare 1.0.6 only after verification, keep daily recovery and publication as separate concrete reviewed operations.

Review focus: pending unpublished vs already-written; range-changing save vs local UI-only save; stale scope preview; simultaneous local layout+shared new scope; known recovery vs genuine fault; crash/reopen pending identity; disabled sync preserving drafts.

Ruling: the user already approved this sequence and requested immediate execution; do not pause for a duplicate plan approval. Source scope and native test assets remain isolated. No production behavior edits before RED evidence.
