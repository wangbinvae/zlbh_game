# 开发与快照收尾

完成并验证会影响产品状态的任务后，运行项目的 `context:sync` 命令更新最新快照。没有验证证据时不得覆盖快照。

命令：`npm run context:sync -- --verified-by "<测试、构建或人工验收证据>"`。

该命令仅在本地更新 `product-context/snapshots/chatgpt/latest.md`；不会启动监听器、上传或发送内容。
