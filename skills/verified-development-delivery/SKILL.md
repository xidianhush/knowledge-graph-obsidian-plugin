---
name: verified-development-delivery
description: Use when consolidating divergent worktrees, preparing an evidence-backed release, or archiving development and test environments for later recovery.
---

# Verified development delivery

Use this for a project transition whose difficult part is preserving provenance, capabilities or private state. Ordinary edits can follow the project's normal workflow.

## Establish what must survive

Read the current task ledger, project instructions and product entrypoint. Historical handoffs explain earlier states; they do not override the current ledger or later user decisions.

Identify the active checkout, branch, common Git directory, registered worktrees and immutable capability references. Reuse an existing suitable isolated checkout. A familiar directory name, version string or moving remote branch does not prove that required features are present. When branches diverge, compare their common ancestor and contracts before combining them; retain the user's accepted interactions and scope.

For worktree reconciliation or closeout, read [workspace and archive](references/workspace-archive.md). For release preparation, read [release evidence](references/release-evidence.md). The [Knowledge Map case](references/knowledge-map-case.md) illustrates why these distinctions mattered; its platform and package conventions are examples.

## Make the next claim provable

Keep batches small enough to review against a concrete behavior or delivery condition. Choose checks by what changed. A persistence change needs interruption/recovery evidence; copy changes need state and interaction checks; device behavior needs an actual device. A broad rewrite or a full language migration is a separate decision, not a default prerequisite for professionalism.

Record the tested revision/artifact, input, environment, command or steps, result and limits. Distinguish automated checks, disk fault tests, native-app observation, third-party transfer and user experience acceptance. Do not substitute one for another. Show an old-fails/new-passes comparison for a defect where feasible; if the baseline already passes, report that instead of manufacturing a failure.

Maintain the current ledger when decisions change. Report pending user acceptance explicitly. Keep static-analysis coverage precise: a successful command over selected modules is not whole-repository coverage.

## Respect the transition boundary

Before a shared push or publication, review the exact outgoing diff and package for private material, then verify the actual artifact bytes. Existing task authorization can cover routine reversible work; preparation alone does not authorize new external actions, force-push, history deletion, or modifying a daily data store.

After an authorized action, read back the result and distinguish “created locally”, “uploaded”, “CI passed”, “published” and “accepted by a directory”. Stop a retry loop when its scope is exhausted or a new decision/credential is needed. Use available CLIs or connectors; do not require a proprietary tool that the target agent lacks.

Finish with retrievable evidence, current task status, known limits and a recovery path. An archive index describes what exists; only verified copies and a restore check establish recoverability.
