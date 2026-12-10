<div align="center">

<img src="public/pwa-icon.svg" alt="GPT Image Playground" width="128" height="128">

# GPT Image Playground 自用修改版

[![License](https://img.shields.io/badge/license-MIT-10b981?style=flat-square)](https://github.com/tjsky/gpt_image_playground/blob/main/LICENSE)
[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

**支持 GPT Image、Gemini（Nano Banana）、Grok 和 Seedream 的图片生成与编辑工具（自用修改版）**

支持官方接口、OpenAI 兼容接口、sub2api、fal.ai 与自定义 HTTP 供应商。<br>
支持文本生图、参考图编辑、画板标注、遮罩编辑与 Agent 多轮对话，图片与历史记录保存在浏览器本地。

</div>

---

## 🔧 自用修改版说明

本项目是 [CookSleep/gpt_image_playground](https://github.com/CookSleep/gpt_image_playground) 的自用修改版，版本号形如 `v0.9.5-tjsky.1`：前半段跟随所基于的上游版本，后半段是本仓库自己的修订号。核心功能与架构由原作者开发，本仓库只改造部署与代理相关部分：

- **双层脱敏 API 代理**：前端只持有「假 API 地址 + 假 KEY」，真实上游与真实 KEY 只存在于容器内；Nginx 校验假 KEY 后注入真 KEY 转发，访客在前端看不到任何中转站信息。
- **图片下载中转**：中转站返回图片 URL 时改走本站 `/image-proxy/` 下载，绕开浏览器跨域限制，并带域名白名单防 SSRF。目标 URL 由请求头 `X-Image-URL` 传递（Nginx 会原样透传查询串，带 `&` 的签名 URL 会被截断）。
- 已移除上游的赞助商展示与推广预置（`sponsor-presets.json`、公告推广素材、设置页赞助入口）。

部署方式只有一种：Docker 镜像 + `docker compose`，完整步骤见 [`deploy/DEPLOY-DOCKER.md`](deploy/DEPLOY-DOCKER.md)；代理原理与配置见 [站点 API 代理](#site-api-proxy)。

---

## ✨ 核心特性

### 🎨 图像生成与编辑

- **参考图与遮罩**：最多 16 张参考图（支持剪贴板、拖拽和图片链接），内置遮罩编辑器，自动预处理以符合官方分辨率限制；SVG 和 GIF 作为参考图时转为 PNG（GIF 取第一帧）。
- **画板标注**：在空白画布或参考图上用画笔、文字、图形和像素橡皮擦标注修改意图；画板与遮罩编辑器可缩放平移（Alt / Ctrl + 滚轮、Alt + 拖动、双指捏合）。
- **评论标注**：在画板中用评论工具点击图片添加评论，以「@图N 评论」插入提示词，发送时附上评论在图中的位置（如 `(X=52%, Y=41%)`），复用任务时可恢复。
- **GPT Image 2.6 参数**：在「更多」中设置；当前模型或模式不支持时，选项置灰并说明原因。
  - **复杂度**：`auto`、`low`、`medium`、`high`。
  - **GIF 动图**：仅画廊模式，可设置帧数（2–16，默认 9）和每帧时长（20–2000 ms，默认 200），带参考图时也可用。
  - **SVG**：仅画廊模式，只能文生图；由文本模型编写，可在「设置 → API 配置」中指定 SVG 编写模型（留空时使用 Agent 配置的文本模型）。
- **批量与迭代**：支持单次多图生成；一键将满意结果转为参考图，无缝开启下一轮修改。
- **多提示词批量提交**：在习惯配置中开启后，可一次粘贴多条提示词（以两个空行分隔），共用参考图和参数；支持排队或并发（默认上限 10），可随时查看进度或停止。
- **流式生成预览**：`Images API` 与 `Responses API` 模式均支持流式接收中间步骤图像，缓解连接超时问题。
- **Google 流式与 Gemini 3（Nano Banana 3）**：Google 原生接口同样支持流式预览；Gemini 3 系列图像模型（Nano Banana 3）按模型能力自动适配参数与返回格式。
- **透明背景**：画廊模式下选择 PNG、WebP、SVG 或 GIF 后可开启，可按配置选择 API 原生或本地后处理。接口返回「不支持透明背景」类错误时会提示切换为本地后处理；本地后处理要求模型输出纯绿或纯洋红背景，主体边缘复杂时可能残留。

### 🤖 Agent 多轮对话

- **多轮对话与上下文记忆**：基于 Responses API，Agent 理解上下文并按需调用图像工具；可用 `@` 引用参考图或之前生成的图片，也会自动识别上下文中的图片。
- **风格一致性**：历史生成的图片会连同当时的提示词一起回灌给模型，后续轮次可自动引用；需要强约束时在输入框手打 `@第N轮图M` 即可把那张图挂进本轮参考。
- **并发批量生成**：`generate_image_batch` 在一轮中并发生成多张关联图像，`continue_generation` 自动追加新一轮以处理依赖关系。
- **分支与重新生成**：编辑重发或重新生成某轮消息会产生可切换的分支，图片引用只在当前分支内解析。
- **画廊同步与隔离删除**：Agent 生成的图片同步到画廊；删除对话默认保留画廊记录，删除画廊任务时自动清理对话中的图片引用。
- **可选 Web 搜索**：可开启 `web_search` 工具，Agent 会在需要时搜索网络信息并附带引用链接。

### ⚙️ 参数与历史管理

- **智能尺寸控制**：提供 1K/2K/4K 预设，自定义宽高时自动规整到模型安全范围（16 的倍数、总像素校验等）。
- **实际参数对比**：提取 API 响应中实际生效的尺寸、比例、分辨率、质量、耗时和模型改写后的提示词，与请求参数高亮对比。
- **瀑布流与画廊**：历史任务自动保存，支持按状态过滤、全屏大图预览与快捷下载。
- **多收藏夹管理**：同一任务可归入多个收藏夹；支持拖拽排序、重命名、设为默认和按收藏夹打包下载 ZIP。
- **失败任务重试**：重试方式可选新建任务或覆盖原任务；覆盖时保留创建时间和收藏，耗时重新计算。
- **快捷批量操作**：桌面端支持拖拽框选、Ctrl/⌘ 连选，移动端支持侧滑多选，便于批量收藏与清理。
- **性能与隐私**：记录和图片只保存在浏览器本地（IndexedDB），SHA-256 去重压缩，不经过第三方服务器；可打包导出 ZIP 备份。

### 🔌 多配置与供应商

- **多配置管理**：保存多个 API 配置（供应商、API Key、模型等）并快速切换；可一键复制当前配置到列表底部，配置和供应商列表均可拖拽排序。
- **多模型切换**：模型 ID 可用逗号分隔填写多个（如 `gpt-image-2.6-sunburst,gpt-image-2.6-flare`），在首页下拉切换（支持搜索，也可跨配置直接切换），按配置分别记住。
- **多供应商接入**：内置 OpenAI 兼容接口（`Images API` / `Responses API`）、Google、xAI、字节跳动（Seedream）、sub2api（异步）、fal.ai（队列），并可导入自定义 HTTP 供应商（同步/异步任务）。自定义供应商的字段定义与 LLM 提示词见 [`docs/custom-provider-llm-prompt.md`](docs/custom-provider-llm-prompt.md)。
- **Agent 独立 API 配置**：Agent 可使用原生（Responses API）或混合（Responses API + Images API）的独立配置，适配不支持 `image_generation` 工具的供应商或模型。
- **API 代理**：OpenAI 兼容接口可走同源 `/api-proxy/`，由容器内的 Nginx 转发；也可为每个配置单独配置外网代理。
- **Codex CLI 兼容模式**：上游为 Codex CLI 时，按其实际支持的参数发送请求，并把多图生成拆成并发单图。
- **提示词防改写**：Responses API 始终在请求前加入防改写指令；开启 Codex CLI 模式后，Images API 也会加入。
- **智能诊断提示**：检测到接口异常改写或缺少常规参数时，提示开启相应的兼容模式。
- **外观与习惯配置**：颜色模式、界面字体与代码字体；提交后清空输入、重启后保留输入、重试方式、系统通知等。

---

## 🚀 部署

本仓库只发布 Docker 镜像，用 `docker compose` 部署到自己的服务器，配合外层 Nginx / Cloudflare Access 做访问控制。**完整步骤见 [`deploy/DEPLOY-DOCKER.md`](deploy/DEPLOY-DOCKER.md)**，这里只给最小示例：

```yaml
services:
  gpt-image-playground:
    image: ghcr.io/tjsky/gpt_image_playground:latest
    restart: unless-stopped
    # 只监听本机，由外层 Nginx / Cloudflare 反代，避免直接暴露端口
    ports: ["127.0.0.1:8080:80"]
    environment:
      DEFAULT_API_URL: https://api.example.com/v1   # 前端可见的假地址
      DEFAULT_API_KEY: sk-fake-please-change        # 前端可见的假 KEY
      ENABLE_API_PROXY: "true"
      # 统一使用本站 KEY：强制走代理、只显示预置配置、参数跟随部署端
      LOCK_API_PROXY: "true"
      SHOW_PRESET_CONFIG_ONLY: "true"
      LOCK_PRESET_CONFIG_PARAMS: "true"
      PREVENT_PRESET_CONFIG_DELETION: "true"
    volumes:
      - ./relay:/etc/nginx/relay:ro
```

真实上游与真实 KEY 写在挂载的 `relay/api-target.conf` 里（不进镜像、不进 git），改完 `docker compose exec gpt-image-playground nginx -s reload` 即可生效，不用重建镜像。

发版流程：推送 `v*` tag 触发唯一一条工作流构建并推送镜像到 GHCR，不产生任何公开网页。

---

<a id="site-api-proxy"></a>
## 🛡️ 站点 API 代理（双层脱敏）

本版本在 Nginx 层加了一层「假 KEY 校验 + 真 KEY 注入」：站点对访客开箱即用，而访客在前端既看不到中转站信息，也拿不到可用的真实 KEY。图片与文本两条通道都支持，且可以分别指向不同服务商。

```
浏览器 ──「假地址 + 假 KEY」──▶ 本站 Nginx ──「真实上游 + 真实 KEY」──▶ 服务商
                                │
                                ├─ /api-proxy/images/* 与不带标记的 responses → 图像上游
                                ├─ /api-proxy/responses（X-Api-Kind: text）     → 文本上游
                                └─ /image-proxy/       校验 X-Image-URL 头后中转图片，绕开跨域
```

- 访客使用默认配置时，前端把请求发到同源 `/api-proxy/...`；Nginx 校验 `Authorization` 是否等于假 KEY，再改写成真实 KEY 转发到真实上游。
- 分流靠请求头 `X-Api-Kind`：Agent 的文本请求带 `text`，生图请求不带（默认图像）。这个头由前端自动加，访客无需感知。
- **统一 KEY 模式（推荐自建站点）**：`LOCK_API_PROXY=true` + `SHOW_PRESET_CONFIG_ONLY=true` + `LOCK_PRESET_CONFIG_PARAMS=true`。此时所有支持代理的请求强制走 `/api-proxy/`，Nginx 用容器内的真 KEY 覆盖客户端带来的 KEY，访客自己填的地址与 KEY 一律无效（填了会被假 KEY 校验 401 拦下），且预置参数每次加载都会回写。
- 若希望访客能用自己的服务商，把上述三个开关关掉即可：此时新建配置的请求直连访客自己的上游。
- 真实上游与真实 KEY 只存在于容器环境变量或挂载的 `relay/api-target.conf`，**不会进入 JS 产物**。

### 两种 KEY 配置

| 模式 | 适用 | 配置方式 |
| --- | --- | --- |
| ① 双 KEY | 生图与文本用不同服务商（或同一家的不同分组） | `API_PROXY_URL`+`API_PROXY_KEY` 填生图；`TEXT_API_URL`+`TEXT_API_KEY` 填文本 |
| ② 单 KEY 全能 | 一个 KEY 既能生图又能文本 | 只填 `API_PROXY_URL`+`API_PROXY_KEY`，文本段留空即自动回落到图像上游 |

> 混合 Agent 模式（文本模型调用工具生图）支持双 KEY。**原生 Agent 模式**（由上游模型自带 `image_generation` 工具）要求同一个 KEY 同时返回文本与图像，因此只能用模式 ②。

### 访客开箱即用（预置文本配置）

设置 `DEFAULT_TEXT_MODEL`（如 `deepseek-flash`）后，首次访问的浏览器会自动带上两份配置：

- `默认`：生图配置（模型为 `DEFAULT_IMAGE_MODEL`）
- `默认文本`：`apiMode=responses`，模型为 `DEFAULT_TEXT_MODEL`，同样走本站代理、同一个假 KEY

并自动把 Agent 切到「混合模式」，访客打开 Agent 就能直接对话生图。可选 `DEFAULT_TEXT_MODEL_NAME` 自定义这份配置的显示名。

> 只有「首次访问 / 空本地存储」的用户会得到预置；已有本地设置的老用户不受影响。

### 默认生图模型与模型注释

两个部署端变量（只影响前端展示，不含任何凭据）：

```yaml
DEFAULT_IMAGE_MODEL: gpt-image-2.6-flare;gpt-image-2.6-sunburst
IMAGE_MODEL_NOTES: gpt-image-2.6-sunburst=顶级模型;gpt-image-2.6-flare=正常模型，适合日常使用
```

- `DEFAULT_IMAGE_MODEL` 决定**新建配置**的默认模型列表：用分号分隔多个模型（也接受逗号、换行），**默认选中第一个**，其余可在首页下拉切换。已有配置不会被改动；留空时用内置的 `gpt-image-2.6-sunburst`。
- `IMAGE_MODEL_NOTES` 用分号分隔条目、等号分隔模型与注释，注释里可以带逗号。模型名**不区分大小写**（`gpt-image-2.6-Flare` 与 `gpt-image-2.6-flare` 共用一条注释）。
- 注释**只出现在展开的模型下拉里**（如 `gpt-image-2.6-flare （正常模型，适合日常使用）`）；选中后输入栏只显示纯模型 ID，避免底部输入框被撑长。
- 下拉选中的值始终是纯模型 ID，注释不会发给接口；一个配置里的每个模型各自匹配注释。

### 默认字体

- `DEFAULT_UI_FONT` / `DEFAULT_MONO_FONT`：默认界面字体 / 代码字体，可选 `builtin`（内置，默认）、`system`（系统字体）或本机字体名。
- `BUILTIN_FONT_SOURCE`：内置字体来源，`cdn`（默认，公共 CDN）或 `local`（镜像内的 [`fonts/`](fonts) 目录）。

### 管理中转站（挂载配置文件，reload 生效）

1. 复制 [`deploy/relay/api-target.conf.example`](deploy/relay/api-target.conf.example) 为 `relay/api-target.conf`，按注释填 `$relay_image_*` / `$relay_text_*` 四行（`chmod 600`，不要提交到 git）。
2. 复制 [`deploy/relay/image-allow.conf.example`](deploy/relay/image-allow.conf.example) 为 `relay/image-allow.conf`，填中转站图片 CDN 域名白名单（不填则只依赖内置的 https 与内网地址拦截）。
3. 改完执行：

```bash
docker compose exec gpt-image-playground nginx -s reload
```

多中转站：每个站一份 `api-target.<名字>.conf`，用软链接切换后 reload：

```bash
ln -sfn api-target.a.conf relay/api-target.conf
docker compose exec gpt-image-playground nginx -s reload
```

不挂载文件时，也可用 `API_PROXY_URL` / `API_PROXY_KEY` / `TEXT_API_URL` / `TEXT_API_KEY` / `IMAGE_PROXY_ALLOW_HOSTS` 环境变量，容器启动时自动生成同样的片段（改这些变量需要重启容器）。

### 安全提醒

- 代理对访客开箱即用，等于把额度开放给所有能访问站点的人：外层务必加 Cloudflare Access 或 Nginx Basic Auth，并留意上游用量。
- 已内置：路径白名单（仅 `images/generations`、`images/edits`、`images/tasks/*`、`responses`、`tasks/*`）、每 IP 限流、图片代理仅允许 https 且拦截环回/内网地址。
- `X-Api-Kind` 只是分流标记，访客可以自己指定——它只会决定用哪套真实 KEY，不会拿到 KEY 本身。
- 若前面还有 Cloudflare，限流看到的是回源 IP，需另配 realip 才能按真实访客限流。

### 自检命令

```bash
# 假 KEY 不匹配 → 401
curl -o /dev/null -w '%{http_code}\n' -X POST http://localhost:8080/api-proxy/images/generations
# 白名单外的路径 → 403
curl -o /dev/null -w '%{http_code}\n' -X POST -H 'Authorization: Bearer sk-fake-please-change' \
  http://localhost:8080/api-proxy/chat/completions
# 文本分流：带 X-Api-Kind: text 应打到文本上游（返回 JSON 即通）
curl -s -X POST http://localhost:8080/api-proxy/responses \
  -H 'Authorization: Bearer sk-fake-please-change' -H 'X-Api-Kind: text' \
  -H 'Content-Type: application/json' -d '{"model":"deepseek-flash","input":"只回复两个字：收到"}'
# 图片代理 SSRF → 403（目标 URL 走请求头；?url= 仍兼容，但不支持带 & 的签名 URL）
curl -o /dev/null -w '%{http_code}\n' -H 'X-Image-URL: http://127.0.0.1/a.png' http://localhost:8080/image-proxy/
curl -o /dev/null -w '%{http_code}\n' -H 'X-Image-URL: https://169.254.169.254/latest/meta-data/' http://localhost:8080/image-proxy/
```

---

<a id="env-vars"></a>
## ⚙️ 环境变量

Docker 部署时用去掉 `VITE_` 前缀的同名变量，容器启动时读取；改环境变量需重启容器（只有 `relay` 挂载文件支持热 reload）。

### 站点代理（只在容器内，不会进入前端产物）

| 变量 | 说明 |
|------|------|
| `DEFAULT_API_URL` | 前端可见的假地址，随便填（如 `https://api.example.com/v1`） |
| `DEFAULT_API_KEY` | 前端可见的假 KEY，仅用于 Nginx 校验，泄露无价值；留空则自动关闭校验 |
| `API_PROXY_URL` / `API_PROXY_KEY` | 真实生图上游地址与 KEY |
| `TEXT_API_URL` / `TEXT_API_KEY` | 真实文本上游地址与 KEY；留空则文本请求复用生图上游 |
| `IMAGE_PROXY_ALLOW_HOSTS` | 图片代理域名白名单，逗号分隔，如 `cdn.example.com,files.example.com` |
| `ENABLE_API_PROXY` | `true` 开启 `/api-proxy/`，默认 `false` |
| `LOCK_API_PROXY` | `true` 强制开启代理、用户无法关闭，且 API Key 由预置值接管，默认 `false` |
| `SHOW_PRESET_CONFIG_ONLY` | `true` 只展示预置配置：禁止切换服务商、新增/编辑/删除配置，默认 `false` |
| `LOCK_PRESET_CONFIG_PARAMS` | `true` 每次加载用预置值覆盖地址/模型/代理开关等参数（保留模型选择），默认 `false` |
| `PREVENT_PRESET_CONFIG_DELETION` | `true` 禁止删除预置配置，默认 `false` |
| `HOST` / `PORT` | Nginx 监听地址与端口，默认 `0.0.0.0:80` |

> **New API 服务商（v0.9.9 起）**：前端走 `/api-proxy/new-api/v1/...` 与 `/api-proxy/new-api/v1beta/models/...`，白名单已单独放行。
> 用环境变量启动时，容器会自动从 `API_PROXY_URL` 去掉版本后缀推导站点根地址，无需额外配置；
> 手动挂载 relay 文件时补 `$relay_newapi_pass` / `$relay_newapi_auth` 两行即可（见 [`deploy/relay/api-target.conf.example`](deploy/relay/api-target.conf.example)）。
> 「获取模型列表」走 GET `/models`，也在白名单内。

<a id="preset-config"></a>
## 📋 预置配置

`VITE_DEFAULT_API_URL` 支持三种写法。

**1. API 地址**

```dotenv
VITE_DEFAULT_API_URL=https://api.openai.com/v1
```

适合只提供一个配置的部署：

- 自动创建 ID 为 `default-openai` 的 OpenAI 兼容预置配置，模型、超时等使用应用默认值。
- 地址末尾带 `/` 时直接拼接接口，不补 `/v1`。
- 之后改用 JSON 或导入链接时，把 `id` 设为 `default-openai` 即可继续更新这个配置。

**2. API 地址 + 查询参数**

```dotenv
VITE_DEFAULT_API_URL=https://api.openai.com/v1?model=gpt-image-2.6-sunburst&apiMode=images
```

在地址后追加参数，预填 Key、模型等字段。可用参数与下文 [URL 传参快速填充](#url-quick-fill) 相同（`profileId` 除外）。

**3. 完整 JSON**

需要预置多个配置、自定义供应商或 Agent 时，按下文 JSON 格式编写，再用以下任一方式提供：

- **仓库内或本地文件（推荐）**：填写相对项目根目录的路径，如 `./gpt-image-config.example.json`。Docker 中填写容器内路径，宿主机文件需挂载到容器内。
- **远程文件**：填写以 `.json` 结尾的 HTTP／HTTPS 地址，只需部署服务器能访问（可位于内网），用户浏览器不必能访问。
- **导入链接**：在 [Vercel 在线体验](https://gpt-image-playground.cooksleep.dev) 或 [GitHub Pages 在线体验](https://cooksleep.github.io/gpt_image_playground) 中配置好后，复制配置的导入链接（不勾选“New API 变量配置”）。链接只包含当前选中的配置及其关联的自定义供应商。

```dotenv
VITE_DEFAULT_API_URL=./gpt-image-config.example.json
VITE_DEFAULT_API_URL=https://example.com/gpt-image-config.json
VITE_DEFAULT_API_URL=https://你的域名?settings=%7B%22profiles%22%3A%5B...%5D%7D
```

本地文件、远程 JSON 和 `?settings=` 链接在构建、开发服务器启动或容器启动时校验并内嵌。自定义供应商 ID 必须唯一，且不能使用内置供应商 ID。配置或 Agent 引用无效时，部署会停止并提示原因。

**重新部署时**

- **参数更新**：API 地址、模型、超时等与上次部署快照比较。部署值变化时覆盖一次本地值，之后保留用户修改，直到部署值再次变化。
- **API Key**：始终由用户在本地管理，重新部署不覆盖。
- **排序与删除**：预置配置可拖动；预置配置和预置供应商均可删除，删除后重新部署不会恢复。需要锁定参数或禁止删除时，使用上文的限制变量。
- **下线预置清理**：部署端移除某个预置后，若用户未修改过且无历史任务引用，自动从本地删除；否则转为普通配置保留。
- **失效供应商清理**：随预置引入的自定义供应商不再被任何配置使用、且从未被用户修改时，自动清理。

<a id="preset-config-json"></a>
### JSON 格式

顶层字段：

- **`profiles`**（数组）：预置的 API 配置列表，每项对应用户配置列表中的一个配置。
- **`customProviders`**（可选数组）：配置非标准 API 的请求参数、任务查询和结果读取方式，见 [自定义供应商](#custom-provider-config)。只使用内置供应商时可省略。
- **`agent`**（可选对象）：Agent 的独立 API 模式及文本、图像配置选择，见下方示例。

`profiles` 中每项的字段：

| 字段 | 必填 | 说明 |
|------|------|------|
| `id` | 定向更新时填写 | 配置标识，见表下说明。 |
| `isDefault` | 否 | 有多个配置时为默认项设置 `true`（只能有一个），新用户首次使用时自动选中；只有一个配置时不填。 |
| `description` | 否 | 配置说明，支持 Markdown，显示在“当前配置”下方的说明卡片中。 |
| `showInModelList` | 否 | 在输入框模型列表中展示此配置及其模型，默认 `false`。当前配置的模型始终可见。 |
| `name` | 是 | 配置名称。 |
| `provider` | 是 | `"openai"`（OpenAI 兼容）、`"google"`（Google）、`"xai"`（xAI）、`"bytedance"`（字节跳动）、`"new-api"`（New API，New API 渠道优先使用）、`"sb2api-async"`（sub2api 异步）、`"fal"`（fal.ai），或 `customProviders` 中的供应商 ID。 |
| `baseUrl` | 是 | API 基础地址，末尾 `/` 的规则见表下说明；fal.ai 可留空。 |
| `apiProxy` | 否 | 网页版是否使用部署端 API 代理，默认 `false`。桌面端和 CLI 忽略此开关。 |
| `apiKey` | 否 | API Key。建议省略，由用户自行填写。 |
| `apiMode` | 否 | `"images"` 或 `"responses"`，默认 `"images"`。 |
| `model` | 是 | 模型 ID。多个模型以逗号分隔，默认使用第一个，用户可在首页切换。 |
| `reasoningEffort` | 否 | 文本模型推理强度：`none`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max`。省略时使用模型默认值。 |
| `imageGenerationModel` | 否 | Responses API 的 `image_generation` 工具模型，可填任意该接口支持的图像模型，如 `gpt-image-2.6-sunburst`、`gpt-image-2.6-flare`；留空时不发送，使用 API 默认值。 |
| `svgModel` | 否 | SVG 编写模型。OpenAI 兼容和 New API 的 Images API 留空使用 `gpt-6.2-sol`；Responses API 留空不指定，由接口使用外层 Responses 模型或默认编写模型；fal.ai 留空使用接口默认模型；原生支持 SVG 的模型无需填写。 |
| `svgReasoningEffort` | 否 | SVG 编写模型的推理强度：`none`、`minimal`、`low`、`medium`、`high`、`xhigh`、`max`。省略时使用编写模型自身默认值，fal.ai 不适用。 |
| `streamImages` | 否 | 流式传输开关，适用于 OpenAI 兼容、New API 与 Google；Google 及 OpenAI 兼容／New API 的 Responses 模式默认开启，其余默认关闭。 |
| `transparentBackgroundMethod` | 否 | 透明背景实现方式：`"api"`（API 原生）或 `"local"`（本地后处理），默认值见表下说明。 |
| `responseFormatB64Json` | 否 | 是否要求返回 Base64 图片数据。省略时，仅网页版对 `x.ai`、`volces.com`、`bytepluses.com` 及其子域名默认开启；客户端及网页其他域名默认关闭。显式设置 `true` 或 `false` 后不随地址变化。 |
| `timeout` | 否 | 请求超时秒数，默认 600。 |

补充说明：

- **`id`**：之后的链接（查询参数 `profileId`、`settings` 链接）或预置 JSON 携带相同 ID 时，直接更新该配置而非新建。应用内普通分享链接会省略此字段。
- **`baseUrl`**：未以 `/` 结尾时按 OpenAI 规则补齐 `/v1`（Google 补齐 `/v1beta`，字节跳动补齐 `/v3`）；以 `/` 结尾时直接基于该地址请求。New API 填站点地址（末尾 `/v1`、`/v1beta` 等后缀会自动去除）。
- **`transparentBackgroundMethod` 默认值**：OpenAI 兼容、字节跳动和 fal.ai 为 `"api"`，xAI 为 `"local"`，Google 和 New API 按模型自动选择；自定义供应商的生成和编辑请求都映射了 `$params.background` 时为 `"api"`，否则为 `"local"`。

### 示例：仅 OpenAI 兼容

```json
{
  "profiles": [
    {
      "id": "my-openai",
      "description": "使用前请阅读 [接口说明](https://example.com/docs)。",
      "name": "我的 OpenAI 配置",
      "provider": "openai",
      "baseUrl": "https://api.openai.com/v1",
      "model": "gpt-image-2.6-sunburst"
    }
  ]
}
```

### 示例：New API（单配置多模型）

New API 渠道优先使用内置的 `"new-api"` 服务商，单个配置即可按各模型原生接口调用多种模型：

```json
{
  "profiles": [
    {
      "id": "example-new-api",
      "name": "New API",
      "provider": "new-api",
      "baseUrl": "https://newapi.example.com",
      "model": "gpt-image-2.6-sunburst, gemini-nano-banana-3, grok-imagine-image-2.0, doubao-seedream-5-5-261028"
    }
  ]
}
```

- 在 New API 中通过 xAI 渠道调用 Grok 图像模型时，需在该渠道开启「请求体透传」，否则参考图、比例、分辨率和质量字段会被渠道转换过滤。

### 示例：OpenAI 兼容、Google 和 xAI 多配置

```json
{
  "profiles": [
    {
      "id": "example-openai",
      "isDefault": true,
      "showInModelList": false,
      "name": "OpenAI 兼容",
      "provider": "openai",
      "baseUrl": "https://api.openai.com/v1",
      "model": "gpt-image-2.6-sunburst"
    },
    {
      "id": "example-google",
      "showInModelList": false,
      "name": "Google",
      "provider": "google",
      "baseUrl": "https://generativelanguage.googleapis.com/v1beta",
      "model": "gemini-nano-banana-3"
    },
    {
      "id": "example-xai",
      "showInModelList": false,
      "name": "xAI",
      "provider": "xai",
      "baseUrl": "https://api.x.ai/v1",
      "model": "grok-imagine-image-2.0"
    }
  ]
}
```

### 示例：预置 Agent 配置

`agent.apiConfigMode` 决定 Agent 是否使用独立的 API 配置：

- **`off`**：沿用当前 API 配置。
- **`native`**：文本模型通过 Responses API 调用 `image_generation` 工具生成图片。
- **`hybrid`**：文本模型调用自定义工具，再由图像模型生成图片，适用于非原生图像接口或希望拆分文本与图像配置的情况。

```json
{
  "profiles": [
    {
      "id": "default-openai",
      "isDefault": true,
      "name": "图像配置",
      "provider": "openai",
      "baseUrl": "https://api.example.com/v1",
      "apiMode": "images",
      "model": "image-model"
    },
    {
      "id": "default-openai-agent",
      "name": "文本配置",
      "provider": "openai",
      "baseUrl": "https://api.example.com/v1",
      "apiMode": "responses",
      "model": "text-model"
    }
  ],
  "agent": {
    "apiConfigMode": "hybrid",
    "textProfileId": "default-openai-agent",
    "imageProfileId": "default-openai"
  }
}
```

- `textProfileId` 和 `imageProfileId` 引用 `profiles` 中的 ID。
- 文本配置在 `native` 模式下须使用 Responses API 配置；在 `hybrid` 模式下可使用 Responses API、Google 或 New API 的文本模型配置。图像配置可使用任意支持的供应商。
- `agent` 及其三个字段都可省略，随部署更新和锁定的规则与预置配置相同。

---

<a id="custom-provider-config"></a>
## 🔌 自定义供应商

支持接入非标准的图像生成接口，包括同步请求和异步任务。每个模型都可按输出格式、参考图数量或其他已选参数，设置哪些参数可用、哪些必填，以及允许的取值和范围。可以通过以下两种方式让 AI 根据提示词和第三方 API 文档生成配置：

- **作为用户在网页/应用中添加**：进入 **「设置 → API 配置 → 供应商类型 → 创建自定义供应商」**，点击“复制生成提示词”，将提示词和 API 文档发给 AI；复制返回的 JSON，再回到网页或应用点击“从剪贴板粘贴并导入”。
- **作为部署者配置预置供应商**：将 [文档中的提示词](docs/custom-provider-llm-prompt.md) 和 API 文档发给 AI，获取完整配置 JSON，再按 [预置配置](#preset-config) 的说明用于部署。

完整配置方法、字段说明、参数示例及可复制给 AI 的提示词，见 [自定义供应商配置文档](docs/custom-provider-llm-prompt.md)。

---

<a id="cloud-sync"></a>
## ☁️ 云同步（S3 / WebDAV）

在 **「设置 → 云同步」** 中配置自己的 S3 兼容存储或 WebDAV 服务，即可在电脑、手机等多台设备之间增量同步数据，无需部署额外后端。

- **支持协议**：
  - **S3 兼容存储**：支持 Cloudflare R2、AWS S3、Backblaze B2、MinIO、阿里云 OSS、腾讯云 COS 等，可配置服务端点、存储桶、区域、目录前缀以及路径风格（Path-Style）。
  - **WebDAV**：支持自建 WebDAV 容器、Alist、Nextcloud、坚果云等标准 WebDAV 服务。
- **增量同步与合并**：图片按内容哈希去重增量上传下载，任务、收藏夹与 Agent 对话按记录自动合并并同步删除；同步删除记录时会自动清理不再被引用的云端原图，在「设置 → 数据管理」中清空本机数据不会影响云端，如需手动扫描残留图片或重置远端，可在「设置 → 云同步」中清理云端未引用图片或清空云端数据。
- **可控触发与同步范围**：支持分别勾选「包含配置」（含 API 密钥与偏好设置，默认关闭）与「包含任务和图片」（覆盖范围与「数据管理」一致），并可调整传输并发数（1–16，默认 4）；默认手动点击同步，也可按需开启「启动时自动同步」。同步期间会显示高优先级进度弹窗并支持取消。
- **网页版跨域（CORS）说明**：
  - 网页版直连 S3 兼容存储时，需在存储桶中为当前站点配置 CORS 规则，允许 `GET`、`PUT`、`HEAD`、`DELETE` 方法以及 `Authorization`、`Content-Type`、`x-amz-date`、`x-amz-content-sha256` 请求头（或 `*`）。
  - 坚果云等公有 WebDAV 通常不支持浏览器跨域，网页版直连会被浏览器拦截；建议在 Windows 桌面客户端中直连，或通过同域反向代理访问自建 WebDAV，也可改用 S3 兼容存储。

---

<a id="url-quick-fill"></a>
## 🛠️ URL 传参快速填充

单个内置服务商配置可通过 URL 查询参数分享。自定义服务商、多个配置或含配置说明等复杂字段时，使用 `?settings=<JSON>`。

| 参数 | 说明 | 示例 |
|------|------|------|
| `profileId` | 目标配置 ID；匹配到同 ID 配置时直接更新 | `?profileId=my-service` |
| `provider` | 内置服务商 ID，可选 `openai`、`google`、`xai`、`bytedance`、`new-api`、`sb2api-async`、`fal`，省略时默认 `openai` | `?provider=new-api` |
| `showInModelList` | 在输入框模型列表中展示此配置及其模型，默认关闭 | `?showInModelList=true` |
| `profileName` | 配置名称，默认“URL 参数配置” | `?profileName=我的配置` |
| `apiUrl` | API Base URL | `?apiUrl=https://api.example.com/v1` |
| `apiKey` | API Key | `?apiKey=sk-xxxx` |
| `apiMode` | `images` 或 `responses`，默认 `images` | `?apiMode=responses` |
| `model` | 模型 ID，多个模型以逗号分隔，可在首页切换 | `?model=gpt-image-2.6-sunburst,gpt-image-2` |
| `reasoningEffort` | 文本模型推理强度 | `?reasoningEffort=high` |
| `imageGenerationModel` | Responses API 的图像生成工具模型，留空使用 API 默认值 | `?imageGenerationModel=gpt-image-2.6-sunburst` |
| `svgModel` | SVG 编写模型；留空行为见上方配置字段说明 | `?svgModel=gpt-6.2-sol` |
| `svgReasoningEffort` | SVG 编写模型的独立推理强度，fal.ai 不适用 | `?svgReasoningEffort=high` |
| `streamImages` | 流式传输，`true` 开启、`false` 关闭 | `?streamImages=true` |
| `streamPartialImages` | 中间步骤图像数（需配合 streamImages） | `?streamPartialImages=2` |
| `transparentBackgroundMethod` | 透明背景实现方式：`api`（原生）或 `local`（本地后处理） | `?transparentBackgroundMethod=local` |
| `responseFormatB64Json` | 是否要求返回 Base64 图片数据，留空按默认值 | `?responseFormatB64Json=false` |
| `codexCli` | Codex CLI 兼容模式 | `?codexCli=true` |
| `timeout` | 请求超时秒数 | `?timeout=600` |

手写链接省略参数时，更新已有配置会保留原值（切换服务商时，未指定的连接参数改用目标服务商的设置），新建配置使用部署或程序默认值。应用复制的链接只携带该服务商适用的参数。`reasoningEffort=`、`svgModel=`、`svgReasoningEffort=`、`responseFormatB64Json=` 均表示恢复默认。

在客户端中，复制导入链接后切回客户端，即会提示导入。

集成示例（New API 聊天系统）：

```text
https://gpt-image-playground.cooksleep.dev?provider=new-api&apiUrl={address}&apiKey={key}&model=gpt-image-2.6-sunburst
```

```text
https://cooksleep.github.io/gpt_image_playground?provider=new-api&apiUrl={address}&apiKey={key}&model=gpt-image-2.6-sunburst
```


---

<a id="announcements"></a>
## 📢 公告卡片

[`public/announcements.json`](public/announcements.json) 定义启动时显示的公告卡片，随应用一起打包。本仓库默认置为 `[]`（不显示任何公告），需要时往里追加对象即可：`id`（唯一标识，换 id 才会再次提示）、`title`、`content`（Markdown）、可选的 `note`、`action`（按钮）、`media`（`public/announcements/` 下的 html 或图片）与 `when`（按平台、语言、版本、图片数等条件显示）。媒体文件放在 `public/announcements/`。

---

## 🔤 字体许可

本项目内置以下两款字体，由 `BUILTIN_FONT_SOURCE` 决定从公共 CDN 加载还是使用 [`fonts/`](fonts) 目录中的字体文件。完整许可文本位于 [`third-party-licenses/`](third-party-licenses)，也可在应用的「设置 → 关于 → 第三方许可」中查看。

| 字体 | 版权方 | 许可 | 项目地址 | 许可文件 |
|------|------|------|------|------|
| HarmonyOS Sans SC | Huawei Device Co., Ltd. | HarmonyOS Sans Fonts License Agreement | [HarmonyOS 设计资源](https://developer.huawei.com/consumer/cn/design/resource/)，[许可证（License）](https://github.com/openharmony/resources/blob/master/LICENSE_Fonts) | [`third-party-licenses/HarmonyOS-Sans-LICENSE.txt`](third-party-licenses/HarmonyOS-Sans-LICENSE.txt) |
| Maple Mono NF CN | The Maple Mono Project Authors | SIL Open Font License 1.1 | [subframe7536/maple-font](https://github.com/subframe7536/maple-font) | [`third-party-licenses/MapleMono-LICENSE.txt`](third-party-licenses/MapleMono-LICENSE.txt) |

- HarmonyOS Sans SC 为官方未经修改的 TTF 文件（Regular、Medium、Bold）。
- Maple Mono NF CN 取自官方 v7.9 Release 的 Regular 字重，按 OFL 转换为 woff2 格式，未改动字形和名称。

## 📄 许可证 & 致谢

本项目基于 [MIT License](LICENSE) 开源，核心功能来自 [CookSleep/gpt_image_playground](https://github.com/CookSleep/gpt_image_playground)。
