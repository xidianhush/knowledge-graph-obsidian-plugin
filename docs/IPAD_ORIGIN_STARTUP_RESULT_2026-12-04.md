# 首次加载来源与持久化调查 — 2026-12-04

## 本轮结论

已将原异常收窄到“配置已存在，而首次来源证据缺失、无效或原本未建立”这一组可验证条件。13条独立对照中，5条匹配旧报告的完整有界诊断签名。找到一条具体候选时序：首次来源标记写入未生效→首次引导自动写入UI配置→首次同步前重开→首次状态不再fresh且缺少来源证据→开启同步后local-work-review。正常重开并不触发它。

这是**独立内存故障对照复现**，不是原iPad物理故障的根因确认。首次加载输入没有当时证据，多条路径能产生同一签名，不能凭旧报告反推出唯一事件。原失败库、日常库、云端和来源保护均未修改，没有修复/发布/用户体验通过声明。

## 追踪到的生产链路

- `src/sync/obsidian-unified-entry.js`：首次读取data和已有连接/授权，只有data不存在且两类元数据均不存在才给出fresh；scopeSupport与首次引导共用这一判定。本实验直接执行实际entry到host边界捕获该值，没有另写一套判断公式。
- `src/sync/scope-origin.mjs`：首次fresh时立即写入pre-origin，但此处没有和设备身份/绑定来源相同的即时读回检查。内存中的fresh=true并不证明宿主接受了写入。已有无效标记、或data已存在且没有有效标记，会保守成为unknown。
- `src/sync/sync-first-use.mjs`与host.saveUi：显示首次引导会自动保存`ui.syncOnboarding=shown`，不需要用户点击Save、修改范围或布局。这会令下一次loadData非空；正常情况下已保存的pre-origin会继续证明来源。
- `openScopeOrigin`：首次连接前建立设备绑定来源，再将pre-origin绑定到该安装。未知的前置来源可以合法持久化为healthy=true、fresh=false、uncertain=true；healthy表示记录有效，并不表示首次来源已确认。

旧报告恰为两份来源都fresh=false/uncertain=true、编辑标记均false、healthy=true、无接受记录/草稿/故障。因此“没有手动改配置”与旧诊断并不矛盾，UI自动持久化也可能处在候选时序中。

## 实验与排除结果

使用原22条scope操作+1个bootstrap+3篇合成笔记的固定输入。所有实验采用独立内存身份与后端；每例核对共享文件完整哈希，未发布新共享历史。生产entry及57模块摘要匹配原诊断报告。正向采用对照还核对接受指纹、accepted布局和host view布局与独立回放一致；不将内存view状态当物理渲染或触摸证明。

以下5例都匹配旧签名：首次加载已有空配置、已有UI配置、首次pre-origin静默写入失败后保存UI并重开、首次同意前pre-origin丢失、首次同意前pre-origin格式损坏。签名包括ready/faulted/error/recovery/save/pending/draft、两份来源标记与编辑标记、scope无接受状态及local-work-review，而不只是警告文字相同。

正常全新直接接入、保留pre-origin的首次同步前重开均自动采用22条。来源写入直接抛错会立即中止；静默失败但不重开会触发pre-changed保护，也不匹配旧签名。因此不能只说“某个写入失败”而忽略顺序。

单独丢失设备绑定来源、同时保留正确pre-origin：在采用前会阻挡，但pre-origin仍fresh=true，与旧报告不同；采用后丢失时接受状态仍在，也与旧报告不同。采用后仅丢失pre-origin，已存在的可信绑定来源与接受历史仍保持。范围编辑对照保留scopeEdited保护，不匹配“全部编辑标记false”的旧报告。

前两次实验失败分别是实验适配器缺少vault映射、未发建图完成通知；失败目录保留，没有算入产品复现或通过。修正实验装配后13例全部通过，生产逻辑没有调整。

五条匹配路径进一步打开只读审阅验证：恰好两个方案，本地方案保留Synthetic/B.md，共享方案包含2篇笔记且排除B，布局等于原独立回放。取消预览后完整诊断签名保持，无选择或接受发生。

## 宿主API核对的证据边界

只读检查本机已安装Windows Obsidian 1.15.1程序包，不打开或读取用户库。实际打包的saveLocalStorage方法会捕获底层存储异常。将实际方法放入独立模拟存储并注入QuotaExceededError后，生产createPreScopeOrigin未收到异常，内存fresh=true但读不到标记；随后按非fresh输入重开得到unknown。正常写入读回对照通过。程序包、app.js及方法摘要留在私有证据中，不复制打包程序源码到公开交付。

这确认了Windows实现允许“写入失败但调用未抛错”的候选条件。没有检查iPad应用包，也没有捕获原iPad存储异常；不能将模拟配额异常称作原设备空间不足、系统缺陷或最终根因。

## 可重复入口

`node scripts/ipad/origin-startup-check.mjs --fixture .local/FIXTURE --reference .local/OLD-DIAGNOSTIC.json --out .local/NEW-RESULT-DIR`

输入必须在ignored目录、固定原22条字节身份和已保存的旧诊断签名；拒绝覆盖旧输出。入口记录实际首次输入分类、pre-origin是否存在、UI写入、关闭/重开及最终诊断。所有随机身份、日志和报告只留ignored。本轮不连接/点击iPad。

## 后续取证建议（尚未实施）

若继续真机启动取证，应在独立新副本的第一次启用之前加只读、有限的启动审计：初始data是否存在、连接/授权是否存在、pre-origin原始值是否缺失/合法、首次写入后读回结果、UI首次写入顺序，以及重开后对应状态。日志应在独立本地文件按序追加有限布尔事实，不含原始localStorage、设备秘密、笔记内容或其他库信息；该审计不能修改来源判定或据旧UI配置自动提升fresh。

即时读回可以让一种失败更早显式报出，但不能证明浏览器缓存已落盘，也不能恢复过去丢失的来源事实。这一加固尚未实施，不当作修复方案通过。下一轮应先补首启审计，再在单独副本验证，避免重复无取证地重建Direct/Restart库。

## 最终验证与交付

13项来源时序/审阅对照通过；既有来源策略和范围宿主回归通过。完整`npm run check`通过（lint、format、typecheck、66合成脚本、打包/安全/基线），新脚本需要私有固定fixture和旧诊断，按独立命令运行，不混入无私有输入的默认CI。新增审阅断言随后单独复跑通过。完整check后的dist三文件SHA-256仍与冻结1d4082db候选逐项一致，未产生生产改包。

主要证据为ignored目录中的SUMMARY.json、13个案例事件/签名、Windows API实测摘要、完整检查日志和运行文件未变核验。早期装配失败保留在独立输出目录，不覆盖或冒充产品失败。当前没有新的物理iPad启动/存储测试，也未宣称原问题修复。
