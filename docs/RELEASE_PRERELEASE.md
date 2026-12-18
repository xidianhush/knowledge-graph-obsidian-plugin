# 预发布彩排（prerelease）与 promote

本页记录 1.0.8 之后的预发布流水线：tag 先发 GitHub prerelease，本地脚本下载该次真实资产 → 装到 iPad 合成库 → 跑同一套回归 → 全部为绿后，才推送稳定 tag 由现有 Release 工作流发布正式版。正式发布仍需用户单独授权；本流水线默认只做彩排（不 tag、不 push、不发布）。

本次 1.1.0 经用户确认，采用人工真机安装与重启、USB 文件回读、11 份报告和 PC 复核作为设备阶段证据，未使用自动化 WDA 步骤。详见[验收记录](RELEASE_1.1.0_RESULT.md)。以下命令描述自动化路径。

## Tag 形态

| tag | CI 行为 |
| --- | --- |
| `X.Y.Z` | 现有正式发布：构建、校验、发布正式 Release |
| `X.Y.Z-pre.N` | 构建、校验，创建 **prerelease** Release（仅三资产，标注 canary） |

两种 tag 都要求 `manifest.json` 与 `package.json` 版本均为 `X.Y.Z`（tag 的 base），并存在 `docs/RELEASE_NOTES_X.Y.Z.md`。已有 Release 一律拒绝覆盖；`X.Y.Z-pre.N` 不会被升级为正式版，正式版永远由稳定 tag `X.Y.Z` 触发。

## 可复跑命令

```powershell
# 1. 构建 + 干净打包（只产生 main.js/manifest.json/styles.css），记录候选哈希
node scripts/release/prerelease.mjs prepare --tag 1.0.9-pre.1

# 2. 取回 CI 已发布 prerelease 的三资产（或本地模拟，模拟资产不能 promote）
node scripts/release/prerelease.mjs candidate --tag 1.0.9-pre.1
node scripts/release/prerelease.mjs candidate --tag 1.0.9-pre.1 --simulate

# 3. 同一套仓库回归；--browser 额外跑横栏/结构提示的真实 Chrome DOM 检查
node scripts/release/prerelease.mjs gates --tag 1.0.9-pre.1
node scripts/release/prerelease.mjs gates --tag 1.0.9-pre.1 --browser

# 4/5. iPad 合成库安装（fresh 控制库）与既有控制 smoke
node scripts/release/prerelease.mjs device-install --tag 1.0.9-pre.1
node scripts/release/prerelease.mjs device-smoke --tag 1.0.9-pre.1

# 6. 状态与 promote（默认 dry-run；只有 --push --yes 才会真正推送稳定 tag）
node scripts/release/prerelease.mjs status --tag 1.0.9-pre.1
node scripts/release/prerelease.mjs promote --tag 1.0.9-pre.1

# 7. CI 发布稳定版后，逐字节核对正式资产与彩排资产一致
node scripts/release/prerelease.mjs verify-stable --tag 1.0.9-pre.1 --version 1.0.9
```

证据写入 `.local/release-pipeline/<tag>/evidence.json`（git 忽略）。`promote` 的门槛是：五个阶段全部 `passed`、候选资产必须来自 GitHub prerelease 下载（`mode: github`）、下载字节与 prepare 记录的哈希/大小完全一致、且该证据未被 promote 过。任一不满足即拒绝。

## promote 做了什么

1. 确认 `git rev-parse X.Y.Z` 尚不存在、GitHub 上也没有同名稳定 Release；
2. 在彩排验证过的 commit 上创建 annotated tag `X.Y.Z` 并推送；
3. 由 `.github/workflows/release.yml` 按既有流程重新构建并发布正式 Release（不做资产搬运，字节由 CI 重新生成）；
4. 用 `verify-stable` 下载正式资产并与彩排资产比对，必须逐字节一致。

即“promote 只推稳定 tag”，不覆盖、不改写已发布的 prerelease。

## 边界

- 不做 force push、不删除 prerelease、不改版本号。
- `prepare` 只读取 `dist/` 与 `docs/RELEASE_NOTES_<base>.md`，输出到 `.local/release-pipeline/`；不会写 `data.json`、日常库或共享日志。
- 设备阶段只操作专用合成库（`KM Automation` 或新建的 `KM Automation Fresh`），沿用 `scripts/ipad/README.md` 的前置条件；全新合成库首次安装后打开 Obsidian 会出现一次性 “Do you trust the author of this vault?” 对话框，需人工回答一次（回答后重跑无需人工）；真实设备安装/更新仍需 WDA 与 USB 授权。
- 下列历史彩排记录只适用于各自标签，不能用于后续版本的发布授权。

## 彩排记录（2026-12-12，tag `1.0.8-pre.1`）

- 五阶段状态文件：`.local/release-pipeline/1.0.8-pre.1/evidence.json`。
- prepare：主程序 `f69c25f38e7040ba62012eccb25f225f69453756546bac84b8fc71c6057513b7`（1,060,507 B），manifest `b715f736…`，styles `666c7d2a…`；gates：`npm run check` 通过。
- candidate：`--simulate`（本地打包目录），不是 GitHub prerelease 下载，因此 `promotionGate` 按设计拒绝 promote（唯一 problem：`candidate assets were not fetched from the GitHub prerelease`）。
- device-install：新的专用合成库 `KM Automation Fresh` 首次安装通过（AFC 读回三文件哈希一致；插件保持未启用、未写 community-plugins/同步授权）。
- device-smoke：同一控制库通过（3 轮 marker 打开/滑动/重开验证）。
- 结论：除「真实 GitHub prerelease 下载」外，tag→资产→安装→回归→promote（拒绝/推送计划）的脚本链已在真机彩排；真实 GitHub 段需要用户授权 push 后才能执行。
