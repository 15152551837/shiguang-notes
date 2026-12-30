import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(__filename), '..');
const postsDir = path.join(projectRoot, 'content', 'posts');

const title = process.argv.slice(2).join(' ').trim();

if (!title) {
  console.log('用法：npm run new -- "文章标题"');
  console.log('例如：npm run new -- "我的第一篇周记"');
  process.exit(1);
}

const now = new Date();
const pad = (number) => String(number).padStart(2, '0');
const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

let slug = title
  .toLowerCase()
  .replace(/[\\/:*?"<>|#%]+/g, '')
  .replace(/[，。！？、；：“”‘’（）《》【】]/g, '')
  .replace(/\s+/g, '-')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 60);
if (!slug) slug = 'untitled';

let fileName = `${date}-${slug}.md`;
let counter = 2;
while (true) {
  try {
    await fs.access(path.join(postsDir, fileName));
    fileName = `${date}-${slug}-${counter}.md`;
    counter += 1;
  } catch {
    break;
  }
}

const yamlTitle = JSON.stringify(title);
const template = `---
title: ${yamlTitle}
date: "${date}"
tags: ["随笔"]
description: "在这里用一两句话介绍这篇文章。"
---

在这里写正文的第一段。可以先把今天最想记下的一件事写下来。

## 小标题

- 要点一
- 要点二

> 也可以写一句想记住的话。
`;

await fs.mkdir(postsDir, { recursive: true });
await fs.writeFile(path.join(postsDir, fileName), template, 'utf8');

console.log('');
console.log(`  ✦ 已创建：content/posts/${fileName}`);
console.log('    编辑保存即可；如果 npm run dev 正在运行，页面会自动更新。');
console.log('    本地预览：http://127.0.0.1:4321/');
console.log('');
