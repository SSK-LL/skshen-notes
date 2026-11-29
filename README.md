# SKSHEN · 自动化技术笔记

个人技术积累站点，域名：**skssk.abrdns.com**（ClouDNS 免费子域名）

纯静态网站：HTML + CSS + JS，文章用 Markdown 写，**不需要任何编译工具**。

## 目录结构

```
网站/
├─ index.html        首页
├─ notes.html        笔记列表（领域筛选 + 搜索）
├─ post.html         文章阅读页（?p=文件名）
├─ about.html        关于我
├─ assets/
│  ├─ style.css      样式（颜色变量在文件开头）
│  ├─ app.js         站点逻辑（站名、域名在 SITE 里改）
│  └─ vendor/        marked（Markdown 渲染）、highlight.js（代码高亮）
├─ posts/
│  ├─ index.js       ★ 文章索引 + 技术领域定义
│  ├─ _template.md   写作模板
│  └─ *.md           文章正文
├─ CNAME             GitHub Pages 自定义域名
├─ 本地预览.bat       本地预览（双击）
└─ 网站域名.txt
```

## 写一篇新笔记

1. 复制 `posts/_template.md`，改名为英文短名，例如 `posts/plc-heartbeat.md`
2. 打开 `posts/index.js`，在 `POSTS` 数组**最前面**加一条：

```js
{
  slug: "plc-heartbeat",           // 与文件名一致（不含 .md）
  title: "PLC 心跳检测的几种做法",
  date: "2026-12-01",
  domain: "comm",                  // comm / daq / motion / vision / mes / line
  tags: ["PLC", "通讯"],
  summary: "一两句话摘要，显示在列表里。"
},
```

3. 图片放到 `posts/img/` 下，Markdown 里写 `![说明](posts/img/xxx.png)`

## 本地预览

直接双击 HTML 能看首页和列表，但**文章正文需要通过服务器访问**（浏览器禁止页面读取本地 .md 文件）。

双击 **`本地预览.bat`**，会在 http://localhost:8080 启动预览并自动打开浏览器。

## 部署上线（GitHub Pages，免费 + 自动 HTTPS）

### 1. 推到 GitHub

```bash
cd "J:\Claude项目\网站"
git init
git add .
git commit -m "init site"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

### 2. 开启 Pages

仓库 → **Settings → Pages** → Source 选 `Deploy from a branch`，Branch 选 `main` / `(root)` → Save。
**Custom domain** 填 `skssk.abrdns.com`（仓库里已有 CNAME 文件，一般会自动填好）。

### 3. 在 ClouDNS 配置解析

登录 ClouDNS → DNS Hosting → 点开 `skssk.abrdns.com` 这个 Zone，添加 4 条 **A 记录**（Host 留空，代表域名本身）：

| Type | Host | Points to |
|---|---|---|
| A | (空) | 185.199.108.153 |
| A | (空) | 185.199.109.153 |
| A | (空) | 185.199.110.153 |
| A | (空) | 185.199.111.153 |

可选：再加一条 `CNAME`，Host 填 `www`，指向 `<你的用户名>.github.io`。

> 根域名不能用 CNAME，所以这里用 A 记录。

### 4. 等待生效

DNS 生效一般几分钟到几小时。回到 GitHub Pages 设置页，DNS 检查通过后勾选 **Enforce HTTPS**。

之后每次写完文章，`git add . && git commit -m "新笔记" && git push`，一两分钟后网站自动更新。

### 其他部署方式

- **Cloudflare Pages / Netlify / Vercel**：连接 GitHub 仓库，构建命令留空、输出目录填 `/`，再按平台提示在 ClouDNS 加记录
- **自己的服务器**：把整个目录拷到 Nginx / IIS 的站点根目录即可，ClouDNS 加一条 A 记录指向服务器 IP

## 注意

- 免费子域名在国内部分网络可能解析不稳定；如果以后要长期用，可以买一个便宜的独立域名，换掉 `CNAME` 文件和 `assets/app.js` 里的 `SITE.domain` 即可。
- 写现场经验时注意脱敏，不要出现客户名称、图纸、内部 IP 等信息。
