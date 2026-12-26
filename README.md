# dsh-delete-category

在 DSH 会话右键菜单「归档会话」下方新增「删除会话」二级菜单，提供深度删除、正常删除与回收删除三种方案。当前版本：**1.0.4**。

## 菜单

- 深度删除：正常删除范围 + 可证明新建且未改动的工作区产物（D1）+ 可定位的 DSH 派生数据（成本统计、最近会话、billion-context 分片等）。执行前展示完整清单与风险并要求确认。
- 正常删除（N2）：永久删除当前会话及递归子代理会话的日志目录、自身投影缓存、临时溢出目录、回放/检查点、独占附件及请求图片派生缓存；解除工作区登记、置顶与归档；不删共享附件、工作区产物、项目目录或 Git worktree；删后广播 `api-session/removed`。执行前展示清单并要求确认。
- 回收删除（原轻度删除）：把会话日志、投影缓存与临时溢出目录整体搬迁到 `<DSH_HOME>/dsh-delete-category/trash/` 并解除登记；manifest 写入 `createdAt` 与 `expiresAt`，到期后按正常删除逻辑真实 unlink 已搬迁文件与 normalItems，并清理回收站记录；也可在回收站内手动恢复或永久移除。

宿主 live 会话：删除前先 `workspace/session-stop` + `agent.cancel(disposed)` + `whenIdle`，再直接 `sessions.store.get(id).detach()`、`agents.detachEntered(entry)` 释放宿主注册表；不先归档再删除。若仍释放失败，登记到 `<DSH_HOME>/dsh-delete-category/pending.json` 待重试队列，下次启动或打开回收站时自动重试直接删除。删除后自动清理孤儿投影缓存与孤儿子代理。

## 回收站

- 每条显示「移入时间」与「计划删除时间」（来自 manifest 的 `expiresAt`）。
- 小眼睛图标在 session ID 与会话命名之间循环切换，仅改变显示文案。
- 「恢复」遇到目标已存在时提供「覆盖冲突项并恢复」「跳过冲突项并恢复」；红色报错区的小垃圾桶可仅移除列表条目而保留磁盘文件。
- 「永久移除」按正常删除逻辑直接清理。
- 右侧 🌙 图标分别设置深度删除、正常删除、回收删除完成后的再次确认开关；右侧 ✨ 图标设置 1–7 天自动清空或不清除。设置保存在 `<DSH_HOME>/dsh-delete-category/settings.json`，宿主每分钟检查一次到期条目。

## 删除审计

见 [AUDIT.md](./AUDIT.md)：三类删除路径的文件系统、派生索引、缓存/副本清理范围与已知残余。

## 安装

本目录直接打包为 `.tgz`（包内根路径为 `package/`）后通过 `plugin_manager` 的 `install_bundle` 安装；`cordis.patch.yml` 会自动挂载 Host 插件，Client 部分由 `dsh.client.inject` 装配。正常删除与深度删除均不创建任何备份，确认后立即永久删除。

## 测试

```bash
node --test test/smoke.mjs
```

烟雾测试覆盖回收删除→回收站→恢复、到期执行正常删除、恢复冲突、永久移除与仅移除条目、正常删除、深度删除、运行中会话拒绝与无备份断言。
