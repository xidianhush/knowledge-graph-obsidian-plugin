# 首次启动中断与审计开销对照 — 2026-12-04

## 当前状态

两例限定尝试已结案：ipre因监视前已触发而missed，未终止、不补跑；iui在首次UI配置写入返回后完成一次退出重开，随后直接引擎断言通过。原异常未复现、未定因；pre时机没有取得覆盖。

## 观察开销核查

原审计明确等待初始化stat/read、onload日志flush、data写入后的额外读回。对同一未完成I/O门禁的因果对照确认，旧构造/返回路径会等待，而轻量构造同步返回，原data写入返回无需额外loadData。轻量探针仍有函数包装、元数据处理和异步标记I/O，不能称零扰动；没有把合成门禁测试当iPad耗时测量。

两种独立包精确从冻结1d4082db叠加，原manifest/styles保持。pre-returned main SHA-256 562e4691df3a05be5274dc0e49a80ad052b15a5d184f75cac02288c79588a8dc；ui-returned为9a27e3493ee64cb2eabc16bbae4ec2d5fa24980ccb24b882bb8817a2e22152c0。包内分别固定独立目标/测试令牌；原API无新增等待/存储读回，首次目标只发一次异步标记；重开后才开放固定只读诊断通道。

## 工程验证

71项工具回归（69 Node+2 Python）通过。两实际叠加包分别通过全新无用户资料的无头浏览器DOM/IDB联调：目标标记对应原调用返回，正常引擎仍可采用历史；这不是物理终止测试。完整npm run check通过（66合成脚本、打包、安全/基线）；之后最终审查的控制器修正已重跑相关全部工具测试。

独立最终静态审查有两项Important：跨请求未绑定同一重开PID/boot，以及终止确认与停机文件见证之间出错会在恢复时跳过见证；一项Minor是重复AX/active查询消耗计时。单轮修正后，旧缺陷逻辑负对照恰在这两项断言失败，新逻辑通过。缺失见证不在重开后补造，不重发终止；危及时点只做一次当前应用/PID、库名和自有标记核对。未进行第二次审查；后续真机结果单列如下，不从静态审查推断。

## 真机判据与边界

每目标一个新库、一次终止意图；prepared仅表示文件准备，不启用插件。控制器armed后有限120秒等待指定人工触发，初始/已触发/时机丢失均留证。终止后用应用not-running状态和停机时data存在性作见证，重开须不同正整数PID；后续诊断全部匹配该PID及同一新boot令牌。原22条范围/accepted/view布局由独立回放校验，不选择未知来源方案。

3000ms工程预算仅衡量读取有效标记后至终止确认，包括安全守卫，不含更早的生产者/信号传输延迟。不能排除未覆盖的毫秒级、无探针或其他系统回收窗口。恢复正确和时机覆盖分开，超时/缺段/守卫失败不补杀或换新库刷通过。旧现场/日常库/云端/来源授权保护和生产包不改；不发布推送。

## 首例准备断点

用户已建好ipre空库。固定侧栏使长库名换行，AX底部标签顶部为664而非旧单行722，旧固定y阈值误拒绝；已改为受限底部锚点，保留准确名称、可见性、尺寸和库选择器排除，新增正反回归先红后绿。随后scenario从原create断点完成准备：仅自有新库的候选三文件和原22条输入核对通过，未预填data/同步身份、未启用插件、未发终止。准备报告为prepared，不记产品通过。

## ipre 限定尝试结果

用户明确报告在准备社区插件列表时误启用、随后关闭。控制器在armed前发现已有目标标记，持久化终态missed、step=preserve-missed，termination/actions/requests为空；未终止、重开或启用同步，也未重置标记/原始状态。不补建替代pre用例。此事实只证明监视就绪前已有目标，不作为来源持久性或原异常复现结论。随后请求创建第二个既定iui空库。安全/公开边界检查本轮通过（299文件，非完整秘密审计）。

## iui 限定尝试结果

2026-12-04 15:37:40（上海）armed，15:38:30读到匹配目标；标记13条连续事件，首次输入无data/connection/authorization，先有有效fresh pre写入返回，随后首次UI-only写入返回（onboarding=shown）。终止意图仅一次，acknowledged和not-running确认均true，观察到标记后至停止2297.430ms，3000ms预算满足；停机见证data存在。设备标记时间至重开初始事实3444ms，另受设备时钟/标记传递影响，不称原调用至停机耗时。

自动启动仅一次，新PID与旧PID不同，新boot与旧boot不同；直接响应校验旧priorBoot、新boot、测试令牌、候选身份和当前PID。重开initial hadData=true/fresh=false、无connection/authorization；实际pre读取present/valid/fresh=true，uncertain/scopeEdited/layoutEdited/restored=false。来源未丢失。

设置入口的旧坐标未适配固定窄侧栏，自动操作停止；用户协助打开Knowledge Map页一次。控制器改用已有ensurePluginSettings，并允许已打开设置页遮挡图谱时恢复；准确库名/标记和进程身份检查保留。工具71项再次通过。恢复未重发终止或启动；自动开启同步后，同一重开boot的joined-0只读响应由独立原22条回放验证：scopeVerified与acceptedAndRenderedLayoutVerified均true，状态passed。没有要求手动Export。此后未追加重开/长时/云端或用户体验验收。

本机ignored证据位于`.local/ipad-automation/cases/20261204-iui-Restart/`：interrupt-state.json、interrupt-beacon.json、reopened-engine.json、joined-0-engine.json；首例同级ipre目录保留missed状态。候选和全部旧现场保留。生产dist三文件仍匹配冻结1d4082db/93cb01da/e75647c5摘要。

本轮结论：UI配置首次保存后的已测秒级退出窗口仍正常恢复并接入，未捕获原来源不确定异常；不能排除来源保存后的更短窗口、无探针或系统回收路径。两例预算用完，不用新副本替换missed。工程脚本完成，但原异常调查未关闭。
