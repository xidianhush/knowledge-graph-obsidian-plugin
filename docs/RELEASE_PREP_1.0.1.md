# Knowledge Map 1.0.1 发布记录

日期：2026-11-29（Asia/Shanghai）。状态：GitHub 1.0.1 已正式发布，实际三资产下载核对通过；社区目录处理状态未能核实。

## 范围和来源

本版仅修复开启布局同步时，自动保存后的同内容回显误清 Undo/Redo。生产修复只在 `src/core/layout-state.js`；保留一键同步、恢复门禁、schema3、插件 ID 和最低 Obsidian 1.6.7。Android 及其他未完成事项按用户决定后置，版本号未定。

技术/产品证据见[修复记录](POST1_UNDO_FIX_RESULT_2026-11-29.md)。PC 已完成独立库三层级原生拖动/保存/回显/Undo/Redo 和正常冷重开；用户明确接受 iPad 三步截图场景，并解释回传包包含后续操作。未补做本轮真实跨端传输或 iPad 冷重开，不据此扩大验证。

继续使用活动隔离工作树与 `codex/baseline-convergence`，开始 HEAD 为 f8215b7，远端 main 为 c1fd8bd；活动分支含 4 个上一轮归档/技能源文档提交，须审阅完整待公开差异。固定能力来源保持不变。版本、lock、映射和当前基线一并升为 1.0.1；正式发布使用无 v 标签，旧 1.0.0 标签和资产保持。

## 门禁与冻结

- 版本合同：1.0.1 用例在旧门禁下先失败；更新门禁后通过，并拒绝旧 1.0.0 作为当前版本。完整 `npm run check` 退出 0，含构建及 46 合成脚本、限定静态检查、真实打包负例、边界和有限防漏。
- 最终运行文件和已验候选比较：已执行：main/CSS 与 PC/iPad 已验候选逐字节一致，manifest 仅版本改为 1.0.1。三资产 ZIP 清单、CRC、逐项字节与冻结包一致。
- 独立公开差异/包审阅及完整 check、干净导出已通过；干净导出不依赖私有状态或 node_modules，构建及 46 合成脚本通过，main 与冻结包一致。审阅覆盖 origin/main 之后四个文档提交的逐提交补丁与本轮完整暂存差异。发现历史 DEV_LOG 已公开的机器/日常库路径，现以角色说明替换；这不清除旧 Git 历史中的原文，不擅自改写历史。最终源码检查点为 `4c526f0ba54c437371f4f92823f97f157382c762`。
- [PR #2](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/pull/2) 已合并；源码提交 4c526f0 的分支 Checks 46239567539 与 PR Checks 46239620037 均 success。合并提交 `0c5540a9669d2fa7ac44631f49eff34e7e8ff734` 与已审查候选整树相同，主分支 Checks 46239752092 success。
- 无 v 标签 `1.0.1` 固定上述合并提交；[正式 Release 流水线 46239961195](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/46239961195) success。Release 于 **2026-11-29 15:53:08（Asia/Shanghai）**正式发布，draft/prerelease 均 false。
- [实际 GitHub Release](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.0.1) 资产恰 main.js、manifest.json、styles.css；全部实际下载，大小、SHA-256 和每项字节均与本地冻结包一致。main/CSS 仍与 PC/iPad 已验候选相同，设备未另装仅 manifest 升版的最终包。
- 社区目录新版本处理状态：未能核实。Kimi WebBridge 无已连接扩展；应用内浏览器创建/恢复社区页面连续超时，未进入门户操作或提交新版本检查。公共网页搜索工具返回两周前的缓存，不作为当前版本证据。保留独立待办，不将 GitHub Release 当成社区审核/客户端更新已完成。

私有证据留 `.local/release-1.0.1/`；不得提交测试库、profile、回传原包、截图、身份或账号配置。日常库不在本次安装范围内。

## 冻结资产

- main.js：847424 字节，SHA-256 `6b117c07b25625ff2acb92182eba08d01a80458633f70306a82541f1683d12d4`。
- manifest.json：308 字节，SHA-256 `93cb01da941b287b06b77c3a6b10a007fe161b4b1a969d45d9879e5a8347c5dd`。
- styles.css：3055 字节，SHA-256 `294298902f12f24aedfa43ab5249d0a60974506747e9b5cec178ae3b60790a5f`。

源码固定、远端集成及正式发布按上述实际结果记录；冻结包不包含设置、身份、截图或私有证据。私有 `integration.json` 与 `published-verification.json` 记录提交/CI与下载核对，`published-assets/` 保存实际下载字节。后续交付记录仅改文档，不移动 1.0.1 标签，不覆盖已发布资产。
