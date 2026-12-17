# Knowledge Map Sync V2 · Phase 1

2026-12-14 · 基线 6058320 · 运行版本 1.0.8

## 状态与所有权

| 事实 | 负责模块 | 有效证据 | 不可推断 |
| --- | --- | --- | --- |
| 设置页仍有编辑 | settings.js、obsidian-unified-entry.js | 当前页面草稿及存活检查 | 关闭后可恢复 |
| 布局草稿已在本机保存 | settings-coordinator-prototype.mjs、persistence-prototype.mjs | 设备私有日志中的 layoutDraft 及其 baseFingerprint | 范围规则也已保存 |
| 待处理操作已有身份 | scoped-session.mjs 的 stageRecord | pending.id、原提案、原接收指纹 | 共享写入是否完成 |
| 共享文件可核验 | scoped-transport.mjs 的 scan | 同 ID 同内容、已接受引用的哈希及扫描阻塞项 | 本机已接受、另一设备已收到 |
| 本机接受共享版本 | scoped-session.mjs 的 accept | 经复查的历史与图谱版本、持久化 accepted 和发布凭据 | 当前视图已绘制 |
| 布局可在当前图谱应用 | layout-prototype.mjs、layout-state.js | 对当前模型的完整恢复及身份检查 | 允许静默丢弃不兼容组 |
| 实际生效的范围 | scoped-runtime.mjs 的 getLocalDocument | 本地范围草稿或已接受范围叠加到本地设置 | 单独查看 data.json 即可确定 |

## 当前失效路径

写共享记录和确认接受之间允许中断。重开后，scoped-host-bridge.saveSettings 在保存新范围前发现待处理布局，返回需要审阅。确认触发 publishDraft，整份旧快照无法直接应用时返回 graph-incompatible。原待处理记录保持不变，再次保存进入同一流程。此前的审阅令牌只表达用户对所见提案的确认，不应授权另一份经过重排的提案。

## 只读决策原型

src/sync/review-state.mjs 的 observeLayoutReview 接收已验证的范围状态、扫描结果及当前模型探测结果。它不读写设备或网络，不接受共享记录，不清除草稿，不替代审阅令牌、重放、并发和写入前复查。它只处理普通用户待处理布局。未知输入、受损历史、同 ID 异内容及其他分支先调查。已写出且可用进入接受核验，尚未写出且可用进入发布审阅，不兼容则检查关联组。原型未接入运行包。

> 本文记录 Phase 1 时的旧行为。当前分支已接入[Phase 2](SYNC_V2_PHASE2.md)，专项改为验证草稿恢复与撤销。

## 可重复实验

先运行 npm run build，再运行 node scripts/sync_review_loop_probe.mjs。对照与故障用例均有 9 个保存组，写共享文件后立即中断，随后修改一处标题。对照可完成范围保存。故障组在两次确认后仍有同一个待处理 ID，未重复写出，冷重开后布局草稿仍存在。旧实现的失败特征和 V2 的只读建议分别断言。

以 node scripts/sync_review_loop_probe.mjs --require-progress 单独检查用户目标。旧流程应失败。接入新流程时应将旧行为的特征断言替换为明确的成功或可执行恢复动作断言，保留重复写入、草稿丢失、坐标和身份检查。坐标集合相同不足以证明节点对应关系正确。

## 下一步

Phase 2 先为设置范围引入可恢复的本地意图，显式区分本地已存、共享状态和图谱应用状态。旧布局未解时仍可保存范围草稿，重开能恢复，不能冒充共享成功。共享已写出时校验已有记录，原操作不重复发送。同伴写入、预览过期或本地更新需要重新判定。Phase 3 再验证关联组身份、坐标以及整图约束。现阶段不迁移旧数据或更改共享格式。
