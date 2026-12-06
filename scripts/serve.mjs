import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const base = new URL('../docs/', import.meta.url);
const mime = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', webp: 'image/webp', png: 'image/png' };
const port = Number(process.env.PORT || 4173);
createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (!/^\/(?:assets\/)?[a-z0-9_.-]*$/i.test(pathname) || pathname.includes('..')) {
      response.writeHead(404).end();
      return;
    }
    const name = pathname.slice(1) || 'index.html';
    const content = await readFile(new URL(name, base));
    response.writeHead(200, { 'Content-Type': mime[name.split('.').at(-1)] || 'application/octet-stream' }).end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`Pratinjau tersedia di http://localhost:${port}`);
});
