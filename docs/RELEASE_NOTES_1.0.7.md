# 1.0.7 — Layout sync wait fix

- Editing a note no longer keeps layout sync waiting when an already-published scope/structure pending is based on the previous structure. When the same scope, same checkpoint, no user drafts, no late-arriving work and full compatibility with the current graph are verified, the old pending is archived intact and atomically continued with a successor built from the current structure. Real waits, drafts, races, missing files and incompatible models keep their protection.
- Intermediate preparation failures now show a neutral "updating the graph layout" notice instead of an actionable warning; genuine missing-note or structure waits stay yellow and recovery errors stay red.

Independent Windows testing covered real write-then-edit auto-continuation, notice clearing and full process reopen with layout retention. Independent iPad testing covered real touch layout editing, plain body/heading edits and full reopen on a separate test vault; the exact injected pending-fault sequence was not reproduced on the device. Existing daily sessions and the 5025 extreme-case sync testing are outside this release.
