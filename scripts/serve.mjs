import http from 'node:http';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '..', 'dist');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function sendFile(request, response, filePath, statusCode = 200) {
  const body = await fs.readFile(filePath);
  const type = mime[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  response.writeHead(statusCode, {
    'Content-Type': type,
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(request.method === 'HEAD' ? undefined : body);
}

function sendText(response, statusCode, message) {
  response.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(message);
}

export function startServer({
  port = Number(process.env.PORT) || 4321,
  host = process.env.HOST || '127.0.0.1',
  quiet = false,
} = {}) {
  const server = http.createServer(async (request, response) => {
    try {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendText(response, 405, 'Method Not Allowed');
        return;
      }

      const pathname = new URL(request.url, 'http://localhost').pathname;
      let relative;
      try {
        relative = decodeURIComponent(pathname).replace(/^\/+/, '');
      } catch {
        sendText(response, 400, 'Bad Request');
        return;
      }

      if (!relative || relative.endsWith('/')) relative += 'index.html';

      let filePath = path.resolve(distDir, relative);
      if (filePath !== distDir && !filePath.startsWith(distDir + path.sep)) {
        sendText(response, 403, 'Forbidden');
        return;
      }

      let info;
      try {
        info = await fs.stat(filePath);
        if (info.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
          info = await fs.stat(filePath);
        }
      } catch {
        info = null;
      }

      if (!info || !info.isFile()) {
        const notFound = path.join(distDir, '404.html');
        try {
          await sendFile(request, response, notFound, 404);
        } catch {
          sendText(response, 404, '404 · 页面未找到');
        }
        return;
      }

      await sendFile(request, response, filePath);
    } catch (error) {
      console.error(`[serve] ${error.stack || error.message}`);
      if (!response.headersSent) sendText(response, 500, 'Internal Server Error');
      else response.end();
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        reject(new Error(`端口 ${port} 已被占用。可以换一个端口：$env:PORT=4322; npm run dev`));
      } else {
        reject(error);
      }
    });
    server.listen(port, host, () => {
      if (!quiet) {
        console.log('');
        console.log('  ✦ 拾光笔记 · 本地预览已启动');
        console.log(`  ➜ http://${host}:${port}/`);
        console.log('  按 Ctrl+C 停止');
        console.log('');
      }
      resolve(server);
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  startServer().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
