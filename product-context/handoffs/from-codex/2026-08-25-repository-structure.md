# 仓库前后端目录整理

## 结果

- 原 `client/` 已整理为 `frontend/`，包含全部 Vue 3、Three.js、静态资源和前端检查脚本。
- 原 `server/` 已整理为 `backend/`，包含全部 Spring Boot 源码、配置、测试和 Maven 构建文件。
- Maven 静态资源嵌入路径、一键打包、本机启动回退路径、README 和正式架构文档均已切换到新目录。
- Vite 开发服务器新增 `/ws` 到 `ws://localhost:8080` 的 WebSocket 代理，前端可在 5173 端口联调本地后端。
- `.gitignore` 排除依赖、构建产物、本机数据库配置、IDE 文件、缓存、画布、日志、验收材料和发布物；`.gitattributes` 固定批处理与二进制文件规则，减少跨平台行尾冲突。
- Windows 批处理中的终端提示改为 ASCII，避免不同 `cmd.exe` 代码页破坏脚本解析。

## 验证

- `frontend/`：`check:arena-layout`、`check:game-architecture`、Vite production build 均通过。
- `backend/`：Java 17 / Maven 共 31 项测试通过，0 failure、0 error。
- `scripts/package-release.cmd`：从新目录完成 `npm ci`、前端构建、Maven clean/package，生成 `backend/target/typing-tug-server-0.1.0.jar`。
- JAR 内容检查：包含 `BOOT-INF/classes/static/index.html`、6 个静态资源条目和中文字体。
- 运行检查：JAR 使用默认 profile 在 18084 端口启动，页面返回 HTTP 200 且包含 Vue 挂载节点。
- 前端联调检查：Vite 5173 页面返回 HTTP 200，经 `/ws` 代理连接后端 8080 成功完成 WebSocket 握手。
- Git 忽略规则使用临时仓库验证：`frontend/src`、`backend/src`、`product-context` 保留；依赖、`dist`、`target`、本机配置、`canvas`、`outputs` 和 IDE 文件被忽略。

## GitHub 交付边界

- 当前未创建提交、未连接远程仓库、未向外发布。
- 首次上传命令和前后端协作边界见根目录 `README.md`。
