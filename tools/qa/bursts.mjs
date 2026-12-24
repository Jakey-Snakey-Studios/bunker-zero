// Visual Editor bursts, steady 60 fps on a virtual clock, HUD included: PAGE=next/index.html node tools/qa/bursts.mjs <stage> <outdir> <first burst number> <name,name,...>
// The simulated player plays a real run; each burst starts when its moment comes up. Bursts must be listed in the order they happen in a run.
import { open } from './lib.mjs'; import fs from 'node:fs';
const [st, out, first, names] = process.argv.slice(2), W = 896, H = 504; fs.mkdirSync(out, { recursive: true });
const BE = 'B.BOSS.cur&&B.BOSS.cur.giant&&!B.BOSS.cur.dying&&', GM = m => `B.BOSS.cur.guns.some(g=>g.mode==='${m}'&&g.st==='wind'&&g.t<.2)`;
const sp = i => `B.SP.i===${i}&&B.SP.warn>0&&B.G.phase==='wave'&&B.E.list.length>4`, M = {
  start: ['Roll Out', 'B.G.t>3', 0], lasers: ['Twin Lasers', sp(0), 0], rail: ['Side Railguns', sp(1), 0], racks: ['Missile Racks', sp(2), 0], mortar: ['Gravity Mortar', sp(3), 0],
  board: ['Boarders', 'B.E.list.some(e=>e.onT>0&&e.alive&&!e.dying)', 0], signs: ['Pick A Road', 'B.G.phase==="route"', 20], go: ['Breakthrough', 'B.G.phase==="drive"&&B.ROLL.v>12', 0], barrage: ['Full Barrage', 'B.G.phase==="drive"&&B.CINE.on', -1, 300],
  entry: ['Next Area', 'B.G.phase==="drive"&&B.DV.at.c1', 0], grab: ['Giant Grab', 'B.BOSS.cur&&(B.BOSS.cur.guns||[]).some(g=>g.st==="grab")', 0], roar: ['Roar', BE+'B.BOSS.cur.act&&B.BOSS.cur.act.name==="roar"', 0], swipe: ['Claw Smash', BE+GM('swipe'), 20], leap: ['Leap', BE+GM('leap'), 15], gun: ['Arm Cannons', BE+GM('gun'), 45], ham: ['Hammer Blow', BE+GM('ham'), 20], salvo: ['Missile Salvo', BE+'B.BOSS.cur.sal', 30, 300], stomp: ['Stomp', BE+'B.BOSS.cur.stomp', 0], face: ['Heavy Beam', BE+'B.BOSS.cur.guns.some(g=>g.at==="face"&&g.st==="wind")', 40], grip: ['Giant Grab', 'B.BOSS.cur&&(B.BOSS.cur.guns||[]).some(g=>g.st==="grab"&&B.BOSS.cur.near>.35)', 0], fin: ['Main Gun Finisher', 'B.G.sector>=1&&B.G.fin&&!B.G.fin.go', 0, 330], fin1: ['Ship Finisher', 'B.G.fin&&!B.G.fin.go', 0, 330], giant: ['Giant Walks In', 'B.BOSS.cur&&B.BOSS.cur.giant', 60, 330], fall: ['Giant Falls', 'B.BOSS.cur&&B.BOSS.cur.giant&&B.BOSS.cur.dying', 0, 320], late: ['Sector 3 Fight', 'B.G.sector===2&&B.G.phase==="wave"&&B.G.secT>45', 0] };
const o = await open('?autoplay=human&stage=' + st, { w: 1280, h: 720 }), { pg } = o;
try {
  await pg.evaluate(WHO => { const B = window.B = __bz, st = setTimeout.bind(window); let q = [], tm = []; window.V = performance.now(); window.WHO = WHO;
    window.requestAnimationFrame = f => q.push(f); window.setTimeout = (f, d = 0, ...a) => typeof f === 'function' ? tm.push({ t: V + d, f, a }) : 0; window.nap = ms => new Promise(r => st(r, ms));
    const due = () => { const d = tm.filter(x => x.t <= V); tm = tm.filter(x => x.t > V); d.forEach(x => x.f(...x.a)) };
    window.adv = () => { V += 1000 / 60; due(); const r = q; q = []; r.forEach(f => f(V)); for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime || 0) + 1000 / 60 } };
    window.skip = () => { V += 1000 / 60; due(); B.step(1); if (B.G.hp < 45) B.G.hp = 45 } }, !!process.env.WHO);
  await pg.waitForTimeout(200); await pg.evaluate(up => { adv(); B.startGame(); adv(); if (up) { B.UP.racks = 1; B.UP.guns = 1 } }, !!process.env.UPG);
  const cdp = await pg.context().newCDPSession(pg); let n = +first; const idx = [];
  for (const k of names.split(',')) { const [name, when, wait, len = 240] = M[k];
    const r = await pg.evaluate(async ([when, wait]) => { const f = eval('()=>!!(' + when + ')'); let i = 0; for (const e of document.getAnimations()) e.finish?.call && e.effect?.getTiming().iterations !== Infinity && e.finish(); while (!f() && B.G.mode === 'play' && i < 40000) { skip(); if (++i % 600 === 0) await nap(0) } for (let j = 0; j < wait; j++) skip(); return [B.G.mode, i, Math.round(B.G.runT * 1000)] }, [when, wait]);
    if (r[0] !== 'play') { console.log('MISSED', st, k, r); break }
    const t0 = Date.now(), fr = [];
    for (let i = 0; i < len; i++) { const d = await pg.evaluate(() => { adv(); return { x: +B.ROLL.s.toFixed(1), y: Math.round(B.G.hp), a: B.G.phase + (B.CINE.on ? ' shot' : ''), en: B.E.list.filter(e => e.alive && !e.dying).length, ...(window.WHO ? { who: B.E.list.map(e => e.kind + (e.onT ? ' TEAR' + e.onT.toFixed(1) : '') + (e.dying ? ' dying ' : ' ') + (e.state || '') + ' ' + ['x', 'y', 'z'].map(k => e.pos[k].toFixed(0)).join(',') + ' scr ' + (() => { const p = e.pos.clone(); p.y += 3; p.project(B.cam); return p.x.toFixed(2) + ',' + p.y.toFixed(2) })()).join(' | ') } : {}) } });
      const im = (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 58, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 1280, height: 720, scale: W / 1280 } })).data; fr.push({ t: Math.round(i * 1000 / 60), ...d, d: 'data:image/jpeg;base64,' + im }) }
    const J = JSON.stringify({ t0: r[2], fr }); fs.writeFileSync(`${out}/burst-${n}.json`, J); idx.push({ n, stage: st, name, t0: r[2], frames: len }); console.log(st, n, name, 'at', (r[2] / 1000).toFixed(0) + ' s', (J.length / 1e6).toFixed(1) + ' MB', ((Date.now() - t0) / 1000).toFixed(0) + ' s to record'); n++ }
  fs.writeFileSync(`${out}/part-${st}-${first}.json`, JSON.stringify(idx));
} catch (e) { console.log('FAIL', e.message.slice(0, 500)) } finally { console.log('errs', o.errs.slice(0, 5)); await o.close() }
