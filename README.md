# 拾光笔记

Furina 的个人博客 · 极简、干净，深色与白天主题分别使用两套动态视频壁纸；支持手机阅读。

这是一个用 **Node.js + Markdown** 生成的静态博客：

- 写文章只需要编辑 `content/posts/` 里的 `.md` 文件；
- 不需要数据库，也不需要登录后台；
- 构建结果是纯静态网页，可以免费部署到 GitHub Pages、Cloudflare Pages 等平台；
- 不加载外部字体、统计脚本或追踪代码，所有资源都在本地。

## 现在就能看

本地预览已经启动过：打开 <http://127.0.0.1:4321/>。

如果预览没有运行，在项目目录执行：

```powershell
npm run dev
```

然后浏览器打开 <http://127.0.0.1:4321/>。保持终端窗口开着，按 `Ctrl+C` 停止。

> 首次使用前如果还没装依赖，先运行 `npm install`。本项目目前已经安装好了。

## 写一篇新文章

### 方法一：用命令创建

```powershell
npm run new -- "我的第一篇周记"
```

它会在 `content/posts/` 里生成一个带模板的 Markdown 文件。打开文件修改标题、标签、日期和正文即可。

### 方法二：复制一篇示例

把 `content/posts/` 里的任意一篇 `.md` 复制一份，改一个文件名，再改内容。

### 文章开头怎么写

每篇文章最上面都需要一小段 frontmatter：

```yaml
---
title: "文章标题"
date: "2026-12-31"
tags: ["学习笔记", "方法"]
description: "用一两句话介绍这篇文章。"
featured: false
---
```

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 文章标题 |
| `date` | 是 | 发布日期，格式 `YYYY-MM-DD` |
| `tags` | 否 | 标签数组，一个或多个 |
| `description` | 否 | 首页和分享时显示的摘要 |
| `featured` | 否 | `true` 时文章会带上“精选”标记 |
| `draft` | 否 | `true` 时不会生成这篇文章 |

文件名就是文章网址的一部分：`content/posts/my-week.md` 会生成
`dist/posts/my-week.html`。

## 修改博客信息

打开 `src/site.mjs`：

- `title` / `author`：博客名和作者名；
- `description`：站点简介和搜索引擎描述；
- `hero`：首页主标题和开场白；
- `about`：关于页的全部文案；
- `url`：正式发布后的网址（用于 sitemap、canonical 链接和分享图）。

颜色、字体和圆角在 `src/styles.css` 顶部：

- 浅色变量在 `:root { ... }`；
- 暗色变量在 `html[data-theme="dark"] { ... }`。

## 背景主题与壁纸素材

深色主题（默认）使用「星丝揽月」视频壁纸，白天/浅色主题使用《龙族》上杉绘梨衣「世界很温柔」视频壁纸，文件都放在 `public/background/`：

- `bg-loop.mp4`：1600×1066、30fps、约 20 秒的静音循环视频（由原 4K 60fps 壁纸压缩，7.5 MB）
- `bg-loop-mobile.mp4`：手机专用的 960×640、30fps 轻量版循环视频（约 2.8 MB）
- `bg-poster.webp`：视频封面 / 省流模式和“减少动态效果”模式使用的静态背景
- `day-loop.mp4`：白天主题背景，1600×900、30fps、约 30 秒的静音循环视频（由创意工坊 3314492008 的 4K 60fps 壁纸压缩，约 4.1 MB）
- `day-loop-mobile.mp4`：手机专用的 960×540、30fps 轻量版白天视频（约 1.5 MB）
- `day-poster.webp`：白天视频的首帧封面 / 省流模式和“减少动态效果”模式使用的静态背景（约 92 KB）

为了让首页文字不遮住人物，白天视频和封面做了水平镜像，绘梨衣会出现在画面右侧。
右上角的主题按钮可以在「星丝揽月 · 深色主题」和「世界很温柔 · 白天主题」之间切换；白天主题在首页、文章页、标签页、关于页和 404 页都使用同一段绘梨衣视频作为底层背景，只叠加更轻的玫瑰色柔光遮罩和半透明面板来保证文字可读，让视频在整站都清晰可见。
电脑端和手机端都会自动播放当前主题的静音循环视频（手机加载更小的版本）；
开启“减少动态效果”或浏览器的省流模式时，只显示封面图，不加载视频。

## 图片和代码

把图片放进 `public/images/`，在文章里用相对路径引用：

```markdown
![图片说明](../images/your-image.png)
```

代码块用三个反引号包起来，支持 GFM 表格、任务列表、引用和脚注。
文章页的代码块会自动带上“复制”按钮，右侧目录根据 `##` / `###` 标题自动生成。

## 构建与发布

```powershell
npm run build
```

构建结果会出现在 `dist/` 文件夹：

```text
dist/
├─ index.html            首页
├─ about.html            关于页
├─ tags/
│  ├─ index.html         全部标签
│  └─ 学习笔记.html       某个标签下的文章
├─ posts/
│  └─ hello-shiguang.html
├─ assets/               样式与脚本
├─ images/               文章图片
├─ sitemap.xml           sitemap 站点地图
├─ og-cover.jpg          首页分享封面图
├─ favicon.svg
├─ robots.txt
└─ 404.html
```

整个站点使用相对路径，`dist/` 里的文件可以直接部署到任何静态主机的子目录。

### 已上线：GitHub Pages

- **线上地址**：<https://15152551837.github.io/shiguang-notes/>
- **仓库地址**：<https://github.com/15152551837/shiguang-notes>
- **源码分支**：`main`
- **网站分支**：`gh-pages`（由 `npm run deploy` 自动生成并推送）

发布或更新线上内容只需要在项目目录运行：

```powershell
npm run deploy
```

它会重新构建博客，把 `dist/` 的内容提交到 `gh-pages` 分支并推送，GitHub Pages 会自动更新。
主分支的源码可以另外用 `git add .`、`git commit -m "更新博客"`、`git push` 保存。

`src/site.mjs` 里的 `url` 已经改成正式网址。若以后绑定自定义域名，记得同时更新它。

## 项目结构

```text
├─ content/posts/        你的 Markdown 文章（主要编辑这里）
├─ public/               原样复制到 dist 的静态文件
│  ├─ background/        深色与白天的视频背景和封面图
│  ├─ images/            文章图片
│  ├─ og-cover.jpg       首页分享封面图（1200×630）
│  └─ robots.txt         搜索引擎抓取说明
├─ scripts/
│  ├─ build.mjs          把 Markdown 生成为 HTML / sitemap / 分享信息
│  ├─ dev.mjs            构建 + 本地预览 + 保存自动重建
│  ├─ serve.mjs          零依赖静态文件服务器
│  ├─ new-post.mjs       新建文章模板
│  └─ deploy-pages.mjs   构建并发布到 GitHub Pages 的 gh-pages 分支
├─ src/
│  ├─ site.mjs           站点配置与关于页文案
│  ├─ styles.css         全套样式（浅色/暗色 + 响应式）
│  └─ app.js             主题切换、阅读进度、目录高亮、复制代码
├─ dist/                 构建产物（自动生成，可删除后重建）
└─ package.json
```

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动本地预览并监听内容改动 |
| `npm run build` | 只生成一次静态站点到 `dist/` |
| `npm run preview` | 仅启动静态服务器（需要先 build） |
| `npm run new -- "标题"` | 新建一篇 Markdown 文章 |
| `npm run deploy` | 重新构建并发布到 GitHub Pages |

换端口启动：

```powershell
$env:PORT=4322; npm run dev
```

## 已做的细节

- 首页：站点介绍、Hero 区、文章列表、标签云、博主小卡片；
- 文章页：自动阅读时长、目录、阅读进度条、代码块复制按钮、上下篇导航；
- 标签页：全部标签卡片 + 每个标签的独立文章列表；
- 关于页：博主介绍、写作方向、本站档案和寄语；
- 背景主题：深色主题使用星丝揽月动态视频壁纸，白天主题整站使用《龙族》上杉绘梨衣·世界很温柔动态视频壁纸（水平镜像以避开左侧文字）+ 更轻的玫瑰柔光与半透明面板；白天主题不使用大面积背景模糊，视频在页面稳定后再启动，手机轻量版视频与减少动态效果时的静态封面回退都保留；选择保存在浏览器本地；
- 手机适配：窄屏自动单列布局，表格可横向滚动；
- 无障碍：语义化结构、跳过导航链接、键盘焦点样式、`prefers-reduced-motion`；
- 其他：sitemap、canonical、Open Graph / Twitter 分享信息、分享封面图、404 页、favicon；CSS/JS 自动带内容哈希，更新后不容易吃旧缓存。
