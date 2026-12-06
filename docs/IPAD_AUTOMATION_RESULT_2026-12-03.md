# iPad 自动化实施记录 — 2026-12-03

## 当前结论

控制三轮、USB实际拔插后恢复复测、三运行文件身份，以及Direct生成合成历史变体的首次接入和接入后重开均已技术验证。用户离开已暂停；Restart首次同步前重开及原失败历史仍待测。用户选择 iPad 优先，接受免费本机配置及少量续签维护；必要时回退 Windows 原生自动回归。以下按时间保留准备阶段与失败证据，不能把控制通过扩大为 SC-02、原异常修复或用户体验验收通过。

## 已实施和验证

- 复用活动 `codex/baseline-convergence` 工作树，workspace:check 本轮通过。开工前104条已有修改/未跟踪状态保留，不混合提交。
- 新增独立 `scripts/ipad` 工具：doctor、控制 smoke、只读 USB/lockdown probe、配置示例、固定工具链清单和使用说明。根 package 增加四个 test:ipad 入口，未修改插件生产源码、同步协议或交互。
- 10项合成回归通过：只允许本机服务地址；拒绝不明/临近到期签名；显式确认合成库；必须前台为 Obsidian 且标记可见；隐藏标记/其他应用拒绝截图及交互；精确设备/OS/配对匹配；HTTP W3C错误与超时；三轮流程及仅关闭本次会话；三运行文件摘要。模拟 WebDriver 不等于实际 iPad 控制。
- 本轮完整 npm run check 已通过；后续修改仅在独立测试工具，新增 probe 再运行10项回归通过。未运行新的产品浏览器/设备回归或 clean-export。
- Apple iPad USB 枚举通过；Apple Mobile Device Support 独立安装 exit=0，服务 RUNNING。隔离工具链 Appium4.0.2/XCUITest13.8.5已安装并登记。实际只读 lockdown 查询成功，系统为iPadOS27.2.1；设备标识仅留本机 ignored 文件。
- 匹配的官方 WDA17.2.0 真机包下载和解压成功，封装待签名 IPA，ZIP完整性检查通过，16个文件，未发现需排除的XC框架。来源及每文件/IPA摘要仅存本机 ignored 清单。尚未签名/启动。
- Sideloadly0.80已安装并打开，可识别USB目标iPad。用户需在本机选择准备好的IPA、登录并签名安装；未收集账号密码或验证码。

## 环境变化与处置

- 原生 pnputil 能快速列出便携设备；完整 Get-PnpDevice 曾阻塞，已停止该命令，未据无返回判设备不存在。
- iTunes首次非管理员静默安装1603；提权后主体安装，设备服务仍缺失。随后从已验证Apple签名的原安装包提取独立支持MSI、验证签名并安装，服务运行。Windows正常UAC由用户确认。
- 用户明确同意更换Store版iCloud。移除后旧版客户端安装1603；未继续移除Outlook扩展。单独安装Apple32/64位兼容库均exit=0，并从官方Microsoft Store恢复iCloud15.11.50.0，Get-AppxPackage核对版本一致。恢复应用不证明原同步选项/登录状态已恢复，若用户依赖iCloud日常同步须自行核对。未发出同步文件或云端内容删除命令。
- npm官方站发生EIDLETIMEOUT和DNS超时。备用镜像的两个固定顶层包SHA-512与官方缓存元数据一致后才使用镜像。最初中断安装留下残缺驱动目录；完整tgz清单确认官方脚本存在，原残缺目录保留在ignored环境中，同版本重新安装后设备脚本可执行。
- npm提示3个依赖的安装脚本未获允许；未全局关闭脚本审批，不将工具安装成功等同于隧道/原生模块可用。
- Sideloadly初次受限启动未出现可控窗口，正常桌面启动后已显示。原生控制工具对其文件选择子窗口定位不可靠，已交由用户完成这一次文件选择及认证；不在认证期间继续UI自动化。

## 尚未通过与接续顺序

1. 用户完成WDA签名安装，核对真实签名后bundle ID、有效期及开发者模式；不凭普通应用侧载成功推定XCTest可用。
2. 在目标设备上验证开发者镜像挂载和RemoteXPC隧道。iPadOS27路径缺隧道不能用macOS的devicectl回退；只跟踪/清理本任务进程与接口。
3. 手动首次建立专用合成库、打开标记笔记，写入本机配置后运行doctor与smoke；实际三轮及USB重连单独取证。
4. 验证Documents访问、测试库准备/安装字节核对、现场原生定位，再实现SC-02同会话开启与首次开启前重开对照。当前scenario入口明确返回BLOCKED(exit2)，它是门槛提示，不是已实现的产品场景。
5. 只有以上真机门槛通过才扩展其余主题；模拟传输不代表坚果云，技术通过不代表用户体验验收。

首阶段有效排障预算120分钟，不计用户/下载等待；目前未因等待签名判定路线失败。若免费签名/XCTest不可行、需额外硬件/付费，或耗尽预算，则按已批准计划回退Windows路线并保留全部证据。

本机报告、包、日志、配置、配对资料和截图均在ignored `.local/ipad-automation`，不公开提交。没有commit、push、发布或日常库操作。

## 签名阶段网络续查

用户回报：已开始Sideloadly，缓存完成后在Obtaining team ID阶段先超时、再出现os error11001，最终Install failed。缓存提示不能证明安装完成，也没有证据表明是IPA内容或账号密码错误。

本轮只读对照：同一Apple开发者域名直连DNS超时；显式经过用户现有本机代理则HTTPS200。系统已启用本机代理且相关客户端运行。其他Apple域名也可经代理访问；这些是连接探测，不是带认证的开发者API成功，不能据此认定原请求的确切失败主机。

正常关闭失败的Sideloadly窗口后，仅对新进程指定HTTP_PROXY/HTTPS_PROXY/ALL_PROXY及本机NO_PROXY，未修改系统DNS、全局代理或账号配置，未强杀进程。应用是否实际采用这些变量以及签名是否恢复，等待用户重试结果；不提前宣称修复。账号密码与验证码仍由用户本机输入。

本轮未改源码、未重跑工程/产品测试，未通过WDA签名、XCTest或真机控制。前述已有测试结果沿用其原日期及范围。
## dSYM封装修正

用户重试日志证实：本次已获取团队、注册设备、取得证书、App ID及7天描述文件，并进入Signing；随后在PlugIns内xctest.dSYM的DWARF文件签名时失败(-69/-40)。原网络阻塞在这次尝试已通过，不扩展为永久网络稳定性或认证已全面验收。截图中的代理配置未作修改。

首次封装遗漏了调试符号过滤。新增可复用scripts/ipad/prepare_wda.py及2项打包回归，先观察失败再修正；结合原10项控制回归，本轮12项通过。生成KMWebDriverAgent-17.2.0-clean.ipa；独立旧/新IPA对照证明仅排除3个dSYM文件，13个保留文件的内容及属性一致，ZIP校验通过。原始App、旧IPA与调试符号保留。新包摘要与清单仅在ignored环境。CLI明确unsigned，不假冒签名验证。

接续：用户关闭错误提示、重新选择clean文件后Start，不用旧缓存；账号认证仍本机完成。新包签名/安装、实际bundle ID/描述文件有效期、开发者镜像/隧道、WDA与产品场景均待验证。本轮未重跑完整项目check；只执行受影响的12项回归、真实IPA对照及公开边界检查，分别按实际结果记录。没有生产源码、Clash设置、推送或发布改动。
## WDA签名安装通过，启动前确认待完成

用户提供clean候选日志及截图，签名/封装/上传/安装均100%，最终InstallComplete和Done明确。实际USB只读安装信息另确认1个WebDriverAgentRunner；签名后的bundle ID已保存在ignored wda-installed.json，公开记录不含账户、团队或设备标识。

安装信息查询使用明确的usbmux只读通道；默认隧道模式起初报告ERR_TUNNEL_AVAILABILITY。开发者模式和镜像状态查询也因隧道尚未建立失败，因此这两个状态仍未知。Windows TUN原生模块导入通过；没有创建接口、修改安全设置或自动启用开发者模式。

下一小段已请用户在iPad设置→隐私与安全性确认开发者模式；若未开启，按系统提示重启并再次确认，保持USB连接并解锁。等待用户回报后才接续单设备隧道、开发者镜像及WDA启动，不扩大为实际控制通过。7天描述文件沿用用户日志，精确到期时间尚未读取，证书364天不代表免费签名可运行364天。本轮无新的源码或工程/产品回归测试。
## 开发者模式、隧道及DDI已验证；WDA启动待确认信任

用户截图与远程读数均确认开发者模式开启。仅目标iPad的RemoteXPC隧道已建立，注册服务activeTunnels=1、专用Appium ready=true。私有进程/接口日志及动态端口保存在ignored环境。启动时解决了Windows PowerShell5.1数组过滤差异、默认端口位于系统保留范围和子进程powershell搜索路径缺失；仅对任务进程配置，不改系统保留端口、全局PATH、Clash或防火墙。

独立Python环境安装pymobiledevice3 11.69.0并保存freeze清单。复用已建立的RSD隧道，下载iPadOS27 Cryptex1开发者镜像；Apple TSS响应成功，CLI确认DeveloperDiskImage mounted successfully，exit0，未使用replace/抹除参数。工具缓存可在其用户缓存目录。WDA匹配描述文件的精确到期时间已只读取得，为2026-12-10 20:33:13 Asia/Shanghai。

只启动WDA并读尺寸的bootstrap尝试返回500：设备系统Security拒绝，原错误列举无效签名、entitlements不足或描述文件未显式受信任；这不是控制通过，也不能仅据该组合错误定因未信任。未请求启动Obsidian、未截图、未读笔记。服务器日志显示失败启动释放设备连接。Appium4不支持旧sessions列表端点，首次查询不能据此计数；随后改用本次日志唯一session ID核对，确认其已不再活动（或仅关闭该自有会话），不读取其他会话。当前先请用户在设置→通用→VPN与设备管理确认本次签名账号信任/验证，若需重启则待回报后恢复连接，再重试受影响启动路径。没有要求重新签名或更换账号。

本段仅环境及真实连接验证，无生产源码改动或新的工程/产品回归通过。后续三轮控制、USB重连、Documents、原生场景均保持待验；没有推送、发布或日常库操作。
## 信任后WDA连接验证

用户截图确认开发者已受信任且WebDriverAgentRunner-Runner为Verified。设备信息刷新确认唯一WDA、开发者模式true、镜像挂载项1。信任后首次尝试已成功启动进程但设备8100端口持续拒绝，45秒后超时；按WDA文件名前缀限定的崩溃报告查询为0，未读取其他应用报告。

随后仅保留WebDriverAgent相关系统日志的诊断启动通过，返回1194×834屏幕尺寸且sessionClosed=true；再2次真实连接建立/读尺寸/关闭连续通过。3份成功结果分别保存在ignored bootstrap-rounds，原失败日志保留。前次超时根因未知；外部项目的嵌套签名问题仅为未采用的假说，未读取Sideloadly私钥、账号缓存或再次改包。没有冷启动/USB重连通过结论。

这些是连接检查：没有截图、没有请求启动Obsidian，也没有点击/滚动/重开验证。产品场景仍未实现通过。准备了实际设备/签名期限/本机服务配置，但syntheticVaultConfirmed仍false。接续先由用户在此iPad建立KM Automation独立空库（同名存在则不覆盖），之后由Codex准备合成笔记并校准原生控件，才能开启控制短验。没有生产源码、工程回归、推送、发布或日常库操作。
## 新建合成库与真实控制三轮

用户截图确认新建KM Automation空库。Documents/HouseArrest只检查该明确库的有限候选路径，未枚举其他库；写入唯一合成标记笔记KM_AUTOMATION_ONLY.md（7095字节），AFC读回摘要一致。前台为md.obsidian、原生UI同时显示明确库名与可见标记后，才开启本机syntheticVaultConfirmed。尚未安装插件文件，也未读取日常笔记。

第一次控制流程已执行三轮，随后独立核对合成标题位置，确认滚动实际发生。为避免只凭手势应答记通过，控制器增加可见编号标题前后位移大于30pt断言；新增无位移负例与隐藏标题过滤回归。最新本地11项Node和2项Python打包回归通过。静态代码复查未发现新增重要回归或隐私问题，其范围不代替真机测试。

更新后的真实smoke报告为2026-12-03T13-40-09-340Z-4416：连续3轮均完成可见标记点击、合成正文实际位移、终止并重新激活Obsidian、重开后标记核对；每轮保存操作前/滚动后/重开后截图，共9张，仅关闭自有会话。报告scrollVerified=true、reconnectVerified=false、productScenariosVerified=false。截图及详细位置证据仍仅在ignored本机目录。重开后正文回到顶部不构成滚动未发生，滚动结论取自重开前的标题位移。

USB实际拔插后的恢复尚未验证，已请用户配合一次数据线拔插并保持解锁，接回后的恢复与复测由Codex完成。Documents读写门槛已得到上述合成哨兵证据，但插件运行三文件安装身份、原生产品控件和SC-02两对照均未通过；scenario仍明确BLOCKED。之前WDA初次超时原因也保持未知。不扩大为坚果云传输或用户体验验收；未修改生产源码、操作日常库、提交/推送或发布。

## USB实际拔插后的恢复复测

用户确认USB已拔插、iPad已解锁。配对和实际OS仍匹配，原Appium仍ready。旧隧道记录SSL读取失败并移除目标，activeTunnels=0；它没有自动恢复。命令行核对归属后只停止本任务的旧隧道进程，保留前日志与元数据；管理员确认后重建单设备隧道，注册activeTunnels=1。开发者模式和已挂载镜像仍有效，无需重新安装或挂载。

doctor（2026-12-03T13-57-14-904Z-44424）通过，重连后smoke（2026-12-03T13-57-27-090Z-8828）再完成3轮点击、实际标题位移、退出重开和9张截图。独立usb-reconnect-result.json记录用户物理拔插确认、恢复动作与两个报告关联，reconnectRecoveryVerified=true、automaticReconnect=false；不回写普通smoke报告的reconnectVerified=false，以免让单独三轮命令推定物理拔插。

13项工具回归与安全/公开边界检查本轮通过，后者扫描290文件，非全面秘密审计。差异空白检查通过。插件安装字节身份、SC-02及其余产品场景仍待验证，未关闭原首次开启异常，未代用户验收。

## 三文件设备身份与Direct首次接入校准

新增独立install.mjs/install-device.mjs及7项边界回归。首次安装只允许三个明确本轮合成库；检查标记摘要、精确三文件/manifest、冻结摘要、空插件目录及未启用列表，再逐个写入/读回，拒绝携带旧配置/身份，失败保留现场。新增预启用、损坏或未知列表负例来自静态复查，先红后绿；复查确认已覆盖。当前合计18项Node+2项Python通过。初次KM Automation实装报告2026-12-03T14-02-23-301Z-install-41368确认冻结1d4082db三文件设备读回摘要匹配。

后续准备场景时发现KM Automation启用列表已有该插件，data.json尚不存在。原生Switch的value=0误导了关闭判断，截图实际紫色开启；已纠正，不推定由谁或何时开启。准备保护在场景文件写入前停止，保留该库。Codex通过本机移动版实际Manage vaults命令，在Device storage新建KM Automation Direct 1203，界面核对名字与空库后才写文件。只写标记、A/B/Welcome、全新生成完整共享历史及冻结三文件；读回均一致，首次插件启用前列表空且无data.json。

Direct同应用会话：首次启用插件→打开图谱看到首次同步引导/Later→Later→从设置开启一次Layout sync。界面自动采用Synthetic/**并隐藏Synthetic/B.md，绿色无待处理，不要求选择方案。实际14:43:15Z原生导出报告确认ready、freshAtLoad/origin/preOrigin fresh=true、healthy=true、uncertain/编辑/恢复标记false、无草稿/待保存/故障。scope接受指纹与生成来源一致；accepted.snapshot.groups及当前view.groups均与来源完整相等，证明实际采用了保存布局。

此为全新生成的一条scope记录与小幅移动布局，非原失败库的22条既有历史或原Welcome左上布局，不代表旧origin-unverified问题修复。Direct已完整退出重开，但新的重开报告尚待取得，Restart首次同步前重开对照尚未执行，不勾选完整SC-02。

动态WebView的AX树出现stale element reference，开关value/visible属性亦不可靠；同点普通tap未导出，标准W3C触摸实际成功生成报告，暂记对照结果，不宣称已修复Apple/WDA根因。错误地将仅含ui的数据文件作为同步状态的断言已保留为错误取证路径，不能判产品失败；改用现有原生诊断报告及实际视图布局核对。新报告必须检查时间与freshAtLoad，不用旧报告充重开证据。完整scenario入口仍BLOCKED，私有报告和截图仅ignored本机保留。

## Direct重开保持与用户暂停

Direct完整退出重开后的新原生报告时间为14:52:05Z，晚于14:43:15Z首次接入报告；freshAtLoad=false，origin/preOrigin仍fresh、healthy，状态ready无故障。scope接受指纹、accepted.snapshot.groups和当前view.groups逐一匹配同一生成来源。该限定变体的接入后重开技术通过，不代表原22条历史或首次同步前重开路径已通过。

诊断折叠项采用此前验证的mobile:tap，导出采用W3C触摸，已自动滚动/展开并取得上述新报告。第一次自动导出在定位Diagnostics时安全停止；旧报告不能作重开证据，时间/freshAtLoad拒绝检查已加。没有重试同步开关或覆盖产品状态来取得通过。

准备下一库时前台守卫检测Obsidian不在前台，后续操作停止，没有截图其他应用。用户明确先离开、回来再继续，因此暂停所有真机测试。Restart库尚未创建；原两库/失败库/历史保留，无日常库或云端操作。恢复时重新确认USB、解锁及准确测试库，从Restart首次同步前重开对照续测，不重做已通过Direct。当前20项工具回归和安全/公开边界检查通过，未重新运行生产全套check或发布/推送。完整可重跑scenario仍BLOCKED。

## 2026-12-04 恢复与Restart生成历史对照

用户回来确认USB并要求继续，恢复真机测试。活动workspace:check及最新doctor通过。昨日Appium/隧道退出；旧launcher PID被其他程序复用，核对后没有停止它，保留日志、启动新的本机自有服务。开发者模式及镜像仍有效，没有重新侧载。

Codex经实际移动管理库界面自动新建Device storage的KM Automation Restart 1203。空库、未启用、无data.json门禁和全部合成文件/冻结三文件读回均通过，来源与Direct相同。第一次打开图谱出现引导，Later后先完整退出重开，再从设置只开启一次同步。01:06:04Z实际导出报告：freshAtLoad=false，origin/preOrigin仍fresh且healthy，uncertain/编辑/恢复标记false，状态ready无故障；scope指纹、接受布局及实际画面布局全部逐项等于生成来源。

接入后再次完整退出重开，设置仍保留Synthetic/**和隐藏Synthetic/B.md。自动导出定位多次未成功，旧报告被时间校验拒绝，没有充作新通过；用户仅手动点了一次Export sync status，01:16:55Z新报告读回验证同一范围/accepted.snapshot.groups/view.groups及ready/fresh/healthy均保持。人工辅助明确计入结果，不宣称无人值守或用户体验验收。新聚合证据sc02-generated-comparison-result.json关联Direct/Restart两条对照与四份实际报告。

20项工具回归（18 Node+2 Python）及安全/公开边界检查本轮通过。未修改生产源码，未重新运行完整生产check、未操作云端/旧失败库/日常库或提交/推送/发布。当前两条生成历史变体技术通过，但控件命中与完整可重跑runner仍需加固，general scenario仍BLOCKED；原22条历史及原Welcome左上位置未精准覆盖，旧异常不关闭。后续优先稳定诊断折叠项/导出命中和状态等待，再做原历史复现，不要求用户重复已过Direct/Restart产品操作。
