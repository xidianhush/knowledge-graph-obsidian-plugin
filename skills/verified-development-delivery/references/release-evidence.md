# Evidence for delivery and release

## Freeze the thing being assessed

Record a source revision, dirty-state decision, immutable feature references and the required runtime files. Build and package from that identified input. A clean export can prove private local files were unnecessary; it does not prove uncommitted source already exists remotely.

Select checks against changed risks. Keep actual inputs and environment information with their results. Distinguish smoke tests from scale/performance measurements, and declared supported versions from tested combinations. Do not turn a successful bounded scenario into a comprehensive security/platform certification.

Compare the bytes built locally, actually installed on the target, and downloaded from the release. Version labels prove declared versions only. Preserve release manifests/hashes and the actual distributed package; a generic `dist` directory may also contain test files. Use an explicit runtime-file allowlist and reject unknown/private entries.

## Review before external mutation

Inspect the exact public source/docs/assets/package, including archived documents, before pushing. A narrow token/path guard supplements review; it is not a complete secret audit. Private screenshots, copied notes, profiles and machine inventories belong in a local ignored evidence store.

Obtain only authorization still needed for the next external action; do not repeat permissions already granted. Check project-specific tag/version conventions and remote CI on the exact intended revision. A preparation command, manual workflow rehearsal, successful upload and formal release are different events.

If a later ordinary commit redacts previously pushed private material, say that the earlier history may remain retrievable. History rewriting or takedown is a new decision with separate consequences; do not claim the follow-up removed every public copy.

## Read back and close accurately

After the authorized operation, confirm the target revision, release state and actual downloadable files. A plugin-directory submission or automated attestation may complete independently from the code-host release; record each observed state.

Record product acceptance as the user's decision. If a product gate is deferred, preserve the missing evidence and the explicit scope decision. Leave unresolved compatibility limits visible. Release notes and an archive index should lead the next agent to the current ledger, frozen assets, relevant evidence and recovery procedure without exposing private originals.
