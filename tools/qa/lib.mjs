// Shared headless helper: serves the repo and opens one muted Edge on the RTX. open(query,{w,h,dpr,page})
import { chromium } from './card.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
export const ROOT = path.resolve(import.meta.dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
export async function open(query = '', { w = 1920, h = 1080, dpr = 1, page = process.env.PAGE || 'index.html', wait = true } = {}) {
  const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; let f = p.startsWith('/bunker-zero/') ? path.join(ROOT, p.slice(12)) : path.join(ROOT, 'outside-the-game', p); /* served from its own folder, as on the live site: a path that climbs out of it must fail here too */ if (p.startsWith('/@repos/')) f = path.join(ROOT, '..', p.slice(8)); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
  const br = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
  const errs = [], close = async () => { await br.close(); srv.close(); srv.closeAllConnections() };
  try {
    const pg = await br.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
    pg.on('pageerror', e => errs.push(e.message + ' ' + (e.stack || '').split('\n')[1])); pg.on('console', m => { if (m.type() === 'error' || /warm-up/.test(m.text())) errs.push(m.text()) }); pg.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()) });
    if (!/uncap/.test(query)) query += (query ? '&' : '?') + 'cap=60'; /* automated tests stay at 60 fps; pass ?uncap to run free */
    if (process.env.STAGE) query += (query ? '&' : '?') + 'stage=' + process.env.STAGE; /* STAGE=ufo runs any of these tools on that stage */
    await pg.goto(`http://localhost:${srv.address().port}/bunker-zero/${page}${query}`); if (wait) await pg.waitForFunction(() => window.__ready, null, { timeout: +process.env.READY || 45000 });
    return { pg, errs, close, base: `http://localhost:${srv.address().port}/bunker-zero/` };
  } catch (e) { if (errs.length) console.log('PAGE ERRORS', errs.slice(0, 5)); await close(); throw e }
}
