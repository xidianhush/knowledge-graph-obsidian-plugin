# 保存与审阅交互验证 — 2026-12-14

用户选择优先完成保存与审阅交互，并反馈 Projects/** 不包含或重开后丢失。状态：技术验证完成，待用户验收。

## 行为

Save and apply 遇布局待审阅阻塞时打开现有发布审阅窗；确认成功后继续保存本次设置（仅重试一次）。取消保留编辑草稿；确认失败、过期或关闭设置页不续存、不报成功。显式 reviewed 发布可以在设置草稿仍打开时完成；自动后台发布仍受编辑保护。此变更未绕过审阅令牌、共享记录与图结构校验。

## 本轮证据

- 接手基线：沙箱内进程恢复测试 fs.link EPERM；沙箱外 `npm run check` exit 0，78 合成脚本。日志 `.local/takeover-1214-check.log`。
- `sync_unified_candidate_check.mjs` 新增入口检查：旧代码返回 publication-review-required（RED），新代码确认/取消/过期/关闭均通过（GREEN）。
- `sync_scope_pending_hotfix_check.mjs` 新增真实宿主检查：显式确认旧代码被 local-settings-editing 拦截（RED）；新代码完成确认与范围保存，重开 include 保留 Projects/**（GREEN）。合成数据，不代表日常库恢复。
- `python scripts/sync_save_review_browser_check.py`：实际 Chrome + 生产设置页、构建入口及审阅窗，合成宿主；取消、确认、held、关闭页、预览中关闭、确认进行中关闭、原发布按钮 7 组通过。结果与截图 `.local/save-review-1214/`；非 iPad 真机验收。
- 修改后 `npm run check` exit 0，78 合成脚本及 lint/format/typecheck/release/security/baseline 通过，日志 `.local/save-review-1214-check.log`。
- `git diff --check` 仍报告交接已有的统一入口/宿主空白行尾空格，本轮未扩展清理该历史改动。

独立只读审查未发现阻断缺陷；建议的“确认请求执行中关闭设置页”已补测通过，确认返回后没有第二次范围保存。

## 候选包

`.local/save-review-1214/Knowledge-Map-candidate-20261214-0c90cbb2.zip`，仅 main.js、manifest.json、styles.css；解压读取每个成员验证哈希与 dist 相同。不含笔记、配置、身份或截图。

main.js：1,110,662 B；SHA256 `0c90cbb2b7919c5067edf20cf27f88c8d9789bc9eb3b4ab07cf67e9def95040c`。
manifest.json：`b715f736a1b48a400aad6a0d98a48a5003da8849cb1957d09da1df113c3adad1`。
styles.css：`666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26`。

包含既有 SAVEDEFER、IPAD-RETRY 与本轮 DRAFTREVIEW 交互。版本元数据仍为 1.0.8 候选，1.0.9 未发布。未改日常库，未安装到 PC/iPad，未 commit/push/tag。

后续用户复验：安装候选后，在待审阅布局场景加入 Projects/**，Save and apply → 取消应保留草稿；再次保存 → 确认应完成范围保存；重开设置与插件后范围仍保留。iPad 重试同步仍需真机复验。
