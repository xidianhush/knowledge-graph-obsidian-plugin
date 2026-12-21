# 测试与构建入口

| 目的 | 从仓库根目录运行 | 验证范围 |
| --- | --- | --- |
| 开工 | `npm run workspace:check` | 分支、历史、版本与关键能力 |
| 快速构建 | `npm run build` | 生成 dist |
| 日常回归 | `npm test` | [默认清单](test.mjs)中的构建与合成检查 |
| 合并前 | `npm run check` | 静态检查、默认回归、发布包、输入边界与基线 |
| 同步与交互 | `node scripts/sync_scoped_interaction_check.mjs` | 设置编辑、布局锁、Undo 和恢复 |
| 保存与接收 | `npm run test:sync-disk`、`npm run test:sync-host-disk` | 合成磁盘场景 |
| 设置页面 | `npm run test:sync-settings-browser` | Python、Playwright 与 Chrome，独立合成页面 |
| 发布准备 | `npm run test:release` | 本地校验和负例，不会发布 |

完整命令见 [package.json](../package.json)。Windows 进程中断测试需要可创建硬链接的临时目录。合成脚本不验证真实云传输、iPad 手势或 Obsidian 宿主。

## 维护脚本

- 新增默认回归时，加入 test.mjs 并在独立环境验证。磁盘或设备专项说明依赖和写入范围。
- prepare_*、package_*、历史阶段探针和原生脚本可能写入指定目录或依赖外部设备。先阅读对应报告和入口，勿批量执行。保留相对路径以兼容既有夹具与历史复现。
- 发布脚本位于 release/，按[发布说明](../docs/RELEASE_CI.md)使用。私有报告、截图和配置留在忽略目录。
