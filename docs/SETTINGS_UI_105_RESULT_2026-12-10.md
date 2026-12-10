# Settings display corrections for the next patch

Date: 2026-12-10. Base: published1.0.4 followed by documentation merge `d8f0f9909a8057a15cd4f53c2a48a1c7f6d23349`. Work remains in the same isolated hotfix checkout; no 5025 candidate is included.

The user reported that checked functionality was working, and identified three display issues: an empty black strip stays over the iPad settings while scrolling; the PC layout-sync check marker escapes its colored square; Hidden content starts farther right than Included scope. This report does not broaden the user's acceptance to untested features or the ongoing 5025 task.

## Causes and corrections

- The empty sticky feedback wrapper retained safe-area padding even though its message/status children had no visible text. Collapse only that unused padding, including when the saved message is hidden and its temporary status has expired. Live regions and real dirty/error/saved feedback remain mounted.
- Obsidian's native checked-input rule supplied a mask, negative top offset and checked background to the custom switch. The plugin's prior selectors lost the cascade. Strengthen the scoped selectors and clear the inherited marker mask so the existing switch track/knob render normally in both states. No input/change handlers are changed.
- Native settings h4 styling added16px inline padding to Hidden content. Reset the subtitle's inline padding so its actual text starts at the same position as Included scope.

Only production styles.css changes. Runtime JS, persistence, migration and sync contracts remain unchanged. The compiled main.js remains `bf1579e5d52df4403ae0ef3e543af8036b7d819959ab5d5f3ff93c98b0a35310`. Candidate styles.css is `666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26`.

## Verification obtained

- All three new focused browser cases first failed on the released styles for the expected reasons: nonzero empty feedback height, a masked marker at top=-1, and a16px difference between the actual label text starts. All passed after the style correction.
- Settings-layout browser suite:32 cases passed across languages, themes, breakpoints, editing/save/discard/status behavior and the new host-style/safe-area cases. Settings-message suite:12 cases passed. The optional review suggestion to assert knob size, vertical centering and different off/on positions was added and the focused checks rerun.
- Full `npm run check` passed, including70 synthetic scripts, release integrity, security-boundary and baseline checks. `npm run test:clean` passed, rebuilding and running the same70 scripts from a clean export.
- Actual Windows Obsidian1.15.1 in a fresh synthetic vault/profile: two viewport widths passed empty-feedback and text-start geometry checks; off/on switch markers were contained and unmasked. Checked-state mutation was visual only and emitted no sync operation. The initial harness reached the vault before plugin initialization; waiting for layoutReady allowed the same owned profile to complete. Native screenshots and machine-specific evidence stay ignored under `.local/ui-105/`.
- Independent review found no Critical/Important issue. Its optional test-coverage suggestion was addressed. Browser safe-area emulation is not counted as native iPad verification.

## Assisted iPad visual verification

After explicit user confirmation that Obsidian was fully exited, only styles.css in the owned independent test vault was backed up and replaced. Exact readback matched the candidate hash; main.js, manifest.json and data.json were unchanged. No identity file was written. The user reopened that same independent vault and explicitly reported all three display issues normal after the requested scrolling, heading-alignment and switch checks. Native iPad visual acceptance passes for that user-checked scope; this does not imply another end-to-end sync test. No daily iPad vault was modified.

## Delivery state

User visual acceptance was obtained for the three iPad issues, with Windows native technical checks obtained separately. The user subsequently authorized1.0.5 publication; version metadata is updated and current release progress is tracked in RELEASE_PREP_1.0.5.md and TODO task RELEASE-105. Existing1.0.4 assets and tag are immutable. The user will return to5025 for remaining sync tests after release; this task does not automatically merge into or operate5025. Daily-device alignment remains separate.
