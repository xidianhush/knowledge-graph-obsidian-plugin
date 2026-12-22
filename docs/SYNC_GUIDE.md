> 本页对应1.0.0的一键同步与恢复流程；发布验证状态见[1.0.0准备记录](RELEASE_PREP_1.0.0.md)。旧0.0.17恢复发布与早期同号开发候选的历史区别见[工作区基线](WORKSPACE.md)。

# Layout sync and recovery

**Sync V2 upgrade.** Back up each device before upgrading. If you might return to 1.0.8, skip **Compact private sync cache**. The older reader needs a continuous local journal. See [upgrade and rollback](INSTALL.md).

**Sync V2 升级提示**　请先分别备份两端。如需保留回退 1.0.8 的能力，请勿整理私有同步缓存。旧版依赖连续的本机日志。详见[安装与回退](INSTALL.md)。

Windows ↔ iPadOS with Nutstore Sync is the validated transport scope. Android adaptation has a separate schedule; iPhone is unverified. The plugin writes ordinary vault files; your external sync tool transfers them. Let your sync tool transfer the same notes to both devices before applying their layouts. Layout sync shares the included scope and hidden content rules with the layout. Language, theme and view remain local.

## First-map setup and exclusions

A fresh installation shows an unchecked **Sync map layouts** option after its first successful map build. Checking it uses the existing one-switch connection flow; the plugin does not start sync just because the map was opened. **Later** dismisses the prompt, and reopening does not repeat it. Existing installations are not shown this new-user prompt.

All notes are included by default. **Hidden content** combines existing exclusions with search-selected folders, notes and whole heading branches. Searches and selections remain a draft until **Save and apply**. Advanced include scope and path patterns remain available; existing name/path rules retain their meaning. Changing displayed content follows the existing layout reconciliation rules. A missing or ambiguous heading rule is retained with guidance to select it again. Enabling layout sync also shares included/hidden content and remap rules. A verified untouched fresh device adopts a unique compatible shared range and layout; existing local work requires review. The note files still have to arrive and pass graph checks.

Successful local saves and shared writes use green, unresolved conflicts/errors red, and waiting/review states amber. The text remains authoritative: writing a shared file does not acknowledge its receipt on another device.

中文：全新安装首次成功建图后显示未默认勾选的“同步图谱布局”，勾选才走原一键流程；“稍后”关闭后不反复打扰，老用户升级不新增引导。默认纳入全部笔记，“不显示的内容”统一管理旧排除规则和搜索选择的文件夹、笔记、整个标题分支。搜索、选择或取消不保存，需点击“保存并应用”。原包含范围与路径匹配在高级入口保留，旧规则含义不改。失效或歧义标题规则保留并提示重新选择；缓存不一致时显示已解析标题供明确选择，不自动改指另一分支。开启布局同步后默认共享包含、隐藏范围及路径映射；已证实全新且无本机工作的设备自动采用唯一完整兼容的共享范围与布局，有本机工作时需审阅。笔记仍由外部工具传输并核验。绿色不表示所有设备均已收到数据。

## When a saved layout no longer fits (1.1.4)

The map can keep updating while layout sync waits. If you put a complete outline under one new heading, Knowledge Map can carry the positions into that heading when the original titles, levels, order, section evidence and group membership still match. Removing the wrapper works in reverse when all saved groups have a destination.

Choose **Show recovery steps** to see up to five notes whose outlines changed since the last accepted layout. Let note transfers finish, compare heading names and levels on both devices, then choose **Check shared layout**. If the warning persists, look for a split group or duplicate headings. Keep intentional edits. Back up before changing any layout and retain the reason from **Details** for support. Deleting the sync folder or private cache can lose work.

**1.1.4**　图谱仍可更新时，布局同步可能在等待。给整篇提纲新增一个共同的父标题后，若原有标题、层级、顺序、章节内容校验和分组都能对应，插件可把原布局迁到新父标题下。移除父标题时，各组都有对应位置才能迁回。

点 **查看恢复步骤**，最多列出自上次接受布局以来结构有变化的 5 篇笔记。等笔记传输完成，核对两端标题名称和层级，再点 **检查共享布局**。若提示仍在，检查是否拆分了原分组或出现重名。保留有意做的编辑，调整布局前先备份，求助时带上 **详情** 里的原因码。不要删除同步文件夹或私有缓存。

### Inserting a heading within a note (1.1.5)

An inserted heading can change the path of later sections, even when their text is unchanged. When one heading is inserted or removed, the plugin can remap a saved group if its parent and children can still be matched safely within that note. This does not transfer a layout between notes.

For `missing-group`, **Show recovery steps** lists previous group paths when available. Check whether a new heading changed the levels below it. Correct accidental changes only. **Check shared layout** shows whether the check completed, was blocked, or needs an open map. If a deliberate change still cannot be matched, keep the note and report the reason in **Details**. Rechecking the same outline cannot resolve an ambiguous match.

**1.1.5**　在笔记中间插入或移除一个标题，可能改变后续章节的路径。原分组的父标题和子项在同一篇笔记中仍能可靠对应时，插件会尝试迁移位置。不会把一篇笔记的布局套用到另一篇。

若详情为 `missing-group`，点 **查看恢复步骤** 可核对找不到的原分组路径。检查新增标题是否改变后续章节的归属，只纠正误操作。**检查共享布局** 会显示检查完成、仍无法匹配或需要先打开图谱等结果。有意调整后若仍无法匹配，请保留笔记并反馈详情里的原因码。

## Development candidate: shared range and retained work

**Save and apply** first shows added/hidden note, heading and folder counts using the current local file snapshot. Overlapping folder, note and branch exclusions count each element once. A missing rule is retained for future matching; an ambiguous heading must be selected again. Previewing never writes shared files.

Scope and layout decisions travel together in the versioned `Knowledge Map Sync/scoped-v1` channel. Original legacy files remain intact. Missing predecessors or notes wait; old clients writing new legacy operations pause compatibility. Use the same candidate on every device. Equal ranges do not prove equal note bodies or heading structures, and the plugin does not merge note-text conflicts.

Close or **Later** keeps pending work. A successful shared write explicitly says the preview can close while the external tool transfers files; this does not acknowledge another device. In advanced recovery, review retained range/layout versions or a complete backup (folder plus directory ID). Restoration first stages local paired work; sharing requires a separate explicit decision. Complete backups include accepted, pending and archived scope/layout records plus opaque original shared-file bytes.

For rollback to an older parser/protocol, preserve the complete new-format archive and use the migration-before compatible backup. Replacing three runtime files alone cannot make the older plugin understand the new private journal or scope rules. The existing compatibility export is a reviewed layout/config snapshot, not a conversion of the new causal history.

中文：保存前的摘要按本机现有文件统计，父子重叠不重复计数；搜索、预览、取消均不写共享文件。范围与对应布局成套共享，缺记录或缺笔记时等待；旧版继续写入会暂停兼容接收，不能用相同范围替代图谱依据核验。范围一致不代表正文冲突已解决。窗口可关闭或稍后处理，待办保留；“已写入共享文件”不代表另一台收到。高级恢复可选择保留的范围与布局，或填写备份文件夹和完整备份目录 ID，先恢复到本机，再另行审阅是否共享。回退旧协议应保留新格式完整归档，并使用迁移前的兼容备份；不能只换插件文件就宣称无损回退。

[Candidate verification, scenario coverage and PC/iPad steps](SHARED_SCOPE_UX_RESULT_2026-12-02.md)

## First join and local work

**One-switch setup in 1.0.0 (based on the core flow user-accepted 2026-11-24):** build the map, then turn on **Layout sync** once in plugin settings. With no manual adjustment the plugin prepares a fixed default shared layout and writes an immutable initialization record under `Knowledge Map Sync/bootstrap-v1`, so an empty layout is discoverable. When only one valid writable shared layout exists it is selected automatically; when none exists the default is prepared and connected; when several exist a single readable choice is shown (IDs in details). After your sync tool transfers the shared files, an empty local layout adopts the shared layout (an empty shared layout can also be joined), a local-only manual layout is imported once, and semantically identical layouts adopt shared without republishing — each after backup and full verification. Differing layouts or conflicts still show both previews for you to decide. No prior drag, manual ID lookup, or empty-layout confirmation is required. Both devices must include the same notes using the settings above, and the sync tool must transfer the notes and the `Knowledge Map Sync` folder.

**Advanced / existing path:** you can still create a shared layout on the first device, then review joining it and choose whether to import your local layout or adopt the shared layout. On another device, discover/select that same logical ID, then separately review and confirm joining. Selection alone does not join or apply history. Independent test libraries need not share IDs.

While enabled, a compatible ordinary layout save is kept locally and queued for publication. A transferred file is not automatically a valid accepted layout: predecessors, content, graph compatibility and conflicts are checked. Concurrent alternatives remain available for explicit resolution. Turning sync off keeps local work and blocks shared I/O. Re-enabling does not silently publish saved drafts; review pending layouts separately.

## Conflict review in the development candidate

The 2026-12-01 development candidate adds a persistent map notice and a matching settings status for ordinary concurrent layout edits. Open **Review conflicts** from either location. Nothing is selected by default: compare the affected groups and candidate layouts, select one complete result, then confirm. The current device's layout is a reference, not a preferred winner. Cancelling leaves the layout and original records unchanged. If inputs change during review, reload the preview before confirming.

The result stays in the same window. A successful write means the decision is in shared files; your external sync tool still has to transfer them. A saved decision awaiting publication can be reloaded and retried without inventing another decision. Dependencies not yet received, damaged input, incompatible notes and excessive choice combinations have separate guidance; they are not ordinary branch choices. When a pending decision and newer local draft coexist, use protected recovery options; both remain retained.

Advanced controls are grouped into **Connection management**, **Back up and recover**, and **Diagnostics**. The complete backup, historical restore, shared recovery, compatibility export and rotation gates are retained. This candidate has not been released; native Windows/iPad and actual Nutstore conflict acceptance remain separate from automated checks.

中文：2026-12-01 开发候选在图谱中持续提醒普通布局冲突，设置页显示同一状态。点击“处理冲突”，比较受影响组和完整候选，再主动选择并确认；本机当前布局仅供参考，不默认选中。取消不写入、不改变图谱；审阅期间输入变化需重新载入。结果留在同一窗口，写入共享文件不代表对端已同步，仍需外部工具传输。待发布决定可重新载入并重试原记录；待依赖、损坏、不兼容和超限分别引导。已有决定与后续草稿并存时进入恢复选项，保留两者。高级区按连接管理、备份与恢复、诊断折叠组织，原有完整恢复能力和备份门禁保留。本候选未发布，Windows/iPad 原生及坚果云实际冲突验收仍需单列。

## Backups and storage

- Before upgrading, back up the complete plugin directory. Replace only `main.js`, plugin `manifest.json` and `styles.css`; retain your own `data.json` and the app's private state.
- After joining, `data.json` alone is not a complete backup. The app also keeps device-local identity and a verified private journal. Do not copy another device's identity or private journal into yours.
- Export a complete recovery backup in settings. Keep the whole exported folder in place and **copy**, rather than move, it outside the vault. A status report is separate and cannot restore your work. Recovery exports do not include a device key or acceptance ledger; they are preserved recovery material, not a replacement private journal.
- The backup reference belongs to the current settings page. Reopening settings or changing the destination clears it while retaining existing files. Export again on that page before compatibility review or rotation. Reviews recheck the whole backup; missing or damaged content cannot authorize an operation.
- Shared files under `Knowledge Map Sync` include note-relative paths, title structure and coordinates. Settings, views and UI remain local. Recovery/compatibility packages can contain configuration and unknown fields; keep them private. Hashes check integrity, not encryption or authenticity.
- Your external tool determines which folders it transfers. Including large recovery backups can add substantial file traffic. Keep backup folders separate from shared operation directories. The plugin does not manage third-party network queues or rate limits.

## Compatibility export and rollback

Turn layout sync off and export a complete recovery backup on the same settings page. Under **Layout to export for 0.0.15**, choose the accepted layout or the saved unpublished draft, then review. The preview identifies the source, geometry and full output path. Cancel does not request export; confirm writes a separate compatibility `data.json` with a completion manifest, never overwriting the working plugin data.

Keep the complete compatibility and recovery folders, copy both outside the vault, and fully quit Obsidian. To test rollback, install the actual published 0.0.15 three runtime files and explicitly chosen compatibility data in an independent vault. A recovery manifest is not the plugin manifest. Preserve all originals and app private state.

If editing in 0.0.15, separately preserve its new working `data.json`. To return to 0.0.16, replace only the three runtime files and retain that data and the original app private state. Original candidate history/drafts remain independent; old-version edits are not automatically merged or published. Review recovery choices before further work.

On iPad, verify the actual open vault and target plugin directory, complete the file manager's copy confirmation, and check standard filenames, sizes and, when needed, SHA-256. Numbered copies are not loaded. Reopen and verify the actual plugin name/version/interface before editing; correct source files do not prove installation succeeded. Do not remove files without a complete backup.

## Protection limits and disclosed limitations

Before the latest cache optimization (2026-11-26), a synthetic Windows Node host with 409 accepted operations took 122.298 / 125.022 / 122.669 seconds to reconstruct and replay, exceeding the 30-second investigation line. Backup, paused-save refusal and reviewed rotation passed in memory adapters; see [method and results](G4_MEASUREMENT_RESULT_2026-11-26.md). Investigation and a first cache optimization followed. In a separate matched 406-operation Node comparison, median replay time fell from 34.470 to 18.917 seconds; these are different test conditions and must not be compared directly to the 409-operation timings. See the [optimization results](G4_OPTIMIZATION_RESULT_2026-11-27.md). Small-scale device save/sync/reopen checks are recorded [separately](G4_NATIVE_SMOKE_RESULT_2026-11-27.md); neither they nor the Node measurements establish native Obsidian or iPad large-history performance. The previously accepted release figures below remain historical G8 evidence, not a current-candidate speed claim.

Keep originals and backups when capacity or integrity checks pause an operation. Use reviewed recovery/rotation to a new logical library when appropriate; each device must explicitly select and join the new ID. Offline old devices may continue the old history, which does not automatically merge into the new one. Do not delete operation files to bypass limits.

The user accepted these release boundaries: large synthetic histories have slow replay (about 29–44 seconds for a 409-operation Node host sample; not an iPad benchmark); general Nutstore rate limiting remains unresolved; an original iPad trial anomaly remains unassigned despite a later controlled successful rollback/return trial; extremely long messages may cover undo controls at narrow widths. Objective iPad capacity timing, OS free disk and mobile memory ceilings remain unmeasured. A small iPad test backup felt under a second with no stall, which is subjective and does not establish large-history performance.

历史说明（仅适用于旧版流程）：1.0.0一键同步（基于2026-11-24核心流程用户真机验收）只需先构图，再点一次「开启布局同步」；插件自动准备默认共享布局、连接并接收后续布局，无需先拖动一个圆、查找共享 ID 或手动确认空布局；两台设备的图谱须包含相同笔记（插件设置中的“包含范围”“排除范围”和“排除笔记”保持一致）；笔记和 Knowledge Map Sync 文件夹由同步工具传输。已有不同布局或冲突仍展示双方预览由你决定。高级路径仍可手动新建/选择共享布局并审阅加入；选择本身不等于加入或应用历史。关闭同步保留本机草稿，重新启用后另行审阅。完整备份请原位保留并另复制到库外；退出重进设置需重新导出以取得本页凭据。兼容来源在“导出给0.0.15的布局”下选择草稿或已接受布局，预览后可取消。回退/回升前完整外备，核对实际安装；旧版新工作不会自动合入同步历史。较大历史回放、第三方限流和已披露未归因异常仍有边界。
