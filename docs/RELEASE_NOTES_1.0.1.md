# Knowledge Map 1.0.1 — Undo/Redo after layout sync

Fixes Undo becoming unavailable after dragging an element while layout sync is enabled. A device receiving its own saved layout could mistake reordered JSON fields for a new external layout and clear the Undo/Redo history. Equivalent saved layouts now preserve the history; genuine external layout changes still clear it.

This patch keeps the existing automatic save, one-switch sync, recovery checks, data format, plugin ID and minimum Obsidian version (1.6.7).

## Verification and scope

- Regression checks reproduce the failure before the fix and pass afterwards, including preserving Redo and rejecting stale history after a real external change.
- Windows Obsidian 1.15.1 independent-vault trials cover heading, note and folder dragging, automatic local publication/echo, Undo/Redo and final-layout persistence after a normal app restart.
- The user accepted the iPad drag → save → Undo → Redo trial. The returned three runtime files match the tested candidate byte-for-byte. This patch does not claim a new iPad cold-restart or live cross-device transfer test.
- Android adaptation and other unfinished work remain scheduled separately. iPhone remains unverified; the previously disclosed platform and sync limits remain.

## Upgrade

Replace `main.js`, `manifest.json` and `styles.css` together, then reload the plugin. Preserve this device's own `data.json` and app private state. Back up before upgrading; for joined sync, retain complete recovery backups as described in the [sync and recovery guide](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/blob/1.0.1/docs/SYNC_GUIDE.md). Do not copy another device's used profile or identity. The patch restores future Undo/Redo behavior; it cannot reconstruct history already cleared in an earlier session.

## 中文摘要

修复开启布局同步时，拖动保存后 Undo 无效的问题：同一布局的同步回显不再因 JSON 字段顺序变化而误清撤销/重做记录；真正的新外部布局仍清除旧历史。PC 独立库原生短验与本轮 iPad 人工验收通过。升级只替换三个运行文件，保留本机设置、身份及私有状态。Android 适配及其他未做事项留待后续版本；不扩大本轮跨端传输或 iPad 冷重开验证范围。
