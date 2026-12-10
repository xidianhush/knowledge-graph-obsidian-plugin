# Settings UI2 implementation

User specification and confirmed scope, 2026-12-09: restrained, ordered, trustworthy. Keep JSON remap editing; no rule-row editor.

1. Move exclusion-picker and settings presentation styles into scoped classes; retain original handlers, validation and save behavior.
2. Outer section header/icon, inner card; lower exclusion subtitle. Semantic Obsidian tokens, component widths, full-width three-row textareas, code path badges, persistent accessible action icons.
3. Read-only presentation bindings for dirty/errors and existing save completion, including native redraw; no new save, validation or sync decision.
4. Container widths at45rem/35rem (720/560 CSS pixels at default16px root), token spacing,44px-equivalent targets,16px-equivalent mobile form font, sticky action region and safe-area. No max-width on host padded root.
5. Browser regression across boundary widths/themes/languages, empty/long/multiple exclusions, live feedback, disclosure keyboard/touch behavior and sticky action reachability. Full check and clean export. Independent review, then isolated Windows native check and user acceptance; no new real iPad/cloud claim.
