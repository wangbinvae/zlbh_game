# 字力拔河

一个可直接部署的公司内部实时中文打字拔河应用。当前已实现官方赛事和自由对战房：员工可组建 1–5 人战队，管理员生成动态单败赛程并控制比赛，也可创建单挑房或团队房临时约战。

## 仓库目录

- `frontend/`：全部 Vue 3 / Three.js 前端源码、静态资源和前端检查脚本。
- `backend/`：全部 Java 17 / Spring Boot 服务端源码、配置、测试和 Maven 构建文件。
- `product-context/`：项目规则、架构、验收标准和协作交接资料。
- `scripts/`：跨前后端的一键打包与项目上下文同步脚本。
- `启动游戏.cmd`：本机启动已打包版本的入口。

`work/`、`outputs/`、依赖、构建产物、IDE 配置和本机密钥均已通过 `.gitignore` 排除，不会在执行 `git add .` 时进入 GitHub。

## 前后端协作边界

- 前端开发默认只修改 `frontend/`；在该目录内安装依赖、开发和构建，不需要进入后端源码目录。
- 后端开发默认只修改 `backend/`；服务端规则、WebSocket 协议、数据库和测试都在该目录内。
- `product-context/`、`scripts/`、根目录说明文件以及 `backend/pom.xml` 中的前端打包路径属于共享边界，修改时需要双方确认。

目录分离能显著减少前后端同时开发时的文件冲突，但共享协议或同一文件上的并行修改仍需要通过分支和 Pull Request 协调。

## 首次发布到 GitHub

先在 GitHub 创建一个空仓库，再在项目根目录执行：

```bat
git init -b main
git add .
git status
git commit -m "Initial project import"
git remote add origin <你的 GitHub 仓库地址>
git push -u origin main
```

执行 `git status` 时应只看到源码、项目文档和脚本；本地数据库密码、依赖、构建产物、验收截图及日志不会被加入。

## 前端开发

首次拉取代码后：

```bat
cd frontend
npm.cmd ci
npm.cmd run dev
```

开发页面为 `http://localhost:5173`。Vite 会把 `/ws` 自动代理到 `ws://localhost:8080`，因此需要同时启动后端；没有本地 MySQL 时可先打包，再运行不启用数据库 profile 的 `backend\run-server.cmd`。提交前执行：

```bat
cd frontend
npm.cmd run build
```

不要提交 `node_modules/`、`dist/` 或 `.npm-cache/`，这些目录已被忽略。

## 后端开发

在 IDEA 中直接打开 `backend/`，让 IDEA 按其中的 `pom.xml` 导入 Maven 项目。命令行测试：

```bat
cd backend
mvn.cmd -s settings.xml -Dmaven.repo.local=.m2 test
```

不要提交 `target/`、`.m2/`、IDEA 文件或 `application-local.yml`。数据库连接可通过 `TUG_MYSQL_URL`、`TUG_MYSQL_USERNAME`、`TUG_MYSQL_PASSWORD` 环境变量提供。

## 一键打包和部署

开发电脑需已安装 JDK 17、Maven 和 Node.js。脚本只在本次打包进程内使用 `TUG_JAVA_HOME` 指向的 JDK 17，不会修改全局 `JAVA_HOME`、IDEA 默认 SDK 或其他 Java 8 项目。若本机 JDK 17 不在默认路径，请先设置 `TUG_JAVA_HOME`。

```bat
scripts\package-release.cmd
```

成功后只需复制这个文件到服务器：

```text
backend\target\typing-tug-server-0.1.0.jar
```

服务器只需 Java 17 或更高版本，然后运行：

```bat
java -jar typing-tug-server-0.1.0.jar
```

服务器已有 Java 8 也无需替换：为本服务配置独立的 `TUG_JAVA_HOME`，再运行 `backend\run-server.cmd`，它会固定调用该目录中的 Java 17。两个 Java 版本可以并行运行。

## 日常本机启动

打包完成后，直接双击项目根目录的 `启动游戏.cmd`。它会使用独立 JDK 17 启动 JAR，服务已启动时只打开浏览器，并自动访问 `http://localhost:8080`。运行日志位于 `work/runtime/typing-tug-server.log`。

如果 JDK 17 不在默认的 `D:\app-dev\jdk\jdk17.0.12`，请先在 Windows 环境变量中设置 `TUG_JAVA_HOME` 为实际的 JDK 17 安装目录。

浏览器打开 `http://localhost:8080`；局域网其他玩家打开 `http://服务器IP:8080`。不需要部署 Node.js、Vue 或单独的前端服务。

当前本机管理员测试入口为 `http://localhost:8080/?employeeNo=W32299`。默认唯一管理员工号为 `W32299`；后续可通过环境变量 `TUG_ADMIN_EMPLOYEE_NOS` 配置逗号分隔的管理员工号，再接入企业内网身份认证。

## 当前首版范围

- 当前官方赛事、1–5 人战队、队长准备、管理员锁定/发布/开赛与动态单败晋级。
- 管理员创建当前官方赛事；管理员仍可像普通员工一样组队、参赛、观战和创建自由房。
- 自由单挑房、自由团队房、房主移交、双方准备、房主开赛/暂停/继续/关闭，以及不同房间对局隔离。
- 常规赛 120 秒；平局时休息 10 秒并进入 30 秒加时。
- 服务端按字符位置实时计分；错字不阻断，句末 5 秒内可修正免罚，未修正字符各扣 2 分。
- 分差 30 警示，分差 50 立即获胜；绳子坐标为 `clamp(50 - (A分数 - B分数), 0, 100)`。
- 十人公开输入视图、观战跟随、限频预设互动、管理员暂停，以及双管理员确认指定胜者。
- 使用 20–30 字且标点不超过 20% 的审核句库；`mysql` profile 可使用数据库启用题句并保存基础对局成绩。

当前仍不包含企业统一认证、断线会话认领、多官方赛事并行、自由单挑快速匹配、PVE 和赛事数据持久化；服务端重启会重置内存中的赛事、自由房与对局。
