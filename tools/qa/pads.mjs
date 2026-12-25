// Menus by controller (a stand-in gamepad) and by touch: PAGE=next/index.html node tools/qa/pads.mjs [pad|touch]   Touch runs at iPad mini and iPhone sizes.
import { open } from './lib.mjs'; const what = process.argv[2] || 'pad', ok = (n, v, x = '') => console.log(v ? 'ok  ' : 'FAIL', n, x);
const still = pg => pg.evaluate(() => { __bz.R.render = () => { } }); /* the menus are what is checked: no 3D behind them */
const small = '?tier=lite', mode = pg => pg.evaluate(() => __bz.G.mode), until = (pg, m) => pg.waitForFunction(m => __bz.G.mode === m, m, { timeout: 20000 }).then(() => true, () => false);
const shown = (pg, id) => pg.evaluate(id => document.getElementById(id).classList.contains('on'), id), box = (pg, q) => pg.evaluate(q => { const e = [...document.querySelectorAll(q)].find(e => e.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, in: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, top: !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest(q) } }, q);
if (what === 'pad') {
  const o = await open(small, { w: 1280, h: 720 }), { pg } = o; await still(pg);
  try {
    await pg.evaluate(() => { const b = () => ({ pressed: false, value: 0 }); window.__pad = { id: 'stand-in', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, b) }; navigator.getGamepads = () => [__pad, null, null, null] });
    const frames = n => pg.evaluate(n => new Promise(d => { let i = 0; (function f() { ++i > n ? d() : requestAnimationFrame(f) })() }), n);
    const press = async i => { await pg.evaluate(i => { __pad.buttons[i] = { pressed: true, value: 1 } }, i); await frames(3); await pg.evaluate(i => { __pad.buttons[i] = { pressed: false, value: 0 } }, i); await frames(3) };
    /* steer the crosshair onto a button with the stick alone */
    const go = async q => { const t = await box(pg, q); if (!t) return false; const r = await pg.evaluate(({ t }) => new Promise(d => { let n = 0; (function f() { const m = new DOMMatrix(getComputedStyle(document.getElementById('xh')).transform), dx = t.x - m.e, dy = t.y - m.f; if ((Math.abs(dx) < t.w * .3 && Math.abs(dy) < t.h * .3) || ++n > 600) { __pad.axes = [0, 0, 0, 0]; return requestAnimationFrame(() => d(n <= 600)) } const s = v => Math.abs(v) < 3 ? 0 : Math.sign(v) * Math.max(.2, Math.min(1, Math.abs(v) / 220)); __pad.axes = [s(dx), s(dy), 0, 0]; requestAnimationFrame(f) })() }), { t }); await frames(2); return r };
    for (const s of ['how', 'set', 'news', 'cred']) { const r = await go(`#title [data-open=${s}]`); await press(0); const a = await shown(pg, s); await press(1); ok(`title: stick to ${s}, A opens, B closes`, r && a && !await shown(pg, s)) }
    { await pg.evaluate(() => document.activeElement?.blur()); await press(13); const f0 = await pg.evaluate(() => document.activeElement?.className || ''); await press(13); const fh = await pg.evaluate(() => document.activeElement?.dataset?.hunt || ''); await press(13); const f1 = await pg.evaluate(() => document.activeElement?.dataset?.open || ''); await press(0); const a = f1 && await shown(pg, f1); await press(1); const back = await pg.evaluate(() => document.activeElement?.dataset?.open || ''); ok('title: D-pad picks Play, then Giant Hunt, then ' + f1 + ', A opens it, B returns to it', /card/.test(f0) && fh && a && back === f1) }
    await press(9); await press(9); await press(1); ok('pause: B resumes', await mode(pg) === 'play'); await press(9); await pg.evaluate(() => document.getElementById('pmenu').click()); await frames(3);
    await press(9); ok('title: Start begins', await mode(pg) === 'play');
    const ax = await pg.evaluate(() => __bz.AIM.x); await pg.evaluate(() => { __pad.axes = [0, 0, 1, 0] }); await frames(12); await pg.evaluate(() => { __pad.axes = [0, 0, 0, 0] }); ok('play: right stick aims', await pg.evaluate(() => __bz.AIM.x) > ax + 20);
    await pg.evaluate(() => { __pad.buttons[7] = { pressed: true, value: 1 } }); await frames(3); const f1 = await pg.evaluate(() => __bz.G.firing); await pg.evaluate(() => { __pad.buttons[7] = { pressed: false, value: 0 } }); await frames(3); ok('play: right trigger fires and stops', f1 && !await pg.evaluate(() => __bz.G.firing));
    await press(9); ok('play: Start pauses', await mode(pg) === 'paused'); await press(9); ok('pause: Start resumes', await mode(pg) === 'play'); await press(9);
    let r = await go('#pause [data-open=set]'); await press(0); const a = await shown(pg, 'set'); await press(1); ok('pause: settings opens and B returns', r && a && !await shown(pg, 'set') && await mode(pg) === 'paused');
    r = await go('#presume'); await press(7); ok('pause: trigger on Resume', r && await mode(pg) === 'play'); await press(9);
    r = await go('#pmenu'); await press(0); ok('pause: Main Menu', r && await mode(pg) === 'title'); await press(9);
    await pg.evaluate(() => __bz.gameOver()); ok('results appear', await until(pg, 'result')); r = await go('#again'); await press(0); ok('results: Play Again', r && await mode(pg) === 'play');
    await pg.evaluate(() => __bz.gameOver()); await until(pg, 'result'); r = await go('#rmenu'); await press(0); ok('results: Main Menu', r && await mode(pg) === 'title');
    console.log('errs', o.errs.slice(0, 4));
  } finally { await o.close() }
} else {
  const o = await open('?tier=phone', { w: 1133, h: 744 }), { pg } = o; await still(pg);
  try {
    const cd = await pg.context().newCDPSession(pg); await cd.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    const tap = async (x, y, hold = 60) => { await cd.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await pg.waitForTimeout(hold); await cd.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(250) };
    const hit = async q => { const b = await box(pg, q); if (!b) return 'missing'; await tap(b.x, b.y); return b.in && b.top ? '' : 'cut off or covered' };
    for (const [n, w, h] of [['iPad mini', 1133, 744], ['iPhone', 844, 390]]) {
      await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(600); let e;
      const tiny = await pg.evaluate(() => [...document.querySelectorAll('#title button')].filter(b => b.getClientRects().length).map(b => [b.textContent.trim().slice(0, 16), Math.round(b.getBoundingClientRect().height)]).filter(b => b[1] < 40)); ok(n + ' title: buttons at least 40 px tall', !tiny.length, JSON.stringify(tiny));
      for (const s of ['how', 'set', 'news', 'cred']) { e = await hit(`#title [data-open=${s}]`); const a = await shown(pg, s); const c = await hit(`#${s} [data-back]`); ok(`${n} title: ${s} opens and closes`, !e && a && !await shown(pg, s), [e, c].join(' ')) }
      e = await hit('#stages .cur, #stages button'); ok(n + ' title: stage card plays', !e && await until(pg, 'play'), e);
      await cd.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w * .3, y: h * .4 }] }); await pg.waitForTimeout(250); const f = await pg.evaluate(() => [__bz.G.firing, __bz.AIM.x, __bz.AIM.y]); await cd.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await pg.waitForTimeout(250); ok(n + ' play: finger aims and fires, lifts to stop', f[0] && Math.abs(f[1] - w * .3) < 30 && !await pg.evaluate(() => __bz.G.firing), f.map(v => +v | 0).join(','));
      e = await hit('#pbtn'); ok(n + ' play: pause button', !e && await mode(pg) === 'paused', e); e = await hit('#presume'); ok(n + ' pause: Resume', !e && await mode(pg) === 'play', e);
      await hit('#pbtn'); for (const q of ['#prestart', '#pmenu', '#pause [data-open=how]']) { const b = await box(pg, q); ok(`${n} pause: ${q} on screen`, b && b.in && b.top) }
      await hit('#presume'); await pg.evaluate(() => __bz.gameOver()); await until(pg, 'result'); await pg.waitForTimeout(500); for (const q of ['#again', '#rnext']) { const b = await box(pg, q); ok(`${n} results: ${q} on screen`, b && b.in && b.top) } e = await hit('#rmenu'); ok(n + ' results: Main Menu', !e && await mode(pg) === 'title', e);
    }
    console.log('errs', o.errs.slice(0, 4));
  } finally { await o.close() }
}
