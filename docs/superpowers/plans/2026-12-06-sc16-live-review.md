# SC-16 live review during graph rebuild

User requested fixing the reproduced SC-16 issue before continuing the five test groups on 2026-12-06. Existing approved SC-16 requires stale confirmation rejection and refresh of the live review. No protocol or geometry change is intended.

The old graph notice owns the review modal. A range decision rebuilds the graph; graphLoading/graphReady close the old notice and consequently its modal. Keep ownership across that transient rebuild, while graphClosed and plugin unload must still close the modal and release subscriptions.

1. Add a production browser regression with two actual forked hosts. Open from the graph notice, select without confirming, then receive a valid resolution which changes the receiving scope. Observe the existing failure before editing runtime code.
2. Transfer modal ownership through the view lifecycle in obsidian-unified-entry.js and obsidian-sync-notice.mjs. Retain the existing epoch/token invalidation and explicit refresh behavior.
3. Verify stale confirmation makes no shared decision, refresh has no default selection, and true view closure removes the review. Run existing dialogs, scoped hosts and full engineering checks.
4. Freeze a separate candidate and verify in a new synthetic iPad library. Preserve the original f308 candidate, failed SC-16 library, WORK1 pending review and rw1. Record technical results separately from user experience acceptance; no remote writes or publishing.

Independent review added pending-preview ownership and pre-await stamp checks. Both received RED/GREEN regressions. Final candidate 7b6142c9; live iPad arrival passed; persistence and wider five-group native/transport boundaries remain separately recorded.
