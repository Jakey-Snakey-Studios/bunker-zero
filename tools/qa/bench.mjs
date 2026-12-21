// Headless bench on the RTX, muted: node tools/qa/bench.mjs [query] [seconds]
// Reports fps p50/p95 frame ms, draw calls, triangles, and enemy screen-height share per kind.
import { chromium } from '../node_modules/playwright-core/index.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.hdr': 'application/octet-stream', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); const f = path.join(ROOT, p === '/' ? 'index.html' : p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const [query = '?uncap', secs = '20'] = process.argv.slice(2);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const pg = await br.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()) });
  const PLAY = query.includes('play'); await pg.goto(`http://localhost:${srv.address().port}/index.html${query}${PLAY ? '' : '#showcase'}`); await pg.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  if (PLAY) await pg.evaluate(() => { window.__bz.startGame(); window.__bz.G.hpMax = window.__bz.G.hp = 1e9 });
  const res = await pg.evaluate(async secs => {
    const B = window.__bz, ft = [], calls = [], tris = [], share = {}, specials = [];
    let prev = performance.now(), t0 = prev, sn = 0;
    await new Promise(done => { function f(now) { ft.push(now - prev); prev = now; calls.push(B.R.info.render.calls); tris.push(B.R.info.render.triangles);
      if (++sn % 15 === 0) for (const e of B.E.list) { if (!e.alive || e.dying || e.state === 'pass') continue;
        let top, bot; if (e.kind === 'drone') { top = e.pos.clone(); top.y += 1.4; bot = e.pos.clone(); bot.y -= 1.4 }
        const pr = v => v.clone().project(B.cam);
        if (e.kind !== 'drone') { const b = B.bb(e.obj); top = b[0]; bot = b[1] }
        const a = pr(top), c = pr(bot); if (a.z > 1 || Math.abs(a.x) > 1) continue; (share[e.kind] = share[e.kind] || []).push(Math.abs(a.y - c.y) / 2) }
      if (B.SP.run > 0 && !specials.includes(B.SP.i)) specials.push(B.SP.i);
      if (now - t0 < secs * 1000) requestAnimationFrame(f); else done() } requestAnimationFrame(f) });
    const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.floor(p * (s.length - 1))].toFixed(2) };
    const sh = {}; for (const k in share) sh[k] = { n: share[k].length, p50: q(share[k], 0.5), p90: q(share[k], 0.9), max: q(share[k], 1) };
    return { frames: ft.length, fps: +(ft.length / secs).toFixed(1), ms50: q(ft, 0.5), ms95: q(ft, 0.95), ms99: q(ft, 0.99), calls50: q(calls, 0.5), calls95: q(calls, 0.95), tris95: q(tris, 0.95), enemies: B.E.list.length, share: sh, specials, lite: B.LITE, gpu: B.GPU };
  }, +secs).catch(e => ({ err: e.message }));
  console.log(JSON.stringify(res, null, 1));
  if (errs.length) console.log('ERR', errs.slice(0, 6));
} finally { await br.close(); srv.close(); }
