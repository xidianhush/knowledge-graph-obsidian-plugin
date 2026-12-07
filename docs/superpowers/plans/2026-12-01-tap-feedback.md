# iPad Tap Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 让普通单次点按松开后立即在下一可用帧反馈选中，同时保留双击聚焦。

**Architecture:** 复用 selectedId 与 invalidate，仅将画布选择前移。onSelect 详情通知继续使用现有 400ms 判定；不改双击、长按、平移/缩放与保存路径。

**Tech Stack:** 现有 JavaScript GraphCore、Node 受控事件/时钟与 Python Playwright 合成页面。

**Spec:** [聊天已确认设计](../specs/2026-12-01-tap-feedback.md)。用户已要求开始，本计划直接按该范围执行。

## Global Constraints

- 复用 codex/baseline-convergence 活动隔离树，保留上一轮 TODO/定位记录。
- 保留 DOUBLE_TAP_MS=400、LONG_PRESS_MS=500 及原拖动/缩放门禁。
- 不增运行依赖，不读日常笔记，不改同步和数据格式；不发布或升级日常库。

## Review Focus

- 单击先画布、后详情，不因第一次点击移动画布影响第二次命中。
- 同目标双击聚焦，不同目标快点不串详情；慢双击/微小位移保持原判定。
- 空白、长按、平移、双指缩放不产生误详情。
- pointercancel、失焦、pause/dispose 清理定时器和帧任务。
- 桌面与调整模式保持，实际 HUD 边框/连线反馈必须在详情之前绘制。

## Task 1：渲染器时序与手势回归

Files: scripts/tap_feedback_check.mjs、scripts/test.mjs、src/core/renderer.js。

- [x] 补生产 GraphCore 受控时钟回归；即时选择/下一帧绘制断言在旧代码下失败。
- [x] 最小修改画布选择与详情通知的时序；不改变参数和持久化。
- [x] 运行点按专项并纳入默认测试链。

## Task 2：HUD 实际页面与交付

Files: scripts/tap_feedback_browser_check.py、TODO.md、docs/IPAD_TAP_FEEDBACK_RESULT_2026-12-01.md。

- [x] 合成页面运行生产 HUD，验证即时选择/连线、延后详情、双击聚焦与画布稳定。
- [x] 完整 npm run check、干净导出与独立整体审阅；按新失败补必要回归。
- [x] 生成仅三运行文件和摘要的候选包并回读，记录结果及 iPad 待验范围。

Ruling: 本轮不提交/推送，不安装现有独立库或日常库；以已授权源码优化和可复验候选作为交付，等待真实 iPad 反馈。采样仅在测试脚本记录，不为测量另增生产 UI。

Ruling: 审查复现已打开 B 详情→点 A→400ms 内取消导致画布 A/详情 B。取消待确认点击时恢复其之前已确认选择，连续快点继承同一已确认基线；不在平移/缩放中打开详情。浏览器采样先前 capture-phase microtask 早于生产 window handler，且桌面帧调度噪声越过 400ms；改在生产 handler 之后观察，并仅控制 400ms 详情定时器，不把测试驱动时序失败认作产品延迟。

结果：26 项核心时序/手势、6 项 HUD 浏览器及完整 check/clean（47 脚本）、Undo/Redo 回归通过；独立复核完成，候选已核对，iPad 真机体验待用户验收。详见 [结果](../../IPAD_TAP_FEEDBACK_RESULT_2026-12-01.md)。

验收续报：2026-12-01 用户明确确认 iPad 单击几乎无感知延迟、双击保留/详情延后、滑动及长按预览四项通过；按报告范围关闭，不扩大为毫秒实测或其他真机场景。尚未发布。
