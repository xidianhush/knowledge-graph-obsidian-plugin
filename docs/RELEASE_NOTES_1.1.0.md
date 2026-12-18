# 1.1.0 — Knowledge Map Sync V2

## What changes

- Devices with different language sorting rules now match saved circle positions by node ID. A different list order alone no longer blocks a compatible layout.
- Restoring hidden content brings back the original circle centers when the original structure returns and the layout was untouched. If you moved circles while content was hidden, the newer arrangement takes priority. Changes in circle size may require spacing adjustments.
- Recovery after heading changes handles pending work without repeating the same confirmation when the underlying input is unchanged.

## What stays shared

Layout sync continues to share manual positions, the included graph scope and hidden content rules. Hiding a note leaves its file in the vault. Language, theme and view stay on each device. When layouts conflict, review the scope and positions together. A decision preserves both branches in the shared history.

## Before upgrading

Back up each device separately, including notes, plugin files and the full shared history. Keep an independent copy outside the synced folder. Preserve the original application profiles and local drafts. A copy of the shared files alone cannot restore all local work.

Finish pending transfers and resolve unexpected conflicts before changing versions. Pause automatic transfers during the upgrade. Install the same build on both devices, one at a time. Check the graph counts, manual positions and sync status before resuming transfers. A sync service still needs to deliver the notes and the Knowledge Map Sync folder.

## Compatibility and recovery

The shared log stays in the scoped-v1 format. If you may return to 1.0.8, avoid **Compact private sync cache**. The older reader needs a continuous private journal and can stop at a gap after compaction. Keep checkpoints and history intact. If recovery is needed, pause transfers, preserve new work and test a restore in isolation before replacing any files.

The development build was tested on Windows and iPad with manual Nutstore Sync transfers. Automatic background delivery, interruption during a write and other mobile platforms remain outside this verification.
