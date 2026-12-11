# 1.0.7 未发布结构意图红字修复结果（2026-12-11）

## 结论

PC 日常库升级 1.0.7 后，仅改一个四级标题即持续出现“Shared layout files need inspection. Local work is retained.”。根因不是共享文件损坏，而是“本机已记录、但从未写入共享日志的纯自动 structure intent”缺少安全继续路径，且其状态被粗映射为共享文件损坏。本树在正式 1.0.7（commit 838c905）基线上完成修复：自动路径不再尝试写这条过时意图，改为准确提示并以明确发布审阅完成“归档旧意图 + 发布当前结构（连同本机有效布局草稿）”。

技术修复、合成回归、设置面板真实 DOM 验证与**真实日常 PC 库恢复**均已完成（2026-12-11）；恢复采用方案 B（确认 6 组新布局为后继、旧 5 组 head 留作保留范围），当日已安装本树构建并整窗重载验证。仍不宣称用户验收通过；iPad 限定验证已由用户完成自测并反馈暂未发现问题（用户自述）；未升版；最终发布（升版 1.0.8 / tag / CI Release）按用户安排交由下一个 coding agent，本树不执行。

## 变更

- `src/sync/scoped-session.mjs`
  - `refreshPublishedStructure` 明确区分“记录内容不符”与“记录不在共享日志”：后者返回 `structure-pending-unpublished`，不再静默吞掉。
  - 新增 `archiveUnpublishedStructure`：仅在审阅确认后，对纯自动结构意图、fingerprint 一致、干净 scan、且共享日志确实缺席时归档；存在并发/竞争/已发布记录时拒绝。
- `src/sync/scoped-host-bridge.mjs`
  - 自动 `resume` 遇未发布结构意图一律 held，不写共享；`publishDraft` 在 inspect/写入前判定，明确审阅后才归档并发布后继。
  - 撤销回已接受图谱时只归档，确认结果为 `noop`，不产生发布记录。
  - 完整重开后不依赖内存中的结构事件跟踪，仍可由当前图谱校验构造后继。
  - 仅 `structure-pending-unpublished` 映射为 `draftReview/publish`；真实记录内容不符或损坏仍保留原有红字/诊断路径。
- `src/sync/obsidian-unified-host.mjs`：`previewPublication` 附带 `pendingUnpublished` 供 UI 说明；scoped `resume({confirmed})` 透传审阅确认。
- `src/sync/obsidian-sync-settings.mjs` / `obsidian-easy-settings.mjs` / `i18n.sync.js`：已发布 structure pending 仍走范围审阅；仅未发布时转发布审阅并显示中英文说明。高级设置不再把所有 structure pending 都送去范围审阅。
- `scripts/sync_structure_unpublished_hotfix_check.mjs` 新增 5 项合成回归（见下），登记进 `scripts/test.mjs`。

## 验证（本树实际执行）

- 专项 5 场景先 RED 后 GREEN：
  1. 自动 resume 零写入、准确提示，确认后无 ghost、只新增 1 条 structure，`graphReady` 转 `noop`；
  2. 含本机草稿：保留草稿组坐标，随当前结构一次接受，旧 draft 清理；
  3. 完整重开：pending 保留、仍可审阅并继续；
  4. 撤销回已接受图谱：确认只归档，`noop`，零新增共享记录；
  5. 取消审阅：pending 与共享历史原样保留。
- `sync_structure_refresh_check` 19 项（含 undo 不误发布）、`sync_scoped_host_check`、`sync_scope_pending_hotfix_check`、`sync_scoped_session_check`、`sync_scoped_interaction_check`、`sync_scoped_empty_legacy_check`、`sync_upgrade_101_check`、`sync_wait_rapid_repro` 均通过。
- `npm run build`、`npm run typecheck`、`npm run lint` 通过。初次修复构建 main sha256 `1da00d6e0c4498c0b38872c947df6394f3cefce3822a621fd16fb41616114001`；随后按用户“先清死代码”路线删除 `src/sync/obsidian-sync-settings.mjs` 的 `simpleReview().onOpen()` 内引用未定义 `current` 的 3 行残留（原会把设置面板顶层段落误插进 Details，将来出现顶层 `<p>` 时会在构造按钮前抛 ReferenceError），重建 main sha256 `0dc20e84cb59cd546e4eb0f25f8a75087edb1b3319ffc796e779729e995d2ee9`（1,051,847 字节，不含 payload）。
- `npm test` 首次在本机沙箱下因 `sync_scoped_process_check` 的 `spawnSync ... EPERM`（禁止 node 子进程管道）失败；对同一命令一次性放宽沙箱后 **exit 0，74 项 synthetic check 全绿**（含新增结构专项与真实统一宿主场景），非代码回归。

## 设置面板真实 DOM 验证（2026-12-11）

- 独立脚本 `scripts/sync_unpublished_review_dom_check.py` + `scripts/sync-unpublished-review-fixture.mjs`：经 CDP 在真实 Chrome 渲染进程挂载**生产 `mountObsidianSyncSettings`**，host 为可控 stub（`previewPublication` 返回带/不带 `pendingUnpublished` 的 `publication-review`），未复制 UI 代码。
- 覆盖场景 A（`pendingUnpublished: true`）与 B（false/缺省）× zh/en × 1360×960 与 1024×768：**189 项断言 0 失败**（`result.json` 的 `pass: true`）。
  - A：提示行渲染，中英文案与 `sync.structurePendingNote` 注册值完全一致（中文“这次未完成的结构更新尚未写入共享日志。确认后将归档它并发布当前布局。”；英文 “This unfinished structure update never reached the shared log. Confirming archives it and publishes the current layout.”）；确认按钮非 disabled、完整可见，Tab 从“取消”前进后焦点落在确认按钮；真实点击后 `confirmPublication` 恰好调用一次（`token-A`），`discard` 为空、弹窗关闭、`panel.lastError` 为 null。
  - B：无该提示、无文案泄漏，确认路径同样只调用一次（`token-B`）。
  - 两种尺寸均无横向滚动，提示未截断/未溢出，弹窗完整在视口内（英文提示在 1024 宽下自然换行 2 行）。
- 截图 8 张与 `result.json` 在 ignored `.local/red-107-20261211/ui-settings/`。

## 真实日常 PC 库恢复（2026-12-11）

- 现场：共享历史 `scope-checkpoint-conflict` 双 head——旧结构 head `3d7561a538414e04d2ef470bda1d7bb9`（rev 780、5 组）与期望 head `9016ebc9ab00f975566d56a2ea65522e`（rev 781、6 组，parents 同为 `3cb5e784…`）。
- 恢复前 robocopy 全量备份 71 个文件 / 806,392 字节（含 data.json 与旧运行 main.js）到 ignored `.local/red-107-20261211/backup-before-resolution/`。
- 采用**方案 B**：在“Choose the range and layout to keep”审阅中选择 6 组新 head（旧 5 组 head 保留为 retained range，不删除历史），确认后生成 resolution 记录 `8fab75fa173898775cc5d3975acc27f9`（`kind: scope` / `intent: resolution` / parents 为两个 head），共享日志 op 由 22 增至 23。
- 恢复后核验：`status=ready`、`error=null`、`pending=null`、`accepted.snapshot.revision=781`、accepted 组=6（`Interest` 文件夹、`Science and Tech` 文件夹、`Science and Tech/Computer science & Coding/Mobile software development` 文件夹、PN junction heading、`Mathematics Basic/Mathematical thinking.md` 笔记、`root`）、`archivedPending=4`、`draft=false`、`publication.paused=false`；设置面板绿色 `Layout saved on this device. No changes are waiting.`、`Current shared layout: 048b3401aff56c8b1a600b2a5fe43184`，无冲突按钮/红字；共享日志 1 head。截图与探针在 ignored `.local/red-107-20261211/recovery/`。
- 本树构建 `0dc20e84…` 已装入日常库 `.obsidian/plugins/knowledge-graph-smoke/main.js`（旧 `1da00d6e` 有备份），整窗 `Page.reload` 后按上述状态复核（`disablePlugin/enablePlugin` 的快速重载曾出现瞬态 `connections-registry-busy`，以整窗重载为准）。

## 提交状态与发布安排

- 版本拟由 `1.0.7 → 1.0.8`；待提交内容：`src/sync/` 7 个文件、`src/i18n.sync.js` 两语言提示、`scripts/test.mjs` 登记、专项脚本 `scripts/sync_structure_unpublished_hotfix_check.mjs` / `scripts/sync_unpublished_review_dom_check.py` / `scripts/sync-unpublished-review-fixture.mjs`、三份 docs 与 `TODO.md`、`package-lock.json` 版本对齐。
- 发布门槛已本地跑通：`npm run check`（lint / format / typecheck / 74 项 synthetic / test:release / test:security / test:baseline）**exit 0 全绿**（首次因 `docs/HANDOFF_RED_107_2026-12-11.md` 含本机用户名路径被 public leak guard 拦下，已脱敏为 `<user-home>` 后通过）。
- 用户于 2026-12-11 授权：四份 docs（本 RESULT、`HANDOFF_RED_107_2026-12-11.md`、`SYNC_RED_107_INCIDENT_2026-12-11.md`、`RELEASE_NOTES_1.0.8.md`）随本次源码修改一并提交。本树已完成 commit 并 push 到工作分支（未升版、未打 tag、未建 Release）。
- 最终发布（`1.0.7 → 1.0.8` 升版、`1.0.8` annotated tag、CI Release）由用户安排的下一个 coding agent 执行；本树保持不再改动。
- 已备好 iPad 自测候选包（不影响仓库内容）：`.local/red-107-20261211/Knowledge-Map-1.0.7-hotfix-20261211-0dc20e84-ipad.zip`（301,673 字节，ZIP sha256 `8a7d37f2…`），内含 `main.js`（1,051,847 字节 / `0dc20e84…`）、`manifest.json`（`41d401f2…`）、`styles.css`（`666c7d2a…`）、`SHA256SUMS`，由 `scripts/package.mjs` 白名单生成，无 data.json/快照/设备身份。iPad 自测只需备份后替换 `main.js`（另两件可保留原文件，哈希见包内 SHA256SUMS）。

## 未验证 / 边界

- iPad 限定验证由用户完成自测（2026-12-11 反馈“暂时没发现问题”，用户自述，非正式验收签署）；未做 iPad 真机自动驱动，具体步骤未在本次会话内复现。
- 竞争记录、晚到记录、缺失笔记、布局不兼容、配额等仍走原有阻止路径；本修复未放宽这些门禁。
- 真实现场原始中断时序未还原（与交接报告一致），仅复现并验证了阻塞状态与继续路径。
- 版本元数据（升版 1.0.8）、tag 与正式 Release 未执行，按用户安排交由下一个 coding agent；用户正式验收未签署。