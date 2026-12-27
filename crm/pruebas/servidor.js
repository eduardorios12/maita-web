// Servidor local: sirve public/ y la API igual que Vercel.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import handler from '../api/index.js';

const raiz = new URL('../public/', import.meta.url).pathname;
const { headers } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const cabeceras = Object.fromEntries(headers[0].headers.map((c) => [c.key, c.value]));
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.woff2': 'font/woff2' };

export const servidor = createServer(async (req, res) => {
  if (req.url.startsWith('/api/')) return handler(req, res);
  const ruta = normalize(new URL(req.url, 'http://x').pathname);
  try {
    const f = await readFile(join(raiz, ruta === '/' ? 'index.html' : ruta));
    res.writeHead(200, { ...cabeceras, 'Content-Type': tipos[extname(ruta)] || tipos['.html'] }).end(f);
  } catch {
    res.writeHead(404).end();
  }
});

if (process.argv[1] === new URL(import.meta.url).pathname)
  servidor.listen(process.env.PORT || 4100, () => console.log(`http://localhost:${servidor.address().port}`));
