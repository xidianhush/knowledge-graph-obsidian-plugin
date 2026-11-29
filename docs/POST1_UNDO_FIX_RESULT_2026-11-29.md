# POST1-UNDO：自动保存后无法撤销

日期：2026-11-29（Asia/Shanghai）。状态：技术回归、PC 原生短验及本轮 iPad 用户验收通过；按已报告 Undo/Redo 场景关闭。

## 实际与预期

用户在 1.0.0 的调整布局模式拖动文件夹，位置改变并保留，随后点击 Undo 无可见效果；布局同步开启，期间未重建、未退出再进入调整模式。用户报告 PC/iPad 表现相同，Redo 尚未测试。期望 Undo 恢复拖动前的位置，Redo 恢复被撤销的调整。优先级 P1 为技术建议。

未读取用户笔记、配置或操作日常库；截图原件未加入仓库。

## 基线、定位与修复

复用既有活动隔离工作树，分支 `codex/baseline-convergence`；开始提交 `f8215b7d91ecc90c83fadfd033272197a255a5fa`，开始前 Git 状态干净，`npm run workspace:check` 通过。未将旧工作树的 0.0.16 当开发基线。

基础 store 保存和真实 HUD 拖动测试最初通过；加入真实统一同步宿主的自动发布与接收器回显后，`canUndo` 从 true 变成 false，稳定复现误清历史。同步 JSON 编码会排序对象字段；`reserveExternal.apply` 对 `layoutCanonical` 的比较使用 JSON 文本，同内容、不同字段顺序被当成新布局，触发清空 Undo/Redo。

生产改动仅在 `src/core/layout-state.js`：外部应用时以递归精确内容比较代替 JSON 文本比较，对象字段顺序不影响等价；数组顺序、身份和坐标仍参与比较。不改变保存、同步传输、授权/恢复或渲染交互。真正的新外部布局继续清空本地历史，结构变化与插件重载清历史的原契约保持。

## 本轮验证

- RED：新增 `scripts/layout_state_check.mjs` 回显检查在修复前失败，错误为同布局回显返回 true（期望 false）。
- RED：新增 `scripts/sync_unified_host_check.mjs` 联合路径在修复前失败，错误为 `receiving our own saved layout must preserve Undo`，实际 false，期望 true。
- GREEN：修复后状态脚本 23 项通过，包含排序字段/不同 revision 回显保留 Undo、撤销后回显保留 Redo、真正外部坐标变化清历史；统一宿主脚本 19 项通过，包含未加入/已加入的保存与 Undo/Redo，以及真实接收器回显。
- `python scripts/layout_undo_browser_check.py`：headless Chrome 使用生产 HUD、pipeline、renderer 和 store，合成文件夹真实鼠标拖动、保存、排序回显、按钮 Undo/Redo 坐标恢复及无浏览器错误检查通过。不是原生 Obsidian 或真实跨端测试。
- `npm run check`：退出 0；含配置范围内 lint/format/typecheck、构建和 46 个合成检查脚本、发布完整性负例、输入边界/有限防漏检查及固定能力基线。静态覆盖范围仍以开发指南为准，不称全仓静态审计。

- `npm run test:clean`：退出 0；无 `.git`、私有状态或 node_modules 的隔离源码导出完成构建和 46 个合成检查脚本，运行文件与当前构建一致。
- 独立静态复核：无阻断发现；未独立重跑测试。最终 `git diff --check` 与新增文档后的有限公开防漏检查通过。

本地浏览器报告、截图及完整检查日志位于 `.local/evidence/post1-undo/`。状态/联合宿主脚本各自输出本地既有证据目录；脚本与上述断言可复跑。新增浏览器脚本依赖本机 Python Playwright 和 Chrome，不加入默认无浏览器测试链。

## 候选与验收

本地候选保留 1.0.0 的版本标记，不代表新的正式发布；以运行文件摘要区分。候选目录 `.local/candidates/post1-undo/`，仅三运行文件及 `SHA256SUMS`，不含设置、共享布局或身份。

候选 `main.js` SHA-256：`6b117c07b25625ff2acb92182eba08d01a80458633f70306a82541f1683d12d4`；三文件均与 dist 逐字节回读一致。

建议先在独立合成库按以下步骤验收：

1. 装入同一候选的 `main.js`、`manifest.json`、`styles.css`，重新加载插件；确认来源，不能仅看版本号。
2. 同步关闭时进入调整模式，拖动文件夹后点 Undo，确认整组位置恢复；点 Redo，确认拖动位置恢复。
3. 在已有独立测试同步环境开启同步，等待本机发布/回显完成，再执行相同流程；无需重建或退出调整模式。
4. 条件允许时在 PC/iPad 分别短验，并确认撤销/重做后的布局能正常同步且重开保留；不要将已有设备身份克隆到同时运行的两份环境。

## PC 原生独立库续验（2026-11-29）

用户要求开始独立库复验后，复用原有 Windows 合成库及其原 profile，没有复制已用设备身份。进程检查确认原实例停止后，备份原三运行文件，仅替换本轮候选；安装/重开后逐文件摘要与已测候选一致。原生窗口确认为该独立库，Obsidian 1.15.1，同步 ready，开始时保留 9 条已接受操作。

通过 computer-use 技能在真实窗口执行鼠标拖动和工具栏点击，只读 CDP 记录位置/状态（没有注入鼠标事件或整页 reload）：

- 标题：拖动保存 → 等本机自动发布/回显 → Undo → 再等回显 → Redo。
- 笔记整组：用“选父级”和手柄拖动，重复保存/回显后的 Undo、Redo。
- 文件夹整组：再选父级拖动，重复保存/回显后的 Undo、Redo。

三组均确认实际位置改变；Undo 后全部 9 个节点回到各自操作前位置，Redo 回到拖动后位置，世界坐标误差小于 `1e-7`。每次在同步接受数增加后继续检查，撤销/重做按钮保持可用；接受操作由 9 增至 18，原 9 条 ID 保留，无待处理草稿或 pending。

正常 Alt+F4 退出并确认本实例进程停止，使用同一 profile 冷重开；18 条接受操作、最终保存组和全部节点坐标保持。重开后的 Undo/Redo 会话历史按原契约清空，不将它认作回归。最终原生窗口已重新打开，供用户继续体验。

原有 14 份合成笔记/说明/共享文件摘要保持；长路径共享文件已通过 Windows 扩展路径完整核对。初次普通路径只枚举到 3 文件，因此在任何拖动测试前补齐为 14 项，不把不完整清册当全量保护证据。profile、身份及同步账号配置未由 Codex 重置或复制；新增 9 条布局操作属于本轮测试正常写入。

本地证据：`.local/evidence/post1-undo/native/installation.json`、`observations.jsonl`、`native-before.json`、`native-final-before-close.json`、`native-reopened.json`、`native-verification.json` 及原三文件备份。证据含本机路径，仅留忽略目录。没有将这些状态日志/截图加入公共交付包。

新增 iPad 独立库更新 ZIP：`.local/candidates/Knowledge-Map-Undo-Fix-20261129-runtime.zip`，仅三运行文件与 `SHA256SUMS`；CRC、文件清单及逐项字节核对通过。iPad 应仅替换原独立测试库的这三文件，保留该端自己的 data.json、profile 和私有同步状态；重载后同步开启，拖动文件夹、等待保存/回显、Undo、Redo，再重开确认最终布局。

本轮 PC 原生技术短验通过；用户 PC/iPad 体验验收及真实第三方传输结果仍待回报，未将本机自动发布等同于跨设备成功。没有日常库升级、Git 提交/推送或正式发布。本轮后续仅更新测试证据和文档，生产源码/候选摘要未变，未重复运行上一阶段已通过的完整工程检查。


## iPad 用户验收与回传包核对（2026-11-29）

用户明确报告：拖动元素后立即保存，Undo 恢复拖动前位置，Redo 恢复拖动后的布局，并明确表示“本轮验证，我觉得人工验证算是通过的”。三张用户截图分别对应上述场景；截图3退出调整且缩放状态不同，不能用屏幕绝对坐标直接比较。随后用户确认打包前又做过其他操作，最终包状态不必对应截图3。按用户明确判断登记该限定场景的体验验收通过。

定向检查用户回传 ZIP（原包、截图及报告只留本地忽略证据目录）：

- 只解码知识图谱插件三运行文件、共享 attempts 操作和两份 Synthetic 合成笔记；其他插件账号配置、profile 与私有账本未解析。原 ZIP 另作不透明保全，未整体展开或安装。
- main.js、manifest.json、styles.css 的长度、SHA-256 与本轮候选及 PC 已装三文件逐字节一致；读取选定 ZIP 条目时 CRC 检查通过。不是对全部 ZIP 条目进行内容/CRC 审计。
- 生产共享历史读取器核对 23 条操作：文件名/正文摘要、规范编码、格式、依赖和事务投影通过；无 blockers、quarantined、issues、pending 或 conflicts。
- 以回传包两份合成笔记构建独立图谱；全部 23 个历史前缀与最终布局均几何/身份兼容。历史中存在多次回到先前布局的记录；操作格式本身不标注“Undo/Redo”，不凭重复状态替用户判定按钮动作。
- 初次核对曾误设“包的最后三条必须是截图里的拖动/撤销/重做”，其中重做相等断言失败；这是核对脚本的序列假设，不是已确认的插件失败。该初次输出保留在会话记录；后按完整历史检查，并由用户明确解释截图后另有操作，差异已消除。不回填为最初断言通过。
- 回传历史包含 PC 本轮技术试验前双方共有的 9 条记录，不等同已取得本轮 PC 9→18 新操作在 iPad 接收的证据；本轮没有以这些包检查替代真实双向传输与打开视图刷新测试。

私有证据位于 `.local/evidence/post1-undo/ipad-return/`：original-return.zip、user-step-1/2/3.jpg、return-report.json、selected-input.json、verify-layout.mjs、layout-verification.json 与 final-layout.json。原件来源路径及摘要只在私有报告保留，不加入公开交付。

POST1-UNDO 按本次用户报告的故障场景关闭。PC 原生技术短验、本轮 iPad 人工验收、回传包静态验证分别记录；不扩大为 iPad 冷重开、全部平台或新一轮真实第三方双向传输通过。日常库未升级，候选未发布；本阶段仅检查回传证据并维护文档，没有新源码改动，也未将上一阶段工程门禁写成再次执行。
