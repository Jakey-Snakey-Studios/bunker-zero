// Stutter hunt: node tools/qa/diag.mjs [simSeconds]. Drives the game as fast as it can; times step and render (with a GPU sync) per frame.
import { open } from './lib.mjs'; const secs = +(process.argv[2] || 60);
const o = await open('?autoplay&uncap', { dpr: +(process.env.DPR || 1), w: +(process.env.W || 1920), h: +(process.env.H || 1080) });
try { console.log(JSON.stringify(await o.pg.evaluate(async ([secs, dir]) => {
  const B = __bz, core = await import(dir), gl = B.R.getContext(), px = new Uint8Array(4); window.requestAnimationFrame = () => 0; await new Promise(r => setTimeout(r, 100));
  B.startGame(); B.G.secT = 45; const st = [], rn = [], bad = []; let hs = 0, sl = 0, n = 0, prevP = B.R.info.programs.length, spawns = {};
  const T0 = performance.now();
  for (let i = 0; i < secs * 60 && performance.now() - T0 < 50000; i++) {
    const before = { ...B.E.stats.spawn }, kb = JSON.stringify(B.E.stats.kill); if (core.HS.t > 0) { hs++; core.HS.t -= 1 / 60 } if (core.CLOCK.slowT > 0) { sl++; core.CLOCK.slowT -= 1 / 60 }
    const a = performance.now(); B.step(1); const b = performance.now(); B.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const c = performance.now(); n++;
    st.push(b - a); rn.push(c - b); const P = B.R.info.programs.length;
    if (c - a > 14 || P !== prevP) bad.push({ t: +(i / 60).toFixed(1), step: +(b - a).toFixed(1), render: +(c - b).toFixed(1), newProg: P - prevP, spawned: Object.keys(B.E.stats.spawn).filter(k => B.E.stats.spawn[k] !== before[k]).join(), kill: kb !== JSON.stringify(B.E.stats.kill), n: B.E.list.length }); prevP = P;
  }
  const q = (a, p) => +[...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(1);
  return { frames: n, px: [gl.drawingBufferWidth, gl.drawingBufferHeight], step: [q(st, .5), q(st, .95), q(st, .99), q(st, 1)], render: [q(rn, .5), q(rn, .95), q(rn, .99), q(rn, 1)], hitstopPct: +(hs / n * 100).toFixed(0), slowmoPct: +(sl / n * 100).toFixed(0), nBad: bad.length, bad: bad.sort((a, b) => b.step + b.render - a.step - a.render).slice(0, 16) };
}, [secs, '/' + (process.env.PAGE || 'index.html').replace(/[^/]*$/, '') + 'src/core.js']))); console.log(o.errs.slice(0, 4)) } finally { await o.close() }
