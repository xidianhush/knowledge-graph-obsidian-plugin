# 布局同步冲突体验优化：交接给下一位 coding agent

日期：2026-12-01（Asia/Shanghai）。状态：需求与现状交接完成；下一步为 Plan mode 形成方案，由用户判断；尚未实施冲突体验改动。

## 1. 本次任务和最新授权

用户希望重新优化布局冲突的提醒、发现入口、预览选择和后续引导，同时重新组织同步设置面板。现有冲突解决能力难以自行发现，Advanced & recovery 中按钮过多。用户希望下一位 agent 先使用 Plan mode 写计划，并复用 verified-development-delivery 技能。可以质疑需求或提出更好的方案，但需区分证据、建议和已经决定的事项。

本次已授权的是交接和下一步方案规划。未批准任何具体新设计或实施计划，也未授权本轮发布、推送、日常库升级、清理测试环境或重置设备身份。

2026-11-24 的“只补少量提示文字”是原轮次范围；2026-12-01 用户明确提出重新设计本流程和同步设置面板，该旧范围不能阻止新方案讨论。保留一键连接的低操作成本和现有数据保护目标；普通区旧布局是参考基线，不是本次所有 UI 形式均不可调整。同步协议、自动合并规则和身份存储没有被要求重写。

TODO.md 是当前双方执行清单；此文件只是交接快照，后来决定优先。开始前读 AGENTS.md、TODO.md、README.md、docs/WORKSPACE.md；更新时按任务 ID 局部改动，保留用户新反馈。

## 2. 用户反馈与证据分层

- 用户正常使用 1.0.1 尚未发现布局冲突，PC/iPad 同步体验良好。本次是为了异常情况下让普通用户能够自助恢复，不是用户新报的数据丢失事故。
- 用户截图展示 Advanced & recovery 中密集的连接、检查、冲突、草稿、外部设置、诊断与恢复入口，足以支持“难找、难判断该点哪个”的体验反馈。截图本身显示没有待发布布局，不能当作当时存在并发冲突的证据。
- 2026-12-01 使用生产统一宿主的 Node 纯内存双端样本已确认普通区提示遗漏。证据在忽略目录 .local/evidence/sync-conflict-20261201/probe.json；本机精确路径、截图副本、摘要和工作树清单见 .local/handoff-layout-conflict-20261201/START_HERE.md。
- 本轮隔离样本不是真实 Obsidian 窗口、iPad 操作或坚果云传输验收。旧测试指南中的 A4/A5 候选命令并非当前正式入口，不应直接让用户照旧命令操作。

## 3. 已核实的实现现状

### 并发规则和已有解决能力

冲突按同一布局组内互不包含的因果分支识别，不用设备时间戳选“最后一个”。两端在收到对方修改前各自保存同组布局，再交换记录，是典型复现；组通常对应同一父圆内的一组子圆，因此拖不同兄弟元素也可能竞争。独立组在兼容条件满足时可以合并；前一修改已接收后再改通常形成顺序历史。

接收会检查依赖、格式、内容和图谱兼容性。发生竞争时停止应用不确定的共享结果，保留已接受的本机布局和双方原始记录，进入明确选择。已有原生冲突弹窗提供布局预览，选中后“确认并保存决定”；取消不写入或改变当前图谱。确认新增解决记录，保留原修改；外部同步工具传输解决记录后，另一端再验证接收。

多个冲突范围可以枚举完整组合，不是只能解决单范围；当前最多 8 项选择，并受其他预算/兼容门禁约束。不要根据宿主里遗留的 multiple-shared-conflicts 提示文字倒推能力。超限应保留现场并提示诊断/恢复，不裁剪为看似完整的选择。

### 本轮已证实的提示遗漏

隔离样本：同一空共享基线；PC 样本保存 left，iPad 样本保存 right；互换共享记录后，两端 receive 均返回 held/shared-candidate-blocked。

- 高级区 deriveSyncStatus 显示 conflict；previewConflict 给出 2 个选择。
- 普通区 easySyncState 为 active/written，describeEasySync 显示 written + check，没有 conflict + conflict。
- easyActiveReason 只检查 pending、layoutDraft、队列的上一次 accepted 等，没有反映本次接收竞争；普通区尚可能沿用成功发布状态。
- 取消审阅后记录原样；重新确认增加第 3 条记录，原 2 条保留，另一端接收后布局一致。

因此需要同时考虑状态来源/优先级与 UI 可发现性，仅把已有按钮换个位置可能仍显示不出真正的冲突。反之不能把所有 shared-candidate-blocked 都直接判为“可选两份布局”：该结果也可能来自依赖未齐或其他阻塞，需要核实真实分类，区别损坏、隔离和暂未到齐。

现有普通区已定义“布局冲突需要你来决定。”及“处理冲突”文案和调用同一预览窗口的路径；能力部分存在，不能把整个流程当作从零实现。当前可靠人工入口为插件设置 → 布局同步 → 高级与恢复 → 审阅布局冲突。

## 4. 方案阶段需要回答的问题（不是已批准设计）

建议比较少量有实质差别的方案，再给出推荐及取舍：

1. 冲突如何及时被看见：设置页状态之外，是否需要图谱内持续但不打断手势的提示？如何避免每次文件事件反复弹窗或多处状态矛盾？如何让用户直达同一审阅能力？
2. 用户在预览中如何识别修改：显示受影响组、清楚区分候选和当前布局；不要把“本机”误写成必然正确或最新。多范围组合和不兼容选项如何解释？
3. 流程如何讲清：冲突待选择 → 审阅/取消 → 明确确认 → 本机决定已保存 → 等待外部传输。没有对端确认机制时，不得承诺“所有设备已同步”。
4. 同步设置如何减负：按当前状态提供适当操作，按用户目的组织高级/恢复能力，避免一屏呈现大量不适用按钮；保留现有完整备份、历史恢复、诊断导出和旧版兼容能力。
5. 如何覆盖退出设置、重开、审阅期间新修改到达、已确认但尚待发布、继续编辑和关闭同步等状态。明确每种状态保留什么、允许什么及下一步。
6. 清晰区分普通并发冲突、首次加入布局不同、关闭同步期间草稿、待依赖、损坏/同 ID 不同正文、外部配置变化。不要给所有情况同一个“选本机或远端”按钮。

首要建议是补齐真实冲突状态的呈现，并将解决动作放到用户当前流程中；是否采用画布提示、分步骤窗口、设置分组等具体形式留给方案比较和用户选择。不建议为了简化界面直接删除恢复能力，也不建议先扩大成同步协议全面重写。

## 5. 需要保留的既有工作与契约

- 正式版本 1.0.1 已发布，解决 Undo/Redo 被本机同步等价回显清空；已发布 tag 固定 0c5540a9669d2fa7ac44631f49eff34e7e8ff734。发布记录见 RELEASE_PREP_1.0.1.md。提交、Release、社区目录状态分别判断。
- 活动 HEAD 为 8e3106de5780ff209c56f22ffa49835be8194f4f，分支 codex/baseline-convergence；精确工作树位置见本机 START_HERE。原项目根目录是旧参考 checkout，不能直接在其中续写本任务。
- iPad 点选优化是该 HEAD 上尚未提交的修改，已获用户四项限定人工验收：单击白边/连线快，双击聚焦保留且详情延后，滑动顺畅，长按预览正常。生产修改仅 src/core/renderer.js；保留 400ms 双击判定、延后详情和取消后恢复一致性。详见 IPAD_TAP_FEEDBACK_RESULT_2026-12-01.md，不能只从 main/tag 新建树而遗漏这些改动。
- 点选候选仍标记 1.0.1，但不是新的正式 Release。候选 main.js SHA-256 为 3e9d2a645be0844f1ee9d147123b2090b1c4d8398d64696aab5ea9ec04e9ea9c；包、测试与人工验收依据均在本机索引中，不凭版本号判断安装字节。
- 保留普通一键连接、默认共享 ID/bootstrap、自动发布与接收、关闭同步保留本机工作，以及原始修改保留、审阅新鲜度检查、确认记录、核验发布和恢复门禁。用户负责体验验收，agent 负责技术证据。
- 不读取 Utilities/API Key.md；不修改日常库笔记；私有截图、profile、配置、库包和证据不进入公开交付。Android 仍属后续独立安排。

## 6. 代码与资料导航

按生产入口读，避免把历史实验实现当作当前路径：

- src/sync/obsidian-unified-entry.js：生产宿主装配、接收器和文件事件唤醒。
- src/sync/obsidian-unified-host.mjs：easyActiveReason / easySyncState、receive、previewConflict、confirmConflict、审阅 token 和发布编排。
- src/sync/obsidian-easy-settings.mjs：describeEasySync、普通状态/主要动作、conflictReview 以及高级区装配。
- src/sync/obsidian-sync-settings.mjs：deriveSyncStatus、高级动作与诊断；现有审阅能力在此可靠可达。
- src/sync/obsidian-conflict-review.mjs：原生预览与确认窗口，共用布局预览组件。
- src/sync/conflict-resolution-prototype.mjs、causal-prototype.mjs、layout-prototype.mjs、persistence-prototype.mjs：并发识别、完整组合、持久化、审阅与核验发布。文件名带 prototype 不代表未进入生产。
- src/i18n.sync.js、src/i18n.receive.js：中英文状态、动作、解释文案。
- scripts/sync_easy_setup_check.mjs、sync_conflict_resolution_check.mjs、sync_unified_competition_check.mjs、sync_unified_g4_check.mjs、sync_easy_setup_disk_check.mjs、sync_easy_settings_sketch_check.py：优先复用的测试与夹具，需确认各自范围。
- scripts/sync-easy-settings-sketch-fixture.mjs 的 conflict 场景构造的是同 ID 不同正文的碰撞，不是本轮普通并发分支；不能据其截图/测试通过就声称普通冲突已被覆盖。
- docs/SYNC_GUIDE.md：当前说明；docs/SYNC_A5_RESOLUTION_GUIDE.md：历史人工试验语义参考，命令入口已过时。
- docs/WORKSPACE.md、BASELINE.json、WORKSPACE_BASELINE_RESULT.md：工作树和能力基线；不因旧 published 字段/文档段落覆盖本次当前版本事实。

## 7. 交给下一位 agent 的验证要求

Plan mode 中先安排能证明旧状态遗漏的回归，然后按最终改动选择测试；本文件不替代正式实施计划。

- 独立内存样本：普通同组并发被明确识别；同组不同兄弟、顺序编辑、独立组修改；损坏/依赖未到齐不得误判为可普通选择的冲突。
- 状态和 UI：简洁区真实冲突提示/直达入口；高级区组织和普通区一致；取消保留、确认后本机/传输状态准确、审阅变更阻止过期确认、关闭重开和已确认待发布。
- 保护：多范围组合和预算上限、原记录完整保留、无重复解决记录、兼容性与身份门禁，复用已有协议/恢复测试，不用删操作文件制造“恢复”。
- 若改变 DOM/设置或图谱 UI：浏览器与原生 PC/iPad 定向验收，中英文和窄屏、触摸可点；现有点选/双击/长按/平移/缩放和 Undo/Redo 按影响范围回归。
- 真机复现：先用两端独立测试库同步到同一基线，保持插件布局同步开启，仅暂停外部传输；分别把同一圆拖向相反位置并保存，再交换 Knowledge Map Sync，先取消后在一端确认，传给另一端，最后检查重开。操作实际测试环境前核对当前授权、原库/profile 配对和身份；不复制已使用身份到两台设备。
- 新方案须给出各阶段验证证据和未测项；未跑不记新通过，不能替用户通过体验验收，不自动升级日常库或发布。

本轮只是交接：已有冲突隔离验证证据保留；本轮不新增功能，不将旧 iPad 验收延伸为冲突体验验收。交接生成后的检查结果另记录在本机 START_HERE / verification.json。

## 8. 开工顺序

1. 从本机 START_HERE 找到活动工作树，读取本文件及当前 TODO 等，核对 HEAD、dirty 文件和私有证据；原地保留原有候选，不 reset/clean。
2. 实际读取 verified-development-delivery/SKILL.md 和其中 workspace-archive.md；技能路径、摘要写在本机 START_HERE。进入设计/计划时使用适用的 brainstorming / writing-plans 技能；此交接不是用户已批准的设计。
3. 先运行 npm run workspace:check，再在 Plan mode 提交现状、少量候选方案、推荐流程、状态/边界、改动范围、回归和验收计划。只对真正影响决策的未决产品问题提问，已知上下文不重复问。
4. 本轮规划期间不写实现；待用户评审计划后按其后续指示推进。继续维护 TODO，版本号与发布范围另定。
