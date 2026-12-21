> Sync V2 的 `1.1.0-pre.N` 预发布包与 `1.1.0` 正式包都使用 `1.1.0` 清单。请按 GitHub Release 标签核对三个文件的 SHA-256，避免混装。早期内测包仍标作 `1.0.8`。换版前先了解[回退条件](SYNC_V2_READINESS.md)。

# 安装、升级、卸载与已知限制

本文面向**使用者**，说明如何把插件装进一个 Obsidian 库、升级、回退与卸载，以及当前版本的已知限制。开发与回归说明见 [DEVELOPMENT.md](../DEVELOPMENT.md)，当前进度与验收记录见 [TODO.md](../TODO.md)。

## 1. 版本与兼容

| 项 | 当前值 |
| --- | --- |
| 当前正式版 | [下载 1.1.0](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases/tag/1.1.0) · [升级说明](RELEASE_NOTES_1.1.0.md) · [文件摘要和验收结果](RELEASE_1.1.0_RESULT.md) |
| 上一正式版基线 | [1.0.8](RELEASE_NOTES_1.0.8.md)，修复未发布结构更新的恢复流程 |
| 最低 Obsidian 版本 | 1.6.7（`minAppVersion`） |
| 0.0.15历史验证环境 | 本版已有 Windows Obsidian 1.15.0 技术证据；iPad Pro 2022 / iPadOS 26.5.2 / Obsidian 1.15.0 (396) 由用户手动验收。历史桌面 1.6.7 / 1.14.5 结果不能当成本轮复测。最终候选技术核验见 [发布准备](RELEASE_PREP_0.0.15.md) |
| 近期候选短验 | Windows Obsidian 1.15.1；iPad 用户回报 iPadOS 26.5.2 / Obsidian 1.15.1（404）/ Nutstore Sync 1.6.2。限定重开、保存及跨端自动跟随结果见[短验记录](G4_NATIVE_SMOKE_RESULT_2026-11-27.md)，不代表原生大历史性能或所有平台通过 |
| 平台声明 | `isDesktopOnly: false`；支持范围为桌面 + iPadOS。该布尔值也允许其他移动端安装，不代表 Android/iPhone 已适配或验证。Android 单独排期；iPhone 未验证；最低 iPadOS 与客观移动帧率/内存界限未确立 |
| 安装来源 | 请核对[Release 页面](https://github.com/xidianhush/knowledge-graph-obsidian-plugin/releases)的tag与manifest版本，安装同一版本的三个运行文件。低于1.0.0的旧发布包未包含本页的一键流程；候选验证使用对应源码构建或明确交付的候选包；保留本库 data.json 与 App 私有状态，不复制其他设备的身份或账本。历史发布记录见 [0.0.16](RELEASE_PREP_0.0.16.md) / [0.0.17](RELEASE_PREP_0.0.17.md) |

## 0.0.16 同步与恢复

0.0.16加入Windows ↔ iPadOS布局同步，已验证传输为坚果云。同步加入、私有身份/日志、完整备份与旧版兼容导出见[同步指南](SYNC_GUIDE.md)。下方历史迁移说明保留；同步状态不能只备份data.json。Android 单独排期，iPhone 未验证。

1.0.0一键同步（基于2026-11-24核心流程用户真机验收）：首次使用只需点一次「开启布局同步」，插件自动准备默认共享布局（固定默认命名空间 + `Knowledge Map Sync/bootstrap-v1` 不可变初始化记录，使空布局可发现）、连接并接收后续布局，移除“先手动移动一个圆才能同步”的旧准备要求；两台设备的图谱须包含相同笔记：本页所述插件设置中的“包含范围”“排除范围”和“排除笔记”应保持一致；笔记和 Knowledge Map Sync 文件夹由同步工具传输。已有不同布局或冲突仍展示预览由用户决定，关闭期间草稿仍需审阅。升级不更换已加入连接的 ID、不重新导入、不改变原启用状态。计划与设计见 [SYNC-UX 实施计划](SYNC_UX_EASY_SETUP_PLAN.md)、[SYNC-UX 设计说明](SYNC_UX_EASY_SETUP_DESIGN.md)。

## 2. 手动安装（新建独立库推荐先这样试）

插件需要以下**三个运行文件**，缺一不可：

- `main.js`
- `manifest.json`
- `styles.css`

步骤：

1. 关闭 Obsidian（或准备在安装后重启）。
2. 在目标库中创建目录 `.obsidian/plugins/knowledge-graph-smoke/`。
3. 把三个文件复制进去。**不要**复制 `dist/` 整个目录，也不要复制本地快照 `smoke-payload.json`、证据或测试配置。
4. 打开 Obsidian → 设置 → 第三方插件（Community plugins）。若列表未刷新，先关闭再打开设置，仍未出现则重启 Obsidian。
5. 找到 **Knowledge Map** 并启用。（插件内部 id 仍为 `knowledge-graph-smoke`，为兼容既有数据和命令未改名。）

> **首次在新库安装时可能先出现“你是否信任这个仓库的作者？”对话框**（Obsidian 的库级安全提示）。选择 **信任仓库作者并启用插件**，否则库会以安全模式打开、插件不会加载。这是 Obsidian 对“库内已带插件”的库的一次性确认，与本插件无关；同一库确认过后不再出现。
6. 命令面板执行 **从当前库构建知识图谱**，或用侧边栏图标打开图谱视图。

## 3. 升级

1. 先备份整个插件目录。已加入同步时，另导出完整恢复备份并复制到库外，保留原App私有状态；仅data.json不足以恢复同步身份和历史。
2. 确认没有待发布工作、未应用草稿或未决冲突。需要保留回到正式版 1.0.8 的能力时，请勿整理私有同步缓存。旧版可能无法读取缺少早期事件的日志。
3. 完全退出 Obsidian，用已核验的 `main.js`、`manifest.json`、`styles.css` 替换旧文件，**保留 `data.json`**。重开后先核对范围、布局和同步状态。
4. 首次打开图谱时，旧格式（schema1/schema2）布局数据会自动迁移为 schema3。正常提示为“布局已保存；已局部适配结构变化，撤销记录已清空”。若迁移失败，插件会保留原数据并提示布局调整暂不可用。
5. 迁移后布局记录体积通常明显减小（同一笔记的多个分组共享一份身份信息），不影响已有布局。
6. 0.0.11 → 0.0.12 仅涉及 manifest 名称/平台声明与版本号变化，`main.js` 与布局数据格式不变，升级后无需迁移，保留 `data.json` 即可。
7. 0.0.12 → 0.0.13 只改界面（顶栏重建按钮、构建完成提示 2 秒消失、布局工具横带），布局数据仍为 schema3，升级无需迁移，保留 `data.json` 即可。
8. 0.0.13 候选期间修复了「删除标题后整篇笔记标题重排」与布局编辑提示文案；重新安装只需再次替换 `main.js`/`manifest.json`/`styles.css` 三文件，`data.json` 保留，无需迁移。
9. 0.0.13 → 0.0.14 只改界面与发布方式：界面中英双语、布局工具条不再依赖 CSS `:has()`、图例收起状态改存 `data.json` 的 `ui` 字段（首次加载会把旧 `localStorage` 值迁移过去）。布局数据仍为 schema3，`data.json` 直接沿用，无需迁移。
10. **语言设置**：0.0.14 新增「设置 → 第三方插件 → Knowledge Map → 语言」，可选「跟随应用 / 中文 / English」。默认跟随 Obsidian 语言，非中文环境显示英文。切换后已打开的图谱与设置页立即刷新；命令面板、ribbon 悬停提示与标签页标题在重载插件后更新（保存时会提示）。
11. **0.0.14 → 0.0.15**：新增 iPad 触屏导航、预览、单元素布局调整及 Worker 失败分块降级，修复桌面/iPad 缩放可见性和底部连线裁剪。ID 与 schema3 保持；升级仅替换三运行文件，保留本库 `data.json`，不要用其他设备或测试包的配置覆盖它。首次尝试建议使用独立测试库。iPad 手动安装可通过文件 App 或已配置的 Obsidian Sync 传入三运行文件，完成后重启 Obsidian 并启用插件。

12. **0.0.15 → 0.0.16**：仅替换三运行文件、保留本库data.json。首次同步需明确选择逻辑库并审阅加入；不复制其他设备的私有日志或身份。正常启用后的兼容保存会排队发布，关闭期间草稿仍需明确审阅。

### 回退

- **从0.0.16回退0.0.15**：先关闭布局同步、导出完整恢复备份，并在兼容入口明确选择已接受布局或已保存草稿，审阅后导出；库外保全后退出，仅安装正式0.0.15三件及所选兼容data.json。返回0.0.16只换三运行文件，保留旧版新工作data并另存副本；旧版工作不会自动合入或发布。见[同步指南](SYNC_GUIDE.md)。
- 其他历史版本回退时请**同时**恢复旧版 `data.json`（回退到 0.0.10 及更早版本时尤其重要）。
- 旧版插件读到 schema3 数据会提示“布局数据版本不受支持，调整已禁用；原数据保留”，不会损坏数据，但布局调整不可用；恢复旧版 `data.json` 即可正常使用。
- 回退前建议复制整个 `.obsidian/plugins/knowledge-graph-smoke/` 目录。

## 4. 卸载

1. 先备份整个插件目录；已加入同步时另导出完整恢复备份并复制到库外。
2. 设置 → 第三方插件 → 禁用本插件。
3. 删除 `.obsidian/plugins/knowledge-graph-smoke/` 目录。

卸载/删除插件目录会丢失其中data.json；App私有存储的生命周期另受宿主管理。重装不等于原同步身份恢复，不能只靠共享文件重建私有账本。卸载前保全完整备份；笔记本身不受影响。

## 5. 数据与隐私

- 仅**读取**库内 Markdown 文件用于建图，**不修改笔记**。
- 未加入同步时本机布局和设置使用插件data.json。加入后另有设备私有身份/日志及共享布局目录；布局记录包含相对路径、标题结构与坐标，不含笔记正文。恢复/兼容包还可能包含配置及未知字段，应私有保管；摘要不是加密或来源认证。
- 0.0.14 起，插件持久化的界面状态只有「图例是否收起」一项，存在同一 `data.json` 的顶层 `ui` 对象（值形如 `{"kg.legendCollapsed":"0"}`）；旧版写在 `localStorage` 里的值会在首次加载时迁移一次，之后不再读写 `localStorage`。搜索词、选中节点、层级、面板开关都不持久化。
- 笔记节点在悬停/预览时会显示正文摘要（最多 220 字符），这是既有交互的一部分；该摘要只在内存渲染，不写入 `data.json`、不写入日志或状态消息。
- 插件不发送网络请求、不上传笔记内容、不采集遥测。

## 6. 已知限制

- 单组同级节点超过 128 个，或受影响节点超过修复预算（5000）时，该组回退为自动布局，不能手动调整。
- 图谱画布固定深色，不跟随 Obsidian 浅色主题；宿主界面变浅时画布仍为深色（DEC-001，已决定维持）。
- 撤销最多 50 步，且仅当前会话有效；结构重建、文件改名等会使撤销历史清空。
- 卸载插件会删除布局数据（见第 4 节）。
- 部分第三方插件弹窗（例如文件改名后的“更新链接”确认、Excalidraw 首次欢迎页）会暂时盖住图谱并拦截鼠标输入，处理完弹窗即可恢复。
- 稳定性调查 FB-006 已定因：早期原生自动化对 Obsidian 渲染页执行整页 reload 会触发宿主层告警（插件被禁用时同样出现），属测试驱动产物，不是插件缺陷；正常使用不会触发。详见 [DESKTOP_STABILITY_RESULT.md](archive/1.0.0/results/DESKTOP_STABILITY_RESULT.md)。
- 0.0.15 加入 iPadOS；旧版 0.0.14 仅桌面。iPhone 未验证，Android 单独排期。iPad 取消构建、强制 Worker 失败、5000 节点冷启动、128 兄弟保存延迟及客观帧率/内存峰值尚无完整真机证据；桌面模拟与 Node 故障测试不能替代这些结果。
- 触屏：单指平移、双指捏合、双击聚焦/双击空白重置；长按笔记或标题，或选中后点「预览」。点 ✥「调整布局」后可拖动单个元素、松手保存，再点 ✥ 结束；支持撤销/重做，触屏整组拖动与选父级后置。
- 开发用的快照冒烟命令依赖本地 `smoke-payload.json`；正式交付包只含三个运行文件，不含该快照。
- 兼容性矩阵覆盖 Obsidian 1.14.5 桌面版、单显示器、核心插件与 6 个常见社区插件（Dataview、Templater、Obsidian Git、Style Settings、Omnisearch、Excalidraw），未做 WCAG/无障碍测量；详见 [COMPAT_MATRIX_RESULT.md](archive/COMPAT_MATRIX_RESULT.md)。

## 7. 生成交付包（维护者）

```bash
node scripts/build.mjs     # 生成 dist/
node scripts/package.mjs   # 白名单三文件 + SHA256SUMS -> .local/release/<version>/
```

`scripts/package.mjs` 会校验 `manifest.json` 与 `package.json` 版本一致、拒绝把 `smoke-payload.json` / `data.json` 打进包，并输出 `main.js` 的字节数与 SHA-256。0.0.14 起发布由 [.github/workflows/release.yml](../.github/workflows/release.yml) 在 tag push 时自动完成（构建 → 三资产 → SHA256SUMS 进正文 → attestations → `gh release create`），本地复刻与验证方法见 [RELEASE_CI.md](RELEASE_CI.md)。

## 8. 反馈模板

```
版本：插件版本 / Obsidian 版本 / 操作系统与设备型号
场景：
操作步骤：
实际表现：
期望表现：
是否可重复（次数/条件）：
```
