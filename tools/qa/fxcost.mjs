// What the fire and smoke cost: the same frame drawn with and without them, GPU finished, 1080p, a busy fight. sh tools/qa/cool.sh node tools/qa/fxcost.mjs <stage> [&fx=0]
import { open } from './lib.mjs'; const [st, q = ''] = process.argv.slice(2), o = await open('?autoplay&stage=' + st + q, { w: 1920, h: 1080, page: 'next/index.html' });
try {
  console.log(st, q || 'new', JSON.stringify(await o.pg.evaluate(async () => {
    const B = __bz, gl = B.R.getContext(), px = new Uint8Array(4), on = [], off = [], slow = [], M = []; window.requestAnimationFrame = () => 0; B.startGame();
    B.S.traverse(m => { if (m.name === 'jss-fx') M.push(m) }); for (const k of ['boom', 'fire', 'smoke']) if (B.FX[k].mesh) M.push(B.FX[k].mesh);
    const draw = () => { const t = performance.now(); B.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t }, spr = [];
    for (let i = 0; i < 900; i++) { B.G.sh = 150; B.step(1) } draw(); draw(); const p0 = B.R.info.programs.length;
    for (let i = 0; i < 150; i++) { B.G.sh = 150; if (i % 20 === 0) { B.bigBlast(-30 + i % 60, 6, -90, 2); B.explosion(25, 25, -80, 0.9); B.explosion(-20, 30, -95, 0.9) } B.step(2);
      const V = M.map(m => m.visible), T = {}; for (const w of i & 1 ? [1, 0] : [0, 1]) { M.forEach((m, j) => { m.visible = w ? V[j] : false }); T[w] = draw() } M.forEach((m, j) => { m.visible = V[j] });
      on.push(T[1]); off.push(T[0]); spr.push(M.reduce((a, m) => a + (m.visible ? m.geometry.instanceCount : 0), 0)); if (Math.max(T[0], T[1]) > 40) slow.push([i, +T[1].toFixed(0), +T[0].toFixed(0), B.R.info.programs.length - p0]); await new Promise(r => setTimeout(r, 45)) }
    const Q = (a, p) => +[...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(1), D = on.map((v, i) => v - off[i]);
    return { withFx: [Q(on, .5), Q(on, .95)], without: [Q(off, .5), Q(off, .95)], fxCost: [Q(D, .5), Q(D, .95)], sprites: [Q(spr, .5), Q(spr, 1)], slow, pixels: gl.drawingBufferWidth * gl.drawingBufferHeight, gpu: B.GPU.slice(7, 48) } })), o.errs.slice(0, 3));
} finally { await o.close() }
