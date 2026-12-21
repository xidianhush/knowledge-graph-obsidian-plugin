# 1.0.0 开发归档

2026-11-28，Knowledge Map 1.0.0发布后的稳妥收尾。当前状态以[TODO](../TODO.md)为准；历史结果的日期、版本和验证边界继续有效，不代表本轮重新执行。

## 历史流程（当前开发见[工作区规则](WORKSPACE.md)）

1. 读[工作区与基线](WORKSPACE.md)、[开发指南](../DEVELOPMENT.md)和[当前清单](../TODO.md)。继续使用指定活动隔离树；按需重新核对Git现场，不从目录名判断源码能力。
2. 版本与来源见[固定基线](BASELINE.json)、[1.0.0发布记录](RELEASE_PREP_1.0.0.md)；正式tag固定发布提交，源码工作区可以有后续文档提交。
3. 本机私有材料从仓库根`.local/archive/1.0.0/INDEX.md`进入；那里记录实际绝对路径、文件摘要、保留原因、未完成快照和恢复方法。它不在公开仓库或插件运行包内。
4. 可复用技能源为[verified-development-delivery](../skills/verified-development-delivery/SKILL.md)。项目约定继续由本仓库的AGENTS/TODO维护；技能可独立复制，不依赖本机工具路径。

## 工程与验收记录

- 本轮归档：[设计](superpowers/specs/2026-11-28-closeout-archive-design.md)、[实施计划](superpowers/plans/2026-11-28-closeout-archive.md)、[结果与限制](CLOSEOUT_ARCHIVE_RESULT_2026-11-28.md)。
- 工程加固：[原计划](superpowers/plans/2026-11-24-quality-1.0.md)、[实施结果](QUALITY_IMPLEMENTATION_2026-11-24.md)、[发布门槛核对](RELEASE_GATE_REVIEW_2026-11-28.md)。
- 同步提示与跨端：[文案](SYNC_COPY_REVIEW_2026-11-24.md)、[关闭后草稿审阅](SYNC_DRAFT_GUIDANCE_RESULT_2026-11-25.md)、[打开视图自动更新](SYNC_LIVE_UPDATE_RESULT_2026-11-26.md)。
- 有界优化：[G4结果](G4_OPTIMIZATION_RESULT_2026-11-27.md)。真实设备、第三方传输、固定样本性能的范围分别记录，不合并为全面平台认证。
- G5媒体与G6交付：[README](../README.md)、[1.0.0准备与发布记录](RELEASE_PREP_1.0.0.md)。独立新用户试用后置仍见TODO。

## 旧资料的去向

22份原根目录历史结果集中到[1.0.0历史结果目录](archive/1.0.0/results/INDEX.md)。活动Markdown链接已调整；旧日志或代码文字中保留的原文件名，可在该目录按同名查找。公开副本中的本机路径以角色占位，原始内容在私有历史包中保留；这不清除既有Git历史。

[兼容性结果](archive/COMPAT_MATRIX_RESULT.md)仍是安装入口，[规模结果](archive/LAYOUT_SCALE_RESULT.md)仍由历史测量脚本引用，因此保留原位。旧计划、HANDOFF和阶段增量代码有交叉引用，亦保留原位，不能替代当前清单。

五个注册worktree均保留原位置和身份：活动整合树、原mobile-support、detached恢复树、恢复整合参考树、一键同步参考树。共同Git历史、差异与私有材料分开保全；原库/profile和具有路径依赖的证据不会为了目录整齐而直接搬迁。

`node_modules`、`dist`及缓存类产物的保留/可重建状态见私有清单。被忽略的文件不等于可删除；原始材料的注销、删除或同步根迁移属于新的任务。
