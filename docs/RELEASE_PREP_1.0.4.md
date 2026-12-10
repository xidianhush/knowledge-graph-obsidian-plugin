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
