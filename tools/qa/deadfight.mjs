// The graveyard's dead in a real fight, seen as the player sees them: NAME=new PAGE=next/index.html SOFT=1 node tools/qa/deadfight.mjs    (NAME=old PAGE=index.html for the live bodies)
// Writes tools/shots/film/fight_<NAME>_<moment>.jpg: the full view, and for one body a close crop out of the same picture. Prints how fast running feet slide over the ground
import { open } from './lib.mjs'; import fs from 'node:fs'; const name = process.env.NAME || 'new', o = await open('?tier=full&stage=grave', { w: 1280, h: 720 });
try {
  fs.mkdirSync('tools/shots/film', { recursive: true });
  const r = await o.pg.evaluate(async () => {
    window.requestAnimationFrame = () => 0; let s = 11; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const B = __bz, T = B.THREE, V = () => new T.Vector3(), P = {}, N = [], slide = []; B.TAKE.on = false; B.startGame(); B.G.hp = B.G.hpMax = 1e6;
    const draw = () => { B.R.shadowMap.needsUpdate = true; B.render(); return B.R.domElement }, shot = k => { P[k] = draw().toDataURL('image/jpeg', .9) };
    const crop = (k, e) => { const c = draw(), a = V().copy(e.pos).project(B.cam), b = V().copy(e.pos).setY(e.pos.y + e.scale * 1.9).project(B.cam), H = c.height, W = c.width, h = Math.max(60, Math.abs(b.y - a.y) / 2 * H * 1.3), x = (a.x + 1) / 2 * W, y = (1 - (a.y + b.y) / 2) / 2 * H, q = document.createElement('canvas'); q.width = q.height = 640; q.getContext('2d').drawImage(c, x - h / 2, y - h / 2, h, h, 0, 0, 640, 640); P[k] = q.toDataURL('image/jpeg', .92) };
    const live = () => B.E.list.filter(e => e.kind === 'raider' && !e.dying && !e.big && !e.spider), feet = e => { const f = []; e.W.rig.updateWorldMatrix(true, true); e.W.rig.traverse(b => { if (b.isBone && /(Left|Right)Foot$/i.test(b.name)) f.push(b.getWorldPosition(V())) }); return f };
    const did = new Set(), once = (k, f) => { if (!did.has(k)) { did.add(k); f(); N.push(k + ' at ' + (n / 60).toFixed(1) + ' s') } }; let n = 0, ledge = null, kill = null; const last = new Map();
    while (n < 60 * 24 && did.size < 11) {
      B.G.sh = Math.max(B.G.sh, 60); B.step(1); n++; if (n % 300 === 0) await new Promise(q => setTimeout(q, 0)); const L = live();
      /* the lower foot should stand still while the body runs over it */
      if (n % 2 === 0) for (const e of L) { if (e.state !== 'run' || e.pos.z < -70 || e.W.cur !== 'run') { last.delete(e); continue } const f = feet(e), p = last.get(e); if (p && f.length === 2) { const i = f[0].y < f[1].y ? 0 : 1; slide.push(Math.hypot(f[i].x - p[i].x, f[i].z - p[i].z) * 30 / e.sp) } last.set(e, f) }
      const near = L.filter(e => e.state === 'run' && e.pos.z > -46).sort((a, b) => b.pos.z - a.pos.z)[0], up = L.find(e => e.state === 'dig' && e.digT > .6 && e.pos.z > -75);
      if (up) once('dig', () => { shot('dig'); crop('dig_close', up) }); if (near && L.length > 4) once('run', () => { shot('run'); crop('run_close', near) });
      const hop = L.find(e => e.state === 'hop' && e.hopT > .45); if (hop) once('hop', () => crop('hop_close', hop));
      ledge = ledge && ledge.state === 'ledge' && !ledge.dying ? ledge : L.find(e => e.state === 'ledge'); if (ledge) { for (const t of [.3, .8, 1.3, 1.9]) if (ledge.onT > t) once('ledge' + t, () => { if (t === .8) shot('ledge'); crop('ledge_close' + t, ledge) }); if (ledge.onT > 2.4 && !kill) { kill = ledge; B.damage(ledge, 999, 'main'); ledge = null } }
      const run2 = near && n > 60 * 14 && !did.has('fall'); if (run2) { B.damage(near, 999, 'main'); for (let i = 0; i < 45; i++) { B.step(1); n++ } once('fall', () => { shot('fall'); crop('fall_close', near) }) }
      const big = B.E.list.find(e => e.big && !e.dying && e.state !== 'dig'); if (big) once('big', () => { shot('big'); crop('big_close', big) });
    }
    slide.sort((a, b) => a - b); N.push('lower foot moves at ' + (slide[slide.length >> 1] * 100 | 0) + '% of the running speed (0 is planted, 100 is skating), ' + slide.length + ' readings'); return { P, N } });
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/fight_${name}_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64')); console.log(name + '\n' + r.N.join('\n')); console.log('errs', o.errs.slice(0, 6));
} catch (e) { console.log('FAIL', e.message.slice(0, 600), o.errs.slice(0, 6)) } finally { await o.close() }
