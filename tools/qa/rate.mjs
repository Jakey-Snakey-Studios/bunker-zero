// Does the game play the same at any frame rate? Steps the same scenes at 60, 144 and 240 steps per second and compares: [STAGE=ufo] PAGE=next/index.html node tools/qa/rate.mjs [repeats]
import { open } from './lib.mjs'; const N = +(process.argv[2] || 6), o = await open('?uncap', { w: 640, h: 360 });
try { const out = {}; for (const hz of [60, 144, 240]) out[hz] = await o.pg.evaluate(async ([hz, N, SHIP]) => { window.requestAnimationFrame = () => 0; const B = __bz, base = new URL('.', document.querySelector('script[src*="src/main.js"]').src).href, { FX } = await import(base + 'fx.js'), en = await import(base + 'enemies.js'), { SH } = await import(base + 'core.js');
  const R = {}, add = (k, v) => { (R[k] ??= []).push(v) }, run = (s, f) => { for (let i = 0, n = Math.round(s * hz); i < n; i++) { B.step(1, 1 / hz); f && f(i / hz) } };
  const only1 = SHIP; const fresh = () => { B.startGame(); en.clearEnemies(); for (const k in B.G.dir) B.G.dir[k] = 1e9; for (const k of ['fire', 'smoke', 'glow', 'lines', 'puff']) FX[k].clear(); SH.k = 0; B.SP.k = 0; B.G.t = 20; B.G.firing = false };
  const only = () => { const D = B.G.dir; for (const k in D) D[k] = 1e9; B.SP.k = 0 };
  for (let r = 0; r < N; r++) { let seed = 7 + r * 31; Math.random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 };
    if (!only1) { /* speed: how far each kind gets */
    for (const [k, s] of [['drone', 4], ['gunship', 5], ['raider', 3], ['striker', 5]]) { fresh(); const e = B.spawn(k, {}), p = e.pos.clone(); let d = 0; run(s, () => { only(); d += e.pos.distanceTo(p); p.copy(e.pos) }); add('path_' + k, d) }
    /* fire rate and damage: hold the trigger on a mega ship */
    fresh(); const b = B.spawnBoss(0); run(9, only); const hp = b.hp, sh = B.G.shots; run(8, () => { only(); B.G.firing = true; const v = b.pos.clone().project(B.cam); B.setAim((v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight) }); add('shots_8s', B.G.shots - sh); add('bossDamage_8s', hp - b.hp); B.G.firing = false;
    } /* what the ship does back (SHIP=1 runs only this, for many repeats: it depends on chance) */
    fresh(); const q = B.spawnBoss(0); let hits = 0, hurt = 0, fireT = 0, starts = 0; const bh = en.E.beamHit, was = new Map(); en.E.beamHit = (n, t) => { hits++; hurt += n; bh(n, t) };
    run(SHIP ? 90 : 40, () => { only(); B.G.hp = 100; B.G.sh = 150; for (const g of q.guns) { if (g.st === 'fire' && was.get(g) !== 'fire') starts++; if (g.st === 'fire') fireT += 1 / hz; was.set(g, g.st) } }); en.E.beamHit = bh; add('shipBeams', starts); add('shipBeamSecs', fireT); add('shipHitsOnYou', hits); add('shipDamage', hurt); if (only1) continue;
    /* shake and special */
    for (const i of [0, 2, 3]) { fresh(); B.spawnBoss(0); run(8, only); SH.k = 0; B.SP.i = i; B.fire(); let m = 0, n = 0; run(1.4, t => { if (t > .5) { m += SH.k; n++ } }); add('shake_special' + i, m / n) }
    /* effects: smoke and fire behind a falling carrier, stacked glows on a hovering one */
    fresh(); const g = B.spawn('gunship', {}); B.spawn('drone', {}); run(3, only); let gl = 0, gn = 0; run(1, () => { only(); gl += FX.glow.P.length; gn++ }); add('glows', gl / gn); g.pos.y = 90; en.damage(g, 1e6, 'pulse'); run(1.2, only); add('crashSmoke', FX.smoke.P.length) }
  return Object.fromEntries(Object.entries(R).map(([k, v]) => [k, +(v.reduce((a, b) => a + b) / v.length).toFixed(2)])) }, [hz, N, !!process.env.SHIP]);
  for (const k in out[60]) console.log(k.padEnd(18), [60, 144, 240].map(h => String(out[h][k]).padStart(9)).join(' '), '  144 vs 60:', (out[144][k] / out[60][k] * 100).toFixed(0) + '%'); console.log('errs', o.errs.slice(0, 4)) } finally { await o.close() }
