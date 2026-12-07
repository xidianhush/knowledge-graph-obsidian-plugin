# Startup Interruption Implementation Plan

> For agentic workers: superpowers:executing-plans inline; one fresh final static review.

**Goal:** 核查观察开销并执行两个限定、可复跑的启动中断取证。
**Architecture:** 不等待I/O的轻量探针/独立包、准备交接、一次终止控制器和只读引擎断言。
**Tech Stack:** ESM、node:test、已有Appium/RemoteXPC/AFC。
**Spec:** docs/superpowers/specs/2026-12-04-startup-interrupt-design.md（用户已确认上述目标；实现细节由Codex负责）。

## Constraints / review focus
原22条输入、独立新库；一次终止意图先持久化；不绕过活动库守卫；原异常/未知回执不重复动作；私有证据留ignored；无发布/推送/日常库写入；有观察开销不称零扰动。

### Task 1 — Light probe and overlay
- [x] RED→GREEN：构造/原API返回不等待悬挂I/O、原异常身份、秘密过滤、标记只发一次、重开只读新ID、无任意指令、严格限额。
- [x] scripts/ipad/startup-interrupt-probe.mjs；build-startup-interrupt.mjs固定冻结base和目标/runToken并校验变换身份。
- [x] 对照旧审计与轻量探针的可控延迟；实际bundle合成加载/直接引擎通道验证。

### Task 2 — Preparation and one-shot controller
- [x] scenario.mjs仅对startupInterrupt案例在prepared后交接，不自动启用；原默认流程不改。
- [x] startup-interrupt.mjs检查固定案例/文件/设备/进程/库名，输出armed后有限等待人工触发，标记确认→持久化意图→一次终止/确认→一次重开，记录耗时/PID/boot令牌；异常/未确认不重复终止。
- [x] 恢复后从断点建图/Later/一次同步、只读状态与原历史布局断言；时机覆盖独立判定。
- [x] 工具回归/完整check、一次独立审查及必要单轮红绿修正。

### Task 3 — Two bounded live attempts
- [x] 两例限定尝试已结案：pre监视前误触发→missed且未杀；UI一次终止/重开→passed。不补跑pre，不声称两个时机均覆盖。
- [x] 保留标记、初始/重开事实、时延及引擎结果，记录pre未覆盖、UI未复现及原根因未关闭，更新TODO和结果。

Ruling: 使用独立叠加包保留原源码/冻结包；只准备交接和独立控制器避免旧runner继续发UI命令与终止并发。活动5025树复用，旧树仅ignored暂存，不commit/push或清理现场。
Pre-flight: Task 2 consumes target/runToken and beacon/response schema from Task 1; Task 3 consumes prepared-only handoff and one-shot controller. Source writes must not await probe I/O; guard+external signal latency is disclosed, late attempts not counted as rapid coverage.

Ledger: Tasks 1–2 engineering complete. Lightweight gated-init/original-return/extra-readback comparison verified without wall-clock timing claims; two actual frozen overlays passed synthetic DOM/IDB signal/normal-adoption checks. Final static review found two Important gaps (same PID/boot per response; stop witness lost across resume) and one duplicate AX/active call. One fix pass added strict response binding and persisted stopped-state witness, removed duplicate critical queries. Tests against extracted previous defective behavior failed on both Important assertions; fixed tests pass. Final tool unit 69 Node+2 Python=71 passed; complete npm run check passed before final controller-only fixes, with relevant unit checks rerun. No second review or physical pass claimed.
Ledger: Task 3 first preparation stopped at initial-vault guard before creation; recorded an explicit manual-create request (0 automatic create actions, no phase asserted), and asked user to create only ipre empty vault/pin sidebar without enabling plugin. Two configs fixed; no interruption attempt yet. Original/probe candidates and production bytes retained.

Ledger: ipre prepared-only handoff now verified. Pinned multi-line vault footer exposed the old fixed-y false rejection; a bounded bottom-anchor predicate and RED/GREEN regression fixed recognition without removing exact-name/visibility/picker guards. User is preparing Community plugins with plugin OFF; no termination issued.

Ledger: ipre terminal missed: user reported enabling then disabling before controller arm; controller found existing target and persisted preserve-missed without terminate/activation/engine requests. No substitute pre case. iui empty vault creation requested; second bounded attempt still pending.

Final live ledger: iui one terminate/activation, 2297.430ms observed-to-confirmed, stopped data witness present, distinct PID/boot and same reopened boot across two responses. Pre valid/fresh retained; independent original22 scope and accepted/rendered geometry pass. One manual settings-page recovery; ensure-existing-page resume avoids repeating restart or graph. 71 tool tests rerun after recovery edits. ipre missed unchanged; no replacement attempt.
