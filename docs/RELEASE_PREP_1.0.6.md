# 1.0.6 release preparation

Status: formally published and all three assets downloaded/byte-verified2026-12-10. Branch codex/hotfix-105-scope-pending; base formal1.0.5 / 228118e. User explicitly authorized formal1.0.6 publication after independent hotfix/device verification. Daily installation/recovery remains outside this release operation.

Details and boundaries: SCOPE_PENDING_105_HOTFIX_RESULT_2026-12-10.md. The verified production main is e3c9c28298881ba5a7d2babb4e1674709c6b4864bcb12e15bee1399be4fe0222; metadata-only1.0.6 preparation must preserve it exactly. iPad verified this same main with1.0.5 metadata before the version bump.

Executed before version bump: RED/GREEN host and production DOM regressions, full check71, clean export, existing settings/live/pending-review regressions, independent source review, Windows native5 checks, iPad native manual layout receive, Projects receive and full reopen (both ready, exact geometry, stable installation, no pending/draft). Controlled USB is explicitly not cloud transport evidence. The pending-work protection and continuation path was exercised on Windows; the independent iPad scenario exercised range/layout receive and reopen, not an injected pending crash.

Post-metadata npm run check (71 scripts), npm run test:clean and clean packaging passed. Main/styles exactly match device-verified bytes. Final SHA-256: main e3c9c28298881ba5a7d2babb4e1674709c6b4864bcb12e15bee1399be4fe0222; manifest1d9e83beab44bf6f5ae04e5131f4aaa2ee157b662ab5e50a025078c54aa5bc73; styles666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26. Separate SHA256SUMS accompanies the three runtime files. Formal publication and daily iPad recovery still require their own explicit steps. No5025 mutation, push, merge, tag or Release is included in this preparation.

Publication authorization: explicit user request in this chat. Origin/main f10ea6e adds only1.0.5 publication records after base tag; these records were merged into the hotfix tree without production changes. Release head/PR/CI/tag/download observations will be appended after completion.

## Published release evidence

[PR #12](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/12) merged as1918d6d5a50a23a8c1b5c51a455f91b174aaf196; tag1.0.6 points to that same immutable commit. Final head97eefd0625665cd873dff1bc0ac764247fcee3e1 Checks runs48559919559 (push) and48560021063 (PR) both succeeded. Main Checks48560277025 and [Release48560365212](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/48560365212) succeeded.

[Knowledge Map1.0.6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.6) is published, not draft/prerelease. Exactly main.js (1038157 bytes), manifest.json (308 bytes), styles.css (17473 bytes) were downloaded from the actual Release; every byte and SHA-256 matches the frozen candidate above and GitHub asset metadata. Raw downloads and verification JSON remain ignored under .local/release-1.0.6. A temporary direct-download DNS delay was resolved using the existing Git network route; no system network setting was changed.

This operation published the verified runtime only. Daily iPad installation/recovery is still unperformed; preserve current private state/pending work and validate a recovery copy before that separate operation.5025 source, vaults, identity and services remain untouched. Controlled USB device evidence does not expand to cloud transport or injected iPad pending-crash testing.
