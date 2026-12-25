// The radars hear the giants: when one walks in, every dish swings round to face it, and goes back to its sweep when it falls.
import { CLOCK, ROLL, clamp } from './core.js';
import { DISH } from './world.js';
export function stepDishes(dt, boss) { const b = boss && boss.giant && !boss.dying ? boss : null;
  for (let i = 0; i < DISH.length; i++) { const o = DISH[i], sweep = 0.2 + i * 1.9 + Math.sin(CLOCK.t * 0.16 + i * 2) * 0.9; if (!o.userData.sweeps) { o.userData.sweeps = true; o.rotation.y = sweep; continue }
    const want = b ? Math.atan2((b.bx || 0) - o.position.x, (b.bz ?? b.b.z) - o.position.z - ROLL.s) : sweep, d = Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y)); o.rotation.y += clamp(d * (1 - Math.exp(-3 * dt)), -1.3 * dt, 1.3 * dt) } }
