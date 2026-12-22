// Showcase art, headless RTX, muted. node tools/qa/clip.mjs clip|shot|mq <outfile>
// clip: 20 s, 1280x720, 30 fps of the #showcase demo (a third each: coast, saucers, Arctic, with a mega ship in each) on a virtual clock (rAF, timers and CSS animations), so it is smooth whatever the capture speed.
import { chromium } from '../node_modules/playwright-core/index.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '../..'), [what, out] = process.argv.slice(2);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const U = `http://localhost:${srv.address().port}/`;
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const size = what === 'clip' ? [1280, 720] : what === 'shot' ? [1024, 768] : [1024, 256];
  const pg = await br.newPage({ viewport: { width: size[0], height: size[1] } }); pg.on('pageerror', e => console.log('ERR', e.message));
  if (what === 'mq') {
    await pg.goto(U + 'index.html'); await pg.waitForFunction(() => window.__ready, null, { timeout: 45000 }); await pg.evaluate(() => document.fonts.load('100px "Russo One"'));
    await pg.evaluate(() => { document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:0;z-index:2147483647;overflow:hidden;background:#12070a url(assets/hdri/sky_band.webp) 55% 62%/190% auto;display:flex;align-items:center;justify-content:center">
      <div style="position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(18,6,10,.25),rgba(12,4,8,.85) 85%)"></div>
      <div style="position:absolute;left:0;right:0;top:0;height:9px;background:#3fe8ff"></div><div style="position:absolute;left:0;right:0;bottom:0;height:9px;background:#3fe8ff"></div>
      <div style="position:relative;font:128px 'Russo One';letter-spacing:4px;white-space:nowrap;color:#f4fbff;text-shadow:0 7px 0 rgba(0,0,0,.55),0 0 34px rgba(0,0,0,.6)">Bunker <span style="color:#3fe8ff">Zero</span></div></div>`) });
    await pg.waitForTimeout(600); await pg.screenshot({ path: out });
  } else {
    await pg.addInitScript(() => { const raf = requestAnimationFrame.bind(window), st = setTimeout.bind(window); let q = [], tm = [], V = 0, on = false;
      window.requestAnimationFrame = f => on ? q.push(f) : raf(f); window.setTimeout = (f, d = 0, ...a) => on && typeof f === 'function' ? tm.push({ t: V + d, f, a }) : st(f, d, ...a);
      window.__virt = () => { on = true; V = performance.now() };
      window.__adv = n => { for (let i = 0; i < n; i++) { V += 1000 / 60; const due = tm.filter(x => x.t <= V); tm = tm.filter(x => x.t > V); due.forEach(x => x.f(...x.a)); const r = q; q = []; r.forEach(f => f(V)) } for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime || 0) + n * 1000 / 60 } } });
    /* secs: when the mega ship is called in, counted from the start of the demo sector */
    const show = async (stage, sec = 0) => { await pg.goto(U + 'index.html?stage=' + stage + '#showcase'); await pg.waitForFunction(() => window.__ready, null, { timeout: 45000 }); await pg.addStyleTag({ content: '#load{display:none!important}' }); await pg.evaluate(() => __virt()); await pg.waitForTimeout(150); if (sec) await pg.evaluate(s => { __bz.G.secT = s }, sec) };
    await show('coast', what === 'clip' ? 34 : 0);
    const cdp = await pg.context().newCDPSession(pg), grab = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true })).data, 'base64');
    if (what === 'shot') { for (let i = 0; i < 8; i++) { await pg.evaluate(i => __adv(i ? 100 : 420), i); fs.writeFileSync(out.replace('.jpg', i + '.jpg'), await grab()) } }
    else { const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-maxrate', '2800k', '-bufsize', '5600k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      await pg.evaluate(() => __adv(240)); const t0 = Date.now();
      for (let i = 0; i < 600; i++) { if (i === 200 || i === 400) { await show(i === 200 ? 'ufo' : 'arctic', 34); await pg.evaluate(() => __adv(300)) } await pg.evaluate(() => __adv(2)); if (!ff.stdin.write(await grab())) await new Promise(r => ff.stdin.once('drain', r)) }
      ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log('600 frames in', ((Date.now() - t0) / 1000).toFixed(0) + 's') }
  }
} finally { await br.close(); srv.close() }
