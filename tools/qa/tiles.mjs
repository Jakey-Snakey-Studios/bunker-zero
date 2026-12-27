// The title's stage tiles at every screen shape, with best scores and Titan Run times filled in: SOFT=1 PAGE=next/index.html node tools/qa/tiles.mjs
// Checks one row on wide screens, no cut-off text, no overlap with the title, and that the arrow keys reach the last tile. Writes tools/shots/film/tiles_<w>.jpg
import { open } from './lib.mjs'; import fs from 'node:fs'; fs.mkdirSync('tools/shots/film', { recursive: true });
const o = await open('?tier=lite'), { pg } = o; let fail = 0;
try {
  await pg.evaluate(() => { window.requestAnimationFrame = () => 0; __bz.TAKE.on = false; document.querySelectorAll('.card span').forEach((e, i) => { if (i % 2) e.textContent = 'Best 1,234,560' }); document.querySelectorAll('.hb em').forEach((e, i) => { if (i !== 2) e.textContent = '12:34.5' }) });
  for (const [w, h] of [[1920, 1080], [1280, 720], [2560, 1440], [3440, 1440], [1024, 768], [1133, 744], [844, 390], [667, 375], [768, 1024], [390, 844]]) {
    await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(250);
    const r = await pg.evaluate(() => { const bad = [], R = e => e.getBoundingClientRect(), c = [...document.querySelectorAll('.cell')], foot = R(document.querySelector('.foot')), tag = R(document.querySelector('.tag'));
      for (const e of document.querySelectorAll('#title .card b,#title .card span,#title .hb span,#title .hb em,#title .hb i,#title .btn')) { const p = R(e.closest('.card,.hb') || document.body), q = document.createRange(); q.selectNodeContents(e); const t = e.textContent ? q.getBoundingClientRect() : R(e); if (t.width && (t.left < p.left - 1 || t.right > p.right + 1 || t.top < p.top - 1 || t.bottom > p.bottom + 1 || t.right > innerWidth + 1)) bad.push(e.textContent || 'pip') }
      return { tiles: c.length, rows: new Set(c.map(e => Math.round(R(e).top))).size, tile: Math.round(R(c[0]).width) + 'x' + Math.round(R(c[0].firstChild).height), clear: Math.round(foot.top - tag.bottom), low: Math.round(innerHeight - foot.bottom), bad } });
    const ok = r.tiles === 5 && r.rows === (w > h ? 1 : 2) && !r.bad.length && r.clear > 0 && r.low >= 0; fail += !ok; console.log(ok ? 'ok  ' : 'FAIL', w + 'x' + h, JSON.stringify(r)); await pg.screenshot({ path: `tools/shots/film/tiles_${w}.jpg`, type: 'jpeg', quality: 80, timeout: 60000 }) }
  await pg.setViewportSize({ width: 1920, height: 1080 }); await pg.focus('.card'); const seen = []; for (let i = 0; i < 4; i++) { await pg.keyboard.press('ArrowRight'); seen.push(await pg.evaluate(() => document.activeElement.dataset.stage || document.activeElement.className)) }
  console.log(seen.at(-1) === 'grave' ? 'ok  ' : 'FAIL', 'arrow keys', seen.join(' ')); fail += seen.at(-1) !== 'grave'; console.log('errs', o.errs.slice(0, 3));
} finally { await o.close() } process.exitCode = fail || o.errs.length ? 1 : 0;
