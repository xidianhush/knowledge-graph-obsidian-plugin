# Knowledge Map 1.1.0 · Sync V2 发布记录

2026-12-17 · [GitHub 正式版](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.1.0) · [预发布](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.1.0-pre.1) · [升级说明](RELEASE_NOTES_1.1.0.md)

## 发布与复核

两个标签均指向 [bb44977](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/commit/bb44977b4dd9ae7db20526f5c1a9cc91d07dba0b)。从干净提交导出后重建，三个文件与[离线演练](RELEASE_PREP_1.1.0.md)的预期相同。[预发布构建](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/50058109555)和[分支检查](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/50058109300)通过。预发布下载中断后从同一 Release 补齐，核对了 GitHub 摘要及本地冻结产物。验收使用回取的三个文件。

用户完成手动真机体验验收并授权正式发布。[正式构建](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/actions/runs/50068459632)重新构建三个文件，生成构建来源证明。`verify-stable` 通过，下载的正式资产与预发布资产逐字节一致。

| 安装文件 | 字节 | SHA-256 |
| --- | ---: | --- |
| main.js | 1141713 | `a57c02793d5e260673040cbdfe930a2798a718c52628cd1d10a70f4be2185fe5` |
| manifest.json | 308 | `13f0c241e428cf43019cd77049c670ef34ed36727bf2ff89208e31f0fdc7c939` |
| styles.css | 17473 | `666c7d2a09e3af3ffd53410ced2570bec476fbb092f28f593c8a46e80df17d26` |

## 隔离库精简回归

| 检查 | 证据 |
| --- | --- |
| 安装与重启 | Windows 独立 Obsidian 配置与 iPad 专用合成库。iPad 旧运行文件先备份，安装后三件逐项回读。两端首次接收及重开均为 8 篇、24 个标题 |
| 跨语言布局与撤销 | 同组四个圆在简中、英文下排序不同。拖动后 PC 按节点标识核对实际位置。一次撤销精确恢复原组，英文环境重开后仍一致。后续英文顺序的记录由简中 PC 正确接收 |
| 隐藏期间手调保护 | 隐藏一篇后为 7 篇、21 个标题。首次移动主要改变径向距离，补测沿圆周移动约 68°。恢复 8 篇后目标圆归一化坐标保持不变，整组在两端一致 |
| 冲突处理 | 双端从同一历史独立修改同一组。PC 审阅核实两种布局。iPad 由用户确认一次，追加一条引用两个父记录的决议。双端重启保留所选方案，12 个共享文件含引导文件和 11 条操作，仅一个历史末端 |
| 旧数据与安全 | 84 项合成检查、8 项发布工具测试、三版本兼容回放及安全检查通过。连续日志回退及检查点缺口保护见[兼容报告](SYNC_V2_PHASE5.md) |

本轮 iPad 由用户操作，USB 仅在指定测试库传递合成数据并回读。11 份导出报告与独立历史回放、PC 实际视图共同核对。原 WDA 签名记录不足以支持自动化，因此经用户确认，安装与冒烟验证采用人工真机证据，未运行 WDA 自动流程。原始报告、设备配置和备份保留在本机，不随交付分发。

本轮未更改日常库，也未重测真实云传输。此前[日常库验收](SYNC_V2_DAILY_ACCEPTANCE.md)所用的内测版与正式版的代码和样式相同，清单版本不同。保留降级能力时请勿整理私有同步缓存。发布仅使用当前分支和两个标签，未合并默认分支。后续工作范围见 [TODO](../TODO.md#knowledge-map-sync-v2)。

## 反馈与后续

发布后首轮查看了 GitHub Issues，未发现 2026-12-17 当日更新的反馈。此结论仅覆盖检查时点。后续请通过 [Issues](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/issues) 反馈复现步骤、设备及版本，勿上传私人笔记、完整诊断或备份。
