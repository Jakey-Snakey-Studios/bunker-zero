// The Graveyard Hill picture on the title: the dead running at the camera between the lamps. SOFT=1 PAGE=next/index.html node tools/qa/gravepic.mjs
// Writes tools/shots/film/pick_<a|b|c>.png (1440 x 810). Heads stay in the upper half: the tile's name covers the lower part, and wide tiles crop the sides
import { open } from './lib.mjs'; import fs from 'node:fs'; const o = await open('?tier=full&stage=grave', { w: 1440, h: 810 });
try {
  fs.mkdirSync('tools/shots/film', { recursive: true });
  const r = await o.pg.evaluate(() => {
    window.requestAnimationFrame = () => 0; const B = __bz, T = B.THREE, P = {}, c = B.cam; B.TAKE.on = false; B.startGame(); B.G.hp = B.G.hpMax = 1e6; B.step(2);
    for (const e of B.E.list) e.obj.visible = false; B.E.list.length = 0; const hid = [];
    /* body, across, away, point in the run */
    const L = [[1, 0, -34, .3], [0, -4.6, -36.5, .75], [4, 4.4, -37, .1], [3, -8.6, -42, .45], [6, 8.8, -43, .6], [5, 1.9, -45, .9], [2, -3.2, -47, .2], [7, 5.8, -52, .5]].map(([body, x, z, at]) => { const e = B.spawn('raider', { body, far: 1, x, z }); return { e, x, z, at } });
    B.step(1); const y = L[0].e.pos.y;
    for (const { e, x, z, at } of L) { const W = e.W; W.mix.stopAllAction(); W.act.run.reset().play(); W.act.run.timeScale = 1; W.mix.update(W.act.run.getClip().duration * at); e.obj.position.set(x, e.pos.y, z); e.obj.rotation.set(0, -x * .02, 0); e.obj.updateMatrixWorld(true) }
    /* a cool key from the front left and a warm rim from a lamp, only for this picture */
    const key = new T.DirectionalLight(0xbfd4ff, 1.5); key.position.set(-10, y + 12, -12); key.target.position.set(0, y + 2, -38); const rim = new T.DirectionalLight(0xffa860, 1.6); rim.position.set(14, y + 9, -62); rim.target.position.set(0, y + 2, -38); B.S.add(key, key.target, rim, rim.target);
    const view = (px, py, pz, tx, ty, tz, f) => { c.position.set(px, y + py, pz); if (c.parent) { c.parent.updateWorldMatrix(true, false); c.parent.worldToLocal(c.position) } c.fov = f; c.updateProjectionMatrix(); c.lookAt(tx, y + ty, tz); c.updateMatrixWorld(true); B.R.shadowMap.needsUpdate = true; B.render(); return B.R.domElement.toDataURL('image/png') };
    P.a = view(0, 3.6, -20, 0, 2.4, -38, 38); P.b = view(-3, 2.4, -22, 0, 2.6, -38, 42); P.c = view(2, 5.5, -18, 0, 2, -38, 38);
    return P });
  for (const k in r) fs.writeFileSync(`tools/shots/film/pick_${k}.png`, Buffer.from(r[k].split(',')[1], 'base64')); console.log('done, errs', o.errs.slice(0, 4));
} catch (e) { console.log('FAIL', e.message.slice(0, 600), o.errs.slice(0, 4)); process.exitCode = 1 } finally { await o.close() }
