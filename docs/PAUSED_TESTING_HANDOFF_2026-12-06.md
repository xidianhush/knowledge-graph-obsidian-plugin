# 暂停测试后的交接 — 2026-12-06

## 用户最新决定与入口

用户已明确暂停后续开发/设备测试，准备新聊天接手，并要求核对 Git 管理、工作树与目录杂项。新聊天先阅读 AGENTS.md、README.md、TODO.md、docs/WORKSPACE.md、本页及本机 ignored `.local/handoffs/20261206-paused-five-groups/HANDOFF.md`。历史交接只解释过去，不覆盖 TODO 和后续用户决定。本页取代旧“先开始 SC-16”的接续建议；用户尚未授权在新聊天立即恢复测试、提交、推送或清理；后续已另行授权并完成本地 checkpoint（见下节），推送仍未执行。

活动树仍为 5025 工作区，分支 `codex/baseline-convergence`，当前本地 checkpoint HEAD 为 P2 提交（`9525ca7` → `9b6d3aa` → 当前 HEAD）。`9525ca7` 保存了 173 项源码/文档/测试增量；`9b6d3aa` 保存 Stage B 只读 IDB 重试修复与回归；当前 HEAD 保存 P2 方案 A。P2 当前无未提交源码工作。完整机器路径、未提交清单、恢复材料与工作树关系放在私有交接中。

### 2026-12-06 20:05 更新：Stage B 与原生复核边界

本页第 3–7 行的“暂停/未授权”状态已被后续决定覆盖一部分：用户随后批准保守修复与 Stage B，并已生成本地 checkpoint。Stage B 的合成证据与代码变更见 `TODO.md` 和 `.local/test-followup/20261206-undo1-investigation/STAGE-B-readonly-retry.md`；本节只记录原生边界。

- 用户最终选择 A：停止设备侧变更，接受 A2/A3 合成双只读 abort 证据；不宣称 iPad 根因已修复。
- iPad 原生仅完成：WDA 用 clean IPA 重装、cb565 候选安装并读回、恢复备份 `518072d82f3bcd520e16d0a1f42ce6ed` 创建。
- Undo1 库当前是成功恢复后的状态，不是第一次 Restore 前；为避免把它当复现，未执行 `Restore locally`。
- 解除布局门禁时确认“Work saved on this device”写入了测试库共享 scope op `2d61f821ef3a2d7e2c0ce1e23e583d13`（parent `56eacbfb...`，shared 9→10）；只影响隔离测试库，未碰日常库/云端，该 op 未回退。
- 原生页仍停在“Range and layout decision saved”预览，未再点；后续不要在该库重试首次 Restore。若必须补原生证明，另建 pre-restore Undo2 案例。
- Stage B 已作为 `9b6d3aa` 本地提交；P2 已作为当前 HEAD 本地提交；均未 push。

### 2026-12-06 P2 方案 A：同步开启时直接共享

- 用户选择 A：同步开启时，用户主动保存范围设置（包括空→非空）直接作为普通 scope edit 发布，不落本机草稿；恢复/导入/外部数据仍需审阅，同步关闭仍只保存本机。
- 实现：`scopeBridge.saveSettings` 在同步已授权、传输可写、lifecycle ready 且无 rotation/pending 时允许空图直接发布；空图以已接受快照为布局基线，避免覆盖手工布局；同步关闭、只读、rotation 或已有本机草稿仍不静默发布。
- 合成证据：`scripts/sync_scope_empty_restore_browser_check.py`，初始 accepted 1、全隐藏 accepted 2、移除规则后 accepted 3、`localDraft=false`、无 layoutDraft/attention、A/B 图恢复且分组基线不变。
- 构建 `48c9100fa064eb1c14c03c1d2b91451868f2bd61411c7e8b3e40855cc3da2beb`；`scripts/test.mjs` 69 项与桌面/移动 scope 检查通过。
- 已提交本地 P2 checkpoint（当前 HEAD），未 push；未做 iPad/P2 原生复核，不宣称体验验收通过。

## 已验证结果与未关闭问题

五主题最小主线见 [结果](FIVE_GROUP_TEST_RESULT_2026-12-06.md)，不代表所有 SC 子项、原生组合或整体体验已通过。

- SC-16：范围新决定引起图谱重建时保留审阅所有者（含等待 preview 的所有者），旧选择失效、刷新无默认选择，真正关闭/卸载清理；独立 iPad 修复及重开限定技术通过。
- Undo：原生拖动/Undo/Redo，跨范围后旧 Undo/Redo 禁用；旧范围成套几何可恢复为本机草稿，冷重开保持。首次恢复出现过只读 IDB 中止；重开后功能恢复不证明根因已修复。
- Legacy：缺新标记的旧配置未被误判全新。发现并修复冷重开误投影底层空凭据导致旧视图几何清空；新 Legacy2 库首次/重开报告通过，旧 v2 只读接收兼容回归通过。
- Empty：1目录/2笔记/6标题的9成员结构核对，marker-only标题跳过；原生影响摘要−1目录/−2笔记/−6标题正确，合法全隐藏决定被接受。移除规则恢复图谱后曾进入本机范围草稿；用户已选方案 A，合成修复为直接共享第 3 条，原生/iPad 尚未复核。
- PC：真实 Obsidian1.15.1 设置浮窗，原生输入开/关同步前后 scrollTop 均约555.01355；实际授权状态核对。CDP仅作只读测量。

继续工作前优先读取两项开放任务：`TEST-UNDO1-IDB-ABORT`（P1，底层原因未知，原生复核按用户决定 A 停止）；`TEST-EMPTY1-RESTORE-DRAFT`（P2，方案 A 已实现并通过合成验证，原生/iPad 与体验验收未做）。SC-25编辑期间接收、SC-30旧源变化、失效规则与关闭/去重仍有未补全原生组合。真实云端特殊时序、原iPad偶发来源异常等边界保留。

## 候选和验证边界

当前冻结 main SHA-256：`cafe94dd7ded7e562e17c6f94ff98bc9d5f3dea45f4542abb793077b05a4ae69`；manifest：`93cb01da941b287b06b77c3a6b10a007fe161b4b1a969d45d9879e5a8347c5dd`；styles：`e75647c5f7877ab7d6bfede3036578c3e54e76beb15a5f1ba9253026e67a19de`。P2 方案 A 的未提交构建为 `48c9100fa064eb1c14c03c1d2b91451868f2bd61411c7e8b3e40855cc3da2beb`，不是新的冻结候选。57模块/入口摘要、完整 `npm run check`（69个合成脚本）、生产冷重开/v2回归、工作区门禁和 diff/公开泄漏守卫通过，实际命令与日志索引见私有交接。本次暂停交接不新跑产品或设备场景。

实际原生证据：SC-16/Undo/PC使用7b6142c9，Legacy2使用a8fae392，Empty使用cafe94dd。a8fae392→cafe94dd仅归一入口CRLF为LF及构建来源元数据，比较记录证实其余代码一致；不把旧字节原生验证冒充最新字节重验。旧候选均保留。

## 人机协同与现场保护

agent负责合成输入、独立oracle、冻结/读回候选、机械操作、报告核对和记录；用户辅助仅本机建库、启用插件、被遮挡时的设置/审阅动作及Diagnostics导出。需要人工时给出准确库名、单步/少量步骤、预期现象和停止条件，不把机械导出等同体验验收。

UI每次动作前核对Obsidian前台、精确测试库、marker、三资产摘要、冻结输入和当前控件；先保存单次动作意图，守卫失败零写入停止，保留失败记录，不删ledger重跑。设置/弹窗遮挡身份时请用户辅助，不降低通用动作守卫。只读报告抓取可凭精确库路径、marker和摘要核对。原生PC操作使用已观察的独立测试窗口；CDP的只读量取不替代原生输入。下次必须重新确认USB、解锁/前台、服务端口/PID、签名和工具可用性；不能沿用旧活动句柄。

原失败和修复库、WORK1待审、Undo与Empty的本机草稿/红色提示全部保留。rw1已passed，不resume、不重装、不重跑。全局iPad配置仍可能指旧包，不直接调用旧普通runner；按case计划显式摘要执行。不得读Utilities/API Key.md、操作日常库或新增远端传输。Stage B 已按用户明确授权本地提交 `9b6d3aa`，P2 已作为当前 HEAD 本地提交；均未 push，不推定正式 Release 或社区发布授权。

## Git与目录建议

用户截图显示旧 `codex/mobile-support` 参考树，215项状态并非当前活动树。活动树接手盘点为172个逐文件Git状态项、暂存区为空，交接文件写入后数量会变；以私有清单为准。旧参考树根目录184个数字名普通文件中183个为空，另一个非空；数字项已被旧.gitignore规则忽略，活动树没有这些数字项。文件来源尚未证明，不猜测具体生成工具。

建议先保全活动树的未提交增量和重要证据，审阅完整依赖闭包后建立本地开发检查点，再按需要推送明确的开发分支。不要在旧参考树“全部提交”，不要`git add .`混入私有现场，也不要为清爽而移动/删除已登记工作树、profile、库或ignored材料。数字空文件可在单独整理时先归档核对，再移走；本次只盘点，未清理。

同一电脑的新聊天可直接接续原活动树，不必先push再pull；新克隆只有已推送源码，不能恢复未提交文件、ignored报告、身份/IndexedDB、iPad库或本机自动化环境。异机迁移应把源码版本与私有环境迁移分开规划，不能复制身份启动第二个活跃实例。本地 checkpoint 已执行（`9525ca71`，未推送）；后续 commit/push 仍需单独授权。

私有交接中的恢复校验只覆盖活动源码状态及选定的冻结候选/报告/辅助脚本，不是整机、全部ignored目录或设备状态备份；原环境保持原位。
