# Workspace reconciliation and archival

## Inventory before changing locations

Record each registered checkout's absolute location privately, role, HEAD, branch/detached state, staged/unstaged changes, untracked files and ignored material. Capture the common Git relationship. Nested registered worktrees are separate roots, not ordinary subdirectories to recursively duplicate. Record junctions/symlinks without following them during an archival scan.

“Clean” means Git has no reported changes; it says nothing about ignored vaults, profiles, attachments or generated evidence. “Ignored” means excluded from Git, not disposable. Record rebuildable dependencies and the lockfile/toolchain needed to recreate them instead of treating their omission as a lost backup.

Preserve unique tracked changes, including binary content and index/worktree distinctions, plus untracked and valuable ignored material. A bundle preserves committed objects/refs, not these local changes. Ensure detached commits are reachable in the archived history and verify that the bundle is self-contained for the intended restore. Do not copy live `.git` administration files as if they were portable worktree registrations.

## Define safe copy boundaries

Keep a source-to-destination manifest with role, date, sizes, content hashes, exclusions and restore instructions. Exclude archive destinations and execution logs from their own input. Respect prohibited paths before opening or hashing them; make the resulting completeness limitation explicit. Keep private snapshots, accounts, profiles and machine paths out of public packages and docs.

For an app test environment, identify the vault/data directory and its paired profile or state store. Device identity may live outside a plugin's data file. Preserve the pair and hardcoded-path dependencies together. Check that the app/sync writer is stopped and verify source stability before accepting the snapshot. If that cannot be established, retain the original and mark the environment copy pending; continue independent archival work.

Do not move a registered worktree, synchronization root or identity-bearing environment merely to tidy a folder. Prefer an index and original location until a separate relocation plan is justified. Idle scripts and media can be moved after checking callers; update active links or record the old-to-new mapping. Preserve historical evidence bytes and distinguish original from amended documentation.

## Verify before consolidating

Refuse to overwrite an existing destination silently. Hash the source and copied content, recheck source state, and test recovery to a new isolated directory. A stream/CRC check tests container integrity; actually reconstruct at least the source state and the environment pair needed for the next development session. Do not activate two copies of the same device identity or synchronize a restore into production.

For Git recovery, verify required commits, apply staged then unstaged patches in an isolated checkout, restore unique files, and compare bytes/status with the captured manifest. Keep a separate raw file snapshot when checkout filters or line endings can normalize the patch representation. Record exclusions and failures instead of claiming a complete machine backup.

The original user's current scope decides whether deletion is permitted. Successful copying does not itself authorize deleting sources, unregistering other worktrees/chats or rewriting history.
