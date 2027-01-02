// The Desert Mantis's own motion (0.22.0). Every joint is aimed from the model's neutral pose, and each rides on a spring, so heavy parts trail and light parts snap.
// What makes it read as a mantis: it rocks from side to side to judge the distance, its head snaps and tilts, the scythes wait folded, a blow is a slow coil and then a whip,
// and when it is angry or hurt it rears up with its scythes and all four wings spread.
import { THREE, rnd, clamp } from './core.js';
import { FX } from './fx.js';
import { STAGE } from './stage.js';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1), _a = V3(), _b = V3(), _c = V3(), _m = new THREE.Matrix4(), _q = Q(), _p = Q();
const ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u) }, sx = s => s === 'L' ? 1 : -1, mix = (a, b, k) => a + (b - a) * k;
const ARM = ['Shoulder', 'Bicep', 'Forearm', 'Claw'], NUM = { L: { Shoulder: 14, Bicep: 13, Forearm: 12, Claw: 11, minishoulder: 20, minibicep: 19, miniforearm: 18, minipincer: 17, miniclaw2: 15, miniclaw1: 16, wing1: 32, wingtip1: 31, wing2: 35, wingtip2: 34, Jaw: 1, Pincer1: 4, Pincer2: 3, Pincer3: 2, Thigh: 58, Shin: 57, Foot: 56, toebase: 54 }, R: { Shoulder: 24, Bicep: 23, Forearm: 22, Claw: 21, minishoulder: 30, minibicep: 29, miniforearm: 28, minipincer: 27, miniclaw2: 25, miniclaw1: 26, wing1: 38, wingtip1: 37, wing2: 41, wingtip2: 40, Jaw: 5, Pincer1: 8, Pincer2: 7, Pincer3: 6, Thigh: 70, Shin: 69, Foot: 68, toebase: 66 } };
const basis = (d, h, out) => { _a.copy(d).normalize(); _c.crossVectors(_a, h); if (_c.lengthSq() < 1e-6) _c.crossVectors(_a, Math.abs(_a.y) < 0.9 ? Y : Z); _c.normalize(); _b.crossVectors(_c, _a); return out.setFromRotationMatrix(_m.makeBasis(_a, _b, _c)) };
/* read the neutral pose once: where every bone points, and its world turn */
export function bindBug(b, src) {
  const find = n => { let r = null; src.traverse(o => { if (o.name === n) r = o }); if (!r) throw Error('mantis: no bone ' + n); return r }, wp = o => o.getWorldPosition(V3()), g = b.bug = { m: {}, L: {}, R: {} };
  const add = (k, o, to, hint) => { const q = { o, q: o.getWorldQuaternion(Q()), d: null, inv: null }; if (to) { q.d = (to.isVector3 ? to.clone() : wp(to).sub(wp(o))); q.len = q.d.length(); q.d.normalize(); q.inv = basis(q.d, hint, Q()).invert() } return k[o.name.replace(/[lr]?_\d+$/, '')] = q };
  for (const n of ['Pelvis_72', 'Spine_44', 'Torso_43', 'Neck_10', 'Head_9', 'AbdomenBase_47', 'abdomen_46']) add(g.m, find(n));
  for (const s of ['L', 'R']) { const l = s.toLowerCase(), N = NUM[s], f = n => find(n + l + '_' + N[n]), x = sx(s), P = {}, put = (n, to, hint) => P[n] = add({}, f(n), to, hint); g[s] = P;
    /* arm straight out to the side, blade swept back */ put('Bicep', f('Forearm'), V3(0, 0, -1)); put('Forearm', f('Claw'), V3(0, 0, -1)); put('Claw', V3(x, 0, 0), V3(0, 0, -1)); P.Claw.len = P.Forearm.len * 1.05;
    put('minibicep', f('miniforearm'), Y); put('miniforearm', f('minipincer'), Y); put('minipincer', f('miniclaw1'), Y); for (const n of ['Jaw', 'Pincer1', 'Pincer2', 'Pincer3', 'miniclaw1', 'miniclaw2']) put(n);
    /* the width of a wing hangs down in the neutral pose */ put('wing1', f('wingtip1'), Y); put('wing2', f('wingtip2'), Y); put('Thigh', f('Shin'), Z); put('Shin', f('Foot'), Z); put('Foot', f('toebase'), Z); put('toebase'); P.toeY = wp(f('toebase')).y; P.Hip = f('Thigh'); P.Sh = f('Bicep') }
  /* the line of each blade from root to tip, in its own bone's space: the light that runs along it in a windup follows this */
  for (const s of ['L', 'R']) { const bone = g[s].Claw.o, pts = []; src.traverse(k => { if (!k.isSkinnedMesh) return; const id = k.skeleton.bones.indexOf(bone), I = k.geometry.attributes.skinIndex, W = k.geometry.attributes.skinWeight, v = V3(); if (id < 0) return; for (let i = 0; i < I.count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (I.getComponent(i, c) === id) w += W.getComponent(i, c); if (w > 0.6) pts.push(bone.worldToLocal(k.localToWorld(k.getVertexPosition(i, v))).clone()) } });
    let far = 1e-9; for (const p of pts) far = Math.max(far, p.length()); const N = 15, bins = Array.from({ length: N }, () => [V3(), 0]); for (const p of pts) { const q = bins[Math.min(N - 1, p.length() / far * N | 0)]; q[0].add(p); q[1]++ } g[s].edge = bins.filter(q => q[1]).map(q => q[0].divideScalar(q[1])) }
  g.up = wp(g.m.Torso.o).distanceTo(wp(g.m.Pelvis.o)); g.rest = wp(g.m.Pelvis.o); return g;
}
/* springs: k is how fast it answers, z under 1 rings */
const sp = v => ({ v, d: 0 }), vs = () => ({ v: null, d: V3() });
function go(s, to, k, z, dt) { s.d += ((to - s.v) * k * k - s.d * 2 * z * k) * dt; s.v += s.d * dt; return s.v }
function goV(s, to, k, z, dt) { if (!s.v) { s.v = to.clone(); return s.v } s.d.addScaledVector(_a.copy(to).sub(s.v), k * k * dt).multiplyScalar(Math.max(0, 1 - 2 * z * k * dt)); s.v.addScaledVector(s.d, dt); return s.v }
export const newBug = () => { const arm = () => ({ b: vs(), f: vs(), c: vs(), h: vs(), mb: vs(), mf: vs(), w1: vs(), w2: vs(), w: 0 }); return { t: rnd(0, 9), x: sp(0), y: sp(0), z: sp(0), pit: sp(0.5), yaw: sp(0), roll: sp(0), bend: sp(0.5), hy: sp(0), hp: sp(0), hr: sp(0), jaw: sp(0), ab: sp(0), aby: sp(0), open: sp(0), buzz: 0, snapT: 0.4, sy: 0, sr: 0, sp: 0, flick: 2, fl: 0, mini: 1, mt: { L: 0, R: 0 }, L: arm(), R: arm(), st: { x: 0, z: 0, k: 1 } } };
/* a blow lands on it: thrown back and round, wings out, and it has to catch itself */
export function bugHit(e, x, k) { const M = e.I; M.pit.d -= 3.4 * k; M.yaw.d -= (x || (Math.random() < 0.5 ? 1 : -1)) * 3.6 * k; M.roll.d += x * 1.7 * k; M.z.d -= 1.25 * k; M.hp.d -= 9 * k; M.hr.d += rnd(-9, 9) * k; M.jaw.d += 9 * k; M.fl = Math.max(M.fl, 0.5 + 0.35 * k); M.ab.d += 4 * k; for (const s of ['L', 'R']) for (const n of ['b', 'f']) M[s][n].d.add(V3(rnd(-4, 4), rnd(1, 6), rnd(-4, 1)).multiplyScalar(k)) }
const setW = (o, qw) => { o.parent.getWorldQuaternion(_p); o.quaternion.copy(_p.invert().multiply(qw)); o.updateMatrixWorld(true) };
const aim = (j, d, h) => setW(j.o, basis(d, h, Q()).multiply(j.inv).multiply(j.q));
const turned = (j, R) => setW(j.o, R.clone().multiply(j.q));
const eul = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
/* two bones to a point: where the middle joint goes */
function knee(a, to, la, lb, pole) { const d = to.clone().sub(a), L = clamp(d.length(), Math.abs(la - lb) * 1.05, (la + lb) * 0.99); d.normalize(); const x = (la * la - lb * lb + L * L) / (2 * L), y = Math.sqrt(Math.max(0, la * la - x * x)), n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return { k: a.clone().addScaledVector(d, x).addScaledVector(n, y), e: a.clone().addScaledVector(d, L) } }
/* poses of one scythe, in the chest's own frame, for the left side (x is mirrored): upper arm, forearm, blade */
const POSE = {
  /* 0.23.0 the folded blades hang a little open, so the waiting scythes read as scythes too */ guard: [[0.7, -0.55, 0.4], [0, 0.88, 0.42], [0.42, -0.82, 0.38]],
  coil: [[0.84, 0.42, -0.1], [0.6, 0.74, 0], [0.05, 0.5, 0.86]],
  spread: [[0.9, 0.34, 0.28], [0.62, 0.78, 0.1], [0.72, 0.1, 0.69]],
  limp: [[0.22, -0.95, 0.12], [0.04, -0.99, 0.1], [0.1, -0.8, 0.6]],
  prop: [[0.72, -0.5, 0.48], [0.3, -0.92, 0.25], [0.15, -0.5, 0.85]],
};
export function bugPose(e, dt0, H) {
  const b = e.b, g = b.bug, h = b.h, M = e.I; let n = Math.max(1, Math.ceil(dt0 * 110)); const dt = Math.min(dt0, 0.1) / n;
  for (let i = 0; i < n; i++) think(e, M, h, dt); place(e, M, g, h, H, Math.min(dt0, 0.1));
}
/* what the body wants this instant */
function think(e, M, h, dt) {
  M.t += dt; const b = e.b, t = M.t, spd = e.sp || 0, dead = e.dying || 0, fin = e.fin && !dead, calm = !dead && !fin, face = e.guns[2], wind = calm && face && !face.dead && face.st === 'wind' ? ease(face.t / 1.1) : 0, fire = calm && face && !face.dead && face.st === 'fire' ? 1 : 0, heart = e.guns[3], tear = calm && heart && heart.open && heart.st !== 'idle' ? (heart.st === 'wind' ? ease(heart.t / 1.2) : -1) : 0;
  const raised = Math.max(e.up.L, e.up.R), down = Math.max(e.down.L, e.down.R), side = e.up.L - e.up.R, hit = e.down.L - e.down.R, near = e.near, roar = clamp(e.roar, 0, 1), rush = clamp(spd * 5, 0, 1), still = calm ? 1 - clamp(raised + down + near + roar + wind + fire, 0, 1) : 0, u = dead ? clamp(e.dieT / 5, 0, 1) : 0, rise = e.state === 'in' ? e.sink : 0;
  M.still = still; M.threat = Math.max(roar, tear > 0 ? tear : 0); M.face = { wind, fire, tear }; M.dead = u; M.rush = rush;
  /* rocking: it leans out, holds, and leans back, never a smooth pendulum */
  const r0 = Math.sin(t * 1.5), rock = Math.sign(r0) * Math.pow(Math.abs(r0), 0.55) * (0.045 * still * (1 - rush) + 0.012), tremble = (raised > 0.75 ? 1 : 0) * Math.sin(t * 47) * 0.006 + roar * Math.sin(t * 41) * 0.008, heave = fin ? Math.sin(t * 2.3) : 0;
  const gait = e.foot.L.k < 1 ? Math.sin(e.foot.L.k * Math.PI) : e.foot.R.k < 1 ? -Math.sin(e.foot.R.k * Math.PI) : 0;
  /* the whole arc of its death: it rears, flails, its legs give and the chest hits the sand */
  const reel = dead ? Math.sin(clamp(u / 0.42, 0, 1) * Math.PI) : 0, fall = dead ? clamp((u - 0.42) / 0.36, 0, 1) ** 2.2 : 0;
  go(M.x, rock - gait * 0.028 - side * 0.03 + hit * 0.02 + reel * Math.sin(t * 5) * 0.03, 7, 0.75, dt);
  go(M.y, (b.stand ?? 0.41) - 0.1 * down * (1 - near) - 0.05 * raised * (1 - down) - 0.16 * near - (fin ? 0.19 + 0.022 * heave : 0) + 0.035 * (roar + wind * 0.6) - Math.abs(gait) * 0.012 + Math.abs(Math.sin(t * 1.5)) * 0.008 * still - fall * 0.31 + reel * 0.05, dead ? 9 : 10, 0.8, dt);
  go(M.z, 0.1 * down - 0.075 * raised * (1 - down) + 0.03 * rush - 0.06 * (roar + wind * 0.8) + 0.07 * fire + (near ? 0.02 * Math.sin(t * 12.57) * near : 0) + 0.1 * fall - 0.07 * reel, 9, 0.7, dt);
  go(M.pit, 0.44 + 0.4 * down * (1 - near) - 0.3 * raised * (1 - down) - 0.42 * roar - 0.36 * wind + 0.2 * fire + 0.2 * rush + (0.52 + 0.07 * Math.sin(t * 6.28)) * near + (fin ? 0.42 + 0.11 * heave : 0) + tremble - 0.7 * reel + 0.95 * fall + rise * 0.35, dead ? 11 : 10, 0.62, dt);
  go(M.bend, 0.36 + 0.26 * down - 0.16 * raised - 0.3 * roar - 0.2 * wind + 0.12 * fire + 0.28 * near + (fin ? 0.2 - 0.06 * heave : 0) + 0.02 * Math.sin(t * 2.1) + 0.2 * fall, 12, 0.6, dt);
  go(M.yaw, side * 0.42 * (1 - down) - hit * 0.5 + gait * 0.1 - rock * 1.3 + reel * Math.sin(t * 7) * 0.3 + 0.25 * fall, down > 0 ? 17 : 8, 0.66, dt);
  go(M.roll, rock * 1.6 - side * 0.1 - gait * 0.05 + (near ? (e.grab.L - e.grab.R) * 0.16 : 0) + fall * 0.22, 8, 0.7, dt);
  /* the head: fast little snaps, a tilt, a hold. In an attack it locks on */
  if ((M.snapT -= dt) <= 0) { const cool = still > 0.4; M.snapT = cool ? rnd(0.45, 1.7) : rnd(0.18, 0.5); M.sy = rnd(-0.3, 0.3) * (cool ? 1 : 0.25); M.sr = (Math.random() < 0.3 ? 0 : rnd(-0.55, 0.55)) * (cool ? 1 : 0.4); M.sp = rnd(-0.14, 0.14) * (cool ? 1 : 0.5); if (Math.random() < 0.4) M.jaw.d += 7 }
  go(M.hy, dead ? 0.5 * Math.sin(t * 9) * (1 - fall) : fin ? 0.25 * Math.sin(t * 0.9) : M.sy, 24, 0.7, dt); go(M.hr, dead ? 0.5 * Math.sin(t * 6) + fall * 0.5 : fin ? 0.3 : M.sr + M.roll.v * -0.6 + (near ? 0.2 * Math.sin(t * 9) : 0), 22, 0.62, dt); go(M.hp, (dead ? 0.2 - reel * 0.8 + fall * 0.3 : fin ? 0.45 : M.sp) - 0.42 * roar - 0.55 * wind + 0.18 * fire, 20, 0.62, dt);
  /* jaws: a nervous chitter, wide for a scream or the beam, biting at the tank when it has hold */
  const chew = Math.max(0, Math.sin(t * 19)) * Math.max(0, Math.sin(t * 2.3)); go(M.jaw, Math.max(0.12 + 0.3 * chew * still, roar * 1.1, wind * 0.9, fire * 1.25, near * (0.55 + 0.55 * Math.sin(t * 15)), down * 0.8, fin ? 0.35 + 0.2 * heave : 0, dead ? 0.8 : 0), 26, 0.6, dt);
  /* the abdomen trails the body: up when it rears, swinging behind every turn, breathing */
  go(M.ab, 0.1 + 0.12 * Math.sin(t * 2.1) * (0.4 + 0.6 * still) + 0.5 * (roar + wind * 0.8) + 0.32 * raised - 0.3 * down + 0.25 * near - M.pit.d * 0.1 - (fin ? 0.35 : 0) + reel * 0.5 - fall * 0.5, 6, 0.42, dt); go(M.aby, -M.yaw.v * 0.9 - M.yaw.d * 0.12 + M.x.d * 0.5 + 0.16 * Math.sin(t * 0.9), 5, 0.4, dt);
  /* wings: folded, a flick now and then, wide open to threaten, beating to drive a lunge */
  if ((M.flick -= dt) <= 0) { M.flick = rnd(2.2, 4.6); if (still > 0.3) M.fl = Math.max(M.fl, rnd(0.3, 0.55)) } M.fl = Math.max(0, M.fl - dt);
  const want = rise > 0.25 ? 0 : dead ? Math.max(reel, 0.35 * (1 - fall)) : fin ? 0.12 : clamp(Math.max(roar * 1.15, wind * 0.9, raised * 0.62, down * 0.75, rush * 0.45, near * 0.7, M.fl > 0 ? 0.42 : 0.1), 0, 1); go(M.open, want, want > M.open.v ? 17 : 7, 0.72, dt);
  const beat = dead ? (1 - fall) * 0.9 : fin ? 0 : clamp(Math.max(M.fl > 0 ? 0.8 : 0, rush * 0.9, down * 0.9, near * 0.6, roar * 0.35), 0, 1); M.buzz += (beat - M.buzz) * Math.min(1, dt * 14);
  for (const s of ['L', 'R']) { const A = M[s], x = sx(s), o = s === 'L' ? 'R' : 'L', up = e.up[s] * (1 - ease(e.down[s] * 1.6)), limp = Math.max(e.limp[s], dead ? fall : 0), ph = s === 'L' ? 0 : 1.7;
    const w = { guard: 1, coil: 0, spread: 0, limp: 0, prop: 0 }, put = (k, v) => { v = clamp(v, 0, 1); for (const q in w) w[q] *= 1 - v; w[k] += v };
    put('spread', Math.max(roar * 1.1, wind * 0.75, fire * 0.5, reel, tear ? 0.9 : 0)); put('coil', Math.max(ease(up), rise * 0.9)); put('prop', fin ? 1 : 0); put('limp', limp);
    const mixd = i => { const v = V3(); for (const q in w) if (w[q] > 0.001) v.addScaledVector(_b.fromArray(POSE[q][i]), w[q]); return v };
    const B = mixd(0), F = mixd(1), C = mixd(2), id = still * (1 - limp);
    /* folded, they are never at rest: they open a little, close, and feel the air */ B.y += id * 0.09 * Math.sin(t * 1.7 + ph); B.x += id * 0.07 * Math.sin(t * 1.1 + ph); F.y += id * 0.12 * Math.sin(t * 1.7 + ph - 0.6); F.z += id * 0.1 * Math.sin(t * 2.6 + ph); C.y += id * 0.2 * Math.sin(t * 1.7 + ph - 1.1); F.z += gait * x * 0.12; B.z += gait * x * 0.1;
    if (up > 0.7) { F.x += Math.sin(t * 43) * 0.025; C.y += Math.sin(t * 43 + 1) * 0.04 } if (up > 0.3) { /* while it waits at the top the blade circles, never a frozen pose */ F.x += 0.12 * up * Math.sin(t * 5.2); F.z += 0.12 * up * Math.cos(t * 5.2); C.x += 0.16 * up * Math.cos(t * 5.2); B.y += 0.05 * up * Math.sin(t * 2.6) } if (e.up[o] > 0.3) { /* the other arm swings out of the way, so the face stays in sight */ B.x += 0.3 * e.up[o]; B.z -= 0.2 * e.up[o]; F.x += 0.3 * e.up[o]; C.x += 0.35 * e.up[o] } if (dead) { const f = (1 - fall) * 0.5; B.y += Math.sin(t * 9 + ph) * f; F.x += Math.sin(t * 11 + ph) * f; F.y += Math.cos(t * 8 + ph) * f }
    const k = limp > 0.3 ? 5 : e.down[s] > 0 ? 26 : up > 0 ? 9 : roar > 0.4 ? 15 : 9, z = limp > 0.3 ? 0.16 : 0.62;
    goV(A.b, B.normalize(), k, z, dt); goV(A.f, F.normalize(), k * 1.08, z, dt); goV(A.c, C.normalize(), k * 1.2, z * 0.9, dt);
    /* the small arms keep busy: reaching, rubbing, tucked in when it strikes */
    const q = M.mt[s] = M.mt[s] + dt * (1 + 2.2 * still), rub = Math.max(0, Math.sin(q * 0.7 + ph)) * still, tw = Math.sin(q * 5 + ph) * 0.12; goV(A.mb, V3(0.6 - 0.25 * rub + 0.3 * roar, -0.62 + 0.3 * rub + tw + 0.5 * roar, 0.5 + 0.2 * near), 13, 0.55, dt); goV(A.mf, V3(-0.25 - 0.35 * rub + 0.7 * roar, -0.25 + 0.55 * rub - tw + 0.5 * roar, 0.95), 15, 0.5, dt) }
}
/* and the skeleton that does it */
function place(e, M, g, h, H, dt) {
  const b = e.b, t = M.t, deep = e.sink * h * 1.45, fL = e.foot.L, fR = e.foot.R, gy = Math.min(fL.y - fL.up, fR.y - fR.up), m = g.m, x0 = M.x.v * h, hipY = Math.max(0.1, M.y.v) * h, pit = M.pit.v, yaw = M.yaw.v;
  e.pos.set(e.bx, gy + h * 0.55 - deep, e.bz); e.obj.position.copy(e.pos); e.inner.position.set(0, 0, 0); e.inner.rotation.set(0, 0, 0); b.root.position.set(0, -h * 0.55, 0); b.root.rotation.set(0, 0, 0); e.obj.updateMatrixWorld(true);
  const pel = m.Pelvis.o; pel.position.copy(pel.parent.worldToLocal(V3(e.bx + x0, gy - deep + hipY, e.bz + M.z.v * h - h * 0.06))); pel.updateMatrixWorld(true);
  /* hips, waist and chest share the lean; the chest turns the most */
  const P = eul(pit * 0.62, yaw * 0.25, M.roll.v * 0.5), S1 = eul(pit * 0.62 + M.bend.v * 0.6, yaw * 0.6, M.roll.v * 0.8), T = eul(pit * 0.62 + M.bend.v, yaw, M.roll.v); turned(m.Pelvis, P); turned(m.Spine, S1); turned(m.Torso, T);
  /* the head stays on the tank */
  const hw = m.Head.o.getWorldPosition(V3()), to = M.look ||= V3(0, 12, -8), br = e.guns[2]; if (M.face.fire && br.path) to.copy(br.path(Math.min(1, br.t / br.dur))); else to.set(0, 12, -8); const dx = to.x - hw.x, dy = to.y - hw.y, dz = Math.max(18, to.z - hw.z), lim = M.dead ? 0.3 : 1, ly = clamp(Math.atan2(dx, dz), -0.8, 0.8) * lim, lp = clamp(Math.atan2(-dy, Math.hypot(dx, dz)), -0.5, 0.95) * lim; M.ly = (M.ly ?? ly) + (ly - (M.ly ?? ly)) * Math.min(1, dt * 12); M.lp = (M.lp ?? lp) + (lp - (M.lp ?? lp)) * Math.min(1, dt * 12);
  const hp = M.lp + M.hp.v + (M.dead ? pit * 0.6 : 0), hy = M.ly + M.hy.v; turned(m.Neck, eul(mix(pit * 0.62 + M.bend.v, hp, 0.45), mix(yaw, hy, 0.5), M.hr.v * 0.35)); const HQ = eul(hp - 0.1, hy, M.hr.v); turned(m.Head, HQ);
  for (const s of ['L', 'R']) { const q = g[s], x = sx(s), o = M.jaw.v; for (const [n, ky, kx] of [['Jaw', 0.34, 0.3], ['Pincer1', 0.62, 0.12], ['Pincer2', 0.3, 0], ['Pincer3', -0.35, 0]]) turned(q[n], HQ.clone().multiply(eul(o * kx, x * o * ky, 0))) }
  /* abdomen: three links, each lagging the one before */
  turned(m.AbdomenBase, eul(pit * 0.5 + M.ab.v * 0.5, yaw * 0.2 + M.aby.v * 0.4, 0)); turned(m.abdomen, eul(pit * 0.5 + M.ab.v + 0.06 * Math.sin(t * 2.1 - 0.7), yaw * 0.2 + M.aby.v, 0));
  const shut = eul((Math.min(0.25, pit * 0.3) - 0.45 * M.ab.v) * (1 - M.dead) - 0.1 * M.dead, yaw * 0.7, M.roll.v), WQ = shut.slerp(T, ease(M.open.v));
  for (const s of ['L', 'R']) { const x = sx(s), q = g[s], A = M[s], Wg = v => V3(v.x * x, v.y, v.z).applyQuaternion(WQ), W = v => V3(v.x * x, v.y, v.z).applyQuaternion(T);
    /* wings: from folded along the back to spread wide, the beat on top */
    { const k = clamp(M.open.v, 0, 1.2), bt = Math.sin(t * 58 + (s === 'L' ? 0 : 0.25)) * M.buzz, sh = Math.sin(t * 37) * 0.03 * k; for (const [n, A0, A1, am, ph] of [['wing1', [0.2, -0.16, -0.95], [0.84, 0.62, -0.25], 0.3, 1], ['wing2', [0.1, -0.06, -0.97], [0.62, 0.95, -0.3], 0.24, -1]]) { const d = V3(mix(A0[0], A1[0], k), mix(A0[1], A1[1], k) + (bt * am * ph + sh) * (0.45 + 0.55 * k), mix(A0[2], A1[2], k)).normalize(); const wd = V3(mix(0, -d.y, k), mix(1, d.x, k), mix(0, 0.25 + bt * 0.3, k)); aim(q[n], Wg(d), Wg(wd)) } }
    /* the scythe */
    const a = q.Sh.getWorldPosition(V3()); let B = W(A.b.v), F = W(A.f.v), C = W(A.c.v); const la = q.Bicep.len, lb = q.Forearm.len, dn = e.down[s], gr = e.grab[s];
    if (dn > 0.001 && e.limp[s] < 0.5 || gr > 0.001) { const hitP = gr > 0.001 ? V3(x * 17, 23 + Math.sin(ease(gr) * Math.PI) * 24, -47) : H.hit(e, s); let wq, tip;
      if (gr > 0.001) { wq = ease(gr); const pull = e.guns[s === 'L' ? 0 : 1].held ? Math.max(0, Math.sin(t * 12.57)) : 0; hitP.y += pull * 1.6; hitP.z -= pull * 2; tip = V3(-x * 0.3, -0.36, 0.88) }
      else { /* the blade goes in, sticks, then is ripped out */ /* broken in mid-swing it only ever draws back */ const pull = ease(dn * 1.7); wq = A.w = e.guns[s === 'L' ? 0 : 1].st === 'fire' ? dn : e.state === 'in' ? pull : Math.min(A.w, pull); hitP.add(V3(x * h * 0.03, h * 0.17, -h * 0.07)); tip = V3(-x * 0.12, -0.9, 0.42) }
      const K = knee(a, hitP, la, lb, V3(x * 0.9, 0.55, -0.35)), b1 = K.k.clone().sub(a).normalize(), f1 = K.e.clone().sub(K.k).normalize(); B.lerp(b1, wq).normalize(); F.lerp(f1, wq).normalize(); C.lerp(tip, wq).normalize() }
    /* 0.23.0 the windup is shown to the player: the forearm stands up beside the head and the blade lies flat to the eye, a hook against the sky. In the chest's own frame it pointed at the tank, so all you saw was its edge */
    { const sh = A.sh = ease(e.up[s] * 1.15) * (1 - ease(dn * 2)) * (1 - e.limp[s]) * (1 - gr) * (1 - M.dead), G = e.guns[s === 'L' ? 0 : 1];
      if (sh > 0.001) { /* three beats: up, a slow menacing sway, then a hard cock back just before it whips down */ const ck = A.ck = G.st === 'wind' ? ease((G.t * (e.rage ? 1.2 : 1) - 1.85) / 0.45) : (A.ck || 0) * Math.exp(-9 * dt), sw = (1 - ck) * Math.sin(t * 4.2), cw = (1 - ck) * Math.cos(t * 4.2), tr = ck * Math.sin(t * 47) * 0.03;
        B.lerp(V3(x * mix(0.9, 0.74, ck), mix(0.3, 0.46, ck) + 0.04 * cw, 0.08), sh).normalize(); F.lerp(V3(x * (mix(0.42, 0.06, ck) + 0.1 * sw + tr), 0.9, mix(0.06, -0.12, ck)), sh).normalize(); C.lerp(V3(x * mix(0.9, 0.78, ck), mix(-0.34, 0.14, ck) + 0.16 * cw + tr, 0.1), sh).normalize() } }
    q.Claw.o.scale.setScalar(1 + 0.3 * A.sh); /* the elbow hinge: blade side of the arm follows the blade */ aim(q.Bicep, B, C); aim(q.Forearm, F, C);
    const lit = !e.dying && (A.sh > 0.02 || dn > 0.05 && e.guns[s === 'L' ? 0 : 1].st === 'fire') ? Math.max(A.sh, 0.8 * dn) : 0;
    /* the claw's own axis carries on from the forearm as far as the blade lets it */ { const ax = F.clone().addScaledVector(C, -F.dot(C)); if (ax.lengthSq() < 0.02) ax.set(x, 0.2, 0).addScaledVector(C, -C.x * x); /* and when it comes down the blade lands flat to the eye as well */ if (dn > 0.001 && gr <= 0.001) ax.normalize().lerp(V3(x, 0.15, 0).addScaledVector(C, -(C.x * x + C.y * 0.15)), ease(dn * 1.6) * (1 - e.limp[s])); aim(q.Claw, ax.normalize(), C) }
    /* the whole blade lights up as it charges, root first, so it reads against a night sky */ if (lit) { const G = e.guns[s === 'L' ? 0 : 1], n = q.edge.length, run = clamp((G.t || 0) / 0.9, 0, 1), hot = A.ck || 0; q.edge.forEach((p, i) => { const k = G.st === 'wind' ? clamp(run * (n + 2) - i, 0, 1) : 1; if (k <= 0) return; const w = p.clone().applyMatrix4(q.Claw.o.matrixWorld), sz = h * (0.064 - 0.018 * i / n) * (1 + 0.25 * hot), a = lit * k * (0.36 + 0.1 * Math.sin(t * 20 - i * 0.6) + 0.2 * hot); FX.glow.add({ x: w.x, y: w.y, z: w.z + 2, life: 0.02, s0: sz, s1: sz, c: STAGE.ship, a0: a, a1: a }); if (hot > 0.3) FX.glow.add({ x: w.x, y: w.y, z: w.z + 2.5, life: 0.02, s0: sz * 0.4, s1: sz * 0.4, c: [1, 0.85, 0.7], a0: a * hot, a1: a * hot }) }) }
    const mb = W(A.mb.v.clone().normalize()), mf = W(A.mf.v.clone().normalize()); aim(q.minibicep, mb, W(Y)); aim(q.miniforearm, mf, W(Y)); aim(q.minipincer, mf.clone().addScaledVector(W(V3(0, -1, 0)), 0.4), W(Y));
    /* the leg: toes on the ground, a raised heel behind them, the knee out and forward */
    const f = e.foot[s], lift = clamp(f.up / (h * 0.06), 0, 1), fold = M.dead > 0.42 ? clamp((M.dead - 0.42) / 0.36, 0, 1) : 0, toe = V3(f.x, f.y - deep + q.toeY, f.z), ank = 0.62 + 0.45 * lift + 0.3 * clamp((0.44 - M.y.v) * 4, 0, 1) + 0.3 * fold, ft = V3(x * 0.16, Math.cos(ank), -Math.sin(ank)).normalize(), heel = toe.clone().addScaledVector(ft, q.Foot.len), hp0 = q.Hip.getWorldPosition(V3()), pole = V3(x * (0.55 + 0.9 * fold), 0.35, 0.9), Kn = knee(hp0, heel, q.Thigh.len, q.Shin.len, pole);
    const fwd = V3(x * 0.3, 0, 1); aim(q.Thigh, Kn.k.clone().sub(hp0), fwd); aim(q.Shin, Kn.e.clone().sub(Kn.k), fwd); aim(q.Foot, toe.clone().sub(Kn.e), fwd); turned(q.toebase, eul(lift * 0.55 * (f.k < 0.6 ? 1 : -0.35), x * 0.28, 0)) }
}
