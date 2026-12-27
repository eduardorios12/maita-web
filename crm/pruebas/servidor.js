// Servidor local que imita a Vercel: dist/ estático y las funciones de api/. Los datos quedan en un archivo temporal.
import http from 'node:http';
import { mkdtempSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.CRM_LOCAL_DB ||= path.join(mkdtempSync(path.join(os.tmpdir(), 'crm-maita-')), 'db.json');
process.env.CRM_PASSWORD ||= 'maita-local';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.webmanifest': 'application/manifest+json' };

export async function iniciar(puerto = 0) {
  const api = {};
  for (const f of ['lead', 'crm', 'hook', 'brochure']) api[f] = (await import(path.join(RAIZ, 'api', f + '.js'))).default;
  const s = http.createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const m = /^\/api\/(\w+)$/.exec(p);
    if (m && api[m[1]]) return api[m[1]](req, res);
    if (p === '/') { res.writeHead(307, { Location: '/crm' }); return res.end(); }
    const base = path.join(RAIZ, 'dist'), f = path.join(base, path.extname(p) ? p : p + '.html');
    if (!f.startsWith(base + path.sep)) { res.writeHead(404); return res.end(); }
    try { const b = await fs.readFile(f); res.writeHead(200, { 'Content-Type': TIPO[path.extname(f)] || 'application/octet-stream' }); res.end(b); }
    catch { res.writeHead(404); res.end('no existe'); }
  });
  await new Promise(r => s.listen(puerto, '127.0.0.1', r));
  return { url: 'http://127.0.0.1:' + s.address().port, cerrar: () => s.close() };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) { const { url } = await iniciar(+process.env.PORT || 4100); console.log('CRM local: ' + url + '/crm · clave ' + process.env.CRM_PASSWORD); }
