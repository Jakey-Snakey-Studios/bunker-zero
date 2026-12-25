// Creature motion for the monster giants: real Mixamo clips (baked by tools/bake_clips.mjs) played on any humanoid giant, whatever its own bone axes are.
// Each frame stores how far every bone has turned in the world from the T-pose; here that turn is applied to the giant's own T-pose.
import { THREE, MAN } from './core.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), _q = Q(), _q2 = Q(), _p = V3(), _r = V3(), _s = V3(), Y = V3(0, 1, 0);
/* turn a bone by a world rotation; point it so the line to its child runs to a place; bend a two-bone limb to a target */
export function turn(bone, qw) { bone.parent.getWorldQuaternion(_q2); bone.quaternion.premultiply(_q2.clone().invert().multiply(qw).multiply(_q2)); bone.updateMatrixWorld(true) }
export function point(bone, child, to) { bone.getWorldPosition(_p); child.getWorldPosition(_r).sub(_p).normalize(); _s.copy(to).sub(_p).normalize(); _q.setFromUnitVectors(_r, _s); turn(bone, _q) }
export function reach([a, f, h], { a: la, b: lb }, target, pole) {
  a.getWorldPosition(_p); const S0 = _p.clone(), d = target.clone().sub(S0), L = Math.min(Math.max(d.length(), Math.abs(la - lb) * 1.05), (la + lb) * 0.985); d.normalize();
  const x = (la * la - lb * lb + L * L) / (2 * L), y = Math.sqrt(Math.max(0, la * la - x * x)), n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), elbow = S0.clone().addScaledVector(d, x).addScaledVector(n, y);
  point(a, f, elbow); point(f, h, S0.clone().addScaledVector(d, L));
}
let DATA = null, NB = 0, FLIP = [];
export async function loadClips() {
  if (DATA) return DATA; return DATA = (async () => { const j = await (await fetch('assets/anim/creature.json?v=3')).json(); NB = j.bones.length; FLIP = j.bones.map(n => j.bones.indexOf(n.replace(/^(Left|Right)/, m => m === 'Left' ? 'Right' : 'Left')));
    for (const c of Object.values(j.clips)) { const s = atob(c.q), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); c.q = new Int16Array(u.buffer); c.run = c.p[c.p.length - 1] } DATA = j; return j })();
}
export const clip = n => DATA.clips[n];
/* the giant's bones in clip order, each with its world turn in the T-pose (arms straight out) */
export function bindClips(b) {
  const g = b.rigged, B = [g.hips, ...g.spine, g.neck, g.head, ...g.L, ...g.R, ...g.lL, ...g.lR], was = B.map(o => o.quaternion.clone()), wp = o => o.getWorldPosition(V3());
  for (const [s, x] of [['L', 1], ['R', -1]]) for (const i of [1, 2]) { const p = wp(g[s][i]); point(g[s][i], g[s][i + 1], p.add(V3(x * 10, 0, 0))) }
  for (const s of ['lL', 'lR']) for (const i of [0, 1]) { const p = wp(g[s][i]), f = wp(g[s][i + 1]).sub(p); f.set(f.x * 0.5, f.y, 0); point(g[s][i], g[s][i + 1], p.add(f)) }
  /* straightening the legs tips the feet up with them: lay the soles flat again, or the giant stands on its heels */
  if (b.plant) for (const s of ['L', 'R']) { const o = g['l' + s][2]; o.parent.getWorldQuaternion(_q2); o.quaternion.copy(_q2.invert().multiply(g.leg[s].q)); o.updateMatrixWorld(true) }
  b.bind = { B, rest: B.map(o => o.getWorldQuaternion(Q())), ay: g.leg.L.ay, H: 0, q: B.map(Q), hip: V3() }; const h = wp(g.hips), f = Math.min(wp(g.lL[2]).y, wp(g.lR[2]).y); b.bind.H = h.y - f;
  B.forEach((o, i) => o.quaternion.copy(was[i])); b.root.updateMatrixWorld(true);
}
const _a = Q(), _b = Q();
/* sample a clip into q (per-bone world turns) and hip (in hip heights; travel taken out for clips that walk) */
function sample(name, t, mir, loop, q, hip, w) {
  const c = DATA.clips[name], n = c.n - 1; let f = t / c.dur; f = loop ? ((f % 1) + 1) % 1 : Math.min(Math.max(f, 0), 1); const x = f * n, i = Math.min(n - 1, Math.floor(x)), k = x - i;
  for (let j = 0; j < NB; j++) { const s = mir ? FLIP[j] : j, A = (i * NB + s) * 4, B = A + NB * 4; _a.set(c.q[A], c.q[A + 1], c.q[A + 2], c.q[A + 3]); _b.set(c.q[B], c.q[B + 1], c.q[B + 2], c.q[B + 3]); _a.normalize().slerp(_b.normalize(), k); if (mir) { _a.y = -_a.y; _a.z = -_a.z } if (w >= 1) q[j].copy(_a); else q[j].slerp(_a, w) }
  const P = c.p, L = (o) => P[i * 3 + o] + (P[i * 3 + 3 + o] - P[i * 3 + o]) * k; _p.set(L(0) * (mir ? -1 : 1), L(1), L(2) - (loop ? c.run * f : 0)); if (w >= 1) hip.copy(_p); else hip.lerp(_p, w);
}
/* what a giant is playing. fade: seconds to blend from whatever it was doing */
export function play(e, name, o = {}) { const A = e.act; if (A && A.name === name && A.loop && o.loop) { A.rate = o.rate ?? A.rate; return A } e.was = A || null; e.mix = A ? 0 : 1; e.fade = o.fade ?? 0.4; return e.act = Object.assign({ name, t: 0, rate: 1, loop: false, mir: false }, o) }
export function stepClips(e, dt) {
  const A = e.act, W = e.was; A.t += dt * A.rate; if (W) { W.t += dt * W.rate; e.mix = Math.min(1, e.mix + dt / e.fade); if (e.mix >= 1) e.was = null }
}
/* put the body into the pose: feet on y, hips over (x, z), the whole giant turned by yaw */
export function applyClips(e, x, y, z, yaw, pit = 0) { /* pit: the whole body tipped back about its hips, head up. A clip's ox/oz: where it is played, in hip heights */
  const b = e.b.bind, q = b.q, A = e.act, W = e.was, m = e.mix * e.mix * (3 - 2 * e.mix); if (W) { sample(W.name, W.t, W.mir, W.loop, q, b.hip, 1); sample(A.name, A.t, A.mir, A.loop, q, b.hip, m) } else sample(A.name, A.t, A.mir, A.loop, q, b.hip, 1);
  _a.setFromAxisAngle(Y, yaw); if (pit) _a.multiply(_b.setFromAxisAngle(_s.set(1, 0, 0), -pit)); const H = b.H, h = b.hip, hips = b.B[0], w = W ? 1 - m : 0, ox = (A.ox || 0) * (1 - w) + (w ? (W.ox || 0) * w : 0), oz = (A.oz || 0) * (1 - w) + (w ? (W.oz || 0) * w : 0), P = V3(h.x * H, h.y * H + b.ay, h.z * H).applyQuaternion(_a).add(V3(x + ox * H, y, z + oz * H)); hips.parent.updateWorldMatrix(true, false); hips.position.copy(hips.parent.worldToLocal(P));
  for (let j = 0; j < NB; j++) { const o = b.B[j]; o.parent.getWorldQuaternion(_q2); o.quaternion.copy(_q2.invert().multiply(_b.copy(_a).multiply(q[j]).multiply(b.rest[j]))); o.updateWorldMatrix(false, false) }
  hips.updateMatrixWorld(true);
}
