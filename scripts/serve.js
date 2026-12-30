import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const types = {
  png: 'image/png',
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8'
};
const host = '127.0.0.1';
const port = Number(process.env.EMBER_ARENA_PORT ?? 8000);

export const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const path = (request.url ?? '').split('?')[0];
  const file = path === '/' ? '/index.html' : path;
  // 仅提供页面、样式和游戏模块，避免将工作区其他文件暴露给浏览器。
  if (!/^\/(index\.html|style\.css|src\/(?:[a-z][a-zA-Z0-9_-]*\/)*[a-z][a-zA-Z0-9_-]*\.js|assets\/(?:items|title|enemies|maps|fx)\/[a-zA-Z0-9_-]+\.png)$/.test(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(new URL(file.slice(1), root));
    const extension = file.split('.').at(-1);
    response.writeHead(200, { 'Content-Type': types[extension], 'Cache-Control': extension === 'png' ? 'no-cache' : 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

server.listen(port, host, () => {
  console.log(`http://${host}:${server.address().port}`);
});
