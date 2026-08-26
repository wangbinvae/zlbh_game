# 项目协作规则

- 正式项目事实以代码、测试结果和 `product-context/` 中的正式文档为准。
- 产品讨论进入 `handoffs/from-chatgpt/`，实现完成后的交接进入 `handoffs/from-codex/`。
- 每次完成且已验证、并会影响产品状态的改动后，运行 `npm run context:sync -- --verified-by "<验证证据>"` 更新 `product-context/snapshots/chatgpt/latest.md`。
- 未提供验证证据时，不得更新快照；不使用后台监听器，也不自动上传或发送快照。
