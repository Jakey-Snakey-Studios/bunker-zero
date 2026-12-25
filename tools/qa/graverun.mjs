// A whole graveyard run by a simulated player, with pictures at the moments that matter: WHO=human SOFT=1 PAGE=next/index.html node tools/qa/graverun.mjs [runs without pictures after the first]
// Writes tools/shots/film/run_<name>.jpg and prints shield, hull, zombies and lanterns per sector
import { open } from './lib.mjs'; import fs from 'node:fs'; const N = +(process.argv[2] || 0), o = await open('?autoplay=' + (process.env.WHO || 'human') + '&tier=full&stage=grave', { w: 800, h: 450 });
try { fs.mkdirSync('tools/shots/film', { recursive: true });
  const r = await o.pg.evaluate(async N => { window.requestAnimationFrame = () => 0; const B = __bz, P = {}, out = [], pic = n => { if (P[n]) return; B.R.shadowMap.needsUpdate = true; B.render(); P[n] = B.R.domElement.toDataURL('image/jpeg', .88) }, wait = () => new Promise(q => setTimeout(q, 0));
    for (let run = 0; run <= N; run++) { B.startGame(); let n = 0, ph = '', cur, most = 0; const L = [];
      while (B.G.mode === 'play' && n < 50000) { B.step(1); n++; const G = B.G, R = B.E.list.filter(e => e.kind === 'raider' && !e.dying), k = (G.sector + 1) + G.phase; if (k !== ph) { ph = k; cur = { k, at: Math.round(n / 60), sh: 999, hp: 999, z: 0, out: 0 }; L.push(cur) }
        cur.sh = Math.min(cur.sh, Math.round(G.sh)); cur.hp = Math.min(cur.hp, Math.round(G.hp)); cur.z = Math.max(cur.z, R.length); cur.out = B.LANT.list.filter(l => l.out).length; most = Math.max(most, R.length); if (n % 600 === 0) await wait();
        if (n === 180) pic('a_start'); if (G.phase === 'wave' && R.length > 12) pic('b_crowd' + (G.sector + 1)); const sp = R.find(e => e.spider && e.pos.z > -52 && e.pos.z < -24), bg = R.find(e => e.big && e.pos.z > -80); if (sp) pic('c_spider'); if (bg && bg.stone) pic('d_stone'); if (bg && !bg.dying && bg.state !== 'dig') pic('d_big'); if (R.some(e => e.snT > 1.2)) pic('e_snuff');
        if (G.phase === 'boss' && B.BOSS.cur) { const b = B.BOSS.cur, t = Math.floor(b.t); if ([2, 3, 4, 5, 6, 9, 14].includes(t)) pic('f_boss' + (G.sector + 1) + '_' + t) } if (G.sector === 2 && G.phase === 'wave' && G.secT > 1) pic('g_dark'); }
      if (!P.h_hill && /3clear/.test(L.at(-1).k)) { for (let i = 0; i < 330; i++) B.step(1); pic('h_hill') }
      out.push({ end: B.G.mode, s: Math.round(n / 60), score: B.G.score, most, L: L.map(c => `${c.k}@${c.at} sh${c.sh} hp${c.hp} z${c.z} dark${c.out}`).join(' | ') }) }
    return { P, out } }, N);
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/run_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); for (const q of r.out) console.log(q.end, q.s + 's', 'score', q.score, 'most zombies', q.most, '\n ', q.L); console.log(Object.keys(r.P).join(' ')); console.log('errs', o.errs.slice(0, 6)) }
catch (e) { console.log('FAIL', e.message.slice(0, 700), o.errs.slice(0, 6)) } finally { await o.close() }
