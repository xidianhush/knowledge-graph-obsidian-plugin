# 1.0.3 README 与设置排版补丁结果

日期：2026-12-09（Asia/Shanghai）。状态：候选已实现，Windows独立原生限定技术通过，待用户排版验收；未合并 main、未推版本标签、未发布。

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

## 仍需完成

- 独立只读代码审阅未发现生产保存、编辑保护、滚动恢复或同步回调的重要问题。两项测试工具发现已处理：模块服务越界负例先RED后GREEN；分区改为校验顶层顺序及控件归属。npm run test:settings-layout 修正后12组合通过。没有修改额外生产逻辑。
- 候选提交 1d7ff985b8bd4f76566bfcac6d23e52ae4840f40 已推送独立分支；[草稿 PR #6](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/6) 已创建。远端 CI 以 PR 最新检查状态为准，不将本地通过等同于远端通过；提交与草稿PR不等同于发布。
- Windows独立原生短验已在用户暂停5025测试后完成，详见续记；未新增iPad原生或云同步测试。
- 产品排版体验由用户验收。Windows限定原生短验已满足，取得用户排版验收后才可合并并发布；不得自动合回5025或关闭原同步测试。
- 发布时仅交付 main.js、manifest.json、styles.css；同号Release不覆盖；下载实际发布资产比对冻结摘要后才记发布完成。回退使用原1.0.2三资产。

## 冻结资产 SHA-256

- main.js: 8e4458fd5cc2c9f21ef42dc38fb52f7303ebd0130376bbf86e96916a099fbb0c
- manifest.json: 224995cdb43196069e5d6ba6c6af8724805aa54eae5e102af4e18e22bcbe43ec
- styles.css: 144919031be24bdbdb9a69e51d2bb7ce758412a599f54c190ef8482a3d147677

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
