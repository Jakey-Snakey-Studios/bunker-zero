// A picture of every menu, message and loading screen: SOFT=1 PAGE=next/index.html node tools/qa/screens.mjs [tag] [w] [h] [stage]   Writes tools/shots/film/ui_<tag>_<name>.jpg
import { open } from './lib.mjs'; import fs from 'node:fs';
const [tag = 'now', w = '1280', h = '720', st = 'coast'] = process.argv.slice(2), o = await open('?tier=lite&stage=' + st, { w: +w, h: +h }), { pg } = o; fs.mkdirSync('tools/shots/film', { recursive: true });
try {
  const pic = async n => { await pg.screenshot({ path: `tools/shots/film/ui_${tag}_${n}.jpg`, type: 'jpeg', quality: 82, timeout: 60000 }) };
  /* text that is cut off or runs past the edge of its screen */
  const over = n => pg.evaluate(n => { const bad = []; for (const e of document.querySelectorAll('.screen.on *, #hud *, #call')) { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const r = e.getBoundingClientRect(); if (!e.childElementCount && e.textContent.trim() && r.width && !e.closest('.scroll') && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline')) bad.push(n + ': ' + e.textContent.trim().slice(0, 30)) } return bad }, n), bad = [];
  await pg.evaluate(() => { window.requestAnimationFrame = f => 0; __bz.TAKE.on = false; const s = document.createElement('style'); s.textContent = '#call.on{animation:none!important;opacity:1!important}'; document.head.append(s) }); await pg.waitForTimeout(700); await pic('title'); bad.push(...await over('title'));
  for (const s of ['how', 'set', 'news', 'cred']) { await pg.click(`#title [data-open=${s}]`); await pg.waitForTimeout(350); await pic(s); bad.push(...await over(s)); await pg.evaluate(() => __sheet()); await pg.waitForTimeout(300) }
  await pg.evaluate(() => { const B = __bz; B.startGame(); B.step(120); B.render() }); const say = async (n, t) => { await pg.evaluate(t => { const B = __bz; B.E.call(t); B.render() }, t); await pg.waitForTimeout(330); await pic(n); bad.push(...await over(n)) };
  await say('warn', 'Shields Down'); await pg.waitForTimeout(950); await say('good', 'Road Clear'); await say('order', 'Main Gun Ready: Shoot The Heart'); await say('long', 'Boarders Tearing The Hull');
  await pg.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) }); await pg.waitForTimeout(400); await pic('pause'); bad.push(...await over('pause')); await pg.keyboard.press('Escape');
  await pg.evaluate(() => { __bz.G.score = 1234560; __bz.gameOver() }); await pg.waitForTimeout(2000); await pic('result'); bad.push(...await over('result'));
  console.log(tag, w + 'x' + h, 'cut off:', bad.length ? bad : 'none', 'errs', o.errs.slice(0, 3));
} catch (e) { console.log('FAIL', e.message.slice(0, 400), o.errs.slice(0, 3)) } finally { await o.close() }
