// Audition page check, headless, muted: every file loads, Pick works and persists, the game loads the picked files, title screenshot.
import { chromium } from '../node_modules/playwright-core/index.mjs';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '../..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d) }) }).listen(0);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: process.env.SOFT ? ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--mute-audio', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const U = `http://localhost:${srv.address().port}/`, pg = await br.newPage({ viewport: { width: 1920, height: 1080 } }), errs = [], got = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); if (r.url().includes('/sfx/')) got.push(r.url().split('/sfx/')[1]) });
  await pg.goto(U + 'tools/audition/');
  console.log('files', await pg.evaluate(async () => { let ok = 0, bad = []; await Promise.all(DATA.flatMap(d => d.c.map(async c => { const r = await fetch('../../sfx/audition/' + d.slot + '_' + c.k + '.mp3'); r.ok ? ok++ : bad.push(d.slot + c.k) }))); return { ok, bad } }));
  await pg.locator('.row').nth(0).locator('.cand').nth(2).locator('button').first().click(); await pg.waitForTimeout(100);
  console.log('plays', await pg.evaluate(() => !!cur && !cur.error));
  await pg.locator('.row').nth(0).locator('.pk').nth(2).click(); await pg.locator('.row', { hasText: 'debris' }).first().locator('.pk').nth(1).click(); await pg.locator('.row').nth(1).locator('.none').click();
  await pg.reload(); console.log('after reload', await pg.locator('#n').textContent(), await pg.evaluate(() => localStorage.bzSounds));
  await pg.locator('#send').click(); console.log(await pg.locator('#out').inputValue());
  await pg.screenshot({ path: path.join(ROOT, 'tools/shots/audition.png') });
  got.length = 0; await pg.goto(U + (process.env.PAGE || '')); await pg.waitForFunction(() => window.__ready, null, { timeout: 45000 });
  console.log('game loaded', got.filter(g => g.includes('audition') || g.startsWith('blast') || g.startsWith('debris') || /^m[rpdsf]/.test(g)));
  await pg.waitForTimeout(2500); await pg.screenshot({ path: path.join(ROOT, 'tools/shots/bz032_title.png') });
  await pg.setViewportSize({ width: 844, height: 390 }); await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(ROOT, 'tools/shots/bz032_title_phone.png') });
  console.log('errs', errs.slice(0, 5));
} finally { await br.close(); srv.close() }
