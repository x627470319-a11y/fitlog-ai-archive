# Fitlog 接手记录

核验日期：2026-09-13。此文档基于本轮文件检查，不依赖旧对话已完成交接的假设。

## 位置与版本边界

- 源码目录：`/Users/macmini/Documents/New project/fitlog-ai`。
- 原会话目录 `/Users/macmini/Documents/ChatGPT/健身程序` 只有空 Git 仓库，并非源码目录。
- 接手时源码由父目录 `/Users/macmini/Documents/New project` 的 Git 仓库覆盖；父仓库在 main，尚无提交，Fitlog 全部未跟踪。
- 已建立独立仓库，保留父仓库，不移动或删除原文件，不连接远端。初始检查点为 `89c1ee2`，分支 main。
- 初始检查点仅保存接手时的代码状态；后续样机验证见下文。最新提交结果以本地 `git log -1` 为准。

## 已核验的项目结构

- package.json 声明 Next.js ^16.2.9、React ^19.2.7、TypeScript ^5.7.2、better-sqlite3 ^11.8.1；不是运行时版本核验。
- 首页：`src/app/page.tsx`；训练：`src/app/training/page.tsx`；动作库：`src/app/exercises/page.tsx`；计划：`src/app/plan/page.tsx`。
- 导航：`src/components/AppShell.tsx`；接口：`src/app/api/`；服务端：`src/lib/server/`；共享类型：`src/lib/shared/types.ts`。
- 配置命令：`npm run dev`、`npm run dev:lan`、`npm run build`、`npm start`。本轮未执行。
- `npm run lint` 实际执行 `tsc --noEmit`；体验样机实现后已通过。
- `next.config.mjs` 使用 standalone 输出，通过 `NEXT_PUBLIC_BASE_PATH` 设置子路径。
- `src/lib/shared/basePath.ts` 已提供页面、接口和资源路径辅助函数；新增模块应沿用，兼容 `/fitlog`。
- systemd 示例以 `/opt/fitlog-ai` 为工作目录、使用端口 3000；另有 Docker 配置。均非服务器实况。

## 部署证据与未知项

- 用户提供的线上入口：<https://prompttomotion.com.cn/fitlog>，本地 README 也记录同一入口。
- 本轮网页读取工具未能访问该地址；未登录服务器，未核对线上源码、版本、服务状态或数据库。
- 尚无证据证明本地与线上一致。不得据此覆盖线上部署。
- 接手只读阶段未运行项目。样机阶段新增 `three` / `@types/three` 0.186.0，安装使用 `--ignore-scripts`；类型检查已通过，构建及浏览器测试仅在隔离源码副本执行。
- 隔离副本没有复制环境文件、数据库、上传或备份。以清空的进程环境、`FITLOG_AI_MODE=mock` 和 `/fitlog` basePath 启动，创建一次性测试账号；数据库初始化只发生在临时目录。
- 未读取环境文件、数据库、上传文件或私人训练数据。

## 检查点范围

- 纳入：源码、public 应用素材、scripts、deploy、docs、README、package.json、package-lock.json，以及构建所需的非秘密配置。
- 排除：环境文件、整个 data 目录（含备份）、上传内容（保留 .gitkeep）、node_modules、构建产物、audits、tmp、日志和密钥文件。
- 保留排除文件在磁盘上的原始内容。代码检查点不是数据库或运行数据备份。
- 提交前进行候选文件清单、差异及常见密钥模式检查；此类模式检查不能证明不存在所有形式的秘密。
- 当前未发现 Fitlog 自己的 AGENTS.md。共享 Vault 已读取，其项目索引暂无 Fitlog 正式 project_id 或可更新项目摘要；本轮不擅自修改其他项目摘要或注册项目。

## 下一步

1. 用户体验 `/training/gym` 的单场馆样机，确认手机点选、运镜和面板流程。
2. 确认交互后再接入个人布局、器械动作关联、视频和训练记录；数据库变更及部署另作具体实施与验证。
3. 三规模模板、拖动摆放和精细人物动作仍按 `docs/MY_GYM_PLAN.md` 分阶段推进。

## 2026-09-13 初次接手

已补交接和训练馆首版规划，完善忽略范围；本轮只进行项目保护及文档工作。尚未开发“我的训练馆”。下一轮先读取此文档和规划，并重新检查 Git 状态。

## 2026-09-13 体验样机实现交接

### 当前状态

- 新入口：训练页的“我的训练馆”链接，路由 `/training/gym`；部署使用 basePath 时为 `/fitlog/training/gym`。原训练页只增加入口，原记录逻辑未改。
- 八类程序化器械模型、真实 WebGL 三维场景、共享布局的二维地图、射线点选、可打断的相机过渡、返回全景、引导教练及动效开关。
- 3D 引擎按需加载，退出视图释放渲染资源，镜头静止时停止渲染循环；系统减少动效设置优先。
- 每台器械提供两个演示动作。组数按器械和动作区分，跑步机演示时长；仅组件内存保存，刷新/离开清空，不调用训练写入接口。
- 教学面板仅展示已关联的现有图卡或资料缺失说明，明确未接入视频。
- 源码：`src/features/gym/`；入口 `src/app/training/gym/page.tsx`；导航组件 `src/components/TrainingViews.tsx`。

### 实测证据

- `npm run lint`：通过。
- 隔离副本 `NEXT_PUBLIC_BASE_PATH=/fitlog npm run build`：通过，产物含 `/training/gym`。首次用跨路径 node_modules 软链接时在 tracing 阶段 EACCES 失败，改用独立依赖副本后成功。
- 预览：`http://127.0.0.1:3187/fitlog/training/gym`。运行目录 `/var/folders/qs/1x6jz2hs7gq5swq44wx922400000gn/T/fitlog-gym-preview-mr95ai2i`。仅本机临时预览，进程结束后不可用，不是生产部署。
- 内置浏览器：从原训练入口到样机、连续点选、动作切换、演示记录、教学图卡、2D/3D、教练与动效开关均验证。
- 内置浏览器在视口覆盖后截图缩放/裁切异常，因此改用本机已有 Playwright/Chromium 对固定尺寸截图及异常注入进行补充验收；没有安装新浏览器。
- 桌面 1536×1024、手机尺寸 390×844、窄屏 320×740 验证；手机无横向溢出，二维器械按钮不重叠。仅模拟视口，未验证实体手机性能。
- 9 组自动化检查通过，覆盖实际三维模型点击、八器械连续点选、相机停止、动作独立计数、图卡子路径、时长表单、切换/开关、清空和刷新、系统减少动效、WebGL 不可用和上下文丢失。另单独阻断三维 JS 下载，确认自动回退二维后仍可点选。
- 正常功能路径无页面脚本异常或应用请求失败；仅发现原项目 `/favicon.ico` 404，未扩大范围修改。注入故障时的预期加载错误单独处理。
- 监听确认训练写入请求为 0；隔离测试账号的训练历史保持空列表。未读取真实用户数据库。
- 截图与测试结果在仓库外：`/Users/macmini/.codex/visualizations/2026/09/13/01a09998-cc3d-7592-a3a1-020dc31d9b2a/` 的 `gym-desktop-final.png`、`gym-mobile-final.png`、`gym-mobile-2d.png`、`gym-qa-result.json`。

### 视觉核对与范围

- 概念参考：`/Users/macmini/.codex/generated_images/01a09998-cc3d-7592-a3a1-020dc31d9b2a/exec-b85bd84f-f5d9-441c-925e-85a4a7c97cc9.png`。已使用 view_image 检查概念与浏览器最终截图。
- 核对了场馆/面板两栏比例、深绿和浅灰配色、标题与动作文字层级、八器械选择状态、控制区间距、手机上下排列。
- 有意保留原应用的深色标题区和底部导航；没有采用概念图自行生成的搜索/头像入口、墙面标语。器械采用用户要求的程序化轻量模型，非概念图中的精细摄影质感。输入使用数值框，不复制概念中的加减按钮。
- 文案增加演示范围、刷新清空、图卡非视频说明，防止误认为已接入真实记录或视频。尚未实现布局编辑/持久化、自定义动作管理、视频链接/上传、三尺寸模板、精细骨骼演示。
- 实现参考 Three.js 官方渲染器文档：<https://threejs.org/docs/pages/WebGLRenderer.html>。
