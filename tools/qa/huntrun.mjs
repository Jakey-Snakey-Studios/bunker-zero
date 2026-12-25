// Giant Hunt with a simulated player: WHO=weak|human|strong SOFT=1 PAGE=next/index.html node tools/qa/huntrun.mjs <stage> [runs]
// Prints per run: how it ended, clock, hull, stops, time per boss, upgrades taken. PICS=1 writes tools/shots/film/hunt_<stage>_<name>.jpg of one run instead
import { open } from './lib.mjs'; import fs from 'node:fs'; const st = process.argv[2] || 'city', N = +(process.argv[3] || 3), pics = !!process.env.PICS;
const o = await open('?autoplay=' + (process.env.WHO || 'human') + (pics || process.env.TIER ? '&tier=' + (process.env.TIER || 'full') : '') + '&stage=' + st, pics ? { w: 800, h: 450 } : { w: 320, h: 180 });
try {
  const r = await o.pg.evaluate(async ([N, pics]) => {
    window.requestAnimationFrame = () => 0; const B = __bz, P = {}, out = [], wait = ms => new Promise(r => setTimeout(r, ms)), pic = n => { if (!pics || P[n]) return; B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .88) }; const keep = { ...localStorage };
    for (let r = 0; r < (pics ? 1 : N); r++) { B.startGame(true); let n = 0, sec = 0, lo = B.G.hp, t0 = 0, offers = 0, was = 0; const per = [], bad = [];
      while (B.G.mode === 'play' && n < 40000) { B.step(1); n++; const G = B.G; lo = Math.min(lo, G.hp);
        if (n === 40) pic('blink'); if (G.phase === 'boss' && B.BOSS.cur?.t > 6) pic('fight' + G.sector); if (B.OFFER.length === 2 && !was) offers++; if (B.OFFER.length && B.OFFER[0].p.pos.y < 30) pic('offer' + G.sector); was = B.OFFER.length; if (G.phase === 'clear' && G.phT < 5.4) pic('out' + G.sector);
        if (G.sector !== sec || G.phase === 'clear' && per.length === G.sector) { if (per.length < G.sector + (G.phase === 'clear')) { per.push(+(B.H.t - t0).toFixed(0)); t0 = B.H.t } sec = G.sector } if (G.phase === 'wave' || G.phase === 'drive') bad.push(G.phase); if (n % 600 === 0) await wait(0) }
      const how = B.G.mode; let k = 0; while (B.G.mode === 'over' && k++ < 200) { B.step(3); await wait(40) }
      out.push(`${how === 'over' && B.G.hp > 0 ? 'WON' : how === 'over' ? 'lost at boss ' + (B.G.sector + 1) : how} clock ${B.H.t.toFixed(1)} hull low ${lo.toFixed(0)} stops ${B.H.stops} bosses ${per.join('/')} s, offers ${offers}, upgrades ${B.G.ups}, reds out ${B.SIG.out.filter(x => x >= 0).length}, panel ${document.getElementById('rt').textContent} | ${document.getElementById('rs').textContent} | ${document.getElementById('rk').textContent}${bad.length ? ', WRONG PHASE ' + bad[0] : ''}, labels left ${document.querySelectorAll('.pick').length}`); }
    const touched = Object.keys(localStorage).filter(k => localStorage[k] !== keep[k]);
    /* a normal run right after must be a normal run */ B.startGame(); B.step(30); out.push('then a normal run: phase ' + B.G.phase + ', hunt ' + B.G.hunt + ', place ' + B.ROLL.s.toFixed(0) + '; saved keys ' + touched.join(' ')); return { P, out } }, [N, pics]);
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/hunt_${st}_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); console.log(st, process.env.WHO || 'human', '\n ' + r.out.join('\n ')); console.log('errs', o.errs.slice(0, 3))
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 500), o.errs.slice(0, 3)) } finally { await o.close() }
