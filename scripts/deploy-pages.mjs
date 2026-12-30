import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, projectRoot } from './build.mjs';

// 把 dist/ 的内容发布到 GitHub 的 gh-pages 分支。
// 主分支只保存源码，线上分支只保存构建后的 HTML / CSS / JS。

const OWNER_REPO = '15152551837/shiguang-notes';
const PAGES_BRANCH = 'gh-pages';
const API_ROOT = `https://api.github.com/repos/${OWNER_REPO}`;

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: projectRoot, encoding: 'utf8', ...options });
}

function getGitHubToken() {
  if (process.env.GH_TOKEN && process.env.GH_TOKEN.trim()) return process.env.GH_TOKEN.trim();

  const candidates = [
    process.env.GH_BIN,
    process.platform === 'win32' && process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Programs', 'gh', 'gh.exe')
      : null,
    'gh',
  ].filter(Boolean);

  for (const executable of candidates) {
    try {
      const token = execFileSync(executable, ['auth', 'token'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
      if (token) return token;
    } catch {
      // 尝试下一个 gh 可执行文件。
    }
  }
  throw new Error('无法获取 GitHub 登录令牌，请确认已运行 gh auth login。');
}

async function githubApi(method, route, token, body) {
  const response = await fetch(`${API_ROOT}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'shiguang-notes-deploy',
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub API ${method} ${route} → ${response.status}: ${text.slice(0, 300)}`);
  }
  return response.status === 204 ? null : response.json();
}

async function collectFiles(dir, rootDir = dir) {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectFiles(fullPath, rootDir)));
    } else if (entry.isFile()) {
      files.push({
        fullPath,
        relativePath: path.relative(rootDir, fullPath).split(path.sep).join('/'),
      });
    }
  }
  return files;
}

// git push 走 HTTPS 时可能被当前网络干扰。这里用 GitHub 的 Git Data API
// 创建同样的提交并更新 gh-pages 分支，发布内容完全一致。
async function deployWithApi(workTree) {
  console.log('[deploy] git push 没有成功，改用 GitHub API 发布 ...');
  const token = getGitHubToken();
  const ref = await githubApi('GET', `/git/ref/heads/${PAGES_BRANCH}`, token);
  const parentSha = ref.object.sha;
  const entries = [];

  for (const file of await collectFiles(workTree)) {
    const content = await fs.readFile(file.fullPath);
    const blob = await githubApi('POST', '/git/blobs', token, {
      content: content.toString('base64'),
      encoding: 'base64',
    });
    entries.push({
      path: file.relativePath,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  const tree = await githubApi('POST', '/git/trees', token, { tree: entries });
  const commit = await githubApi('POST', '/git/commits', token, {
    message: `Deploy shiguang-notes · ${new Date().toISOString()}`,
    tree: tree.sha,
    parents: [parentSha],
  });
  await githubApi('PATCH', `/git/refs/heads/${PAGES_BRANCH}`, token, {
    sha: commit.sha,
    force: true,
  });

  console.log(`[deploy] GitHub API 发布成功 · commit ${commit.sha.slice(0, 7)}`);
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
    try {
      git(['push', '-f', 'origin', `${commit}:refs/heads/gh-pages`], { stdio: 'inherit' });
      git(['update-ref', 'refs/heads/gh-pages', commit]);
      console.log('[deploy] Git 推送成功！');
    } catch {
      await deployWithApi(workTree);
    }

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
