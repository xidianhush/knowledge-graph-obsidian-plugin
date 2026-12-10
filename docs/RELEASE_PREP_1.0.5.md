# Knowledge Map 1.0.5 release record

Date: 2026-12-10. The user explicitly authorized publication after accepting all three settings-display corrections on the independent iPad test vault. After publication the user will return to the existing 5025 worktree for the remaining sync tests. This release does not modify or automatically integrate into that worktree.

## Source and frozen assets

The isolated branch remains `codex/hotfix-103-layout-upgrade`. Base main is `d8f0f9909a8057a15cd4f53c2a48a1c7f6d23349`; display fix `f0defcc` changes production CSS only, with a regression fixture and scoped acceptance record. This release adds necessary 1.0.5 version metadata, notes and delivery evidence. No 5025 candidate is included. Published 1.0.4 remains unchanged.

- main.js: 1,037,661 bytes; SHA-256 `bf1579e5d52df4403ae0ef3e543af8036b7d819959ab5d5f3ff93c98b0a35310`. Identical to the published 1.0.4 runtime and preserves its upgrade recovery fix.
- manifest.json: 308 bytes; SHA-256 `4ace66405bcfaad73c673729c4624f563edee408375257ada39fe259642a0916`. Version 1.0.5; minimum Obsidian 1.6.7 and plugin identity unchanged. The file is normalized to the tagged Git LF representation before freezing.
- styles.css: 17,473 bytes; SHA-256 `666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26`. Exactly the bytes read back from the user-accepted independent iPad visual test.

Only these three runtime files may be published. Private notes, device identities, test profiles, raw reports and screenshots remain ignored locally.

## Validation and acceptance

The three display regressions failed on the old styles, then passed with the correction. The previous implementation gate included the full 32-case settings-layout browser suite, 12-case message suite, full checks/70 synthetic scripts, clean export and actual Windows Obsidian 1.15.1 checks at two widths. The optional reviewer suggestion for switch-knob size, centering and off/on movement was addressed and its focused check rerun. Production review found no Critical/Important issue.

The user then explicitly exited iPad Obsidian; only the independent test vault's styles.css was backed up and replaced. Readback matched the frozen style, main/manifest/data were unchanged, and no identity file was written. After reopening and scrolling, the user reported all three display issues normal. This is scoped native iPad visual acceptance, not a new end-to-end sync or Nutstore test. Details: [display correction result](SETTINGS_UI_105_RESULT_2026-12-10.md).

Final 1.0.5 `npm run check` passed, including all70 synthetic scripts, packaging/integrity, security boundaries and baseline validation. `npm run test:clean` passed, rebuilding the same frozen runtime and running all70 scripts without private local state. Final outgoing-diff review found no Critical/Important issue; the two minor documentation updates were applied. Exact PR/head, remote CI and publication/download verification remain to be observed and recorded.

## Publication and 5025 handoff

PR merge, tag, Release and actual asset-download readback are pending. Existing authorization covers this release; no further permission is needed. No daily vault or device upgrade is performed as part of publication.

For the next 5025 session: preserve its uncommitted changes, test vaults, identities and services. Review the narrow 1.0.4 upgrade fix in `src/sync/scoped-host-bridge.mjs` with `scripts/sync_upgrade_101_check.mjs`, and the 1.0.5 CSS/host-style regression separately. Do not replace the 5025 tree with this release branch or infer that its remaining sync tests passed here. The user will continue that task independently; any integration needs a fresh comparison with its current candidate.
