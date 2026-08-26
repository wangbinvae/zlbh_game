# 工程架构

## 运行单元

- `frontend/`：Vue 3 单页界面，也是前端协作者的默认改动边界。`App.vue` 承担平台首页、当前官方赛事大厅、自由对战大厅/房间、战队/赛程操作、比赛与观战页面；`ArenaViewport` 通过游戏层 `ArenaEngine` 驱动共享 Three.js 世界。
- `backend/`：Java 17 / Spring Boot 3.5 服务，也是后端改动边界。`TournamentService` 是当前官方赛事、战队、赛程和权限状态源；`FreeRoomService` 管理自由房、双方席位、准备与房主生命周期；`MatchRegistry` 按比赛键隔离多个 `MatchService`；`MatchSocketHandler` 负责 `/ws` 协议、会话路由、私有/公开消息分流和广播合并。
- `SentenceProvider` 抽象题句来源。默认使用内置审核句库；`mysql` profile 下由 `MySqlMatchArchive` 启动时把启用题句载入内存并随机抽取，同时保存对局和成绩。
- `frontend/dist/` 会嵌入 Spring Boot JAR。根目录 `启动游戏.cmd` 优先启动 `outputs/typing-tug-server-v3.jar`，没有发布包时回退到 `backend/target/` 的当前构建产物。

## 服务端权威边界

- 客户端只发送身份、赛事操作、递增输入序号和完整输入框状态；战队归属、赛程、准备、计分、倒计时、绳结和胜负全部由服务端裁定。
- `player:sentence` 仅发给对应参赛者；`match:state` 公开十名选手的 `typedText`、`positionStates`、进度和得分，不含目标句。
- 输入按“句子版本 + 字符位置首次正确状态”记账。错位不会阻断后续位置，到句尾才启动 5 秒修正时限；重复或过期序号不会重复得分。
- 普通输入先立即返回本人 `player:input-result`，公共状态通过约 10Hz 脏状态合并广播。观战互动个人限频 3 秒，同类事件按 500ms 合并，避免抢占比赛状态通道。
- 暂停保存原阶段和剩余时间；继续时平移比赛截止时间及所有未结束纠错时限。高风险指定胜者由两个不同管理员会话共同确认。

## 当前状态模型

```text
TournamentService（单个当前官方赛事，内存）
├─ Participant / Team
├─ Round / BracketMatch
├─ 管理员白名单与操作日志
└─ activeBracketMatchId ─┐
                        ├─ MatchRegistry（matchKey → MatchService）
FreeRoomService         │  ├─ 官方赛事对局
├─ Room / A队 / B队     │  └─ 多个自由房对局
├─ 房主移交与准备状态    │     ├─ PREPARING / REGULAR / PAUSED / REST / OVERTIME / ENDED
└─ activeMatchKey ──────┘     ├─ Player 私有题句与按位置记账
                              └─ 服务端权威比分、绳结和结算
```

## 后续演进边界

- 将当前单官方赛事容器改为 `eventId → TournamentAggregate` 映射或仓储；对局已经通过 `MatchRegistry` 按比赛键隔离，后续替换为持久化 `matchId` 仓储，不在客户端复制规则状态机。
- 企业认证完成后用稳定用户 ID 取代 WebSocket session ID 作为成员与重连主键；session 只代表一次在线连接。
- 把赛事、战队、赛程、审计、题句元数据和成绩写入 MySQL。多实例部署时再以 Redis/消息总线承接路由和热点状态。
- 500 观众上线前执行连接、输入突发、互动突发和断线重连压测；公共广播继续保持固定频率快照，不能恢复逐按键全量广播。
