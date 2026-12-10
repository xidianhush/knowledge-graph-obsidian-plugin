# Knowledge Map 1.0.4

Fixes saved layouts reverting to an older arrangement or reporting “Sync needs recovery” when upgrading a previously synced vault from 1.0.1.

- Migration now uses the verified saved sync layout instead of the archived `data.json`. Unpublished drafts keep priority; existing source data and device identity are retained.
- Reopening a graph restores its saved positions even when newer work from an older client pauses synchronization for review.
- Shared-history validation and conflict protection remain in force. Back up before upgrading and update connected devices to the same version before resuming layout editing.

This patch preserves the settings interface introduced in 1.0.3.
