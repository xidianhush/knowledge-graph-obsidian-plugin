# 1.0.3 README 与设置排版补丁结果

日期：2026-12-10（Asia/Shanghai）。状态：用户整体验收通过，三处字体微调完成；1.0.3正式发布，实际三资产下载及摘要核验通过。

## 来源、范围与隔离

- 补丁分支 codex/release-1.0.3；运行源码基于已发布 1.0.2（06c0366b6bed7152080ae2c03c6d35c813d3eb14）。
- main 在标签之后仅更新 TODO 的发布记录，已快进纳入 d3db289；不带入 5025 后续候选。
- 用户指定 README 的原件和差异保存在本树 ignored .local/release-1.0.3；公开文档保留个人说明及安装区前移，功能介绍沿用已发布基线。
- 常规、建图范围、更新与预览、应用设置、布局同步五分区；宽屏统一控件列，窄屏上下排列，中英文/深浅主题使用同一套展示样式。
- 禁止本补丁任务访问/修改 5025 源码、库及 PC/iPad/Appium/WDA/云同步环境。没有附着既有浏览器或 CDP，会话和 HTTP 端口由本任务独立创建，服务已在测试后关闭。
- 运行协议、数据格式、默认值、保存/撤销、状态判断及同步动作不变；版本和严格工程基线记录调整到 1.0.3/codex/release-1.0.3，未取消门禁。

## 本轮技术证据

日志均位于本树 ignored .local/release-1.0.3；不公开私有环境截图/配置。

- 修改前 npm ci、npm run check：退出 0；69 项合成脚本通过。
- 新排版专项先 RED：原界面缺少 General 分区。其后发现测试夹具未模拟保存后的 savedData 更新，修正夹具后 GREEN；该失败未作为产品缺陷。
- npm run workspace:check、npm run check：通过；包含构建、静态/格式/类型、69 合成脚本、打包负例、版本与有限安全边界检查。
- npm run test:clean：通过；无私有状态/无 node_modules 导出可完成构建与69项合成检查，main.js 与当前冻结构建相同。
- python scripts/settings_layout_browser_check.py：12 组合通过（390/768/1194宽度 × 中英文 × 深浅主题），检查分区、溢出、控件列/窄屏堆叠、错误校验、保存、撤销、编辑保护及同步状态刷新。使用真实生产模块和自有 Chrome，Vault/宿主边界为合成夹具。
- python scripts/exclusion_settings_browser_check.py：10项通过；搜索取消、显式保存、旧规则保留、标题验证、草稿/影响摘要/编辑保护和窄屏回归。
- python scripts/settings_message_browser_check.py：12组合通过；空消息、错误、正常、撤销、长消息换行及滚动提示回归。
- python scripts/sync_settings_browser_check.py：31项通过；真实 DOM 和 IndexedDB，注入合成 App/文件/Modal 边界，覆盖审阅取消/确认、保存、冲突、备份/恢复、重开等已有门禁。
- TypeScript AST 提取已注册 onChange/onClick/addEventListener 回调：settings.js 13个与 easy-settings 5个与1.0.2逐个相同。另84个运行源码文件与标签字节相同。证据 behavior-comparison.json。
- npm ci 提示原锁文件开发依赖存在2项 advisory（1 low/1 critical），本补丁未升级依赖；npm audit --omit=dev 为0项。不将其表述为全面依赖安全审计通过。

## 首轮候选交接记录（历史状态，最终结果见文末）

- 独立只读代码审阅未发现生产保存、编辑保护、滚动恢复或同步回调的重要问题。两项测试工具发现已处理：模块服务越界负例先RED后GREEN；分区改为校验顶层顺序及控件归属。npm run test:settings-layout 修正后12组合通过。没有修改额外生产逻辑。
- 候选提交 1d7ff985b8bd4f76566bfcac6d23e52ae4840f40 已推送独立分支；[草稿 PR #6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/6) 已创建。远端 CI 以 PR 最新检查状态为准，不将本地通过等同于远端通过；提交与草稿PR不等同于发布。
- Windows独立原生短验已在用户暂停5025测试后完成，详见续记；未新增iPad原生或云同步测试。
- 产品排版体验由用户验收。Windows限定原生短验已满足，取得用户排版验收后才可合并并发布；不得自动合回5025或关闭原同步测试。
- 发布时仅交付 main.js、manifest.json、styles.css；同号Release不覆盖；下载实际发布资产比对冻结摘要后才记发布完成。回退使用原1.0.2三资产。

## 当前最终冻结资产 SHA-256

- main.js: 7ab1729646f50d17d244f7dcd1ad6e692fa7ff13c25fa8170e8c88ca9133141a
- manifest.json: 224995cdb43196069e5d6ba6c6af8724805aa54eae5e102af4e18e22bcbe43ec
- styles.css: 852bc2675730e72fcfb13ace4904059c5d8adb7c11d70e496c29f4052c99888e

## 原生验收准备续记（2026-12-09）

用户告知5025测试全部暂停并授权独立原生短验/排版验收。已新建KM-1.0.3-Acceptance合成库与全新profile；Obsidian 1.15.1，仅安装冻结候选三资产，摘要一致。隐藏启动已纠正为可见独立实例，仅重启本任务核实profile对应的进程。首次窗口停在仓库作者信任提示，待用户手动启用；尚无原生功能/排版通过结论。旧测试库、配置及设备保持。具体路径和进程/临时端口在本树ignored .local/release-1.0.3/native-current.json，不进入公开文档。

## Windows原生短验结果与宿主宽度修复（2026-12-09）

用户手动启用独立库插件后继续。初版候选在Obsidian1.15.1设置窗口最大化时出现零宽竖排。只读几何确认宿主按整面板计算居中padding（单侧566px），补丁同时对同一根容器施加max-width960px和margin:auto，导致分区/设置行内容宽度0。保留失败几何和旧CSS；新增模拟宿主padding负例先RED（contentWidth=0），删除根容器2条宽度/外边距声明后GREEN。分区、控件列、回调及所有同步运行逻辑不改。

修复后重新构建、安装样式并完整重启专属profile。Windows原生9项限定检查通过：

1. 安装三资产摘要与当前冻结一致；main.js仍为8e4458fd，只有styles.css摘要更新。
2. 正常窗口内容宽约602px，控件上下排列且无横向溢出。
3. 最大化窗口内容宽约687.6px，各更新设置行约688px，无零宽收缩或横向溢出。
4. 防抖99触发现有100–10000整数校验；不保存无效值。
5. 原生保存700，data.json读回700；包含Synthetic/**保留。
6. 未保存900撤销回700。
7. 范围检查显示2篇合成笔记、排除0篇。
8. 同步高级区可展开/收起；未启用同步，未创建Knowledge Map Sync共享目录。
9. 完整专属进程重开后，界面和磁盘仍为700，窄屏与再次最大化正常。

修复后 npm run test:settings-layout 13项、npm run check含69项合成脚本、npm run test:clean均退出0；独立只读复审未发现重要问题。Page只读几何及截图留在ignored原生证据目录；自动输入由computer-use完成。使用1.15.1原生宿主，本轮未新增iPad、真实云传输或同步功能验收。现有原生页面留给用户；产品体验仍待用户明确确认。第一次仅初始化设置保存时，原有重绘会清空顶部完成提示，磁盘保存及冷重开保持已独立核对；本补丁没有改变这一路径。

## UI2用户反馈修订（2026-12-09，当前候选）

用户要求克制、秩序、可信，并明确本轮保留JSON映射编辑方式，不引入规则行编辑器。README本轮未改动。

- 外置小号组标题与原生lucide图标，内层token卡片；子标题降级，普通行分隔，多行JSON占整行、三行起步、聚焦增高。
- 设置与排除选择器的目标内联样式迁至命名CSS类；路径/glob等宽胶囊、类型徽章、常驻带可访问名称的重选/移除图标、警告提示。
- 增加只读展示适配：dirty/现有errors、成功结果两秒提示；说明默认两行，title保留全文且键盘/点按可展开。原有onChange/onClick、校验、保存、同步决策保持原样。
- 保存引发原生重绘时保留有界的旧消息观察直至完成；重复无重绘保存会重置展示标记。隐藏/重绘清理输入、点击、ResizeObserver、定时器。非法JSON仅在展示层视作未保存，不改变原同步编辑门禁。
- 面板720/560分档，以rem表达断点、语义变量表达间距/圆角/颜色。根容器不加宽度上限，保持宿主原生居中。窄屏将同一Apply节点排在Sync之后，宽屏移回Sync之前，保留按钮原事件并在必要时恢复焦点；触控最小44、输入字号下限16及safe-area。
- 新CSS的hover仅用于hover媒体，保留reduced-motion适配。旧图谱画布样式不改。

验证：29场景展示/状态专项通过，覆盖断点边界、中英文/深浅、长路径空/单/多项、字段错误、dirty、原生式重绘、重复保存及成功淡出、键盘折叠、长高级区末端底栏可达。原有消息12/排除10/同步设置31项浏览器检查通过；npm run check含69项和干净导出通过。AST证明原18个业务事件回调逐个保留，另83个运行源码文件与7bdb737字节一致；unified-entry仅注入原生setIcon展示依赖。

独立静态审阅发现4项展示边界：非法JSON漏dirty、同页重复保存无提示、独立Picker字号查询域错误、底栏位于Sync之前导致长页末端离开视口；均已修正。非法JSON负例先RED后GREEN；复审未发现剩余重要问题。

Windows Obsidian1.15.1限定原生：旧profile/库为本任务合成环境，升级前保全旧候选和data.json。已实际观察非法JSON就地错误与未保存提示、修正清除、保存720后重绘成功提示、两秒淡出、同值再次保存再次提示；独立窄窗口CSS视口753×704下输入16、三开关约44×44、保存按钮高约44，展开高级区并滚到底部仍可保存，无横向溢出。最大化恢复general/scope/updates/apply/sync顺序，5个原生标题图标、设置行约642宽，无零宽问题。没有启用同步、修改日常库或5025现场。

原生几何/截图与回调报告留在本树ignored .local/release-1.0.3。未新增iPad真机、刘海设备、真实云传输验证；safe-area为CSS支持，不能记为真机通过。当前产品验收待用户；不合并、不推版本标签、不发布。上方较早轮次证据属于历史候选，不移作UI2全量通过。

## 最终用户验收与字体微调（2026-12-10）

用户明确“整体验收通过”，仅要求包含范围和不显示的内容采用目录映射字段名字体，空排除提示采用普通说明字体。仅添加两个展示类并调整三处字体，路径胶囊、卡片、原事件和同步逻辑不变。29项现有展示专项和完整npm run check（含69项合成脚本）本轮重验通过；差异复核结果与发布情况后续记录。此前“待验”段落为相应历史候选状态，本轮用户验收已满足，不将其扩大为新增iPad真机/云端测试。

## 正式发布闭环（2026-12-10）

- 最终字体提交4e69a07901254ee8b594e3bd5245ae31398f82bb：包含范围/不显示的内容与目录映射字段名采用同一字号、字重、颜色；空排除提示与普通说明采用同一字体规则。路径胶囊及业务事件不改。29项展示专项与完整check本轮通过，独立复核未发现重要问题；PR检查运行48462603232成功。
- [PR #6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/6)已合并，合并树与最终已验构建源码完全相同。标签1.0.3指向2859601cf1a8bb20bbb03e0be7f6deb76ef688f8。
- [正式Release](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.3)为非草稿、非预发布；[Release运行48462993167](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/48462993167)和[主分支Checks运行48462914709](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/48462914709)均成功。
- 发布仅main.js（1037248字节）、manifest.json（308字节）、styles.css（17083字节）。于2026-12-10 11:22（Asia/Shanghai）实际下载，三文件逐字节等于本地最终dist，SHA-256与上方最终冻结资产一致。原件及verification.json留在本树ignored .local/release-1.0.3/published-1.0.3；公开包不含私有库、截图、profile或配置。
- 最终三处字体微调未再安装到原生测试库；原生证据限此前UI2候选。本轮不新增iPad真机、系统刘海或真实云传输结论。5025、日常库及原联调环境保持，不自动合回同步测试分支。
- 历史待验/待发布段落只反映各自候选时点，当前状态以上述最终验收和正式发布结果为准。后续文档收尾不移动标签、不覆盖同号资产；回退使用原1.0.2三个资产。
