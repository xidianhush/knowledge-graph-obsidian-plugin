# 工作区与开发基线

## 从这里开始

稳定版本为 [1.1.5](../CHANGELOG.md)。在仓库根目录阅读 [TODO](../TODO.md)、[README](../README.md) 和 [AGENTS](../AGENTS.md)。运行以下命令核对当前工作区。首次安装依赖见[开发指南](../DEVELOPMENT.md)。

```sh
git status -sb
git worktree list
npm run workspace:check
```

[基线记录](BASELINE.json)固定一键同步、恢复、发布与 1.1.3 维护起点。检查要求完整历史、非游离分支、同步源码 LF 换行和关键能力。任务分支还需包含本地 main。检查不联网，不能判断远端是否更新。若远端已有新提交，在工作区干净时切回 main 并执行 `git fetch origin` 和 `git merge --ff-only origin/main`。发生分叉时先比较双方改动。

## 一项任务一个分支

1. 从最新 main 创建短期分支，例如 `git switch -c codex/fix-layout main`。有并行工作时可改用 `git worktree add -b codex/fix-layout ../km-fix-layout main`。独立工作树单独安装依赖。保留巡检树的工作现场。
2. 记录复现和预期，补回归测试。按[脚本索引](../scripts/README.md)执行专项和 `npm run check`。区分合成、宿主、用户验收与发布证据。
3. 合并前复核差异和私有文件。完成合并后先检查工作树状态和忽略目录，保全必要资料，再移除对应临时工作树并用 `git branch -d` 清理已合并分支。勿清理其他活动任务。
4. 发布按[发布流程](RELEASE_CI.md)另行授权。补丁修复递增 patch，兼容功能递增 minor，不兼容变化递增 major。保留既有标签，交付仅含 main.js、manifest.json 和 styles.css。

## 历史与恢复

[旧工作区说明](archive/WORKSPACE-through-1.1.3.md)与[旧清单](archive/TODO-through-1.1.3.md)供追溯。本机 2026-12-21 整理记录在忽略目录 `.local/maint-1221/README.md`。可用 `git for-each-ref refs/archive/20261221/` 查看归档分支。需要复查时，从对应引用新建独立工作树，再对照原始快照检查未提交内容。归档引用、stash 和本机资料不会随普通克隆恢复。
