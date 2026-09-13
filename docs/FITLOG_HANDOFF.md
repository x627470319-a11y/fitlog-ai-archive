# Fitlog 接手记录

核验日期：2026-09-13。此文档基于本轮文件检查，不依赖旧对话已完成交接的假设。

## 位置与版本边界

- 源码目录：`/Users/macmini/Documents/New project/fitlog-ai`。
- 原会话目录 `/Users/macmini/Documents/ChatGPT/健身程序` 只有空 Git 仓库，并非源码目录。
- 接手时源码由父目录 `/Users/macmini/Documents/New project` 的 Git 仓库覆盖；父仓库在 main，尚无提交，Fitlog 全部未跟踪。
- 用户授权本轮补交接并建立独立本地检查点。目标是在源码目录新建独立仓库，保留父仓库，不移动或删除文件，不连接远端。
- 检查点保存接手时的代码状态；不代表代码已通过构建、测试或线上验证。提交结果以本地 `git log -1` 为准。

## 已核验的项目结构

- package.json 声明 Next.js ^16.2.9、React ^19.2.7、TypeScript ^5.7.2、better-sqlite3 ^11.8.1；不是运行时版本核验。
- 首页：`src/app/page.tsx`；训练：`src/app/training/page.tsx`；动作库：`src/app/exercises/page.tsx`；计划：`src/app/plan/page.tsx`。
- 导航：`src/components/AppShell.tsx`；接口：`src/app/api/`；服务端：`src/lib/server/`；共享类型：`src/lib/shared/types.ts`。
- 配置命令：`npm run dev`、`npm run dev:lan`、`npm run build`、`npm start`。本轮未执行。
- `npm run lint` 实际执行 `tsc --noEmit`。本轮未执行。
- `next.config.mjs` 使用 standalone 输出，通过 `NEXT_PUBLIC_BASE_PATH` 设置子路径。
- `src/lib/shared/basePath.ts` 已提供页面、接口和资源路径辅助函数；新增模块应沿用，兼容 `/fitlog`。
- systemd 示例以 `/opt/fitlog-ai` 为工作目录、使用端口 3000；另有 Docker 配置。均非服务器实况。

## 部署证据与未知项

- 用户提供的线上入口：<https://prompttomotion.com.cn/fitlog>，本地 README 也记录同一入口。
- 本轮网页读取工具未能访问该地址；未登录服务器，未核对线上源码、版本、服务状态或数据库。
- 尚无证据证明本地与线上一致。不得据此覆盖线上部署。
- 未安装依赖、启动服务、构建、运行测试或执行数据库迁移。
- 未读取环境文件、数据库、上传文件或私人训练数据。

## 检查点范围

- 纳入：源码、public 应用素材、scripts、deploy、docs、README、package.json、package-lock.json，以及构建所需的非秘密配置。
- 排除：环境文件、整个 data 目录（含备份）、上传内容（保留 .gitkeep）、node_modules、构建产物、audits、tmp、日志和密钥文件。
- 保留排除文件在磁盘上的原始内容。代码检查点不是数据库或运行数据备份。
- 提交前进行候选文件清单、差异及常见密钥模式检查；此类模式检查不能证明不存在所有形式的秘密。
- 当前未发现 Fitlog 自己的 AGENTS.md。共享 Vault 已读取，其项目索引暂无 Fitlog 正式 project_id 或可更新项目摘要；本轮不擅自修改其他项目摘要或注册项目。

## 下一步

1. 完成并核对本地首个提交，记录提交哈希与工作区状态。
2. 按 `docs/MY_GYM_PLAN.md` 实现体验样机；样机先用明确标记的演示数据，不接触生产数据。
3. 样机验收后再接入个人布局、视频和训练记录；数据库变更及部署另作具体实施与验证。

## 2026-09-13 本轮交接

已补交接和训练馆首版规划，完善忽略范围；本轮只进行项目保护及文档工作。尚未开发“我的训练馆”。下一轮先读取此文档和规划，并重新检查 Git 状态。
