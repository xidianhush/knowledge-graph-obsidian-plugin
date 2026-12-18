# Sync V2 · 1.1.0 发布前评估

> 历史评估已完成。实际发布与资产核验见[正式发布记录](RELEASE_1.1.0_RESULT.md)。

2026-12-17 · `codex/sync-v2-refactor` · Windows，Node.js 24.18.0

**评估时的建议为进入候选冻结，暂缓对外发布。** 离线升版能保留已验收的运行代码与样式。评估时的本地提交缺少核心修复，尚无可追溯到完整提交的 GitHub 候选资产及其安装验证。现有双端无需换包。

## 版本与交付

| 用途 | 版本或标签 | 判断 |
| --- | --- | --- |
| 既有正式版和内测版 | 均标作 1.0.8 | 两者代码不同。内测版按 `main.js` 摘要识别，勿凭版本号混装 |
| 旧架构补丁 | 1.0.9 | 仅保留给必要的旧版修补，Sync V2 不占用 |
| 建议首个公开候选 | `1.1.0-pre.1` | 清单写 `1.1.0`。alpha、beta 是项目验证阶段名。未查询远端占用，未建标签 |
| 正式版 | `1.1.0` | 从同一已验证提交重新构建，发布后复核三份资产 |

[发布工作流](../.github/workflows/release.yml)要求数字版本、无 `v` 前缀、非空的[英文发布说明](RELEASE_NOTES_1.1.0.md)。只上传下表三件运行文件。说明与 SHA256SUMS 供发布正文使用。不要上传工作树、测试包、配置、私有日志或真实库资料。

## 离线演练

本次从工作树选取公开源码、测试、构建输入与文档，包含尚未跟踪的模块，排除归档和本机状态。临时目录不含 Git 元数据或 node_modules，按仓库规则处理 LF。先按原版本重建，三个摘要均与[日常库验收基线](SYNC_V2_DAILY_ACCEPTANCE.md)相同。仅在临时副本升版。

| 文件 | 字节 | 模拟 1.1.0 的 SHA-256 | 与已验收版比较 |
| --- | ---: | --- | --- |
| main.js | 1141713 | `a57c02793d5e260673040cbdfe930a2798a718c52628cd1d10a70f4be2185fe5` | 相同 |
| styles.css | 17473 | `666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26` | 相同 |
| manifest.json | 308 | `13f0c241e428cf43019cd77049c670ef34ed36727bf2ff89208e31f0fdc7c939` | 仅 version 改变 |

若只更新下列第 1 项中的四个文件，基线检查会报 `wrong source version`。实际升版应一次调整以下七个文件，保留旧版读写限制及历史版本映射。

1. `manifest.json`、`package.json`、`package-lock.json`（根版本与 packages 空键）同步写入 1.1.0。`versions.json` 追加 1.1.0 对应 1.6.7。最低版本沿用现有声明，本轮未实测最低版本。
2. `docs/BASELINE.json` 更新 runtimeVersion，`scripts/baseline-contract.mjs` 更新预期值，`scripts/baseline_contract_check.mjs` 更新正例并加入 1.0.8 负例。

| 本轮检查 | 结果 |
| --- | --- |
| 原工作树 `npm.cmd run check` | 通过。含 lint、格式、类型、84 个合成检查、发布完整性、安全和基线检查 |
| 兼容、恢复与几何 | `sync_phase5_compat_check.mjs`、`sync_review_loop_probe.mjs --require-progress`、`scope_geometry_probe.mjs` 通过。覆盖连续日志回退和有缺口时的保护 |
| 升版副本 | 两项基线检查、84 个合成检查、发布完整性、安全和公开资料扫描通过。扫描不等于全面保密审计 |
| 发布工具 | `node --test scripts/release/prerelease.test.mjs` 8 项通过。对建议标签依次执行 `prepare`、`candidate --simulate`、`status`。三件资产、校验和和说明一致，模拟来源被拒绝晋级，符合预期 |

这些散列用于后续复核。临时副本的 Python 自动清理在 Windows 上未完成，已另行核对清理。此异常发生在资产与合成检查完成后。本地演练未创建 GitHub 证据，未重新安装设备，未执行云传输。

## 兼容性和回退

- 正式版 1.0.8 已有范围共享和冲突审阅。V2 沿用 `scoped-v1`，改进跨语言定位、隐藏往返和标题变化后的恢复。包含范围与隐藏规则随布局共享，语言、主题和视角留在本机。
- 升级前先处理待办，分别导出并校验恢复备份，保留原设备资料和共享历史，库外另存。暂停自动传输，逐端替换三个文件，保留各自 data.json。核对计数、手调位置、状态和同步预览后再恢复传输。
- **仍需回退 1.0.8 时不要整理私有同步缓存。** [旧版兼容测试](SYNC_V2_PHASE5.md)中连续日志可回放，删除早期事件后旧版会报 `persistence-journal-gap`。遇到缺口停止降级，保留检查点和新工作，先用可读取的版本在隔离环境验证恢复。仅复制共享目录和 data.json 无法还原设备身份与私有日志。
- 此前真机覆盖 Windows 与 iPad 的手动坚果云往返。自动后台传输、写入途中断网、完整私有数据库恢复、iPad 降级和其他移动平台未据此验收。

## 评估时的后续计划

本页保留离线演练的历史结论。实际进度见 [SYNC-V2-RELEASE](../TODO.md#knowledge-map-sync-v2)。

1. **候选冻结前**：检查并纳入本轮源码、测试和必要文档。评估时的本地基线（公开等价提交 `550809a`） 缺少 `src/sync/` 下的 `layout-repair.mjs`、`review-state.mjs`、`scope-geometry.mjs` 等改动。核对未跟踪文件，排除本地和私人材料。确认版本后按七文件清单升版，从干净提交重建并复核散列。
2. **预发布前**：复核说明、授权和远端标签占用。建议用 CI 的 Ubuntu 和 Node.js 22 环境跑一次手动 dry run，检查构建及来源证明。标签推送会触发真实发布。
3. **正式版前**：按[预发布流程](RELEASE_PRERELEASE.md)从 GitHub 回取三件真实资产，与同一提交的 prepare 结果比对，跑 gates、device-install、device-smoke。建议在隔离库复测跨语言拖动与撤销、隐藏期间调整和单次冲突决议。确认产品体验及正式发布授权后再晋级，完成后用 verify-stable 核对正式资产。
