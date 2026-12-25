// Can the player see and shoot the troopers clawing at the hull in a boss fight? WHO=human node tools/qa/decklook.mjs <stage> <sector> <fights>
// Prints per fight: result, lowest hull, seconds with a trooper on the deck, how much of that it was outside the view (and on which side), and where the view pointed
import { open } from './lib.mjs'; const [st = 'city', sc = '3', N = '6'] = process.argv.slice(2), o = await open('?autoplay=' + (process.env.WHO || 'human') + '&stage=' + st, { w: 320, h: 180 });
try {
  const out = await o.pg.evaluate(async ([sc, N]) => {
    window.requestAnimationFrame = () => 0; const B = __bz, V = B.THREE.Vector3, out = []; for (let r = 0; r < N; r++) {
      B.startGame(); B.G.sector = sc - 1; B.G.phase = 'wave'; B.G.secT = 58; B.G.shMax = B.G.sh = 180; B.UP.guns = 1; let n = 0, lo = 100, on = 0, low = 0, side = 0, pit = 0, most = 0, seen = false, longest = 0;
      while (B.G.mode === 'play' && n < 9000) { B.step(1); n++; if (B.G.phase === 'boss') seen = true; else if (seen) break; lo = Math.min(lo, B.G.hp); if (n % 600 === 0) await new Promise(r => setTimeout(r, 0)); if (!seen) continue;
        const L = B.E.list.filter(e => e.kind === 'raider' && e.alive && !e.dying && e.state === 'ledge'); if (!L.length) continue; on++; most = Math.max(most, L.length); pit += B.VIEW.pitch; for (const e of L) longest = Math.max(longest, e.onT || 0);
        const p = L.map(e => new V(e.pos.x, e.pos.y + 3.2, e.pos.z).project(B.cam)); if (p.every(v => v.y < -0.9)) low++; else if (p.every(v => Math.abs(v.x) > 0.95)) side++ }
      out.push(`${B.G.mode} low ${lo.toFixed(0)} deck ${(on / 60).toFixed(1)}s, below view ${(low / 60).toFixed(1)}s, beside ${(side / 60).toFixed(1)}s, longest ${longest.toFixed(1)}s, most ${most}, pitch ${(pit / Math.max(1, on) * 57.3).toFixed(1)}`) } return out }, [+sc, +N]);
  console.log(st, sc, '\n ' + out.join('\n ')); console.log('errs', o.errs.slice(0, 3))
} catch (e) { console.log(st, 'FAIL', e.message.slice(0, 300), o.errs.slice(0, 3)) } finally { await o.close() }
