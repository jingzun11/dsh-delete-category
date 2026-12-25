# dsh-delete-category

在 DSH 会话右键菜单「归档会话」下方新增「删除会话」二级菜单，提供三种删除方案。

## 菜单

- 深度删除：正常删除范围 + 可证明新建且未改动的工作区产物（D1）+ 可定位的 DSH 派生数据（成本统计、最近会话、billion-context 分片等）。执行前展示完整清单与风险并要求确认。
- 正常删除（N2）：永久删除当前会话及递归子代理会话的日志目录、自身投影缓存、临时溢出目录、回放/检查点、独占附件及请求图片派生缓存；解除工作区登记、置顶与归档；不删共享附件、工作区产物、项目目录或 Git worktree；删后广播 `api-session/removed`。执行前展示清单并要求确认。
- 轻度删除（L3）：把会话日志、投影缓存与临时溢出目录整体搬迁到 `<DSH_HOME>/dsh-delete-category/trash/` 并解除登记；可撤销、可恢复，不永久删除文件；支持左下角回收站入口。

运行中会话（S1）：任一方案均拒绝执行并提示先停止，零副作用。

## 回收站自动清空

侧栏「回收站」右侧 ✨ 按钮打开小浮窗，可设置 1–7 天按移入时间自动清空，或选择「不清除」。设置保存在 `<DSH_HOME>/dsh-delete-category/settings.json`，宿主每分钟检查一次过期条目。

## 安装

从 GitHub Releases 下载 `v1.0.3` 源码包（zip 或 tar.gz）并解压，在解压目录内执行 `npm pack` 得到 `dsh-delete-category-1.0.3.tgz`，再通过 `plugin_manager` 的 `install_bundle` 安装；`cordis.patch.yml` 会自动挂载 Host 插件，Client 部分由 `dsh.client.inject` 装配。也可把本目录直接打包为 `.tgz`（包内根路径为 `package/`）后安装。

## 测试

```bash
node --test test/smoke.mjs
```

烟雾测试覆盖轻度删除→回收站→恢复、正常删除、深度删除与运行中会话拒绝。
