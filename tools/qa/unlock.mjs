// The frame loop without a lock: feeds it made-up screen timings (never more than 60 real frames a second, for the GPU). PAGE=next/index.html node tools/qa/unlock.mjs
import { open } from './lib.mjs';
const run = async (name, gap, secs) => { const o = await open('?uncap', { w: 640, h: 360 }); try { return [name, await o.pg.evaluate(async ([src, secs]) => { const B = __bz, gap = eval(src); let cb = null; const real = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = f => { cb = f; return 1 }; await new Promise(r => setTimeout(r, 120));
  const pr0 = B.R.getPixelRatio(), pr = [1]; let sim = performance.now() + 50, calls = 0, drawn = 0, t = 0; const T0 = B.G.t;
  while (t < secs) { const ms = gap(t, B.R.getPixelRatio() / pr0, calls); sim += ms; t += ms / 1000; const g = B.G.t, f = cb; f(sim); calls++; if (B.G.t !== g) drawn++; const p = +(B.R.getPixelRatio() / pr0).toFixed(2); if (p !== pr[pr.length - 1]) pr.push('@' + t.toFixed(0) + 's', p); await new Promise(r => setTimeout(r, 15)) }
  return { calls, drawn, resolution: pr.join(' ') } }, [gap, secs]), o.errs] } finally { await o.close() } };
const C = [['144 Hz screen', '() => 1000/144', 7], ['60 Hz screen', '() => 1000/60', 14], ['144 Hz, too slow, fewer pixels help', '(t, k, n) => n % 9 ? 6 + 12 * k * k : 7', 24], ['144 Hz, slow processor, fewer pixels do nothing', '(t, k, n) => n % 9 ? 18 : 7', 24]];
for (const r of await Promise.all(C.map(c => run(...c)))) console.log(...r);
