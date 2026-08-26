# 项目协作规则

- 正式项目事实以代码、测试结果和 `product-context/` 中的正式文档为准。
- 产品讨论进入 `handoffs/from-chatgpt/`，实现完成后的交接进入 `handoffs/from-codex/`。
- 每次完成且已验证、并会影响产品状态的改动后，运行 `npm run context:sync -- --verified-by "<验证证据>"` 更新 `product-context/snapshots/chatgpt/latest.md`。
- 未提供验证证据时，不得更新快照；不使用后台监听器，也不自动上传或发送快照。
- 前端页面统一通过 Vue Router 组织：`App.vue` 只保留全局应用外壳、跨页面氛围层、`RouterView` 和全局弹框，不得再用大段条件判断切换首页、赛事、PVP、PVE、挑战或比赛内容。
- 页面专属模板、交互与样式写在对应的 `frontend/src/views/*.vue` 中；通用组件样式写在组件自身的 `.vue` 文件中。禁止新增集中承载页面样式的独立 CSS 文件；仅全局设计变量、基础控件和跨路由常驻氛围样式可保留在 `App.vue`。
