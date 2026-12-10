# 1.0.4 emergency layout-upgrade patch

Date: 2026-12-10. User authorized the ordered verification and release workflow after accepting the PC recovery for the positions they checked. Source is isolated on `codex/hotfix-103-layout-upgrade`; no 5025 uncommitted candidate is included.

## Frozen candidate

- Runtime version: 1.0.4; minimum Obsidian remains 1.6.7.
- main.js: `bf1579e5d52df4403ae0ef3e543af8036b7d819959ab5d5f3ff93c98b0a35310` (same production bytes as the PC-accepted fix).
- manifest.json: `3baa85507e63c566a1ce9a066c0dcc405a46ecd5f959019611466e1e27d6350a`.
- styles.css: `852bc2675730e72fcfb13ace4904059c5d8adb7c11d70e496c29f4052c99888e`.
- Freeze commit: 4aa018a; merge f69db81 includes main's subsequent 1.0.3 publication documentation, preserving both ledgers.
- [Draft PR #8](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/8). Both push and PR Checks passed on f69db81. The release tag is not created yet.

## Verification already obtained

- Full `npm run check`: passed, 70 synthetic scripts plus release integrity, baseline and public-boundary checks.
- `npm run test:clean`: passed, identical clean-export build and the same 70 scripts.
- Upgrade regression first failed on official 1.0.3, then passed with this fix. Six scenarios include exact 1.0.1-host state, archived missing/stale identity, disabled synchronization, saved drafts, old-client late work and cold reopen under that hold.
- Actual preserved private session restored in an isolated empty-profile lab and replayed in a copied graph; Windows native migration and full app reopen matched the saved recovery geometry. PC daily recovery was then explicitly authorized, verified and accepted by the user for the checked positions. Details and limits remain in UPGRADE_103_HOTFIX_RESULT_2026-12-10.md.
- Fresh reviewer found no Critical/Important issue in the first implementation; an additional mixed-version reopen edge was found by the author and verified RED-to-GREEN, followed by full checks. No independent re-review claim is made for that final addition.

## Device gate and delivery still pending

The connected iPad is paired and its actual OS matches the configured target. This task started its own Appium and USB tunnel on independent ports, preserving old test vaults and services. Administrator elevation and a missing PowerShell PATH were resolved; no account credentials were entered.

The new-vault automation stopped at an account login page. A bounded manual step was requested to create and open a new local-only empty test vault. No old or daily iPad plugin was replaced. A synthetic upgrade source is prepared from the actual 1.0.1 host: archived source geometry empty, newer accepted geometry nonempty. Formal 1.0.1 runtime assets match all published digests.

Before the release tag: finish independent iPad upgrade, bidirectional controlled file transfer and cold-reopen assertions; record native reports and installed asset readbacks. USB-controlled transfer must not be described as a new Nutstore transport test. Then merge the PR, tag the validated revision and verify the actual three downloaded Release assets. Do not overwrite the existing 1.0.3 release.

All original profiles, device identifiers, notes, reports and screenshots stay ignored locally. This document is a release ledger, not proof that pending device or publication actions have occurred.

## Device progress (before final return report)

The user created the independent local vault. Official1.0.1 was installed and read back against all three published digests. Its actual report was ready, with one accepted layout group matching the oracle and zero archived source groups, no pending/draft. After user-confirmed full app exit, only the three runtime assets were replaced with1.0.4; data.json remained unchanged. Both actual first-upgrade and cold-reopen reports are ready, retain the exact group, preserve installation identity and have no pending/draft. This is an assisted device workflow, not unattended certification.

The iPad-created shared history has been received by the PC production sync host in an isolated synthetic adapter harness. A different known layout was published and one new immutable file delivered back to the same iPad test vault with exact readback. Final iPad adoption report is pending. An additional fresh Windows native pairing attempt stopped before plugin startup and is not counted as passing; prior Windows native/daily evidence remains separate. This roundtrip is controlled USB delivery, not a new Nutstore or full native dual-device transport test.

Final fresh pre-merge review of the exact public diff found no Critical/Important issue and independently passed all six upgrade checks. Final: minor (deferred): the historical WORKSPACE recovery paragraph still says local1.0.3; BASELINE.json and this release ledger authoritatively record1.0.4.

## Final device gate passed

The final native iPad return report is ready, faulted=false, has the exact independently specified PC reply group, and no pending/draft. Its installation identity matches the original1.0.1 report; archived data still has zero groups. This closes the bounded assisted upgrade, cold-reopen and controlled roundtrip gate. The PC return leg used the production sync host with synthetic adapters; it is not represented as a newly passed full native PC/iPad or Nutstore test. Daily iPad and prior test vaults were not modified.

The following publication record supersedes the earlier pending-delivery states.

## Published release and downloaded bytes

- PR #8 merged as `208422fe836ec3b228da94a908ecbd61b6dbf4cc`; immutable tag `1.0.4` points to that revision. Both final-head Checks runs (48505470595 and 48505461901) succeeded.
- [Release workflow 48506043110](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/48506043110) succeeded, including full checks, packaging, provenance attestation, publication and the three-asset allowlist readback.
- [Knowledge Map 1.0.4](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.4) is published, not draft or prerelease. All three public assets were actually downloaded and SHA-256 verified against both the Release metadata and frozen source.
- Downloaded main.js: 1,037,661 bytes, `bf1579e5d52df4403ae0ef3e543af8036b7d819959ab5d5f3ff93c98b0a35310`; exact frozen/installed production bytes.
- Downloaded styles.css: 17,083 bytes, `852bc2675730e72fcfb13ace4904059c5d8adb7c11d70e496c29f4052c99888e`; exact frozen/installed bytes.
- Downloaded manifest.json: 308 bytes, `9f4a6c07ad60ee8d0f86deb8a1dd9df588e8309bfb647abfd0e6a7c7d00cbab0`; exactly the tagged Git blob. The Windows-tested manifest was 317 bytes with digest `3baa85507e63c566a1ce9a066c0dcc405a46ecd5f959019611466e1e27d6350a`. The initial strict byte check caught this difference; a separate assertion proved the only difference is CRLF to LF and all JSON fields are identical. It is not claimed that these two manifest byte sequences are identical.

Remaining work is daily-device version alignment after preservation and separate integration into the ongoing 5025 test branch. Daily iPad remains untouched on1.0.1. The historical WORKSPACE wording issue remains a deferred documentation cleanup; it does not change the published tag or runtime.
