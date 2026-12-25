// The small story moments, filmed: SOFT=1 PAGE=next/index.html node tools/qa/story.mjs <stage> [dust]
// coast: a saved gun's lamp and the closing salute. arctic, ufo: dishes turning to a giant. ufo: the red beat in the sand.
// "dust" films the main gun's flak and dust puffs instead. Writes tools/shots/film/st_<stage>_<name>.jpg
import { open } from './lib.mjs'; import fs from 'node:fs';
const st = process.argv[2] || 'arctic', dust = process.argv[3] === 'dust', o = await open('?tier=full&stage=' + st, { w: 960, h: 540 });
try {
  const r = await o.pg.evaluate(async ({ st, dust }) => {
    window.requestAnimationFrame = () => 0; const B = __bz, P = {}, L = {}, pic = n => { B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .85) };
    const fresh = () => { B.startGame(); B.G.hp = B.G.hpMax = 1e6; B.step(60); let n = 60; while (B.CINE.on && n++ < 600) B.step(1); B.step(40); B.TAKE.at = -99; B.setAim(innerWidth / 2, innerHeight / 2) };
    const quiet = b => { for (const e of B.E.list) if (e !== b && e.alive && !e.dying) B.damage(e, 9999, 'special') }, deg = a => Math.round(a * 57.3);
    if (dust) { fresh(); B.flakBurst(-22, 34, -90, 1.6, 9); B.flakBurst(20, 1, -70, 1.4, 8, true); for (let i = 0; i < 9; i++) { const a = i * 0.7; B.FX.puff.add({ x: -20 + i * 5, y: 0.4, z: -42, vx: 0, vy: 4, vz: 0, life: 1.6, s0: 3, s1: 9, c: [0.62, 0.52, 0.44], a0: 0.6, a1: 0, drag: 1.8, r: a }) } for (const n of [4, 14, 18, 24]) { B.step(n); pic('dust' + n) } return { P, L } }
    /* lose while the Gravity Mortar's black star is open: it must not stay in the sky */
    { fresh(); let ball = null; B.S.traverse(m => { if (m.geometry && m.geometry.type === 'SphereGeometry' && m.material.color && m.material.color.getHex() === 0x05010c) ball = m }); B.SP.warn = 0; B.SP.i = 3; B.fire(); B.step(70); const open = ball.visible, run = B.SP.run; B.gameOver(); B.step(30); L.loss = { found: !!ball, open, run: +run.toFixed(1), mode: B.G.mode, ballAfter: ball.visible }; if (st === 'city') { pic('loss'); return { P, L } } }
    if (st === 'coast') {
      fresh(); const c = B.E.cows; for (const i of [0, 1]) { c[i].st = 'up'; c[i].by = null } B.step(30); L.lit = c.map(d => !!d.lit); pic('saved');
      quiet(null); B.step(300); quiet(null); B.step(1); c[2].st = 'gone'; B.G.sector = 2; B.G.phase = 'boss'; B.rollBy(30 - B.ROLL.s, true); const seen = []; B.victory(); for (let i = 0; i < 200; i++) { B.step(1); seen.push(c.map(d => d.flare > 0.97 ? 1 : 0).join('')); if ([50, 80, 108, 140].includes(i)) pic('salute' + i) } L.order = seen.map((s, i) => [i, s]).filter(([, s]) => s.includes('1')).filter(([, s], i, a) => !i || a[i - 1][1] !== s) }
    else {
      const sc = B.BOSSES.findIndex(b => st === 'ufo' ? b.burrow : b.giant); L.sector = sc + 1; if (sc >= 0) { fresh(); B.G.sector = sc; B.G.phase = 'warn'; B.G.phT = 0.01; const a0 = B.DISH.map(d => deg(d.rotation.y)); pic('before'); B.step(2); B.TAKE.at = -99; const b = B.BOSS.cur; L.name = b.b.name; L.dish = [a0]; let beat = 0;
        for (let i = 0; i < 240; i++) { quiet(b); B.step(1); if (b.b.burrow && b.t < 2.6) { const q = b.t % 0.86; if (q > 0.12 && q < 0.137 + 0.001) pic('beat' + beat++) } if (i % 60 === 59) L.dish.push(B.DISH.map(d => deg(d.rotation.y))) }
        L.want = B.DISH.map(d => deg(Math.atan2(b.bx - d.position.x, b.bz - d.position.z - B.ROLL.s))); pic('turned'); B.BOSS.cur && (B.BOSS.cur.dying = true); B.step(150); L.after = B.DISH.map(d => deg(d.rotation.y)) } }
    return { P, L }
  }, { st, dust });
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/st_${st}_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); console.log(st, JSON.stringify(r.L), Object.keys(r.P).join(' '), 'errs', o.errs.slice(0, 3))
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 400), o.errs.slice(0, 3)) } finally { await o.close() }
