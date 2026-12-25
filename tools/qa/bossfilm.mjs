// How each boss arrives and what its open core does: SOFT=1 PAGE=next/index.html node tools/qa/bossfilm.mjs <stage> [sectors 123]
// Pictures from the seat (small, 640x360) with the reveal camera on, to tools/shots/film/bos_<stage><sector>_<name>.jpg. Prints when it stood ready, live rockets, small turrets and the shield lost to them.
import { open } from './lib.mjs'; import fs from 'node:fs';
const st = process.argv[2] || 'city', secs = [...(process.argv[3] || '123')].map(Number), o = await open('?tier=full&stage=' + st, { w: 640, h: 360 });
try {
  for (const sc of secs) {
    const r = await o.pg.evaluate(async sc => {
      window.requestAnimationFrame = () => 0; const B = __bz, P = {}, L = {}, pic = n => { B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .85) };
      const quiet = () => { B.SP.k = 0; B.G.hp = B.G.hpMax = 1e6; B.G.sh = B.G.shMax }, clear = () => B.E.list.slice().forEach(e => e.kind !== 'boss' && e.kind !== 'rocket' && B.damage(e, 9999, 'special'));
      B.startGame(); quiet(); B.step(120); B.setAim(innerWidth / 2, innerHeight * 0.4); clear(); B.G.sector = sc - 1; B.G.phase = 'warn'; B.G.phT = 0.01; B.TAKE.at = -99; B.step(2); const b = B.BOSS.cur; L.boss = b.b.name; let f = 0;
      const T = b.b.drop ? [1.3, 1.9, 2.5, 3, 3.25, 3.5, 3.9, 4.6] : b.b.burst ? [1.5, 1.95, 2.2, 2.7, 3.2, 3.7, 4.2, 4.6, 5, 5.4, 5.9, 6.4, 6.9, 7.4, 8, 9] : b.b.burrow ? [1.2, 2.4, 2.8, 3.1, 3.5, 4, 4.4, 5.2] : b.b.sprint ? [0.6, 1.6, 2.6, 3.4, 4.2, 5, 5.6] : [3, 5, 7.5];
      for (const t of T) { while (b.t < t && f++ < 1200) { quiet(); clear(); B.step(1) } pic('in' + t) } while (b.state === 'in' && f++ < 1500) { quiet(); B.step(1) } L.ready = +b.t.toFixed(1);
      if (b.tur) { L.turrets = b.tur.length; let lost = 0, bolts = 0; B.G.sh = B.G.shMax; b.next = 99; for (let i = 0; i < 480; i++) { b.next = 99; b.dr = 99; B.G.sh = B.G.shMax; const s = B.G.sh; B.step(1); lost += s - B.G.sh; bolts = Math.max(bolts, B.E.bolts.length); if (i === 200 || i === 420) pic('tur' + i) } L.lost8s = +lost.toFixed(1); L.bolts = bolts }
      B.G.shield = 0; for (const q of b.guns) if (!q.core) { q.hp = 0.1; B.BOSS.at = null; B.damage(b, 1, 'pulse', q) } b.hp = b.hpMax * 0.5; B.step(20); pic('open'); let n = 0; b.next = 0; const c = b.guns.find(q => q.core); while (c.st !== 'wind' && n++ < 700) { quiet(); b.hp = b.hpMax * 0.5; B.step(1) } L.wind = n; for (let i = 0; i < 70; i++) { quiet(); b.hp = b.hpMax * 0.5; B.step(1) } pic('wind'); n = 0; while (c.st !== 'fire' && n++ < 200) { quiet(); B.step(1) } let R = 0; for (let i = 0; i < 170; i++) { quiet(); b.hp = b.hpMax * 0.5; B.step(1); R = Math.max(R, B.E.list.filter(e => e.kind === 'rocket' && e.alive).length); if (i === 30 || i === 70 || i === 110) pic('fire' + i) } L.rockets = R; L.mode = c.mode; return { P, L }
    }, sc);
    for (const k in r.P) fs.writeFileSync(`tools/shots/film/bos_${st}${sc}_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); console.log(st, sc, JSON.stringify(r.L), 'errs', o.errs.slice(0, 3))
  }
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 500), o.errs.slice(0, 3)) } finally { await o.close() }
