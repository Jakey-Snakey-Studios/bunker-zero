// The graveyard's dead side by side, close up, in every move: PAGE=next/index.html node tools/qa/deadlook.mjs    TIER=lite for the light bodies
// Writes tools/shots/film/dead_<move>.jpg, dead_face1.jpg, dead_face2.jpg and dead_big.jpg, and prints each body's height and how far its lowest point is off the ground
import { open } from './lib.mjs'; import fs from 'node:fs'; const tier = process.env.TIER || 'full', o = await open('?tier=' + tier + '&stage=grave', { w: 1600, h: 700 });
try {
  fs.mkdirSync('tools/shots/film', { recursive: true });
  const r = await o.pg.evaluate(n => {
    window.requestAnimationFrame = () => 0; const B = __bz, T = B.THREE, P = {}, N = [], c = B.cam; B.TAKE.on = false; B.startGame(); B.G.hp = B.G.hpMax = 1e6; B.step(2);
    for (const e of B.E.list) e.obj.visible = false; B.E.list.length = 0;
    const pic = k => { c.updateMatrixWorld(true); B.R.shadowMap.needsUpdate = true; B.render(); P[k] = B.R.domElement.toDataURL('image/jpeg', .9) }, L = [];
    for (let i = 0; i < n; i++) L.push(B.spawn('raider', { body: i, far: 1, x: (i - (n - 1) / 2) * 4.6, z: -38 }));
    const at0 = L.map(e => [e.pos.x, e.pos.z]); B.step(1); L.forEach((e, i) => { e.pos.x = at0[i][0]; e.pos.z = at0[i][1] }); const y = L.reduce((s, e) => s + e.pos.y, 0) / n;
    const put = (k, at) => { for (const e of L) { const W = e.W; W.mix.stopAllAction(); W.act[k].reset().play(); W.act[k].timeScale = 1; W.mix.update(W.act[k].getClip().duration * at); e.obj.position.copy(e.pos); e.obj.rotation.set(0, 0, 0); e.obj.updateMatrixWorld(true) } };
    /* a plain light from the front, only for these pictures */
    const sun = new T.DirectionalLight(0xfff2e0, 2.2); sun.position.set(6, y + 14, -10); sun.target.position.set(0, y, -38); B.S.add(sun, sun.target);
    const view = (px, py, pz, tx, ty, tz, f) => { c.position.set(px, y + py, pz); if (c.parent) { c.parent.updateWorldMatrix(true, false); c.parent.worldToLocal(c.position) } c.fov = f; c.updateProjectionMatrix(); c.lookAt(tx, y + ty, tz) };
    view(0, 4.5, -14, 0, 2.4, -38, 36);
    for (const [k, at] of [['idle', .3], ['walk', .3], ['run', .3], ['shoot', .45], ['fall', .98]]) {
      put(k, at); pic(k); L.forEach((e, i) => { const b = new T.Box3().setFromObject(e.W.rig, true); N.push(k + ' body ' + i + ': tall ' + ((b.max.y - b.min.y) / e.scale).toFixed(2) + ' m, lowest point ' + ((b.min.y - e.pos.y) / e.scale * 100).toFixed(0) + ' cm') }) }
    L.forEach((e, i) => { const h = []; let b = null; e.W.rig.traverse(o => { if (!b && o.isBone && /Head$/.test(o.name)) b = o }); for (let k = 0; k <= 10; k++) { put('shoot', k * .099); h.push(((b.getWorldPosition(new T.Vector3()).y - e.pos.y) / e.scale).toFixed(2)) } N.push('attack head height, body ' + i + ': ' + h.join(' ')) });
    put('idle', .3); const q = Math.min(9.2, (n - 1) * 2.3); view(-q + 2.3, 4.6, -31, -q + 2.3, 4, -38, 40); pic('face1'); view(q - 2.3, 4.6, -31, q - 2.3, 4, -38, 40); pic('face2');
    for (const e of L) e.obj.visible = false; const g = B.spawn('raider', { big: 1, far: 1, x: 0, z: -56 }); B.step(1); g.obj.rotation.set(0, 0, 0); g.W.mix.update(1); view(0, 7, -26, 0, 6, -56, 36); pic('big');
    return { P, N } }, tier === 'lite' ? 3 : 8);
  for (const k in r.P) fs.writeFileSync(`tools/shots/film/dead_${k}.jpg`, Buffer.from(r.P[k].split(',')[1], 'base64'));
  console.log(r.N.join('\n')); console.log('files', await o.pg.evaluate(() => __bz.LOADED.found + ' of ' + __bz.LOADED.of), 'errs', o.errs.slice(0, 6));
} catch (e) { console.log('FAIL', e.message.slice(0, 600), o.errs.slice(0, 6)) } finally { await o.close() }
