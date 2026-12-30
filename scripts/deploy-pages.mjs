import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, projectRoot } from './build.mjs';

// 把 dist/ 的内容发布到 GitHub 的 gh-pages 分支。
// 主分支只保存源码，线上分支只保存构建后的 HTML / CSS / JS。

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: projectRoot, encoding: 'utf8', ...options });
}

async function deploy() {
  await build();

  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'shiguang-pages-'));
  const workTree = path.join(tmpRoot, 'site');
  const indexFile = path.join(tmpRoot, 'index');

  try {
    await fs.cp(path.join(projectRoot, 'dist'), workTree, { recursive: true });
    // 告诉 GitHub Pages 不要用 Jekyll 处理这些已经生成好的文件。
    await fs.writeFile(path.join(workTree, '.nojekyll'), '');

    const env = { ...process.env, GIT_INDEX_FILE: indexFile, GIT_WORK_TREE: workTree };
    git(['add', '-A', '-f'], { env, stdio: 'inherit' });
    const tree = git(['write-tree'], { env }).trim();

    let parent = null;
    try {
      parent = git(['rev-parse', '--verify', 'refs/heads/gh-pages'], {
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      // 第一次部署时还没有 gh-pages 分支。
    }

    const args = [
      'commit-tree',
      tree,
      '-m',
      `Deploy shiguang-notes · ${new Date().toISOString()}`,
    ];
    if (parent) args.push('-p', parent);
    const commit = git(args).trim();

    console.log('[deploy] 正在推送构建结果到 GitHub 的 gh-pages 分支 ...');
    git(['push', '-f', 'origin', `${commit}:refs/heads/gh-pages`], { stdio: 'inherit' });
    git(['update-ref', 'refs/heads/gh-pages', commit]);

    console.log('[deploy] 部署成功！');
    console.log('[deploy] 线上地址：https://15152551837.github.io/shiguang-notes/');
  } finally {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
}

deploy().catch((error) => {
  console.error(`[deploy] 部署失败：${error.message || error}`);
  process.exitCode = 1;
});
