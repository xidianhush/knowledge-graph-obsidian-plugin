# Knowledge Map 1.0.0: transferable lessons

This is a sanitized project case, not a universal release prescription. Public project-specific conclusions are maintained in its development archive index and release records.

## Equal versions hid unequal capabilities

Two development lines descended from the same ancestor. One carried the accepted one-switch sync experience; another carried recovery fixes. The same version number appeared in different source/assets. Treating one checkout as “newer” would lose behavior. The integration preserved immutable references to both capabilities, compared their divergence, and checked the resulting contracts. The user wanted clearer wording while keeping the simple interface and existing sync mechanism.

## A successful transfer did not prove an open view refreshed

Windows and iPad layouts ultimately matched, but an earlier receiving graph view needed reopening. That observation remained a separate issue even after another transfer succeeded. Later bounded tests included a note-triggered rebuild, a subsequent layout edit, third-party upload/download and automatic update of the already-open receiving view. A mobile save failure after rebuild was also retained as a defect until a targeted correction and device feedback existed.

The lesson is to record the whole trigger/action/observation sequence. Disk state, transport success, view refresh and post-restart persistence are separate assertions.

## Measure before broad optimization

A large-history scenario was decomposed into host construction, history validation and layout projection. A first small cache change addressed repeated historical work; protection gates and affected native/cross-device paths were checked. Its fixed synthetic benchmark was evidence for that input, not a promise about all mobile histories or all network providers.

## Final installation and publication had separate proof

The release used three explicit Obsidian runtime files and a numeric tag without a `v` prefix. Those are this project's conventions. Actual installed Windows/iPad files and downloaded release assets were compared, rather than trusting the settings page's version label. Community-directory state was read back separately. Two independent new-user trials were explicitly deferred by the product owner; they were not counted as passed.

An archived document containing private machine paths reached a push before review was complete. A later ordinary redaction and expanded guard reduced current exposure, but did not erase old Git history. The reusable lesson is to finish outgoing review before publishing, and to describe a correction's real limits.

## Closeout needed more than Git

Several registered worktrees included dirty states and ignored material. The current workspace held only a fraction of the project's historical files. Paired vault/profile state, old scripts with path dependencies and user-supplied test packages required private inventory and recoverable copies. The stable originals stayed available while ordinary idle files were classified. This avoids turning a tidy directory into a broken test environment.
