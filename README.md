# 职途智选 · Career Compass

面向「已选专业、已上过一两年课，但还没形成清晰职业方向」的大学生，用**情景互动 + 动态追问 + 证据画像 + 真实微型任务**，帮助用户逐步认识自己，而不是给出一个「适合职业」的结论。

前端与后端**完全分离、可分别独立部署**：

- `web/`：Next.js 16 静态导出的纯前端（浏览器直接访问后端 API）
- `server/`：Express + Vercel AI SDK 的 Agent API 服务

功能上仍是两条线：

- **主线（方案一）**：初始访谈 → 四类情景（12 个决策点）→ 证据驱动画像 → 真实任务验证 → 探索报告
- **学习辅助（方案二）**：职业路径（方向 → 0–1 / 1–3 / 3–5 年阶段）→ 行为锚定技能测评 → 差距分析与三阶段学习路径；岗位取自探索报告里的 2–3 个推荐，不使用模拟岗位

## 架构

```
浏览器
  │  静态页面（web/ 构建产物 out/）
  │
  ├── GET/POST  http://<server>/api/agent/*   （跨域访问）
  ▼
Agent API（server/，Node 20+，默认端口 8787）
  └── 未配置 LLM_API_KEY 时自动降级为内置规则 Agent
```

前端不保存任何密钥；所有模型调用只发生在后端。用户数据仍只存在浏览器 `localStorage`（键名 `zhitu_v3`），后端无状态、不落库。

| 层 | 选择 | 说明 |
|---|---|---|
| 前端 | Next.js 16（App Router）+ React 19 + TypeScript | `output: "export"`，产物为纯静态文件 |
| 样式 | Tailwind CSS v4 + 自定义 CSS 变量 | 纸张 / 墨绿 / 陶土的编辑式视觉 |
| 后端 | Express 5 + TypeScript（tsup 打包） | 无状态 HTTP 服务，易于容器化 |
| Agent | Vercel AI SDK 7（`streamText` / `generateObject`） | 支持任意 OpenAI 兼容模型 |
| 校验 | Zod | 证据提取与报告的结构化输出约束 |

## Agent 能力与专业适配

访谈问题和情景都按用户专业生成，不会让医学生回答计算机的题。

- `POST /api/agent/interview-plan`：按专业生成 5–6 步访谈，覆盖经历、他人视角、反事实、现实约束四个角度。
- `POST /api/agent/interview-examples`：按“专业 + 具体问题”现场生成 2–3 条示例回答，不沿用固定文案。
- `POST /api/agent/scenes`：按专业生成 4 组真实工作情景（如临床查房、护理交接、法学写意见书、师范课堂），每组 2–3 个决策点。
- 未配置模型或调用失败时，前端退回内置分领域情景库（技术 / 医学 / 通用），流程不中断。专业改变后会重新生成，并清空对应的旧回答。
- `POST /api/agent/profile`：把全部原话写成 600–900 字文字画像，可编辑，区分事实、推断与待验证假设。
- `POST /api/agent/jobs`：先检索公开帖子，再结合文字画像给出定性岗位建议，不使用分数或匹配度排名；每条建议标注参考帖子，并输出 3–4 段更长的相似经历。
- `POST /api/agent/cases`：检索相似人群经历。优先 Tavily（配置 `TAVILY_API_KEY`），其次尝试公开网页搜索，最后退回内置案例库（附知乎搜索链接）。
- `POST /api/agent/job-search`：从招聘网站检索真实岗位链接；无法抓取的网站返回带好关键词的站内搜索入口（BOSS直聘、拉勾、猎聘、智联、前程无忧、实习僧、牛客、应届生）。
- `GET /api/jobs`：读取采集脚本落盘的公开岗位数据（数据服务，页面按需使用），支持 `keyword`、`city`、`limit` 参数；文件不存在时返回空列表。
- `POST /api/jobs/smart`：按方向、专业与文字画像提取 2–3 个搜索词，现场检索智联公开岗位并合并已采集数据；`fresh: true` 可跳过 10 分钟缓存。
- `POST /api/agent/evaluate`：读取用户粘贴或上传的文本成果，给出具体反馈，不打分。
- `POST /api/agent/dataset`：为练习生成可下载的 CSV 数据集，含少量真实脏数据。

Agent 的说话方式、画像方法、岗位解读、反馈风格分别封装在 `server/src/skills.ts`，可单独替换。

## 目录结构

```
package.json         npm workspaces + 一键启动脚本
web/                 前端（独立可部署）
  app/               页面（无 API 路由）
  components/        导航、UI 基础件、雷达图、Agent 抽屉
  lib/
    api.ts           后端地址与 apiUrl()
    scenes.ts        4 类情景 × 3 节点的脚本与观察目标
    profile-config.ts
    engine.ts        证据合并、画像、方向匹配、岗位排序、学习规划、报告初稿
    directions.ts / jobs.ts / tasks.ts
    store.tsx        全局状态与 localStorage 持久化
  next.config.ts     静态导出配置
server/              后端（独立可部署）
  src/
    index.ts         Express 路由与流式转发
    agent.ts         LLM 配置、系统提示、规则追问
    extract.ts       关键词规则证据提取
    jobs.ts          读取采集岗位数据（文件缓存 + 关键词/城市过滤）
  scripts/
    collect-jobs.mjs 多源岗位采集：公开页面 + 无头浏览器，输出 JSON/CSV
  data/
    jobs.json        采集结果（含采集时间与来源站点）
    jobs.csv         同一份数据的表格版，便于报告引用
  .env.example
README.md
```

## 本地运行

```bash
npm install
npm run dev            # 同时启动 web:3000 与 server:8787
```

单独启动：

```bash
npm run dev -w server  # http://localhost:8787
npm run dev -w web     # http://localhost:3000
```

生产构建与预览：

```bash
npm run build          # 先构建后端 dist/，再静态导出前端 out/
npm run start          # server: node dist/index.js；web: serve out -l 3000
```

要求 Node.js 20+（推荐 22/24）。

前端通过 `NEXT_PUBLIC_API_BASE_URL` 找到后端，默认 `http://localhost:8787`。本地无需额外配置。

## 接入真实 LLM（可选）

不配置也能完整使用，此时侧栏显示「本地规则 Agent」。在 `server/.env` 中配置任意 OpenAI 兼容服务后，访谈追问、证据提取、报告撰写会走真实模型：

```bash
# server/.env
LLM_API_KEY=sk-xxxx
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_MODEL=deepseek-chat
```

其他示例：

```bash
# OpenAI
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini

# 阿里云百炼（OpenAI 兼容模式）
LLM_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
LLM_MODEL=qwen-plus
```

接口：

- `GET /health`：健康检查与当前 Agent 模式
- `GET /api/agent/status`：当前 Agent 模式与模型名
- `POST /api/agent/interview`：流式生成一条访谈追问（纯文本流）
- `POST /api/agent/extract`：把一段回答拆成结构化证据候选
- `POST /api/agent/report`：在规则初稿基础上重写报告

## 岗位数据采集（公开页面 + 无头浏览器）

岗位线索由采集脚本从公开招聘列表页抓取，作为数据服务与课程采集示例保留；页面不再单独设岗位推荐页，探索报告里的「一键搜索岗位」使用招聘网站站内搜索入口。

```bash
npm run jobs:collect                              # 默认 8 个关键词
node server/scripts/collect-jobs.mjs --keywords 算法,产品经理
node server/scripts/collect-jobs.mjs --browser none   # 只用公开页面通道
```

两个通道：

| 站点 | 方式 | 说明 |
|---|---|---|
| 牛客 | 服务端渲染状态解析 | 实习广场 + 社招广场，取标题、公司、城市、薪资、链接与 JD 摘要 |
| 智联招聘 | 服务端渲染 HTML 解析 | 按关键词搜索，取岗位卡片的标题、公司、城市、薪资与链接 |
| 猎聘 | 无头浏览器渲染后取 DOM | 列表由前端渲染，用本机 Chrome/Edge 的 `--dump-dom` 截取，未登录、不绕验证码 |

- 输出：`server/data/jobs.json`（含 `generatedAt`、来源站点、错误信息）与 `server/data/jobs.csv`（Excel 可直接打开）。
- 只保留公开列表页的标题、公司、城市、薪资、链接与摘要，不采集 HR 联系方式，不做登录态抓取。
- 采集脚本不会自动运行；数据更新后重启后端即可生效（`/api/jobs` 按文件 mtime 缓存）。
- 采集失败不会影响页面：接口返回空列表，前端显示提示并继续使用样例岗位。

## 部署上线

两端分开部署，顺序建议：先部署后端拿到域名，再构建前端。

### 1. 后端（Render / Railway / 任意 VPS）

- Root Directory：`server`
- Build Command：`npm install && npm run build`
- Start Command：`npm start`
- 环境变量：
  - `CORS_ORIGIN`：前端域名，如 `https://zhitu.example.com`（多个用逗号分隔；留空表示允许所有来源）
  - `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`：可选
  - `PORT`：由平台自动注入时无需设置

VPS 方式：

```bash
cd server
npm ci
npm run build
CORS_ORIGIN=https://zhitu.example.com npm start
```

### 2. 前端（Vercel / Netlify / 任意静态托管）

- Root Directory：`web`
- Build Command：`npm run build`
- Output Directory：`out`
- 环境变量（**构建时生效**）：
  - `NEXT_PUBLIC_API_BASE_URL=https://<后端域名>`

静态导出产物是纯 HTML/CSS/JS，可放在 CDN、对象存储或 Nginx 上。注意 `NEXT_PUBLIC_*` 变量在构建时内联，修改后端地址后需要重新构建。

Nginx 参考（同时反代前端静态文件与后端 API，可避免跨域）：

```nginx
location /api/ { proxy_pass http://127.0.0.1:8787; }
location /     { root /var/www/zhitu; try_files $uri $uri/ /index.html; }
```

若采用同域反代方案，前端构建时把 `NEXT_PUBLIC_API_BASE_URL` 设为空字符串即可走相对路径。

## 页面与路由

| 路由 | 作用 |
|---|---|
| `/` | 工作台：进度、下一步建议、证据账本 |
| `/interview` | 初始访谈：5 步 + Agent 动态追问 |
| `/explore` | 情景探索：4 类情景 × 3 节点，选择 → 理由 → 反事实 |
| `/profile` | 证据画像：5 维度 / 23 面向，支持撤回与手动补证 |
| `/tasks` | 真实任务：4 个 20–30 分钟任务与反思记录 |
| `/report` | 探索报告：优先级、冲突、未知、证据附录，可打印 PDF |
| `/matching` | 学习辅助：职业路径 / 技能测评 / 学习路径（岗位取自探索报告） |
| `/method` | 方法论、风险与边界、验证计划 |

右上角「示例」可一键填充完整演示数据，便于评审。

## 设计约束（不做什么）

- 不输出「你适合成为××」的确定性结论，只给探索优先级与证据。
- 不把情景选择当作真实行为：同时记录「应该怎么做 / 实际会怎么做」，并用反事实与真实任务交叉验证。
- 没有正确选项、人格称号或职业等级奖励。
- 没有证据的面向保持「未知」，不用平均值补齐。
- LLM 只提出候选证据，由程序校验来源、字段与强度；用户可以撤回任何一条。
- 后端不可用时前端仍可完成本地流程，只有 Agent 对话与服务端重写会降级。

## 数据与隐私

所有探索记录只写入浏览器 `localStorage`（键名 `zhitu_v3`），不上传服务器；「实习与岗位」顶部是采集脚本从牛客、智联、猎聘公开列表页取到的岗位线索，只含标题、公司、城市、薪资与原始链接，不含 HR 联系方式；页面下方的 20 条为结构对齐的**样例数据**，用于演示粗排逻辑。后端无数据库、不记录用户内容（除非模型服务商自身的日志策略）。后续接入账号体系时，需要补充数据库、鉴权、数据删除与合规评估。

## 边界

本项目是产品与交互原型，不是经过心理测量学验证的测评工具。情景选择、画像分数与岗位匹配度只用于支持反思和下一步行动，不能预测长期职业表现。详细说明见 `/method`。

