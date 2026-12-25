// The story in the background, the same on every stage and in any order: far ahead somebody still lights a lamp each night,
// and three red lights stand between you and it, one for each boss. A boss falls, its light goes out, and the lamp answers.
import { rnd, HALO } from './core.js';
import { FX } from './fx.js';
import { STAGE } from './stage.js';
/* where they stand on each stage's horizon: y of the lamp and of the reds, half the spread of the reds. The camera never leaves the tank, so they hold still while the road rolls by */
const AT = { coast: [17, 9, 34], ufo: [30, 21, 40], arctic: [32, 22, 40], city: [26, 17, 13], grave: [30, 20, 36] }, Z = -430;
export const SIG = { t: 0, out: [-1, -1, -1], answer: 9 };
export function resetSignal() { SIG.t = 0; SIG.out.fill(-1); SIG.answer = 9 }
/* boss i is down: its light stutters and dies, and the lamp answers a moment later */
export function redOut(i) { if (SIG.out[i] !== -1) return; SIG.out[i] = 0; SIG.answer = -0.9 }
const bump = (t, at, w) => Math.exp(-(((t - at) / w) ** 2));
/* off until the lights read on every stage: they work in the city and vanish against the arctic hills and the sunset. ?lamps shows them */
const ON = /[?&]lamps/.test(location.search);
export function stepSignal(dt, lost) { if (!ON) return;
  SIG.t += dt; SIG.answer += dt; const [y, yr, sp] = AT[STAGE.id] || AT.coast, t = SIG.t, down = SIG.out.filter(o => o >= 0).length;
  /* the lamp: two slow blinks as the run opens, a little stronger with every light that goes out; when the tank is lost it keeps blinking */
  let a = 0.42 + 0.14 * down; if (t < 2.6) a = 0.12 + 0.85 * (bump(t, 0.65, 0.24) + bump(t, 1.55, 0.24)); else if (lost) a = 0.2 + 0.7 * bump(t % 1.8, 0.9, 0.28); if (SIG.answer > 0 && SIG.answer < 3) a = Math.max(a, 0.95 * Math.sin(Math.min(1, SIG.answer / 0.5) * 1.57) * (1 - SIG.answer / 3) + a * 0.5); a = Math.min(1, a);
  const s = (8 + 6 * a) * HALO; FX.lamp.add({ x: 0, y, z: Z, r: 0, life: 0.02, s0: s, s1: s, c: [1, 0.93, 0.78], a0: a, a1: a });
  for (let i = 0; i < 3; i++) { let k = 0.74 + 0.2 * Math.sin(t * 2.4 + i * 1.9); if (SIG.out[i] >= 0) { const o = SIG.out[i] += dt; if (o > 1.1) continue; k *= (1 - o / 1.1) * (Math.random() < 0.45 ? 0.15 : rnd(0.9, 1.5)) } const q = 10 * HALO; FX.lamp.add({ x: (i === 2 ? 0 : i ? 1 : -1) * sp, y: yr - (i === 2 ? 3 : 0), z: Z + 25, r: 0, life: 0.02, s0: q, s1: q, c: [1, 0.07, 0.04], a0: k, a1: k }) }
}
