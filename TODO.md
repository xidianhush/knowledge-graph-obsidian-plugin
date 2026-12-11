# Knowledge Graph — 共同计划与 TODO

最后更新：2026-12-11（Asia/Shanghai）。共同维护者：用户（产品负责人）与 Codex（技术负责人）。

## 当前排查：编辑笔记后的布局同步等待

- **RELEASE-108（1.0.8已正式发布并完成三资产核对；2026-12-11）**：用户看到交接记录后明确授权"进行1.0.8补丁版本的发布"，源码零改动。由发布agent在修复树dsh-739f32a5-e149执行：接收84df070全部提交内容，元数据仅升版（manifest/package/package-lock/versions 1.0.7→1.0.8、BASELINE.json与baseline-contract/contract_check钉值更新至dsh-739f32a5-e149/1.0.8），本地npm run check全绿，dist main.js与已验收候选0dc20e84逐字节一致（含真实日常库恢复与用户iPad自测所用字节）。发布提交77287c2推送，[PR #15](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/15) CI success后合并，正式标签1.0.8与main合并提交7745fbf同指。发布工作流48748934597首次因attestation外部步骤失败，重跑success（构建/校验/打包各步均成功，Release未被创建过，无覆盖冲突）；Release非draft/prerelease且仅三资产：https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.8 。实际下载main.js 0dc20e84、manifest b715f736与冻结候选逐字节一致；styles.css 666c7d2a沿用已验收样式（与1.0.5–1.0.7相同，直连下载受网络抖动未完成，以CI发布正文SHA256SUMS与工作流内置diff守卫核对）。本次发布资产与Windows验收候选无换行符差异（修复树源码为LF）。Obsidian社区目录版本随GitHub Release自动同步，无需人工提交。本任务未操作5025现场；旧hotfix-106树中交接期残留TODO/诊断改动已stash保全（stash记录"superseded handoff TODO/doc state"），其有效内容已由84df070的TODO版本覆盖。

- **HANDOFF-RED-107（已建立新分支/工作树并交接，修复尚未开始；2026-12-11）**：用户要求将FB-RED-107-1211交给下一位coding agent，并在新分支、新working tree修复。已从正式1.0.7提交838c905建立codex/hotfix-107-unpublished-structure，路径C:/Users/29144/.codex/worktrees/hotfix-107-unpublished-structure/knowledge-graph-obsidian-plugin，已关联当前聊天；仅写交接报告、复制诊断与局部维护TODO。新树生产源码零修改，未安装依赖/运行新基线测试，日常现场仍未恢复。下一位先读docs/HANDOFF_RED_107_2026-12-11.md；旧修复树、5025、私有原件/日常身份与布局全部保留，不执行本轮修复、日常安装恢复或发布。

- **HOTFIX-107（P1，技术修复+设置面板验证+真实日常库恢复+死代码清理完成，待用户体验验收/iPad判断与发布授权；2026-12-11）**：在独立worktree `.agents/worktrees/dsh-739f32a5-e149`（分支dsh-739f32a5-e149，基线正式1.0.7提交838c905）实现。根因两条：(1) `publishInternal` 在inspect前先写共享记录，未发布的旧结构intent一旦进入发布路径会先写入一条过时ghost再held/graph-incompatible；(2) `refreshPublishedStructure` 用 `canonical(byId.get(id)??null)!==canonical(record)` 吞掉了“记录不在共享日志”的事实，`structure-publication-unverified` 又被status粗映射为damaged红字。修复：resume对未发布的纯自动结构pending返回新 `structure-pending-unpublished`（自动路径永不写共享，保留intent）；仅显式发布审阅确认后由 `archiveUnpublishedStructure` 在fingerprint一致、干净scan且记录确实缺席时归档，随后用当前graphBasis与（若有）本机布局草稿经 `scopedCheckpoint` 重组为一条structure后继发布；未发布的纯intent不再触发 `structure-publication-unverified` 红字，改为draftReview/publish（`sync.structurePendingNote`中英文案），仅该新原因做此映射、真实内容不符/损坏仍保留红字；若草稿随后继接受则清理旧draft。撤销回已接受图谱时确认只归档并返回`noop`，不产生发布记录；完整重开后不依赖内存结构事件仍可审阅继续。高级设置restore() 对已发布structure仍走范围审阅，仅未发布转发布审阅。专项 `scripts/sync_structure_unpublished_hotfix_check.mjs` 5场景先RED后GREEN：自动resume零写入且无红字、确认后无ghost且新增1条structure、graphReady转noop；含草稿场景保留B组坐标并清draft；完整重开后先前pending仍可审阅并成功继续；撤销回已接受图谱时确认只归档、发布`noop`且零新增记录；取消审阅保留pending/shared原样。回归：structure-refresh 19项（含“undo to shared baseline does not publish obsolete unpublished intent”）、scoped host、scope-pending hotfix、scoped session、scoped interaction、empty legacy、upgrade101、wait-rapid、i18n 629键、typecheck、lint、build（main sha256 1da00d6e0c4498c0b38872c947df6394f3cefce3822a621fd16fb41616114001）均通过；`npm test` 仍在既有 `sync_scoped_process_check`（断言退出码71）中断，该失败在原提交838c905干净worktree同样复现，属环境既有问题，本轮未改该脚本。本轮补充证据：①设置面板真实DOM验证（独立脚本 `scripts/sync_unpublished_review_dom_check.py` + `scripts/sync-unpublished-review-fixture.mjs`，真实Chrome经CDP挂载生产`mountObsidianSyncSettings`，`sync.structurePendingNote`中英文文案、1360×960/1024×768两尺寸、确认路径仅调一次`confirmPublication`且false场景无提示泄漏，189项断言0失败；截图与result.json在ignored `.local/red-107-20261211/ui-settings`；另发现`src/sync/obsidian-sync-settings.mjs:69-71`一段引用未定义`current`的复制残留（当前不可达，未改src）。②真实日常库恢复：恢复前robocopy备份`.local/red-107-20261211/backup-before-resolution`（71文件806392字节，另存data.json/main.js）；scope双head冲突经产品内置“Choose the range and layout to keep”选6组布局（`9016ebc9ab00f975566d56a2ea65522e`）并确认，新增resolution记录`8fab75fa173898775cc5d3975acc27f9`（op数23）；accepted快照 revision 781/6组、双head合并为1、pending/attention清空、archivedPending 4；设置面板显示绿色“Shared files are written; delivery is handled by your sync service.”、无冲突按钮与红字；vault图重建3491节点正常渲染，截图在`.local/red-107-20261211/recovery`。观察：确认按钮在选中选项前disabled，写入由插件异步完成，需等提示再关闭。未做：iPad端验证（manifest isDesktopOnly=false，待用户决定是否做轻量检查）、版本元数据/提交推送/发布（等用户最终授权）；不宣称用户验收。 ③死代码清理与换装复验（2026-12-11）：按用户“先清死代码再授权发布”路线，删除`src/sync/obsidian-sync-settings.mjs` `simpleReview().onOpen()` 内引用未定义 `current` 的3行复制残留（此前每开一次该模态都会把设置面板顶层段落误插进 Details；若将来出现顶层 `<p>` 会于构造按钮前抛 ReferenceError，即复现1.0.7“红字无按钮”症状）。build 后 main sha256 `0dc20e84cb59cd546e4eb0f25f8a75087edb1b3319ffc796e779729e995d2ee9`（1051847字节），typecheck/lint 通过，`npm test` 在放宽沙箱后74项全绿（此前的 `sync_scoped_process_check` 失败系沙箱禁止 node 子进程管道 EPERM，非代码回归）；DOM 检查189项0失败。新 main.js 已装入日常库 hush-ob-bucket（旧 `1da00d6e` 备份于 `backup-before-resolution`），整窗重载后 host ready / pending=null / accepted rev781 / 6组 / 共享日志1头；设置面板新构建显示绿色`Layout saved on this device. No changes are waiting.` 与 `Current shared layout: 048b3401aff56c8b1a600b2a5fe43184`，无冲突按钮与红字。真实库冲突恢复采用方案B：确认6组新intent为后继、旧5组head留作保留范围，resolution 记录 `8fab75fa173898775cc5d3975acc27f9`，共享日志 op 增至23；截图存 `ignored .local/red-107-20261211/recovery`。待用户 iPad 轻量冒烟反馈与最终发布授权；当前仍未提交/推送/升版。 恢复后复核：accepted revision 781、6 组（Interest、Science and Tech、Mobile software development、P-N junction heading、Mathematics Basic/Mathematical thinking、root）、draft=false、archivedPending 4，共享日志 1 head；设置面板绿色无冲突无红字（截图 `.local/red-107-20261211/recovery/settings-green-check.png`）。iPad 限定验证按用户决定由其自测后反馈，未进行真机自动驱动；发布仍需用户单独授权。 iPad 自测候选包已备：`.local/red-107-20261211/Knowledge-Map-1.0.7-hotfix-20261211-0dc20e84-ipad.zip`（main.js `0dc20e84…`，另附 manifest/styles 与 SHA256SUMS，白名单生成，不含 data.json/身份/笔记）；用户自测只需备份后替换 iPad 插件目录 `main.js`。 发布门槛 `npm run check` 本地全绿（含 leak guard，handoff 文档本机路径已脱敏）；当前冻结，等用户授权后再升 1.0.8 → commit/push/tag（tag 触发 CI Release）。 2026-12-11 更新：用户授权四份 docs（HANDOFF / INCIDENT / RESULT / RELEASE_NOTES_1.0.8）随本次源码一并提交，本树已 commit 并 push 工作分支 dsh-739f32a5-e149（未升版、未打 tag、未建 Release）。iPad 限定验证由用户自测完成，用户 2026-12-11 反馈“暂时没发现问题”（用户自述，非正式验收签署）。最终发布（1.0.8 升版 / tag / CI Release）交由用户安排的下一个 coding agent 执行，本树保持不再改动。

- **FB-SYNC-WAIT-1211-ACCEPT（iPad用户体验验收通过，可进入补丁发布流程；2026-12-11）**：用户明确反馈“iPad的体验过关”，按本次独立iPad候选体验范围关闭产品验收；不扩大为日常PC/iPad恢复、新坚果云链路或5025罕见场景通过。Codex本轮只读复核当前main.js仍4766a4f5，与已验最终候选一致；参考既有完整check73/干净导出73、19项专项、Windows原生与iPad报告/重开证据，判断本修复没有已知必须先补做的技术阻塞，可作为下一补丁发布。iPad未精确注入故障pending的边界保留，不阻塞该限定修复；missing-group等其他问题不并入本补丁完成声明。本轮未新增运行整套测试、未改源码/升版/提交推送或发布。用户指定由其他coding agent执行发布：需接收独立hotfix-106-sync-wait工作树的全部有意未提交改动，不能直接发布现有分支HEAD；元数据当前仍1.0.6，由发布agent核对下一版本并完成常规冻结/CI/资产校验。发布不得混入5025候选或私有证据。

- **FB-SYNC-WAIT-1211-EXEC（技术修复完成，iPad体验验收通过，发布判断见ACCEPT；2026-12-11）**：用户已审阅并批准设计，按独立codex/hotfix-106-sync-wait实施。仅对已发布且可验证的本机scope/structure pending追加当前结构后继，保留旧历史/完整pending归档和全部布局；用户草稿、未发布操作、竞争/缺文件/不兼容模型继续保护。中间准备失效改中性updating，真实等待/错误仍可见。持续等待与提示两项RED→GREEN；19项专项、完整check73/干净导出73、生产DOM两尺寸通过。独立审阅4项Important均独立RED→GREEN修正（写前晚到、接受前编辑、设置版本、撤销误发布），无第二轮独立复审。最终main4766a4f5，元数据仍开发候选1.0.6。真实资料内存副本5组坐标/结构精确保留、日常写入0；独立Windows真实写后编辑自动继续/完整重开通过。用户新建iPad KM Sync Wait 1211，三文件读回一致；真实触摸布局、并排正文/标题输入、5共享记录重放及完整进程11200→11228重开通过，最终报告ready且无pending/draft/error、身份不变、1组accepted/view布局精确匹配编辑后oracle。iPad未精确注入故障pending，未做新坚果云/日常验收；Diagnostics导出由用户协助。仅安装新iPad合成库，日常与5025源码/库/服务未操作，未提交推送合并或正式发布。结果见独立树docs/SYNC_WAIT_1211_RESULT.md；私有证据仅ignored .local/sync-wait-1211。以下A/B/REPORT段为前序诊断记录，以本项为当前技术状态。

- **DAILY-SYNC-1211（用户本日检查范围通过；2026-12-11）**：用户明确反馈日常PC/iPad之间图谱布局、Included scope、Excluded content均可传输，按其本日体验范围记录；不扩大为5025尚在进行的极端/罕见场景通过。已只读核对PC安装版本1.0.6；旧FB-SCOPE-SYNC-105处置后续见独立hotfix-105-scope-pending树DAILY-106-PREP与本反馈，不沿用旧参考树“未恢复”段作为当前结论。

- **FB-SYNC-WAIT-1211-A（P2，技术修复见EXEC、待体验验收；2026-12-11）**：实际：PC并排编辑笔记与自动更新图谱时，每次构建出现黄色等待兼容笔记/结构提示，稍后消失；iPad也出现黄字。期望：普通正文与标题编辑平稳自动更新，不频繁显示需要用户处理的告警。已阅读正式1.0.6事件/结构基准/状态映射链路；合成顺序正文编辑及标题增删改可完成，但尚未复现原生快速编辑闪现时序，不声称修复。

- **FB-SYNC-WAIT-1211-REPORT（诊断阶段记录，修复结果见EXEC；2026-12-11）**：用户提供PC12111029（10:28:31，黄字卡住）与ipad12111030（10:29:56，当前未卡住）。两报告build完全相同；同已接受head65119fd3、18记录、fingerprint及5组accepted/view布局逐项完全一致；两端ready、faulted=false、error/saveError/recoveryReason空。PC额外scope pending7fac51a0/kind=scope；iPad无pending且outcome=noop。报告outcome=publication-review-required并非图谱横幅attention本身；scoped-runtime的publicationAttempted=false和attempts=[]是适配层固定值，不能据此断言记录未写入。只读共享目录确认7fac已在，其intent=structure、contract/checkpoint与65119相同，120笔记清单无多缺，仅当前编辑笔记结构指纹及geometry变化。当前真实120笔记/3491节点离线规划blocked/graph-incompatible，missing/extra均空；追加保留旧历史、当前基准且相同checkpoint的内存后继记录后candidate，5组布局逐项一致。合成注入scoped:after-write后第二次编辑，四次graphReady均held/graph-incompatible+scope结构pending，复现相同特征；尚未还原现场原始事件时序。确认已过时的结构pending缺继续演进路径，不归因用户缺笔记；missing-group为先前独立路径，不用其解释本现场。短暂闪现仍需提示生命周期验证。原件/离线结果仅ignored .local/sync-wait-1211；未改生产源码或日常数据、未运行新完整check、未安装发布；5025未操作。建议自动完成仅限已验证纯结构pending、相同范围与布局、无用户草稿/竞争/缺文件并通过完整当前图校验，保留不可变历史；设计待用户确认。

- **FB-SYNC-WAIT-1211-B（P1，技术修复见EXEC、待体验验收；2026-12-11）**：实际：连续较快修改正文/标题、图谱多次自动更新后黄字不再消失；PC现场由Computer Use确认，iPad现象为用户报告。期望：编辑停止后完成结构协调并退出等待，真实不可协调情况给出准确可行动原因。已从正式1.0.6标签1918d6d建立并关联独立codex/hotfix-106-sync-wait工作树，未改5025。正式基线构建main摘要e3c9c282及sync_scoped_host_check通过。合成无手工布局的四种编辑均noop/accepted；有手工布局时正文/标题改名/增删仍可accepted，但删完所在组全部标题可稳定held/missing-group且映射notes黄字（无pending），仅证明一条持续等待路径，尚未归因为用户现场。当前本地调试端口拒绝连接，控制台粘贴受宿主保护未执行，未绕过；需两端新诊断报告。未重建、编辑日常笔记、拖动布局、重置、升级、发布或推送；UI查看改变了窗口大小/相机缩放，不等同布局数据变更。诊断脚本和结果见新树，生产代码未修改、产品待后续验收。

## 历史基线：1.0.6 发布前记录

## 当前补丁：1.0.5 范围同步阻塞修复（独立工作树）

- **RELEASE-106（已正式发布并下载校验；2026-12-10）**：用户正式授权的[1.0.6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.6)已上线，非draft/prerelease。[PR #12](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/12)合并及正式tag同指1918d6d5a50a23a8c1b5c51a455f91b174aaf196；最终head97eefd0的两轮CI48559919559/48560021063均success，主分支Checks48560277025及Release48560365212均success。实际下载恰含main/manifest/styles三个运行文件，字节及SHA全部与已验证冻结候选一致：main e3c9c282、manifest1d9e83be、styles666c7d2a。本地完整check71与干净导出通过，独立PC5项/iPad受控USB范围接收及完全退出重开限定证据保留。日常库尚未安装/恢复，5025代码/测试库/身份/服务未操作。详细发布证据见docs/RELEASE_PREP_1.0.6.md；私有下载原件仅留ignored .local/release-1.0.6。



- **FB-SCOPE-SYNC-105（P1，独立双端限定验证通过，1.0.6已发布，日常恢复待实施；2026-12-10）**：用户授权的独立分支从正式1.0.5标签228118e建立；仅本树修改，5025代码/库/服务未操作。范围保存先保护已有scoped pending并返回held，普通layout pending的普通/高级入口正确进入发布审阅，scope pending保持范围审阅；旧协议queued状态契约保留。真实宿主回归先RED(scoped-pending-work)后GREEN，涵盖结构pending、同一操作跨重开保留、偏好保存、并发新范围、显式继续和旧pending归档；生产DOM两个入口先RED后GREEN。完整check/71合成脚本及干净导出通过；原有设置/实时及晚到范围审阅浏览器回归通过；独立复审无Critical/Important。专属Windows原生合成库5项通过：真实手工布局、受控中断产生pending、范围保存held/ready且pending不变、正常完全退出重开同pending、继续后Projects范围/布局跨正常重开一致。候选main e3c9c282，运行元数据现已更新1.0.6，主程序与已验字节完全相同，最终完整check71/干净导出/三文件打包通过。用户创建新空iPad库KM Scope Pending 106，经空库检查仅安装三文件和合成笔记，SHA读回一致、不复制身份；USB重连后已收iPad首开及手工布局接收报告，两者ready且无pending/draft；手工布局1组坐标和shape精确匹配PC。随后仅向该新库受控USB传入合成笔记更新/结构布局/Projects范围，读回一致，范围接收及划掉App重开两份报告均ready、同最新范围head、坐标/shape精确匹配PC、身份不变且无pending/draft；用户明确观察到Projects/**。不能据此宣称iPad注入pending恢复或坚果云链路通过。自动审批曾因用量限制未执行调用，用户继续后审批读取已恢复；不得跳过设备门禁。原生工具清理门禁审阅问题已RED→GREEN修正并复审关闭，最终Windows5项重验通过。日常恢复尚未实施；正式发布结果见RELEASE-106；产品验收仅限用户明确反馈范围。详见docs/SCOPE_PENDING_105_HOTFIX_RESULT_2026-12-10.md。

## 历史：1.0.5 设置显示修复发布

- **RELEASE-105（已正式发布并下载校验；2026-12-10）**：用户明确授权的[1.0.5](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.5)已发布，非draft/prerelease；[PR #10](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/10)合并为228118e3d23cb67f6d186925cf6ab7a827f40aa9，标签1.0.5指向同一提交。最终候选完整check/70脚本及干净导出通过，两轮远端CI success；发布工作流48513060254 success。实际下载仅main/manifest/styles三文件，全部字节与冻结候选一致：main bf1579e5、manifest 4ace6640、styles 666c7d2a。主程序保持1.0.4升级恢复修复，UI-105显示验收边界保留。见[发布证据及5025交接](docs/RELEASE_PREP_1.0.5.md)。用户随后回到5025继续剩余同步测试；本任务未操作日常库，未修改、合入、重置或清理5025源码/库/服务，不将其剩余测试判通过。

- **UI-105（P1，技术完成，独立iPad三处显示用户验收通过；2026-12-10）**：实际为iPad空提示区safe-area留白形成常驻黑条、PC同步开关被宿主checked伪元素覆盖、Hidden content受宿主h4横向16px内边距影响；期望无空遮挡、开关正确、两短语首字母对齐。仅改生产styles.css，保留提示节点/交互和同步数据逻辑；三项RED→GREEN，完整设置布局32项、消息12项、完整check/70脚本和干净导出通过。Windows1.15.1独立合成库两宽度原生几何/截图通过；独立审阅无Critical/Important，建议的圆点尺寸/居中及开关移动断言已补并专项重验。用户确认iPad完全退出后，仅替换独立KM Upgrade 104 1210样式并精确读回；main/manifest/data未改，身份文件未写；用户打开滚动检查后明确“三处显示都正常”，按该范围关闭显示验收，不扩大为新同步全链路。主程序仍bf1579e5，样式666c7d2a。见[结果](docs/SETTINGS_UI_105_RESULT_2026-12-10.md)。用户已明确授权发布1.0.5，元数据已更新；当前进度见RELEASE-105，不覆盖1.0.4。日常两端同版与5025集成仍待后续。

- **HOTFIX-104（P1，已正式发布1.0.4；两端同版与5025集成待办；2026-12-10）**：用户授权的独立修复与发布已完成。[PR #8](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/8) 合并为208422f，正式标签1.0.4指向同一提交，[Release](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.4) 非draft/prerelease；发布工作流48506043110 success，恰含三个运行文件，已实际下载核对。主程序/样式与已验候选逐字节一致；manifest仅Windows CRLF变为标签原始LF，JSON字段逐项一致，实际发布摘要9f4a6c07已单独记录。完整check/70脚本及干净导出通过；独立iPad正式1.0.1基线、1.0.4首开、冷重开、PC生产引擎受控USB回程四份报告均ready、位置精确匹配，身份不变，无pending/draft。受控回程不扩大为新坚果云或双端原生全链路验证。PC日常已验恢复程序与发布main.js相同，但版本元数据尚未统一；日常iPad仍1.0.1，未操作。下一步先保全并统一日常两端版本，再单独集成5025；不覆盖其候选/测试现场。详见[发布证据](docs/RELEASE_PREP_1.0.4.md)。

- **FB-UPGRADE-103-ACCEPT（用户检查范围验收通过；2026-12-10）**：用户明确反馈已检查布局均符合预期，关闭本次PC已检查布局的恢复体验验收；不扩大到全部旧历史组、PC日常冷重开或iPad/多端同步。后续建议：冻结修复，准备下一独立补丁（建议1.0.4）；先在独立iPad库验证1.0.1升级、双向同步及两端冷重开，通过后再按明确授权发布和两端同版，最后单独集成5025。当前建议尚未启动，不推定设备/发布授权。本轮仅记录验收，未新增测试或设备操作。

- **FB-UPGRADE-103-DAILY（PC日常库用户检查范围验收通过；2026-12-10）**：用户本轮明确授权只替换PC三个运行文件并打开核对。Obsidian退出时保全旧四文件，bf1579e5三运行文件安装读回一致，data.json及1923私有文件在替换前后不变。原日常库打开后ready、无fault/error/recoveryReason；5组布局及结构信息逐项匹配已验证副本；data.json仍不变；设备installation/secret/generation/connection不变，无身份重建。pending/layoutDraft均无，原生画面恢复警告消失，留前台供用户体验验收。只读检查未拖动/重置/手工发布，未另做日常库完整重开；iPad和5025未操作。私有证据在原聊天工作区ignored daily-install；源码未提交推送/发布。

- **FB-UPGRADE-103-HOTFIX（P1，副本技术验证完成，待日常库恢复授权与用户验收；2026-12-10）**：用户确认PC从正式1.0.1直升1.0.3、iPad仍1.0.1；出现布局回退与recovery提示。用户已批准完整PC私有保全、从1.0.3独立修复、副本验证三步骤。本树从正式1.0.3标签2859601建立，分支codex/hotfix-103-layout-upgrade；5025/发布树/设备联调现场原样保留。本轮正常退出PC后保全1926存储文件并逐文件验证，空实验库只读恢复得到目标235私有记录，完整备份再次哈希核对0差异。根因是旧data来源覆盖较新私有accepted；首个RED复现后优先使用已验证旧accepted并保留草稿/未接入来源。追加RED发现旧端晚到工作暂停同步后冷重开仍回退，已修正先投影已保存布局再恢复同步。6场景升级/草稿/混合版本及正式1.0.1实际宿主对照通过；实际私有会话副本5组/16坐标保留（14完全一致、2随现图微调，最大0.001227505父级归一化位移），离线重开保持。最终候选bf1579e5完整check/70脚本通过；首版独立审阅无Critical/Important，最终补充由作者RED→GREEN验证。Windows首版原生副本迁移/完整重开通过；最终版bf1579e5 Windows原生新副本首次迁移/完整退出重开ready、5组位置逐项匹配离线结果、无fault/pageerror；最终干净导出重建一致且70脚本通过。源码/资产未提交推送发布，日常库未替换/恢复，iPad未操作；产品仍待用户验收。结果与具体恢复方案见[事故修复记录](docs/UPGRADE_103_HOTFIX_RESULT_2026-12-10.md)。


- **POST1-PATCH-103-ACCEPT（用户整体验收通过，三处字体完成；2026-12-10）**：用户明确整体验收通过，仅要求包含范围/不显示的内容与目录映射字段名同样字体，空排除提示与普通说明文字同样字体。本轮只增加标签展示类和字体规则，保留路径胶囊及其余交互。29项展示专项及完整check本轮重验通过，最终差异复核无重要问题；已按授权发布1.0.3；不将Windows/用户验收扩大为新增iPad或云端技术验证。

- **POST1-PATCH-103-UI2（P1，技术完成/Windows限定通过；2026-12-10用户整体验收通过）**：用户不接受当前排版，提供克制/秩序/可信方向与具体代码线索。实际：标题/子标题同权、裸分隔分组、控件和文本框规格不协调、内联样式多、缺dirty/字段错误展示、窄屏触控/保存可达性不足。期望：外置组标题与图标+语义token卡片、全宽JSON三行、代码胶囊、排除徽章/路径/常驻图标操作、可访问折叠、现有状态可视化、720/560容器分档、窄屏字体/触控/safe-area/吸底保存。用户已明确本轮保留JSON编辑方式，不加入目录映射规则行编辑器。只增加展示绑定，不改校验、持久化与同步门禁。说明默认两行并保留完整内容的键盘/触屏可读入口；业务核心与回归范围不扩大。已完成卡片/图标/token/全宽JSON、路径徽章/常驻图标、两行说明可展开、dirty/就地错误/两秒成功、可访问折叠及720/560分档。窄屏同一操作区移至同步区之后并吸底，宽屏恢复原顺序；仅DOM呈现，原18个业务回调逐个相同，另83个运行文件与7bdb737字节一致。29场景展示专项、原有消息12/排除10/同步设置31项浏览器回归、完整check含69项和干净导出通过；独立复审4项反馈修正后无重要问题。Windows原生观察JSON错误/dirty/保存重绘/连续保存成功及淡出；窄窗口输入16px、开关/按钮约44px、展开高级区后底栏可见无横向溢出，最大化5图标/宽度/分区恢复正常。新iPad真机、系统刘海和真实云端未验；2026-12-10用户整体验收通过，指定字体微调已完成并发布；本段技术证据仍限既述范围。见docs/RELEASE_PREP_1.0.3.md。

- **POST1-PATCH-103（已发布1.0.3；2026-12-10）**：用户明确要求保留指定 README 修改，整理 Obsidian → Knowledge Map 设置整页；已确认单页常规/建图范围/更新与预览/应用设置/布局同步五分区。实际问题为项目设置排列混杂；期望控件对齐、分区清晰且同步逻辑不改；优先级为本次补丁发布前完成。独立 codex/release-1.0.3 从发布 1.0.2 切出，并纳入 main 后续仅 TODO 的发布记录。个人说明和安装区前移已合入，旧同步说明按 1.0.2 保留；只改展示容器、标题和 CSS，18 个已注册事件回调一致、其余 84 个运行源码文件与 1.0.2 字节一致。workspace/full check、69 合成检查、干净导出同 main.js、12 组布局/12 组消息/10 项排除及31项同步浏览器专项通过。独立审阅生产行为无重要问题，两项测试工具问题已修正并重验；冻结摘要与提交状态见[本轮结果](docs/RELEASE_PREP_1.0.3.md)。已提交 1d7ff98 并推送独立补丁分支，创建[草稿 PR #6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/6)；远端CI以PR为准。2026-12-09续验发现并修复Obsidian1.15原生居中内边距与根max-width冲突导致最大化零宽：仅删除2条CSS，新增负例RED→GREEN，排版专项13例、完整check及干净导出重验通过，独立复审无重要问题。Windows独立库原生宽/窄排版、无效值、保存、撤销、范围检查、高级区展开/收起、冷重开保持共9项限定通过；未新增iPad或云端验证，此为第一轮历史候选证据；UI2及2026-12-10最终验收/发布结果以上方ACCEPT和下方RELEASE为准。
- **POST1-PATCH-103-ISOLATION（持续约束，2026-12-09用户更新）**：用户明确告知5025测试已全部暂停，并授权进行独立原生短验及排版验收。仍保留5025原库/现场，不操作其设备/服务；本树新建全新profile与KM-1.0.3-Acceptance合成库，安装三资产摘要与冻结候选一致。用户手动启用独立库插件后，Windows原生9项限定短验已通过；用户已于2026-12-10明确整体验收通过；产品验收不扩大技术验证范围。补丁不自动合回5025。
- **POST1-PATCH-103-RELEASE（已发布并核验；2026-12-10）**：[PR #6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/6) 已合并，1.0.3标签指向2859601cf1a8bb20bbb03e0be7f6deb76ef688f8；[正式Release](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.3) 已发布。[Release运行48462993167](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/48462993167) 与主分支Checks运行48462914709均成功。实际下载仅main.js、manifest.json、styles.css三资产，SHA-256及字节均与最终dist一致，证据在本树ignored .local/release-1.0.3/published-1.0.3/verification.json；公开摘要见docs/RELEASE_PREP_1.0.3.md。最后字体未另做原生安装验证，既有Windows证据属于此前UI2候选；未新增iPad/云端验证。5025、日常库与原同步测试现场未修改，历史未关闭测试不随本补丁关闭。

## 当前执行：优化自动化测试计划；人工验收暂停，已验结果及首次开启前重载异常保留

G4-D1超调查线后，D2已定位到重复历史处理；用户授权的D3首批缓存优化及技术验证现已完成，见[结果](docs/G4_OPTIMIZATION_RESULT_2026-11-27.md)。固定Node样本中位数34.470→18.917秒，保护门禁保持；新候选已完成PC原生技术短验和用户跨端限定体验验收，不扩大为全部G4性能或发布通过。G5文字及新动图现均用户通过；已完成原套餐逐项核对，用户已明确将G3独立试用后置，接受本轮缺少该证据；G6最终冻结、正式发布与社区收尾现已完成；G3后置及已披露边界继续保留。见[发布门槛核对](docs/RELEASE_GATE_REVIEW_2026-11-28.md)。不自动继续优化或扩大设备/云端压力测试。R6/R7/R8在2026-11-21已有边界接受，不重复审批；G2已通过场景不整轮重做，新候选只验受影响路径。

用户已批准[正式计划](docs/superpowers/plans/2026-11-24-quality-1.0.md)并要求实施；结果与实际证据见[执行记录](docs/QUALITY_IMPLEMENTATION_2026-11-24.md)。原0.0.17恢复记录固定保留；用户明确确认发布后，当前一键同步+恢复整合版本1.0.0已正式发布，实际三资产下载核对通过，社区状态另列。活动基线见[工作区规则](docs/WORKSPACE.md)和[本轮结果](docs/WORKSPACE_BASELINE_RESULT.md)。

### 已确定的产品目标

- 用户满意图谱交互与可视化，保留现有契约；“体验一般”主要指新库同步配置难以记忆、提示不够自然。新用户是否有同样困难尚未验证。
- **2026-11-24用户明确纠正**：后续以 `dddf14a` 为同步体验基线。用户对现有同步机制非常满意，欠缺主要是提示文字；保留“每台点一次开关”、固定默认ID、bootstrap空布局发现、自动编排/文件事件唤醒、原有安全/恢复门禁，以及普通区开关+一句状态+至多一个主要动作+折叠高级区。仅补少量通俗提示，不新增第一台/后续台手动路径，不重做同步机制。
- **2026-12-01最新范围**：用户要求下一位 coding agent 先在 Plan mode 规划布局冲突提醒、解决引导和同步设置面板优化，复用 verified-development-delivery 技能。允许重新设计该流程和面板，2026-11-24原轮次“仅补少量文字”不阻止本次方案讨论；保留一键连接低成本目标与同步/恢复数据保护。后续用户已评审并要求实施；本轮进一步反馈完成态提示补充，发布仍未授权。
- 产品与工程理解并重；1.0先现有桌面/iPad，Android独立排期，iPhone未验证。同步支持仍按已验证Windows/iPad/坚果云链路。
- 技术完成不等于体验通过；不从计划行推定日常库操作、推送或正式发布授权。

- **2026-12-02用户确认**：共享建图范围与低打扰交互设计已定稿；默认随布局同步开启共享范围，保留冲突/恢复，补关闭、影响摘要与去重。[实施计划](docs/superpowers/plans/2026-12-02-shared-scope-low-interruption.md)已细化协议前置验证、空标题回归、持久化/迁移、恢复、宿主、UI和统一交付，用户随后已批准实施，现已完成技术实现与统一候选，仍待用户设备验收。

### 活动任务

- **TEST-HANDOFF-PAUSE-20261206（按用户要求暂停测试/开发，交接入口已写；2026-12-06）**：用户准备新聊天接续，先核对Git、工作树和目录杂项。活动树仍5025/codex/baseline-convergence；截图215项来自旧mobile-support参考树，不能在那里全部提交；旧根184数字文件中183空、另1非空，活动树无数字项，本次未移动/清理。交接保留人机协同、候选/原生证据差异、两个未关闭任务及全部旧现场/rw1禁重跑；见[暂停交接](docs/PAUSED_TESTING_HANDOFF_2026-12-06.md)。私有增量快照/静态恢复校验以ignored .local/handoffs/20261206-paused-five-groups/verification.json实际状态为准，不是完整设备环境备份。建议审阅活动树依赖闭包后本地checkpoint commit，可选再推开发分支；用户本条为询问方案与要求交接，未执行commit/push，不从历史授权外推。新聊天恢复测试前取得用户继续指示。

- **TEST-SC16-LIVE-REVIEW（P1，原生接收/重开限定技术通过，体验待验；2026-12-06）**：旧f308在生产bundle/iPad重现范围决定触发重建而关闭审阅，用户要求先修复再续测。窗口所有者含pending preview跨重建转移；初次/刷新基线改为await前捕获，迟到旧卡片不可确认；真关闭/卸载清理保留。先RED后GREEN、独立复核与最终代码完整check通过，冻结7b6142c9/57模块，旧候选/原失败库保留。新iPad库同一PID/窗口接收一条resolution后旧确认禁用，刷新无默认选择、Handle later、报告接受4记录/匹配决定头/5共享文件无额外写入及输入不变已核对。完整重开PID改变，最终报告build/4记录/决定头/范围指纹/接受与视图几何均保持、无待处理；用户只确认导出，未代判体验。详见[五组结果](docs/FIVE_GROUP_TEST_RESULT_2026-12-06.md)。

- **TEST-UNDO1-IDB-ABORT（P1，A1–A3/Stage B合成通过；原生复核按用户决定A停止；2026-12-06）**：实际恢复窗口Option4范围排除B及A标题几何正确；用户点击Restore locally后显示Not completed yet且按钮禁用，期望明确完成本机恢复或具体可恢复阻断。失败画面/XML及第三报告保全；报告recoveryReason=sync-idb-transaction-aborted、outcome held/recovery-required，接受仍8记录、scopeDraft/layoutDraft均false、接受/视图仍空布局，9共享文件及所有输入未变。未重复恢复/刷新、不计恢复通过；受控重开后报告ready、recoveryReason清除，原8条接受事实不变；用户随后从新预览单次恢复成功，第五及第六报告/重开核验通过。代码将该错误定位在read/list/inventory共用的只读事务中止分支（已有一次有限重读）；未捕获原生底层原因，不称写事务失败或归因后台。第五/第六报告均核对A原几何本机草稿、共享8记录/9文件不变，完整重开保持；功能恢复不等于该异常根因已修复。异常仍保留待定位，不据此宣称根因或产品修复。2026-12-06 A1–A3/Stage B：A2确定性复现confirm前quota只读admission（inventory）连续两次abort；A3证明同连接立即单次重试不足。保守修复改为可见性等待+100/300ms、最多3次只读（写路径不变）；双abort合成恢复（read/inventory路径均覆盖）、三abort仍有界失败、写abort分类不变，npm test 69项及桌面/移动scope检查通过。诊断候选cb565b69/93cb/e756已冻结；原生复核因用户选A停止，未commit/push，未替用户验收。证据：.local/test-followup/20261206-undo1-investigation/STAGE-B-readonly-retry.md。2026-12-06 20:05 用户选A：停止设备侧变更，接受A2/A3合成证据；原生仅完成WDA clean IPA重装、cb565安装读回、备份Knowledge Map Backups/518072d82f3bcd520e16d0a1f42ce6ed（15文件），未执行Restore，不称iPad根因已修复。Undo1库当前是成功恢复后状态，不能当首次Restore复现；解除布局门禁时确认“Work saved on this device”写入了共享scope op 2d61f821ef3a2d7e2c0ce1e23e583d13（parent 56eacbfb...，shared 9→10），仅隔离测试库，未碰日常库/云端，未回退。后续不要在该库重试首次Restore；若补原生证明，另建pre-restore Undo2。未commit/push。

- **TEST-UNDO1（SC-31/32，原生Undo/跨范围/本机恢复及重开限定技术通过，IDB异常另列；2026-12-06）**：独立合成iPad库/7b6142c9，已解决4记录初始历史独立回放、11文件安装读回。用户明确授权启用本库同步后，实际拖动A标题、Undo、Redo各一次形成5/6/7条记录；冻结实际3事务，独立几何回放确认Undo回默认、Redo等于拖动，报告7记录/原几何/Undo启用匹配。独立生成并受控USB交付仅B范围第8记录，同PID、0触摸，图谱自动切B；原生工具栏Undo/Redo均禁用，未点击禁用控件，旧输入未变。第二份报告已核对接受8记录/冻结头/空几何、Undo和Redo均false、9共享文件无额外写入。独立oracle已按内容定位排除B且带A实际几何的旧分支。用户请求更详细指导；逐步导航后只读确认恢复窗口4张卡，当前左下Option4带Synthetic/A.md及First/Second右移几何，与独立恢复目标对应；用户已展开排除B并选正确旧几何；首次恢复遇只读IDB中止，另列P1。受控重开存储恢复后，新预览单次恢复成功；第五及第六报告均接受8记录/9共享文件不变、A原范围与几何本机草稿保持、无自动发布、Undo/Redo均false，完整重开PID改变。保留该库草稿与红色提示，不确认发布；技术结果非整体体验通过。校验器先漏图谱ready导致视图旧快照断言失败，实际接受快照已清空；补生命周期后通过，原失败保留，非产品修复。旧SC-16/WORK1/rw1保持；不等于新真实云端或体验通过。

- **TEST-LEGACY1-REOPEN-LAYOUT（P1，原生修复/冷重开限定技术通过，体验待验；2026-12-06）**：原Legacy首报告旧A布局1组、scope.accepted=null、held/local-work-review；完整重开后view.groups变空，原data.json仍含布局/未知字段、5共享输入未变。生产包冷重载稳定重现，开图前旧组仍在；通用接收器误把仅初始化设置的explicit-empty底层凭据当作已接受范围投影。readLocal仅在实际scoped状态存在但未接受时隐藏该凭据，保留v2只读和已接受scoped路径。新增sync_legacy_cold_review_browser_check.py先RED后GREEN，桌面/移动冷重开旧几何与本机选项保持、全部共享字节不变；真实v2事件后继自动接收通过。独立评审发现并纠正过宽能力门禁后复审无重要问题；a8fae392/57模块完整check通过；Legacy2独立新库12文件读回、独立oracle、首开审阅无默认选择及旧几何保留，Handle later后首报告通过；完整重开PID改变，最终报告仍旧A几何/未知字段保持、scope未接受、held/local-work-review、5共享文件无变化及无自动发布，限定原生通过。原失败/修复库待审保留。Windows写入CRLF导致随后workspace检查失败已保全，入口归一LF后冻结cafe94dd；除行尾与build元数据外代码字节一致，57模块、workspace及冷重开/v2回归通过，未称cafe已在Legacy2原生复跑。

- **TEST-LEGACY1（SC-05/06，首次原生旧工作保护通过，冷重开发现P1另列；2026-12-06）**：合成旧data.json带合法A标题几何、默认include且无新origin/身份/授权标记，4条已解决共享历史/2笔记。7b6142c9独立预检与原生首次开启均freshAtLoad=false、scope未接受、审阅含本机旧布局；Handle later后首报告旧几何/未知字段/5共享输入保持，无自动发布。完整重开最终报告view为空，另列TEST-LEGACY1-REOPEN-LAYOUT，修复在Legacy2新库完整重开限定技术通过，不能据此关闭全部SC-05组合；用户已导出原最终报告。旧版本复制配置全部组合与旧客户端继续写入未验。

- **TEST-EMPTY1（SC-23/24，影响摘要/空标题/全隐藏接受限定通过，恢复草稿差异另列；2026-12-06）**：cafe94dd独立iPad库6文件读回；首报告接受1种子/2共享文件，实际graphBasis与独立9成员图完全一致：1目录/2笔记/6标题，marker-only空标题跳过，HUD7为当前层级绘制量。仅排除Folder:Synthetic，原生草稿截图影响notes−2/headings−6/folders−1准确；保存后第二报告接受2记录/3共享文件、合法空graphBasis与独立0成员图匹配，无草稿/错误，原种子字节保持。移除规则/保存后A、B图恢复，但第三报告localDraft=true、接受仍2条；完整重开PID改变，第四报告相同草稿/接受2条/3共享文件字节保持、无自动发布，红色审阅提示保留。该差异另列，未把本机恢复记为完整共享恢复通过；失效规则所有原生组合和体验未验。

- **TEST-EMPTY1-RESTORE-DRAFT（P2，方案A已实现，合成通过；原生/体验待验；2026-12-06）**：实际为同步已开启→保存全隐藏→移除规则并保存，内容恢复本机但形成范围草稿和红色审阅提示、共享接受仍2条；常驻图宿主预检预期第3条共享恢复。期望明确该场景应直接共享还是额外审阅，不替用户接受多一步。生产完整图谱生命周期同样重现；空图谱路径releaseSession并未注册可写图，scopeBridge.saveSettings在gate不可写时走本机草稿分支，未据此强改安全门禁。第四报告证明草稿冷重开持久、3共享文件未变；保留Empty现场，不确认发布。2026-12-06 用户选A：同步开启时直接共享。已实现 scopeBridge.saveSettings 在同步授权、传输可写、生命周期ready且无rotation/pending时允许空图直接发布；空图以已接受快照为布局基线，避免覆盖手工布局；同步关闭/只读/rotation/已有本机草稿仍不静默发布。新增scripts/sync_scope_empty_restore_browser_check.py：隐藏后接受2、恢复后接受3、localDraft=false、layoutDraft/attention为空、A/B图恢复且接受快照分组基线不变。构建48c9100fa064eb1c14c03c1d2b91451868f2bd61411c7e8b3e40855cc3da2beb；npm test 69项及桌面/移动scope检查通过。已提交本地 P2 checkpoint（当前 HEAD），未push；未原生/iPad复核、未替用户验收。2026-12-07 补丁测试1又修复“空图恢复用空 accepted snapshot 覆盖本机手工布局”，构建73546c6ef67a346c3ac2b2939b2568918b76f842c66997da33727d1ee865b3b9（未提交）。同日 Empty2 原生 smoke：干净安装73546c6e、开启同步、隐藏Synthetic后接受2条、移除规则后直接新增第3条scope（parent为隐藏记录）、无红色冲突、冷重开仍A/B且2 notes；共享ops为bootstrap→隐藏→恢复三条，未出现localDraft。测试2通过技术smoke，不宣称体验验收；测试3复用首次干净安装+冷开通过，因安装器拒绝覆盖同哈希未强刷。2026-12-07 补丁1.0.2：73546c6e已提交b9ad1e2，版本清单提交b14561d；npm run check全通过；测试4本地干净导出构建同哈希、69项通过；已发布：PR #3/#4、main 06c0366、tag 1.0.2、GitHub Release 1.0.2；主分支 check 与 Release 工作流通过，下载三资产逐字节一致。

- **TEST-PC-SCROLL（原生限定技术通过，2026-12-06）**：专用合成PC库/独立profile/Obsidian1.15.1，候选7b6142c9；用户明确允许显示原隐藏窗口，仅重启已验证归属的自有主进程，原profile与全部证据保留。sky原生设置浮窗滚动后，开启/实际关闭Layout sync前后scrollTop均555.0135498046875，CDP仅作只读测量，真实授权enabled=true→false已核对，未用Chrome冒充原生。原生可访问性标签的一次关闭点击未改变checked，重新观察后点击实际复选框完成；两次意图和无变化记录保留，非产品修复。当前同步关闭，未配云、未开日常库。证据不冒充cafe字节原生重验或所有窗口去重组合。

- **TEST-FIVE-GROUPS-20261206（五主题最小主线已执行，剩余问题与体验未全闭环；2026-12-06）**：SC-16与Legacy冷重开两项P1修复已分别在独立iPad库限定闭环；Undo原生拖动/Undo/Redo、跨范围禁用、保留分支本机恢复/重开已核对，偶发只读IDB中止仍P1待定位。Empty影响摘要、空标题与合法全隐藏接受通过，恢复额外本机草稿另列建议P2待产品判断。原生PC设置滚动缺口已补。SC-25编辑/布局锁接收、SC-30旧源缺失/变更/恢复、缺笔记等待、失效规则、保存关闭/去重仍有宿主/DOM限定证据，不关闭其全部原生组合；新真实云端链路、体验与原iPad偶发异常边界保留。最终LF候选cafe94dd/57模块，完整check通过；SC-16/Undo/PC原生7b6142c9、Legacy2原生a8fae392、Empty原生cafe94dd分别标识。[结果与边界](docs/FIVE_GROUP_TEST_RESULT_2026-12-06.md)。无日常库/远端写入、rw1重跑或发布。

- **TEST-HANDOFF-20261206（五组续测交接已准备；2026-12-06）**：用户因上下文长度要求下一Codex会话接手后续5组，先读[新交接](docs/TEST_AUTOMATION_HANDOFF_2026-12-06.md)及ignored .local/handoffs/20261206-next-agent/HANDOFF.md。NC1真实往返与LATE1/NOTE1/SEED1/WORK1四条迟到保护路径限定技术通过，原体验边界保留；不要按旧交接重做NC1/rw1。WORK1审阅有意保持未选择。剩余顺序：审阅/编辑接收→跨范围Undo/恢复→旧配置兼容→影响摘要/全空/空标题规则→关闭/去重/PC滚动；下一建议SC-16，本次未启动。活动分支/HEAD、57模块/候选/dist及rw1摘要核对；本机状态与selected副本读回清单保留，非完整环境备份。仅交接检查，无新产品/设备测试或云端写入、完整check、提交推送发布。旧现场保留，实际服务状态以新交接本机元数据及下次活检为准。

- **TEST-HANDOFF-20261205（用户要求新会话交接，文档/本机索引已准备；2026-12-05）**：后续测试由下一位coding agent执行。先读[本轮交接](docs/TEST_AUTOMATION_HANDOFF_2026-12-05.md)，本机ignored `.local/handoffs/20261205-next-agent/HANDOFF.md`含活动路径、候选/证据/恢复命令；selected副本及verified-files.json逐字节核验，非整机或完整源码备份。最新f308930c工程加固和9e5ee746审计rw1正常路径已技术通过，原异常未定因/非体验验收；rw1终态passed不重跑。下一建议为新候选坚果云真实往返收尾，再做6组主题，登录复用/自动控制仅已调查未执行。交接核对Appium ready但隧道active=0，下次先恢复USB连接；仅工作区/文件摘要/公开边界核验，无新产品测试、云端操作、提交推送或日常库变更。旧现场保留。
  - **2026-12-05 新会话接手（NC1，接手时准备记录；最终结果见下一项）**：用户要求核对活动工作区和候选后接手坚果云测试，旧现场保留、不重跑rw1。本轮workspace:check通过，活动分支codex/baseline-convergence、HEAD 8e3106de与交接一致；接手前123项dirty/untracked、0 staged。常规f308930c、dist及审计9e5ee746三文件实测与冻结摘要一致，rw1终态passed且案例文件摘要保持。沙箱外只读服务检查Appium ready=true、隧道active=0，沙箱内连接失败不代表服务退出。新独立PC合成库与无凭据/未启用配置已准备，候选固定f308930c；拟配对KM Nutstore 20261205-nc1 iPad、专用远端Knowledge-Map-Tests/20261205-nc1。自动触发全关、配置目录不传输、双向同步、AI关闭；Knowledge Map仅三文件且无旧data/身份。本机ignored .local/nutstore-tests/20261205-nc1含transport-plan.json及准备清单。独立准备核验通过：13文件清单、57生产模块摘要、禁用/无凭据/自动触发关闭与rw1未变；USB只读探测1台已配对设备。首轮核验路径分隔符断言失败已归一化后通过，未改库内容。证据verification.json。用户随后明确批准NC1双端登录字段复用及专用远端同步，并确认iPad已解锁。PC新副本已仅复制5项登录字段且读回一致（有效性待测），仍未启用；旧隧道PID归属无关进程，未停止，已备份旧日志并启动新自有单设备隧道，等待就绪。未执行云传输/产品回归/完整check/发布。
  - **TEST-NUTSTORE-NC1（P1，限定技术通过，待用户体验验收；2026-12-05）**：真实PC→坚果云→iPad→坚果云→PC已完成。首次5文件和反向6文件逐字节一致；iPad首次自动采用/1条记录及最终两端完整重开/2条记录、同范围指纹、候选build与accepted/view默认布局均与独立oracle一致，无待处理工作；最终A/B/Welcome、7节点保持。常规f308930c候选，人工辅助，非无人值守/全部平台/原异常根因修复或发布通过。409首轮失败、受控建目录后成功、原data.json误判断言及工具恢复均保留。旧库/远端/候选及rw1不重跑，rw1文件摘要与接手前一致。详见[结果](docs/NUTSTORE_NC1_RESULT_2026-12-05.md)，完整私有证据在ignored .local/nutstore-tests/20261205-nc1。未改生产源码，未重跑完整check或提交推送发布。
  - **TEST-NC1-NODE-COUNT（P2，待调查；2026-12-05）**：实际PC接收iPad范围扩展后Synthetic笔记数为2，总节点仍显示5；完整重开后显示7。期望接收后的总节点统计与当前图谱一致，无需重开。复现线索：NC1从隐藏B的2笔记切到A/B/Welcome；保留实际界面和最终报告，未定位或修复，不影响将显示问题明确留待产品判断。
  - **TEST-LATE1（P1，前驱缺件/补齐/重开限定技术通过，待用户体验验收；2026-12-05）**：用户插稳USB后1台已配对目标匹配，新隧道/WDA只读连接通过；先前0 USB失败日志保留，无关复用PID未停止。6个本地合成门禁本轮通过。固定f308候选，独立iPad本地空库，3笔记+bootstrap+后代记录先到、前驱暂缺；无预填data/旧身份或坚果云。实际9文件安装读回；首次开启显示黄色暂停，缺件报告disabled/accepted=null/scope=null且无fault/error，未接受不完整历史。补交唯一冻结前驱后，脚本零触摸/重开/开关/检查，同一前台PID观察暂停/引导撤下及设置绿色（用户可能仍在导航，非无人干预结论）。最终完整重开PID改变，报告ready、来源healthy、freshAtLoad=false/scopeEdited=false、接受2记录，范围指纹和accepted/view默认几何与独立oracle一致、无待处理，完整6输入及缺件报告摘要不变。详见[结果](docs/LATE1_RESULT_2026-12-05.md)，ignored .local/test-followup/20261205-late1保留证据。仅USB受控交付，不是坚果云乱序通过；缺笔记/中性种子整份迟到/已有工作迟到等主题余项仍未测。rw1及NC1不重跑，未改生产源码/候选，未完整check或提交推送发布。
  - **TEST-NOTE1（SC-18，P1，缺笔记/补齐/重开限定技术通过，待用户体验验收；2026-12-05）**：完整bootstrap+2条父子记录先到，known files中的Synthetic/A.md暂缺；本地预检与真机均held/waiting-note、共享scope.accepted=null、原2笔记/5节点保持。顶层ready及本机accepted空基线不代表共享接受；原误判断言已修正，失败保留，非产品修复。固定f308候选，独立iPad空库9文件安装读回，无预填data或坚果云。只补交A并读回，原5文件不变；脚本零触摸/重开/开关/检查，同一前台PID等待及引导撤下，恢复3笔记/7节点，共享操作仍原2条、无部分修复发布。完整退出重开PID改变，最终报告ready/healthy、无故障或待处理、freshAtLoad=false/scopeEdited=false，接受2条，范围及accepted/view默认布局与独立oracle一致；完整6输入和缺笔记原报告摘要保持。详见[结果](docs/NOTE1_RESULT_2026-12-05.md)，ignored .local/test-followup/20261205-note1保留证据。用户辅助建库/启用/两次导出，非无人值守或体验验收；仅USB受控交付，不是新坚果云迟到传输/SC-18全部组合通过。57模块及候选/dist摘要未变，rw1案例摘要保持且不重跑，旧现场保留；未完整check或提交推送发布。

  - **TEST-SEED1（SC-07，P1，迟到历史/中性种子让位/重开限定技术通过，待用户体验验收；2026-12-05）**：独立iPad新库固定f308候选，三笔记/三运行文件/标记7文件安装读回，共享目录为0，未预填data或身份。首次建图/开关各一次；交付前报告ready/fresh/healthy、接受1条中性bootstrap、无本机修改，原种子及报告冻结。只新增NC1冻结bootstrap+隐藏B的migration两文件；脚本零触摸/重开/开关/检查、同一前台PID自动隐藏B，A/Welcome和5节点保持，无引导/审阅。原种子保留，共享为2bootstrap+2范围记录、无额外发布。完整重开PID改变，最终ready/healthy、freshAtLoad=false、无故障/待处理，接受2条，范围及accepted/view默认布局与实际种子的独立oracle一致；7内容输入及交付前报告摘要保持。详见[结果](docs/SEED1_RESULT_2026-12-05.md)，ignored .local/test-followup/20261205-seed1保留证据。校验器migration/user误判失败及修正、两次前台守卫零写入停止和只读Node退出均保留，用户恢复前台后续验；未改产品。仅USB受控交付、人工辅助，非新坚果云乱序/全部SC-07或体验验收通过。已有本机工作/种子用户后代迟到仍未测。57模块及候选/dist未变，rw1摘要保持且不重跑，旧现场保留，未完整check或提交推送发布。

  - **TEST-WORK1（P1，已保存布局/迟到审阅/取消及重开限定技术通过，待用户体验验收；2026-12-05）**：独立iPad固定f308候选，三笔记+三运行文件+标记7文件读回、共享初始为0，无预填data/旧身份。首次建图/开启后自动编辑并拖动一次，实际保存Welcome内标题节点组（非预想的整篇根组位置）；原报告layoutEdited=true、接受种子+user布局2条、accepted/view与原始操作一致。预检及实际输入独立回放均要求两方案审阅；exclude_notes/exclude_rules误判断言及PowerShell工具失败保留，未改产品。只新增bootstrap+隐藏B的migration两文件，同一前台PID、脚本零触摸/重开/开关/检查即出现红色审阅，A/B/Welcome及7节点和本机几何保持。用户确认两方案范围/无默认选择并Handle later，未确认方案；取消后无额外决定，完整重开PID改变、审阅保持。最终ready/healthy、held/scope-conflict、layoutEdited=true、无故障/未保存工作，仍接受原2条，指纹和accepted/view精确匹配保存前及独立回放；8内容输入与原报告摘要保持。详见[结果](docs/WORK1_RESULT_2026-12-05.md)，ignored .local/test-followup/20261205-work1保留证据。人工辅助/USB受控交付，非体验验收、三端SC-10排列或新坚果云迟到通过。57模块及候选/dist未变，rw1摘要保持且不重跑，旧现场保留；未完整check或提交推送发布。

- **TEST-AUTOMATION-UX（已恢复；Direct/Restart生成历史两对照及重开保持通过，末次导出人工辅助，自动化待加固；2026-12-04）**：用户明确反复建库/换包/点击/重开/回传报告很累、希望开发测试更自动化，并表示先吃饭。本轮暂停人工验收，保留所有已验/失败库及候选，不要求继续Reload Probe操作，其准备状态未另行确认。实际：已有66合成脚本、生产浏览器DOM/IDB回归和部分Windows原生专项，但本轮首次安装/重启/接入的完整原生操作链仍反复交给用户；期望Codex接管机械准备、操作和取证，用户集中体验判断与少量必要真机抽验。技术优先级建议P1（人工负担阻碍验收，待产品排期）。已只读核对DEVELOPMENT及原生/浏览器入口，未实施自动化改动或启动新测试；旧quality_native_check.py预填data.json，不能作为当前全新三文件安装证据，需在方案中修正。建议优先把隔离Windows真实Obsidian三文件新装、建库、启停/重开、控件操作、断言和报告采集串成可重跑场景，再自动注入历史迟到/缺文件/乱序；复用既有脚本，不把合成通过冒充iPad触摸/系统后台或坚果云交付通过。回归与候选冻结由Codex承担，剩余人工场景按缺口和风险精简；后续方案与实施范围待用户回来讨论，未新增发布/云端/日常库或设备控制授权。


  - **2026-12-03 用户回来后的方案调研（建议，非批准实施）**：用户提供其他AI建议截图，仅作参考；要求优化自动化测试计划，并明确现有Windows电脑+iPad、暂不添置硬件。只读核对活动树TODO/README/DEVELOPMENT/WORKSPACE、续测交接和原生脚本；本轮workspace:check通过，未运行完整check、产品回归或设备测试。推荐先复用现有Windows隔离原生能力，再按收益补iPad自动化；另一方案为先攻Windows→iPad全自动控制，环境不确定性更高，暂不推荐先行。路线尚待用户选择，不把建议标作批准。
  - **建议阶段与交付**：①环境预检及运行清单（候选三文件SHA-256、宿主/依赖版本、独立profile/库、端口/PID归属，先不下载VM）；②首条真实UI场景：三文件新装且无预填data.json，同会话开启与首次开启前完整退出重开两条对照，均使用合成完整共享历史，断言首次引导、自动采用、隐藏B/布局及重开持久性；Windows结果不关闭原iPad异常；③扩展两个隔离实例与本地可控文件传输，覆盖迟到/缺件/乱序、草稿/审阅期间接收、Undo/恢复/旧版保护及提醒去重，记录失败种子，模拟不等于坚果云验证；④统一报告含场景ID/字节身份/步骤/断言/截图/日志/耗时/未测项，失败自动留现场，不靠重试抹掉失败；⑤iPad先做限时可行性探测，成功后接入同一场景与报告，失败则明确阻塞并保留最小真机抽验。用户主要判断提示与操作体验，机械准备/回归/取证由Codex接管；不承诺消除所有人工步骤。
  - **工具边界（2026-12-03官方/作者资料核查）**：[Obsidian Headless](https://obsidian.md/help/headless)是官方服务客户端，不能替代插件UI或坚果云链路；[官方CLI](https://obsidian.md/help/cli)可辅助桌面诊断，须先核对本机版本、隔离实例寻址和支持命令；fit-cli为FIT的GitHub文件同步工具，不是本插件测试框架。[obsidian-integration-testing](https://github.com/mnaoumov/obsidian-integration-testing)可作为隔离实例/版本矩阵候选，先小范围适配评估，不迁移全部既有测试。[Appium非macOS文档](https://appium.github.io/appium-xcuitest-driver/latest/guides/non-macos-hosts/)现支持有限Windows/Linux真机路径，要求iOS/tvOS18+、RemoteXPC及预装或外部WDA；Windows不能用Xcode构建WDA，签名/部署与本机iPad兼容性尚未验证。USB可先作为基线但不能承诺必通、不能把Wi-Fi或Mac一概判为必需。暂不要求购买设备/订阅或安装VM；后续需用户配合的信任配对、开发者模式、签名/安装、USB或特定应用权限，应先说明目的/步骤/影响，再按实际方案办理。原已验结果、失败库及候选全部保留。

  - **2026-12-03 最新决定与实施（覆盖前述路线未选状态）**：用户明确选择先解决iPad自动控制，实在不可行再回退Windows；接受免费本机配置/少量续签维护，随后要求实施。已保存[批准计划](docs/superpowers/plans/2026-12-03-ipad-first-automation.md)及[实施记录](docs/IPAD_AUTOMATION_RESULT_2026-12-03.md)。本轮workspace:check、完整npm run check通过，独立工具10项合成回归通过；Apple设备服务运行、Appium4.0.2/XCUITest13.8.5安装登记完成，只读lockdown配对读取成功，实际iPadOS27.2.1。官方匹配WDA17.2.0已下载/封装但未签名启动；Sideloadly已打开识别设备，等待用户本机选包/登录/签名，不收集密码/验证码。用户另明确同意更换Store版iCloud；旧版安装失败后已恢复原15.11.50.0并安装Apple兼容库，原同步登录/选项需用户核对。网络及残缺安装均有保留证据。新增doctor/smoke与报告工具；scenario当前明确BLOCKED，三轮控制/USB重连/开发者镜像与隧道/Documents准备/安装字节身份及SC-02仍未通过，不以合成回归关闭原iPad异常。有效排障预算120分钟（用户/下载等待不计），当前等待认证不是路线失败。未改生产源码，未发布/推送或操作日常库。

  - **2026-12-03 签名网络故障续查**：用户回报Sideloadly在Obtaining team ID阶段超时并最终os error11001，Files cached for auto-refresh仅缓存提示，未安装成功。只读对照：同一Apple开发者服务域名直连DNS超时，经现有本机代理HTTPS返回200；其他Apple域名也可经代理访问。此结果提示应用网络路径可能未采用可用代理，不证明具体失败请求域名已锁定或签名已恢复。已正常关闭失败窗口，仅对新Sideloadly进程设置现有代理环境变量后重开，未更改系统DNS/全局代理/账号，未强杀。等待用户再次Start的实际结果；WDA签名/XCTest/控制仍未通过。本轮仅网络诊断和进程局部配置试验，未修改生产源码、未重跑产品或工程测试。

  - **2026-12-03 签名进入本地阶段／dSYM封装修正**：用户新日志确认本次团队/设备注册/证书/App ID及7天描述文件步骤通过，不再停在网络阶段；随后SignBinary处理PlugIns内xctest.dSYM的DWARF时失败(-69/-40)。核对旧包确含3个调试文件，为首次封装遗漏。新增可复用prepare_wda.py及2项先红后绿打包回归，合并原10项控制测试后12项本轮通过；生成独立clean候选，ZIP校验及独立新旧包对照证明仅去掉3个dSYM文件，其余13个内容/属性一致，原包与符号保留。用户需重新选择clean IPA再Start，不能复用旧缓存。本轮未修改Clash配置或生产源码；尚未取得新包签名/安装、WDA启动或真机控制通过。

  - **2026-12-03 WDA签名安装完成／进入启动前检查**：用户提供clean候选完整日志，Signing/Packing/Uploading/Installing均100%，InstallComplete和Done明确；只读USB安装条目查询确认设备上存在1个WebDriverAgentRunner。实际签名后bundle ID仅保存在ignored wda-installed.json，不公开账户/团队/设备标识。开发者模式及镜像状态查询被尚未建立的隧道阻挡，保持未知，不按异常推定关闭或未挂载。Windows TUN原生模块加载通过，未创建接口。下一小段由用户在设置→隐私与安全性确认/开启开发者模式，必要时重启并确认；USB保持连接并解锁。等待用户回报后继续开发者镜像、单设备隧道和WDA启动。签名安装通过不等于XCTest、截图/点击、三轮重开、USB重连或产品场景通过。本轮未改生产源码、未重跑工程/产品测试。

  - **2026-12-03 开发者模式与连接基础已验证／WDA安全检查待确认**：用户截图及远程读数均确认Developer Mode开启。单设备RemoteXPC隧道已发布且activeTunnels=1；解决本机PS5.1数组筛选、系统保留端口及子进程powershell搜索路径问题，使用动态loopback端口，只针对已验证iPad。专用Appium就绪；独立Python环境pymobiledevice3 11.69.0安装完成，复用已有RSD隧道下载iPadOS27 Cryptex1 DDI，Apple TSS成功并mounted successfully/exit0。已只读取得WDA实际描述文件到期2026-12-10 20:33:13 Asia/Shanghai。首次仅启动WDA/读取尺寸的会话尝试返回500，设备错误明确为系统Security拒绝（签名/entitlements/尚未显式信任之一），未拍截图、未请求启动Obsidian；不能缩写为已定因未信任或控制通过。现仅请用户设置→通用→VPN与设备管理确认签名账号信任/验证；等待结果后重试。未修改生产源码、未重跑工程或产品回归，连接基础通过不替代实际控制/三轮/重连/SC-02。

  - **2026-12-03 信任后真实WDA连接通过**：用户截图确认开发者受信任、WDA Verified。刷新设备信息仍为唯一WDA、开发者模式true、镜像挂载1。首次重试已启动WDA进程，但设备8100未就绪后超时；仅读取WDA命名崩溃报告未找到文件。随后带WDA定向日志的重试成功，读到1194×834且自有会话关闭；再连续2次建会话/读尺寸/关闭均通过，3份成功结果分别保存在ignored bootstrap-rounds。首次超时原因仍未定，不据后续成功宣称根因修复或冷启动/USB重连稳定；未读取或使用Sideloadly私钥，未因外部签名假说更换包。未截图、未请求启动Obsidian，三轮连接不等于三轮点击/滚动/重开。已准备本机控制配置，syntheticVaultConfirmed仍false；现请用户仅在此iPad新建KM Automation独立空库，已有同名库则先停，不覆盖日常/既有测试库。后续由Codex准备合成笔记并校准控件，再执行控制短验。没有新生产源码、工程回归、发布或日常库操作。

  - **2026-12-03 专用空库与真实控制三轮通过**：用户截图确认新建KM Automation空库。仅在该库写入1篇7095字节合成标记笔记，AFC读回SHA-256一致；未遍历/读取其他库。前台md.obsidian、库名和可见标记经原生UI核对后才开启合成库控制确认。新增滚动位移断言，要求同一可见Synthetic section编号标题实际移动超过30pt，不能以手势应答当通过；11项Node+2项打包回归通过。真实smoke报告2026-12-03T13-40-09-340Z-4416确认连续3轮标记点击、内容位移、完整退出重开及9张合成库截图均完成，关闭仅本次会话；代码复查未发现新增重要回归或隐私问题。USB拔插恢复尚待用户配合后单独复测，不能据三轮推定通过。尚未向库安装插件三文件，installedHashes与SC-02产品场景仍未验证；scenario保持BLOCKED，原iPad首次开启异常不关闭。无生产源码、日常库、推送或发布改动。

  - **2026-12-03 USB实际拔插后的恢复复测通过**：用户确认已拔插并解锁。只读配对仍匹配，Appium就绪；旧隧道日志记录拔线SSL读取失败、注册表activeTunnels=0，未自行恢复。核对命令行后仅停止本任务旧隧道，保留日志，经管理员确认重建单设备隧道，activeTunnels=1；开发者模式true、镜像挂载1，无需重装或重新挂载。doctor报告2026-12-03T13-57-14-904Z-44424通过，复测2026-12-03T13-57-27-090Z-8828再次3轮实际滚动/点击/退出重开及9张截图通过；独立聚合证据标明reconnectRecoveryVerified=true、automaticReconnect=false，不修改普通smoke自身“不证明重连”字段。本轮13项工具回归、安全路径及290文件公开边界检查通过，非全面安全审计。下一步仅新合成库三文件安装/字节核验与SC-02，仍不判产品或体验通过。

  - **2026-12-03 三文件安装与Direct首次接入校准**：新增受保护的installFreshRuntime及设备安装入口，拒绝非本轮三明确库、目录遍历、已有插件、旧data/额外文件、预启用/未知启用列表、变更候选或损坏读回；7项安装负例/正例先红后绿，结合原11项Node及2项Python，本轮20项通过。KM Automation实装报告2026-12-03T14-02-23-301Z-install-41368读回三文件与冻结1d4082db一致；后续发现启用列表含插件而原生Switch仍value=0，纠正关闭状态误判，保留库，不断言首次启用顺序。Codex已通过实际Manage vaults命令另建本地KM Automation Direct 1203；空库检查后写入合成标记、A/B/Welcome和全新生成的完整共享历史，再装仅三文件，全部读回、启用列表空及无data.json均有证据。首次启用插件、打开图谱见引导与Later，同会话Later→设置开启同步一次后自动采用Synthetic/**、隐藏Synthetic/B.md，无方案选择且绿色。14:43:15Z实际导出报告为ready/fresh/healthy，未编辑、无草稿/故障；来源范围指纹及accepted/view布局groups均与合成来源完全一致。该来源为1条全新合成scope记录，非原失败库22条历史或原左上布局，不借此关闭旧异常。Direct已执行完整退出重开，新的重开报告及Restart前置重开对照仍待完成。WDA动态WebView出现失效引用和不可靠可见性值，普通tap并非均有效；同点W3C触摸已成功导出报告，完整可重跑scenario仍BLOCKED。无生产源码/旧库/云端/发布操作。

  - **2026-12-03 Direct重开证据与用户暂停**：实际14:52:05Z新报告晚于14:43:15Z接入报告，freshAtLoad=false、origin/preOrigin仍fresh且healthy、状态ready无故障；scope接受指纹及accepted/view布局groups与同一合成来源逐一相等。确认Direct限定路径重开保持技术通过，原22条失败历史不关闭。诊断区折叠项用已校准坐标mobile:tap、导出按钮用标准W3C触摸，已自动滚动/展开并获得新报告；首轮定位失败及旧报告时间拒绝逻辑保留，完整scenario仍BLOCKED。准备另一库时前台守卫检测Obsidian已不在前台，停止后未截图或操作其他应用。用户明确“先离开一会，回来再继续测试”，据此暂停真机测试，保留KM Automation、Direct及所有证据；Restart库尚未创建，其首次同步前重开与其他组均未执行。回来后先确认USB/解锁/准确库名，恢复自有连接后从Restart对照续测，不重做Direct或改旧库/云端。当前20项工具回归与安全/公开边界检查通过，未运行新的生产全套check、未发布/推送。

  - **2026-12-04 用户返回后的Restart对照**：用户确认USB连线并要求继续，解除前述暂停。workspace:check通过；旧Appium/隧道均退出，核对发现旧launcher PID已被其他应用复用，未停止该进程，保留日志后新建自有单设备隧道与Appium。最新doctor报告2026-12-04T00-53-45-443Z-36508通过，配对/OS匹配、开发者模式true、镜像挂载1。Codex自动创建本地KM Automation Restart 1203，空库/未启用/无旧data门禁通过，写入与Direct相同合成笔记、完整生成历史和冻结1d4082db三文件，全部读回一致。首次图谱引导→Later→首次同步前完整退出重开→设置仅开启一次同步；01:06:04Z报告确认freshAtLoad=false而origin/preOrigin仍fresh、healthy且uncertain=false，状态ready，无故障；来源范围指纹、accepted.snapshot.groups和实际view.groups均匹配来源。接入后再次完整重开，用户最后仅手动点一次Export sync status，01:16:55Z新报告同样逐项匹配，记录该限定对照及持久化技术通过，非全自动/体验验收。诊断折叠项/导出点击多次定位失败、旧报告被时间守卫拒绝均保留；下一步优先加固控件命中与可重跑runner，而非交给用户重做产品流程。20项工具回归与安全/公开边界检查本轮通过；未改生产源码、未跑新完整check或云端/旧库/日常库操作，未提交推送发布。原22条失败历史仍未复现/定因，general scenario保持BLOCKED。

  - **TEST-IPAD-TAP-INTERMITTENT（用户反馈，归因未定；2026-12-04）**：实际：用户补充iPad Obsidian有时手动点击按钮也需数次才能生效；后续明确在插件设置Advanced & recovery折叠项也需手动多次点击；是否忙碌及复现频率仍未量化。侧栏收起导致库名守卫停止另记，不当作按钮无响应。期望：按钮能可靠响应，卡住时Codex及时通知用户辅助，减少排障等待。优先级待定，先纳入测试流程观察；不据此认定Obsidian、系统、插件或WDA根因，也不把此前自动定位失败全部归于宿主。最新协作约定：自动操作后先核对实际状态或新文件/新报告；有限定位排查仍未生效且需要人工时，及时说明当前页面、具体按钮、预期变化，请用户辅助。开关、Confirm/保存等可能改变状态的动作先查结果，避免盲目连续点击；人工辅助逐项计入证据，不宣称无人值守通过。本条仅记录用户观察与约定，未运行新测试、未修改生产代码或替用户验收。

  - **TEST-IPAD-REPEATABLE（有辅助可复跑脚本完成） / TEST-IPAD-ORIGINAL22（两条原历史对照完成，精准复现未成功；2026-12-04）**：可重复的有辅助脚本已交付；原22条历史Direct/Restart对照完成，旧异常未复现，精准复现/根因仍未完成。见[脚本说明](scripts/ipad/README.md)、[执行清单](docs/superpowers/plans/2026-12-04-ipad-repeatable-original22.md)和[结果](docs/IPAD_REPEATABLE_RESULT_2026-12-04.md)。原22条scope操作+1个bootstrap+3篇合成笔记按固定摘要冻结，独立身份回放，源最终读回未变；候选1d4082db三运行文件安装读回一致，无旧data/身份。脚本持久化动作意图，危险动作仅发一次，--resume观察后续跑，人工辅助计数；库名/自有标记守卫、设备互斥锁、阶段报告名/哈希基线、独立oracle重算、严格来源/状态/布局与有效PID验证。独立静态审查所列问题已作一轮修正，新增用例先红后绿，37 Node+2 Python共39项通过；安全/公开检查、22个iPad工具文本检查、workspace:check通过，未跑新生产完整check。原历史Direct及首次同步前完整重开Restart均接受22条记录，范围排除B且accepted/view布局匹配独立回放；两条接入后重开再次保持，4份新报告各自留证（Direct最初接入在阶段哈希基线加固前，保留原时间证据）。来源均fresh/healthy/uncertain=false，原失败诊断为fresh=false/uncertain=true，报告内构建摘要与宿主版本相同；正常重开不足以触发原异常，不能称修复或用户体验通过。导航/侧栏/折叠/导出由用户部分辅助，明确非无人值守；缺控件最多3次滚动后停止，当前视口仅1194×834横屏。原失败库、日常库及云端不动，未提交推送发布。下一调查缺口是原首次加载来源状态/持久化条件；本轮不人为篡改来源来冒充原故障复现。

  - **TEST-IPAD-ORIGIN-STARTUP（首轮调查完成；已复现诊断签名，iPad原始触发事件仍未证实；2026-12-04）**：用户批准继续来源/持久化调查。见[结果](docs/IPAD_ORIGIN_STARTUP_RESULT_2026-12-04.md)及scripts/ipad/origin-startup-check.mjs。实际执行生产entry捕获fresh，源/entry摘要匹配旧诊断，固定原22条输入做13个独立身份/内存后端对照，逐例共享字节哈希保持。5例完整匹配旧ready/无故障/无接受/无草稿/两份来源fresh=false uncertain=true/编辑标记全false/local-work-review签名：已有空配置、已有UI配置、首次来源静默写入失败后UI自动保存并重开、同意前标记丢失、标记失效。正常Direct/重开、无重开的静默失败、抛错、绑定来源单独丢失、采用后pre-origin丢失及真实范围编辑均得到对应不同结果；13项断言通过，既有来源策略/宿主回归通过。只读本机Windows Obsidian 1.15.1实际程序包API，并注入模拟存储异常，确认API可吞写入异常、插件首次pre-origin未读回确认；这是具体候选缺口，不证明iPad发生配额或存储故障。前两次实验装配失败均保留，未冒充产品结果。未改生产逻辑、来源保护或候选，未操作旧库/日常库/云端或连接iPad；原首次输入未留证，多条路径同签名，原根因未关闭。下一建议为新副本首启前有限只读审计，记录数据/来源存在性、读回和写入顺序；尚未实施，不能从UI-only配置提升fresh。 最终补验：5条匹配路径均恰好给出本地保留B/共享隐藏B并匹配原布局的两方案，只读预览取消不变；完整npm run check通过（66脚本），check后dist三文件仍与冻结候选完全一致。新私有输入对照单独复跑13项通过。

  - **TEST-IPAD-STARTUP-AUDIT（审计实现和四段真机采集技术完成；旧异常未复现/定因；2026-12-04）**：用户确认实施并恢复USB。见[结果](docs/IPAD_STARTUP_AUDIT_RESULT_2026-12-04.md)、[设计](docs/superpowers/specs/2026-12-04-startup-audit-design.md)与[清单](docs/superpowers/plans/2026-12-04-startup-audit.md)。从冻结1d4082db制作独立68b5350a诊断叠加包，原生产源/候选及全局配置保持；审计不参与授权/来源判定。新增有界固定事实记录、I/O期限/失败状态、严格只读新ID请求、每案例候选身份及断点采集；静态审查I/O无限阻塞与ID类型问题一次修正，新增用例先红后绿。58项工具回归、实际包DOM/IDB联调、完整check（66脚本）和公开边界检查通过。USB重插失效隧道归属核实后已重建，唯一active目标；新a1 Restart副本三文件/原22条fixture读回一致、无预填data或身份。实际4段引擎/审计响应跨3次启动，25→38→61→106条事件前缀完整，无截断/读回不符/不可用；首启无data，来源先写入并读回一致，随后首次引导自动保存UI-only data；同步前重开已有data而pre-origin仍fresh/valid，开启同步时绑定来源与pre-origin读回一致，自动接受22条及原范围/accepted/view布局，接入后重开保持通过。无需手动Export；建库/解锁/建图/Later/侧栏共5个辅助断点，非无人值守/体验验收。原来源丢失未发生，旧根因不关闭；只证明本次带审计正常路径和真实写入顺序。生产dist最终仍与旧冻结三文件一致，无日常库/云端/发布/推送操作。

  - **TEST-IPAD-STARTUP-INTERRUPT（两例限定尝试结案：pre未覆盖，UI恢复技术通过；原异常未复现/定因；2026-12-04）**：按用户批准核查审计等待并实施轻量探针、独立候选、prepared交接、一次终止控制器和直接引擎断言。见[设计](docs/superpowers/specs/2026-12-04-startup-interrupt-design.md)、[清单](docs/superpowers/plans/2026-12-04-startup-interrupt.md)及[结果](docs/IPAD_STARTUP_INTERRUPT_RESULT_2026-12-04.md)。旧审计初始化/onload flush/额外读回确有等待；轻量版产品路径不等待这些I/O，仍不能称零扰动。两实际包DOM/IDB、71项工具回归通过；完整check在最终控制器修正前通过，之后相关工具测试重跑，静态审查缺口单轮红绿修正。固定窄侧栏多行库名误拒绝已修正；ipre完成准备后用户提前误启用并关闭，控制器终态missed，未终止/重开，不补跑。iui监视后首次UI-only写入返回触发一次终止和一次重开，读到标记至停止2297.430ms，停机data见证存在、不同PID/boot，同一重开boot直接读回pre valid/fresh且未uncertain；用户协助打开设置页一次，恢复复用该页而不重复中断。自动启用同步后原22条历史范围及accepted/view布局由独立回放验证通过，无手动Export。pre时机没有覆盖，UI已测秒级窗口未复现原异常，毫秒级/无探针/系统回收仍未排除，原根因不关闭；不替用户宣称体验验收。全部旧现场/候选保留，生产dist三文件仍匹配旧冻结，无日常库/云端/发布/推送。
  - **TEST-PRE-ORIGIN-WRITE（工程加固与独立iPad技术短验完成；原根因未关闭；2026-12-05）**：用户批准首次来源写后读回、失败显式化和保守保护。见[设计](docs/superpowers/specs/2026-12-04-pre-origin-write-reliability-design.md)、[计划](docs/superpowers/plans/2026-12-04-pre-origin-write-reliability.md)及[结果](docs/PRE_ORIGIN_WRITE_RESULT_2026-12-05.md)。创建/mark/bind只有读回相等才提交内存，失败实例禁止后续使用；审查发现重复开启可跳过来源校验，已单轮红绿修正宿主初始化/保存门禁，故障诊断仍可导出。最终23项定向检查、完整check（67合成脚本）、实际包4故障入口及桌面/移动DOM/IDB两组合通过；旧包负对照失败，干净副本脚本通过。f308930c新候选冻结，旧候选保留。用户12-05确认USB并建rw1 Restart，新9e5ee746审计包联调及设备三文件/原22条读回通过，无预填身份/data；设置页恢复逻辑先红后绿修正，最新72项iPad工具回归通过。首次引导及同步前完整重开已取证，26→39条审计跨2启动，来源valid/fresh保留且读回无不符；AX设置导航仍不稳定，用户辅助启用/建图，runner先观察实际启用并复用设置页。用户正常手动开启一次同步并关闭设置，runner只读核验后完整重开：五段审计26→39→64→65→111跨3启动，逐段前缀一致，读回不符/不可用均0；接入及重开均接受22条，范围与accepted/view布局匹配独立回放。两份来源fresh/healthy且uncertain=false；runner4次辅助恢复、非无人值守，不替用户确认体验验收。即时读回非物理落盘保证，原异常未定因，不从UI配置提升fresh，无自动重试或来源修复，无日常库/云端/提交推送发布。
    - **TEST-IPAD-SETTINGS-OCCLUSION（用户反馈，自动化待完善；2026-12-05）**：用户确认仍在rw1，但打开设置会遮住左下库名；要求设置页与底部库名同时可见不符合真实界面。技术优先级P1（自动化阻塞）。未据此归因Obsidian按钮问题或取消通用点击守卫。已通过专用库标记/候选三文件/新随机只读请求/同一前台PID验证当前加载的rw1审计引擎，boot2/40事件，未接受历史；只读取证不要求可见库名。设置页自动点击的通用安全身份机制尚未完成，本例请求用户仅手动开启一次同步后关闭设置；runner只读核验接入状态，不重发开关。72项工具回归通过，本例在人工辅助后接入及最终重开断言通过；通用设置页自动点击身份机制仍待办。

- **TEST-HANDOFF-20261203（用户要求交接，文档与本机索引已校验；2026-12-03）**：后续验收交给下一位coding agent；先读[续测交接](docs/TEST_ACCEPTANCE_HANDOFF_2026-12-03.md)，本机完整操作/候选/证据索引在ignored `.local/handoffs/20261203-next-agent/HANDOFF.md`。SC-27及已报冲突流程保持用户通过；剩余7组为建议归并，首选全新第二端自动采用，尚未启动。当前工作区与dirty候选保留，交接不新增推送/发布/日常库操作授权。 2026-12-03新agent查收：已核对当前TODO/README/WORKSPACE、续测交接及结果末尾；workspace:check本轮通过，活动分支/HEAD与交接一致，89fef8e0候选三文件及运行ZIP的SHA-256与交接一致；Git现场102条dirty/untracked、0条staged。SC-27沿用既有用户通过记录；7组仍为建议，优先全新第二端自动采用，尚未启动。此次未重跑完整check或设备测试，未改源码/候选、测试库/云端或发布。

- **ACCEPT-REMAINING-INVENTORY（剩余验收盘点/建议分组，未新增执行承诺；2026-12-03）**：用户询问后续测试数量。按当前TODO、40场景索引与实际原生结果去重，建议剩余人工验收归并7组，而非将40场景逐项转交用户：①全新第二端自动采用与首次引导SC-01/02/33；②迟到历史/下载未齐及补齐保护SC-07/10/18；③拖动或设置草稿/审阅期间收到新范围SC-16/25；④跨范围Undo/Redo与保留分支恢复SC-31/32；⑤旧配置升级/旧版本兼容保护SC-05/06/30；⑥范围影响摘要、全空及空标题/失效规则短验SC-23/24和SCOPE-IMPACT/EMPTY-HEADING；⑦窗口关闭与提醒去重短验SC-34/35（含PC滚动未报部分）。这是按主题合并的建议人工清单，非声称每组只有一步或所有40场景都有完整原生证据；后续准备/授权边界仍逐项确认，不自动操作设备/云端/日常库。旧完成态窗口等兼容入口归第⑤/⑦，不另加重复整轮。自动化故障注入、第三端乱序/预算压力、正式发布字节核验由Codex负责，不要求用户逐条重跑。已通过纯范围冲突、范围+布局并发、同范围同组布局冲突、SC-27及既报后台/保存路径保持通过。G3独立新人试用已明确后置、Android/iPhone不计本轮；发布准备不是新增原生功能测试。
  - **2026-12-05坚果云配置复用答疑（只读核查，未执行复制/同步）**：用户提出复制旧测试库nutstore-sync文件夹复用登录，并询问人工负担。已只读核对PC旧独立库插件1.6.2的文件名及JSON键结构，不输出账户/凭据值；存在data.json（登录/remoteDir/自动触发/过滤等）和data.local.json（本机同步策略/模块等）。官方同版本设置服务/定义确认这些分工；因此可评估复用授权配置，但不保证复制后会话仍有效，不能只换remoteDir就忽略本机策略与自动触发。建议保持新库插件未启用，在副本先禁用自动触发、设置专用新远端及正确同步策略/过滤，再做登录有效性与连接测试；同场景PC/iPad指向同一远端，不同场景隔离目录。Knowledge Map仍仅安装三运行文件、不复制旧data或设备身份。后续登录/授权及无法可靠自动操作的目录选择/同步确认由用户少量辅助；其余准备/普通触发/完成核验优先自动，但坚果云UI控制尚未实测，不承诺全自动，不以直接WebDAV上传冒充插件端到端。未连接云端或修改旧库配置。
  - **2026-12-05去重复核（建议，未批准新一轮实施）**：原7组中的第1组已取得USB准备的独立iPad首次接入/前后重开技术证据（原22条及新加固候选），但最新候选的坚果云真实首次交付/往返及用户体验尚未据此通过。因此当前建议计为“1次新候选真实链路收尾＋6组主要剩余主题”：迟到/缺件补齐、编辑或审阅时接收、跨范围Undo/分支恢复、旧配置/旧版兼容、影响摘要/全空/空标题与规则、关闭/提醒去重/PC滚动缺口。组数不是按钮数，不重复已用户通过的范围/布局冲突及SC-27整轮；新候选仅补受影响路径。下一步优先在独立测试库做坚果云PC→iPad→PC往返（核对候选身份、首次交付/一项变更、最终双端保持），再以本地受控传输完成迟到/缺件/编辑中接收的故障注入，选关键路径补真实坚果云验证。并发接收/跨端结果需要云端链路证据，窗口/影响摘要等本机短验不用全程开云；不删除或破坏云端历史来制造故障。67工程脚本不等于新增67项人工操作。设置遮挡身份改进与原偶发异常观察另列工程待办，不无限增加用户测试；本轮只盘点及记录建议，未新运行测试或操作云端/设备/日常库。
  - **2026-12-05 WORK1后盘点（数量与下一步建议，未批准新场景执行）**：用户再次询问剩余数量及下一步。当前NC1真实往返已限定技术通过，迟到/缺件主题已新增LATE1前驱缺件、NOTE1缺笔记、SEED1中性种子让位、WORK1已保存布局保护四条限定原生路径；不再按旧交接将这些重新排入。建议后续主线按5组组织：①编辑/设置草稿或审阅期间接收；②跨范围Undo/Redo及分支恢复；③旧配置升级/旧版兼容；④影响摘要/全空/空标题与失效规则；⑤关闭/提醒去重及PC滚动缺口。5是去重主题数，不是5个动作或全部场景已通过；本轮建议完成这5组后统一复盘，不按每个迟到排列不断追加人工轮次。SC-10种子用户后代重新激活/三端排列和真实坚果云特殊到达时序仍明确未测，列工程补充与风险边界，不能据此宣称迟到主题全部完成；关键跨端接收/收敛仍需相应真实链路证据，可并入对应组。下一建议先SC-16审阅窗口打开时收到新的共享决定，验证旧token确认不能生效、刷新当前历史及本机工作保持，再补SC-25草稿/拖动接收。统计P2、设置页自动化守卫与原偶发异常继续单列，不混作新增人工整轮。此次仅盘点/更新清单，无新设备/云端操作或产品测试。

- **SCOPE-OFF-PERIOD-CONFIRM（P1，本轮原现场修复已用户验收完成；2026-12-03）**：用户iPad重复Confirm仍local-layout-draft，Welcome左上变竖排。旧包宿主RED锁定scoped token额外basis覆盖通用basis导致fresh token必拒；修正后RED再锁定pending layout遮蔽typed范围审阅；真实插件重开RED证明durable草稿仍在但store.groups空、画面自动竖排。现额外校验改scopedBasis并保留双校验，typed review优先，graphReady在active草稿时先安全投影再resume。完整check/clean各66脚本通过；取消/新草稿/外部epoch拒过期token、明确确认转审阅、重复唤醒同pendingID、选择收敛通过；生产bundle桌面/移动DOM草稿取消重开、两方案无默认选中、明确选择、对端收敛及重开通过，原范围浏览器双模式通过。89fef8e0三文件候选和旧6bab包分别保留，renderer/edit/store摘要未变。原生现场保留，下一步两端仅换三运行文件重载，先核对iPad恢复左上草稿再确认一次，出现范围审阅先截图不选；不重建场景、不删data/历史、不先云同步。工程验证不代替用户验收，未commit/push/release。 2026-12-03 16:02–16:05用户回四图：两端测试库均换三文件，iPad重开Welcome恢复左上、仍A/Welcome和黄字；草稿预览仍左上，Confirm一次后同步设置及图谱均转红字A layout conflict needs your decision，Review range and layout可见，图谱仍A/Welcome且Welcome左上。登记对应两段原生行为验证；不称范围决定、坚果云交付或最终收敛通过。下一步仅打开普通Review range and layout，展开各卡Included and hidden content，核对范围与布局配对并截图，然后Handle later，核对左上图谱及提醒保留；PC与云同步暂不操作。 16:09续验两图：Option 1基于2notes，exclude_rules为整篇Synthetic/B.md，Welcome左上；Option 2基于3notes，exclude/exclude_notes/exclude_rules均空，Welcome右下，两方案include=**、remap=[]。用户按Handle later后明确Welcome仍左上、冲突提醒保留。登记范围布局配对及取消保护原生验证。下一步iPad重开审阅，按内容选择隐藏B且左上方案（本图Option 1），Confirm and save decision一次；完成提示、图谱/Hidden content/状态回报前不云同步。最终选择及跨端收敛未验。 16:17用户按明确选择步骤完成，文字确认图谱不变、仍A/Welcome且Welcome左上；截图Hidden content为Synthetic/B.md，用户确认冲突提醒消失、Layout sync绿色。本机明确选择及结果登记用户通过；完成弹窗无单独截图，不扩展推断新持久记录审计。下一步iPad坚果云完成→PC坚果云完成→iPad再同步，检查PC自动采用隐藏B/左上且双方无提醒/绿色；不再在PC手工选方案。跨端及重开待验。 用户按iPad→PC→iPad同步及核对项回复“两端收敛正常”；据此登记两端均A/Welcome、隐藏B、Welcome左上、无冲突且绿色的往返收敛通过（文字证据，无新增截图/记录审计）。下一步两端完全退出重开Obsidian，核对相同范围布局/无黄红提示/绿色；未执行最终重开。 最终用户回复“两端重开均正常”，按约定核对项登记双端重开后A/Welcome、隐藏Synthetic/B.md、Welcome左上、无黄红提示及Layout sync绿色保持；本轮原现场修复验收完成。保留前述失败与分段证据，不扩展为全部项目/平台或正式发布通过。

- **SCOPE-JOIN-AUTO（P1 技术实现/回归完成，待用户验收；2026-12-02）**：已接入安装绑定来源、全新无工作新端自动采用、迟到中性种子让位及真实工作保护；来源缺字段按未知处理。J/C/W/H、真实进程恢复和首次引导浏览器通过。PC/iPad 实际首次接入仍待统一验收，见[本轮结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)。
  - 2026-12-03 Probe接入后重开用户通过：用户按约定核对回复“重开之后全部正常”，登记Graph sync Fresh Probe 1203重开后仍隐藏B、保留A/Welcome及Welcome在Synthetic左上，Layout sync开启/绿色，无首次引导或冲突/恢复提示。文字证据，无新截图/报告或本轮工程重测；同会话首次自动采用、引导撤下及接入后重开这条限定路径已用户通过。原Graph sync Fresh 1203的origin-unverified首次接入仍未定因/修复，不能用已接入后重开覆盖首次开启前重开。后续优先精准核对原顺序：另建Graph sync Reload Probe 1203，仅同1d4082db三运行文件/合成笔记/完整旧共享历史、data自行生成，首次打开图谱观察引导后先不启同步，下一段再控制首次开启前重开；现有库全部保留，不操作云端、不改源码/包。
  - 2026-12-03 17:39–17:40同会话自动采用用户通过：Probe新库点Later后从设置开启一次，无重载。用户明确B自动隐藏、A/Welcome保留、Welcome位于Synthetic左上、无需选择方案；两图佐证设置绿色clean和图谱2notes/无首次引导。回传实际为同步状态报告，freshAtLoad=true、origin/preOrigin fresh=true/uncertain=false且无编辑标记，scope.accepted有22记录、outcome=noop、无草稿/待保存/故障，57模块摘要匹配；Probe身份与原失败库不同、共享map相同。登记SC-02已带完整旧共享历史的首次同会话自动采用及引导撤下通过，不扩大为新坚果云传输或原失败库根因已解决。下一步仅Probe完全退出重开，核对范围/左上布局、绿色且开关保持开启、无首次引导/冲突恢复提示；重开结果待用户。原失败库来源不确定继续保留，未改保护判定。本轮仅文档/私有证据，无源码/包变更或新工程测试。
  - 2026-12-03 17:36首次启动对照起点：用户确认Graph sync Fresh Probe 1203未带旧data.json、由插件自行生成，首次启用并打开图谱即出现带Later的首次同步引导。截图可见A/B/Welcome及未勾选Sync map layouts；登记首次引导显示/开启前默认图谱这段用户证据，不推定已采用或重载持久性通过。下一步在同一会话点Later后从设置开启Layout sync一次，不重载、不编辑范围/布局、不操作原两库或云端，观察自动隐藏B/共享布局/无需选择及引导撤下，并在不重开情况下导出报告作为首次开启对照；自动采用仍待结果。截图仅ignored私有保全，本轮无源码/包变化或工程重测。
  - 2026-12-03 诊断包原生续报：用户换1d4082db重开后图谱仍A/B/Welcome自动排列及红字，第二次重开开关保持开启，Details=local-work-review。新报告57模块摘要匹配当前源码、与旧报告设备身份及共享map相同；origin/preOrigin均fresh=false、uncertain=true，scopeEdited/layoutEdited/restored全false，healthy=true，scope.accepted=null，无草稿/待保存/故障。直接阻断为origin-unverified而非已证实用户编辑，最初失去新端证明的环节仍未知。用户确认手动放三文件后才首次启用，未经过社区版，首次引导未见或记不清；此前确实重开/重载且未编辑。构造输入比较：完整preOrigin正常重载仍pristine；缺失/损坏或已绑定但缺sealed origin均可得到unknown，不能认定某个就是iPad根因。不改未知来源保护、不自动提升fresh、不清现场；SC-02仍未通过。下一小段保留现库，另建Graph sync Fresh Probe 1203，仅同候选三文件/合成笔记/完整共享历史，首次启用打开图谱后不重载，先回报首次开启引导是否出现，不开启同步或保存/拖动。原图/报告仅ignored私有保全；本轮无源码/包变化或新完整check。
  - 2026-12-03 报告分析与诊断包：用户确认首次开启前重开/重载过但未保存或调整。报告为local-work-review、scope.accepted=null，无layoutDraft/pendingSave/故障/超配额；57模块摘要与改前源码一致。原89fef8e0生产包合成宿主直接开启/插件重载后开启均自动采用，未复现物理iPad；不以此否定用户异常。原报告缺origin字段，现仅扩展scope.joinEvidence有界布尔诊断，未改同步判定；目标RED→GREEN、完整check与clean各66脚本、生产浏览器桌面/移动模式通过，独立只读审查无阻断。诊断候选1d4082db三文件已冻结及字节核对，旧89fef8e0保留；源码331项仅host与对应脚本2项变化。下一步仅新临时库换诊断三文件、保留data/身份/共享历史并重开导出报告，不确认方案、不切开关/云同步；SC-02仍未定位/修复/验收通过。见[诊断结果](docs/FRESH_JOIN_DIAGNOSTICS_RESULT_2026-12-03.md)，原件/日志/摘要仅本机ignored证据。
  - 2026-12-03 SC-02首次开启异常（P1技术建议，待定位）：用户按指导在Graph sync Fresh 1203开启Layout sync一次，立即出现Choose the range and layout to keep。截图左侧Option 1为2 notes及Welcome左上缩略图，右侧Work saved on this device为3 notes/Restore automatic layout for this group，未选择且确认按钮禁用。实际未自动采用；期望全新未修改端采用已有共享范围与兼容布局、不把默认图谱当用户工作。用户补充确认Knowledge Map Sync完整复制自原测试库，含既有历史；此操作符合本轮指导，全新仅指本机安装/身份/工作，不要求共享目录为空。保留原两库及新库现场，不确认、不清目录或反复开关。只读追踪表明共享planner审阅与本机origin未验证均可进入该窗口，仅凭截图无法定因，尚无针对实际历史的隔离复现或新修复/测试。下一步Handle later关闭预览，再从Advanced & recovery / Diagnostics导出新临时库同步状态，获取当前原因/接受状态后继续定位。SC-02保持未通过；截图原件仅本机ignored保全于.local/fresh-join-review-20261203/first-enable-review.jpg。
  - 2026-12-03 全新iPad准备用户回报：用户明确新测试库已建立、预期均满足，默认图谱可见A/B/Welcome且Layout sync未开启；据此登记本段起点核对通过（文字回报，无新增截图或私有记录审计）。下一步仅新临时库从插件设置开启Layout sync一次，观察是否自动隐藏B、保留A/Welcome并采用共享Welcome左上布局，Hidden content是否为Synthetic/B.md、开关保持开启且状态无黄红待审、无需选择赢家。原两测试库及远端不动，不手动保存范围/布局或点审阅确认；异常先停留回报。自动采用、开启后引导撤下及重开仍待用户；本段未运行新工程测试、修改源码/候选或操作设备/云端。
  - 2026-12-03 续测启动：用户明确要求继续测试，先进行SC-02全新第二端自动采用；采用全新iPad临时库 Graph sync Fresh 1203，保留原PC/iPad测试库及远端。第一段指导仅按原路径复制合成笔记、完整 Knowledge Map Sync 和89fef8e0三个运行文件，不带旧data.json/设备身份/其他配置；启用插件并在Layout sync关闭时检查默认A/B/Welcome图谱，不保存范围或拖动。临时库无需另配坚果云，本段为完整记录先到的首次读取准备，不算新直连传输证据。尚无用户操作回报，准备/自动采用/首次引导与重开均未登记通过；其余6组仍为建议。
  - 2026-12-02 首次真实传输反馈：PC 已开启 Layout sync，截图显示绿色 Shared files are written；PC 坚果云上传及 iPad 下载均 100%，列表可见相应 scoped-v1/bootstrap-v1 记录、Synthetic/A.md/B.md 和 Welcome.md。iPad 17:06 截图仍为 Turn on layout sync 未勾选；用户确认文件已到齐。按截图/用户回报记录传输段完成，尚未执行 iPad 自动采用。下一步先默认建图确认 A/B，再只开启 iPad 同步，核对自动生成 B 排除规则及无赢家选择；PC 保持不变。
  - 2026-12-02 iPad 起点再确认：用户明确旧 data.json 删除后才首次启用插件；附图显示插件目录仅 main.js/manifest.json/styles.css，新 iPad 库文件列表为 0 files, 0 folders，尚未新建笔记或修改范围/布局。已确认按全新未修改接收端继续，无需反复证明/清理。下一步从 PC 开启布局同步并经坚果云依次上传、下载，先让笔记和共享记录到达 iPad，再核对开启前默认图谱；尚无共享接收结果。
  - 2026-12-02 首次接入验收进行中：用户报告两端新库共用新远端 /graoh-sync-20261202/，iPad 删除旧 data.json 后才首次打开并启用插件。PC 已在 Add exclusions 选择 Synthetic/B.md 并 Save and apply；截图显示规则仍在、B 已隐藏。只读核对 PC 配置确有该 note 规则、include=**，Knowledge Map Sync 尚不存在；符合图谱同步仍关闭。下一步仅开启 PC 图谱同步、按 PC→iPad 传输、核对 iPad 开启前默认 A/B 可见；自动采用尚未执行，不标为通过。
  - 2026-12-02 用户首轮反馈：替换 PC/iPad 三文件后原同步开关已开启，按 PC→iPad 坚果云传输，两端布局一致且无弹窗。按用户报告记录旧库升级/续用现象，符合保留授权及无分歧不打扰的规则；尚未确认两端原始范围是否不同或移动端是否真正全新，不记为 SC-02 全新端自动采用已通过，也不凭原布局一致证明本轮有新布局传输。
  - 2026-12-02 验收指导补充：用户要求详细区分旧库升级与首次采用；已补一次性新 iPad 临时库方案，只复制测试笔记/共享记录和三个运行文件，不复制旧配置。临时库无需另配坚果云；首次读取与实际双向传输分开记录，尚无新增用户操作结果。
  - 2026-12-02 测试准备咨询：用户拟 PC 也另建库并复制两个插件目录和 Synthetic，尚未执行。已说明 Synthetic 可原路径复制；图谱仅用候选三运行文件，不带旧 data.json/整个 .obsidian/旧共享历史。其他插件身份未确认，不推定其配置可整包复用；若两端都重建并做真实传输，使用共同的新空远端测试目录，原库/原远端保留。
  - 2026-12-02 新库准备阻碍：用户截图称 PC 新库无插件侧栏。只读核对发现文件侧栏已开、appearance.json 的 showRibbon=false，community-plugins 已列 knowledge-graph-smoke/nutstore-sync。已备份该单文件并仅恢复 showRibbon=true；未改插件配置/同步身份或笔记。原生界面实际刷新及插件命令加载仍待观察，不计首次同步验收通过。
- **SYNC-SCENARIOS（P1 核心技术门禁已执行，真实跨端组合待验；2026-12-02）**：40 项逐条映射到已执行脚本和未测范围；未穷举所有交错或替用户通过。65 合成脚本、真实磁盘四点中断、浏览器及干净重建证据见[本轮结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)。


- **SCOPE-SYNC（P1 技术完成，待统一设备验收；2026-12-02）**：布局同步默认连同 include/exclude/exclude_notes/exclude_rules/remap；范围、对应布局和图谱依据成套接受，保留原组级冲突与恢复。全新端自动采用，有本机工作/并发才审阅；缺记录、缺笔记及旧端新增写入保护。外部配置先本机审阅，不广播为普通保存。H 已验证结构演进、关闭期间修改、完整恢复/整理/兼容导出；独立审查三项已修复。新候选 a4b385e4…980aa8d 与证据见[结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)，未改日常库或发布。
- **SCOPE-JOIN-RECOVERY（P1，原现场冷重开恢复已用户通过；全新第二端完整接入仍待验，2026-12-02）**：用户的 a4b385e4 候选在 iPad 全新库下载完成、Later 后从设置启用同步，先绿后红，B 已隐藏；SC-02 原生稳定接入不计通过。原诊断 faulted=false、配额未超限，但旧 lifecycle 未记录 cause。已在生产 bundle/真实 Worker/IndexedDB 复现 scope-prepared-changed 被误当恢复故障；仅将该隔离建图失效转为可重试等待，真实错误仍进入恢复并拒绝后续写入。新增安全有界 recoveryReason/范围接受凭据摘要。RED/GREEN、最终 check/clean（66 脚本）、真实浏览器两模式、独立复核通过；原生最初异常仍不能由旧报告唯一认定，原现场换包冷重开、B 隐藏及布局一致已获用户确认；不等于新机完整 SC-02 通过。新候选 99ce4c8e，原包和测试库保留，不删配置或共享文件。见共享范围结果末节。

- **SCOPE-BACKGROUND-IDB（P1，用户已报告场景验收通过；2026-12-02）**：99ce4c8e 原库切 Safari 返回出现 sync-idb-transaction-aborted，手动 off/on 后 clean。新报告导出在 off/on 后，ready/faulted=false/无待办且配额正常；回传三文件匹配原候选，共享记录协议/内容摘要有效，B 规则完整且 B.md 仍在，不能由 ZIP 核验私有 IndexedDB 或红字时全部记录。实际 bundle + 真实 IDB 的一次 readonly abort 已复现相同恢复状态、faulted=false、接受凭据不变；仅在存储 adapter 对无验证错误的隐式 readonly abort 新事务重读一次，丢弃部分结果；create 不重试，持续失败或预算/结构验证仍报错。最终 check/clean（66脚本）、两模式生产浏览器、部分游标/持续失败/预算/写中断/不覆盖检查及独立复核通过。新三文件候选 86e45676 已冻结，99 原包保留；用户现确认在原库替换 86 候选后，冷重开正常、B 隐藏且布局同 PC、开关不跳页，Safari→微信→Obsidian 后始终绿色 clean；按这些已报告场景关闭，继续范围同步验收。不扩大为全部 iPadOS 暂停/长期后台场景通过；OS 中断成因仍不唯一认定。

- **SCOPE-ACCEPT-REVERSE-NOTE（功能结果用户通过，提示体验另列；2026-12-02）**：用户在 iPad 移除 Synthetic/B.md 隐藏规则，B 本机恢复并到绿色 shared-written；先 iPad 坚果云上传再 PC 接收完成，PC 自动出现 B，Hidden content 规则消失，无需实际手动选择赢家。八截图本机保全。途中 user 报告 scoped-input-changed 红字自愈及 PC 短暂冲突提示；不将最终收敛扩大为全程无提示或体验全通过，见 SCOPE-TRANSIENT-FEEDBACK。

- **SCOPE-TRANSIENT-FEEDBACK（P1，按两端已报告保存及双向采用场景用户验收通过；2026-12-03）**：用户PC每次Hidden content保存均scoped-input-changed，返回图谱/设置才恢复，先前iPad同类；标题整分支及双向同步最终结果已通过，不能当全程体验通过。已用真实宿主及实际bundle DOM重现：scoped pending facade 的 attempts=[]，旧归属只查legacy attempts，使自有新范围文件的active-I/O回声增外部epoch，保存返回held，UI保留dirty阻止后台完成。现在仅内部scoped writer、当前pending ID、精确目录/文件形状及当前I/O同path create/modify认自身回声；仍读回哈希/二次扫描，其他既有路径和I/O结束后的同path仍使保存失效，待办ID保留。另编辑中用editing文案替代已保存待审，真实草稿/故障保持。RED/GREEN、最终check/clean66脚本、桌面/移动模式留在设置页连续三次保存、标题完整分支、接收事件自动采用无冲突提示、旧IDB/滚动/点选/Undo及独立复核通过；新438169b4三文件包冻结，旧86保留。2026-12-03用户确认两端替换并重开不改变图谱，PC Remove后editing黄字、Save直接绿色shared-written，无红字，A标题恢复且图谱无冲突提醒；按此PC单次解除规则场景登记用户通过。后续用户调整流程：PC重新添加A主线并传到iPad，继而Select again替换为B补充/观察并再次传输，两端图谱、规则及同步状态一致，全程无冲突提醒，按这两条路径用户通过。后续iPad移除B观察规则，Save直接由editing转shared-written、观察恢复；iPad→PC传输后规则自动移除且观察恢复，全程无冲突提醒。结合PC多次保存及双向采用结果，按已报告路径关闭本P1；不扩大为全部并发/文件监视器交错保证，保留原库。

- **SCOPE-ACCEPT-IPAD-SAVE（用户验收通过，2026-12-03）**：用户在iPad移除 Synthetic/B.md › 补充 › 观察规则，editing黄字在Save and apply后直接绿色shared-written，图谱恢复观察；iPad先上传、PC后接收，PC恢复观察且Hidden content自动无规则，用户确认全程无冲突提示。五图本地保全；按已报告场景通过，无新增工程测试或源码修改。

- **SCOPE-ACCEPT-CONCURRENT-RANGE（已报告并发范围冲突完整流程用户验收通过；2026-12-03）**：共同无规则起点，PC排除整篇A仅见B/Welcome，iPad排除整篇B仅见A/Welcome；PC→iPad→PC交换后最初误入文件检查状态，经SCOPE-CONFLICT-ENTRY修补。两端换6bab6239重开均恢复Review range and layout，PC打开两方案、Handle later保留B/Welcome及提醒，iPad图仍A/Welcome，按已报告路径通过。用户再展开两卡：本次Option1的exclude_rules为note Synthetic/B.md（保留A/Welcome），Option2为note Synthetic/A.md（保留B/Welcome）；其余include **、exclude/exclude_notes/remap空、version1，两份范围准确保留、无合并。用户明确未选未确认，截图确认按钮禁用；详情核对通过。用户随后确认排除B方案：弹窗自动关闭（非此前预期的完成提示驻留），PC只见A/Welcome，Hidden content为Note Synthetic/B.md，Layout sync绿色shared-written，用户明确无问题无冲突；登记本机决定效果通过，未记驻留完成提示通过。用户完成PC→iPad→PC决定传输：iPad冲突提醒自动消失、图谱A/Welcome，Hidden content为Note Synthetic/B.md，绿色Layout saved on this device. No changes are waiting；最后PC再次同步无冲突，两端一致，按此次范围冲突准备/交换/预览/取消/明确确认/接收收敛完整路径关闭。PC上传图可见1条scoped操作文件；未只读校验此次决定原件或私有接受凭据，未扩大为手动布局几何、其他选择顺序、iPad独立确认或全部40场景通过。后续用户明确确认PC/iPad分别重开后规则、图谱、同步开启及绿色状态保持，无旧冲突提醒，六图保全；决定后双端重开也用户通过，见SCOPE-ACCEPT-DECISION-REOPEN。

- **SCOPE-ACCEPT-DECISION-REOPEN（用户验收通过，2026-12-03）**：6bab6239本次范围决定跨端收敛后，用户确认PC和iPad分别重开Obsidian，均仍显示A/Welcome、B隐藏，Hidden content仍Note Synthetic/B.md，Layout sync仍开启且绿色Layout saved on this device. No changes are waiting，旧冲突提醒未重现。两端各三图本机保全，按已报告的一次双端重开持久性关闭；不扩大为长期后台、反复故障注入、手动布局几何或全部40场景通过。无需重复本条已通过流程。

- **SCOPE-ACCEPT-RANGE-LAYOUT（已报告范围/布局并发处理与跨端收敛用户验收通过；2026-12-03）**：按既定Review Focus续验PC改范围与iPad拖旧范围并发。共同起点6bab6239、A/Welcome、排除整篇B、绿色无冲突。用户确认PC用Select again改为排除整篇Synthetic/A.md并Save，图谱B/Welcome，规则截图一致；iPad不改范围，在Adjust layout模式把Welcome向左拖开、结束并等待保存，仍A/Welcome，截图可见Welcome在Synthetic左下、相对位置改变。三图保全，登记本机准备完成；尚未读取共享记录验证因果分叉或iPad接受凭据。用户完成PC→iPad→PC传输，双方出现A layout conflict needs your decision；PC预览本次Option1排除整篇A且自动布局，Option2排除整篇B且Vault root缩略图保留Welcome在Synthetic左下。用户Handle later后PC仍B/Welcome原竖排，iPad仍A/Welcome且Welcome左侧，两端提醒仍在，三图支持，按范围/布局成套预览与取消保留路径用户通过。用户在PC重新选排除B+Welcome左移方案（本次Option2）并Confirm and save decision，图谱实际A/Welcome、B隐藏、Welcome在Synthetic左下，Hidden content为Note Synthetic/B.md，图中已无冲突顶栏；两图支持，登记PC明确确认的范围与几何成套采用通过。此次未附Layout sync绿色状态，不从坚果云旧完成角标推断插件状态；未读决定原件/私有凭据。随后用户明确完成PC→iPad→PC坚果云，iPad原冲突提醒自动消失，两端A/Welcome、Welcome保持Synthetic左下、排除整篇B，最后PC无冲突且图谱不变。两张状态图支持iPad绿色Layout saved/no changes waiting、PC绿色Shared files are written，补齐此前PC绿色状态；最终图谱/规则依用户明确文字登记（本轮未实际附第三张图谱图）。按此次范围与手动布局成套处理/接收收敛路径关闭；未查私有凭据或精确坐标，其他选择顺序/iPad确认不扩展通过。用户随后明确回复“两端重开均正常”，按前轮核对项登记本份手动布局重开保持通过，见SCOPE-ACCEPT-RANGE-LAYOUT-REOPEN。

- **SCOPE-ACCEPT-RANGE-LAYOUT-REOPEN（用户验收通过，2026-12-03）**：用户按前轮完整核对项明确回复“两端重开均正常”，登记PC/iPad重开后A/Welcome、B隐藏、Welcome仍Synthetic左下、排除Synthetic/B.md、同步开启/绿色且旧冲突不重现通过。此次为用户文字确认，无新增截图，不假称逐坐标验证或新工程测试；按一次双端手动布局重开路径关闭，不扩展为长期后台/其他到达顺序或全部场景。

- **SCOPE-ACCEPT-SAME-SCOPE-LAYOUT（同范围布局冲突及iPad确认反向收敛用户验收通过；2026-12-03）**：既定SC-13同范围同组布局冲突，6bab6239共同起点排除Synthetic/B.md、A/Welcome、Welcome左下。用户回报PC在Adjust layout把Welcome移至Synthetic右下并结束，iPad移至左上，两图确见双方A/Welcome及相对位置明显不同，未见编辑工具栏或冲突顶栏；本机准备已报告。未查保存记录或接受凭据，不把图当已核验因果分叉。用户回报PC后iPad坚果云、出现冲突并打开审阅后Handle later，未确认；文字写PC，但附件明确为iPad原生界面，按实图登记iPad提醒/两布局预览，未额外补记PC预览或末次PC同步。图中Option1 Welcome右下、Option2左上，均Vault root、2notes且无选中/确认禁用，布局分歧正确呈现；两卡范围详情折叠。用户随后iPad展开两卡：均exclude_rules note Synthetic/B.md、include **、exclude/exclude_notes/remap空、version1，Option1右下、Option2左上；同范围布局分歧正确，已私下保全一图。用户确认Handle later后PC仍右下、iPad仍左上、提醒保留，登记iPad范围核对和取消保护通过。用户在iPad选择Welcome右下方案后，完成页驻留显示Range and layout decision saved及绿色说明决定已写共享、等待外部传输、可以关闭预览，显示Close preview，无旧确认/重试动作；用户关闭后图谱实际Welcome右下、A/Welcome且B隐藏、冲突提醒消失，Layout sync绿色shared-written。三图保全，登记iPad明确确认、本机采用和本窗口完成提示通过；未读决定原件/私有凭据，不扩展为其他旧窗口或PC完成态。用户按前轮iPad→PC→iPad传输及核对项明确回复“测试完成，全部正常”，登记PC旧提醒自动消失、两端Welcome右下/A与Welcome/B隐藏及排除B/同步绿色、末次iPad无新冲突，当前同范围布局冲突移动端处理和反向决定收敛通过。证据为用户文字，无新截图或原件/私有凭据核验；用户随后回复“两端重开均正常”，按前轮核对项登记此移动端决定双端重开保持通过，见SCOPE-ACCEPT-SAME-SCOPE-LAYOUT-REOPEN。

- **SCOPE-ACCEPT-SAME-SCOPE-LAYOUT-REOPEN（用户验收通过，2026-12-03）**：用户针对本次iPad决定及反向收敛后的重开核对明确回复“两端重开均正常”，登记PC/iPad重开后Welcome仍Synthetic右下、A/Welcome、B隐藏/排除B、同步仍开启且绿色、无旧提醒通过。证据为用户文字、无新截图或逐坐标/私有凭据检查；按一次双端重开路径关闭，不扩展全部场景或长期稳定性。

- **SCOPE-ACCEPT-OFF-PERIOD（SC-27本轮用户验收完成；2026-12-03）**：既定SC-27关闭Layout sync期间本机工作保护，6bab6239起点双端排除B、A/Welcome、Welcome右下。用户按步骤完成并回三图：PC解除B排除后Synthetic内两笔记圈及Welcome（对应A/B/Welcome）；iPad仍A/Welcome、B隐藏，Layout sync未勾选且Sync is off; local work is retained。iPad Welcome实际在Synthetic左上，非原指导左下，采用实际左上为本机工作参照，不要求重拖。登记本机准备完成；未读保存记录/私有凭据。用户按PC后iPad坚果云及前轮全部核对项回复“测试完成，全部正常”，并特别确认iPad未出现解决布局冲突提示；据此登记关闭接收后仍A/Welcome、排除B、Welcome左上、开关仍关及无审阅打扰通过。文字证据无新截图，不宣称只读认证文件到齐或落盘凭据。用户重新开启后同步区黄字Saved local work needs review before publishing，主按钮Review and save to sync folder；图谱仍A/Welcome、B隐藏、Welcome左上，用户报告顶栏同黄字。按开启后未自动覆盖/发布、本机工作保留和待审提示通过。Open sync settings后到Advanced & recovery/Back up and recover，尚非审阅弹窗，用户未找到Handle later停下；三图保全，登记导航实际不直接认故障。只读源码核对publish按钮先previewPublication并打开草稿确认窗，另点confirm才confirmPublication；取消标签为Cancel，不保证Handle later。用户随后打开预览并截图，标题Review the pending layout，Newest saved draft/Vault root缩略图为Welcome左上，Cancel/Confirm均在；用户点右上×关闭、未确认。登记本机草稿预览内容正确和关闭操作已执行，不推断关闭后落盘/草稿保护结果已验。下一步iPad再开Review and save to sync folder，确认仍为该左上草稿后点击Confirm，明确允许这份已保存工作写共享；此动作不代替后续范围冲突选择。若重开内容不同先停下回图；确认后回报同步状态/弹窗及本机图谱，出现新方案也先不选，不执行坚果云。取消后草稿保持、明确发布结果、与共享范围审阅、决定收敛和重开仍待验。 后续用户实际反馈：重复Confirm仍local-layout-draft且图谱竖排，明确发布步骤失败，转SCOPE-OFF-PERIOD-CONFIRM处理。89fef8e0技术修补候选待原现场续验；此前关闭接收及开启初始保护通过保持。 16:02–16:05续验：新89fef8e0两端换包后，iPad重开左上恢复及明确Confirm转范围/布局审阅已由四图和用户回报验证，确认后图谱保持左上。两卡预览、取消、最终选择、交付收敛及重开待续验。 16:09用户回两卡详情与预览，并确认Handle later后左上/提醒保持，范围与布局配对及取消保护通过；后续保留iPad本机完整方案的明确决定待验。 16:17本机明确保留隐藏B且Welcome左上方案后图谱保持、提醒消失/绿色用户确认，Hidden content截图佐证；待反向传输到PC、往返稳定及最终重开。 用户本轮明确“两端收敛正常”，登记前轮约定iPad→PC→iPad传递及两端核对通过；最后双端重开仍待验。 最终用户明确“两端重开均正常”；关闭期间本机保护、开启后的草稿审阅/稍后处理/明确决定、范围布局配对、往返收敛及最终双端重开完成。原生范围限既有Windows/iPad/坚果云测试库与89fef8e0候选，未授权新设备操作、日常库升级或发布。

- **SCOPE-CONFLICT-ENTRY（P1，已报告入口及PC稍后处理场景用户验收通过；2026-12-03）**：两端交换后显示Shared layout files need inspection/Recovery options，Details旧written；实际PC438169b4及12条有效记录只读核验，0blockers、planner scope-review/scope-conflict两方案。已RED重现resume正确分类后after二次status丢plan类型，scope-conflict误入damaged；现保留内部scope-review/layout-review类型，Details优先当前attention原因，不改扫描/接受门禁。真实宿主及生产bundle桌面/移动DOM两方案无默认选中、确认禁用、取消保留接受凭据和入口；真正未接受远端ID碰撞仍damaged/scoped-id-conflict且无review。完整check及干净导出66脚本、冲突窗口/点选/Undo、独立复核通过；6bab6239新三文件包及源码恢复包冻结，438原包不改。保持规则/历史，不开关、删除、重置或恢复。 用户08:57补图：前述PC→iPad传输后，iPad的Advanced & recovery→Diagnostics→Details为scope-conflict，仍显示Recovery options/文件检查文案；普通区Details在该图折叠。与PC普通Details旧written分开记录，支持误分类根因，不计6bab6239换包验收。 用户09:06续验：两端换6bab6239并重开均恢复范围审阅入口；PC打开两卡、确认初始禁用，点Handle later后图谱仍B/Welcome且提醒保留，按入口和PC预览/取消路径关闭本P1；不扩大为iPad弹窗取消、范围详情正确性或确认收敛通过。




- **SCOPE-ACCEPT-HEADING-BRANCH（最终功能结果用户通过；2026-12-02）**：用户报告 PC 排除 A 的主线及全部下级，A 保留且变小、B 不变；PC→iPad 传输后图谱与 Heading branch 规则一致。图1/2为中间选择/整篇 Note 规则，用户说明后来额外调整；按最终图6/8及用户明确描述登记，不把所有中间状态当同一次纯标题选择。保存每次报错另列 SCOPE-TRANSIENT-FEEDBACK；全程无误导提示未通过。



- **SCOPE-JOIN-RECOVERY / SCROLL 用户续验（2026-12-02）**：用户明确确认本轮原库冷重开恢复、B 按规则隐藏、布局与 PC 一致，以及 iPad 同步开关不再跳页，按这些已报告场景登记用户通过；不扩展为新建第二端自动采用、PC 原生滚动、长期后台或全部跨端情形通过。后台新红字按 SCOPE-BACKGROUND-IDB 单列，测试暂停保留现状。


- **SCOPE-SYNC-SCROLL（P2，iPad 开关不跳页已用户通过；PC 原生体验未单独回报，2026-12-02）**：用户报告点击 Layout sync checkbox 设置上跳；生产 bundle 合成宿主已复现组件在整页重绘期间测量导致 scrollTop 1992→0。已对整页及两种同步面板保留容器/祖先滚动位置，焦点恢复不抢新弹窗。最终浏览器桌面自身滚动、移动父级滚动下启用/关闭/再启用均 1992→1992，异步状态刷新无浏览器错误；用户现已明确报告 iPad 开关关闭/再开不跳页，按此场景关闭；不扩大为 PC 验收。

- **SCOPE-JOIN-RECOVERY 诊断进展（2026-12-02）**：用户报告及旧包已在本机保全，唯一暂态捕获位于 lifecycle.run 的真实故障边界之内；接受记录不变，后续事件自动重试清除等待提示。真实 run/join 错误保持 recovery，内部 scoped 原因可诊断，任意含路径异常仅显示 operation-failed。更早简单异步重建不能复现，不作为证据。新候选只在旧原生现状下续验，不要求重新证明首次安装。

- **DIALOG-DISMISS（P2 技术完成，待原生/用户验收；2026-12-02）**：当前生产自有窗口有统一可访问关闭入口；保存中关闭请求延后，失败保留待办。实际审计清单及 Node/浏览器 X/Esc、成功/失败、重入与监听释放证据见[结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)。旧独立探针不冒充生产窗口，原生交错卸载仍待验。
- **SCOPE-IMPACT（P2 技术完成，待用户验收；2026-12-02）**：保存前按当前本机快照显示笔记/标题/文件夹新增与隐藏量，整分支和父子重叠去重；草稿选择不保存，解析缓存按笔记/配置变化失效，禁止路径在读正文前过滤。真实 parser 的 I 门禁与排除设置浏览器通过；见[结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)。
- **SCOPE-SYNC-GUIDANCE（P2，双语文案已修正；2026-12-02）**：删除旧说明要求手动匹配 include/exclude、Only layouts are shared 的矛盾内容；普通引导及高级介绍均明确范围与布局共享、正文仍需外部传输、语言/主题/视角留在本机。i18n 及完整 check 通过，随本轮修补候选统一短验。
- **NOTICE-DEDUP（P2 技术完成，待用户验收；2026-12-02）**：同一问题身份/版本的关闭偏好本机保存，64 项满后先抑制连接自动重弹再淘汰旧键；持续状态和主动入口保留，后台不自动重复开窗，并发入口共用一窗。N 与真实弹窗浏览器通过，见[结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)。



- **UX-BATCH-20261201（实现及自动化技术验证完成；待统一设备/用户验收）**：按已批准[计划](docs/superpowers/plans/2026-12-01-onboarding-exclusions.md)完成首次建图同步勾选引导、状态配色、搜索选择统一排除及升级兼容。保留此前点选、冲突与完成态修补，冻结一个综合三文件候选。最终完整 check 和 clean 均构建及 50 合成脚本通过；排除浏览器 9 项、首次/配色/冲突 24 项、原恢复 31 项、冻结点选 6 项/Undo 7 项通过；独立整批审查及定向复核完成。详见[结果与统一验收清单](docs/UX_BATCH_RESULT_2026-12-01.md)。仍标 1.0.1 的开发候选，未安装设备、操作日常库/云传输、提交/推送或发布，不替用户通过体验验收。
- **ONBOARD-SYNC（实现及自动化通过；待用户验收）**：全新安装资格在宿主初始化前捕获；首次成功建图显示未默认勾选的布局同步提示，明确勾选复用原一键同步；稍后/重建/重开不反复授权或提醒，旧用户不新增引导。真实 DOM 与原生产入口回归通过，实际 PC/iPad 首次使用待统一验收。
- **SYNC-STATUS-COLOR（实现及自动化通过；待用户验收）**：同步设置、图谱提示与审阅结果统一成功绿、冲突/错误红、等待/审阅琥珀及关闭中性色，保留真实状态文字；共享写入不宣称全设备同步。明暗测试主题的成功/冲突/等待文字对比度不低于 4.5:1，真机观感待验。
- **SCOPE-UNIFY（实现及自动化通过；待用户验收）**：统一“不显示的内容”列表与搜索选择，支持文件夹/笔记/整个标题分支；缓存核对后生成可选 typed rules，存储缺少新字段时不补写；旧路径/笔记名规则语义保留。取消不写，明确保存才应用；重复/失效/歧义、remap、缓存过期和混合标题语法已回归，继续新增及保存重开去重不损旧项。设备交互待统一验收。
- **SCOPE-EMPTY-HEADING（P2 技术修复/回归完成，待统一用户验收；2026-12-02）**：已跳过 `# #`、`## ##` 等仅含标记的空标题；失败断言 3≠0 后通过。固定旧生产金样、async/同步一致性及排除规则回归通过，保留非空标题、重复标题/guard、原布局契约（含原 C# 行为，不夹带无关解析变化）。不承诺同名同结构交换正文后的永久身份。已纳入本轮综合候选，见[结果](docs/SHARED_SCOPE_UX_RESULT_2026-12-02.md)。
- **UPGRADE-SCOPE-LAYOUT（兼容技术验证通过；待设备验收）**：新用户仍默认 include 全部笔记；老用户保留原 include/exclude/exclude_notes、未知字段与布局。旧私有文档严格加载、缺省字段不补写、固定旧生产管线合成图谱/几何金样与新版本无新规则结果一致。渲染器、持久化与统一宿主源码摘要保持；主动修改范围仍遵循原协调门禁，不承诺任意删节点后坐标完全不变。

- **UX-TAP-01（技术及本轮 iPad 人工验收通过，按报告场景关闭；P2 技术建议）**：2026-12-01 用户深度使用 1.0.1 后报告 iPad 单指点选至白边/连线反馈感觉有数百毫秒延迟；期望更快反馈，允许探针测量与方案探索。用户随后确认主要出现在普通浏览模式，与已定位的软件等待路径一致。1.0.1 基线源码普通浏览 finishTap 明确等待 400ms 识别双击；调整模式直接选择。隔离生产处理器探针已退出 0：普通单击松开后 400ms 提交选择，模拟帧下 416ms 绘图返回；调整模式/双击第二次松开为 0ms 提交、16ms 模拟绘图返回。均非 iPad 真机实测。用户已确认单击迅速响应且保留双击聚焦，并明确要求开始优化：立即画布反馈、延后详情面板。按[短计划](docs/superpowers/plans/2026-12-01-tap-feedback.md)完成 RED/GREEN 和最小渲染器修改；普通点按画布立即选择、详情仍延后。独立审查补获取消后详情/选择不一致，先失败后修复并复核。26 项时序/手势、6 项生产 HUD 触摸、完整 check 与干净导出（47 脚本）、Undo/Redo 浏览器回归通过；候选三文件 ZIP/摘要已核对。2026-12-01 用户明确回报：单击松开后的白边/连线反馈很快、几乎无感知延迟，双击聚焦保留且详情仍延后，滑动顺畅，长按笔记预览正常；这四项按人工体验通过记录，不当作毫秒实测，也不扩大为真机全部取消/多指缩放/重开或新跨端测试。候选尚未发布；详见[候选结果及验收](docs/IPAD_TAP_FEEDBACK_RESULT_2026-12-01.md)。记录见[初步定位](docs/IPAD_TAP_LATENCY_RESULT_2026-12-01.md)。保留双击、长按、平移、双指缩放和同步契约，不操作日常库、不推送/发布新候选。
- **USE-101-FEEDBACK（用户使用反馈，限定范围记录）**：2026-12-01 用户反馈 PC 深度使用感觉未遇问题，iPad 整体体验良好，PC/iPad 同步体验没有明显问题；仅点击反馈速度列 UX-TAP-01，不扩大为全平台/长期稳定性或所有同步场景认证。

- **SYNC-CONFLICT-UX-PLAN（实现完成，用户双端限定流程反馈良好；完成提示修补待短验，2026-12-01）**：用户评审选择图谱持续提示＋设置状态一致、单窗口选择并确认，并明确要求实施。现统一真实并发/依赖/损坏/不兼容/超限状态，图谱直达共用审阅，补取消、过期刷新、确认结果与窗口释放；高级按连接管理、备份与恢复、诊断折叠，保留输入/焦点及完整恢复门禁。已接受点选渲染器与开工字节相同；原始记录、协议、身份与一键流程保留。普通并发旧失败/新通过、48 合成脚本完整 check 与干净重建、新状态 4 项、磁盘解决 12 项/竞争 7 项、冲突浏览器 19 项/原恢复浏览器 31 项、冻结 HUD 点选 6 项/Undo 7 项通过；独立审查三项修复并定向复核。见[计划](docs/superpowers/plans/2026-12-01-conflict-ux.md)与[结果及验收边界](docs/SYNC_CONFLICT_UX_RESULT_2026-12-01.md)。本地三文件候选仍标 1.0.1，非正式发布；用户随后已反馈 PC/iPad 两种坚果云传输顺序下提醒、取消及处理路径，功能感受良好；新完成态修补待用户短验，最终双端快照、冷重开及额外交互未核验。未安装日常库、未提交/推送/发布。

- **SYNC-CONFLICT-DONE-HINT（P2，iPad范围/布局窗口完成态用户已验证；旧窗口独立短验保留，2026-12-03）**：用户已在原 PC/iPad 独立库替换候选，报告两种坚果云传输顺序均能制造并发现冲突；PC 选择后取消仍有提醒，PC 与 iPad 均操作到“决定已写入共享文件”。用户认为同步功能无明显问题，建议在成功消息后增加“此时预览窗口可以关闭”。截图 5 另有 epoch-changed-after-publication，截图 6/7 最终成功消息仍搭配等待发布介绍及灰色重试按钮，完成状态引导矛盾。当前只修文案与窗口完成态显示，保留所有同步门禁；不将最终成功回填为首次确认无阻塞，也不扩大为两端冷重开、最终布局核对或全部交互验收。原始截图与摘要仅本机保全。 已补双语关闭提示，并将成功标题/介绍/关闭按钮统一、隐藏待发布说明与重试控件；宿主样式覆盖 hidden 的复现 RED/GREEN 和 20 项浏览器、完整 check（构建及 48 脚本）通过。引擎、持久化和点选源码摘要保持；新独立候选已核对，原件保留。证据与范围见结果末节，未重跑 clean/磁盘/真机，不冒充这些新通过。 2026-12-03范围冲突新弹窗原生确认后用户报告自动关闭、最终功能无问题；未见驻留完成提示，不据此关闭本旧布局完成态短验任务，记录实际/预期差异，暂不扩展为新修补。 2026-12-03 10:11补证：本轮iPad同范围布局确认页明确驻留显示决定已保存、等待外部工具传输及可关闭预览，Close preview可用，用户主动关闭后本机结果正确；按当前范围/布局窗口该路径登记完成提示通过，非自动关闭场景，也不倒推此前PC原生驻留或旧独立布局窗口已验。

- **SYNC-CONFLICT-UX-01（调查完成；提示缺口已在 UX-PLAN 修复，待原生及用户验收，P2 技术建议）**：2026-12-01 用户确认点选问题通过，转而询问同步冲突的触发、解决引导及独立库复现方法，正常使用尚未发现冲突；本轮仅调查说明，不授权实现或发布。当前按同一布局组的并发分支检测竞争，不按设备时间覆盖；多个冲突范围可提供完整组合，最多 8 个选择，超限暂停保留原件。生产统一宿主的纯内存双端样本已复现：双方离线各改同组、交换共享记录后均 held/shared-candidate-blocked；高级区正确显示冲突，预览 2 项，取消不写，确认新增第 3 条解决记录，原 2 条逐项保留，对端接收后收敛。但 easyActiveReason 未纳入接收结果，普通区仍为 written/检查共享布局，未出现处理冲突入口；实际行为与预期及时显露冲突有差距。建议后续优先补齐普通区冲突提示，再评估画布提醒；未实现、未替用户决定。源码与文案已核对，workspace:check 通过，证据 .local/evidence/sync-conflict-20261201/probe.json；本轮不算 PC/iPad 真机或坚果云冲突验收，未运行完整测试、未操作实际库。 以上调查轮“未实现”等描述保留为历史证据；后续已获用户批准并完成实现与自动化验证，当前状态以 SYNC-CONFLICT-UX-PLAN 及本轮结果为准。

- **PATCH-101（GitHub 正式发布及下载验证完成）**：2026-11-29 用户要求按规范发布 1.0.1，仅交付 POST1-UNDO 修复。按最终候选检查、公开差异/包审阅、版本/摘要冻结、远端 CI、PR 集成、无 v 标签与实际下载回读推进；未完成步骤不记通过。范围与结果见[1.0.1发布记录](docs/RELEASE_PREP_1.0.1.md)。本轮 1.0.1 完整 check、干净导出、包清单/字节及独立公开审查已通过，main/CSS 与已验候选相同。已将历史开发日志的机器路径替换为角色描述，旧 Git 历史仍可能检索。PR #2 已合并 0c5540a；分支/PR/main CI 均 success，无 v 标签 1.0.1 已固定该提交，正式流水线 46239961195 success，于 2026-11-29 15:53:08 发布。实际下载恰三运行资产，与冻结包逐字节一致。不扩展日常库升级授权。
- **PATCH-101-COMMUNITY（待核对）**：社区目录与 GitHub Release 分列。浏览器桥接无连接扩展，应用内浏览器创建/恢复页面连续超时，未能操作门户新版本检查；搜索返回旧缓存，不当当前事实。不宣称社区审核或客户端更新已完成，待门户可访问后接续。
- **NEXT-ANDROID（后续版本，未启动）**：2026-11-29 用户明确 Android 适配及其他未做事项留待后续版本，不属于 1.0.1；不固定下一版版本号、不将它们列为本补丁发布门槛。

- **POST1-UNDO（已修复并通过本轮 iPad 用户验收，按已报告场景关闭；P1技术建议）**：2026-11-29 用户报告 1.0.0 调整模式拖动文件夹后位置保存，但 Undo 无效果；同步开启，期间没有重建或退出调整模式，PC/iPad 均出现，首次反馈时用户未测 Redo。独立合成复现：本机自动发布后的同布局回显因 JSON 字段顺序不同被当作外部变化，撤销栈被清空。已仅修改 store 外部应用的等价判断；同内容回显保留 Undo/Redo，真正外部变化仍清历史。新增状态与同步接收回归先失败后通过；Chrome 真实拖动/按钮回显回归、完整 npm run check 及干净导出 test:clean 通过；独立静态复核无阻断。已生成并逐字节核对本地三文件候选。用户要求开始独立库复验后，已复用原 PC 合成库/profile 安装候选；原生标题/笔记/文件夹三组拖动→同步回显→Undo/Redo 坐标核对、正常退出冷重开均通过，接受记录 9→18，原 14 文件摘要保持。2026-11-29 用户明确确认 iPad 拖动保存→Undo 恢复原位→Redo 恢复拖动后布局的人工验收通过，并回传测试库及三张截图。三运行文件与候选逐字节一致，23 条共享操作及各前缀布局格式/依赖/几何检查通过，无冲突、待依赖、隔离或损坏记录。用户另确认打包前有额外操作，包末态不必对应截图3。按此次 Undo/Redo 场景关闭；不扩大为本轮真实跨端传输或 iPad 冷重开通过。修复已随 1.0.1 正式发布，日常库未升级。证据与验收步骤见[修复记录](docs/POST1_UNDO_FIX_RESULT_2026-11-29.md)。

2026-11-28用户批准的稳妥归档已分批执行。五树处置完成，101个主材料包校验通过；7个大型历史环境原位登记，2个早期失败组另获当前稳定补包。22份历史结果归位、52个闲置文件移动并恢复验证；两脏树、原PC库/profile、四份回传ZIP、正式三资产与五树现场dist均有明确记录。完整check、648本地链接、技能验证与整批复核通过。26个旧空文件的枚举元数据/实际状态不同，所示mtime为11月9日，根因及早前内容未知，不认定本轮写空或已恢复历史内容。见[结果](docs/CLOSEOUT_ARCHIVE_RESULT_2026-11-28.md)与[入口](docs/DEV_ARCHIVE_INDEX.md)。

- **CLOSEOUT-ARCHIVE（本批稳妥整理与验证已完成；历史空文件限制保留）**：按已批准[设计](docs/superpowers/specs/2026-11-28-closeout-archive-design.md)完成五树状态/元数据清册、共同历史bundle、独有差异及非Git材料处置。两脏树721/498原始文件与暂存/未暂存差异隔离复现；原PC库/profile的198文件、51目录和52闲置文件恢复通过；22历史结果归位、4份外层忽略日志与4份回传包另存。101主分包约3.21 GB源材料验证；7个大型旧环境有路径/身份依赖原位保留，2个先失败组用fresh stat完成现状态补包（2945/21文件）。原件/注册保留、四旧树HEAD/状态/差异未变；正式运行资产保持。26个旧Python/Markdown条目当前为空、枚举信息不符，mtime集中11月9日，早期内容和根因未知；不把当前字节副本称历史内容恢复，不扩大为全盘镜像或擅自修复。恢复方法见私有.local/archive/1.0.0/INDEX.md及公开[结果与限制](docs/CLOSEOUT_ARCHIVE_RESULT_2026-11-28.md)。

- **CLOSEOUT-SKILL（已创建、安装与技术验证）**：[通用技能源](skills/verified-development-delivery/SKILL.md)与workspace/archive、release/evidence、脱敏项目案例三份参考已完成，个人Codex副本4文件逐字节一致。结构校验与独立情景前向验证通过；无技能基线已正确处理主要边界，未虚构RED。覆盖分叉能力对照、复用工作树、小批次/分层证据、实际安装字节、发布授权/隐私、渐进架构和可恢复归档；不把截图早期缺陷/固定参数固化为通用规范。整批复核的忽略日志与空目录遗漏已补，进程探测在原生环境明确区分客户端与常驻驱动；不扩展功能或架构改动。

- **QUALITY-G6（正式发布及社区收尾完成，已关闭）**：2026-11-28用户明确将G3后置并要求继续G6。版本/lock/映射/BASELINE统一1.0.0，严格版本合同先RED后GREEN，固定来源不变；main/CSS与已验候选字节相同，manifest仅升版。完整check和test:clean退出0（46脚本），三资产白名单包/CRC/摘要冻结；58c004c已推专用codex分支且远端Checks成功。一次独立复核发现旧归档本机路径遗漏；推送已在复核完成前发生，现普通后续脱敏并将docs/archive与根文档纳入防漏CLI，真实正反例RED/GREEN、完整check及干净导出复验通过，三资产保持；旧提交原文仍可能检索，不擅自改写历史。开发/CI版本说明同步校准。修正340171d远端Checks独立成功；用户登录后手动Release演练46092147436成功，正式发布步骤跳过，远端ZIP恰三资产且逐字节等于本地。PC原独立库已停用/替换三文件/重载，实际显示v1.0.0且同步clean、原A左上/B右下布局保留，14份笔记/说明/共享JSON摘要保持；未重新拖动或传输。用户回传iPad安装后ZIP及启用v1.0.0截图，定向读取三运行文件CRC/字节均等于本地/PC/远端，未检查包内账号配置或私有账本，不扩展新版功能验收；最终完整check再次通过，安装记录76b4d06分支CI成功；[发布PR #1](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/1)已建立且无合并冲突，后续检查以PR当前结果为准；用户随后明确“确认发布”；PR #1合并e17f44d且main CI46094798473成功，无v tag 1.0.0已固定该提交并推送，正式流水线46095082819成功，GitHub Release于2026-11-28 09:50:45发布。实际下载恰三资产，字节与冻结/两端安装一致。用户登录后请求检查新版本，社区1.0.0/e17f44d审核Completed，来源证明与main.js逐字节构建复现均Pass，无阻断错误；保留一项CSS Warning和两项行为Recommendation。原条目长说明已更新并公开回读，Current version 1.0.0、README及6份媒体加载正常，布局GIF为已验避让稿；图标/短说明/分类/Free保持。G6关闭；G3明确后置不计试用完成，未扩大设备/性能验证范围。见[1.0.0准备记录](docs/RELEASE_PREP_1.0.0.md)。

- **QUALITY-G3（用户明确后置；不计试用通过）**：2026-11-28用户选择“明确将独立试用后置，接受本轮缺少这项证据，继续G6发布准备”。两位独立新用户试用不再是本轮发布前置门槛，未执行事实及无独立易用性证据继续披露；不代为联系他人。

- **QUALITY-RELEASE-GATE（最初核对快照；当前进度见QUALITY-G6）**：按原计划及后续产品决定核对，Q0–Q5约定实施已落地，G1/限定G2/G4及G5结果保留。当前workspace:check、完整check和test:clean退出0，干净导出46脚本、白名单打包及main字节一致。当前manifest/package/lock仍0.0.17，无1.0.0映射/发布说明；工作流已支持无v的1.0.0，当前SHA远端Actions查询0条。两位新用户独立试用未执行，原计划未取消，用户随后明确选择后置，接受本轮缺少该证据；这是项目门槛而非官方上架要求。G6仍须版本/说明/最终资产和实际安装对齐、远端CI/dry run，满足条件再tag/Release/现有社区条目更新。本轮只读查远端，不升版或发布。见[逐项核对与收尾顺序](docs/RELEASE_GATE_REVIEW_2026-11-28.md)。

- **QUALITY-G5-MEDIA（用户验收通过，已完成）**：2026-11-27用户认可README其余内容，仅要求布局GIF展示“向其他元素挤，周围元素挪开”。旧稿让位不明显；新稿用原27篇合成咖啡示例及当前真实DOM拖动/生产求解器/store，在Chemistry组移动Acidity Explained约57px，另外三笔记让位约57/20/20px，保存成功，无阻挡提示/浏览器错误，输入payload不变。62几何状态按生产容差核对；新GIF1100×688、57帧/8.4秒/2641735字节，循环，摘要55a8ea26…20d966。首条密集路径及纯预演差异按记录保留，最终DOM预演取消精确还原后再录；仅替换该GIF和双语引用缓存，不改其余README文字或产品算法。技术检查与效果审阅见[G5记录](docs/G5_README_REVIEW_2026-11-27.md)，2026-11-28用户明确“GIF检查通过”，按该媒体场景关闭。

- **QUALITY-G5（文字及媒体用户验收通过，已完成）**：2026-11-27用户授权进入G5。沿用既有媒体和一键体验，双语README清理首页开发信息/版本沿革、统一安装→范围→建图、明确笔记及Knowledge Map Sync文件夹传输、审阅例外和候选/发布资产区别；补近期设备环境，Android统一独立排期。INSTALL纠正历史0.0.16“当前版本”口径，SYNC_GUIDE补后续G4优化与测量条件区别；该文档批未改运行源码和媒体，后续媒体反馈见QUALITY-G5-MEDIA。7文档107本地链接/7锚点、有限文本和16运行/媒体摘要检查通过；中英×宽窄4种本地预览图片加载且无横溢，抽看两种排版；沙箱渲染无响应中止后获准重跑成功。workspace:check、完整npm run check退出0（46合成脚本），重建资产相同。见[本轮审阅稿](docs/G5_README_REVIEW_2026-11-27.md)。用户随后明确认可其余内容，仅要求布局动图展示避让；2026-11-28用户明确GIF检查通过，G5关闭；不扩展G3新用户通过或把有条件发布意向当作G6已完成；未推送/发布。

- **QUALITY-G4-NATIVE（限定场景用户验收通过）**：2026-11-27原隔离profile/设备身份/连接保持，候选源码5c8364a、main 5fca5ac3…e2e9a7；PC原生保存7→8、正常退出冷重开后接受对象/画布保持，无重复发布或错误。用户随后明确回报PC上传/iPad下载、iPad更新后重开正常、移动笔记圆并结束调整无回弹；iPad上传/PC下载后，PC原图谱标签自动跟随，无需关闭或重建，暂未发现异常。两端最终截图均A左上/B右下，按该小规模场景记录用户验收通过。Codex只读扫描PC9条有效操作、无blocker/quarantine，旧8条逐项保留，11份共享中原9份摘要未变；笔记/说明和三运行资产保持，投影方向一致。4张截图和摘要仅私有保全，原PC/准备检查点不回填；未独立核验本轮iPad运行字节/两端历史逐字节相同，最终新布局未再做两端冷重开，不宣称原生大历史性能或全部G4放行。见[短验记录](docs/G4_NATIVE_SMOKE_RESULT_2026-11-27.md)。

- **QUALITY-G4-OPT（技术验证完成；限定设备短验用户通过）**：2026-11-27按用户授权完成首批最小优化，仅调整现有租约内材料缓存为最多1024项/LRU，保持512 KiB序列化UTF-8内容上限、每次命中的连接检查、首次认证和日志/历史校验；同步界面与历史算法不变。32份重复材料测试先RED后GREEN，新增8项保护检查及local-work27项通过。固定406操作样本前后三次交替计时，中位数34.470→18.917秒，减少45.1%；底层blob读取84617→1221，事件/意图读取不变，接受对象/null草稿/ready及私有/App输入相同。非原生或iPad测量，不与前轮118–133秒直接算收益；全进程maxRSS中位数209.176→215.043 MiB，非缓存独立峰值。测量后完整check退出0（46脚本）；签名磁盘12项/6中断、持久化65项/23中断在沙箱硬链接EPERM获准重跑后通过；独立审阅未发现阻断问题。新main为5fca5ac3…e2e9a7，后续PC已安装并完成原生重开/保存/再重开技术短验，iPad随后由用户回报更新及重开正常、无回弹保存、PC原标签自动接收，限定短验体验通过；本轮iPad运行字节未独立核验。详见QUALITY-G4-NATIVE，不扩大为全部G4放行。见[结果](docs/G4_OPTIMIZATION_RESULT_2026-11-27.md)及[实施计划](docs/superpowers/plans/2026-11-27-g4-replay-cache.md)。

- **QUALITY-G4-PROFILE（阶段定位完成；后续首批优化见QUALITY-G4-OPT）**：2026-11-27在同一冻结源字节的私有副本完成。准备480.973秒上界得到406接受操作/405次保存、2438事件/4065私有文件，ready且草稿null，不冒充上一轮paused/非空草稿样本。新进程无探针对照133.245秒；探针124.487秒中session.open124.325秒、journal.apply122.229秒，loadBlob85060次/66.796秒，历史重建1217次/42.033秒，启动配置投影0.045秒；均为嵌套累计时间，不相加。模型工厂未被调用，不是画布性能测量。恢复原源码后联合声明原生后端两能力的内存对照118.898秒，三组状态/接受历史/null草稿保持、共享写入被禁止。不能单独归因缓存或外推真实IndexedDB/iPad；不替代前轮三次基准。原中断及导出字段错误保留，3操作预检后才正式重放。生产源码/校验/机制未改，设备/服务未操作。测量结束后npm run check退出0，5份文档46个链接及数字/有限文本检查通过，282输入/3资产摘要保持；独立只读审阅未发现阻断问题；见[结果](docs/G4_PROFILE_RESULT_2026-11-27.md)和[方案](docs/G4_PROFILE_PLAN_2026-11-26.md)。

- **QUALITY-G4-MEASURE（原测量完成；超线后已定位并另验首批优化）**：2026-11-26按用户已选D1执行固定方案，源码HEAD fd74073，独立字节副本282输入重建三资产等于e236fdc9候选，测量后摘要不变。两笔记/两组，409次本地保存=408发布+1保留草稿，加初始根共409接受操作；私有4097文件触4096软线，6686453字节/2457事件未触线，不是普遍409编辑上限。三次宿主冷回放122.298/125.022/122.669秒均超30秒调查线；内存备份475.063/520.237/404.770毫秒、暂停拒绝5.014/1.556/2.179毫秒均在各自调查线内。重开后明确按已接受布局轮换1138.054毫秒，新根ready；旧409共享和原4097私有文件不删改，旧草稿材料保留。首轮驱动混算保存/发布，在正式三次计时前失败；保留并校准后完整补跑，未改生产代码或阈值。不直接当作iPad/原生性能或同条件回归倍率；不代用户接受本轮新等待量级。见[结果](docs/G4_MEASUREMENT_RESULT_2026-11-26.md)及[方案](docs/G4_MEASUREMENT_PLAN_2026-11-26.md)。

- **QUALITY-G4（历史梳理及D1/D2/D3技术完成；限定短验用户通过，性能边界保留）**：2026-11-26按用户要求核对R6/R7/R8历史结果、最终回执、发布说明及当前预算源码，见[G4证据与待决定项](docs/G4_EVIDENCE_REVIEW_2026-11-26.md)。查到2026-11-21用户明确“整体认可，接受上述边界”，已涵盖R6/R7/R8接受与R9后移，纠正发布准备清单遗漏，不重复申请相同风险批准。R6历史为旧G8候选的Windows Node/内存适配器测量，冷回放约29–44秒、409操作时paused，不代表iPad或普遍容量；对应原始计时JSON在当前工作区引用路径未找到，本轮按仓库报告引用。R7限流未归因，手动续传与当前小规模成功不算通用修复；R8首轮草稿变化未归因、后续R2受控通过不追认首轮。11-26已修复范围外笔记保存/接收问题不与旧R8混同。用户随后选择补测，现已完成当前候选三次Node测量，冷回放约122–125秒超调查线；11-27先完成D2定位，再按用户授权完成D3首批缓存优化及限定样本验证，详见QUALITY-G4-OPT；新候选随后完成独立库短验且用户明确通过受影响的重开/保存/跨端路径，见QUALITY-G4-NATIVE；不把小规模体验当作原生长历史性能验证。保留新候选剩余性能边界，后续优化另定范围，不自动继续。已有接受不等于本次发布授权。

- **QUALITY-G2-SAVE（用户保存复验通过；两端修复资产核验完成）**：2026-11-26旧iPad修改范围外START-HERE.md后拖动即回弹，报unified-graph-unavailable。生产监听/统一宿主/store对照复现旧版同错误与回退、现有修复保存发布成功；“iPad无需换包”的遗漏安排已撤回。交付同一修复后，用户重开iPad、再次修改说明、拖动并结束调整，明确确认保存修复，截图A左/B右、父圆上部。最新已用iPad包三运行文件现已与PC实际安装及构建逐字节核对一致，main e236fdc9…4754a4，补齐该快照的资产证据。按用户报告场景关闭保存问题；不把重开旧图谱暂时恢复算修复。详见[调查与验收](docs/SYNC_LIVE_UPDATE_RESULT_2026-11-26.md)。

- **QUALITY-G2-LIVE（定向自动更新用户复验通过）**：2026-11-26用户确认iPad上传新布局、PC下载后，当前画布自动变成A左/B右，与iPad一致；按此前“PC保持原图谱标签且不重建”的定向任务记录用户通过，不把静态文件核对冒充现场观察。两端main e236fdc9…4754a4及其余两资产与构建一致，说明和两篇笔记一致；9份共享文件逐项摘要相同，原8份未变，新增恰好1条与预览对应的布局记录。只读扫描7条有效操作，无blocker/quarantine，历史投影A左/B右。此前修复的真实接收链和保存链合成对照证据保留；历史首次异常缺少当次事件轨迹，仍不声称唯一定因。本次用户授权原包和4张相关截图已复制并核对摘要，留在.local私有忽略目录，不进入公开包。关闭该报告场景，复发重开；不扩展为长期稳定或发布通过。详见[结果](docs/SYNC_LIVE_UPDATE_RESULT_2026-11-26.md)。

- **QUALITY-G2-DEVICE（原候选双向/重开证据保留；修复候选保存及反向自动接收通过）**：Windows Obsidian 1.15.1，PC Nutstore Sync公开manifest 1.6.2；iPad环境用户回报iPadOS 26.5.2、Obsidian 1.15.1（404）、Nutstore Sync v1.6.2。配对原PC Knowledge Map Copy Trial与iPad Knowledge Map G2 iPad。原5319a531候选的PC→iPad及两端重开证据按原日期保留，首次反向曾需重建的补充不抹除；当前e236fdc9候选已由最新已用iPad包、PC安装与构建完成三资产字节对齐。用户明确确认更新后的iPad修改范围外说明仍能保存布局，以及PC当前画布自动接收并与iPad一致。仅按该小规模场景通过，修复后PC→iPad和最终新布局两端重开未重新执行，不把原证据改写为本次新跑；不据此宣称全面设备或发布通过。

- **QUALITY-G2（必要功能短验按限定场景完成；最终发布冻结仍待后续门禁）**：保留原候选双向/重开历史，新增自动更新与iPad保存问题已用同一1fbed3a源码修复，用户定向复验通过，见QUALITY-G2-LIVE/SAVE。最新已用iPad包、PC安装及构建三资产一致（main e236fdc9…4754a4），9份共享记录及说明/合成笔记一致，原始证据已私有保全。未操作日常库、清空身份或复制已用设备状态；版本仍0.0.17开发候选。新按钮原生显示仍未独立补看，修复后正向/最终布局重开未新跑，G3/G4/G5/G6按清单继续，不扩大为全部同步或1.0发布放行。详见[G2结果](docs/SYNC_G2_RESULT_2026-11-26.md)。

- **QUALITY-G1-NATIVE（技术验证及用户流程验收通过）**：87bcc4ef候选关闭→编辑→开启→确认后held/publication-unavailable，草稿及pending保留，技术建议P1。临时原生诊断及真实宿主RED定位自身mkdir事件误增externalEpoch；最终修复仅在实际mkdir/writeBinary等待窗口识别自己的新路径事件，保留扫描/字节回读/epoch及其他外部变化门禁。独立审查发现并纠正首版豁免过宽，首版未装原生库。修复轮npm run check（45脚本，easy23场景）、磁盘4项、浏览器11项/40组合通过。22c773a7…a9b096安装原独立库后，取消不写共享，确认新增1条与原pending相同的操作，bootstrap和合成笔记不变；实际重开及新报告确认pending/layoutDraft/pendingSave均null、快照/画布恢复、无重复发布及共享blocker/quarantine，模块摘要与源码一致。窗口激活故障经用户还原后恢复。2026-11-26用户在该候选完整操作关闭→调整圆布局→开启→审阅，先取消再确认，并明确反馈提示清楚、取消后工作保留、确认恢复正常，功能无问题；按该场景记录用户验收通过。按钮文字反馈另列QUALITY-G1-COPY；当前候选跨端仍待验，不扩大为全部同步或发布通过。详见[结果与用户反馈](docs/SYNC_PUBLICATION_ECHO_RESULT_2026-11-26.md)。未改日常库、未推送或发布。

- **QUALITY-G1-COPY（P2，已实现并技术验证，G2已更新PC安装）**：用户反馈待审按钮未说明保存去向，建议“审阅并保存到同步文件夹”。截图实际为“审阅并发布”，不据口述误改另一条“审阅并加入”路径。仅将src/i18n.sync.js的sync.easy.action.publish中英文改为“审阅并保存到同步文件夹”/“Review and save to sync folder”；仍先预览、确认后写入。文案轮workspace:check、npm run check及浏览器11项/40组合通过，抽看390px中英文按钮完整可见。新候选main为5319a531…ec6b916，已白名单打包；后续G2已替换原PC独立库并重开，原布局/状态保留。新按钮原生显示受窗口控制故障影响仍未复验，不要求用户重做已通过的功能流程，可在跨端准备时补看。详见同一结果记录及G2。

- **QUALITY-G1-G5（G1用户流程验收通过，G5最终呈现待审）**：用户授权执行下一批两项。真实宿主“关闭同步→保存草稿→再开启”回归先失败后修复；ff5931d仅在普通区派生判断中识别既有未armed队列，显示原“审阅并发布”入口，当时未改宿主/队列/协议/发布授权。该批easy15场景、真实文件重开/取消/确认4项、浏览器5状态11项/40组合及npm run check通过。后续安装暴露的原生确认阻断及用户验收见QUALITY-G1-NATIVE，不沿用原“未安装”状态。G5已校准双语README/指南的笔记范围、候选与已发布0.0.17资产区别、实际静态检查范围及旧计划替代关系。详见[该批结果](docs/SYNC_DRAFT_GUIDANCE_RESULT_2026-11-25.md)。README最终呈现仍待用户判断，不计当前候选iPad/云端/发布通过。

- **QUALITY-READY（用户要求的第1、2项已完成）**：已在codex/baseline-convergence提交已验收文案和记录，源码检查点030695d；本轮workspace:check、npm run check通过，从该提交的Git归档独立重建并通过45合成脚本及白名单打包，三运行文件与当前候选逐字节一致。已完成[1.0准备核对与剩余清单](docs/RELEASE_READINESS_2026-11-25.md)：六项原始诉求分别判定，G1–G6明确问题/证据缺口/风险决定/后置项。建议下一批为草稿入口定向核验和发布文档校准；未启动修复、用户跨端/新用户试用、远端CI或发布。此次仅本地提交，没有推送或日常库操作。

- **SYNC-COPY（P2，本轮提示文案用户验收通过）**：基于f4ac01d整合检查点、dddf14a一键体验，仅修改src/i18n.sync.js文案。2026-11-25用户开启独立库同步后截图显示“本机已准备好”，认可表达大体清晰，知道下一步用坚果云传输；两处反馈为“相同建图范围”含义不明、折叠区标题不能说明数字串是ID。已将前者具体对应到两端包含相同笔记及本页三项包含/排除设置，后者改为“共享图谱 ID”，英文同步更新。机制/状态映射/页面结构及preparing保留，原有动作按钮未改。workspace:check、npm run check（519键/41模板绑定、构建及45个合成脚本等门禁）、56种浏览器显示组合再次通过；重开原独立库后，原生页面确认新文案、原默认ID、开关仍启用及“本机已准备好”状态。三运行文件已更新，安装过程核对笔记、data.json及共享文件摘要不变；用户于2026-11-25明确确认两处改法更清楚，本轮提示文案验收通过；未验证当前候选真实云传输，不扩大为全部同步或发布验收。见[反馈与复验记录](docs/SYNC_COPY_REVIEW_2026-11-24.md#2026-11-25首轮体验反馈及调整)。未操作日常库/旧测试库，未升级版本或发布；draft/check动作对应问题另列。

- **QUALITY-ENV（已完成：本地整合检查点，未推送）**：当前唯一活动工作区5025、分支codex/baseline-convergence；体验dddf14a与已发布恢复6fdc757已三方整合，保留独立工程检查，拒绝手动分步UI。45合成/九磁盘/一键面板8项与干净导出通过，源与资产摘要、限制见[收敛结果](docs/WORKSPACE_BASELINE_RESULT.md)。其他工作区保留原样，未发布/推送/日常库操作。
  - Git状态核验：两个功能worktree（sync-ux-easy-setup与layout-recovery-integration）在收敛盘点时均无未提交改动。初次沙箱访问被拒，不将错误输出当“干净”；获准只读重查后退出0且输出为空。初次盘点时5025有225条未提交/未跟踪状态，已先快照保全、按明确源码白名单建立整合检查点；f4ac01d时活动工作区干净，之后的文案候选改动见SYNC-COPY。

### 此前质量改造记录（以本轮收敛结果为准）

- **QUALITY-Q0**：技术完成：空文件恢复、打包负例与干净候选导出43脚本通过；原显式快照工具改为必传输入，历史私有快照未运行。
- **QUALITY-Q1**：本地技术验证通过：CI/静态规范/锁文件/发布前同门禁已实现；远端CI与发布dry run未运行。
- **QUALITY-Q2（旧手动方案已退出活动基线）**：原分步引导技术检查通过不代表相对最新产品基线正确。2026-11-24用户指出dddf14a已有一次开关自动准备/连接及折叠高级面板，本轮把手动步骤带回主界面，体验变复杂。核验本worktree基于1c25526，而dddf14a是sync-ux-easy-setup分支上其直接后继，未包含在本轮源码起点；属Codex漏核最新跨分支进度。后续应以dddf14a的一键同步为基线保留普通区简洁，仅做必要文案/异常提示与工程加固移植；本轮不自动合并或重置。
- **QUALITY-Q3**：技术完成：纯状态/DOM分离、公共组装器与兼容入口一致；高密度宿主/保存模块格式化AST一致，图谱渲染未改。
- **QUALITY-Q4**：本轮有界技术核验通过：路径/打包/有限防漏与六套磁盘证据见执行记录；不宣称全面安全或设备验证通过。
- **QUALITY-Q5**：文档整理完成，待用户审阅：双语README、同步/开发/架构/安全/贡献说明与历史归档，链接检查通过。
- **QUALITY-ACCEPT（当前整合候选待发布前验证）**：已对齐dddf14a基线并完成本轮提示文案用户验收，旧手动路径退出。dddf14a历史Windows/iPad核心双向及重开验收保留，不写成当前整合候选新通过。后续先核对当前候选的设备/升级恢复/新用户及远端CI、发布dry run证据缺口，再安排必要验收；不据文案通过判1.0可发布。

### 现有版本与真实库状态

本地Git记录0.0.17恢复修复已发布，见[发布记录](docs/RELEASE_PREP_0.0.17.md)；本轮未联网重验现状。后续恢复与日常验收记录从6fdc757保留；不能再据旧HEAD认定仅0.0.16。历史：0.0.16发布与门户记录见[发布记录](docs/RELEASE_PREP_0.0.16.md)。11-22用户回报日常库双向单元素移动及两端重开保留通过；PC保留当时兼容候选。此次不操作日常库，不把该回报扩大为全功能或当前候选通过。R6规模性能、R7第三方限流、R8旧iPad未归因异常及R9长消息沿用[原问题及续报](docs/SYNC_G8_REMAINING_ISSUES.md)和历史清单最新处置；不将旧“待验”段落覆盖后续结果。

## 持续约束

不读Utilities/API Key.md，不改日常笔记；独立合成库优先；私有原件/截图/快照/配置不得公开。保留原渲染/交互和数据契约。有意改变行为须记录预期与回归。每轮先读TODO/README，按任务ID更新状态、实际证据和日期；未经执行不能记为新通过。用户负责产品验收，Codex负责实现与技术验证。

## 怎样维护

新反馈写实际/期望、复现与优先级。建议与实施承诺分开；技术通过标待用户验收。历史证据保留日期和环境；当前执行以本页活动任务为准。后续推送/发布和日常库操作按最新明确授权，不整仓提交混杂现场。

## 反馈与待决定事项

### G4-D1 — 当前候选补长历史测量（用户已选择，现已完成）

用户于2026-11-26赞成补测；[三次结果](docs/G4_MEASUREMENT_RESULT_2026-11-26.md)已取得。保护/恢复按限定场景通过，冷回放三次约122–125秒均超30秒调查线。旧29–44秒边界仍保留，不将本轮新数据自动记为用户已认可；R7/R8无需重复接受。

### G4-D2 — 冷回放超调查线的定向定位（用户已要求，现已完成）

本轮406操作固定输入的对照/探针/联合能力对照已完成，见[分段结果](docs/G4_PROFILE_RESULT_2026-11-27.md)。主要热点为日志回放中的重复材料加载与历史校验/重建，启动配置投影很小，本路径未创建新图谱模型。不称iPad必然同样慢，也不证明某次提交的回归。

### G4-D3 — 减少重复历史处理（首批技术验证及限定设备短验完成）

首批只改已有材料缓存，保持序列化内容预算及信任门禁；同一计数驱动的前后三次固定fixture对照已确认读取减少与耗时收益，详见QUALITY-G4-OPT和[结果](docs/G4_OPTIMIZATION_RESULT_2026-11-27.md)。历史重建算法尚未改变；如继续优化需另定最小范围，不自动扩大为重构、调高配额、删历史或设备/云端压力测试。后续已安装独立测试库，PC原生重开/保存/再重开技术通过；用户明确回报iPad更新后重开正常、保存无回弹及PC原标签自动跟随，限定短验通过，见QUALITY-G4-NATIVE。建议接续G5最终README呈现审阅；继续优化及原生长历史测量均非本轮承诺。

用户可以直接加行，也可以在聊天里自然描述。建议只写“我想做什么 → 实际发生什么 → 希望怎样”，截图和复现步骤有则补充，不要求先给解决方案。

| ID | 来源 / 类型 | 问题或待决定事项 | 优先级 | 状态 / 下一步 |
| --- | --- | --- | --- | --- |
| FB-001 | 4.4 技术观察 | 副本有 1 个图片引用未能匹配；详情在本地 `.local/evidence/real-trial-copy.json` | 待定 | 待核对；仅在已授权范围排查，不擅自扩大复制或改源笔记 |
| FB-002 | 用户体验 / 缺陷 | 实际：0.0.2 日常库预览任意笔记，只停在一个圆上，按 Ctrl 就卡死，松开后不恢复；期望：稳定预览并可随时退出。此前另有焦点漏触发问题 | P1（核心流程受阻） | 已修复并通过本轮用户验收：45-P6 独立库、45-P7 真实副本及 45-P8 日常库均通过；日常反馈卡顿/漏触发未出现，暂未发现其他问题。按已报告场景关闭，若复发重新打开；不据此证明内存泄漏根因或长期资源稳定性 |
| FB-003 | 用户体验 / 缺陷 | 实际：Esc 跳到图谱左侧标签对应的笔记，离开图谱；副本步骤：放大进入 LTI analysis 并选中内部元素后，Esc 切到该笔记；期望：收起预览/选择并保留图谱标签 | 建议 P1，待产品确认 | 已修复并经用户复验：45-P5 日常 0.0.2、45-P6 独立库及 45-P7 升级后真实副本均确认正常；旧副本 0.0.1 反馈保留为历史，不判为 0.0.3 回归 |
| FB-004 | 用户体验 / 缺陷与范围澄清 | 0.0.4 标题拖动/避让/子树/连线、Ctrl/Esc 和阅读画面符合预期；笔记圆直接拖或手柄均不动，提示“根级元素暂不支持移动”。期望文件夹、笔记、标题均可选中调整 | P1（新增核心流程受阻，技术判断） | 已修复并经用户验收：2026-10-29 用户在 test-vault-layout-fix 和原 test-vault 确认全层级拖动、避让、子树及连线跟随正常，其他功能暂时正常。按已报告场景关闭；证据 LAYOUT_ROOT_FIX_RESULT.md |
| DEC-001 | 产品选择 | 图谱继续保持深色，还是跟随 Obsidian 主题？ | 已决定（2026-11-01） | 用户确认浅色主题下“应用变浅、图谱画布保持深色”可接受，即维持图谱深色、不跟随宿主主题；若日后希望跟随，作为新需求重新评估，技术轮不改视觉契约 |
| DEC-002 | 产品选择 | 首个桌面版本的用户范围、正式名称及发布形式 | 已决定（2026-11-02） | 首发渠道仅自用；用户自用 1–2 天后考虑公开分发（届时按 48-P3 再决定）；正式名称 `knowledge-map`；描述已确认（2026-11-02，即 manifest 现有英文）；桌面专用（isDesktopOnly）与最低 Obsidian 版本按实测收紧后写入 manifest |
| DEC-003 | 产品选择 | 正文摘要在图谱、布局与日志中的口径 | 已决定（2026-11-02） | 保持现有悬停摘要：note 节点在内存中携带最多 220 字符正文摘要用于悬停/预览，不写入 data.json、日志或状态消息；不因隐私顾虑移除该交互（用户决定） |
| DEC-004 | 产品选择 | 正式发布时插件 `id` 是否改名 | 已决定（2026-11-03） | 首发保持 `knowledge-graph-smoke`（避免既有 data.json/命令失效）；社区目录提交时再评估改名与迁移方案 |
| DEC-005 | 产品选择 | 0.0.12 是否单独公开发布 | 已决定（2026-11-03） | 不单独发布：0.0.12 为内部候选（已装日常库体验通过）；UI/UX 完成后以 **0.0.13** 做首次正式发布 |
| DEC-006 | 产品选择 | 0.0.14 是否把插件 id 从 `knowledge-graph-smoke` 改为 `knowledge-map`，以及迁移/门户方案 | 暂缓（2026-11-06 用户决定 0.0.14 不做，后续再看） | 用户希望 URL/安装路径去掉 smoke；代价是需要数据迁移、重新提交门户条目、既有 0.0.13 安装收不到更新。需先与用户确认：目标 id 名称、是否接受重新审核、旧条目处置、命令/视图 id 是否保留旧名。详见 HANDOFF_NEXT.md「本版交接：0.0.14」 |

### FB-006 — 桌面稳定性检查中的无栈/宿主异常

- 来源：2026-10-30 独立深色库 0.0.9 技术检查；用户未报告可见故障。
- 实际：关于页核实后、快速开关初段，间歇出现 illegal access；CDP 另捕获 app.js updateStatus 的 getZoomFactor 非函数异常。布局、资源计数与重载断言通过。
- 期望：开关、重建及重载不产生未捕获异常。优先级：待定（需确认来源与正常使用影响）。
- 状态：**已定因（2026-11-01，测试驱动方式产物，非插件缺陷；getZoomFactor 本轮未复现，按历史条件记录）**。最小复现序列＝Playwright 注入式驱动对 Obsidian 渲染页执行整页 `page.reload()` + About 读取；每次 reload 约 4 条字符串异常 `illegal access`（CDP `Runtime.exceptionThrown`，scriptId=1、url=index.html、line 0，reload 前后旧/新主世界各一批）。决定性对照：`disablePluginAndSave` 后插件完全未加载（`plugins=[]`）仍 4 条；0.0.9 与 0.0.10 相同；纯 raw CDP 复刻同一序列 0 条；去掉本仓 init script 后 Playwright 仍 3 条。`illegal access` 在 obsidian-1.14.5.asar 中出现 0 次 → Electron 原生层在渲染进程 reload 时抛出；`getZoomFactor` 属 Obsidian 自身 `app.js` 标题栏 `updateStatus` 使用 reload 后失效的窗口代理 `this.eWin`，插件不在调用栈上。正常使用路径（不 reload）在本仓 30 分钟 1161 轮、150 次混合压力、20 次拖动保存等运行中两异常均 0 次。建议原生稳定性回归不要 reload 渲染页（改用重启应用/禁用启用插件），统一用 raw CDP。证据：脚本 `.local/native/fb006_*.py`，结果 `.local/evidence/fb006-repro/`（`RESULT.md` 含对照矩阵与上下文映射）。

### FB-005 — 笔记小改动导致手动排列大范围回退

- 来源：2026-10-30 用户在日常库深度学习时使用 0.0.6 的反馈。
- 实际：在父元素内排好子元素及兄弟后，修改笔记中的标题名称等内容，重建会使大量已有排列回到自动布局。
- 期望：保留用户整理成果，笔记改动引起的图谱位置变化尽量小。
- 复现线索：同一笔记中先调整多组标题，再改其中一个标题名称；检查目标组、旁支组及另一篇未改笔记。
- 优先级：P1（技术建议，影响手动整理成果的持续可用性）。状态：6 个合成场景完成诊断；单个标题改名使同篇三组保存布局均不恢复。方案见 LAYOUT_CONTINUITY_PLAN.md；LC-A1 首批改名候选已技术验证，待 LC-P1 用户验收；复杂匹配仍有限制；LC-A2 纯增删局部修复已技术交付，待 LC-P1 用户验收。

反馈填写示例（模板，不是已存在的问题）：`新反馈 ID / 用户体验 / 我在…场景尝试…，实际…，希望… / 优先级待定 / 待技术复现`。

## 关键决策记录

| 日期 | 决策 | 来源与影响 |
| --- | --- | --- |
| 2026-10-26 | 真实库试用放在当前项目副本，仅两个知识目录及引用图片 | 用户在本聊天明确确认；日常库不安装，禁止路径不读取 |
| 2026-10-27 | 新建双方可编辑的 TODO，记录技术和产品分工及完成状态 | 用户本轮提出；从本轮开始维护，用户体验验收与技术测试分开 |
| 2026-10-27 | 4.5–4.8 建议拆分为体验、桌面稳定性、性能和交付 | Codex 建议，待用户调整/排期；未启动执行 |
| 2026-10-27 | 将昨日插件安装到日常库，用真实学习驱动反馈 | 用户本轮提出并批准安装权限；沿用已验收构建与两个目录范围，不修改笔记，启用由用户完成 |
| 2026-10-27 | 独立库验收 0.0.2 后明确授权升级日常库测试 | 用户确认修复奏效、体验顺畅；只替换三个运行文件并保留现有设置，旧运行文件留本地备份 |

## 更新记录

- **2026-12-01 / Codex（UX-TAP-01 用户验收）**：用户回报单击反馈快且几乎无延迟、双击聚焦保留/详情延后、滑动顺畅、长按预览正常，按这四项登记 iPad 人工验收通过并关闭已报告场景。仅维护验收文档，未新增计时数据、未重跑工程门禁、未改生产源码或发布。

- **2026-12-01 / Codex（UX-TAP-01 优化实施）**：按用户确认方向将普通点按画布反馈与详情判定分离，保留双击/长按等参数；补取消时恢复已确认选择。RED/GREEN、生产 HUD/Undo 回归、完整 check/clean 及独立复核已完成；生成仍标 1.0.1 的独立候选，待用户 iPad 体验。未将桌面探针噪声当作真机性能提升，未提交、推送、安装日常库或发布。

- **2026-12-01 / Codex（UX-TAP-01）**：登记 1.0.1 深度使用正面反馈及 iPad 点选迟滞；核对活动基线后，定位普通浏览的 400ms 双击等待，用隔离时钟验证选择/绘图调用时序。未将模拟值写作真机性能，未改生产行为；用户已确认主要为普通浏览模式，优化方向尚未实施。

- **2026-11-29 / Codex（PATCH-101 发布）**：按用户明确授权完成 1.0.1 元数据、回归/发布门禁、公开差异逐提交审查、PR #2/main 集成及 CI、无 v 标签与正式 Release；实际下载三资产逐字节等于冻结包。Android 与其他未做事项后置；社区门户浏览器不可用，状态待独立核对。日常库未升级。

- **2026-11-29 / Codex（POST1-UNDO iPad 用户验收）**：用户明确报告 iPad 拖动保存、撤销、重做符合预期；回传包三运行文件与候选逐字节一致，23 条共享操作完整回放及几何兼容通过。用户确认截图后另有操作，末态无需对应截图3。按已报告场景关闭；未改源码，未重跑上一阶段测试或进行跨端传输/发布。

- **2026-11-29 / Codex（POST1-UNDO 独立库续验）**：按用户要求在原独立 PC 库与原 profile 复验，真实窗口标题/笔记/文件夹的保存、同步回显后撤销/重做及冷重开布局保持均技术通过；未改日常库，iPad 更新包已准备，体验及真实跨端结果待用户回报。本阶段未改生产源码，未将旧工程测试写成新执行。

- **2026-11-29 / Codex（POST1-UNDO）**：按用户反馈在 1.0.0 活动树定位自动保存后的同步回显误清撤销栈；最小修复、失败/通过对照、完整工程检查及合成浏览器回归已完成。用户补充 PC/iPad 均复现；真实设备复验仍待进行。

- **2026-11-25 / Codex（QUALITY-G1-G5）**：按授权修正草稿普通区入口，扩展原合成/磁盘/浏览器回归，先失败后通过；文档版本/范围/静态覆盖口径已校准。最终check、disk4、浏览器11项/40截图及10文档71链接检查通过，独立复核无阻断；本地保存检查点，未替换原生验收库、未推送或发布，G1待用户短验。

- **2026-11-25 / Codex（QUALITY-READY）**：按用户要求完成文案Git检查点及六项质量/1.0剩余事项核对。默认工程检查和已提交源码干净归档重建通过；私有测试资料未提交。技术/用户验收与历史/当前候选证据分开，详见准备清单；不据此宣称1.0可发布。

- **2026-11-25 / Codex（SYNC-COPY恢复验收窗口）**：用户电脑重启后，按请求用原独立profile重新打开Knowledge Map Copy Trial，原生窗口已显示知识图谱。未新建/重置库、未操作同步开关，文案体验验收仍待用户反馈。

- **2026-11-24 / Codex（1.0计划实施）**：按用户明确要求开始Q0–Q5；保全工作区、保存正式计划、归档历史清单并原文保留反馈/决策。已运行与待执行分列见活动任务和执行记录。没有设备升级、产品验收或发布。

历史逐轮更新完整保留在[历史清单](docs/archive/TODO_before_quality_2026-11-24.md#更新记录)。

- **2026-11-24 / Codex（QUALITY-ENV）**：按用户明确授权收敛工作区，锁定一键体验与已发布恢复两条来源，三方整合、保全原现场，建立基线/分支/入口检查和结果。技术与设备/用户验收区分，无新发布或日常库操作。

- **2026-11-24 / Codex（SYNC-COPY）**：落实用户确认的五处双语文案，工程/词典/一键面板显示与候选字节核验通过；生成本地三文件测试候选，待用户体验验收。源码及记录尚未提交；没有推送、发布、设备安装或日常库操作。

- **2026-11-24 / Codex（SYNC-COPY独立库准备）**：按用户要求创建并打开全新合成验收库及独立Obsidian配置，只安装本轮三文件候选，安装摘要一致。新库信任对话框需用户手动处理，插件尚未启用，不将准备完成写为体验通过；旧库及日常库未操作。

- **2026-12-01 / Codex（SYNC-CONFLICT-UX 实施）**：按已评审方案完成统一状态、图谱提醒、共用单窗口及高级分组；原点选源码摘要保持。自动化/磁盘/浏览器及独立复核通过，独立候选已核对；PC/iPad 原生与实际跨端及用户体验待验。未提交、推送、发布或升级日常库。

- **2026-12-01 / Codex（SYNC-CONFLICT-DONE-HINT）**：登记用户 PC/iPad 两种传输顺序的限定反馈与七张截图。成功提示增加可关闭说明，并修正成功态残留待发布介绍和按钮；20 项浏览器及完整 check 通过，新候选已生成。保留首次确认 epoch 保护提示观察；未改同步门禁、未重跑设备或发布。

- **2026-12-01 / Codex（UX-BATCH-20261201 需求记录）**：只读核对首次加载/建图、范围过滤与同步提示代码；登记四类新目标及统一候选安排。新用户默认全部纳入已有实现，标题排除属新增能力，后代处理语义尚未确认。未新增实现、未打包/发布或操作设备。

- **2026-12-01 / Codex（UX-BATCH-20261201 实施交付）**：四类新目标及此前点选/冲突成果已整合为一个候选；50 脚本完整 check/clean、真实 DOM/IndexedDB、冻结手势及独立复核通过。原生设备、实际云传输和用户体验单列待验；未安装设备、操作日常库、提交/推送或发布。

- **2026-12-02 / Codex（SCOPE-JOIN-RECOVERY / SCOPE-SYNC-SCROLL）**：按用户要求暂停双端验收，保全报告；两项技术修补、双语提示、故障诊断、独立复核及最终 check/clean/浏览器通过。冻结 Knowledge-Map-Shared-Scope-Fix-20261202-99ce4c8e 独立三文件包，旧包未覆盖。原生最初 cause 未保留，当前保持待用户原库续验；未替用户验收、未安装设备/日常库、未提交推送发布。

- **2026-12-02 / Codex（SCOPE-BACKGROUND-IDB）**：记录用户上次原库恢复/滚动通过的限定反馈；新后台返回红字按独立P1处理。只读查看回传包及恢复后报告，生产 bundle 中断对照、一次只读重试、持续错误/写入/预算守卫及独立复核完成，最终 check/clean 均通过。新候选 86e45676 保留旧99包，仅待原库 Safari 返回短验；不宣称OS成因或真机修复已通过，不修改用户库/日常库、未提交推送发布。

- **2026-12-02 / Codex（SCOPE-BACKGROUND-IDB 用户验收）**：用户明确确认原库冷重开、B 隐藏/布局一致、iPad 开关不跳页，以及 Safari→微信→Obsidian 返回持续绿色 clean；两截图本机保全。按所报场景关闭该P1，未扩大为长期后台/所有OS交错/全部同步验收。下一步安排 iPad 移除 B 隐藏规则后同步到 PC，尚待操作。本轮仅更新记录，未改运行源码、未重跑工程测试、未重新打包或发布。

- **2026-12-02 / Codex（反向范围同步用户验收）**：按用户报告登记 iPad 解除 B 排除→云传输→PC 自动显示/去规则的功能结果通过；短暂 scoped-input-changed 与 PC 冲突提示另列P2待复现，未归因设备卡顿或标体验全通过。下一项 PC→iPad 标题整分支排除待用户。仅记录/读代码及旧合成测试笔记标题，未改运行源码、未重跑测试、未打包发布。

- **2026-12-02 / Codex（范围保存修补）**：保全八图，登记标题整分支最终结果用户通过及PC每次保存稳定报错；真实宿主和生产DOM先失败后通过。修正scoped自写active-I/O归属与编辑提示，真实外部变化/晚到事件负控保持，最终check/clean/浏览器及独立复核通过。新438169b4包与源码清单/恢复包已冻结；待原库不离开设置页保存短验。未替用户验收修补、未改设备/日常库、未提交推送发布。

- **2026-12-03 / Codex（范围保存修补 PC 首段用户验收）**：收到三张PC截图与明确回报，登记原库移除主线规则保存直接转绿、无红字、标题恢复且无冲突提示通过。iPad未操作、重复添加保存未报告，父任务保持部分待验。下一步先PC云上传、iPad云接收当前解除排除结果，不先重加规则，完成后再验iPad本机保存。本轮仅更新记录/保全截图，未改运行源码、未重跑工程检查、未打包发布。

- **2026-12-03 / Codex（PC重复保存与Select again用户验收）**：按用户修订后的实际流程登记PC重新添加A主线、Select again改为B补充/观察及两次PC→iPad传输正常，全程无冲突提醒；四张唯一截图本机保全。未将原计划中间空规则传输或iPad本机保存补记通过。下一步iPad移除当前观察规则保存，再向PC传回；仅维护验收文档，未改源码/重跑检查/打包发布。

- **2026-12-03 / Codex（iPad保存与反向同步用户验收）**：按五图及明确回报登记iPad移除观察规则保存直接转绿、观察恢复及iPad→PC规则/图谱一致，全程无冲突提示。结合PC重复保存/重新选择路径，范围保存P1按已报告场景关闭。下一步准备双方独立范围修改后冲突流程，尚未执行；仅维护验收记录，未改源码、未重跑检查、未换包或发布。

- **2026-12-03 / Codex（并发范围准备）**：收到两端保存不同整篇笔记排除的明确回报及两图，登记准备完成；尚不认定已检出或解决真实冲突。安排PC→iPad→PC顺序传输，先看范围与布局预览并取消，不确认赢家。本轮仅维护清单/证据，未改源码、运行新工程检查、换包或发布。

- **2026-12-03 / Codex（并发范围入口修补）**：登记用户PC→iPad→PC后两端文件检查状态及Details仅written，保全三图。只读PC12条记录0blockers且planner两范围，宿主RED定位类型被二次status丢失；仅修内部类型保留及Details当前原因。新增负控最初碰撞已接受ID受扫描顺序影响，干净导出发现精确reason断言不稳定，已改未接受远端ID并断言前提，最终check/clean通过。生产DOM预览/取消与旧回归通过，独立复核无阻断。新6bab6239候选及源码/证据本地冻结；待原两端换包后仅预览并取消，未替用户确认范围/收敛，未改设备或推送发布。

- **2026-12-03 / Codex（iPad诊断补证）**：用户补充前述传输后iPad高级Diagnostics的Details为scope-conflict，截图仍见Recovery options；普通Details折叠，与此前PC普通Details written不混同。支持已定位的范围冲突误分类，原6bab6239方案和下一步预览/取消不变，尚无换包结果。本轮仅本机保全一图、更新记录；未改源码/包、未重跑测试或操作设备。

- **2026-12-03 / Codex（冲突入口与PC稍后处理用户验收）**：按三图和明确回报登记两端换6bab6239重开后出现范围审阅入口、PC两方案弹窗及Handle later保留B/Welcome/提醒通过，关闭入口误分类P1已报告路径。两方案范围详情尚折叠，下一步只展开核对排除A/B再回图，不默认编号与设备对应。未确认赢家、未记跨端收敛或iPad弹窗验收；仅保全截图和维护文档，未改源码/包、未重跑工程测试或操作设备。

- **2026-12-03 / Codex（范围方案详情用户核对）**：保全PC展开两卡截图，本次Option1排除整篇B、Option2排除整篇A，余范围字段一致；用户未选择未确认、按钮仍禁用，登记详情准确及展开不选择路径通过。下一步仅PC按内容选择排除B方案并确认，先验本机结果，iPad及云传输保持不动；确认/收敛仍待验。本轮仅文档及私有证据，无源码/包更改或新工程测试。

- **2026-12-03 / Codex（PC确认决定本机结果用户验收）**：用户确认排除B方案后弹窗自动关闭，三图支持PC仅A/Welcome、Hidden content排除整篇B、Layout sync绿色且无冲突；登记本机确认结果通过，完成提示驻留未验。下一步PC→iPad→PC传输后核对iPad提醒自动消失、规则/状态及双端一致，不重复选赢家。跨端接收仍待验；仅维护文档并保全三图，未改代码/包、重跑测试或操作设备。

- **2026-12-03 / Codex（范围决定跨端收敛用户验收）**：保全四图与最后PC正常的明确回报；iPad接收后原提醒自行消失，图谱/规则/绿色状态一致，PC回传后无新冲突。关闭SCOPE-ACCEPT-CONCURRENT-RANGE已报告完整路径，单列决定后双端冷重开待验；不要求重做分叉/范围选择，不回填未测布局几何或iPad独立确认。仅维护记录/私下证据，未改源码/包、运行新工程测试或操作设备/远端。

- **2026-12-03 / Codex（范围决定双端重开用户验收）**：保全PC/iPad各三图及明确回报，登记两端重开后A/Welcome、排除B、同步开启/绿色、旧提醒不复现通过，关闭SCOPE-ACCEPT-DECISION-REOPEN。本次范围冲突准备→交换→预览/取消→PC确认→跨端收敛→双端重开完成已报告验收闭环；未将其他未测场景或驻留完成提示补记通过。仅文档/证据维护，未改源码/包、重跑工程测试或操作设备/远端。

- **2026-12-03 / Codex（后续验收排序）**：用户问下一步，依据已批准计划Review Focus选择PC新范围与iPad旧范围手动布局并发；登记共同基线及仅准备阶段的具体步骤，不重复已通过纯范围冲突。实际准备、文件交换与选择结果均待用户；仅文档维护，无新工程测试、换包或设备操作。

- **2026-12-03 / Codex（范围/布局并发准备用户反馈）**：保全三图，登记PC排除A/仅B与Welcome、iPad保留旧范围并左移Welcome的本机准备完成；尚不认定共享因果分叉或保存记录已核验。下一步PC→iPad→PC交换后仅PC打开范围+布局预览、展开规则截图并稍后处理，不确认方案。仅文档和私有证据维护，无代码/包或新工程检查、设备操作。

- **2026-12-03 / Codex（范围/布局成套预览用户验收）**：保全三图及PC→iPad→PC交换回报，登记两端冲突检出、PC两方案范围与手动布局配对正确、Handle later后PC/iPad各自范围及位置不变且提醒保留通过。下一步PC按内容选排除B+Welcome左移方案，本次Option2，先验本机确认，不传输；未记确认/收敛通过。本轮仅文档/私有证据维护，无代码/包变更或新工程测试、设备操作。

- **2026-12-03 / Codex（PC确认成套范围与位置用户验收）**：保全两图，登记PC选择iPad方案后排除B、显示A/Welcome且Welcome左下，图谱无冲突顶栏，范围/位置成套采用通过；未附本轮Layout sync状态，后续传输时一并核对，不认定绿色已验。下一步PC→iPad→PC决定传输、iPad自动解冲突和两端几何/状态收敛待用户；无源码/包更改或新工程测试、设备操作。

- **2026-12-03 / Codex（范围与手动布局跨端收敛用户验收）**：按PC→iPad→PC完整回报登记iPad自动消除提醒、双方排除B且Welcome左下、末次PC无冲突不变通过；两图分别证实双端绿色状态，图谱/规则最终结果依据文字，无第三张图谱附件可核验。关闭本项热接收收敛，单列本份手动布局重开保持待验，正常文字回报即可；无代码/包改动、新工程测试或设备操作。

- **2026-12-03 / Codex（手动布局双端重开用户验收）**：用户回复“两端重开均正常”，按前轮明确核对项关闭SCOPE-ACCEPT-RANGE-LAYOUT-REOPEN；本次范围变化与旧范围手动布局并发的准备、保护、预览/取消、成套确认、跨端收敛及重开保持验收闭环。仅文字反馈/文档维护，无新增截图、源码/运行包变化、工程测试或设备/远端操作。

- **2026-12-03 / Codex（同范围布局验收排序）**：用户问下一步，按已批准SC-13/真实布局冲突路径选择保持范围、双端分别改同一根组Welcome位置，后续在iPad处理，补本轮移动端明确确认。先仅准备且暂停云传输；各阶段未执行保持待验，不重做已通过范围冲突。仅清单/结果维护，无代码/包或设备操作、新工程测试。

- **2026-12-03 / Codex（同范围布局双端准备反馈）**：保全两图，登记PC Welcome右下、iPad Welcome左上且双方A/Welcome的本机布局差异；保存记录/私有凭据未读。下一步结束调整保存后PC→iPad→PC交换，仅iPad预览两布局并稍后处理，确认与收敛仍待验。仅文档/证据维护，无源码/包变化、新工程测试或设备/远端操作。

- **2026-12-03 / Codex（iPad同范围两布局预览反馈）**：保全一图，按iPad原生界面确认冲突提醒和右下/左上两布局预览，用户已Handle later未确认；文字称PC但未额外推断PC预览或第三次同步。范围折叠、取消后位置/提醒未回报，下一步仅展开核对和稍后处理后文字确认；未记本项确认或保护结果通过。仅记录/私有证据维护，无代码/包及新工程测试、设备操作。

- **2026-12-03 / Codex（iPad同范围预览/稍后处理用户验收）**：保全展开两卡一图，均整篇排除B且分别Welcome右下/左上，用户确认Handle later后各自位置和提醒保留，登记同范围详情/取消保护通过。下一步仅iPad选PC右下布局并确认，先验本机结果和弹窗实际完成方式，不传输；确认/收敛未记通过。仅文档与私有证据，无代码/包、新测试或设备操作。

- **2026-12-03 / Codex（iPad明确确认与完成提示用户验收）**：保全三图，登记右下方案确认后完成标题/绿色传输与关闭说明、Close preview及主动关闭、本机采用右下且无提醒/绿色通过；完成提示任务补记当前范围/布局窗口原生证据，旧窗口边界保留。下一步iPad→PC→iPad决定传输，不重复选方案；收敛/重开未验。仅文档与私有证据维护，无源码/包、新工程测试或设备操作。

- **2026-12-03 / Codex（iPad决定反向收敛用户验收）**：用户按前轮传输核对项回复“测试完成，全部正常”，登记同范围布局冲突iPad决定传回PC并回同步均正常，关闭此热接收收敛路径。仅本次移动端决定双端重开保持另列待验，正常文字确认即可。无新截图、源码/包变更、新工程测试或设备/远端操作。

- **2026-12-03 / Codex（同范围iPad决定重开用户验收）**：按用户“两端重开均正常”关闭SCOPE-ACCEPT-SAME-SCOPE-LAYOUT-REOPEN，本次同范围双端布局分歧→iPad预览/取消→明确确认/驻留完成提示→反向收敛→双端重开验收闭环。文字确认、无新截图；仅清单/结果维护，没有源码/包、测试或设备/远端操作。

- **2026-12-03 / Codex（关闭期间工作验收排序）**：用户问下一步，核对既定SC-27及宿主已有关闭期间保护测试，选用当前一致库准备iPad关闭布局同步后移动Welcome、PC解除B排除。仅准备阶段，尚未执行、未传输或重开同步；产品通过和后续实际结果保持待验。仅文档维护，无源码/包、新工程测试或设备/远端操作。

- **2026-12-03 / Codex（关闭期间两端准备反馈）**：保全三图，记录PC解除B排除后双笔记+Welcome，iPad排除B且Layout sync关闭/保留本机工作。实际Welcome左上与原指导左下不同，按图更新参照不重做。下一步只PC→iPad坚果云传输，保持插件同步关闭，先验关闭状态接收不覆盖；尚未登记此接收保护或重新开启通过。仅文档/私有证据，无源码/包或新测试、设备操作。

- **2026-12-03 / Codex（关闭接收保护用户验收）**：用户按前轮核对回复全部正常且iPad无解决冲突提示，登记关闭Layout sync接收远端文件时本机范围/左上布局/关闭状态保持及不打扰通过。下一步仅iPad重新开启，先看状态及本机工作保护，不选/不传输；开启审阅流程待验。本轮文字回报/文档维护，无新截图、源码/包、新工程测试或设备操作。

- **2026-12-03 / Codex（重新开启保护及入口反馈）**：保全三图，登记iPad开启后左上本机图谱/范围保留、黄字待审通过；用户Open sync settings进入高级设置而非弹窗、没Handle later，按实际导航记录。只读核对普通Review and save to sync folder先开草稿预览，Cancel/×可取消，确认发布独立；下一步仅预览截图取消，不确认/传输。无代码/包改动或新工程测试、设备操作。

- **2026-12-03 / Codex（本机保存草稿预览反馈）**：保全一图，确认pending布局预览含Newest saved draft左上缩略图及Cancel/Confirm，用户×关闭未确认；未回报关闭后保持，故仅记录操作。下一步重开核对同草稿后明确Confirm授权写共享，先观察后续状态/视图，不继续云传输或选新方案。无代码/包、新工程测试或设备操作。

- **2026-12-03 / Codex（SC-27草稿确认P1修补）**：用户Details仅local-layout-draft已纳入定位；本地旧包失败证据、修复后工程及生产DOM回归分别保全。未改原设备或共享文件，未把新候选技术结果记为原生通过。用户回复继续，接续新候选原现场验收。
