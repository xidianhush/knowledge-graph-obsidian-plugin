# 共享建图范围与低打扰交互 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 开启布局同步后默认共享建图范围，保留布局冲突/恢复，补齐可关闭弹窗、保存前影响摘要与同一问题提醒去重，最终交付一个综合测试候选。

**Architecture:** 为共享范围和带范围依赖的布局记录建立版本化 scoped-v1 历史，以独立状态机协调范围、隔离建图及布局接受；复用现有 schema3 几何校验和同范围下的布局组冲突算法，不向旧协议混写新字段。先用纯状态及持久化故障注入证明依赖、首次竞争、旧端新增检测，再接生产宿主与 UI。每个任务保持可以独立验证，最后整合门禁统一打包。

**Tech Stack:** 现有 JavaScript / ESM、Obsidian API、Node.js 合成测试、现有 IndexedDB 私有存储与 Web Locks、Python 浏览器检查脚本；不增加运行时依赖。

**Spec:** [2026-12-02-shared-scope-low-interruption-design.md](../specs/2026-12-02-shared-scope-low-interruption-design.md)，用户于 2026-12-02 批准并补充新端自动采用规则。

**Revision:** 2026-12-02 第二轮场景审计修订；[40 项场景与验收索引](2026-12-02-shared-scope-scenarios.md)是本计划要求的一部分；实施与实际技术门禁、逐项未测范围见[结果](../../SHARED_SCOPE_UX_RESULT_2026-12-02.md)。

本轮状态：实现、自动化技术验证及冻结候选已完成；以下未勾选 SC 行仍代表完整场景组合/真机验收未完成，不能据技术通过代用户验收。执行决定见私有 progress.md 及[公开结果](../../SHARED_SCOPE_UX_RESULT_2026-12-02.md)。

## Global Constraints
- 开启布局同步后默认同步一份共享建图范围，无额外范围同步开关。
- 全新且没有本机修改的第二台设备，自动采用已有唯一完整且兼容的共享范围与布局；即使本机初始全部 include 不同，也不额外要求选范围赢家。
- 空共享目录不证明远端空，无超时自动认定；bootstrap 来源与真实用户工作必须区分。
- 范围一致只解决一类不兼容；笔记内容、标题结构、并发布局仍可能有差异，保留冲突提示及布局选择。
- 保留已验收点选、Undo/Redo、一键连接、同步与完整恢复能力。
- 范围决定与布局决定不得独立拼接。
- 新范围准备/校验未完成时维持最后已接受视图和本机工作，显示等待原因；不得把等待当作需要发布新的结构修复。
- 只覆盖插件自有窗口；关闭不代表解决冲突，关闭偏好属于本机。
- 仅共享规则，不复制正文/附件，不复制整个 data.json，不共享设备身份/许可/凭据/主题/语言/视角。
- 在既有隔离活动树 codex/baseline-convergence 执行；开始时 workspace:check、记录已有未提交差异及保护摘要。参考目录不编辑。
- 不读取 Utilities/API Key.md，不操作日常库，不推送/正式发布；不自动提交既有未提交工作。任务检查点使用局部 diff 和私有证据，最终 commit 另按授权处理。
- 原综合候选保持可追溯；新通过记录只对应本轮实际执行的命令。技术通过后标待用户验收。
- 禁止把同版本测试条件当成旧端检测能力，也不承诺旧客户端主动停写。
- 用户已批准原生顺序实施；当前实现及统一候选完成，设备/体验验收仍待用户。

## Review Focus
- PC 改范围与 iPad 拖旧范围并发：两份工作保留，不拼出不兼容组合（任务 1、3、5）。
- 首次不同范围同时创建、旧记录晚到：不按到达/时钟胜出，迁移源变化暂停（任务 1、3）。
- 拖动中或有设置草稿时远端范围到达：不切视图、不发布结构修复循环（任务 3、5）。
- 新协议期间工作退回旧插件：完整归档；仅支持恢复迁移前兼容备份（任务 3、4）。
- 保存中叉叉/Esc 与后台失败、问题关闭后冷开：决定可恢复、没有重复提交或永久吞提醒（任务 7）。

---

## 文件结构与职责
- 新增 src/sync/scope-contract.mjs：共享字段白名单、规范化、兼容契约和范围身份。
- 新增 src/sync/scope-join-policy.mjs、graph-basis.mjs：本机工作来源/首次接入策略，以及不含正文的实际图谱依据。
- 新增 src/sync/scoped-wire.mjs、scoped-history.mjs：新命名空间记录验证/扫描、因果范围选择与按范围布局规划。
- 新增 src/sync/scoped-session.mjs、scoped-migration.mjs：同一私有事务内接受范围/布局、恢复、旧历史观察及迁移。
- 新增 src/sync/obsidian-scope-review.mjs、scope-impact.mjs、dialog-dismiss.mjs、notice-dedup.mjs：选择审阅、统计、关闭控制和本机提醒身份。
- 定点修改 src/sync/obsidian-unified-host.mjs、obsidian-unified-entry.js、connection-catalog.mjs、connection-registry.mjs、default-layout-bootstrap.mjs、obsidian-layout-receiver.mjs：新能力发现、授权与宿主协调。
- 定点修改 src/settings.js、src/adapters/vault-pipeline.js、src/sync/recovery-export.mjs、相关审阅/设置/提示模块、src/i18n.obsidian.js、src/i18n.sync.js、styles.css。
- 既有 layout-prototype.mjs / conflict-resolution-prototype.mjs 作为已验证几何和同范围组规划器复用；不借此次重写 renderer.js。
- 新脚本通过 scripts/test.mjs 注册；生产入口通过 scripts/bundle-sync-host.mjs 显式打包，不只验证测试入口。
- 以下文件名/接口为本计划工程决定。任务 1 的可行性门槛若失败，先修订协议方案与计划，不跳过门禁直接堆 UI。

### Task 1: 范围契约与协议可行性（生产接入前门槛）

**Files:** Create src/sync/scope-contract.mjs, scope-join-policy.mjs, graph-basis.mjs, scoped-wire.mjs, scoped-history.mjs; Test scripts/sync_scoped_contract_check.mjs, sync_scope_join_policy_check.mjs。
**Interfaces:**
- normalizeSharedScope(config) -> {version:1, include, exclude, exclude_notes, remap, exclude_rules?}；保留有意义的顺序、重复及缺省字段语义，不自动改写旧配置。
- createScopeContract(config) -> {scope, compatibility}；compatibility 固定解析语义版本与实际参与半径/组成员计算的 layout 参数。layout 参数仅作为兼容证据，差异时提示检查，不覆盖本机参数；配置主题/视角不纳入。
- classifyLocalScopeWork(evidence) -> {kind:'pristine'|'worked'|'unknown',reasons}；evidence 为安装绑定、版本化本机来源、用户范围/布局/恢复动作、草稿/pending/接受历史及私有状态健康性。缺字段不证明 pristine；浏览缩放与自动默认构图不算用户操作；用户保存后改回默认仍为 worked。
- decideScopeJoin({localWork,discovery,sharedPlan,localEquivalent:{scope,layout,noPending}}) -> {kind:'adopt'|'review'|'wait'|'initialize',reason}；只有唯一完整兼容 candidate 且 pristine 或明确没有不同工作被舍弃时 adopt。localEquivalent 的三个字段均为 boolean，必须范围与布局都相同且无待处理工作，不能仅同范围就忽略本机布局。discovery 只表示当前收到文件的核验扫描，不能表示外部远端已传完；存在冲突/多个来源/身份故障不任意选赢家。
- createGraphBasis({files,nodes,compatibility}) -> {version:1,files:[{path,structureHash}],geometryHash}；排序、UTF-8 规范序列化后哈希，只含有效建图相对路径、实际标题层级/身份及归一化半径结构；不含正文、时间戳、视口、设备名。路径保留大小写/Unicode，碰撞报错而不自动合并。
- compareGraphBasis(local,shared) -> {kind:'compatible'|'waiting'|'incompatible',missing,extra,reason}；能证明的依赖缺失才 waiting，其余不一概叫“笔记未到”。
- validateScopedRecord(record,{vault}) -> validatedRecord。
- planScopedHistory(records,{vault,createModelForScope}) -> {kind:'candidate'|'scope-review'|'layout-review'|'waiting'|'blocked', selectedScope, proposal, retained, reason}。

**协议决定：**
- 新目录 Knowledge Map Sync/scoped-v1/<vault>/ops；原 attempts-v1/v2 不改写。文件名沿用 id.hash.nonce.json 和有界 SHA256/完整内容校验。
- 通用外壳 {protocol:1,kind,vault,id,parents,...}；kind 为 scope 或 layout。scope 记录额外字段为 contract、checkpoint、graphBasis、intent、origin；intent 为 bootstrap/user/migration/resolution，origin 是 null 或带 transport、sourceFingerprint、records:[{id,hash}] 的迁移来源。layout 记录为 scopeRef、graphBasis、intent、operation；其 intent 为 user/structure/resolution，用于区分真实用户后代与自动结构协调。operation 是现有 protocol2/schema3 布局操作，内部 id 等于外壳 id。
- 外层 parents 表达完整因果并包含 scope 依赖；layout.operation.parents 只引用同一 scopeRef 的实际布局操作，不引用伪造布局根。scope.checkpoint 是经该范围模型验证的 schema3 初态，作为旧布局规划器的 baseline 参数传入；允许 groups/structures 全空。不得把空 checkpoint 包成 changes=[] 的旧操作，因为旧协议明确禁止空 changes。
- scopeRef 引用不可变 scope 记录 ID；父记录未到为 waiting，不按收到的“最新一个”猜范围。不把范围哈希当时间或远端文件已一致的证明。
- 先决定范围与实际 graphBasis；同 scopeRef 下将合法且结构兼容的布局操作交给现有组规划器。不同范围的布局保留为其他分支恢复材料；同范围也不能跳过文件/结构检查。
- bootstrap 只有在可验证的中性默认来源且没有用户动作/未闭合依赖时才可自动让位于迟到的已建立共享工作，不能仅看 intent 字符串或初始合同相等。已产生本机工作就转 review；原记录继续保留。接收已有历史不新增 user 范围操作。中性判断在每次完整有效历史扫描重新计算，不持久化为永久忽略分支；迟到的 user/resolution 后代重新激活该分支，按当前合同进入范围或布局审阅。来源不明的后代不得静默丢弃。
- 相同契约的并发范围可生成确定性归并记录，但只有兼容的布局合并/布局冲突选择完成后才能接受。保留所有原始记录，禁止简单丢弃某一分支或数组并集。
- 固定 recordBytes=2097152、totalBytes=33554432、operations=1024、parents=64，并检查 checkpoint/布局原有预算；预算超限暂停并显示原因。

- [x] 写失败测试 testScopeLocalFieldIsolation、testInitialScopeCompetition、testScopeLayoutCausalBinding、testSameScopeDisjointGroups、testConcurrentScopeAndOldDrag、testOutOfOrderScope、testUnknownVersionAndBounds。
  核心断言：assert.equal(differentUserAuthoredInitial.kind, 'scope-review')；assert.equal(missingDependency.kind, 'waiting')；两个有用户工作的不同初始范围 -> scope-review；本机 pristine 默认值差异则走 adopt 策略；旧范围布局不会进入新范围 candidate；同范围不相交组修改仍自动合并；有缺失依赖 -> waiting；本机字段不出现在合同。
- [x] 增加 join 策略失败测试：SC-01/02 自动采用且没有新范围操作；SC-03/04/05/10 保留工作不自动覆盖；SC-07 本地空/记录晚到；SC-09 中性种子首次竞争；SC-18/19/24 同合同不同实际文件及全空依据。断言 assert.equal(pristineDifferentDefault.kind,'adopt')，assert.equal(oldMissingMarker.kind,'review')，assert.equal(partialHistory.kind,'wait')。
- [x] 执行 node scripts/sync_scoped_contract_check.mjs 和 node scripts/sync_scope_join_policy_check.mjs，确认断言因未实现接口失败。
- [x] 实现上述三个模块；为所有范围候选使用独立 model，隔离校验不触碰当前画布。验证 config.layout 六项对兼容性的真实影响，其余参数逐项记录本机/共享/需检测分类；测试禁止本机主题差异阻断兼容。
- [x] 执行 node scripts/sync_scoped_contract_check.mjs 通过；执行现有 node scripts/sync_layout_check.mjs 和 node scripts/sync_conflict_ux_check.mjs 保留旧语义。
- [x] 协议测试另外覆盖 SC-11/14/17/22/30/36/37/38：第三端离线、相同范围不同布局、文件副本/同 ID 异内容、路径碰撞、来源部分缺失/新增、未知版本与预算。对固定合法历史做有界到达顺序置换及事件重放，断言无用户不同选择时最终结果相同。
- [x] 在私有证据记录协议与 join 策略可行性结果、源文件摘要与局部 diff；两个新脚本和旧门禁都通过才进入生产写路径。

### Task 2: 空标题解析基础修复与分支规则回归

**Files:** Modify src/pipeline/input.js:parseGraphNote；Test scripts/exclusion_rules_check.mjs。
**Interfaces:** parseGraphNote 既有输出保持；仅空标题标记边界调整，重复标题规则/guard 接口不改。
- [x] 增加 testMarkerOnlyHeadingIsEmpty：#、# 空白、# #、## ## 不创建命名为 # 的标题节点。testNonEmptyHashGoldenUnchanged：C#、带字面 # 的非空标题在修复前后解析结果/身份保持一致，不顺手改变旧解析器的其他尾井号语义。核心断言 assert.equal(markerOnly.headings.length, 0)，assert.deepEqual(nonEmptyAfter, nonEmptyBefore)；重复同名第二分支仅排除自身及子项；跨笔记同名不受影响；歧义 guard 暂停匹配。
- [x] 执行 npm run build 后 node scripts/exclusion_rules_check.mjs，确认新边界失败，旧金样仍可定位。
- [x] 限定修正空标题识别；空标题不生成节点，不引入新的 Setext/缩进标题语法。正文归属沿用当前跳过空标题的契约；已失效 # 目标规则保留并提示重新选择。
- [x] 重新构建并运行同一脚本、node scripts/pipeline_contract_check.mjs；旧非空图谱/几何金样保持，异步/同步一致。
- [x] 将 SCOPE-EMPTY-HEADING 标为技术完成待用户验收，仅记录实际新通过。

### Task 3: 持久化范围与布局接受、迁移和旧写入检测

**Files:** Create src/sync/scoped-session.mjs, scoped-migration.mjs; Modify connection-catalog.mjs, connection-registry.mjs, default-layout-bootstrap.mjs, indexeddb-store-prototype.mjs; Test scripts/sync_scoped_session_check.mjs, sync_scoped_disk_check.mjs。
**Interfaces:**
- createScopedSession({privateStore,history,legacyHistory,createModelForScope,checkpoint,getEpoch}) -> {open,preview,confirmScope,stageLayout,publish,receive,state,close}，均排队；state 包含 accepted、pending、retained、attention，不把未确认选择作为 accepted。
- planScopedMigration({legacyScan,localContract,localLayout}) -> {sourceFingerprint,proposal,reviewRequired}。
- sourceFingerprint 对旧规范有效记录的 id+内容 hash 排序后计算；重传相同物理副本不算新增。对比 origin.records：声明的旧记录尚未到齐为 waiting，额外新 ID/已知 ID 内容变化为 mixed-version 阻断，未知/截断内容单列损坏/未验证；都暂停写入但不能混称已检测到旧端新工作。
- 在私有日志维护 installation 绑定的 workProvenance:{version:1,scopeEdited,layoutEdited,restored,uncertain}。在有效用户动作及保存/发布前持久化，崩溃不丢来源；全新初始化与未知旧文档严格区分，外部 data.json 替换不能标为本机显式编辑。

- [x] 写失败测试覆盖每个 checkpoint 冷开：范围持久化前后、布局写入前后、接受凭据写入前后、本机配置更新前后、准备图谱前后。核心断言 assert.equal(reopened.pending.id, originalPending.id)，assert.deepEqual(reopened.accepted, lastFullyAccepted)；上次接受视图可用、草稿不丢、不半接受。
- [x] 写 testLegacyWriteAfterMigrationBlocksScopedPublish：迁移前后插入一个旧端有效操作，新端 receive/publish 均暂停且保留原记录；截断/未知文件不得当作没有新增。
- [x] 写首次空布局、同时不同范围、相同范围/不同布局、取消迁移无写、旧配置缺字段、关闭/重开同步、共享目录暂不可用测试，运行上述两个脚本确认 RED。
- [ ] SC-01 至 SC-11、SC-25 至 SC-30、SC-40 加持久化测试：来源标记在动作/提交边界崩溃后不回 pristine；重装/日志损坏不创建新身份掩盖工作；第三端离线和移动端挂起后重放；只读/配额/锁失败不记成功。已保存范围即使改回默认也不恢复全新资格。
- [x] 实现独立 scoped 私有日志与可恢复 commit intent；同一接受事实同时保存 contract+scopeRef+layout 指纹。view 更新只发生在接受后，崩溃重放只修复本机投影，不再次随意发布。
- [x] 迁移写入带旧历史 sourceFingerprint 的范围基线及检查点，保留完整旧历史和迁移前兼容备份；建立归档清单。扫描前后均重新核对，外部工具可竞态，不能宣称跨文件全局原子。
- [x] registry/catalog 增加 scoped-v1 识别和私有元数据升级，旧条目不丢失；沿用固定默认逻辑 ID、一次授权与 bootstrap，多个来源仍走选择，不新增第一台/第二台配置流程。
- [x] 迁移后每次唤醒/接收/发布对照旧历史 manifest；缺失是等待、额外/变更是兼容阻断，旧端不主动停写，新端持续待办而非自动合并来源。晚到记录补齐后可恢复，不能把部分扫描误判为新增工作。
- [x] 两个新脚本及 node scripts/sync_connection_catalog_check.mjs、node scripts/sync_bootstrap_check.mjs 通过，记录可行性门槛。此后才开始生产 UI 自动化。
- [x] 完成源/目标摘要与故障注入证据检查点；任何丢工作/误报成功为阻断项。

### Task 4: 新范围历史的完整恢复与回退材料

**Files:** Modify src/sync/recovery-export.mjs, historical-layout.mjs, historical-layout-review.mjs; Test scripts/sync_scoped_recovery_check.mjs。
**Interfaces:** 新增 exportScopedRecovery({session,legacySource,destination}) -> {manifest,verified}；恢复审阅返回 scopeRef+contract+snapshot，不只返回孤立坐标。
- [x] 写失败测试：未选范围分支的旧拖动可导出；pending/retained/原始记录全部在完整备份；新设备不继承安装身份或接受权限；混合/未知版本拒绝自动应用。核心断言 assert.ok(manifest.retained.includes(otherBranchId))，assert.equal(restored.installation, currentInstallation)。
- [x] 运行 node scripts/sync_scoped_recovery_check.mjs 确认 RED。
- [x] 实现版本化清单与逐字节验证，保留原备份格式读取能力。恢复到当前版本先验证范围与图谱兼容，恢复选择为显式决定。
- [x] 标注“回退旧版需恢复迁移前兼容备份”；新协议期间工作另完整归档，不能提示替换插件即可无损回退。
- [ ] SC-05/15/28/31/32 测试包含外部配置待审、其他范围 Undo/Redo 工作材料、先前 pending；恢复副本不得携带原安装许可。跨范围恢复通过显式审阅/重建，不能把旧快照直接套入当前模型。
- [x] 同一脚本通过，并运行 node scripts/sync_g6_check.mjs、node scripts/sync_g7_check.mjs、node scripts/sync_g8_check.mjs 中对应现有恢复门禁；不把脚本覆盖扩大为设备验收。

### Task 5: 生产宿主的范围—建图—布局协调

**Files:** Modify src/sync/obsidian-unified-host.mjs, obsidian-unified-entry.js, obsidian-layout-receiver.mjs, src/adapters/vault-pipeline.js, scripts/bundle-sync-host.mjs; Test scripts/sync_scoped_host_check.mjs。
**Interfaces:**
- buildScopedGraph({contract,signal,onProgress}) -> {payload,createModel}；使用显式 config，构图期间不改 plugin.pipelineSettings 或可见画布。
- host.previewScope() / host.confirmScope(token,choice) / host.scopeState()；token 绑定历史指纹、本机草稿、graph epoch。
- host.scopeJoinState() -> {localWork,decision,reason}，使用任务 1/3 来源判断；只有显式开启本机同步授权后运行自动 adopt，普通文件扫描不代用户授权。
- host.canReceive、graphReady、wakeStructure、resumePublication 共用 scope gate：scope-review、remote-dependency-wait、commit-intent、active gesture 阻止结构协调。另设 structure-evolution-ready：有已接受范围/graphBasis、可追溯实际文件事件、稳定扫描且依赖闭合/无草稿保护时，可继续原 prepareReconcile；仅 startup 缺文件或首次部分下载不能授权该路径。

- [x] 写真实生产宿主测试：旧范围拖动中收到新范围、设置草稿未保存、缺笔记/标题不符、范围与布局乱序到达、scope token 陈旧、多视图、关闭重开。核心断言 assert.equal(view.scopeRef, lastAccepted.scopeRef)，assert.equal(structuralPublishes.length, 0)；原工作保留、没有自唤醒循环。
- [x] 运行 node scripts/sync_scoped_host_check.mjs，确认 RED。
- [x] 接入 scoped-session，仅已授权布局同步进入共享路径；禁用同步仍本机保存。先隔离构图/校验，再提交接受和本机投影，最后切视图；epoch/历史变化重新准备。
- [x] 对暂未到齐与稳定不兼容提供具体 reason；无法从结构证明是笔记未到齐时使用中性检查提示，保持原布局冲突入口。
- [x] 对 SC-02/07/08/10/18/19/20/21/24/25/26/27/32/36/40 做宿主回归：默认新端自动采用；到达晚的 bootstrap 不覆盖既有工作；部分下载不发布结构修复；额外本机 Markdown 不被删除/静默隐藏；外部配置替换走原审阅；关闭再开启保护本机工作；多视图/前后台重新校验 epoch。
- [x] 同范围维持原 Undo/Redo，跨范围旧快照不得在新模型直接 Undo/Redo；保留旧分支恢复入口。更名/删除沿原协调规则，不能从一次缺失扫描推断删除；范围规则无匹配保留并提示，不擅自改写路径。
- [ ] SC-21/37 正向回归：已接受范围下新增/删除/更名笔记、改标题后，observed file delta 从旧 graphBasis 准备新模型，沿 prepareReconcile 生成带新 graphBasis 的结构记录；同一完整因果输入与同一新依据用确定性逻辑 ID 去重，另一端收齐后成功接受并收敛。断言最终节点/范围/布局一致，不只断言“未误发布”。有远端缺失依赖、首次部分下载或不确定本机工作时仍阻止。
- [ ] SC-07/10/11 三端乱序回归：中性 bootstrap 让位后再收到该种子的 user 布局/范围后代，重新进入适当审阅，原工作可恢复。相同最终完整历史的不同到达顺序得到相同待办/候选集合，不因曾接受另一分支而丢工作。
- [x] pipeline 层禁止路径过滤先于任何 cachedRead；图片/PDF 仍无独立节点，empty graph 不被重置成 include 全部。
- [x] 将新模块纳入生产 bundle；新脚本、node scripts/sync_unified_host_check.mjs、node scripts/sync_structural_convergence_check.mjs、node scripts/sync_structural_completion_check.mjs 通过。
- [x] 记录完整生产入口验证与保护摘要，源 renderer.js 本任务不改。

### Task 6: 范围选择与保存前影响摘要

**Files:** Create src/sync/obsidian-scope-review.mjs, scope-impact.mjs；Modify src/settings.js, src/i18n.obsidian.js, src/i18n.sync.js；Test scripts/scope_impact_check.mjs, scripts/sync_scope_settings_browser_check.py。
**Interfaces:**
- summarizeScopeImpact({currentNodes,nextNodes,issues}) -> {added:{folder,note,heading},hidden:{folder,note,heading},issues}，按节点 ID 集合差计数。
- createScopeImpactPreview({buildGraph,getEpoch}) -> {preview(draft,{signal}),cancel}；同一文件快照复用已解析数据，变化使结果失效，重计算可取消。
- openObsidianScopeReview({app,Modal,t,review,onConfirm,onCancel,onClosed}) -> modal；只允许展示已验证候选，不默认选赢家。

- [x] 写 testOverlappingExclusionsCountOnce、testWholeHeadingBranchCounts、testEmptyResultNotReset、testLocalEstimateNotRemoteClaim、testStalePreviewDiscarded。核心断言 assert.equal(overlap.hidden.note, 1)，assert.equal(empty.nextNodes.length, 0)；摘要不可立即计算时显示“正在计算/暂不可计算”，不显示猜测数字。
- [x] node scripts/scope_impact_check.mjs 确认 RED；浏览器测试固定合成文件、历史及保存动作。
- [x] 实现本机影响摘要及 scope-review 预览：明确规则差异、当前本机预计影响、先选范围再处理其兼容布局；另一分支保留可恢复提示。
- [x] 保持“搜索/选择仅草稿，保存并应用才生效”，并发范围不并集，取消无共享写入。计算在明确预览/防抖后触发，复用当前文件快照；新增实现不持续逐键全文扫描全库。
- [x] Node/浏览器脚本通过，验证明暗主题、iPad 窄屏、重复/失效规则、全空与父子重叠、未同步完时文案；补“布局同步包括建图范围”，不新增开关。
- [ ] SC-02 的 pristine 新端不打开范围选择；SC-03/04/10/14/15/16 显示必要的范围/布局审阅。SC-23 规则无匹配非阻断说明与歧义标题暂停分开；SC-39 的摘要/预览读文件仍先过滤禁止路径。
- [x] 更新 SCOPE-SYNC/SCOPE-IMPACT 的阶段证据，仍待统一设备验收。

### Task 7: 所有插件自有窗口关闭与提醒去重

**Files:** Create src/sync/dialog-dismiss.mjs, notice-dedup.mjs；Modify src/settings.js, obsidian-onboarding-review.mjs, obsidian-conflict-review.mjs, historical-layout-review.mjs, obsidian-easy-settings.mjs, obsidian-sync-settings.mjs, obsidian-sync-notice.mjs, sync-attention.mjs, styles.css, i18n files；Test scripts/dialog_dismiss_check.mjs, scripts/sync_dialog_browser_check.py。
**Interfaces:**
- createDialogDismiss({close,onCancel}) -> {requestClose,beginCommit,endCommit,markCommitted,state}；closeRequested 只排队一次，最终关闭回调一次，关闭不把已确认决定取消。
- createNoticeDedup({readLocal,writeLocal}) -> {shouldAutoOpen(problem),dismiss(problem),prune(activeKeys)}；problem={vault,kind,revision}，有界保留 64 个最近本机关闭键。活动待办从真实状态派生；去重容量满后将该连接标为 suppressAutomaticReopen，再淘汰旧关闭键，未知/被淘汰问题不能因此自动重弹。新问题仍持续可见且可主动打开，用户主动打开不受自动弹窗抑制影响；这份偏好仅本机保存。

- [x] 先用 rg 枚举生产 Modal、ConfirmModal、原生 confirm/alert、Notice 入口并列在结果文档；不将第三方或 Obsidian 自身窗口算入整改承诺。
- [x] 写失败测试：叉叉/取消/Esc 只取消未确认选择；保存中 requestClose 后失败/成功均最终可关闭；失败保留 pending；关闭后冷开同 revision 不再自动弹，新 revision 仍可提示。
- [x] Node 和浏览器脚本确认 RED；核心断言 assert.equal(closeCalls, 1)，assert.equal(dedup.shouldAutoOpen(sameRevision), false)，assert.equal(dedup.shouldAutoOpen(newRevision), true)；已有自带叉叉的 Modal 不重复添加第二个叉叉。
- [x] 统一关闭语义、可访问名称及至少 44x44 CSS px 触摸热区；保留原 completed 只“关闭预览”和“此时预览窗口可以关闭”。
- [x] 同一问题后台重试只更新持续状态，不反复自动开窗；用户主动打开始终可用，关闭记录不跨设备同步。成功绿仅指已核验本机/共享写入，不指全设备收到。
- [x] 两脚本及现有 python scripts/ux_first_use_browser_check.py、python scripts/sync_conflict_ux_browser_check.py 通过；补关闭中卸载、待处理新问题及长期等待可重进检查。
- [ ] SC-33/34/35/40：设置开关与图谱 checkbox 两入口开启后都撤下开启引导（不能仅依赖 onboarding.enable 的临时 progress 标记）；后台重试/冷开不自动重弹，超过 64 个去重键仍不重弹旧问题；新问题有待办，另一端待办不被关闭偏好隐藏；释放监听/锁/worker。
- [x] 更新 DIALOG-DISMISS/NOTICE-DEDUP，只记录已测窗口清单；未覆盖入口保持未完成。

### Task 8: 全量回归与一个综合候选

**Files:** Modify scripts/test.mjs, docs/SYNC_GUIDE.md, README.md, README.zh-CN.md, TODO.md；Create docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md。
**Interfaces:** 结果文档关联准确源码/资产摘要、命令退出码、窗口清单、混合版本限制、设备验收步骤和未测项。
- [x] 将已实现 Node 脚本注册到 scripts/test.mjs；先核对生产打包入口确实使用新模块，无只测 fixture 的替代实现。
- [x] npm run workspace:check、npm run check、npm run test:clean 通过；按当前脚本参数运行新浏览器专项及原布局/恢复/点选/Undo 浏览器门禁，一次通过后不无理由重复全量。
- [x] 按 verified-development-delivery 技能生成私有证据与独立审查；审查修复后重跑受影响项。不以版本号代替字节身份，不夹带配置/截图/profile。
- [x] 生成唯一新候选 ZIP，内含 main.js、manifest.json、styles.css；校验 ZIP 与目录逐字节一致和 SHA256；保留原候选，不在相同文件名下静默替换。
- [x] 给出 PC/iPad 统一步骤：同版本安装；PC 已配置而新移动端自动采用；移动端确有工作时才选择；移动端先启用后共享记录晚到；单端保存；同时改范围；一端改范围另一端拖旧布局；选择性下载/笔记晚到；真实布局冲突选择；关闭/重开同步；跨范围 Undo/恢复；两入口开启引导消失；叉叉/冷开。外部传输双方向测，正文冲突交由同步工具/用户处理。
- [x] 在结果文档逐条映射 SC-01 至 SC-40 到测试名、命令结果及真机待验位置；未执行保持未测，不能凭计划列表宣称 40 项通过。根测试清单注册 sync_scope_join_policy_check.mjs。
- [x] TODO 本轮新任务按技术完成/待用户验收记录，不替用户宣称设备通过。日常库安装、云端操作、发布/推送不包含在本轮自动操作内。

## 自检与执行约定
设计要求对应：共享边界/首次/并发 -> 1/3/5/6；持久化/旧版/恢复 -> 3/4；弹窗/提醒 -> 7；摘要 -> 6；空标题 -> 2；既有能力及统一验收 -> 8。接口命名和返回值在各任务块定义；调用方只用前序任务导出的 API。
任务 1/3 是协议及首次采用策略前置验证；失败时修订工程方案与证据，不删除保护来推动 UI。任务 1—8 已完成技术实现和候选交付；场景组合/真机验收保持待验。
第二轮自检：修正空 checkpoint 不可伪造旧空操作、迁移源缺失不等于旧端新写入、去重缓存淘汰不能触发旧问题重弹三处实施细节；补本机来源证明与图谱依据，40 项场景均已分配任务及脚本。第二轮独立设计检查补正常文件演进的正向结构协调/收敛，以及中性种子迟到用户后代重新激活；没有新的产品问题。此处自检/审查不代替实际测试通过。
建议在本会话由 Codex 顺序直接实施，共享协议与持久化接口紧密关联，减少跨任务接口漂移；完成后独立审查。用户也可选择逐任务独立实施/审查的方式。
