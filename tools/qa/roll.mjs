// PAGE=next/index.html node tools/qa/roll.mjs <stage> <scene,...> [w h]   stills of the tank: start, mid, drive, block, racks, cut, signs, lasers, rail, pod, mort, main, board, grab, crate
import { open } from './lib.mjs'; import fs from 'node:fs'; const [st = 'city', list = 'start', w = '1280', h = '720'] = process.argv.slice(2), dir = 'tools/shots/roll'; fs.mkdirSync(dir, { recursive: true });
const o = await open('?stage=' + st, { w: +w, h: +h }), { pg } = o;
try {
  await pg.evaluate(() => { const B = __bz; B.startGame(); window.requestAnimationFrame = () => 0; window.go = (n, f) => { for (let i = 0; i < n; i++) { B.G.hp = 100; B.G.sh = 150; if (B.SP.warn <= 0 && B.SP.run <= 0) B.SP.k = 0; f && f(); B.step(1) } }; window.wipe = () => { B.E.list.forEach(e => e.gone = true); B.step(1) };
    window.calm = s => { B.startGame(); B.G.phase = 'x'; B.ROLL.want = 0; B.ROLL.v = 0; wipe(); if (s !== undefined) B.rollBy(s - B.ROLL.s, true) }; window.boss = i => { calm(0); B.E.fireOK = false; const e = B.spawnBoss(i); go(430); return e } });
  const SC = {
    start: () => { calm(-30); go(5) }, mid: () => { calm(0); go(5) }, push: () => { calm(24); go(5) }, out: () => { calm(150); go(5) }, entry: () => { calm(-150); go(5) },
    block: () => { calm(150); const p = __bz.roadblock(-75); go(5) }, signs: () => { calm(30); __bz.showSigns(-70); go(5) }, crate: () => { calm(0); const p = __bz.supplyDrop(); p.pos.set(-6, 24, -42); go(3) },
    lasers: () => { calm(0); for (let i = 0; i < 7; i++) __bz.spawn('drone'); go(330); __bz.SP.i = 0; __bz.deploy('las', 9); go(50); __bz.fire(); go(50) },
    rail: () => { calm(0); for (let i = 0; i < 3; i++) __bz.spawn('gunship'); go(420); __bz.SP.i = 1; __bz.deploy('rail', 9); go(50); __bz.fire(); go(20) },
    mort: () => { calm(0); for (let i = 0; i < 9; i++) __bz.spawn('drone'); go(330); __bz.SP.i = 3; __bz.deploy('mort', 9); go(50); __bz.fire(); go(18) },
    pod: () => { calm(0); for (let i = 0; i < 5; i++) __bz.spawn('drone'); go(330); __bz.SP.i = 2; __bz.deploy('pod', 9); go(60); __bz.fire(); go(75) },
    racks: () => { calm(170); __bz.deploy('pod', 9); go(40); __bz.barrage(60, 1, 40, true); __bz.ROLL.v = 16; __bz.CINE.on = false; const B = __bz; B.cineRacks(); go(48) },
    wall: () => { calm(-150); __bz.deploy('pod', 9); go(30); __bz.barrage(60, 1, 40, true); go(125) },
    main1: () => { const e = boss(1); __bz.E.fireOK = true; e.hp = e.hpMax * 0.08; __bz.damage(e, 1, 'laser'); go(60) }, main2: () => { __bz.finisher(__bz.BOSS.cur); go(72) }, main3: () => { go(60) }, main4: () => { go(120) },
    board: () => { calm(0); __bz.boarders(3); go(640) }, grab: () => { const e = boss(2); __bz.E.fireOK = true; e.next = 99; e.guns[0].st = 'grab'; e.guns[0].t = 0; go(230) },
    guns: () => { calm(0); __bz.UP.guns = 2; __bz.UP.racks = 1; for (let i = 0; i < 6; i++) __bz.spawn('drone'); go(330) } };
  for (const n of list.split(',')) { const s = await pg.evaluate(f => { (0, eval)('(' + f + ')')(); const B = __bz; B.VIEW.sway = B.VIEW.swayY = 0; const t = performance.now(); B.render(); return B.ROLL.s.toFixed(1) + ' n' + B.E.list.length + ' ' + B.G.phase + ' ' + B.R.info.render.calls + 'dc ' + (B.R.info.render.triangles / 1e6).toFixed(2) + 'M' }, SC[n].toString()); await pg.waitForTimeout(250); await pg.screenshot({ path: `${dir}/${st}_${n}.jpg`, type: 'jpeg', quality: 85 }); console.log(st, n, s) }
} catch (e) { console.log('FAIL', st, e.message.slice(0, 600)) } finally { console.log('errs', o.errs.slice(0, 6)); await o.close() }
