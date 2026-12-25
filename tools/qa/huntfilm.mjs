// Filmstrips of Giant Hunt: SOFT=1 PAGE=next/index.html node tools/qa/huntfilm.mjs [stage]
// Writes tools/shots/film/hf_<stage>_<strip>_<nn>.jpg: blink (the opening), out (a red light dies, the lamp answers), crates (choice, then one flies off)
import { open } from './lib.mjs'; import fs from 'node:fs'; const st = process.argv[2] || 'arctic', o = await open('?tier=full&stage=' + st, { w: 640, h: 360 });
try {
  const P = await o.pg.evaluate(() => { window.requestAnimationFrame = () => 0; const B = __bz, P = {}, pic = n => { B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .88) }, nn = i => String(i).padStart(2, '0');
    B.TAKE.on = false; B.startGame(true); for (let i = 0; i < 12; i++) { B.step(11); pic('blink_' + nn(i)) }
    while (B.G.phase !== 'boss') B.step(1); B.step(60); B.finishBoss(B.BOSS.cur); while (B.SIG.out[0] < 0) { B.G.hp = 100; B.step(1) } for (let i = 0; i < 12; i++) { pic('out_' + nn(i)); B.step(9) }
    while (B.OFFER.length < 2) B.step(1); B.step(50); for (let i = 0; i < 12; i++) { pic('crates_' + nn(i)); if (i === 3) { const p = B.OFFER[1].p, v = p.pos.clone().project(B.cam); B.setAim((v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight); B.G.firing = true } B.step(9); if (i === 4) B.G.firing = false } return P });
  for (const k in P) fs.writeFileSync(`tools/shots/film/hf_${st}_${k}.jpg`, Buffer.from(P[k].split(',')[1], 'base64')); console.log(st, Object.keys(P).length, 'frames, errs', o.errs.slice(0, 3))
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 300), o.errs.slice(0, 3)) } finally { await o.close() }
