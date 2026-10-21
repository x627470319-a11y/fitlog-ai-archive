# 燃记 AI · FitLog 服务器部署

## 推荐方式

服务器上安装 Docker 和 Docker Compose 后，在项目目录执行：

```bash
cp .env.production.example .env.production
mkdir -p data uploads
docker compose up -d --build
```

默认只绑定到服务器本机 `127.0.0.1:3000`，适合配合 Tailscale、SSH 隧道或反向代理。当前应用已有邮箱密码登录和邀请码注册，但公网首次初始化前仍建议设置初始化码。

生产环境建议在 `.env.production` 设置：

```bash
FITLOG_SETUP_TOKEN=一串足够长的随机字符串
FITLOG_DATA_DIR=/opt/fitlog-ai/data
FITLOG_UPLOADS_DIR=/opt/fitlog-ai/uploads
FITLOG_COOKIE_SECURE=false
```

如果反向代理已经启用 HTTPS，可以把 `FITLOG_COOKIE_SECURE=true`。

## 从当前 Mac 上传部署

如果服务器已经能 SSH 登录，并且已经安装 Docker，可以在本机项目目录执行：

```bash
SERVER_HOST=服务器IP SERVER_USER=root SERVER_PATH=/opt/fitlog-ai ./deploy/deploy.sh
```

当前服务器使用 systemd + standalone 方式时，用：

```bash
DEPLOY_MODE=systemd SERVER_HOST=服务器IP SERVER_USER=root SERVER_PATH=/opt/fitlog-ai ./deploy/deploy.sh
```

脚本会上传代码，但不会上传 `.env.local`、`.env.production`、`data/` 和 `uploads/`。第一次部署后需要到服务器上的 `/opt/fitlog-ai/.env.production` 填入 API 配置。

如果需要指定 SSH key：

```bash
SERVER_HOST=服务器IP SERVER_USER=root SERVER_IDENTITY_FILE=~/.ssh/你的key ./deploy/deploy.sh
```

## 访问方式

- Tailscale：服务器加入 Tailscale 后，用 `http://服务器TailscaleIP:3000` 访问。此时可以把 `.env.production` 里的 `FITLOG_BIND_IP` 改成服务器的 Tailscale IP。
- 反向代理：用 Nginx 或 Caddy 代理到 `http://127.0.0.1:3000`，建议启用 HTTPS。
- 公开端口：只有确认访问控制做好后，才把 `/opt/fitlog-ai/.env` 里的 `FITLOG_BIND_IP=0.0.0.0`。

如果程序已经监听 `0.0.0.0:3000`，但公网仍然访问超时，通常是云服务器安全组没有放行端口。需要在云厂商控制台放行 TCP `3000`。

## 无法显示或白屏

先确认打开的是燃记 AI · FitLog 根路径：

```text
http://服务器IP:3000/
```

不要打开同一台服务器上的其他项目路径，例如 `/wanwu-youling/`、`/blueharbor/` 等。

如果页面白屏但服务检查正常，常见原因是本机代理/VPN 把 `服务器IP:3000` 请求转发失败，浏览器实际收到空的 `502 Bad Gateway`。处理方式：

1. 用无痕窗口重新打开 `http://服务器IP:3000/`。
2. 暂时关闭代理/VPN，或把服务器 IP 加入代理绕过列表。
3. 在终端用直连方式检查：

```bash
curl --noproxy '*' -I http://服务器IP:3000/login
```

如果想用 `http://服务器IP/` 不带端口访问，需要同时满足两点：

- Nginx 监听 80 并代理到 FitLog。
- 云服务器安全组放行 TCP `80`。

## systemd 方式

如果 Docker Hub 拉取镜像很慢，可以直接用服务器本机 Node.js 部署：

```bash
cd /opt/fitlog-ai
npm ci
npm run build
mkdir -p .next/standalone/.next/static .next/standalone/public
rsync -a .next/static/ .next/standalone/.next/static/
rsync -a public/ .next/standalone/public/
cp deploy/fitlog-ai.service.example /etc/systemd/system/fitlog-ai.service
systemctl daemon-reload
systemctl enable --now fitlog-ai
```

standalone 启动时必须复制 `.next/static` 和 `public`，否则页面 HTML 可以返回，但浏览器会因为 JS/CSS 资源 404 而无法显示。

如果服务器的 `node` 不在默认路径里，需要把 service 里的 `ExecStart` 改成实际的 node 绝对路径，或在 service 里补 `PATH`。

## 更新

```bash
docker compose up -d --build
```

systemd 方式更新：

```bash
cd /opt/fitlog-ai
npm ci
npm run build
mkdir -p .next/standalone/.next/static .next/standalone/public
rsync -a .next/static/ .next/standalone/.next/static/
rsync -a public/ .next/standalone/public/
systemctl restart fitlog-ai
```

更新后建议立刻做一次线上自检，确认页面壳和 Next.js 静态资源都能访问：

```bash
npm run check:live -- http://你的服务器IP:3000
```

## 备份

```bash
tar -czf fitlog-backup-$(date +%F).tgz data uploads .env.production
```

从旧单用户版本升级时，应用首次启动会把旧 SQLite 复制到 `data/backups/`，再清空旧饮食、训练、体重和个人设置数据。动作库和平台 AI 配置会保留。

## 还原

把备份里的 `data/`、`uploads/` 和 `.env.production` 放回项目目录，再执行：

```bash
docker compose up -d --build
```

## 无缝切换与 Server Action 噪音（QA2 #26，需确认后再改服务器）

1. **发布目录**：`deploy.sh`（systemd 模式）现在会在构建完成后生成 `releases/<时间戳>`（硬链接，几乎不占空间），并把 `current` 指向它，保留最近 2 个版本。要真正消除构建期间的静态资源 500，需要一次性把 systemd 改成：

   ```ini
   ExecStart=/usr/local/lib/nodejs/node-v24.16.0-linux-x64/bin/node /opt/fitlog-ai/current/server.js
   ```

   然后 `systemctl daemon-reload`。数据目录由 `.env.production` 里的 `FITLOG_DATA_DIR` / `FITLOG_UPLOADS_DIR` 指定，不受影响。

2. **Next-Action 探测**：本应用没有任何 Server Action（`grep "use server"` 为空），日志里的 `Server Reference ID did not match` 都是外部扫描器。可在 nginx 的 `location /fitlog/` 与子域名 `location /` 里加：

   ```nginx
   if ($http_next_action) { return 403; }
   ```

3. **HSTS**：主域名在 80/3000 端口还有其他 HTTP 服务，所以应用本身不发 HSTS；如需开启，请在 nginx 443 server 块里按域名评估后添加。

4. **过期游客清理**：`node scripts/cleanup-guests.mjs --days=30` 只预览；加 `--apply --backup-dir=/opt/fitlog-backups` 才会先备份再删除。生产执行前需确认。
