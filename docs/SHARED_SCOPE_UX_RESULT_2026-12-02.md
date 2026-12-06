# 共享范围与低打扰交互：实施、验证与统一测试

日期：2026-12-02（Asia/Shanghai）。技术实施已完成，等待用户 PC/iPad 体验验收。未安装日常库、未操作坚果云、未提交、推送或正式发布。

## 交付身份

基于源码检查点 `8e3106de5780ff209c56f22ffa49835be8194f4f` 的当前未提交候选，保留开工前已接受的点选、排除设置、同步和恢复改动。原候选保留。

- 新 ZIP：`.local/candidates/Knowledge-Map-Shared-Scope-20261202-a4b385e4-runtime.zip`，290166 bytes。
- ZIP SHA256：`c10b38b68902a2a6f8b33380483eaac95949da36e0bda2f0912bbf23c4b4e80e`。
- ZIP 恰含 main.js、manifest.json、styles.css，CRC 通过；解包字节等于冻结目录及 dist。
- main.js：1019366 bytes，SHA256 `a4b385e44e606a6a2a1e39257d352781e20f5c2922302ebf49284b9db980aa8d`。
- manifest.json：308 bytes，SHA256 `93cb01da941b287b06b77c3a6b10a007fe161b4b1a969d45d9879e5a8347c5dd`。
- styles.css：3335 bytes，SHA256 `e75647c5f7877ab7d6bfede3036578c3e54e76beb15a5f1ba9253026e67a19de`。
- 声明版本仍为 1.0.1 开发候选；版本号不能区分前后候选，安装以三文件字节为准。
- 324 份 src/scripts 源码清单身份：`e9929373d480f20d8cc4c54ce95cd94cc5a04cc08227a2aaa4b4d407b8b64588`。具体路径/摘要保存在私有 final-source-manifest.json，不夹入运行包。

## 最终行为

开启布局同步后同时共享 include、exclude、exclude_notes、搜索式 exclude_rules 和 remap。语言、主题、视角与本机许可不共享。范围决定携带对应布局和图谱依据，不从不同分支拼接坐标。

能够证明全新、未改范围/布局/未恢复工作的第二台设备，会自动采用唯一完整、兼容的共享范围与布局。旧安装、来源未知、真实本机工作、多来源或并发分歧进入审阅；空目录不能证明远端为空。无用户后代的中性种子可让位，迟到的用户后代重新参与判断。

保存前按当前本机文件显示新增/隐藏的笔记、标题和文件夹；重叠规则按元素身份去重。搜索、选择、取消保持草稿语义。预览复用文件快照和解析结果，不因每次按键重读全文。空标题标记被跳过，旧非空标题和重复分支语义保留。

未收到依赖或笔记时等待。观察到完整正常的新增、删除、更名、未调整分支标题演进时沿既有协调机制更新，不把一次缺失扫描当删除。范围一致仍不代表笔记正文/结构一致，正文冲突交由外部工具和用户处理。

自有窗口有关闭入口；保存期间关闭请求延后到操作结束。关闭保留待办，不表示冲突已解决。写共享成功后显示“此时预览窗口可以关闭”，成功绿不代表所有设备已收到。后台唤醒更新持续状态，不反复自动开窗；关闭偏好仅本机保存。

完整备份保留已接受、待发布、归档待发布、其他范围分支、迁移原件与不透明原始共享文件字节。高级恢复可选择保留版本或填写备份文件夹/目录 ID；先恢复到本机，另行明确审阅是否共享，不复制安装身份或许可。保留原历史布局恢复、完整导出、整理历史和兼容导出流程。

## 工程决定与审查

实际读取并采用 verified-development-delivery、executing-plans、TDD、systematic-debugging、verification-before-completion 和收尾技能。遵守用户现有范围：保留原分支和私有证据，不自动提交、清理或发起合并菜单。

- 复用既有隔离活动树，以 .local 执行账本和开工前摘要记录替代另建 checkout；参考目录不编辑。
- 新物理协议独立位于 scoped-v1。逻辑连接继续复用既有连接身份和一键授权；旧记录保留，迁移来源清单检测旧端后续写入。
- 非空范围 checkpoint 仅在内存投影为分块 schema3 根操作，复用原组级规划/协调；不向旧传输写这些投影。空 checkpoint 不制造无效空操作。
- 只准备活动范围合同，按笔记/配置 epoch 缓存，不按布局保存或共享文件唤醒重复构图；活动选择超过 8 个进入容量保护，不丢弃分支。
- 新 UI 影响检查复用 exclusion_settings_browser_check，真实磁盘/新进程另用 sync_scoped_process_check；旧名 disk_check 中的内存故障注入不冒充磁盘证明。
- 旧历史恢复浏览器脚本最初假设恢复按钮始终展开。开工前差异已包含折叠组；脚本改为先实际打开恢复组，再执行原恢复断言，没有为测试展开产品默认界面。

一次独立全改动只读审查提出三项，均接受并完成失败→通过回归：写前预检文件/字节容量；把仅存在于 pending/archivedPending 的成套工作纳入恢复；来源记录缺少完整布尔证明时禁止判 pristine。截图检查额外纠正一处未翻译的重新载入按钮。没有已知未处理的审查问题；审查没有独立运行测试，也不替代真机验收。

## 实际技术验证

私有证据根：`.local/shared-scope-20261202`；保留开工前 before.json/before.diff、progress.md、各次失败及最终日志。

- `npm run workspace:check` 退出 0。
- `npm run check` 退出 0：构建、65 个合成检查脚本、现有定向 ESLint/Prettier/TypeScript、打包/安全路径及公开文本守卫、基线合同。静态工具并非覆盖全部生产 JS；公开守卫不等于完整秘密审计。
- `npm run test:clean` 退出 0：不含 .git、node_modules、私有笔记或现场证据的源码副本，65 脚本与打包通过，main.js 与冻结构建逐字节相同。
- `sync_scoped_process_check.mjs`：真实磁盘、设备绑定认证私有日志、四个新进程退出点（意图后/共享写后/接受前/接受后），重开沿用原逻辑决定和实际安装 ID。不能推断断电持久性。
- `sync_scoped_host_check.mjs`：实际 unified host、配置投影、组模型及草稿队列；双端自动采用、范围保存/接受、真实布局发布、结构演进、缺文件保护、关闭期间修改、外部配置选择、完整导出/范围恢复、整理历史和兼容导出。
- 浏览器退出 0：exclusion_settings_browser_check、sync_dialog_browser_check、ux_first_use_browser_check、sync_conflict_ux_browser_check、tap_feedback_browser_check、layout_undo_browser_check、layout_upgrade_browser_check。均为自有无头 Chrome、合成 App/文件/Modal/IndexedDB 环境；不计原生 Obsidian、实际坚果云或 iPad 通过。
- 自有生产窗口清单：范围选择器、加入审阅、布局冲突审阅、简洁设置确认、高级设置确认、历史布局恢复、范围与布局审阅。旧独立 recovery-entry 探针不在当前生产入口。未将 Obsidian/第三方自身窗口算入承诺。
- 固定测量：30 篇合成笔记、10 个历史范围版本、5 次重复唤醒，只构图 1 次；笔记 epoch 改变后共 2 次。一次本机 Node 记录冷接收 38.270ms、五次重复合计 76.484ms、堆变化 3768704 bytes。记录计数与原始结果，不设臆造阈值，也不称为 iPad 性能。

## 40 项场景证据索引

下列是已执行的核心技术门禁映射，不是 40 项完整跨设备笛卡尔积或真实传输全部通过。每项的 PC/iPad、真实文件到达顺序和体验均仍待统一验收；特别是长期离线三端、OS 只读/满盘、真实锁竞争与移动休眠尚无新真机结果。

脚本简称：J=sync_scope_join_policy_check；C=sync_scoped_contract_check；W=sync_scoped_workflows_check；T=sync_scoped_transport_check；H=sync_scoped_host_check；D=sync_scoped_process_check；R=sync_scoped_restore_check；B=sync_scoped_recovery_check；I=scope_impact_check；N=dialog_dismiss_check。均在 scripts 目录，Node 后缀 .mjs。

- SC-01：J/W 的默认范围、中性种子合流；首次引导浏览器。
- SC-02：H 的 PC 自定义→全新默认移动端自动采用。
- SC-03：J/W/H 的本机范围工作保护、显式选择及取消。
- SC-04：J 的 layoutEdited 来源保护；旧布局加入/冲突门禁。新端预先拖动的完整真机组合待验。
- SC-05：J 的未知/损坏/不完整来源；D 的认证私有状态冷开；旧设备身份保护门禁。
- SC-06：J 的未知来源与本机许可边界；原私有配置/宿主守卫。跨端仅复制 data.json 待真机。
- SC-07：C/W 的中性种子让位、过期种子续接。
- SC-08：C/T/D 的缺因果父、缺范围引用、笔记依据不足与无半接受。
- SC-09：W 的相同中性根归并与确定身份；C 的不完整种子等待。
- SC-10：C 的迟到用户后代重新激活与排列输入；三端真实增量传输待验。
- SC-11：C/W 的因果分支与到达顺序判定；长期离线真实设备待验。
- SC-12：C 的真实几何不同组自动合并，原 sync_layout_check。
- SC-13：C 的同组冲突、真实冲突浏览器及原冲突门禁。
- SC-14：W/C 的等价范围合流、不同范围审阅与不同 checkpoint 分歧。
- SC-15：C/W 的范围分支保护，H/R/B 的成套恢复与原件导出。
- SC-16：H/W 的过期 token/同一 pending ID，真实弹窗实时失效/重载。
- SC-17：T/C 的物理副本/截断/未知输入/同 ID 异内容/缺父引用。
- SC-18：C/H 的缺笔记与保存前完整性门禁；选择性云端占位的 OS 行为待验。
- SC-19：C 的多余笔记图谱依据不兼容。
- SC-20：C 的结构/几何差异；现有身份/标题回归；不声称检测全部正文冲突。
- SC-21：H 的新增、修改标题、保留手动组的更名、删除正向收敛及缺文件拒绝。
- SC-22：graph-basis 路径碰撞及原 pipeline/exclusion remap 合同；跨 OS Unicode 实际文件名待验。
- SC-23：exclusion_rules_check 与排除设置浏览器的重复、空标题、失效/缓存歧义和重新选择。
- SC-24：C/J/I 的空图、默认/有意范围与缺笔记依据；真实全空操作待验。
- SC-25：H/设置浏览器的编辑保护与原 store/host 多视图门禁；实际多窗口组合待验。
- SC-26：H 的外部范围选择仅生成本机待审工作，不广播为普通保存。
- SC-27：H 的关闭期间范围可用、重开需审阅；既有离线布局恢复浏览器。
- SC-28：D 的四个真实进程边界；原持久化/认证门禁；未穷举所有 I/O 指令与断电。
- SC-29：sync_scoped_disk_check 的持久化故障、旧 G6/G8 配额/锁门禁及新写前容量门禁；真实满盘/只读待验。
- SC-30：T 的旧来源缺失为等待、新增为阻断及物理相同副本；真实混版运行待验。
- SC-31：B/R/H 的完整备份、待发布/归档工作恢复、原件、跨安装不复制权限；旧 G6/G7/G8。
- SC-32：生产 Undo 浏览器的同布局回声保护、原结构边界清历史；H/R 的跨范围草稿恢复。实际两端 Undo 待验。
- SC-33：首次引导 Node 的设置入口状态及浏览器图谱 checkbox；状态配色/本机偏好隔离。
- SC-34：真实弹窗 X/Esc/保存中关闭失败、成功关闭；D 的已持久化待办；原生卸载交错待验。
- SC-35：N 的本机去重、64 项溢出抑制和重开；后台渲染不自动重复开窗。
- SC-36：J/原 catalog/easy_setup/registry 的多来源不任意选、foreign namespace 守卫。
- SC-37：C 的合同/实际图谱验证、空标题解析版本和既有几何守卫。
- SC-38：sync_scoped_budget_check 的写前文件/字节边界；sync_scoped_performance_check 的历史与重复唤醒缓存；原扫描预算门禁。
- SC-39：I/排除规则/实际 vault preview 的禁止路径先过滤；pipeline 合同不将 PNG/PDF 作为笔记。
- SC-40：原 unified_candidate 的合并唤醒、H 的 epoch 门禁及真实弹窗监听释放；实际休眠/移动后台待验。

## PC/iPad 统一验收步骤

补充说明（2026-12-02）：替换三运行文件属于旧库升级，不会把旧库变成首次安装；原同步授权应保留。验证第一步可保留原 PC 库作为发送端，在原 iPad 库完成坚果云下载后，另建一个全新 iPad 临时库，仅按原相对路径复制测试笔记及整个 Knowledge Map Sync 文件夹，再单独安装候选的三运行文件。不要复制旧 .obsidian 或 data.json。这个临时库可以只做一次性初次读取，不必另配坚果云；这不单独证明临时库直连传输通过。先确认默认范围下某篇笔记可见，再开启同步，检查它是否按 PC 已保存的排除规则自动隐藏、设置是否跟随且无需选择赢家。缩放和视角仍各端独立。原来两个已连接库继续承担后面的双向传输/冲突测试。

保留现有两个独立测试库和原完整备份，避免用日常库。两端替换同一个 ZIP 中的三个标准文件并重载；版本号相同不证明替换成功。需要首次状态的场景，请另外创建只含合成笔记的全新测试库，不删除已有库或身份日志。

1. PC 先设一个小范围（如 A/B 两篇），开启同步，经坚果云把笔记与整个 Knowledge Map Sync 文件夹传过去。全新移动端保持默认全部 include，首次建图后勾选同步：应自动采用 PC 范围及布局，不再要求选择赢家；进度/缺文件提示仍可显示。
2. 反向先在移动端开启、再让 PC 共享文件到达：没有本机修改时应采用已有版本；如果等待期间实际改过范围或拖过布局，应保留工作并要求审阅。
3. 单端修改隐藏笔记/整条标题分支。保存前核对新增/隐藏计数，取消不改变图谱或共享文件；保存、传输后另一端采用。图片/PDF 不应成为节点。
4. 同时改成两个不同范围并交换文件，再做“一端改范围、另一端拖旧范围布局”。应比较范围与对应布局，不自动并集；关闭和重开预览仍能找到待办，另一分支可从高级恢复找到。
5. 再制造同范围同组布局冲突，先取消、再明确选择确认。原点选、长按、双击和同范围 Undo/Redo 保持；成功后显示可关闭提示、无无效重试按钮。
6. 暂缓传一篇范围内的笔记，只先传共享决定。接收端应等待、保留原工作，不自行发布缩小图谱；笔记到齐后继续。随后验证正常新增、更名、删除与标题修改可收敛。
7. 关闭同步后调整本机范围/布局，重新开启先审阅；外部覆盖 data.json 仍需审阅。恢复旧范围分支先到本机，跨范围旧 Undo 不应直接套到新模型。
8. 保存中按 X/Esc、切换设置页；失败时待办保留，重新进入可继续。关闭同一问题后后台/重开不反复弹窗，持续提示和主动处理入口仍在。
9. 两端重开，确认范围、最终布局与状态一致。将核心步骤在 PC→iPad、iPad→PC 两方向各做一次。

请记录实际行为、操作次序、哪端先传输及必要截图；不需要重复测试开发工具或做全部排列。真实正文并发修改仍交给坚果云/用户解决。用户反馈前本轮保持“待用户验收”。

## 限制

未运行原生 Obsidian、新候选坚果云传输、iPad 测试或长期离线压力；无断电持久性、全平台性能、全秘密审计或所有并发交错保证。旧版本不能主动理解/停止新协议，新端只能检测旧来源变动并暂停。原日常库与原候选均保留，后续安装、正式发布和推送仍按用户明确授权执行。


## 2026-12-02 真机验收续报：首次采用后进入恢复状态

PC 写共享成功、坚果云上传及 iPad 下载均由用户截图记录完成；iPad 首次图谱 A/B 均可见，点 Later 后从设置启用同步，先绿后红，B 已隐藏但状态为 recovery-required。详情仅显示通用状态，未取得原异常原因。本次 SC-02 稳定接入未通过，已列 SCOPE-JOIN-RECOVERY（P1）定位；自动化历史通过不覆盖该原生交错。当前保留原冻结包和两端现状，未执行破坏性恢复。合成异步图谱重建初次复现仍 ready，不作为已修复证据；后续先采集内置诊断。


## 2026-12-02 恢复误报与设置页跳动修补

用户要求两项一起修补后再继续 PC/iPad 验收，现已完成技术验证并生成独立候选；原库、原 a4b385e4 包及原生报告保留。原生 SC-02 仍待短验，不能以合成通过覆盖用户反馈。

诊断报告显示私有会话 faulted=false、存储未超配额，但 lifecycle 丢失最初异常，只剩 recovery-required。最初简单异步重建仍 ready；随后使用实际生产 CommonJS bundle、真实 DOM/Worker/IndexedDB/locks 的合成宿主，令排除笔记的事件在隔离范围准备中再次到达，复现 scope-prepared-changed 被 lifecycle.run 当作恢复故障。旧报告缺少 cause，因此这是已证实的同类缺陷，不能唯一认定为用户原生事件的全部根因。

修补仅在 scope bridge 的 lifecycle 回调内将 scope-prepared-changed 转为等待，后续事件唤醒重新准备；不接受失效模型，也不改写已有接受凭据。真正日志/存储错误继续进入恢复、拒绝后续写入；保留安全有界的内部错误原因，任意路径或原始异常载荷不进入提示。报告另加范围接受凭据和待办的有界摘要。独立复核发现 scoped 前缀遗漏，已补入并扩展 run/join 断言。

设置整页重绘曾短暂清空内容，组件测量使滚动从 1992 归零。整页、普通同步区与高级区现在同步保留容器及祖先的滚动位置；焦点使用 preventScroll，且不抢新弹窗焦点。过时的“只同步布局/手动对齐范围”双语提示一并修正。

验证分层：

- RED：旧实际 bundle 触发 scope-prepared-changed 后 recovery-required、faulted=false，scrollTop 1992→0；旧生命周期丢失内部原因的断言失败。
- GREEN：最终生产 bundle 的桌面自身滚动、移动父级滚动两种模式，初次自动采用排除 B、开关启用/关闭/再启用滚动均 1992；失效准备全过程未进入恢复，接受凭据原样保留，事件重试后 attention 清除；报告摘要可导出，浏览器无异常。
- 生命周期检查 36 项含新增真实 run/join 错误保留原因、不接收新工作、未知载荷脱敏；viewport 合成检查 3 项含异常重绘和新弹窗焦点。
- 最终 npm run check 与 npm run test:clean 均退出 0，构建及 66 合成脚本；干净导出 main 字节与冻结构建一致。首次引导及冲突浏览器通过，最终字节点选 6 项/Undo 7 项通过。
- 独立只读复核未发现本轮持久化安全或 viewport 实质问题；诊断前缀建议已落实。renderer/layout-edit/layout-state 源码与本轮前基线字节相同。
- 上述浏览器使用合成 Obsidian API；不是原生 Obsidian、Nutstore 传输或物理 iPad 验收。

候选：`Knowledge-Map-Shared-Scope-Fix-20261202-99ce4c8e-runtime.zip`（开发测试包仍标 1.0.1，不是正式 Release）。main SHA-256：`99ce4c8edcaa35160bf7caba230fe66d49295f620a3836f40e0f488be9218ecf`。ZIP SHA-256：`5a5f10df8ac0930ad56b7e7d6599622449e4a6596c4ac7c26d99a364ee75dfd7`。ZIP 恰三项 main.js、manifest.json、styles.css，CRC/原始目录/dist 三方字节一致；不含 data.json、用户报告或测试笔记。源码清单、原生报告及最终命令日志只保存在本机 ignored 证据目录。

续验使用现有两端测试库：退出/重载插件，替换三个运行文件，保留 data.json、私有记录、笔记和 Knowledge Map Sync。先在 iPad 打开原图谱，检查 B 仍按共享规则隐藏、同步状态稳定正常；再观察开关操作是否保持当前位置。若仍红字，导出新报告，它会保留安全的细分原因；不要删除身份或点破坏性恢复。现有库续验只证明原现场恢复；全新第二端自动采用的原生验收仍需后续完成。用户反馈前保持待用户验收。


## 2026-12-02 Safari 后台返回：只读数据库事务中断

用户在 99ce4c8e 原库回报：冷重开后 B 隐藏、布局同 PC、红字消失；iPad Layout sync 开关关闭/再开不跳页。这些限定场景登记用户通过，不扩大为全新第二端完整 SC-02、PC 原生滚动或全部后台场景通过。

随后切到 Safari 再返回 Obsidian 出现 recovery-required，Details 为 sync-idb-transaction-aborted；手动 off/on 后 clean。新 JSON 导出在 20:33 的重开后，status ready、faulted false、无 pending/草稿、配额未超限，因此不是红字当刻记录。回传 ZIP 的三个运行文件精确匹配 99ce4c8e，CRC 正常；仅摘取本插件及共享文件校验，协议解析/内容摘要无阻断，接受头存在，排除 B 的规则完整且 B.md 文件仍在。data.json 仅包含本机 UI 是现有私有投影结构；ZIP 不含应用私有 IndexedDB，不能据此宣称已核验所有私有历史。未读取 Nutstore 凭据，原报告/ZIP 仅 ignored 本地保全。

代码将只读 read/list/inventory 的隐式 transaction abort 抛为 sync-idb-transaction-aborted；生命周期会将该异常升级为恢复。初次仅注入焦点旁路读可保持 ready，未当作旧版已复现。随后把一次真实 IDB tx.abort 精确注入已授权 resume 入口，旧生产 bundle 复现同样 reason、recovery-required、faulted=false、接受凭据不变。证明该错误处理路径有缺陷；不能由合成注入断言具体 iPadOS 中断原因。

本轮唯一生产变更在 indexeddb-store adapter：隐式 readonly abort 且没有验证 failure 时，新建事务重读一次。每次重建局部结果，部分游标结果丢弃；原 Promise 保持等待，lease/quota 与后续认证/anchor 检查不变。create 写入不重试，重复创建不覆盖；持续只读中断两次后仍失败，预算或结构校验主动 abort 不重试，不放宽真实故障门禁。

本轮验证：

- RED：旧 bundle 授权恢复入口中断后进入恢复；直接 read/list/inventory 单次中断均立即失败。
- GREEN：最终 bundle 桌面及移动模式持续 ready、faulted=false、接受凭据完全不变；实际焦点监听唤醒可继续；滚动、首次范围采用及原准备失效检查仍通过。
- 真实 IDB 的 read/list/inventory 一次中断均恰两事务成功；部分 list/inventory 游标结果不重复，读取预算仍返回不完整；持续中断只尝试两次并报错；验证失败只一次；create 中断只一次且无行，duplicate 保留 original。
- npm run check / npm run test:clean 均退出 0，构建及66合成脚本；干净导出 main 与本地最终字节相同。冲突窗口与最终字节 Undo 7 项通过。
- 独立只读复核未发现阻断，并独立运行上述真实 IDB 浏览器检查通过；renderer/layout-edit/layout-state 字节仍与本轮前基线一致。
- 浏览器为 Chrome + 合成 Obsidian API/焦点事件，并非物理 iPadOS 暂停或 Safari 真机结果。

候选：`Knowledge-Map-Background-Resume-Fix-20261202-86e45676-runtime.zip`，仍为 1.0.1 开发测试包；main SHA-256 `86e456768b07c4da878e8a9f41e74f3f643027ef66d34719c609046106be5727`，ZIP SHA-256 `f5241c37ac1fa2cc799ec0bdb468c974505726611e1f5b7fb2aa1e3c0ea3744f`。包恰三运行文件，CRC、目录/dist/ZIP 字节一致；旧99包保留，报告/截图/测试库不进入包。源清单、源码恢复包、验证日志均本地保全，无提交/推送/正式发布/设备操作。

下一步只续验现有两端测试库：替换三运行文件并重载，保留 data.json、私有记录与共享目录；保持同步开启，在 iPad 按原方式切 Safari 再返回，稍候观察。若仍红字，先保持红字并导出报告，再回报；不要先 off/on 清除原因或进入破坏性恢复。正常后再接续双端统一验收，用户反馈前该 P1 保持待用户验收。


## 2026-12-02 21:33 用户续验：后台返回场景通过

用户明确报告两端替换 86e45676 候选，保留原库、data.json 及共享文件；iPad 冷重开后 B 仍隐藏、无红字、布局与 PC 一致；设置开关关闭/再开不跳页。随后切 Safari，再切微信，再返回 Obsidian，同步提示始终绿色，截图 Details 为 clean。按上述实际场景登记用户验收通过并关闭 SCOPE-BACKGROUND-IDB；不推断用户做了未报告的重复次数或长期后台暂停，不扩展为所有 OS 中断交错通过。

下一项只验一个方向：现有两端保持同步开启，PC 不同时编辑范围/布局；iPad 在 Hidden content 移除 Synthetic/B.md 规则并保存，确认本机 B 恢复；iPad 坚果云上传完成后 PC 坚果云接收，核对 PC 自动显示 B 且该隐藏规则消失，无需选择冲突。该项尚未执行，等待用户结果后再进行标题整分支及并发冲突场景。现有库无需重建或再次换包。

本轮仅记录用户反馈与下一步，未改运行源码、未新增工程通过结果、未重新打包/发布；原冻结源码/运行包保持为交付时快照。


## 2026-12-02 21:54 用户续验：iPad 解除排除同步至 PC

用户回报在 iPad 移除 Synthetic/B.md 隐藏规则后，本机 B 恢复、状态自行转为绿色 shared-written；先 iPad 后 PC 的坚果云传输完成，PC 自动出现 B，Hidden content 的 B 规则自动消失，无需实际手动选择赢家。八图分别支持草稿预估、本机最终图谱/写共享状态、两次传输和 PC 最终图谱/规则。按最终数据同步及自动采用功能结果登记通过。

提示体验单列待处理：用户报告途中 scoped-input-changed 红字自愈，以及 PC 单端接收时短暂冲突提示后自行消失；对应瞬时帧/当时诊断未取得，“几十毫秒”仅用户感知，不是测量。图2草稿待审配 clean 详情尚需区分未保存阶段。代码中 scoped-input-changed 的保护条件为发布后二次扫描指纹改变或 canContinue 失效，不能从现有材料区分两者或判断是 iPad 卡顿；本轮没有新技术复现，也不宣称提示正常/已修复。SCOPE-TRANSIENT-FEEDBACK 跟踪易理解状态和单端接收的误导性提示，保留原同步保护门禁。

当前两端最终一致，可继续单端标题分支排除：PC 在 Add exclusions 搜索 Synthetic/A.md，用 Choose headings 选择“主线”整分支，保留笔记本身及 B；保存后先 PC 云传输、再 iPad 接收，验证主线及下级基础概念/练习均隐藏且 iPad 自动获得相同规则。该项尚待操作。若再次出现持续红字/持续要求选冲突或两端不一致，先停止并在错误仍在时导出报告，不关闭重开同步清除现场。

本轮只维护反馈和指导，未改运行源码、未新增工程通过结果、未重打包/发布。原生全程无瞬时冲突提示和全部并发场景仍未通过。


## 2026-12-02 22:11：标题分支最终结果通过，范围保存稳定报错修补

用户明确确认 PC 排除 A 的主线及全部下级后 A 保留变小、B 不变；PC→iPad 传输后图谱和 Heading branch 规则一致，按最终功能结果登记用户通过。图1/2含多选及整篇 Note 规则的中间状态，用户说明随后另改过 Hidden content，因此不把这些中间帧当成同一次纯标题分支选择的完整证据。每次保存都出现 scoped-input-changed，离开并返回才绿色，已由此前P2暂态观察提升P1；暂停后续并发测试，非设备卡顿结论。

根因与 RED：旧notifyExternalChange的自身文件事件判断依赖session.pending.attempts；scoped facade该数组为空。新范围记录写出的同path create在active I/O窗口也增externalEpoch，使publishInternal的canContinue失效，保存返回held/scoped-input-changed；UI仍dirty，常规后台resume因编辑保护暂停，离开后才继续。实际宿主注入自身writeBinary回声重现held；生产bundle真实DOM Remove B→Save重现同错误、旧规则和pending保留，无需模拟返回值或更改引擎。

修补仅为scoped writer当前I/O提供归属证明：当前bundle及pending ID、准确scoped目录、id.hash64.attempt32.json路径形状，且事件同path、无oldPath、create/modify。仍执行原件/哈希读回、二次扫描、epoch及接受验证；无目录级忽略或时间宽限。其他既有路径在I/O期间变动、当前path在I/O结束后变动仍撤销确认；恢复重复使用同一pending ID。未放宽旧客户端/混合版本保护。

编辑中(local-settings-editing)现在显示“正在编辑图谱设置，修改后请点击保存并应用”，无发布/选赢家动作；详情不再配clean。普通面板和图谱提示同口径。真实local-layout-review的已保存草稿及恢复/未保存故障保持原分类，颜色沿用现有warning。

最终验证：

- 真实宿主自写回声保存成功、不增外部epoch、清除pending；既有输入/晚到同路径两负控仍held、接受凭据不变，重新检查保留同操作ID。
- 生产bundle真实DOM/Worker/IDB两种平台模式：留在设置页连续三次保存（解除笔记排除、整条标题分支排除、移除分支规则）均无红字；A及3个标题分支影响数正确，接收方文件事件自动采用同规则，发送/接收轨迹均无conflict/recovery/unsaved/damaged提示。
- 原scope-prepared变化、IDB只读重试/持续失败/写入不重试、开关滚动回归保留；开关阶段前后scrollTop仍1992，额外表单点击后的滚动不是同位置断言。
- npm run check / npm run test:clean均退出0，构建及66合成脚本；干净重建main一致；真正冲突窗口、最终字节点选6项/Undo7项通过。独立只读复核运行host/状态脚本并核查DOM断言，无阻断。
- renderer/layout-edit/layout-state源码摘要未改。浏览器仍是Chrome+合成Obsidian API，不代表物理PC/iPad修补已验收，也未穷举文件监视器时序。

候选：`Knowledge-Map-Scope-Save-Fix-20261202-438169b4-runtime.zip`，仍标1.0.1开发测试包。main SHA-256 `438169b4bdfe52842406f67afb34f306f539d4c464f2d86a681cd678b4f40574`；ZIP SHA-256 `9b5cb8f9d78a612883466644b755cb8525f2dd188680115146e684695d7b0158`。ZIP恰三运行文件，CRC及目录/dist/ZIP字节一致，旧86包保留。原图和证据仅本机ignored目录；不进入运行包。源码清单和独立恢复包已本机冻结，无提交/推送/发布/设备操作。

下一步只验现有库保存：两端换本轮三文件并重载，保留data.json/私有记录/共享目录；PC移除现有A主线规则并Save and apply，留在设置页观察应直接完成，再重新添加该分支保存并观察。正常后再按PC→iPad传输核对范围；若仍红字，先保留当下状态并导出报告，不离开再返回清除现场。用户反馈前本P1保持待用户验收。


## 2026-12-03 用户续验：PC 解除标题规则保存通过

用户报告两端已替换438169b4候选并重开，图谱无意外变化。PC移除规则后显示editing，点击Save and apply未出现红字，直接绿色shared-written；A主线标题恢复，图谱顶栏无冲突提示。三张截图本机ignored保全。按这个PC单次解除规则的实机场景登记用户通过，不扩大为反复添加/移除或全部保存修补通过；iPad明确尚无操作。

下一步先不重加规则，先PC坚果云上传完成，再iPad接收；保持iPad原规则不手动编辑，核对A主线及下级自动恢复、Hidden content对应规则自动消失、无红字或冲突提示。该接收步骤尚待用户结果；再安排iPad本机重新添加分支并保存，核验另一端保存路径。当前并发冲突验收继续暂缓，不重建库或换包。

本轮仅维护用户反馈与下一步，未改运行源码、未新增工程测试通过记录、未重新打包/发布。冻结包及旧源码恢复包保持交付时快照。


## 2026-12-03 用户续验：PC重复添加、Select again及移动端采用正常

用户明确修订流程：PC先重新添加A主线排除，图谱无错误，PC→iPad坚果云传输后两端图谱、Hidden content和同步状态一致；随后PC用Select again将现有规则替换为Synthetic/B.md › 补充 › 观察，再次PC→iPad传输后同样一致，用户确认全程无冲突提醒。按上述实际路径登记用户通过。当前iPad截图只有观察分支规则，PC/iPad图谱均为该分支隐藏的末态。四张唯一截图本机ignored保全；图4/5为同一文件，不虚记五份独立证据。

这补齐PC反复保存/重新选择及新候选接收端误导提示的限定体验。原先计划的中间无规则传输没有单独执行，不回填通过；用户所述图谱马上变化未明确相对Save and apply的时序，不据此新增保存前即时生效结论。iPad本机编辑保存尚未覆盖，父任务保持部分待验。

下一步基于当前两端观察规则：PC不改范围/布局，iPad移除观察排除规则并Save and apply，留在设置页观察直接完成且无红字；然后iPad坚果云上传、PC接收，核对观察标题恢复且对应规则消失、无冲突提示。该步骤尚待用户，之后再接续并发冲突测试。

本轮只记录用户反馈和调整下一步，无运行源码修改、无新工程通过结果、无换包或发布。


## 2026-12-03 08:20 用户续验：iPad保存及反向采用通过

用户明确回报iPad移除Synthetic/B.md › 补充 › 观察规则后显示editing黄字，Save and apply后直接绿色shared-written；观察恢复。先iPad坚果云、后PC坚果云完成，PC图谱恢复观察且Hidden content自动变为无排除规则，两端一致，全程无冲突提醒。五图本机ignored保全。结合之前PC移除/重新添加/Select again保存和PC→iPad采用结果，SCOPE-TRANSIENT-FEEDBACK保存P1按已报告场景验收关闭；不扩大为全部后台、监视器交错或并发情形保证。

当前两端无规则、A/B/Welcome均可见，可作为并发范围测试共同基线。下一步只准备独立修改：Layout sync保持开，暂不执行坚果云传输，有自动同步则先暂停；PC隐藏整篇A并保存，iPad隐藏整篇B并保存，各自截图后停下。该准备尚未执行，后续交换文件及冲突预览/取消/明确选择仍待验，不把正常单端无冲突等同于真正冲突解决通过。

本轮仅维护用户验收与下一步，运行源码和438169b4冻结包未改，未新增工程检查通过结果、未发布或操作设备库。


## 2026-12-03 08:26 用户续验：并发范围两端准备完成

用户确认PC添加整篇Note: Synthetic/A.md排除并保存，图谱只保留B与Welcome；iPad添加整篇Note: Synthetic/B.md排除并保存，图谱只保留A与Welcome。两截图本机ignored保全，登记本机差异准备完成。按此前指导尚未手动交换这两份新修改；因未取得共享日志，不将截图本身扩大为因果分叉或冲突检出证明。

下一步保持Layout sync开启、不继续改设置/布局，坚果云依次PC、iPad、PC同步，每次完成后才做下一次。最后一次PC接收用于取得iPad刚上传的分支。若过程中自动出现预览，仅关闭/取消，不确认。双方收齐后先在PC打开Review range and layout（处理范围与布局），应能识别保留A/隐藏B与保留B/隐藏A两种范围及对应布局；截图后取消，观察原图谱和冲突提醒是否保留，再回报。范围不应自动并集、自动任选一方或按最后同步时间覆盖。当前交换、预览、取消、选择和收敛均待用户，不宣称通过。

本轮仅维护指导与用户证据，没有源码/运行包变化、新工程测试或发布操作。


## 2026-12-03 08:32 并发范围交换：入口误分类修补，原现场待续验

用户按PC坚果云、iPad坚果云、再PC坚果云交换两端不同范围。iPad仍A/Welcome，PC仍B/Welcome，双方显示Shared layout files need inspection / Local work is retained及Open sync settings；PC只有Recovery options，未见Review range and layout。用户补充Details展开仅written。本轮三图与补充原话本机ignored保全。既有单端范围保存验收不受此新问题替代；并发冲突检出/预览体验不能记为通过。

只读核验PC插件为438169b4；12条scoped共享原件通过哈希/协议校验，0blockers，实际生产planScopedHistory返回scope-review、scope-conflict、两份范围。这不代表读取或核验了iPad私有IndexedDB；也不将UI警告直接解释为文件损坏。未修改两端配置、记录或远端。

失败回归确认根因：resume先凭plan.kind正确生成范围审阅提示，再经after(result)二次status丢失plan上下文；scope-conflict字样命中一般冲突损坏分类，改成damaged/recover，审阅入口消失。布局审阅类型也有相同上下文丢失风险。仅在内部planner已确认scope-review/layout-review时将类型保留于result.attention，供后续观察者使用；常规损坏错误不升级为可选方案。Details另优先当前attention.reason，避免错误提示下仍显示旧easy.reason written。扫描、哈希、原件/接受凭据、范围选项和恢复门禁未变，未替用户选范围。

验证与边界：

- 旧源码真实宿主接收两端有效独立范围后RED：期望conflict实际damaged。修补后双方conflict/action scope，预览恰两方案，取消不改接受凭据且入口保留。
- 碰撞负控保留damaged/scoped-id-conflict、不提供review、接受凭据不变。初版碰撞已接受ID，扫描顺序可先触发accepted-record-changed，干净导出抓到精确reason断言不稳定；最终改为未接受远端ID并断言该前提，避免锚点保护先行掩盖专用ID冲突路径。未放宽实现门禁或将失败日志记通过。
- 最终生产bundle桌面及移动DOM：两端独立范围后无自动接受，Details=scope-conflict，打开两方案且无默认选中，确认按钮禁用，取消关闭并保留审阅入口。原连续三次留在设置页保存、标题整分支、接收方自动采用、IDB中断及滚动回归保持。
- npm run check与npm run test:clean最终退出0，构建及66合成脚本；真正冲突窗口、最终字节点选6项与Undo7项通过。独立复核未发现阻断并独立执行host/conflict状态测试，未独立执行全检查或浏览器。
- renderer/layout-edit/layout-state摘要与此前基线一致。浏览器仍为Chrome和合成宿主API，不等于物理PC/iPad本次入口、取消或最终选择验收，未宣称并发解决收敛通过。

候选：`Knowledge-Map-Scope-Conflict-Entry-Fix-20261203-6bab6239-runtime.zip`，仍为1.0.1开发测试包。main SHA-256 `6bab6239fec9a124b518da37972d7803e27f082722a9bce5c23b59ec1e3e842d`；ZIP SHA-256 `18291a379986284bfdbd942ae92021b10ad5b19994f2ae2711300d6da94cfcc3`。ZIP只含三运行文件，CRC及目录/dist/ZIP逐字节一致；438169b4旧包保留。源码清单及可恢复源码包冻结，私有截图/共享记录/报告未进入交付运行包或源码恢复包。未commit、push、正式发布或操作设备库。

下一步仅续验保留的现场：两端替换main.js/manifest.json/styles.css并重载，保留data.json、私有记录及共享目录；不重建冲突、不改规则、不先继续云传输。PC应仍B/Welcome，iPad仍A/Welcome，待明确选择。PC打开Review range and layout（处理范围与布局），核对隐藏A与隐藏B两份完整范围，先截图，再取消，确认图谱和待办未变。用户反馈前SCOPE-CONFLICT-ENTRY保持待用户验收。若仍文件检查状态则保留提示并取新诊断，不点恢复或重置。


## 2026-12-03 08:57 补证：iPad高级诊断原因为scope-conflict

用户补充这是刚才PC同步完成、iPad同步完成之后的情况，iPad图谱同步设置Details显示scope-conflict。截图精确位置为Advanced & recovery→Diagnostics→Details；普通区Details折叠，页面仍提供Recovery options及文件/历史无法验证的文案。故与此前PC普通Details仅written分开记录，不能说两端所有Details都只有written，也不能把两处不同层级内容当作同一面板的矛盾。

此证据与已技术复现的scope-conflict误分类一致：原因为范围分歧，却呈文件检查/恢复入口；同时支持保留当前attention原因的显示修补。补图属于前述现场，不视为已经替换6bab6239或新候选验收失败/通过。无新增代码或包变化，无新增测试通过记录，原冻结源码/运行包保留交付时快照。本轮只本机ignored保全截图并局部更新TODO与结果。

下一步保持上一轮：原两端换6bab6239三文件、重开，保留配置及共享历史；不重做分叉、不先传输。只在PC打开处理范围与布局，截图两方案并取消，观察原图谱与提醒保留；用户反馈前入口、原生预览/取消仍待验。


## 2026-12-03 09:06 用户续验：两端入口和PC稍后处理通过

用户确认两端替换6bab6239插件文件并重开；PC图谱顶栏现在显示A layout conflict needs your decision，动作Review range and layout。PC打开Choose the range and layout to keep，出现两张方案卡，截图可见确认按钮初始禁用；用户点Handle later后停下，明确确认PC仍B/Welcome、冲突提醒保留。iPad重开截图同样显示冲突提示与范围审阅入口，图谱仍A/Welcome。三图本机ignored保全。按这些实际操作登记两端入口、PC打开两方案/稍后处理保留现场用户验收通过，SCOPE-CONFLICT-ENTRY按已报告路径关闭。

范围选择及最终收敛仍待验：两卡Included and hidden content在截图均折叠；相同Based on 2 notes符合当前两份方案各保留两篇的预期，但单凭数量不能确认哪卡隐藏A或B。未将Option 1/2固定映射为PC/iPad，也未回填iPad打开弹窗或取消通过。无用户选择、确认决定或确认后传输结果，不能算整个并发冲突解决通过。

下一步PC重新打开Review range and layout，分别展开两卡Included and hidden content，核对一份含整篇Synthetic/A.md排除、另一份含整篇Synthetic/B.md排除，展开后的截图用于确认方案身份。源代码只读核对详情click阻止向卡片冒泡，展开本身不选择方案。先不点Confirm and save decision、不继续云传输；取得范围详情后再指导明确选择与跨端收敛。

本轮仅更新当前TODO和结果并私下保全三图，未改源码或候选包、未重跑工程测试、未操作设备/远端、未推送发布。既有冻结源码恢复包保留交付时快照。


## 2026-12-03 用户续验：展开两份范围详情，尚未选择确认

用户PC展开两卡Included and hidden content，并明确无选择、无确认。截图本次Option 1的exclude_rules为kind note/path Synthetic/B.md，对应保留A/Welcome；Option 2为kind note/path Synthetic/A.md，对应保留B/Welcome。两者include均**，exclude/exclude_notes/remap均为空、version为1；未见自动并集或覆盖掉任一原规则。两卡无选中边框、确认按钮仍禁用。按此截图及回报登记PC范围详情核对、展开不选择路径用户通过。编号仅对应本次预览，不承诺固定按设备或时间排序。

下一步测试PC采用另一端范围：在PC按内容选择排除Synthetic/B.md方案（本图Option 1，点击卡片标题或空白处），再点Confirm and save decision；预期弹窗转为保存完成提示、可关闭，PC只见A/Welcome，Hidden content为Note Synthetic/B.md，顶栏不再要求冲突选择。先回报该本机确认结果，暂不执行坚果云、iPad不选择。当前尚未执行选择/确认，不登记已写决定，也不登记跨端收敛；实际结果等待用户。

本轮仅本机ignored保全截图并维护TODO/结果，未改源码/运行包、未重跑工程检查、未操作设备或远端，冻结交付快照保留。


## 2026-12-03 用户续验：PC确认范围决定，本机结果通过

用户按上一轮选择排除Synthetic/B.md方案并点击Confirm and save decision后，明确报告弹窗自动关闭。PC图谱截图仅A/Welcome、无冲突顶栏；Hidden content为Note Synthetic/B.md；Layout sync为绿色Shared files are written，正常检查动作可用。用户回报无问题、无冲突。三图本机ignored保全，按该本机范围应用及共享文件写出界面结果登记用户通过；未只读扫描本轮决定原件或读取设备私有接受凭据。

实际与预期分开：此前指导预期弹窗显示完成提示再手动关闭，用户实际为自动关闭且认为无问题。本轮没有驻留完成提示截图，不宣称完成态窗口保留/关闭引导真机验收通过，也不由此关闭SYNC-CONFLICT-DONE-HINT旧布局完成态任务。记录差异，不在接续收敛测试时主动扩展代码修补。

下一步决定传输：坚果云依次PC上传、iPad接收、PC再同步，每次完成后才进行下一端。双方不再改规则/布局，iPad不重复选方案；核对iPad原冲突提醒自行消失，同步状态绿色，Hidden content排除整篇Synthetic/B.md，两端均A/Welcome，最后PC仍无冲突。因为iPad此前本机已是A/Welcome，不能只凭图谱未变认定它收到并接受了决定，需结合提醒和状态。上述传输、接收与收敛尚待用户，未写成通过。

本轮仅局部维护TODO和结果并保全三图，无源码/包变化，无新增工程测试、设备/远端操作或发布；冻结交付快照保留。


## 2026-12-03 09:21 用户续验：范围决定跨端收敛通过

用户明确完成PC坚果云上传、iPad坚果云接收，再PC坚果云同步。PC上传截图显示同步及缓存进度100%，可见1条scoped操作文件上传；iPad接收后原A layout conflict needs your decision提醒自行消失，没有在iPad重复选择，图谱A/Welcome；Hidden content为Note Synthetic/B.md；同步状态绿色，实际文字为Layout saved on this device. No changes are waiting。用户确认两端均A/Welcome，最后PC再次同步全部正常、无冲突。四图与文字本机ignored保全。

结合此前准备、交换、入口、两方案范围核对、PC Handle later保留现场以及PC明确确认，SCOPE-ACCEPT-CONCURRENT-RANGE按本次已报告完整范围冲突处理和跨端收敛路径用户验收通过。iPad此前图谱已A/Welcome，因此本轮通过同时依赖提醒自行消失、B规则和绿色无待办状态，未只凭图谱相同推断收到决定。没有读取此次决定原件或两端私有接受凭据，未把截图中的操作文件直接标成经过协议校验的决定记录。

验收边界仍保留：此次两方案均自动布局，不代表实际手动布局几何分歧已验证；未执行iPad独立确认、其他到达/选择顺序或全部40场景。PC确认后自动关窗按实际记录，驻留完成提示仍未通过。源码/运行包没有本轮变化，未重跑工程测试、未操作用户设备/远端、未推送发布。

下一项仅验决定持久性，另列SCOPE-ACCEPT-DECISION-REOPEN：两端分别完全退出并重开Obsidian，保持规则、共享历史和同步开关，不换包、不重建分叉、不修改设置。核对A/Welcome、排除Synthetic/B.md、同步仍开启且正常绿色、旧冲突不重现。该项尚待用户，不回填通过；此前范围冲突热接收收敛通过保持有效。


## 2026-12-03 09:27 用户续验：范围决定双端重开保持通过

用户明确确认PC和iPad分别重开Obsidian，六张截图分别给出每端图谱、Hidden content及Layout sync：两端均A/Welcome可见、B隐藏；规则均为Note Synthetic/B.md；同步开关均开启，状态绿色Layout saved on this device. No changes are waiting，旧冲突提醒没有再出现。六图和摘要仅本机ignored保全。按已报告一次双端重开路径登记用户验收通过，关闭SCOPE-ACCEPT-DECISION-REOPEN。

结合此前回报，本条并发范围冲突验收已闭环：两端分别保存不同范围、交换后保留各自工作、正确出现审阅入口、两方案范围准确、PC稍后处理不改图谱或清掉提醒、PC明确选排除B方案、iPad接收决定自动消除冲突、PC再同步无新冲突，以及两端重开后保持结果。当前候选仍6bab6239，测试库保持一致的A/Welcome及排除B起点。本条不需重复制造冲突或重开。

未测边界保持：手动布局几何分歧、iPad独立选择确认、其他到达/选择顺序、首次新端完整路径及全部40场景不由本次结果自动通过；PC确认后自动关窗按原报告，驻留完成提示未验不变。本轮没有源码或运行包更改、没有新工程测试、设备/远端操作或发布。TODO局部更新，冻结源码恢复包及运行包保持交付时快照。


## 2026-12-03 下一项排序：范围变化与旧范围布局并发，先仅准备

用户询问下一步。按已批准计划Review Focus第一项，接续PC改范围、iPad拖旧范围并发，检查两份工作成套保留，不混接范围和坐标。此前纯范围冲突与重开已通过，保持关闭，不要求重做；当前6bab6239两端共同起点A/Welcome、排除整篇B、绿色无冲突。

本阶段只准备：Layout sync保持开，暂停坚果云传输（有自动传输则暂停自动），不换包。PC用Hidden content现有B规则的Select again替换为整篇Synthetic/A.md，保存，预期本机B/Welcome。iPad不改范围，在图谱Adjust layout模式把Welcome向左明显拖开，再结束调整并等待保存，预期仍A/Welcome而Welcome相对Synthetic位置有明显变化。选择Welcome作为可见参照，避免把普通画布平移当作布局修改。先取两端完成后的图谱及PC规则截图并停下，暂不交换文件或选择方案。

本项SCOPE-ACCEPT-RANGE-LAYOUT仍待用户准备，随后才指导交换、核对两种范围及对应位置、取消和成套选择收敛。上述步骤尚未执行，无新增通过声明。本轮只维护验收排序与清单，没有源码/包变化、新工程检查、设备/远端操作或发布。


## 2026-12-03 09:34 用户续验：PC新范围与iPad旧范围布局准备完成

用户确认PC在现有B规则Select again改为排除整篇Synthetic/A.md并Save and apply，本机仅B/Welcome；PC规则图确为Note Synthetic/A.md。iPad未改隐藏规则，按Adjust layout拖Welcome向左、结束调整并等待保存，仍A/Welcome；截图可见Welcome位于Synthetic组左下方，相对位置改变，而非仅凭整幅画布平移判断布局变化。按用户文字及三图登记两端本机准备完成，图仅本机ignored保全。未读取本轮共享记录或私有接受凭据，不将准备截图扩大为已认证的因果分叉、布局落盘或交换完成证明。

下一步仅交换及预览：坚果云依次PC、iPad、PC，每次完成后下一端，双方保持现有规则和布局，期间提示不选择方案。最终PC打开Review range and layout，展开所有方案的Included and hidden content，连同布局预览截图；应分别保留PC新范围（排除A、B/Welcome及原布局）与iPad旧范围工作（排除B、A/Welcome及Welcome向左位置）。编号不固定，不能将某端坐标自动拼到另一范围。截图后Handle later，核对原图谱/提醒保留，再回报；不确认决定。

本项交换、检出、范围/布局成套预览、取消、确认和最终几何收敛均尚待用户。纯范围冲突与重开已通过的任务不重开。本轮仅维护TODO/结果和本机证据，无源码/候选包变化或新工程测试，无用户设备/远端操作及发布。


## 2026-12-03 09:39 用户续验：范围/布局成套预览与稍后处理通过

用户明确完成PC坚果云、iPad坚果云、再PC坚果云；两端先后出现A layout conflict needs your decision。PC打开Review range and layout并展开两卡，截图本次Option 1为exclude_rules note Synthetic/A.md，显示Restore automatic layout for this group；Option 2为exclude_rules note Synthetic/B.md，显示Vault root布局缩略图，Welcome.md位于Synthetic左下，与此前iPad手动工作对应。按本次可见两方案登记范围与布局成套预览用户通过，未见将左移坐标拼到排除A方案。

用户点击Handle later后停下，确认PC仍隐藏A、显示B/Welcome，图为原竖排；iPad仍A/Welcome且Welcome在左侧。两图同时保留冲突提醒。三图本机ignored保全，登记两端工作保护、PC稍后处理保留范围/手动位置及待办通过。未只读核验本轮共享记录或私有接受凭据；本次观察是预览/取消行为，不是已确认或已写决定证据。

下一步只验PC本机采用iPad整套工作：重新打开审阅，按内容选择排除Synthetic/B.md并带Welcome左移缩略图的方案（本截图Option 2，不固定编号），Confirm and save decision。预期PC同时变为A/Welcome且Welcome在Synthetic左下，Hidden content为Note Synthetic/B.md，提醒消失/状态正常绿色；先回报图谱、规则及状态。iPad不选择，不先继续坚果云传输。明确确认、PC实际几何采用、决定传输收敛及本项重开均尚未执行，不回填通过。

本轮只维护TODO/结果与私下证据，没有源码/候选包更改、新工程测试、设备/远端操作或发布；6bab6239冻结交付保持。


## 2026-12-03 09:42 用户续验：PC确认后范围与手动布局成套采用通过

用户确认PC重新打开审阅、选择隐藏Synthetic/B.md且带Welcome左移缩略图的方案（本次Option 2），点击Confirm and save decision。实际PC图谱显示A、隐藏B，Welcome位于Synthetic左下；Hidden content截图为Note Synthetic/B.md。图谱截图已无冲突顶栏。两图本机ignored保全，按明确操作及可见结果登记PC确认后范围与手动几何成套采用用户通过，未只验范围而忽略位置。

本轮没有Layout sync设置状态图或明确绿色回报，图谱底部坚果云旧完成角标不替代插件状态；因此不回填本轮绿色状态通过。没有读取决定原件或私有接受凭据、未取得iPad接收这份决定结果，不宣称跨端收敛或本项重开持久性通过。

下一步坚果云依PC、iPad、PC，每次完成后下一端，双方不改规则/位置、iPad不重复选择。核对iPad原冲突提醒自动消失，两端A/Welcome且Welcome保留在Synthetic左下、Hidden content排除B，Layout sync均正常绿色，最后PC无新冲突。iPad此前已有所选范围和位置，因此判断接收结果须结合提醒/状态，不凭图谱未变直接判通过。取得本轮双端状态及iPad图谱/规则后再记录决定传输收敛。

本轮仅记录用户反馈并私下保全两图，无运行源码/候选包变化、新工程测试、设备/远端操作或发布。原6bab6239交付快照保留。


## 2026-12-03 09:48 用户续验：范围与手动布局决定跨端收敛通过

用户明确完成PC坚果云、iPad坚果云后iPad原冲突提醒自动消失；两端均A/Welcome，Welcome保持Synthetic左下，均排除Synthetic/B.md，Layout sync绿色。最后PC再坚果云同步无任何冲突、图谱没变。实际附件两张为iPad/PC同步状态：iPad绿色Layout saved on this device. No changes are waiting，PC绿色Shared files are written; delivery is handled by your sync service，补齐前轮未附的PC绿色状态。

用户文字提到截图3最终iPad图谱，但本轮仅收到两张状态图；最终图谱位置及规则收敛依明确文字回报登记，不声称看到了未附的第三图，也无需为已明确回报重复索取。两图及文本摘要仅本机ignored保全。

结合此前成套预览、Handle later保留各自工作和PC明确选择iPad范围+Welcome左移方案，SCOPE-ACCEPT-RANGE-LAYOUT按已报告的混合范围/手动布局冲突处理与跨端收敛路径用户验收通过。本次对几何的判断为可见相对位置及用户确认，未读取私有凭据或逐坐标校验，未扩展为其他选择顺序或iPad独立确认。

下一项仅本份手动布局的重开持久性，单列SCOPE-ACCEPT-RANGE-LAYOUT-REOPEN：两端分别完全退出并重开Obsidian，保持当前设置/位置和同步开关；核对A/Welcome、B隐藏、Welcome仍在Synthetic左下、排除B、绿色且无旧提醒。正常时简短文字确认即可，不需逐项重复截图；异常再记录现场。尚待执行，不由前次纯范围重开回填通过。

本轮只维护验收记录和两图私有证据，没有源码/运行包变更、新工程测试、设备/远端操作或发布，6bab6239冻结交付保持。


## 2026-12-03 用户续验：范围与手动布局双端重开保持通过

用户按前轮具体核对项回复“两端重开均正常”。据此登记PC/iPad分别重开后仍A/Welcome、隐藏B、Welcome保持Synthetic左下、排除Synthetic/B.md、同步仍开启且绿色、无旧冲突提醒，关闭SCOPE-ACCEPT-RANGE-LAYOUT-REOPEN。证据为本轮用户文字确认，没有新截图，不宣称逐坐标读取或新工程测试。

本次范围变化与旧范围手动布局并发验收已按报告闭环：两端独立工作、交换后保留工作、两方案范围/布局成套呈现、稍后处理不清待办、PC明确采用iPad整套方案、决定传输后自动消除iPad冲突、两端位置/范围/绿色状态收敛，以及双端重开保持。当前6bab6239及一致测试库起点保留；本条无需重复。

其他未测场景及原完成态边界保持，不扩展为全部40场景或正式发布。仅局部更新TODO/结果，没有源码/运行包变化、新工程检查、设备/远端操作或发布，冻结交付快照保持。


## 2026-12-03 下一项排序：同范围同组布局分歧，后续iPad处理

用户询问接续步骤。按已批准方案的真实布局冲突/SC-13及移动端审阅路径，下一项保持同一范围，两端各修改同一根组的Welcome位置，交换后再在iPad处理，补6bab6239下纯布局分歧与iPad明确确认原生组合。既有引擎、浏览器或旧候选真机布局证据保留，不当作本项当前候选已验；也不重做刚通过的范围/布局并发。

本轮只指导准备：沿用6bab6239和现有测试库，两端保持排除Synthetic/B.md及Layout sync开启，暂不坚果云传输（有自动则暂停）。PC进入Adjust layout把Welcome拖到Synthetic右下，结束并等保存；iPad从当前共同基线的左下把Welcome明显拖到Synthetic左上，结束并等保存。双方都需实际改一次同一组布局，不能让其中一端不变而只测试单端更新；图谱仍各A/Welcome且B隐藏。先回两端图谱截图，再指导交换；本轮不确认方案。

SCOPE-ACCEPT-SAME-SCOPE-LAYOUT仍待用户准备，未交换、检出、预览、取消、确认或收敛，全部不记通过。本轮仅维护验收顺序和清单，没有源码/运行包改动、新工程测试或设备/远端操作及发布。


## 2026-12-03 09:58 用户续验：同范围双端布局差异准备完成

用户回报PC在Adjust layout把Welcome拖到Synthetic右下并结束调整；iPad把Welcome从共同基线左下移到左上。两图确见双方仍A/Welcome、两种相对位置明显不同，画面无编辑工具栏或冲突顶栏。按用户操作及可见几何登记两端本机差异准备，原有排除B规则沿用；未取得本轮规则或插件状态截图、未读取共享保存记录/私有接受凭据，不把准备图当已核验因果分叉。两图仅本机ignored保全。

下一步结束调整并等保存后，坚果云依PC、iPad、PC交换，每次完成后下一端，不再改规则或位置，途中冲突不选择。最终只在iPad打开顶栏审阅入口，核对两种布局（Welcome右下与左上）且范围同为排除Synthetic/B.md，截图后Handle later；核对PC仍右下、iPad仍左上且待办保留。此阶段只预览/取消，不确认方案，随后再指导移动端明确确认。

本项交换、同范围冲突检出、iPad预览/取消/确认、决定收敛及重开均待用户，未作通过声明。仅维护TODO/结果和私有证据，无源码/运行包变化、新工程测试、设备/远端操作或发布。


## 2026-12-03 10:01 用户续验：iPad同范围冲突两布局预览已见

用户回报PC坚果云后iPad坚果云，出现冲突提示、打开审阅并点Handle later，未确认。文字称PC，实际附件清楚为iPad原生Obsidian界面；因此按实图登记iPad顶栏冲突及原生审阅预览，不无依据补记PC也打开该弹窗或已执行计划第三次PC同步。图与限度摘要本机ignored保全。

iPad预览Option 1为Welcome在Synthetic右下，Option 2为左上，均Vault root、Based on 2 notes，无选中且确认按钮禁用。布局分歧正确呈现；两卡Included and hidden content仍折叠，不能从notes数量直接验范围相同。用户已执行Handle later，但没有取消后两端位置/提醒结果回报，本轮不将取消操作自动等同工作保护已验。

下一步仅iPad重新打开审阅，展开两卡Included and hidden content，核对均排除Synthetic/B.md并截图；然后Handle later，文字确认PC仍右下、iPad仍左上、冲突提醒保留。无需此刻重复传输或选择。取得范围详情及取消后保护后再指导iPad明确选布局。确认、决定收敛与重开仍未测。

本轮仅验收记录和私有图保全，无源码/运行包变化、新工程测试、设备/远端操作或发布。


## 2026-12-03 10:07 用户续验：iPad同范围详情与稍后处理保护通过

用户iPad重新开审阅并展开两卡。截图两者exclude_rules均为kind note/path Synthetic/B.md、include均**、exclude/exclude_notes/remap均空、version1；Option 1为Welcome在Synthetic右下，Option 2为左上。登记同范围两份布局预览正确。用户同时确认Handle later后PC仍右下、iPad仍左上且冲突提醒保留，登记移动端取消保留各自工作与待办通过。一图和文字摘要仅本机ignored保全；没有私有凭据或共享原件验证。

下一步仅iPad明确采用PC布局：重新打开审阅，按内容选择Welcome右下方案（本截图Option 1，编号不固定），点击Confirm and save decision；预期iPad Welcome从左上变右下，仍A/Welcome、排除B，原冲突提醒消失且Layout sync绿色。先回报iPad本机图谱和同步状态；完成提示若停留可截图，若自动关闭则文字记录实际，不要求为了取图重复确认。PC不选方案、暂不继续坚果云传输。

iPad确认、本机几何采用、弹窗实际完成态、决定传输/收敛与重开尚待用户。本轮仅记录/私有证据维护，无源码/运行包变化、新工程测试、设备/远端操作或发布。


## 2026-12-03 10:11 用户续验：iPad明确确认、本机采用及完成提示通过

用户在iPad重新开审阅选择Welcome右下方案，截图完成页标题Range and layout decision saved，选中Option 1，绿色说明决定已写入共享文件、等待外部同步传到其他设备、预览可以关闭；按钮为Close preview，未见旧确认或重试动作。用户主动点击关闭后图谱实际Welcome从左上变右下，仍A/Welcome、B隐藏，原冲突提醒消失；设置图Layout sync开启且绿色Shared files are written。三图本机ignored保全，按该原生操作登记iPad明确确认、本机几何采用及本窗口完成提示通过。

完成提示与此前PC自动关窗场景分开：本次确有驻留成功标题、传输边界/关闭说明及主动关闭证据，已补记SYNC-CONFLICT-DONE-HINT当前范围/布局窗口的iPad限定路径，不从该图倒推此前PC驻留或旧独立布局窗口短验已通过。未读取决定原件或私有接受凭据；PC接收本次移动端决定、跨端收敛及重开仍未验。

下一步仅决定传输：坚果云依iPad、PC、iPad，每次完成后下一端。双方不改规则或位置，PC不重复选择方案；核对PC原冲突提醒自行消失，双方Welcome右下、A/Welcome且B隐藏/排除B，同步状态正常绿色，最后iPad无新冲突。PC此前已右下，因此不能只凭位置相同认定接受决定，应结合提醒和状态。正常时文字确认即可，异常再取图保留现场。

本轮仅局部更新TODO/结果及私下保全三图，无源码/运行包改动、新工程检查、设备/远端操作或发布；原6bab6239冻结交付保持。


## 2026-12-03 用户续验：iPad同范围布局决定反向收敛通过

用户针对前轮iPad→PC→iPad坚果云及全部核对项明确回复“测试完成，全部正常”。按该文字登记PC原冲突提醒自动消失，两端Welcome在Synthetic右下、A/Welcome且B隐藏/排除Synthetic/B.md、同步状态绿色，最后iPad无新冲突。此轮无新截图或决定原件/私有凭据核验，不声称取得这些证据。

结合此前iPad两方案预览、同范围详情、Handle later保留工作、明确选PC右下方案及成功驻留/主动关闭、本机采用，SCOPE-ACCEPT-SAME-SCOPE-LAYOUT的移动端处理与反向传输收敛路径用户验收通过。保留之前已通过的纯范围和混合范围/布局验收，不扩展为全部到达顺序或全部40场景。

只补本次移动端决定的双端冷重开持久性，单列SCOPE-ACCEPT-SAME-SCOPE-LAYOUT-REOPEN：两端完全退出重开，核对Welcome仍右下、A/Welcome、B隐藏/排除B、同步仍开启且绿色、旧提醒不复现。正常简短文字确认即可，不要求重复冲突或传输、逐项截图。该项尚待用户，不以前两次PC决定重开通过回填。

本轮仅局部维护TODO及结果，没有新截图、源码/运行包变化、新工程测试、设备/远端操作或发布，6bab6239冻结交付保持。


## 2026-12-03 用户续验：iPad同范围布局决定双端重开通过

用户针对上一轮重开核对明确回复“两端重开均正常”。据此登记PC/iPad重开后Welcome仍Synthetic右下、A/Welcome可见、B隐藏并排除Synthetic/B.md、同步仍开启且绿色、旧冲突提醒不重现，关闭SCOPE-ACCEPT-SAME-SCOPE-LAYOUT-REOPEN。此为用户文字确认，无新截图或逐坐标/私有凭据校验。

本条同范围布局冲突原生验收已闭环：双端同组不同手动布局、冲突预览同范围两几何、iPad稍后处理保留工作、iPad明确采用PC方案与驻留完成提示、决定反向传输收敛、双端重开保持。此前纯范围和混合范围/旧布局已通过路径继续保留，不把本次结果扩展为全部40场景、其他交错或正式发布。当前6bab6239及一致测试库保留，本条无需重复。

本轮仅局部维护TODO/结果，无新截图、源码/运行包变更、新工程测试、设备/远端操作或发布，冻结交付快照保持。


## 2026-12-03 下一项排序：关闭布局同步期间本机工作保护（SC-27）

用户询问下一步，按已批准关闭/重开同步及SC-27路径接续：iPad关闭Layout sync后本机布局仍可用，随后PC范围变化经外部工具到达，关闭状态不得自动覆盖本机工作，重新开启时按工作保护规则审阅。宿主既有测试证明关闭期间范围可用/开启需审阅，但本轮原生组合未验；此前三类冲突及重开通过保持，不重做。

只先准备：同6bab6239和当前一致起点（排除B、A/Welcome、Welcome右下），暂停坚果云手动/自动传输。iPad在插件设置关闭Layout sync，不改隐藏规则；Adjust layout把Welcome从右下移到Synthetic左下并结束，仍A/Welcome、B隐藏。PC的Layout sync保持开启，在Hidden content移除整篇B规则并Save and apply，预期A/B/Welcome，不调整布局。回两端图谱及iPad开关关闭状态后停下，不传输、不先重新开启iPad布局同步。

SCOPE-ACCEPT-OFF-PERIOD仍待用户准备；后续分段指导关闭状态接收、工作保持、明确开启后的审阅和收敛。所有新增原生步骤尚未执行，不记通过。本轮只读核对现有脚本/计划并维护文档，无源码/运行包变更、新工程测试、设备/远端操作或发布。


## 2026-12-03 10:23 用户续验：关闭同步本机工作与PC范围准备完成

用户确认按前轮步骤操作完成并提供PC图谱、iPad图谱及iPad关闭状态三图。PC Synthetic组内可见两个笔记圈和Welcome，对应解除B排除后的A/B/Welcome；本轮未另附PC规则详情或读取记录。iPad仍A/Welcome、B隐藏，设置Layout sync未勾选，文字Sync is off; local work is retained，确认插件同步关闭。

iPad实际图中Welcome在Synthetic左上，非前轮指导左下。位置只用于标识本机独立工作，两者均与共同基线右下不同，因此采用实际左上继续核对，不要求重复拖动，也不擅自记录成左下。用户已按步骤完成的本机准备登记，未核验本轮落盘/共享记录或私有接受凭据。三图及位置更正摘要仅本机ignored保全。

下一步仅PC坚果云一次，完成后iPad坚果云一次；保持iPad Layout sync关闭，双方不再编辑，不开启插件同步。核对外部文件到达后iPad仍A/Welcome、排除B且B隐藏、Welcome左上、开关仍关闭。正常文字确认即可，异常再图保留现场。此关闭接收保护尚待用户，之后才指导明确重新开启后的审阅/选择；不提前进行或记通过。

本轮只维护TODO/结果及私有证据，无源码/运行包变化、新工程测试、设备/远端操作或发布。


## 2026-12-03 用户续验：关闭同步接收文件的本机工作保护通过

用户按上一轮PC坚果云后iPad坚果云及核对项明确回复“测试完成，全部正常”，另强调iPad连解决布局冲突提示都没有。按该文字登记iPad关闭Layout sync时仍A/Welcome、B隐藏/排除B、Welcome保持Synthetic左上、开关仍关闭；关闭接收不覆盖本机工作、不提示用户处理布局冲突路径通过。此为用户文字，无新图或共享文件认证/私有落盘凭据核验，不声称这些新证据已取得。

无冲突提示与关闭状态一致，本轮不要求人为触发冲突或先重新传输。下一步只在iPad明确重新开启Layout sync，保持本机范围/位置，不点Save and apply或确认、不继续坚果云。观察待审阅状态/入口以及未选择前的本机视图；应保留A/Welcome、排除B和Welcome左上。若自动弹窗，先截图并Handle later；若不自动弹窗，回报同步区提示和图谱，再按实际入口指导，不能单凭未弹窗判异常。重新开启后的工作保护、预览/取消/决定及收敛仍未验。

本轮仅维护当前TODO及结果，未改源码/运行包、运行新工程测试、操作设备/远端或发布，6bab6239冻结交付保持。


## 2026-12-03 10:31 用户续验：重新开启保留本机工作，停在设置高级区

用户在iPad明确重新开启Layout sync，同步普通区显示黄字Saved local work needs review before publishing，按钮Review and save to sync folder。图谱仍A/Welcome、B隐藏、Welcome在Synthetic左上，用户报告顶栏同待审提示。按此次开启没有自动覆盖本机工作、发布前待审的可见结果登记通过，未据黄字声称已核验落盘或远端记录。

用户点图谱Open sync settings后看到Advanced & recovery/Back up and recover，找不到Handle later而停下。图3为设置高级区，非审阅弹窗；本轮没有打开或取消预览、没有确认发布。三图和入口描述仅本机ignored保全。导航实际与此前笼统的Handle later指导分开记录，不能把没找到弹窗取消按钮直接判为数据故障。

只读核对现有源码：普通区publish动作进入restoreReview，先调用host.previewPublication，scoped分支返回publication-review及本机草稿；打开简单确认窗口，确认按钮才调用confirmPublication。取消标签sync.cancel，关闭不会确认；图谱publish提示入口则先打开设置并导航高级恢复区。故下一步从普通Layout sync区点Review and save to sync folder，仅打开草稿预览并截图，随后点Cancel或右上×；不点确认/发布，不继续云传输。此阶段不是必须直接出现两份完整范围选择，不提前规定预览标题/方案数量。

已通过仅关闭接收与重新开启后本机保护/提示；预览/取消、明确发布及后续范围/布局审阅、决定收敛和重开均待用户。本轮无源码/运行包变化、新工程测试、设备/远端操作或发布。


## 2026-12-03 10:36 用户续验：本机已保存草稿预览与×关闭操作

用户按普通Review and save to sync folder打开预览，图为Review the pending layout，说明确认允许已保存工作写入共享目录、取消保留本机工作，Newest saved draft的Vault root缩略图为Welcome在Synthetic左上，与关闭同步期间本机布局相符；Cancel和Confirm在底部。用户明确点右上×关闭，未确认。预览图及摘要仅本机ignored保全。

本轮登记草稿预览内容正确和关闭操作已执行；没有关闭后图谱、状态或再次开预览证据，不将该操作直接扩展成取消后保护已验。此为本机草稿发布预览，非此前两份完整范围/布局选择窗口；关闭不等于选择远端范围或确认发布。

下一步iPad重新打开同预览，若仍显示相同左上Newest saved draft，核对后点Confirm明确授权本机已保存工作写入共享目录；若内容不同先停回图。该授权不等于后续两份范围的最终选择。确认后先回报同步区/弹窗及本机图谱，若有新的范围审阅先不选，不继续坚果云。具体发布结果和后续审阅按实际观察推进，不提前宣称应直接绿色或必定自动弹出两方案。

草稿取消后保持、确认写出、后续范围决定/收敛和重开仍待用户。本轮仅文档与私有证据维护，无源码/运行包变更、新工程测试、设备/远端操作或发布。


## 2026-12-03 SC-27 P1：确认循环与重开草稿投影修补，待原生续验

用户两次Confirm后仍黄字Saved local work needs review before publishing，Details仅local-layout-draft；图谱Welcome从保存的左上变为自动竖排。按P1暂停原生确认、开关和坚果云传输；截图仅ignored私有证据保全。不撤销此前关闭期间接收保护和重新开启初始待审已通过结果。

独立真实宿主及旧6bab6239生产插件分别复现：scoped preview额外basis覆盖通用publicationBasis，consume将哈希字符串与对象比较，fresh token必被publication-review-changed拒绝，发布未启动。改用scopedBasis保留两层新鲜度校验后，出现合法范围竞争；后续graphReady又被pending layout通用publication-review-required覆盖typed scope-review。将真实范围/布局审阅分支放在通用等待前，保留显式选择入口。旧包真实DOM冷重开还证明durable draft.root仍在、store.groups却为空，画面回自动竖排；现在active且有草稿时graphReady先用保留的草稿做兼容性检查和store reservation投影，再resume，仍不自动发布草稿。

验证边界：

- 真实宿主扩展回归：取消token、新草稿和外部epoch均拒过期确认；fresh确认成功进入成对范围/布局审阅；重复wake不增殖pending ID；取消保持坐标和接受凭据；明确选择保存草稿方案后双方收敛。
- 实际生产bundle桌面及移动模式Chrome、真实DOM/Workers/IndexedDB/locks：通过核心编辑器准备合法左上草稿，关闭、开启、Cancel、冷重开、Confirm、两方案无默认选择/确认禁用、取消并重开保留pending与坐标、明确选择、对端收敛及解决后再重开均通过。不是物理iPad触摸或坚果云传输证据。
- 原范围界面双模式的连续保存、整标题分支、接收采用、并发预览取消、只读IDB中断和滚动回归通过。npm run check及npm run test:clean各完成构建和66合成脚本；静态分析覆盖按既定项目配置，不称全仓类型化。
- 浏览器脚本开发时发现测试JSON字段顺序比较误报，以及未限定modal导致同名关闭按钮strict locator失败；均修正为语义比较/限定弹窗后完整运行通过，前期失败日志保留，不写成生产故障。
- renderer.js/layout-edit.js/layout-state.js相对既有基线摘要相同；原生库、共享目录及身份未修改，未commit/push/正式发布。

候选 `Knowledge-Map-Off-Period-Review-Fix-20261203-89fef8e0-runtime.zip`；main SHA-256 `89fef8e0ee2bef18fa1478a63a0920e43e2412bf1408b5bf8c64ffd41ee85b67`，ZIP SHA-256 `deedec160883f2659572d2485048f439b109365ca06cf3e4aea6ac48f5f5241b`。三文件allowlist、CRC、dist/解压目录/ZIP字节核对通过；旧6bab6239包保留。证据在本机ignored `.local/off-period-review-20261203/`，不入运行包。

下一步仅两端换候选main.js/manifest.json/styles.css并重载，保留data.json及全部私有/共享记录，不重建SC-27。iPad应从保留草稿恢复左上；若草稿预览仍左上才Confirm一次。进入范围与布局审阅后先截图、不选范围；若预览不同或仍循环则停留。后续原生决定/传输/收敛/重开仍待用户验收。


## 2026-12-03 16:02–16:05 用户续验：重开草稿恢复，Confirm转范围布局审阅

用户明确两端测试库均替换89fef8e0候选三个运行文件。图1为iPad重开后Welcome恢复Synthetic左上、仍显示A/Welcome，黄字Saved local work needs review before publishing保留。经Open sync settings进入普通Review and save to sync folder，图2预览Newest saved draft仍为Welcome左上。用户核对后Confirm一次，图3同步设置变红字A layout conflict needs your decision、普通Review range and layout按钮可见；图4图谱同红字和入口，仍显示A/Welcome、Welcome保持左上，未回自动竖排。用户停在此处。

据用户实操和四图登记：本轮iPad重开恢复保存草稿、明确确认能够离开原循环进入范围与布局审阅、确认后工作画面保持，均获得原生验证。红字表示当前需要选择竞争范围/布局；尚未查看两卡，不将其算作最终选择完成，也不把UI状态推断成坚果云传输完成或磁盘记录审计。PC仅有用户两端换包陈述，无新的PC图谱证据。四张私有截图及摘要保全于ignored本机证据；未改设备库/共享记录。

下一步：iPad打开普通Review range and layout，展开两卡Included and hidden content，核对各自完整范围与缩略布局。重点观察是否存在隐藏Synthetic/B.md且Welcome左上的本机工作，以及PC解除B排除后的共享范围；按实际选项内容判定，不按Option序号推定归属。截图后点Handle later，确认图谱仍A/Welcome、Welcome左上及冲突提醒保留。尚不选择方案或继续坚果云传输。后续选择、交付、收敛及最终重开仍待用户验收。

本轮仅登记用户证据与下一步指导，无源码/运行包变化或新工程测试；保持前轮测试结果与冻结包身份。


## 2026-12-03 16:09 用户续验：两份范围布局配对及稍后处理保护通过

用户回两张原生iPad预览截图。Option 1基于2 notes，Welcome左上，范围include=**，exclude/exclude_notes为空，exclude_rules含整篇Synthetic/B.md，remap为空。Option 2基于3 notes，Welcome右下，include=**，所有排除列表与remap为空。与iPad关闭同步期间的本机工作及PC解除B排除后的共享范围分别对应，未把两者自动合并。用户明确全按操作进行，Handle later后Welcome仍左上、冲突提醒仍保留。登记两份完整范围/布局配对和稍后处理保留本机工作原生验证；未确认最终方案，未宣称云传输或收敛通过。

下一步只在iPad重开Review range and layout，按内容选择隐藏Synthetic/B.md且Welcome左上的方案（本图Option 1；若序号变化仍按内容），点击Confirm and save decision一次。预期完成态提示可关闭，图谱仍A/Welcome、Welcome左上，Hidden content仍Synthetic/B.md，冲突提醒消失且Layout sync为绿色。按实际结果回报后再继续外部同步；PC及坚果云暂不操作。未替用户宣称此明确决定、完成提示或后续交付已通过。

本轮只登记用户观察及续验步骤，未修改源码/候选、运行新工程测试或操作设备/共享记录。两张私有截图保全于ignored本机证据。


## 2026-12-03 16:17 用户续验：iPad明确保留本机方案后的结果通过

用户报告已按步骤选择隐藏B且Welcome左上的方案并完成操作，图谱与前轮相同。结合连续上下文记录为仍A/Welcome、Welcome左上；不把用户口述重复的welcome解释为新增笔记。截图直接佐证Hidden content仍Synthetic/B.md；用户明确冲突提醒确实消失、Layout sync状态绿色。登记本机明确选择后的范围、布局保持及同步状态通过。完成弹窗无单独新截图，不增加未见完成态细节，也不从绿色状态推断第三方传输或接受记录审计完成。

下一步只做既有两测试库的外部交付：iPad坚果云同步完成后，PC坚果云同步完成，再iPad同步一次；不编辑图谱/规则或在PC重新选择方案。核对PC自动采用整篇B排除、A/Welcome及Welcome左上，两端冲突提醒消失、Layout sync绿色，iPad继续保持。若出现新冲突或范围/布局回退，停下回报，先不确认新方案。成功交付后再安排最终双端重开，当前跨端/重开未验。

本轮仅维护验收文档及ignored私有截图，未改源码或候选、未运行新工程测试、未操作设备库或云端。


## 2026-12-03 用户续验：SC-27本机决定往返收敛通过

用户在约定iPad坚果云完成→PC完成→iPad再同步及两端核对后回复“两端收敛正常”。按本轮约定内容登记两端均显示A/Welcome、Welcome左上，Hidden content为Synthetic/B.md，无冲突且Layout sync绿色，iPad本机决定传到PC并往返保持通过。证据为用户文字回报，无新增图或共享记录审计；不扩展为最终冷重开或其他路径通过。

最后仅两端完全退出并重新打开Obsidian，进入图谱与设置核对同样范围、左上位置、无黄/红待审提示及绿色状态。不改规则、拖动或重新选方案。此最终重开仍待用户回报；本轮无源码/候选变化、新工程测试或设备/云端操作。


## 2026-12-03 用户最终确认：SC-27双端重开通过，本轮验收收尾

用户在约定两端完全退出重开及相同核对项后回复“两端重开均正常”。登记本轮89fef8e0候选在既有PC/iPad测试库中，决定经坚果云往返收敛后重开仍显示A/Welcome，隐藏Synthetic/B.md，Welcome保持Synthetic左上，无黄红待审提示，Layout sync绿色。证据为用户明确文字确认，无新增截图、记录审计或本轮工程重测。

SCOPE-OFF-PERIOD-CONFIRM原现场P1修复与SCOPE-ACCEPT-OFF-PERIOD/SC-27本轮用户验收完成：此前关闭期间的本机工作保护、重新开启后的草稿恢复、预览与取消、明确确认转范围/布局审阅、完整方案选择、本机采用、反向传递及最终双端重开均已有分段用户证据。旧失败和候选保留，未将此结论扩展为未验平台、全部共享范围任务、日常库升级或正式发布。

本轮仅维护清单、结果与本地交付索引，无源码/运行包更改、设备/远端写入或新工程测试；后续工作按剩余清单和用户优先级安排，不重复已验SC-27。


## 2026-12-03 剩余人工验收盘点（建议归并，未新增执行）

用户询问后续测试数量。当前TODO含历史父任务和分段状态，不能将待验行数直接当独立场景数量。对照40场景索引、Review Focus与原生分段结果，建议把剩余人工验收归为7组：全新第二端/引导；迟到或下载未齐；交互/草稿/审阅中接收；跨范围Undo和分支恢复；升级/旧版兼容；影响摘要/全空/空标题规则；窗口关闭和提醒去重（兼含PC滚动短验）。分组与SC映射见TODO的ACCEPT-REMAINING-INVENTORY。此数为本次建议归并的组数，不是现成7个未勾选框，也不宣称全部40项真机组合只剩7个操作。

故障注入、第三端乱序、预算压力和交付字节核验继续由Codex承担。已完成冲突三类、SC-27、已报后台/保存路径不重复；G3独立试用后置，Android/iPhone不在本轮计数。先以全新第二端自动采用为下一优先建议，未要求用户立刻新建/重置库，也未自动安排设备/云端操作。本轮仅盘点与记录，无新工程或原生测试执行。


## 2026-12-03 用户要求后续测试交接

按用户明确要求准备后续coding agent交接，入口docs/TEST_ACCEPTANCE_HANDOFF_2026-12-03.md；完整工作区/候选/私有证据操作索引留ignored `.local/handoffs/20261203-next-agent/HANDOFF.md`。复核当前活动工作区基线、未提交状态及候选摘要；源代码清单和运行包仍与冻结记录一致。保留SC-27及既有已验收结论；剩余7组只是去重建议主题，下一优先SC-02全新第二端完整接入，不重置现有库。无新测试执行、设备/远端操作、commit/push或发布。

本轮交接增量单独归档并逐字节读回核对；它补充冻结源码之后的验收记录，不替代源码历史、设备身份或完整机器备份。后续仍以TODO及用户最新决定为准。
