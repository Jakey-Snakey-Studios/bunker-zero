// Camera checks and pictures: SOFT=1 PAGE=next/index.html node tools/qa/camlook.mjs <stage> [sector 1..3]
// Lens keeps the gun, the view stays put in a camera moment, a giant's entrance is filmed, and the winning shot leads to the score.
// Writes tools/shots/film/cam_<stage><sector>_<name>.jpg
import { open } from './lib.mjs'; import fs from 'node:fs';
const st = process.argv[2] || 'city', sc = +(process.argv[3] || 3), o = await open('?tier=full&stage=' + st, { w: 640, h: 360 });
try {
  const r = await o.pg.evaluate(async sc => {
    window.requestAnimationFrame = () => 0; const B = __bz, P = {}, L = {}, wait = ms => new Promise(r => setTimeout(r, ms)), pic = n => { B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .85) };
    const seen = () => document.getElementById('result').classList.contains('on');
    /* a fresh run, past its opening shot */
    const fresh = () => { B.startGame(); B.G.hp = B.G.hpMax = 1e6; B.step(60); let n = 60; while (B.CINE.on && n++ < 600) B.step(1); B.step(40); B.TAKE.at = -99; return n };
    /* lens */
    L.opening = fresh(); B.setAim(innerWidth / 2, innerHeight / 2); B.step(30); const f0 = B.cam.fov; let lo = 99, cine = 0; B.lens(); for (let i = 0; i < 90; i++) { B.step(1); lo = Math.min(lo, B.cam.fov); cine += B.CINE.on } L.lens = { from: f0, low: +lo.toFixed(2), after: B.cam.fov, cameraTaken: cine };
    /* the view stays put, and nothing new is aimed until half a second after */
    fresh(); B.setAim(innerWidth * 0.97, innerHeight / 2); B.step(20); const y0 = B.VIEW.yaw, took = B.take(1.5, B.SHOTS.racks); let drift = 0, shot = 0, open = 0, after = 0; for (let i = 0; i < 400; i++) { B.step(1); if (B.CINE.on) { shot++; drift = Math.max(drift, Math.abs(B.VIEW.yaw - y0)); if (!B.E.hold) open++ } else if (B.E.hold) after++; else break } L.view = { took, drift, shotFrames: shot, framesNotHeld: open, heldAfter: after };
    /* the boss walks in */
    fresh(); B.G.sector = sc - 1; B.G.phase = 'warn'; B.G.phT = 0.01; B.setAim(innerWidth / 2, innerHeight / 2); B.step(2); B.TAKE.at = -99; let on = -1, n = 0; const b = B.BOSS.cur; L.boss = { giant: !!b.giant, burrow: !!b.b.burrow };
    for (; n < 1500 && on < 0; n++) { for (const e of B.E.list) if (e !== b && e.alive && !e.dying) B.damage(e, 9999, 'special'); B.step(1); if (B.CINE.on) on = n } L.boss.shotAt = +(on / 60).toFixed(1); L.boss.state = b.state; L.boss.t = +b.t.toFixed(2);
    if (on >= 0) { B.step(4); pic('boss0'); B.step(45); pic('boss1'); B.step(50); pic('boss2'); let k = 0; while (B.CINE.on && k++ < 400) B.step(1); L.boss.over = !B.CINE.on; L.boss.fov = B.cam.fov; B.step(20); pic('boss3') }
    /* the win. Pictures are slow here, so the checks on time come from a second run without them */
    fresh(); B.victory(); B.step(6); L.win = { cine: B.CINE.on }; pic('win0'); B.step(110); pic('win1'); B.step(120); pic('win2'); await wait(200); L.win.panel = seen();
    fresh(); const T0 = performance.now(); B.victory(); B.step(6); await wait(1000); L.win.at1s = seen(); while (!seen() && performance.now() - T0 < 9000) { B.step(1); await wait(30) } L.win.shownAfter = +((performance.now() - T0) / 1000).toFixed(1); L.win.mode = B.G.mode; L.win.fov = B.cam.fov;
    /* a pull of the trigger skips it, but not in the first 1.6 s */
    fresh(); const T1 = performance.now(), pull = () => B.R.domElement.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, clientX: 300, clientY: 150 })); B.victory(); await wait(300); pull(); await wait(200); L.win.earlyPull = seen(); await wait(1500); L.win.beforePull = seen(); pull(); await wait(250); L.win.skipped = seen(); L.win.skipAt = +((performance.now() - T1) / 1000).toFixed(1); return { P, L }
  }, sc);
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/cam_${st}${sc}_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); console.log(st, sc, JSON.stringify(r.L), 'errs', o.errs.slice(0, 3))
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 400), o.errs.slice(0, 3)) } finally { await o.close() }
