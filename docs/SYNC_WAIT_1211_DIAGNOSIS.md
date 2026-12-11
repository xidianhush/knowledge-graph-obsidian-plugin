# 编辑笔记后布局同步等待：初步诊断（2026-12-11）

当前仅完成现场观察和合成路径调查，生产代码未修改，未完成修复或用户验收。分支 codex/hotfix-106-sync-wait 从正式1.0.6 / 1918d6d建立；5025现场未操作。最新日常恢复记录在 hotfix-105-scope-pending 树，标签中的发布进行中段属于历史基线。

## A：重建时短暂黄字

用户报告普通正文/标题编辑每次自动构建闪现黄字，然后消失。正式事件入口每个modify都会notifyGraphChange、增加epoch并250ms调度easy sync；scope桥对多种held统一映射notes，因此既可能是短暂失效校验，也可能是实际结构校验失败。尚无原生逐时序证据，不直接通过延迟或隐藏提示宣称修复。

## B：持续黄字

PC Computer Use确认停止编辑后黄字仍存在；PC已安装1.0.6。原生诊断接口所需旧端口11255拒绝连接；未为此重启。控制台只读表达式遇宿主粘贴保护而未执行，未绕过保护。iPad现场尚未读取，需用户导出两端当前报告。

独立合成复现 scripts/sync_wait_repro.mjs：无手工布局时正文变化noop、标题改名/删除/新增accepted，attention均为空。scripts/sync_wait_manual_repro.mjs：先用生产editor/store保存手工标题布局，正文/标题改名/删除部分/新增均accepted；最终删除笔记全部标题时held/missing-group，attention为notes，pending为空。该结果说明“等待笔记”也可能由失去布局对应组触发，但不能认定为用户现场原因，更未证明快速编辑竞态。

## 已执行与后续

node scripts/build.mjs生成主程序e3c9c28298881ba5a7d2babb4e1674709c6b4864bcb12e15bee1399be4fe0222，与正式1.0.6摘要相符；node scripts/sync_scoped_host_check.mjs通过。两个复现脚本输出已检查，不称为完整回归通过；未运行完整check或新原生/iPad验证。

下一步读取两端当前report的attention/outcome/pending/publication及已接受结构，确定是否missing-group、prepared epoch失效、其他结构不可协调或陈旧状态。然后独立补充连续编辑、保存布局、对端笔记晚到、重开及原生提示生命周期回归，再确定最小修复。保留已有布局/历史保护，禁止通过静默丢弃布局或一律隐藏真实等待来消除黄字。私有原件不得加入公开交付。

## 两端新报告与真实离线核对（2026-12-11 续）

PC报告10:28:31、iPad报告10:29:56（Asia/Shanghai）；用户明确iPad此时未卡黄字。两端已接受head、18条记录、fingerprint、5组accepted与view布局完全相同；build逐项相同、无恢复/保存错误。PC另有scope pending，iPad没有。不能把全局outcome或队列lastResult当作横幅attention；报告未导出scope bridge attention。

共享目录只读找到该pending：kind=scope、intent=structure，Included scope/排除契约及checkpoint均与已接受记录相同，120文件没有增减，只涉及当前编辑笔记结构和geometry变化。报告中的attempts=[]与publicationAttempted=false是scoped-runtime适配层写死的占位值，不证明未发布。

生产构图器在当前相同范围构建120篇/3491节点，使用既有宿主YAML解析缓存（对未缓存输入直接拒绝）进行只读离线核对：无缺/多笔记，实际基准与pending不兼容，真实共享19条记录的规划blocked/graph-incompatible。内存追加一个以pending为父、保留同checkpoint/范围、采用当前图基准的结构后继，规划candidate，5组groups完全匹配已接受checkpoint。没有写回共享目录或本机私有会话。

新增scripts/sync_wait_rapid_repro.mjs用生产宿主在scoped:after-write后注入第二次标题编辑：留下scope/structure pending，后续四次graphReady均held/graph-incompatible且attention=notes。可复现现场特征及代码缺陷；不声称还原了用户每一步原始时序。此前missing-group是另一独立路径，本报告不支持将其作为PC现场解释。现阶段未实施修复、未运行完整check或新原生/iPad回归。
