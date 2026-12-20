# 燃记 AI · FitLog

燃记 AI · FitLog 是一个可自托管的 Web 内测版饮食训练记录应用。当前版本支持邮箱密码登录、用户数据隔离、邀请码注册、免费/Pro AI 识别额度、管理员后台和平台共用 AI Key。

饮食识别结果始终按“估算值”处理，请按实际重量手动修正。热量差同样是估算值：基础代谢使用 Mifflin-St Jeor，日常活动消耗按设置里的活动量估算，训练消耗按训练类型和时长粗估。

## 功能

- 首页 Dashboard：今日热量、营养素、热量差、训练概览、体重趋势、AI 识别剩余额度，并可按个人目标生成当天饮食/训练建议。
- 饮食记录：上传照片或输入文字，AI/Mock 生成估算结果，手动修正后保存；内置 575 条中文常见食物库，可搜索加入本餐；保存过的食物会自动进入个人常用食物，可一键复用，也可复制历史餐次。
- 训练记录：记录训练类型、肌肉群、动作、重量、组数、次数、时长和备注；可保存训练模板，显示每周训练次数、时长和训练容量。
- 动作库：内置常见动作，支持按肌肉群、训练类型和器械筛选，并显示动作教学图卡或真实素材。
- 注册问卷和设置：每个用户独立保存身高、体重、年龄、目标、目标体重、训练经验、每周计划训练天数、饮食偏好、伤病限制、热量目标和蛋白目标。
- 管理员后台：生成一次性邀请码、授予/撤销 Pro、查看用户和 AI 使用记录、配置平台 AI Key、查看运营概览并手动创建数据库备份。

## 安装

在项目根目录安装依赖。

```bash
npm install
```

## 环境变量

在项目根目录创建本地配置文件 `.env.local`，不要提交该文件。最小配置如下。

```bash
FITLOG_AI_MODE=mock
```

公网部署时建议设置初始化码，防止无用户状态下被别人抢先创建管理员：

```bash
FITLOG_SETUP_TOKEN=一串足够长的随机字符串
```

如需在管理员后台估算 AI 成本，可按你的实际模型成本设置单次识别预估成本，默认是 `0.03` 元：

```bash
FITLOG_AI_COST_PER_RECOGNITION_CNY=0.03
```

公网或局域网使用邀请码时，建议固定公开访问地址，避免后台生成 `localhost` 邀请链接导致手机打不开：

```bash
FITLOG_PUBLIC_BASE_URL=https://fitness.example.com/fitlog
```

如果要接入真实 OpenAI 图片分析：

```bash
OPENAI_API_KEY=你的_key
OPENAI_MODEL=gpt-4.1-mini
OPENAI_BASE_URL=https://api.openai.com/v1
FITLOG_AI_MODE=openai
```

如果使用火山方舟、OpenRouter、硅基流动等 OpenAI 兼容接口：

```bash
OPENAI_API_KEY=你的_key
OPENAI_BASE_URL=https://ark.cn-beijing.volces.com/api/v3
OPENAI_MODEL=你的视觉模型ID
FITLOG_AI_MODE=openai-compatible
```

注意：饮食拍照识别必须使用支持图片输入的视觉模型。`deepseek-chat` 和 `deepseek-reasoner` 是文本模型，DeepSeek 当前接口不能处理 `image_url` 图片内容，因此不能直接用于拍照识别食物。

环境变量只用于首次初始化 `ai_settings`。启动后应在 `/admin` 的“平台 AI Key”里维护接口模式、Base URL、模型名和 API Key。后台支持分别配置拍照识别模型和文字估算/建议模型；文字模型可以使用 DeepSeek 等文本模型，也可以使用同一平台 Key 另配一个文本模型。文字模型未配置时只使用本地 Mock 估算，不会自动复用拍照识别模型。普通用户看不到 AI Key，前端也不会收到完整 Key。

## 启动

本机访问：

```bash
npm run dev
```

打开：

```text
http://localhost:3000
```

首次启动会进入 `/setup` 创建管理员。创建后，普通用户只能通过管理员生成的邀请码注册。

手机通过同一 WiFi 或 Tailscale 访问：

```bash
npm run dev:lan
```

然后在 Mac 上查看局域网 IP：

```bash
ipconfig getifaddr en0
```

手机打开：

```text
http://你的Mac局域网IP:3000
```

Tailscale 场景下，把上面的 IP 换成 Mac 的 Tailscale IP。

手机端不要打开 `localhost` 或 `127.0.0.1` 链接。手机里的 `localhost` 指的是手机自己，不是你的 Mac 或服务器。

## 无法显示或白屏排查

- 确认访问地址与反向代理配置一致。以 `https://fitness.example.com/fitlog` 为例，部署在子路径时，构建用的 `NEXT_PUBLIC_BASE_PATH` 应为 `/fitlog`。根路径部署请去掉该前缀。
- 检查应用入口下的 `api/health`，再检查静态资源是否加载成功。遇到 502 时检查反向代理与应用服务之间的连接。
- 在无痕窗口复测，排除过期缓存或代理干扰。请勿把真实服务器地址、备份位置或带凭据的链接贴到公开问题中。
## 账号和额度

- 免费用户：每天 3 次成功的拍照识别。
- Pro 用户：每天 30 次成功的拍照识别。
- AI 真实调用失败并降级到本地 Mock 时不扣额度。
- 文字估算暂不扣拍照识别额度，但会进入 AI 使用记录，方便后台观察调用量和失败原因。
- AI 饮食/训练建议暂不扣拍照识别额度，但会进入 AI 使用记录；建议会根据用户目标区分减脂、维持和增肌。
- Mock 模式正常返回会扣额度，方便内测时验证免费/Pro 限制。
- 邀请码默认一次性，可设置过期时间、指定邮箱和 Pro 天数。
- 管理员后台生成的邀请链接会优先使用 `FITLOG_PUBLIC_BASE_URL`。如果未设置，则使用当前后台访问地址；因此如果你在 `localhost` 打开后台，生成的链接不能直接发给手机。

## 忘记密码

登录页提供“忘记密码”入口。内测阶段不接邮件服务：用户提交申请后，管理员在 `/admin` 核验账号并生成 30 分钟有效的一次性重置链接，再安全地发送给用户。链接成功使用后立即失效，并清理该账号旧登录会话。

管理员无法登录时，在应用根目录使用维护脚本。先确认环境变量指向正确的数据目录，并将示例邮箱换成目标账号。

```bash
npm run reset-password -- admin@example.invalid
```

脚本自动生成随机密码并清除目标账号的已有会话。只在受信任的终端执行，将输出直接保存到密码管理器。避免将密码写进命令历史、共享日志或截图。
## 内测运营

- 健康检查：`GET /api/health` 只返回服务和数据库是否可用，不暴露内部 Key。
- 管理员概览：`/admin` 会显示总用户、今日活跃、Pro 用户、今日 AI 扣额、近 7 天记录量和 AI 调用趋势。
- AI 成本估算：管理员后台按成功扣额次数和 `FITLOG_AI_COST_PER_RECOGNITION_CNY` 估算今日/近 7 天成本。
- 数据库备份：管理员可在 `/admin` 手动创建 SQLite 备份，文件保存在 `data/backups/`。
- 基础食物库：内置主食、蛋奶豆肉、蔬菜、水果、油脂调味、饮品零食、家常外卖等常见中文食物，营养值按每 100g 估算，加入本餐后仍建议按实际重量修正。
- 常用食物：保存饮食记录后自动按用户沉淀，其他用户不可见。
- 训练模板：保存训练时勾选“保存为训练模板”，之后可一键套用。

## 数据位置

- SQLite：`data/fitlog.sqlite`
- 图片：`uploads/users/{userId}/{date}/`
- 迁移备份和管理员手动备份：`data/backups/`
- 动作教学图卡：页面内生成，不依赖外网图片。
- 真实动作素材：`public/exercise-media/`

从旧单用户版本升级时，应用会自动备份 SQLite，然后清空旧的饮食、训练、体重和个人设置数据；动作库和平台 AI 配置会保留。

## 构建检查

```bash
npm run lint
npm audit --audit-level=moderate
npm run build
```

当前脚本显式使用 webpack 构建和开发服务器，原因是 Next.js middleware/proxy 与 `better-sqlite3` 在 Turbopack 开发模式下会触发原生模块打包问题。若看到 NFT tracing warning，但构建成功，应用仍可运行；后续正式发布前可以继续收敛 standalone tracing。

## 服务器部署

项目支持 Docker 和 systemd 两种方式，详细说明见 `deploy/README.md`。

systemd 更新后要复制 standalone 静态资源。以下命令在应用根目录执行。

```bash
npm ci
npm run build
mkdir -p .next/standalone/.next
rm -rf .next/standalone/.next/static .next/standalone/public
cp -a .next/static .next/standalone/.next/static
rsync -a node_modules/better-sqlite3/ .next/standalone/node_modules/better-sqlite3/
cp -a public .next/standalone/public
systemctl restart fitlog-ai
```

`better-sqlite3` 包含平台相关的原生二进制文件。standalone 构建后必须执行上面的复制步骤，否则健康接口会提示找不到 `better_sqlite3.node`。

公开访问时请至少做到：

- 设置 `FITLOG_SETUP_TOKEN`。
- 使用应用内管理员账号，不再依赖旧 Basic Auth。
- API Key 只保存在服务器后台，不写入前端代码。
- 定期备份 `data/` 和 `uploads/`。

## 目录结构

```text
src/app                 页面和 API Routes
src/components          通用 UI 组件
src/lib/server          SQLite、认证、仓储、AI service、路径工具
src/lib/shared          前后端共享类型和工具
data/                   本地 SQLite 数据库
uploads/                用户上传饮食图片
```

## 当前边界

- 不接支付。
- 不做微信小程序或 iOS App。
- 不做公开注册，注册必须有邀请码。
- 平台共用 AI Key 是默认模式，用户自带 Key 留到后续高级版。
- SQLite 适合当前 Web 内测；正式商业化前建议迁移到 PostgreSQL 和对象存储。
