# dsh-delete-category 删除彻底性审计（v1.0.4）

## 1. 三条永久删除路径与文件系统实测

| 路径 | 实现 | `storage/session_projcache/sessions/<id>.json` | 其他文件系统范围 | 备份 |
|---|---|---|---|---|
| 正常删除 / 深度删除 | `executeScope → executePermanent → removeItems` | `fs.rm(recursive,force)` 真实 unlink（含 `.json.bak.*`），不重命名、不搬移、不索引隐藏 | 日志目录、投影缓存、临时溢出目录、回放/检查点、独占附件、请求图片 variant 缓存、工作区登记；深度另含可证明新建且未改动的工作区产物与成本统计/最近会话/favorites 重写 | 无 |
| 回收删除到期执行 | `cleanExpiredTrash → finalizeTrashEntry` | 到期时回收站 `projcache/<id>.json` 真实 unlink；若原路径被 DSH 重新生成，新文件不在 manifest 中（见残余） | 对 `manifest.moves[].to`（已搬入回收站的原日志/投影/溢出）与 `manifest.normalItems`（附件/派生缓存/统计重写）调用 `removeItems` 真实 unlink，随后删除 manifest 与条目目录 | 无 |
| 回收站内永久移除 | `remove-trash → finalizeTrashEntry` | 同上 | 同上，不恢复文件，直接清理 | 无 |

`finalizeTrashEntry` 复用 `removeItems`，执行的是正常删除逻辑，不重新进入回收流程；确认后磁盘文件被真实移除，回收站条目同步清理。`dismiss-trash` 是单独入口，只把 `manifest.json` 改名为 `dismissed.json`，不触碰磁盘文件。

## 2. 索引层审计

- DSH 的 `@deepseek-ai/dsh-session-query-sqlite` 为派生 FTS 索引，按 `sessionPersistence.list()` 对账；主日志 unlink 后 `persistentDeletes` 执行 `DELETE FROM persisted_docs` 与 `DELETE FROM persisted_sessions`，索引重建不会让旧会话复活。
- 本机 `C:\Users\jingzun11\.dsh` 下未发现持久 SQLite 会话索引文件（仅 fish-home-data / knowledge / memory / spirit 等其他插件数据库）。
- 本插件主动重写：`storages/cost-meter/ledger.json`、`ledger.json.details-cache/recent.json`、`archive_manager_favorites.json`（深度删除）。
- 工作区登记通过 `workspaceRegistry.detachSession` / `unarchiveSession` / `unpinSession` 解除，并广播 `api-session/removed`。

## 3. 缓存 / 副本层审计

- 已处理：`storages/session_projcache/sessions/<id>.json[.bak.*]`、`cache/attachments/request-images/<xx>/<sha256>`（按官方 variant 描述符精确命中）、`attachments/v1/objects|file-objects|files` 中独占附件、临时目录 `dsh-spill-*/session-<sha256(id).slice(0,12)>/`、rewind/checkpoint 目录。
- 对照浏览器 AI 助手 LevelDB 残留：本机 DSH_HOME 下未发现 `chrome.storage.local` / LevelDB 会话历史目录；Electron 渲染进程的本地存储（若宿主启用）不属于 DSH_HOME 会话数据，本插件不直接操作，记为已知残余。
- 其他已知残余：
  - 共享附件与未命中 variant 公式的缩略图按范围保留；
  - 深度删除仅删可证明新建且内容/时间均未改动的工作区产物，其余列跳过；
  - 回收删除到期时若 DSH 在原路径重新生成了投影缓存（如恢复冲突截图所示），到期清理的是回收站内副本；新生成的投影缓存会随宿主下次对账自然消失，如需立即清理可在该会话恢复后执行正常删除；
  - v1.0.4 之前创建的旧回收站条目无 `normalItems`，到期或永久移除仅清理已搬入回收站的文件。

## 4. 同类插件覆盖对照与未处理清单（待用户逐项选择）

参考 `The932/dsh-session-delete`、`Geralt4/dsh-plugin-session-delete`、`hkkz9522/dsh-session-manager`、`xrn1997/dsh-session-delete`：本插件已覆盖父/子会话递归闭包、投影缓存、工作区登记、独占附件、溢出目录、路径穿越与符号链接防护、运行中会话拒绝与回收站。以下为**当前未处理**的方面，请逐项选择是否纳入 1.0.4 或后续版本：

1. **清空回收站 / 批量删除**：目前每条独立「永久移除」，无「一键清空回收站」或全选。是否增加？
2. **删除前备份 / 导出**：1.0.4 明确不创建任何备份；是否仍要提供「删除前最后一次导出机会」（用户主动导出为独立文件，不自动备份）？
3. **删除日志 / 审计记录**：目前无每次删除的时间/范围/结果落盘日志。是否增加本地 `delete-audit.jsonl`？
4. **多窗口 / 多标签同步**：已通过 `api-session/removed` 广播，但未显式通知其他窗口丢弃陈旧缓存或阻止旧窗口写回。是否增加 BroadcastChannel / 本地事件同步？
5. **子会话 / 派生记录级联**：已实现 `parentSession` 递归闭包、附件与派生缓存；SQLite 索引依赖宿主对账。是否要求插件直接清理宿主 SQLite 索引（风险较高）？
6. **删除标记持久化 / 重试清理**：永久删除中途失败会抛错，无「重试清理」队列；回收删除搬迁失败会回滚。是否增加失败标记与重试入口？
7. **SSD / 覆盖写限制提示**：目前未提示普通 unlink 在 SSD 上不等于物理擦除。是否在确认弹窗加入一行说明？

以上 7 项等待用户逐项确认，未确认前不自行纳入。

## 5. v1.0.4 直接释放宿主 live 注册表（对照 @angela_lwh/dsh-archive-purge）

参考 `@angela_lwh/dsh-archive-purge` 的 `releaseLoadedSession` 实测机制，本插件在 1.0.4 直接删除路径中采用：

1. 先 `ctx.parallel('workspace/session-stop', { sessionId })`，再对 `ctx.agents.get(id)` 调 `cancel({ kind: 'disposed' })` 并等待 `whenIdle()`（有界），切断运行中的回合、子代理、所属后台任务与活动调度。
2. 再调用 `ctx.sessions.store.get(id).detach()` 与 `ctx.agents.detachEntered(agentEntry)`，让 `session/disposed`、`agent/disposed` 正常发出并关闭写缓冲；不采用「先归档再删除」。
3. 若极端情况下宿主仍持有会话，把 `{sessionId, mode, at}` 写入 `<DSH_HOME>/dsh-delete-category/pending.json` 待重试队列，不归档、不隐藏；下次启动或打开回收站时自动重试直接删除。
4. 删除后执行卫生清扫：孤儿投影缓存 `<id>.json[.bak.*]`、父会话已不存在的 `origin: subagent` 孤儿子代理目录/投影/溢出/登记。

烟测覆盖 `PASS active-session retry queue`、`PASS live-session direct release`、`PASS live-session release failure retry`。

## 5. 与 `youqu68/dsh-delete-chat` 对照及「删除后会话依旧存在」根因（v1.0.4 修订）

- `youqu68/dsh-delete-chat` 的 `inspectDelete` 首先检查 `ctx.get('sessions')?.get(sessionId) !== undefined`，**只要会话仍在宿主活动注册表就拒绝删除**；它只删除非 live 会话的全部规范日志代（`session[.vN].jsonl[.zstd]`）、清空目录并解除工作区与归档登记。
- 本插件此前 S1 只问 `workspace/session-activity`，**漏掉了「已加载但空闲」的 live 会话**。DSH 的 `sessionQuery.listSessions()` 会把 `ctx.sessions.list()` 的 live 会话与磁盘记录合并，`session/disposed` 还会把 live 写缓冲最终排空到磁盘；因此对 live 会话直接 unlink 会出现「删了磁盘文件但会话仍在列表 / 退出后被写回复活」。
- 修复：`checkActivity` 增加 `ctx.sessions.get(id)` 准入检查，并增加 `sessionPersistence.hasPendingSession(id)` 检查；命中时返回 `SESSION_ACTIVE` 且零副作用，提示先停止并重启 DSH 让会话离开活动注册表后再删除。新增 `inspect` action 可查询指定会话的 live / pending / persisted / location / activity 状态用于核查。
- 对非 live 会话，本插件删除范围比 `youqu68/dsh-delete-chat` 更完整（整目录、投影缓存、附件、溢出、派生统计与工作区产物），且其 `api-session/removed` 广播与宿主 `session/disposed` 通知语义一致。
