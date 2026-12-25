// The twin main cannons, filmed: SOFT=1 PAGE=next/index.html node tools/qa/cannons.mjs <stage> [sector 1..3] [tag]
// seat view with the cannons out and aimed to each side, the Twin Lasers following the aim, then the finisher shot. Prints how far each beam is off its barrel. Writes tools/shots/film/can_<tag><stage>_<name>.jpg
import { open } from './lib.mjs'; import fs from 'node:fs';
const st = process.argv[2] || 'city', sc = +(process.argv[3] || 3), tag = process.argv[4] || '', o = await open('?tier=full&stage=' + st, { w: 960, h: 540 });
try {
  const r = await o.pg.evaluate(async sc => {
    window.requestAnimationFrame = () => 0; const B = __bz, P = {}, L = {}, V = B.THREE.Vector3, pic = n => { B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .87) };
    B.TAKE.on = false; B.startGame(); B.G.hp = B.G.hpMax = 1e6; B.step(200); B.setAim(innerWidth / 2, innerHeight / 2);
    B.SP.warn = B.SP.run = 0; B.SP.i = 0; B.deploy('main', 9); B.step(75); pic('out');
    /* aimed to each side, high and low: the barrels must lie along the main gun */ L.aim = {}; for (const [n, x, y] of [['left', .16, .5], ['right', .84, .5], ['high', .5, .16], ['low', .5, .84]]) { B.setAim(innerWidth * x, innerHeight * y); B.step(50); pic(n); const z = B.TANK.mainRot(); L.aim[n] = z } B.setAim(innerWidth / 2, innerHeight / 2); B.step(30);
    B.SP.run = 0; B.SP.warn = 0; B.SP.i = 0; B.deploy('main', 4); B.fire(); B.setAim(innerWidth * .3, innerHeight * .45); B.step(30); pic('beam1'); B.setAim(innerWidth * .7, innerHeight * .4); B.step(45); pic('beam2'); B.setAim(innerWidth / 2, innerHeight / 2); B.step(140);
    B.E.list.slice().forEach(e => B.damage(e, 9999, 'special')); B.G.sector = sc - 1; B.G.phase = 'warn'; B.G.phT = 0.01; B.step(2); const b = B.BOSS.cur; let n = 0; while (b.state === 'in' && n++ < 900) { B.SP.k = 0; B.G.hp = 1e6; B.step(1) } B.step(60);
    const g = b.guns.find(q => q.core); for (const q of b.guns) if (!q.core) { q.dead = true; q.g.visible = false } g.open = true; b.fin = true; B.BOSS.onFin(b); n = 0; for (; n < 90; n++) { B.SP.k = 0; B.step(1) } pic('ready');
    B.finisher(b); for (const [i, k] of [[1, 40], [2, 19], [3, 6], [4, 18], [5, 6], [6, 14]]) { for (let q = 0; q < k; q++) { B.step(1); const t = B.TANK.shot; if (t && !t.seen) { t.seen = 1; (L.off ||= []).push(+t.off.toFixed(1)) } } pic('fin' + i) } L.boss = b.b.name; return { P, L }
  }, sc);
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/can_${tag}${st}_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); console.log(st, JSON.stringify(r.L), Object.keys(r.P).join(' '), 'errs', o.errs.slice(0, 3))
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 500), o.errs.slice(0, 3)) } finally { await o.close() }
