import path from 'node:path';
import { watch } from 'node:fs';
import { build, projectRoot } from './build.mjs';
import { startServer } from './serve.mjs';

await build();
const server = await startServer();

let building = false;
let queued = false;
let timer = null;

async function rebuild() {
  if (building) {
    queued = true;
    return;
  }
  building = true;
  try {
    await build();
    const now = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    console.log(`[拾光笔记] 检测到改动，已重新生成 · ${now}`);
  } catch (error) {
    console.error(`[拾光笔记] 重新生成失败：${error.message}`);
  } finally {
    building = false;
  }
  if (queued) {
    queued = false;
    await rebuild();
  }
}

function scheduleRebuild() {
  clearTimeout(timer);
  timer = setTimeout(() => void rebuild(), 180);
}

let watching = 0;
for (const dir of [
  path.join(projectRoot, 'content'),
  path.join(projectRoot, 'src'),
  path.join(projectRoot, 'public'),
]) {
  try {
    watch(dir, { recursive: true }, (event, filename) => {
      if (!filename) return;
      if (/~$|\.tmp$|\.swp$/.test(filename)) return;
      scheduleRebuild();
    });
    watching += 1;
  } catch (error) {
    console.warn(`[拾光笔记] 无法监听 ${dir} 的改动：${error.message}`);
  }
}

if (watching) {
  console.log('[拾光笔记] 正在监听 content/、src/ 与 public/，保存后刷新浏览器即可看到更新。');
}

process.on('SIGINT', () => {
  server.close();
  process.exit(0);
});
