## 项目说明

- `frontend/`: 纯静态聊天页，默认会请求当前域名下的 `/ask` 接口，可在页面中提前设置 `window.API_BASE_URL` 覆盖。
- `backend/`: FastAPI 服务，转发到豆包接口。

## 环境变量

- `DOUBAO_API_KEY`：豆包的密钥，后端必填。
- `ALLOWED_ORIGINS`：允许的跨域来源，多个用逗号分隔，默认 `*`。

## Cloudflare 部署思路

### 方案 A：FastAPI 自托管 + Cloudflare Pages
1. 前端：部署到 Cloudflare Pages，构建命令留空，输出目录设为 `frontend`。
2. 后端：部署 FastAPI 到任意支持 Python 的环境，对外暴露 `/ask`。
3. 域名：可在 `index.html` 注入 `<script>window.API_BASE_URL="https://your-backend.com"</script>`，或在 Cloudflare 用反代把 `/ask` 指向后端。

### 方案 B：Cloudflare Worker（推荐一体化）
1. 使用仓库中的 `worker/index.js` 和 `wrangler.toml`。
2. 安装 wrangler：`npm install -g wrangler`。
3. 配置密钥：`wrangler secret put DOUBAO_API_KEY`；可选设置 `ALLOWED_ORIGINS`（默认 `*`）。
4. 本地预览：`wrangler dev`。
5. 发布：`wrangler publish`，会在 Worker 域名下提供 `/ask` 路由。
6. 前端：部署到 Pages，默认同域调用 `/ask`；如放不同域可在 `index.html` 注入 `window.API_BASE_URL` 指向 Worker 域名。（本地调试已默认写了 `http://127.0.0.1:8787`，上线前记得改成正式域名或删掉。）
