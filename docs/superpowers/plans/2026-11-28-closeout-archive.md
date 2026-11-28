# 1.0.0 稳妥归档实施计划

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. 用户于2026-11-28明确批准具体设计及接下来分批实施；本轮由当前agent执行，不再重复请求开始许可。

**Goal:** 保全独有开发资料、整理闲置文件并交付可复用技能，使下次开发有明确入口。

**Architecture:** 公共文档保存角色和结论；私有忽略目录保存真实路径、差异、材料及摘要。注册工作树与原配对测试环境保留原位，归档通过隔离恢复校验。

**Tech Stack:** Git、Python标准库、PowerShell、现有项目检查脚本。

**Spec:** [已批准设计](../specs/2026-11-28-closeout-archive-design.md)。

## Global Constraints

- 复用5025隔离工作区；不删除/注销旧worktree，不reset/clean/prune，不改发布tag/三资产或同步机制。
- 不读取或复制受保护的Utilities/API Key.md；私有材料仅放.local，公共资料不含本机路径或账号。
- 内嵌注册树单独清点；不跟随reparse point，不递归收录归档目标；依赖和生成物登记可重建。
- 稳定的来源副本才称快照；无法稳定保全的环境明确待办，不停止其他批次。

## Review Focus

- 内嵌worktree、归档自身、长路径与链接：扫描器在隔离夹具验证排除与路径边界。
- 脏树暂存/未暂存及未跟踪内容：分别保留差异，隔离还原并按摘要核对。
- profile写入中：进程与复制前后稳定性检查，不把部分文件称完整环境备份。
- 被报告/检查引用的历史文件：依赖扫描决定保留或迁移，复核链接及基线。
- 技能可误扩大授权/测试结论：用独立情景评估检查；基线若已正确，不虚构RED。

## Task 1：保全现场

**Files:** 私有.local/closeout-1.0.0/{archive.py,inventory*,progress.md}；.local/archive/1.0.0/{sources,environments,manifest.json}。

- [x] 验证现有隔离工作区与忽略边界；重新清点五树、文件体量和应用进程。
- [x] 在私有夹具先验证嵌套/归档/禁读路径排除、长路径、二进制与目标不覆盖；实现有限归档工具并运行。
- [x] 保存共同历史bundle、五树Git状态及两脏树差异；非重建材料按已验副本/原位保留/不稳定待保全分别登记，受保护项单列。
- [x] bundle验证及隔离重建差异/未跟踪文件校验，记录来源前后状态和稳定性。

## Task 2：分类整理与入口

**Files:** docs/DEV_ARCHIVE_INDEX.md、docs/CLOSEOUT_ARCHIVE_RESULT_2026-11-28.md；私有INDEX.md、manifest.json、迁移映射。

- [x] 对闲置临时脚本/日志及普通历史文档做依赖扫描；有依赖者原位登记，无依赖者按分类核验后移动。
- [x] 冻结正式三资产及现存用户回传包；配对测试库/profile仅在应用退出且源稳定时复制保全。
- [x] 私有入口列出来源、角色、摘要、恢复办法及保留/排除原因；公共入口只链接可共享结论。
- [x] 对迁移材料做隔离恢复演练，核对正式资产保持与Markdown链接。

## Task 3：可复用技能与收尾

**Files:** skills/verified-development-delivery/SKILL.md、references/{workspace-archive,release-evidence,knowledge-map-case}.md；TODO.md、开发入口链接。

- [x] 保存无技能情景评估，再编写短技能与三份按需参考；案例脱敏，项目固定参数不升为通用规范。
- [x] quick_validate、链接/有限防漏及独立情景前向验证；写入个人技能目录前按实际沙箱权限执行，逐字节核对副本。
- [x] 文档/基线/发布资产检查；若改依赖则运行相应完整检查，记录实际执行范围。
- [x] 一次整批独立复核，处理实质缺口；更新任务状态和查阅入口，本地提交公共文档与技能，私有材料保持忽略。

每批结果记录在私有progress.md和公共结果文档；未完成事项明确列出，不将技术检查替代用户体验验收。不自动推送或重新发布。

## 留存的未完成项

- [x] 旧native/release组用逐文件fresh stat完成当前状态稳定补包；原件及早期失败候选保留。
- [ ] 26个旧空文件的早期内容及枚举/实际状态差异根因未确认（当前mtime为11月9日）；属于历史限制记录，未承诺扩大调查或擅自修复来源。

大型旧sync-016环境按已批准设计原位登记，不是已创建全量新镜像。
