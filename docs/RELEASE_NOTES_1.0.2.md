# Knowledge Map 1.0.2

1.0.2 is a patch release for synchronization reliability and the empty-scope restore path.

## Fixes

- Bounded read-only IndexedDB retries after an app suspension. Read-only reads and inventory checks now wait briefly for the app to become visible and retry at most twice; writes and validation failures keep their existing error behavior.
- Publishing an empty-scope restore now goes directly to the shared scope when sync is enabled, matching ordinary scope edits. It no longer leaves an unexpected local scope draft or a red layout-conflict prompt.
- Restoring from an empty scope now preserves the local manual layout instead of replacing it with the empty accepted snapshot.
- Version metadata, `versions.json`, and the baseline contract are aligned to 1.0.2.

## Verification

- `npm run check` passed, including the full synthetic check suite and release-integrity validation.
- A clean source export built the same `main.js` hash and passed all 69 synthetic checks.
- Empty2 native smoke test passed on iPadOS: hide all content, restore the scope, and observe three shared scope operations without a local draft or conflict prompt; the state survives a cold reopen.
- A clean install and cold open of the final candidate passed. Reinstalling the identical hash was rejected by the installer rather than overwriting it.
- Actual GitHub Release assets were downloaded and matched the frozen hashes byte for byte.
