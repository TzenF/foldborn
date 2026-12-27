import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

// Serves the built demo the way GitHub Pages does, to try it before anyone else.
// Usage: node demo/tools/serve.ts <folder of the built demo> <port>   (see `make demo`)

const [folder = '', port = ''] = process.argv.slice(2);
const BASE = '/foldborn/';
const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** Finds the file that GitHub Pages would give for an address, if any. */
function fileOf(path: string): string | undefined {
  const asked = join(folder, normalize(`/${decodeURIComponent(path)}`));
  return [asked, `${asked}.html`, join(asked, 'index.html')].find(
    (file) => existsSync(file) && statSync(file).isFile(),
  );
}

createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  if (!pathname.startsWith(BASE)) {
    response.writeHead(302, { location: BASE }).end();
    return;
  }
  const found = fileOf(pathname.slice(BASE.length));
  const file = found ?? join(folder, '404.html');
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  response.writeHead(found ? 200 : 404, { 'content-type': type }).end(readFileSync(file));
}).listen(Number(port));
