// The cannon must ignore the mouse outside play: PAGE=next/index.html node tools/qa/menu.mjs
import { open } from './lib.mjs'; const o = await open(''), { pg } = o, ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n);
const st = () => pg.evaluate(() => { const m = new DOMMatrix(getComputedStyle(document.getElementById('xh')).transform); return { mode: __bz.G.mode, ax: __bz.AIM.x, ay: __bz.AIM.y, x: m.e, y: m.f } });
/* largest jump of the aim in one frame while the mouse jumps corner to corner */
const wiggle = async () => { await pg.evaluate(() => { window.__j = 0; window.__on = true; let p = __bz.AIM.x; (function f() { __j = Math.max(__j, Math.abs(__bz.AIM.x - p)); p = __bz.AIM.x; __on && requestAnimationFrame(f) })() }); for (let i = 0; i < 12; i++) { await pg.mouse.move(i & 1 ? 40 : 1880, i & 1 ? 1040 : 60); await pg.waitForTimeout(60) } return pg.evaluate(() => { __on = false; return __j }) };
try { await pg.waitForTimeout(800); let j = await wiggle(), s = await st(); console.log('title', j | 0, s); ok('title: aim never jumps to the mouse', j < 500); ok('title: crosshair is the pointer', Math.abs(s.x - 40) < 2);
  await pg.click('#play, .card.cur'); await pg.waitForTimeout(300); await pg.mouse.move(700, 400); await pg.waitForTimeout(100); s = await st(); ok('play: cannon follows the mouse', s.mode === 'play' && Math.abs(s.ax - 700) < 2 && Math.abs(s.x - 700) < 2);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(100); await wiggle(); s = await st(); ok('pause: cannon holds still', s.mode === 'paused' && Math.abs(s.ax - 700) < 2 && Math.abs(s.x - 40) < 2);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(100); s = await st(); ok('resume: aim picks up the pointer', s.mode === 'play' && Math.abs(s.ax - 40) < 2);
  await pg.evaluate(() => __bz.gameOver()); await pg.waitForFunction(() => __bz.G.mode === 'result', null, { timeout: 5000 }); const a = (await st()).ax; await pg.mouse.move(1500, 300); await pg.waitForTimeout(150); s = await st(); ok('results: cannon holds still', Math.abs(s.ax - a) < 2 && Math.abs(s.x - 1500) < 2);
  console.log('errs', o.errs.slice(0, 4)) } finally { await o.close() }
