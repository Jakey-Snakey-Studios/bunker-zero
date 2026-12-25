// After every push: opens the real public page (processor only), presses Play and lists anything that failed. node tools/qa/livepage.mjs [path, e.g. next/] [stage]
import { chromium } from './card.mjs'; const [p = '', st = 'coast', hunt] = process.argv.slice(2);
const br = await chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [];
try {
  const pg = await br.newPage({ viewport: { width: 640, height: 360 } });
  pg.on('pageerror', e => errs.push(e.message)); pg.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()) }); pg.on('requestfailed', r => errs.push('failed ' + r.url()));
  await pg.goto(`https://jakey-snakey-studios.github.io/bunker-zero/${p}?tier=lite&cap=60&stage=${st}&t=${Date.now()}`);
  const ok = await pg.waitForFunction(() => window.__ready, null, { timeout: 95000 }).then(() => true, () => false);
  console.log(ok ? 'LIVE PAGE LOADS' : 'LIVE PAGE DOES NOT LOAD', st, ok ? await pg.evaluate(hunt => { const B = __bz; B.startGame(hunt); B.step(hunt ? 700 : 200); return B.G.mode + (hunt ? ' hunt ' + B.G.hunt + ', ' + B.G.phase + ' ' + (B.BOSS.cur ? B.BOSS.cur.b.name : '') : '') + ' ' + document.querySelector('script[type=module]').src.split('?')[1] }, hunt === 'hunt') : await pg.evaluate(() => document.getElementById('load').innerText), errs.slice(0, 6));
} finally { await br.close() }
