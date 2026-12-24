// Machine motion for the android giants. Every joint is a motor: it runs at one steady speed, stops dead and rings for a moment. Nothing sways or breathes.
// The waist is a turret, the forearms are cannons with recoil, the legs lift, travel and stamp as three separate moves, and the hips ride on springs.
import { THREE, rnd, clamp } from './core.js';
import { snd3 } from './audio.js';
import { point, reach, turn } from './clips.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), _q = Q(), _q2 = Q(), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1);
const J = (v = 0) => ({ v, d: 0, o: 0, od: 0 }), sideX = s => s === 'L' ? 1 : -1;
/* sh: arm raised forward from hanging. el: elbow bend. sp: arm out to the side (radians) */
export const newMech = () => ({ waist: J(), pitch: J(0.1), hy: J(), hp: J(0.2), L: { sh: J(0.15), el: J(1.3), sp: J(0.2) }, R: { sh: J(0.15), el: J(1.3), sp: J(0.2) }, kick: { L: 0, R: 0 }, sus: 0, susv: 0, roll: 0, off: 0, scan: 0, want: 0, t: 0 });
/* one motor: full speed, then a hard stop with a short ring */
function servo(j, to, top, dt, hard = 1) {
  const gap = to - j.v, acc = top * 7, want = Math.sign(gap) * Math.min(top, Math.sqrt(2 * acc * Math.abs(gap))), was = Math.abs(j.d); j.d += clamp(want - j.d, -acc * dt * 1.6, acc * dt * 1.6);
  if (Math.abs(gap) < Math.max(0.004, Math.abs(j.d) * dt)) { if (was > top * 0.12) j.od += j.d * 0.55 * hard; j.v = to; j.d = 0 } else j.v += j.d * dt; j.od += (-j.o * 420 - j.od * 15) * dt; j.o += j.od * dt; return was > top * 0.3;
}
const at = j => j.v + j.o;
/* the springs in the legs take a blow (a stamp, a shot, a landing) */
export const jolt = (e, k) => { e.J.susv += k };
export function mechPose(e, dt, H) {
  const b = e.b, g = b.rigged, h = b.h, M = e.J, sp = e.sp || 0, down = Math.max(e.down.L, e.down.R), dead = e.fin || e.dying, t = e.t; dt = Math.min(dt, 0.05); M.t += dt; let run = false;
  M.susv += (-M.sus * 95 - M.susv * 7.5) * dt; M.sus = clamp(M.sus + M.susv * dt, -0.06, 0.09); for (const s of ['L', 'R']) M.kick[s] *= Math.exp(-7 * dt);
  /* orders: the waist brings the working arm round, tracks the beam, or scans the field in steps */
  const w = M.aim, k = M.off; if (!dead && (M.scan -= dt) <= 0) { M.scan = rnd(1.6, 2.8); M.want = rnd(-0.2, 0.2) }
  let yaw = M.want * (sp > 0.02 ? 0.2 : 1), pit = b.lean + 0.05, F = { L: [0.12, 1.32, 0.2], R: [0.12, 1.32, 0.2] }, vY = 0.55, vA = 1.5;
  if (e.sal) { yaw = 0; pit = b.lean - 0.2; F.L = F.R = [0.05, 1.7, 0.42]; vY = 0.9 } else if (e.stomp) { yaw = e.stomp.s === 'L' ? -0.22 : 0.22; pit = b.lean - 0.08; F.L = F.R = [0.3, 1.5, 0.5] }
  else if (w) { const s = w.s, x = sideX(s); vY = 1.05; vA = 2.3;
    if (w.kind === 'gun') { yaw = -x * 0.13; F[s] = [w.sh, w.el, 0.06]; F[s === 'L' ? 'R' : 'L'] = [-0.25, 1.75, 0.22]; pit = b.lean + 0.02 }
    else if (w.kind === 'ham') { yaw = x * 0.42 * (1 - e.down[s] * 1.7); F[s] = [w.k > 0.35 ? 2.75 : 1.5, w.k > 0.35 ? 0.75 : 1.9, 0.18]; F[s === 'L' ? 'R' : 'L'] = [0.45, 1.5, 0.3]; pit = b.lean - 0.12 }
    else if (w.kind === 'beam') { yaw = w.yaw || 0; pit = b.lean + 0.06; F.L = F.R = [-0.3, 1.2, 0.5]; vY = 1.6 } }
  if (dead) { yaw = M.want; pit = b.lean + 0.42; F.L = [0.05, 0.12, 0.1]; F.R = [0.02, 0.3, 0.08]; vA = 3.2 } pit += down * 0.5 + e.near * 0.62 * (b.bend ?? 1);
  for (const s of ['L', 'R']) { if (e.limp[s]) F[s] = [0.05, 0.1, 0.12]; const m = M[s]; run = servo(m.sh, F[s][0], vA, dt) | run; run = servo(m.el, F[s][1], vA * 1.15, dt) | run; servo(m.sp, F[s][2], 0.9, dt) }
  run = servo(M.waist, yaw, vY, dt, 0.7) | run; servo(M.pitch, pit, down > 0 ? 3.4 : 0.8, dt, 0.5);
  if (run && !M.run && t - (M.st || -9) > 0.7) { M.st = t; snd3('mservo', e.pos.x, h * 0.6, e.pos.z, { vol: 0.6, rate: rnd(0.85, 1.05), ref: 230 }) } M.run = run;
  /* hips: level, over the planted foot, down on the springs */
  const gy = Math.min(e.foot.L.y - e.foot.L.up, e.foot.R.y - e.foot.R.up), lift = (e.foot.L.up - e.foot.R.up) / h, cr = (b.crouch ?? 0.09) + 0.17 * down + 0.17 * (b.bend ?? 1) * e.near + 0.13 * e.kneel; e.cr += (cr - e.cr) * Math.min(1, dt * 12);
  M.roll += (clamp(lift * 0.55, -0.05, 0.05) + (dead ? 0.09 * e.kneel : 0) - M.roll) * Math.min(1, dt * 7); const sx = -clamp(lift * 9, -1, 1) * h * 0.035; M.sx = (M.sx || 0) + (sx - (M.sx || 0)) * Math.min(1, dt * 6);
  e.pos.set(e.bx, gy + h * 0.55 - e.cr * h, e.bz); e.obj.position.copy(e.pos); e.inner.position.set(0, 0, 0); e.inner.rotation.set(0, 0, 0); b.root.position.set(M.sx, -h * 0.55 - M.sus * h, 0); b.root.rotation.set(0, 0, 0); g.all.forEach((o, i) => o.quaternion.copy(g.rest[i])); e.obj.updateMatrixWorld(true);
  for (const s of ['L', 'R']) { const q = e.foot[s], l = g.leg[s], L = g['l' + s]; reach(L, l, V3(q.x, q.y + l.ay, q.z), l.pole); const f = L[2]; f.parent.getWorldQuaternion(_q2); f.quaternion.copy(_q2.invert().multiply(_q.setFromAxisAngle(X, (q.tilt || 0)).multiply(l.q))); f.updateMatrixWorld(true) }
  /* the torso turns as one block on the waist */
  const kw = (M.kick.L - M.kick.R) * 0.12, base = g.spine[0]; turn(base, _q.setFromAxisAngle(Z, M.roll)); turn(base, _q.setFromAxisAngle(X, at(M.pitch) - (M.kick.L + M.kick.R) * 0.05)); turn(base, _q.setFromAxisAngle(Y, at(M.waist) + kw));
  /* the head tracks the tank on its own two motors */
  g.head.getWorldPosition(_v); const hy = dead ? 0.25 : clamp(Math.atan2(-_v.x, -10 - _v.z) - at(M.waist), -0.9, 0.9), hp = dead ? 0.5 : clamp(Math.atan2(_v.y - 14, -10 - _v.z) - at(M.pitch), -0.5, 0.6); servo(M.hy, hy, 1.3, dt); servo(M.hp, hp, 1.1, dt); turn(g.neck, _q.setFromAxisAngle(Y, at(M.hy))); turn(g.head, _q.setFromAxisAngle(X, at(M.hp)));
  const T = Q().setFromAxisAngle(Y, at(M.waist) + kw).multiply(_q.setFromAxisAngle(X, at(M.pitch) * 0.6));
  for (const s of ['L', 'R']) { const x = sideX(s), m = M[s], K = M.kick[s], sh = at(m.sh) - K * 0.42, el = at(m.el) + K * 0.6, a = at(m.sp), [, A, B, C] = g[s], dir = (u, side) => V3(x * Math.sin(side), -Math.cos(side) * Math.cos(u), Math.cos(side) * Math.sin(u)).applyQuaternion(T);
    point(A, B, A.getWorldPosition(V3()).addScaledVector(dir(sh, a), 50)); point(B, C, B.getWorldPosition(V3()).addScaledVector(dir(sh + el, a * 0.25 - (b.toe || 0)), 50));
    /* a hammer blow or a grab takes the hand to a place in the world */
    const to = e.down[s] > 0 ? H.hit(e, s) : e.grab[s] > 0 ? b.toe ? V3(x * 15, 27, -46) : V3(x * 12, 13 + Math.sin(e.grab[s] * Math.PI) * 26, b.clasp || -31) : null; if (to) { const u = e.down[s] || e.grab[s]; reach([A, B, C], g.len, C.getWorldPosition(V3()).lerp(to, u), V3(x * 0.75, 0.25, -0.65)) } }
}
const _v = V3();
