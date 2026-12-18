# Sync V2 Phase 6 · PC 与 iPad 隔离联测

2026-12-16 · 隔离真机联测技术通过，待用户验收。候选 ec38126c，设备使用新建本地合成库。传输方式为配对 USB 与 Obsidian Documents。iPad 的界面由用户操作。未接入真实云目录，未使用日常库。旧配置中的 WDA 签名期限已过，本次未通过 WDA 驱动界面。

## 第一轮

- PC 在两个独立 Obsidian 1.15.1 配置中分别运行自然与延迟回读。114 篇、3142 个标题、9 组布局。模拟写出后中断，改名并重启，预览 1 组，确认前零新增。一次确认后追加 1 条修复和 1 条范围记录，重启保持 120 篇、3330 个标题、9 组坐标。操作记录 3 → 5，重开无重复。
- iPad 用户确认新库 KM Phase 6 为空。配对设备和系统版本匹配，目标库唯一、无旧插件。由自然回读样本生成 120 篇合成笔记、1 个引导文件、5 个操作文件和 3 个插件文件。129 项逐个写入及回读一致。未复制 data.json、私有状态、设备身份或插件启用列表。
- 首次接收前，用户确认图谱计数为 120 / 3330。开启布局同步后及划掉应用重开后分别导出状态。两份移动端报告均 ready，接受 5 条记录，范围指纹、9 组接受坐标及视图坐标与 PC 合成历史独立重放一致。首次加载标志从 true 变为 false。原 6 个共享文件字节不变，操作仍为 5 条。状态报告仅用于本地比对。
- 证据留在本机 .local/phase6，PC 轮次为 native-ec38126c-0n0aeirl 与 native-ec38126c-7bsyupo2。两个 iPad 报告的摘要前缀为 ac963ad4807c 和 3f5c3b967fb8。新测试库保留，禁止覆盖重跑。

## iPad 回传与同组冲突

| 阶段 | 操作记录数 | 核对结果 |
| --- | ---: | --- |
| 首次接收及重启 | 5 | 120 篇，3330 个标题，9 组坐标一致 |
| iPad 调整 F0 | 7 | 外层位置先变化、后复原，最终仅 Example 内部一组改变。用户反馈有试拖、误触或撤销，无法据此判断单次拖动的写入次数 |
| PC 独立改同组 | 8 | 从前 5 条出发，在隔离 PC 上旋转该组，再合入 iPad 两条。两端修改没有彼此覆盖 |
| iPad 选择保留本机布局 | 9 | 新增 1 条范围与布局决议，两条分支末端都是它的直接父记录，之前 8 条原样保留 |
| iPad 与 PC 重启 | 9 | 视图与已接受布局相同，9 组均与选中的 iPad 布局一致，冲突解除，无重复追加 |

- 用户操作 iPad，确认冲突红字、3 个各基于 120 篇的方案和可辨别的 F0 位置。确认一次后状态转绿，重启后 F0 仍靠上。第 3、4、5 份状态分别对应编辑后、确认后和重启后。逐份与相应历史的独立重放结果对照。系统只转送经过核对的合成记录，没有为本次界面操作重签 WDA。
- PC 原生验证各用独立配置。回传及冷启动为 native-ec38126c-dx6o1qtg，同组并发及重启为 native-ec38126c-4yedak7l。实际收到并发记录后，审阅含 3 个选项，包含两端的完整方案。暂不选择并重启仍需审阅。决议回放为 native-ec38126c-un1p_cis 与 native-ec38126c-70d78dgf。后者还验证整理按钮在导出合成恢复包前不可用，导出后弹窗可见正式版 1.0.8 回退风险。点击取消，未执行整理。
- 记录数不含单独的引导文件。传输使用受控 USB 文件交换，覆盖双方真实插件启动、各自离线改动、先收到分支后收到决议、手动选择及冷启动。没有验证真实云服务的到达时间、后台交付、乱序重试或长期并发。未在 iPad 执行整理或降级。用户体验验收与日常库升级另行决定。

## 复跑入口

```powershell
python scripts/sync_repair_native_check.py --phase6 --natural
python scripts/sync_repair_native_check.py --phase6
node scripts/ipad/phase6-check.mjs <本次生成的自然回读轮次名>
```

上述 PC 脚本仅创建独立实例，第三条使用内存适配器验证安装边界。设备端调用 scripts/ipad/phase6.mjs 的 prepare 前须另行确认专用新空库、目标设备和本轮内容摘要。首轮不启用云服务，也不自动开启插件。已存在的库内容和不完整写入均原样保留。

已有本机合成证据可用以下命令重复检查。每次 PC 回放创建新库，原测试库不变。两个交换文件保留在忽略目录，不加入交付包。

```powershell
node scripts/ipad/phase6-replay.mjs native-ec38126c-0n0aeirl exchange-9d7c532493a48b44.json exchange-c5cb4bf4a9a6821e.json
python scripts/sync_repair_native_check.py --phase6 --exchange exchange-9d7c532493a48b44.json
python scripts/sync_repair_native_check.py --phase6 --exchange exchange-9d7c532493a48b44.json --conflict
python scripts/sync_repair_native_check.py --phase6 --exchange exchange-c5cb4bf4a9a6821e.json
```

第一条从两份交换文件复核记录摘要、原始记录留存、父子依赖、整组坐标与范围。其余三条依次验证 PC 接收、同组冲突以及用户决议。重新运行并发场景会产生新的测试记录 ID，回放原决议使用原配套的两条分支。
