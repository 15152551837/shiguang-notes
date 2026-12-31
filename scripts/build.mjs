import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import matter from 'gray-matter';
import { marked } from 'marked';
import { site } from '../src/site.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const projectRoot = path.resolve(__dirname, '..');

const postsDir = path.join(projectRoot, 'content', 'posts');
const distDir = path.join(projectRoot, 'dist');
const srcDir = path.join(projectRoot, 'src');
const publicDir = path.join(projectRoot, 'public');
let cssAssetFile = 'styles.css';
let jsAssetFile = 'app.js';

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return char;
    }
  });

function absoluteUrl(pathname = '') {
  const base = `${String(site.url).replace(/\/+$/, '')}/`;
  return new URL(String(pathname).replace(/^\/+/, ''), base).href;
}

function decodeEntities(value = '') {
  return value
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

const htmlToText = (html = '') =>
  decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

function formatDate(date, style = 'dot') {
  const [year, month, day] = date.split('-').map(Number);
  if (style === 'cn') return `${year} 年 ${month} 月 ${day} 日`;
  if (style === 'long') {
    const monthName = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ][month - 1];
    return `${monthName} ${day}, ${year}`;
  }
  return `${year}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}`;
}

function normalizeDate(value, file) {
  let raw = value;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    raw = raw.toISOString().slice(0, 10);
  }
  raw = String(raw ?? '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new Error(`[${file}] frontmatter 的 date 需要是 YYYY-MM-DD，例如 "2026-12-28"。`);
  }
  const [year, month, day] = raw.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new Error(`[${file}] date 不是一个真实存在的日期：${raw}`);
  }
  return raw;
}

function normalizeTags(value) {
  if (value == null) return [];
  const source = Array.isArray(value) ? value : String(value).split(/[,，]/);
  return [...new Set(source.map((tag) => String(tag).trim()).filter(Boolean))];
}

function tagSlug(tag) {
  const slug = String(tag)
    .trim()
    .toLowerCase()
    .replace(/[\\/:*?"<>|#%]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return slug || 'tag';
}

function tagHref(root, tag) {
  return `${root}tags/${encodeURIComponent(tagSlug(tag))}.html`;
}

function estimateReadingTime(markdown) {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_|\-]/g, ' ');
  const cjk = (plain.match(/[\u3400-\u9fff]/g) || []).length;
  const latin = (plain.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.ceil(cjk / 300 + latin / 220));
}

function deriveExcerpt(markdown) {
  const plain = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 86 ? `${plain.slice(0, 86)}…` : plain;
}

/* ------------------------------------------------------------------ */
/*  Icons                                                               */
/* ------------------------------------------------------------------ */

const icons = {
  mark: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.4" fill="currentColor"/><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 2.6v2.3M12 19.1v2.3M2.6 12h2.3M19.1 12h2.3M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/></g></svg>`,
  sun: `<svg class="icon icon-sun" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/></svg>`,
  moon: `<svg class="icon icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 14.6A8.5 8.5 0 0 1 9.4 3.8a8.5 8.5 0 1 0 10.8 10.8Z"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  arrowUpRight: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>`,
  spark: `<svg class="spark" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 1.8c.8 5.7 4.5 9.4 10.2 10.2-5.7.8-9.4 4.5-10.2 10.2C11.2 16.5 7.5 12.8 1.8 12 7.5 11.2 11.2 7.5 12 1.8Z" fill="currentColor"/></svg>`,
};

/* ------------------------------------------------------------------ */
/*  Markdown → HTML                                                    */
/* ------------------------------------------------------------------ */

marked.setOptions({ gfm: true, breaks: false });

async function renderMarkdown(markdown) {
  let html = (await marked.parse(markdown)).trim();

  // Wide tables should scroll on a phone instead of stretching the page.
  html = html
    .replace(/<table>/g, '<div class="table-wrap"><table>')
    .replace(/<\/table>/g, '</table></div>');

  // External links open in a new tab.
  html = html.replace(
    /<a href="(https?:\/\/[^"]+)"/g,
    '<a href="$1" target="_blank" rel="noopener noreferrer"',
  );

  // Give every h2/h3 a stable id for the table of contents.
  const headings = [];
  html = html.replace(/<h([23])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>/g, (match, level, inner) => {
    const id = `section-${headings.length + 1}`;
    const text = htmlToText(inner);
    headings.push({ id, text, level: Number(level) });
    return `<h${level} id="${id}">${inner}<a class="heading-anchor" href="#${id}" aria-label="本节链接">#</a></h${level}>`;
  });

  html = html.replace(/<img /g, '<img loading="lazy" ');

  return { html, headings };
}

/* ------------------------------------------------------------------ */
/*  Load posts                                                         */
/* ------------------------------------------------------------------ */

async function loadPosts() {
  let filenames;
  try {
    filenames = (await fs.readdir(postsDir)).filter((name) => name.toLowerCase().endsWith('.md'));
  } catch (error) {
    throw new Error(`找不到文章目录 ${postsDir}：${error.message}`);
  }

  const posts = [];
  const slugs = new Set();

  for (const file of filenames.sort()) {
    const raw = await fs.readFile(path.join(postsDir, file), 'utf8');
    let parsed;
    try {
      parsed = matter(raw);
    } catch (error) {
      throw new Error(`[${file}] frontmatter 解析失败：${error.message}`);
    }
    const data = parsed.data || {};
    if (data.draft === true) continue;

    const title = String(data.title ?? '').trim();
    if (!title) throw new Error(`[${file}] 缺少 title。`);

    let slug = String(data.slug ?? path.basename(file, path.extname(file))).trim();
    slug = slug.replace(/[\\/:*?"<>|#%\s]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!slug) throw new Error(`[${file}] 文件名或 slug 不能为空。`);
    if (slug !== path.basename(file, path.extname(file))) {
      // A custom slug is allowed, but it must not collide with another article.
    }
    if (slugs.has(slug)) throw new Error(`文章 slug 重复：${slug}（来自 ${file}）`);
    slugs.add(slug);

    const date = normalizeDate(data.date, file);
    const tags = normalizeTags(data.tags);
    const description = String(data.description ?? '').trim() || deriveExcerpt(parsed.content);
    const { html, headings } = await renderMarkdown(parsed.content);

    posts.push({
      title,
      slug,
      date,
      timestamp: Date.parse(`${date}T00:00:00+08:00`),
      tags,
      description,
      featured: data.featured === true,
      readingTime: estimateReadingTime(parsed.content),
      html,
      headings,
      sourceFile: file,
    });
  }

  posts.sort((a, b) => b.timestamp - a.timestamp || a.title.localeCompare(b.title, 'zh-Hans-CN'));
  return posts;
}

function collectTags(posts) {
  const tags = new Map();
  for (const post of posts) {
    for (const tag of post.tags) {
      if (!tags.has(tag)) tags.set(tag, []);
      tags.get(tag).push(post);
    }
  }
  return new Map([...tags.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'zh-Hans-CN')));
}

/* ------------------------------------------------------------------ */
/*  Shared layout                                                      */
/* ------------------------------------------------------------------ */

function renderHeader(root, active = '') {
  const link = (key, href, label) => {
    const current = active === key;
    return `<a href="${root}${href}"${current ? ' class="is-active" aria-current="page"' : ''}>${label}</a>`;
  };

  return `
  <header class="site-header" data-site-header>
    <div class="container header-inner">
      <a class="brand" href="${root}index.html" aria-label="${escapeHtml(site.title)}首页">
        <span class="brand-mark" aria-hidden="true">${icons.mark}</span>
        <span class="brand-text">
          <span class="brand-name">${escapeHtml(site.title)}</span>
          <span class="brand-byline">${escapeHtml(site.author)} · since ${site.since}</span>
        </span>
      </a>
      <nav class="site-nav" aria-label="主导航">
        ${link('home', 'index.html', '首页')}
        ${link('tags', 'tags/index.html', '标签')}
        ${link('about', 'about.html', '关于')}
      </nav>
      <button class="theme-toggle" type="button" data-theme-toggle aria-label="切换到深色模式" title="切换深浅色主题">
        ${icons.moon}${icons.sun}
      </button>
    </div>
  </header>`;
}

function renderFooter(root) {
  const year = new Date().getFullYear();
  const years = year === site.since ? `${year}` : `${site.since}–${year}`;
  return `
  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="footer-brand">
        <span class="footer-sun" aria-hidden="true">${icons.mark}</span>
        <span>© ${years} ${escapeHtml(site.title)} · 把日子写成有迹可循的光。</span>
      </div>
      <div class="footer-links">
        <a href="#top">回到顶部 ↑</a>
      </div>
    </div>
  </footer>`;
}

function layout({
  title,
  description,
  root = './',
  active = '',
  bodyClass = '',
  readingBar = false,
  pagePath,
  ogType = 'website',
  ogImage = 'og-cover.jpg',
  noindex = false,
  body,
}) {
  const pageTitle = title || `${site.title} · ${site.description}`;
  const desc = description || site.description;
  const progress = readingBar
    ? '<div class="reading-progress" aria-hidden="true"><span data-reading-progress></span></div>'
    : '';
  const canonical = pagePath !== undefined ? absoluteUrl(pagePath) : '';
  const canonicalLinks = canonical
    ? `  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
`
    : '';
  const robotsMeta = noindex ? '  <meta name="robots" content="noindex">\n' : '';
  const ogImageUrl = absoluteUrl(ogImage);

  return `<!doctype html>
<html lang="zh-CN" data-theme="dark">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#08060c">
  <meta name="description" content="${escapeHtml(desc)}">
  <meta name="author" content="${escapeHtml(site.author)}">
  <meta name="keywords" content="${escapeHtml(site.keywords.join(','))}">
${canonicalLinks}  <meta property="og:site_name" content="${escapeHtml(site.title)}">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(`${site.title} · ${site.description}`)}">
  <meta property="og:locale" content="zh_CN">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(desc)}">
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}">
${robotsMeta}  <title>${escapeHtml(pageTitle)}</title>
  <link rel="icon" type="image/svg+xml" href="${root}favicon.svg">
  <script>
    (() => {
      try {
        const saved = localStorage.getItem('shiguang-theme-v2');
        document.documentElement.dataset.theme = saved === 'light' ? 'light' : 'dark';
      } catch {}
    })();
  </script>
  <link rel="stylesheet" href="${root}assets/${cssAssetFile}">
</head>
<body id="top" class="${bodyClass}">
  <a class="skip-link" href="#main">跳到正文</a>
  <div class="video-bg video-bg--dark" aria-hidden="true" style="background-image:url('${root}background/bg-poster.webp')">
    <video class="video-bg__media" data-bg-video="dark" data-src="${root}background/bg-loop.mp4" data-src-mobile="${root}background/bg-loop-mobile.mp4" muted loop playsinline preload="none" tabindex="-1"></video>
    <div class="video-bg__shade"></div>
  </div>
  <div class="video-bg video-bg--day" aria-hidden="true" style="background-image:url('${root}background/day-poster.webp')">
    <video class="video-bg__media" data-bg-video="light" data-src="${root}background/day-loop.mp4" data-src-mobile="${root}background/day-loop-mobile.mp4" muted loop playsinline preload="none" tabindex="-1"></video>
    <div class="video-bg__shade"></div>
  </div>
  ${progress}
  ${renderHeader(root, active)}
  <main id="main">
${body}
  </main>
  ${renderFooter(root)}
  <script src="${root}assets/${jsAssetFile}" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------ */
/*  Components                                                         */
/* ------------------------------------------------------------------ */

function renderTagLink(tag, root) {
  return `<a class="tag" href="${tagHref(root, tag)}">${escapeHtml(tag)}</a>`;
}

// 让中文标题优先在标点处换行，避免把“文章”“想象”这样的词拆到两行。
function formatTitle(title) {
  const parts = String(title)
    .split(/(?<=[，。！？；：、,.!?;:])/u)
    .map((part, index) => (index === 0 ? part : part.trimStart()))
    .filter(Boolean);
  return parts.map((part) => `<span class="title-phrase">${escapeHtml(part)}</span>`).join('');
}

function renderPostItem(post, index, root) {
  const tags = post.tags.map((tag) => renderTagLink(tag, root)).join('');
  return `
<article class="post-item fade-up" style="--i:${index - 1}">
  <div class="post-number" aria-hidden="true">${String(index).padStart(2, '0')}</div>
  <div class="post-main">
    <div class="post-meta">
      <time datetime="${post.date}">${formatDate(post.date)}</time>
      <span class="meta-dot" aria-hidden="true"></span>
      <span>${post.readingTime} 分钟阅读</span>
      ${post.featured ? '<span class="featured-label">精选</span>' : ''}
    </div>
    <h3 class="post-title"><a href="${root}posts/${post.slug}.html">${formatTitle(post.title)}</a></h3>
    <p class="post-excerpt">${escapeHtml(post.description)}</p>
    <div class="post-tags">${tags}</div>
  </div>
  <div class="post-arrow" aria-hidden="true">${icons.arrowUpRight}</div>
</article>`;
}

/* ------------------------------------------------------------------ */
/*  Pages                                                              */
/* ------------------------------------------------------------------ */

function buildHome(posts, tags) {
  const latest = posts[0];
  const directions = site.directions.map((name) => {
    if (tags.has(name)) {
      return `<li><a href="${tagHref('./', name)}">${escapeHtml(name)}</a></li>`;
    }
    return `<li><span>${escapeHtml(name)}</span></li>`;
  }).join('');

  const tagCloud = [...tags.keys()].map((tag) => renderTagLink(tag, './')).join('');

  const body = `
    <section class="hero container" aria-labelledby="hero-title">
      <div class="hero-copy fade-up" style="--i:0">
        <p class="eyebrow">${escapeHtml(site.hero.eyebrow)}</p>
        <h1 id="hero-title">${site.hero.titleHtml}</h1>
        <p class="hero-lead">${escapeHtml(site.hero.lead)}</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="#latest">开始阅读 ${icons.arrow}</a>
          <a class="btn btn-ghost" href="./about.html">认识 Furina</a>
        </div>
        <ul class="hero-facts" aria-label="博客数据">
          <li><strong>${posts.length}</strong><span>篇笔记</span></li>
          <li><strong>${tags.size}</strong><span>个标签</span></li>
          <li><strong>${latest ? formatDate(latest.date) : '—'}</strong><span>最近更新</span></li>
        </ul>
      </div>
    </section>

    <div class="container">
      <div class="topic-strip fade-up" style="--i:2">
        <span class="topic-label">这里会写到</span>
        <ul>${directions}</ul>
      </div>
    </div>

    <section class="home-body container" id="latest" aria-labelledby="latest-title">
      <div class="home-main">
        <header class="section-head">
          <div>
            <p class="section-kicker">LATEST NOTES</p>
            <h2 id="latest-title">最近写下的</h2>
          </div>
          <span class="section-count">${posts.length} 篇笔记</span>
        </header>
        <div class="post-list">
          ${posts.map((post, index) => renderPostItem(post, index + 1, './')).join('')}
        </div>
        <p class="list-end">— 更多文字，正在路上 —</p>
      </div>

      <aside class="home-aside" aria-label="关于博主与标签">
        <section class="aside-card aside-card--dark fade-up" style="--i:2">
          <div class="mini-about-head">
            <span class="avatar" aria-hidden="true">${escapeHtml(site.authorInitial)}</span>
            <div>
              <p class="overline">ABOUT ME</p>
              <h3>${escapeHtml(site.author)}</h3>
            </div>
          </div>
          <p class="mini-about-text">你好，我是 Furina。一个喜欢把想法写下来的人。这里记录我的学习、实践与生活。</p>
          <a class="text-link text-link--light" href="./about.html">更完整的自我介绍 <span aria-hidden="true">→</span></a>
        </section>

        <section class="aside-card fade-up" style="--i:3">
          <p class="overline">EXPLORE</p>
          <h3 class="aside-title">循着标签逛逛</h3>
          <div class="tag-cloud">${tagCloud}</div>
          <a class="text-link" href="./tags/index.html">全部标签 <span aria-hidden="true">→</span></a>
        </section>
      </aside>
    </section>

    <section class="home-quote fade-up" aria-label="博客寄语">
      <span class="home-quote-mark" aria-hidden="true">“</span>
      <p>${site.homeQuote.textHtml}</p>
      <span class="home-quote-by">— ${escapeHtml(site.homeQuote.byline)}</span>
    </section>
  `;

  return layout({
    title: `${site.title} · ${site.author} 的个人博客`,
    description: site.description,
    root: './',
    pagePath: '',
    ogType: 'website',
    active: 'home',
    bodyClass: 'page-home',
    body,
  });
}

function buildTagsIndex(posts, tags) {
  const cards = [...tags.entries()].map(([tag, list], index) => `
    <a class="tag-card fade-up" style="--i:${index}" href="./${encodeURIComponent(tagSlug(tag))}.html">
      <span class="tag-card-hash" aria-hidden="true">#</span>
      <span class="tag-card-copy">
        <span class="tag-card-name">${escapeHtml(tag)}</span>
        <span class="tag-card-count">${list.length} 篇笔记</span>
      </span>
      <span class="tag-card-arrow" aria-hidden="true">↗</span>
    </a>`).join('');

  const body = `
    <section class="page-hero container fade-up">
      <p class="eyebrow">TOPICS &amp; TAGS</p>
      <h1>沿着标签，<br>找到你想读的。</h1>
      <p class="page-lead">一个标签就是一扇小窗。这里有 ${tags.size} 个话题，${posts.length} 篇笔记，慢慢逛。</p>
    </section>

    <section class="container tags-index-section" aria-label="全部标签">
      <div class="tag-grid">${cards}</div>
    </section>

    <section class="container tags-all-posts" aria-labelledby="all-posts-title">
      <header class="section-head">
        <div>
          <p class="section-kicker">ALL NOTES</p>
          <h2 id="all-posts-title">全部笔记</h2>
        </div>
        <span class="section-count">${posts.length} 篇</span>
      </header>
      <div class="post-list">
        ${posts.map((post, index) => renderPostItem(post, index + 1, '../')).join('')}
      </div>
      <p class="back-row"><a class="text-link" href="../index.html">← 返回首页</a></p>
    </section>
  `;

  return layout({
    title: `标签 · ${site.title}`,
    description: `拾光笔记的全部话题标签：${[...tags.keys()].join('、')}`,
    root: '../',
    pagePath: 'tags/',
    active: 'tags',
    bodyClass: 'page-tags',
    body,
  });
}

function buildTagPage(tag, list) {
  const body = `
    <header class="page-hero page-hero--tag container fade-up">
      <nav class="breadcrumbs" aria-label="面包屑">
        <a href="../index.html">首页</a><span class="crumb-sep" aria-hidden="true">/</span>
        <a href="index.html">标签</a><span class="crumb-sep" aria-hidden="true">/</span>
        <span aria-current="page">${escapeHtml(tag)}</span>
      </nav>
      <p class="eyebrow">TAG · 标签</p>
      <h1><span class="tag-hash" aria-hidden="true">#</span>${escapeHtml(tag)}</h1>
      <p class="page-lead">这个标签下，一共有 ${list.length} 篇笔记。</p>
    </header>

    <section class="container tag-posts" aria-label="${escapeHtml(tag)} 标签下的文章">
      <div class="post-list">
        ${list.map((post, index) => renderPostItem(post, index + 1, '../')).join('')}
      </div>
      <p class="back-row"><a class="text-link" href="index.html">← 查看全部标签</a></p>
    </section>
  `;

  return layout({
    title: `#${tag} · ${site.title}`,
    description: `拾光笔记中带有「${tag}」标签的文章，共 ${list.length} 篇。`,
    root: '../',
    pagePath: `tags/${encodeURIComponent(tagSlug(tag))}.html`,
    active: 'tags',
    bodyClass: 'page-tag',
    body,
  });
}

function buildAbout(posts, tags) {
  const about = site.about;
  const topics = about.topics.map((topic, index) => `
    <div class="about-topic fade-up" style="--i:${index}">
      <span class="about-topic-glyph" aria-hidden="true">${escapeHtml(topic.glyph)}</span>
      <div>
        <h3>${escapeHtml(topic.name)}</h3>
        <p>${escapeHtml(topic.text)}</p>
      </div>
    </div>`).join('');

  const body = `
    <section class="about-hero container" aria-labelledby="about-title">
      <div class="about-copy fade-up" style="--i:0">
        <p class="eyebrow">${escapeHtml(about.eyebrow)}</p>
        <h1 id="about-title">${about.titleHtml}</h1>
        <p class="about-lead">${escapeHtml(about.lead)}</p>
      </div>
      <div class="about-badge fade-up" style="--i:1" aria-hidden="true">
        <span class="about-sun"></span>
        <div class="profile-card">
          <span class="avatar avatar--xl">${escapeHtml(site.authorInitial)}</span>
          <p class="profile-name">${escapeHtml(site.author)}</p>
          <p class="profile-role">${escapeHtml(site.title)} · 写作者</p>
          <p class="profile-motto">慢慢写，慢慢成长。</p>
        </div>
        ${icons.spark.replace('class="spark"', 'class="spark spark-c"')}
      </div>
    </section>

    <div class="container about-body">
      <div class="about-main">
        <section class="about-section fade-up">
          <p class="section-kicker">NICE TO MEET YOU</p>
          <h2>关于我</h2>
          ${about.story.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
        </section>

        <section class="about-section fade-up">
          <p class="section-kicker">WHAT I WRITE</p>
          <h2>这里会写什么</h2>
          <div class="about-topics">${topics}</div>
        </section>

        <blockquote class="about-quote fade-up">
          <p>“${escapeHtml(about.closing)}”</p>
        </blockquote>
      </div>

      <aside class="about-side" aria-label="本站信息">
        <section class="info-card fade-up">
          <p class="overline">THIS SITE</p>
          <h3>本站小档案</h3>
          <dl class="about-facts">
            <div><dt>博主</dt><dd>${escapeHtml(site.author)}</dd></div>
            <div><dt>上线</dt><dd>${site.since} 年</dd></div>
            <div><dt>笔记</dt><dd>${posts.length} 篇</dd></div>
            <div><dt>标签</dt><dd>${tags.size} 个</dd></div>
            <div><dt>写作方式</dt><dd>Markdown</dd></div>
          </dl>
        </section>

        <section class="info-card info-card--warm fade-up">
          <h3>${escapeHtml(about.littleNoteTitle)}</h3>
          <p>${escapeHtml(about.littleNote)}</p>
          <a class="text-link" href="./index.html#latest">去读读看 <span aria-hidden="true">→</span></a>
        </section>
      </aside>
    </div>
  `;

  return layout({
    title: `关于 · ${site.title}`,
    description: `关于 ${site.title} 和它的作者 ${site.author}。`,
    root: './',
    pagePath: 'about.html',
    active: 'about',
    bodyClass: 'page-about',
    body,
  });
}

function buildPostPage(post, posts, tags) {
  const index = posts.findIndex((item) => item.slug === post.slug);
  const newer = index > 0 ? posts[index - 1] : null;
  const older = index < posts.length - 1 ? posts[index + 1] : null;
  const tagsHtml = post.tags.map((tag) => renderTagLink(tag, '../')).join('');

  const toc = post.headings.length
    ? `
        <aside class="article-toc" aria-label="文章目录">
          <p class="toc-title">目录 <span>CONTENTS</span></p>
          <ul>
            ${post.headings.map((heading) => `<li class="toc-level-${heading.level}"><a href="#${heading.id}">${escapeHtml(heading.text)}</a></li>`).join('')}
          </ul>
        </aside>`
    : '';

  const postNav = (newer || older)
    ? `
        <nav class="post-nav" aria-label="相邻笔记">
          ${newer
            ? `<a class="post-nav-link post-nav-prev" href="../posts/${newer.slug}.html"><span class="post-nav-label">← 更新的一篇</span><span class="post-nav-title">${formatTitle(newer.title)}</span></a>`
            : '<span class="post-nav-spacer"></span>'}
          ${older
            ? `<a class="post-nav-link post-nav-next" href="../posts/${older.slug}.html"><span class="post-nav-label">更早的一篇 →</span><span class="post-nav-title">${formatTitle(older.title)}</span></a>`
            : '<span class="post-nav-spacer"></span>'}
        </nav>`
    : '';

  const body = `
    <article class="article">
      <header class="article-header container fade-up">
        <nav class="breadcrumbs" aria-label="面包屑">
          <a href="../index.html">首页</a><span class="crumb-sep" aria-hidden="true">/</span>
          <a href="../tags/index.html">笔记</a><span class="crumb-sep" aria-hidden="true">/</span>
          <span aria-current="page">正文</span>
        </nav>
        <div class="article-tags">${tagsHtml}</div>
        <h1>${formatTitle(post.title)}</h1>
        <p class="article-description">${escapeHtml(post.description)}</p>
        <div class="article-meta">
          <span class="avatar avatar--sm" aria-hidden="true">${escapeHtml(site.authorInitial)}</span>
          <div>
            <strong>${escapeHtml(site.author)}</strong>
            <span class="meta-sub"><time datetime="${post.date}">${formatDate(post.date, 'cn')}</time> · ${post.readingTime} 分钟阅读</span>
          </div>
        </div>
      </header>

      <div class="article-layout container${toc ? '' : ' no-toc'}">
        <div class="article-content" data-article-body>
${post.html}
        </div>
        ${toc}
      </div>

      <footer class="article-footer container">
        <div class="article-end" aria-hidden="true"><span></span><i>✦</i><span></span></div>
        <div class="article-footer-tags">
          <span class="footer-tags-label">本文标签</span>
          <div class="post-tags">${tagsHtml}</div>
        </div>
        ${postNav}
        <p class="back-row"><a class="text-link" href="../index.html#latest">← 返回全部笔记</a></p>
      </footer>
    </article>
  `;

  return layout({
    title: `${post.title} · ${site.title}`,
    description: post.description,
    root: '../',
    pagePath: `posts/${post.slug}.html`,
    ogType: 'article',
    active: '',
    bodyClass: 'page-article',
    readingBar: true,
    body,
  });
}

function build404() {
  const base = site.url.replace(/\/+$/, '');
  const body = `
    <section class="not-found container">
      <p class="not-found-code" aria-hidden="true">404</p>
      <p class="eyebrow">LOST IN NOTES</p>
      <h1>这一页，好像走丢了。</h1>
      <p class="not-found-text">它可能被移走了，或者地址写错了一点点。不如回到首页，重新挑一篇读读。</p>
      <a class="btn btn-primary" href="${base}/index.html">回到首页 ${icons.arrow}</a>
    </section>
  `;

  return layout({
    title: `页面未找到 · ${site.title}`,
    description: '页面未找到',
    root: `${base}/`,
    noindex: true,
    active: '',
    bodyClass: 'page-404',
    body,
  });
}

function buildSitemap(posts, tags) {
  const entries = [
    { loc: absoluteUrl(''), lastmod: posts[0]?.date },
    { loc: absoluteUrl('about.html') },
    { loc: absoluteUrl('tags/') },
  ];

  for (const [tag, list] of tags.entries()) {
    entries.push({
      loc: absoluteUrl(`tags/${encodeURIComponent(tagSlug(tag))}.html`),
      lastmod: list[0]?.date,
    });
  }

  for (const post of posts) {
    entries.push({
      loc: absoluteUrl(`posts/${post.slug}.html`),
      lastmod: post.date,
    });
  }

  const urls = entries
    .map(({ loc, lastmod }) => {
      const modified = lastmod ? `\n    <lastmod>${escapeHtml(lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeHtml(loc)}</loc>${modified}\n  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

/* ------------------------------------------------------------------ */
/*  Build                                                              */
/* ------------------------------------------------------------------ */

// 让开发服务器在修改 src/site.mjs 后也能拿到最新文案（ES 模块默认会被缓存）。
async function refreshSite() {
  const fresh = (await import(`../src/site.mjs?t=${Date.now()}`)).site;
  for (const key of Object.keys(site)) delete site[key];
  Object.assign(site, fresh);
}

async function copyDirectory(from, to) {
  let entries = [];
  try {
    entries = await fs.readdir(from, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  await fs.mkdir(to, { recursive: true });
  for (const entry of entries) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) await copyDirectory(source, target);
    else if (entry.isFile()) await fs.copyFile(source, target);
  }
}

export async function build() {
  const started = Date.now();
  await refreshSite();
  const posts = await loadPosts();
  const tags = collectTags(posts);
  const [cssContent, jsContent] = await Promise.all([
    fs.readFile(path.join(srcDir, 'styles.css')),
    fs.readFile(path.join(srcDir, 'app.js')),
  ]);
  const shortHash = (value) => createHash('sha256').update(value).digest('hex').slice(0, 10);
  cssAssetFile = `styles.${shortHash(cssContent)}.css`;
  jsAssetFile = `app.${shortHash(jsContent)}.js`;

  await fs.rm(distDir, { recursive: true, force: true });
  await fs.mkdir(path.join(distDir, 'assets'), { recursive: true });
  await fs.mkdir(path.join(distDir, 'posts'), { recursive: true });
  await fs.mkdir(path.join(distDir, 'tags'), { recursive: true });

  await fs.writeFile(path.join(distDir, 'assets', cssAssetFile), cssContent);
  await fs.writeFile(path.join(distDir, 'assets', jsAssetFile), jsContent);
  await copyDirectory(publicDir, distDir);

  await fs.writeFile(path.join(distDir, 'index.html'), buildHome(posts, tags), 'utf8');
  await fs.writeFile(path.join(distDir, 'about.html'), buildAbout(posts, tags), 'utf8');
  await fs.writeFile(path.join(distDir, 'tags', 'index.html'), buildTagsIndex(posts, tags), 'utf8');
  await fs.writeFile(path.join(distDir, '404.html'), build404(), 'utf8');
  await fs.writeFile(path.join(distDir, 'sitemap.xml'), buildSitemap(posts, tags), 'utf8');

  for (const [tag, list] of tags.entries()) {
    const file = path.join(distDir, 'tags', `${tagSlug(tag)}.html`);
    await fs.writeFile(file, buildTagPage(tag, list), 'utf8');
  }

  for (const post of posts) {
    const file = path.join(distDir, 'posts', `${post.slug}.html`);
    await fs.writeFile(file, buildPostPage(post, posts, tags), 'utf8');
  }

  console.log(`[拾光笔记] 已生成 ${posts.length} 篇文章、${tags.size} 个标签（${Date.now() - started} ms）`);
  console.log(`           输出目录：${distDir}`);
  return { posts, tags };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  build().catch((error) => {
    console.error(`构建失败：${error.message}`);
    process.exitCode = 1;
  });
}
