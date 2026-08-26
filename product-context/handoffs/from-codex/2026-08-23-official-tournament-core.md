# 2026-08-23 官方赛事核心实现交接

## 本次交付

- 新增服务端 `TournamentService`：内存身份、1–5 人战队、队长准备、观战选择、锁定、随机赛程、轮空、草稿调整/发布、开始、晋级和排行榜。
- 重构 `MatchService`：5 秒准备、按位置实时计分、句末 5 秒修正、120 秒常规赛、平局休息/连续加时、暂停/继续和管理员指定胜者。
- 扩展 WebSocket：个性化赛事状态、角色分流、约 10Hz 比赛快照、预设互动限频/合并、双管理员确认和结果回写。
- 改造比赛页：公开显示真实已输入文字而非目标句；参赛者底部显示私有大题句；观战全局/跟随；管理员控场；目标句、输入框和反馈在固定视口内不再互相遮挡。
- 题句来源改为随机抽取；MySQL profile 启动时缓存启用题句。内置句库及测试保证每句 20–30 字且标点不超过 20%。
- 更新可启动发布物 `outputs/typing-tug-server-v3.jar`。

## 验证证据

- Java 17：`MatchServiceTest` 14 项、`TournamentServiceTest` 5 项，共 19/19 通过。
- 前端：`npm run build`、`check:game-architecture`、`check:arena-layout` 均通过；仅保留既有大 chunk 警告。
- 浏览器：两名管理员、两支一人战队、一名观众完成建队、未准备锁定、准备、发布、5 秒开赛、逐位置计分、句末纠错、暂停冻结、观战互动、双管理员指定胜者、赛程回写和退出比赛页回归。
- 控制台：三种角色业务流程无新错误；ArenaViewport 退出时的生命周期调用已从不存在的 `destroy()` 修正为 `dispose()` 并加静态回归检查。Three.js 旧模型的 `KHR_materials_pbrSpecularGlossiness` 警告仍为既有非阻塞项。

## 未实现边界

- 企业统一认证与稳定用户 ID。
- 赛事/战队/赛程/审计/榜单 MySQL 持久化。
- 多赛事、多对局隔离与断线重连认领。
- 自由对战、PVE、0 人自动判负和故障重赛。
- 500 真实 WebSocket 连接压力测试。

## 回滚

- 源码改动可按本交接涉及文件逐项还原。
- 发布包上一版保存在 `work/release-backups/typing-tug-server-v3-before-20260823.jar`，需要时可复制回 `outputs/typing-tug-server-v3.jar`。
