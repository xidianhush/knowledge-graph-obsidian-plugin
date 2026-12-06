# 首次启动审计实施与真机取证 — 2026-12-04

## 最终真机结果（2026-12-04，Asia/Shanghai）

已完成独立新副本的首次启动审计、首次同步前完整重开、自动接入及接入后完整重开。4份审计/直接引擎响应、3次插件启动，共106条连续事件，首次25条、重开后38条、接入61条都完整保留为最终日志前缀；无截断、无读回不一致、无读回不可用。原22条范围、accepted及实际view布局逐段匹配独立回放，接入与最终保持断言通过。真机响应构建身份与已安装三文件摘要均匹配冻结审计候选。

全程通过固定只读请求直接取引擎诊断，未要求手点Export sync status。建库/解锁/建图/Later/侧栏仍有5个人工辅助断点，unattended=false，不宣称完全无人值守或用户体验验收。

本次真实顺序是：无初始data → pre-origin写入且立即读回一致 → 首次引导自动写UI-only data（没有pipeline或layout字段）→ Later条件写入且读回一致 → 完整重开后data已存在、freshAtLoad=false，但pre-origin仍valid/fresh/uncertain=false → 开启同步时设备绑定来源写入和pre-origin绑定均读回一致 → 自动采用原22条 → 再次重开后origin/preOrigin仍fresh/healthy/uncertain=false，无编辑标记。

三次启动初始事实如下（仅本合成测试副本）：
- Boot 1 / seq 5 / 2026-12-04T14:40:50.287+08:00：hadData=false、freshAtLoad=true、hadConnection=false、hadAuthorization=false。
- Boot 2 / seq 30 / 2026-12-04T14:44:25.508+08:00：hadData=true、freshAtLoad=false、hadConnection=false、hadAuthorization=false。
- Boot 3 / seq 66 / 2026-12-04T14:47:30.541+08:00：hadData=true、freshAtLoad=false、hadConnection=true、hadAuthorization=true。

这确认“引导会自动创建配置”在真机成立，也确认有效来源标记可以跨本次重开保留。已有配置或freshAtLoad=false本身没有在这一新副本触发旧异常。旧失败库的首次事实没有被补回，本轮没有发现来源写入丢失，不能因此认定旧根因已解决。

58项工具测试、实际诊断包浏览器联调、独立静态审查后的单轮修正及完整npm run check均已通过。完整check后生产dist三文件仍与原1d4082db一致；仅新副本安装68b5350a审计包。原失败现场、全局候选配置、日常库、云端及来源保护逻辑未改，未提交/推送/发布。私有日志、响应、请求ID、截图及摘要保留ignored。

以下是按顺序保留的实施过程，其中早期“尚未完成”已由本节实际证据更新。

## 当前状态

审计、独立候选构建和引擎只读请求已实现并通过工程验证；真实iPad采集进行中，不能称原异常修复。用户已确认上轮首启审计方案并重新连接USB。

## 工程证据

新增startup-audit、build-startup-audit、startup-audit-client及对应测试；scenario支持每案例候选和四段审计/引擎响应。审计文件不改变data.json存在性或来源/授权判定；写入失败不修复或提升fresh。只读通道仅支持严格请求ID，不提供动作指令。

初始12项审计/构建/客户端核心用例先红后绿；独立最终静态审查发现审计I/O可能无限拖住启动及ID数组隐式转换，追加7项负例先失败再通过，一轮修正。最终56 Node+2 Python共58项通过，完整npm run check通过（66合成脚本、打包、安全/基线）。审查为静态/内存探针，不是独立真机重测。

实际最终叠加包在全新无用户资料的无头浏览器联调通过：真实生产bundle初始化、首启日志、首次pre-origin写入/匹配读回、匹配请求ID的真实host诊断响应。此为真实DOM/IndexedDB与模拟Obsidian适配器验证，不能替代iPad存储证据。

冻结审计候选a2：main.js SHA-256 `68b5350a814b419b0f3424118b450e16bc28024fc70d8af0e318c9537fe03fee`；manifest/styles与原1d4082db候选逐字节一致。原生产源、原候选及全局工具配置保持；每案例单独固定候选与构建来源。记录/响应/原始截图只在ignored保留。

## 已发生的真机步骤

USB配对、OS与Appium服务正常，驱动登记命令首次30秒超时后，直接命令确认XCUITest 13.8.5已登记。首次WDA尝试明确因拔插后RemoteXPC旧隧道失效而失败，尚未创建/写入新库。仅恢复经命令归属核实的本任务隧道，注册表activeTunnels=1；未停止其他应用。

随后自有WDA会话建立，流程在创建导航处停止并关闭自有会话；已请用户仅创建/打开新的「KM Automation Repro 20261204-a1 Restart」，保持横屏、解锁和侧栏库名可见。真实首次写入/读回、重开及接入尚未取证，不以浏览器通过冒充。

## 解释边界

额外读回与初始化I/O会增加有界时序开销。读回一致只证明当时可见，不保证磁盘持久化。审计超时后不继续写/重试；已交给底层的I/O不可取消，相关证据失效并保留，不能用重置获得通过。若真机正常，只能证明这一新副本的已观察路径，不能反推旧失败库最初发生了什么。
