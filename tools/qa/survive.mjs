// Survival run, headless RTX, muted, 60 fps cap: node tools/qa/survive.mjs [query] [maxSeconds]
// Logs shield/hull every 5 s, specials fired, and per-kind time from first on-screen to first shot.
import { chromium } from '../node_modules/playwright-core/index.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.hdr': 'application/octet-stream', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); const f = path.join(ROOT, p === '/' ? 'index.html' : p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const [query = '', secs = '120'] = process.argv.slice(2);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(`http://localhost:${srv.address().port}/index.html${query}`); await pg.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  const res = await pg.evaluate(async secs => {
    const B = window.__bz; B.startGame(); const log = [], sp = new Set(), first = {}, gap = {};
    const t0 = performance.now();
    await new Promise(done => { let nx = 5; function f() { const t = (performance.now() - t0) / 1000;
      for (const e of B.E.list) { if (e.vis > 0 && e.seenAt === undefined) e.seenAt = t; if (e.wind > 0 && e.seenAt !== undefined && e.firstWind === undefined) { e.firstWind = t; (gap[e.kind] = gap[e.kind] || []).push(+(t - e.seenAt).toFixed(1)) } }
      if (B.SP.run > 0) sp.add(B.SP.i + '@' + Math.round(t));
      if (t >= nx) { nx += 5; log.push(`${Math.round(t)}s sh${B.G.sh.toFixed(0)} hp${B.G.hp.toFixed(0)} n${B.E.list.length} sc${B.G.score}`) }
      if (B.G.mode !== 'play' || t > secs) { log.push('end ' + B.G.mode + ' at ' + t.toFixed(0) + 's score ' + B.G.score); done(); return } requestAnimationFrame(f) } requestAnimationFrame(f) });
    const g = {}; for (const k in gap) { const a = gap[k].sort((x, y) => x - y); g[k] = { n: a.length, min: a[0], p50: a[a.length >> 1] } }
    return { log, specials: [...sp], seenToWindup: g };
  }, +secs);
  console.log(JSON.stringify(res));
  if (errs.length) console.log('ERR', errs.slice(0, 6));
} finally { await br.close(); srv.close(); }
