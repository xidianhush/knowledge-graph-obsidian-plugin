# Startup Audit Implementation Plan

> For agentic workers: use superpowers:executing-plans inline; one fresh final review.

**Goal:** 独立iPad副本采集首启写入/读回和重开证据，以只读请求直接断言引擎状态。
**Architecture:** 有界审计模块 + 冻结包精确叠加构建器 + 每案例候选/审计请求采集；生产来源保护不改。
**Tech Stack:** JavaScript ESM/CommonJS、已有Appium/RemoteXPC/AFC、node:test。
**Spec:** docs/superpowers/specs/2026-12-04-startup-audit-design.md（用户已确认上轮相同方案；实现细节由Codex决定）。

## Constraints and review focus

私有事实只存ignored；不记录原始localStorage或身份；审计故障不改变产品返回/异常；限额及损坏日志不可覆盖；请求只读、ID精确匹配；新旧候选并存且每案例固定；不削弱库守卫；不提交推送发布。

### Task 1 — Audit and overlay candidate
- [x] 写scripts/ipad/startup-audit.test.mjs并观察RED：静默失败读回不符、原异常对象保留、数据/秘密过滤、限额/损坏记录保护、多启动序号、非法请求/旧ID不执行、关闭后不继续写。
- [x] 实现scripts/ipad/startup-audit.mjs：createStartupAudit({adapter,app,path})、record、app代理、wrapPlugin、adapter代理、flush/status、serve/close；全部记录只允许固定字段/类型。
- [x] 实现scripts/ipad/build-startup-audit.mjs：严格校验冻结原包、每个变换精确一次、审计factory与新构建身份、3文件新目录及哈希，原件不写。
- [x] 跑GREEN、冻结包构建/加载探测，记录差异与身份。

### Task 2 — Scenario integration and verification
- [x] scripts/ipad/scenario.mjs增加每案例candidateDir/candidateManifest、startupAudit，默认旧路径不变；本地路径检查，恢复时不换候选。
- [x] 同一命名新库下写严格只读诊断请求，保存对应响应与审计，拒绝旧响应和截断/缺段证据；复用原历史回放与报告断言。
- [x] 工具回归、完整check、公开边界核查；独立静态审查，重要问题一次修正后重测。

### Task 3 — Live evidence and current list
- [x] 确认唯一设备/USB和自有服务，建立新的原历史Restart副本；首启证据、首次同步前重开、接入与最终保持，缺人工步骤及时提示。
- [x] 用审计与实际引擎报告逐段对照；未复现时只记录正常路径，不倒推旧根因。更新TODO/结果/本清单。

Ruling: 复用现有隔离5025树和旧树ignored暂存，不清理混杂现场、不commit/push。技能提交/清理默认要求不适用于本轮授权范围。
Ruling: 只读文件诊断通道用于替代已反复失败的导出按钮；严格schema/固定路径/新ID，只读现有诊断，不引入任意指令。
Pre-flight: Task 2 consumes Task 1 status/request schema and per-case build manifest; Task 3 consumes Task 2 preserved checkpoints. 始终使用原22条fixture和独立回放，候选变化独立记录。

Ledger: Task 1 audit/overlay RED→GREEN; final candidate a2 frozen separately, browser actual-overlay first-load/broker passed. Final review Important unbounded audit I/O and Minor coerced IDs fixed in one pass, 7 added regression failures observed before green. Task 2 candidate override + read-only fresh IDs integrated; 56 Node+2 Python passed, full check running. Diagnostic observer readbacks and initial log I/O add bounded timing overhead; no durability/equivalence claim. On I/O timeout, sticky audit failure stops later writes; underlying native operations cannot be cancelled, so that evidence must be rejected and no automatic fresh test over the failed trace.

Ledger: Tasks 1–2 verified: final audit a2 main SHA-256 68b5350a814b419b0f3424118b450e16bc28024fc70d8af0e318c9537fe03fee; original manifest/styles unchanged. 56 Node+2 Python passed; complete npm run check passed (66 scripts). Actual-overlay headless DOM/IDB first-load logging, pre write/readback and matching-ID engine response passed. Independent final review Important I/O stalls and Minor ID coercion each received RED→GREEN fixes; no second review claimed. Task 3 live attempt stopped before new-vault write because USB replug invalidated old tunnel. Owned tunnel recovered with exactly one active target; WDA session then reached create-navigation assistance, user asked to create only the new precise empty vault. Live audit capture not yet passed.

Final ledger: Task 3 complete on new a1 Restart: 4 matching-ID direct engine captures, 3 boots, 106 prefix-preserving events, no mismatched/unavailable readbacks or truncation. Original22 adoption and persisted accepted/view geometry match oracle; manual setup checkpoints=5, no Export button. Original uncertain-origin fault did not recur; no root-cause/fix or UX-acceptance claim. Production dist and global candidate unchanged.
