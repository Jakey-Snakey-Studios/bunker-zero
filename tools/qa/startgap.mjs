// What runs inside a frame gap near the start: PAGE=next/index.html node tools/qa/startgap.mjs [stage] [seconds] [starts]   Real time on the card, with a code profile matched to each gap over 25 ms.
import { open } from './lib.mjs'; const [st = 'city', secs = '8', N = '3'] = process.argv.slice(2), o = await open('?autoplay=human&stage=' + st), { pg } = o;
try { const c = await pg.context().newCDPSession(pg); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 500 });
  await pg.waitForTimeout(500);
  for (let r = 0; r < +N; r++) { await c.send('Profiler.start');
    const g = await pg.evaluate(secs => new Promise(d => { const B = __bz, R = B.R, I = R.info, ev = [], out = [];
      if (!R.__w) { R.__w = 1; const s = R.setPixelRatio.bind(R); R.setPixelRatio = v => { (window.__ev || []).push([performance.now(), 'resolution ' + v.toFixed(2)]); s(v) }; const t = R.setRenderTarget.bind(R); R.setRenderTarget = (a, ...b) => { if (a && a.isWebGLCubeRenderTarget) (window.__ev || []).push([performance.now(), 'mirror ' + (b[0] ?? '')]); t(a, ...b) } } window.__ev = ev;
      (function gapMark() { const t = performance.now(); while (performance.now() - t < 12); })(); const t0 = performance.now(), q = () => [I.programs.length, I.memory.textures, I.memory.geometries]; let l = t0, p = q(), n = 0; B.startGame();
      (function f() { const now = performance.now(), k = q(); n++; if (now - l > 25) out.push({ at: +((now - t0) / 1000).toFixed(2), ms: Math.round(now - l), a: l - t0, b: now - t0, fresh: k.map((v, i) => v - p[i]).join('/'), ev: ev.filter(e => e[0] >= l - 20 && e[0] <= now).map(e => e[1]) }); p = k; l = now; now - t0 < secs * 1000 ? requestAnimationFrame(f) : d({ n, out, steps: ev.filter(e => /res/.test(e[1])).map(e => [+((e[0] - t0) / 1000).toFixed(2), e[1]]) }) })() }), +secs);
    const { profile: P } = await c.send('Profiler.stop'), by = new Map(P.nodes.map(n => [n.id, n])), up = new Map(); for (const n of P.nodes) for (const k of n.children || []) up.set(k, n.id);
    let t = P.startTime, z = 0; const S = P.samples.map((id, i) => { t += P.timeDeltas[i]; if (by.get(id).callFrame.functionName === 'gapMark') z = t; return [t, id] });
    if (!z) throw new Error('the time marker is missing from the profile');
    console.log(st, 'start', r + 1, 'frames', g.n, 'gaps', g.out.length, JSON.stringify(g.steps));
    for (const x of g.out) { const T = {}, seen = S.filter(s => s[0] >= z + x.a * 1000 && s[0] <= z + x.b * 1000); for (const [, id] of seen) { const h = new Set(); for (let i = id; i; i = up.get(i)) { const f = by.get(i).callFrame; h.add((f.functionName || 'anon') + ':' + f.url.split('/').pop().split('?')[0] + ':' + (f.lineNumber + 1)) } for (const k of h) T[k] = (T[k] || 0) + 1 }
      console.log(' ', x.at + 's', x.ms + 'ms', 'new', x.fresh, JSON.stringify(x.ev.slice(0, 8)), Object.entries(T).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' ' + Math.round(100 * v / seen.length) + '%').join(' | ')) }
    await pg.waitForTimeout(400) }
} catch (e) { console.log('FAIL', e.message.slice(0, 300)) } finally { console.log(o.errs.slice(0, 3)); await o.close() }
