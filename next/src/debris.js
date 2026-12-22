// Wreckage cut from the machines' own models: at load every machine is split into chunks (its real plates, with its real
// textures, scorched). A kill throws those chunks from where they sat on the body, burning, and they bounce, splash and sink.
import { THREE, S, rnd, LITE, every } from './core.js';
import { FX } from './fx.js';
import { groundY } from './world.js';
import { DRY, ICE, STAGE } from './stage.js';

const KINDS = {}, ALL = [], C = [];
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _dq = new THREE.Quaternion(), HID = new THREE.Vector3(0, 0, 0);
export const CHAR = new Map();
function charred(mat) {
  let m = CHAR.get(mat); if (m) return m;
  m = new THREE.MeshStandardMaterial({ map: mat.map || null, normalMap: mat.normalMap || null, color: (mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1)).multiplyScalar(0.5), roughness: 0.72, metalness: 0.45, envMapIntensity: 0.7, side: THREE.DoubleSide });
  CHAR.set(mat, m); return m;
}
/* split a model into about n chunks by a grid over its box; keep the biggest. root's own local space is the chunk space. */
export function register(kind, root, n, cap, { scrap = false } = {}) {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), box = new THREE.Box3(), tris = new Map(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], nm = new THREE.Matrix3(), mw = new THREE.Matrix4(), src = [];
  root.traverse(o => { if (!o.isMesh || !o.visible || o.material.isMeshBasicMaterial) return; mw.multiplyMatrices(inv, o.matrixWorld); const g = o.geometry; g.computeBoundingBox(); box.union(g.boundingBox.clone().applyMatrix4(mw)); src.push([o, mw.clone()]) });
  const sz = box.getSize(new THREE.Vector3()), cell = Math.cbrt(sz.x * sz.y * sz.z / n) * 1.15, nx = Math.max(1, Math.round(sz.x / cell)), ny = Math.max(1, Math.round(sz.y / cell)), nz = Math.max(1, Math.round(sz.z / cell));
  for (const [o, mm] of src) { const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, cnt = I ? I.count : P.count, mat = Array.isArray(o.material) ? o.material[0] : o.material; nm.getNormalMatrix(mm); const nn = new THREE.Vector3();
    for (let i = 0; i < cnt; i += 3) { const id = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k); id.forEach((j, k) => v[k].fromBufferAttribute(P, j).applyMatrix4(mm)); _c.copy(v[0]).add(v[1]).add(v[2]).divideScalar(3);
      /* a wobble in the cut so the edges read torn, not sliced */
      const wob = Math.sin(_c.x * 9 / cell + _c.z * 5 / cell) * 0.16, f = (a, lo, s, k) => Math.max(0, Math.min(k - 1, Math.floor(((a - lo) / s + wob / k) * k)));
      const key = f(_c.x, box.min.x, sz.x || 1, nx) + ',' + f(_c.y, box.min.y, sz.y || 1, ny) + ',' + f(_c.z, box.min.z, sz.z || 1, nz) + ',' + mat.uuid;
      let t = tris.get(key); if (!t) tris.set(key, t = { mat, p: [], n: [], u: [] });
      id.forEach((j, k) => { t.p.push(v[k].x, v[k].y, v[k].z); if (N) { nn.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); t.n.push(nn.x, nn.y, nn.z) } else t.n.push(0, 1, 0); t.u.push(U ? U.getX(j) : 0, U ? U.getY(j) : 0) }) } }
  const list = [...tris.values()].sort((a, b) => b.p.length - a.p.length).slice(0, n);
  KINDS[kind] = list.map(t => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.u, 2));
    g.computeBoundingSphere(); const ctr = g.boundingSphere.center.clone(), r = g.boundingSphere.radius; g.translate(-ctr.x, -ctr.y, -ctr.z);
    const im = new THREE.InstancedMesh(g, charred(t.mat), cap); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im);
    const pc = { im, c: ctr, r, cap, n: 0, live: 0, scrap }; ALL.push(pc); return pc });
}
function add(pc, o) { if (pc.live >= pc.cap) { const i = C.findIndex(c => c.pc === pc); if (i >= 0) { C.splice(i, 1); pc.live-- } } pc.live++; o.pc = pc; o.t = 0; o.w = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); C.push(o) }
/* throw every chunk of a machine from its place on the body. m: world matrix of the registered root */
export function burst(kind, m, { vel = null, speed = 14, up = 7, life = 5, keep = 1, fire = 0.5 } = {}) {
  const ps = KINDS[kind]; if (!ps) return; m.decompose(_p, _q, _s); const ctr = _p.clone(), k = _s.x;
  for (const pc of ps) { if (Math.random() > keep) continue; const p = pc.c.clone().applyMatrix4(m), d = p.clone().sub(ctr).normalize(), sp = speed * rnd(0.5, 1.2);
    add(pc, { p, q: _q.clone(), k, v: new THREE.Vector3(d.x * sp + (vel ? vel.x * 0.6 : 0) + rnd(-2, 2), d.y * sp * 0.6 + up * rnd(0.5, 1.4) + (vel ? vel.y * 0.4 : 0), d.z * sp + (vel ? vel.z * 0.6 : 0) + rnd(-2, 2)), rate: rnd(1.5, 7) / Math.max(1, pc.r * k * 0.35), life: life * rnd(0.8, 1.3), fire: Math.random() < fire ? rnd(0.8, 2) : 0 }) }
}
/* small twisted plates for ordinary blasts (same call the old boxes used) */
export const scraps = {
  add(o) { const ps = KINDS.scrap; if (!ps) return; const pc = ps[(Math.random() * ps.length) | 0], size = (o.s[0] + o.s[1] + o.s[2]) / 3;
    add(pc, { p: new THREE.Vector3(o.x, o.y, o.z), q: new THREE.Quaternion().random(), k: size * 0.95 / pc.r, v: new THREE.Vector3(o.vx, o.vy, o.vz), rate: rnd(5, 14), life: (o.life || 3) * 0.8, fire: Math.random() < 0.25 ? 0.6 : 0 }) },
  step() { }, clear() { }
};
export function stepDebris(dt) {
  for (const pc of ALL) pc.n = 0;
  for (let i = C.length - 1; i >= 0; i--) { const c = C[i], pc = c.pc, r = pc.r * c.k; c.t += dt;
    if (c.t > c.life + 1.2 || c.p.y < -r - 3) { C[i] = C[C.length - 1]; C.pop(); pc.live--; continue }
    const g = groundY(c.p.x, c.p.z), sea = !DRY && g < -0.1, floor = g + r * 0.3;
    if (!c.rest) {
      c.v.y -= (c.wet ? 3 : 20) * dt; if (c.wet) c.v.multiplyScalar(Math.exp(-2.5 * dt)); c.p.addScaledVector(c.v, dt); _dq.setFromAxisAngle(c.w, c.rate * (c.wet ? 0.2 : 1) * dt); c.q.premultiply(_dq);
      /* wreckage never flies through the firing slit */
      if (c.p.z > -9 - r && c.v.z > 0 && Math.abs(c.p.x) < 16) c.v.z *= -0.3;
      if (sea) { if (!c.wet && c.p.y < 0) { c.wet = true; c.fire = 0; splash(c.p.x, c.p.z, Math.min(4, r)) } }
      else if (c.p.y < floor && c.p.z < -12) { c.p.y = floor; const hit = Math.abs(c.v.y); c.v.y *= -0.28; c.v.x *= 0.6; c.v.z *= 0.6; c.rate *= 0.5; if (hit > 5 && r > 0.4) FX.puff.add({ x: c.p.x, y: g + 0.3, z: c.p.z, vx: rnd(-1, 1), vy: rnd(0.5, 1.5), vz: rnd(-1, 1), life: 0.9, s0: r, s1: r * 3, c: STAGE.dust || [0.66, 0.58, 0.5], a0: 0.5, a1: 0, drag: 2 }); if (hit < 1.6) c.rest = true }
    } else if (c.t > c.life) c.p.y -= r * 1.2 * dt;
    if (c.fire > 0) { c.fire -= dt; if (every(0.55)) { FX.fire.add({ x: c.p.x, y: c.p.y, z: c.p.z, vx: 0, vy: 1, vz: 0, life: 0.28, s0: Math.max(0.5, r * 1.1), s1: r * 0.5, c: [1, 0.55, 0.22], a0: 0.9, a1: 0 }); if (r > 0.6) FX.smoke.add({ x: c.p.x, y: c.p.y, z: c.p.z, vx: 0, vy: 1, vz: 0, life: 1.1, s0: r * 0.8, s1: r * 2.4, c: ICE ? [1.5, 1, 0.95] : [4.2, 2.2, 1.6], a0: 0.4, a1: 0, drag: 1 }) } }
    if (pc.n < pc.cap) { _s.setScalar(c.k); _m.compose(c.p, c.q, _s); pc.im.setMatrixAt(pc.n++, _m) } }
  for (const pc of ALL) { pc.im.count = pc.n; pc.im.visible = pc.n > 0; if (pc.n) pc.im.instanceMatrix.needsUpdate = true }
}
export function splash(x, z, r) {
  if (DRY) { for (let i = 0; i < 6 * r; i++) { const a = rnd(0, 6.28), u = rnd(0, 1); FX.puff.add({ x: x + Math.cos(a) * u * r, y: 0.4, z: z + Math.sin(a) * u * r, vx: Math.cos(a) * 6 * u, vy: rnd(3, 9), vz: Math.sin(a) * 6 * u, life: rnd(1, 1.8), s0: r * 0.8, s1: r * 2.6, c: STAGE.dust || [0.5, 0.4, 0.34], a0: 0.6, a1: 0, drag: 1.8 }) } return }
  for (let i = 0; i < (LITE ? 3 : 5) + r * 1.5; i++) { const a = rnd(0, 6.28), u = rnd(0, 1) * r;
    FX.puff.add({ x: x + Math.cos(a) * u, y: 0.4, z: z + Math.sin(a) * u, vx: Math.cos(a) * 2, vy: rnd(5, 9) * Math.sqrt(r), vz: Math.sin(a) * 2, life: rnd(0.9, 1.6), s0: r * 0.7, s1: r * 2.2, c: [0.95, 0.9, 0.9], a0: 0.6, a1: 0, drag: 0.8, grav: 11 }) }
}
export function clearDebris() { for (const c of C) c.pc.live--; C.length = 0; for (const pc of ALL) { pc.live = 0; pc.im.count = 0; pc.im.visible = false } }
/* loading warm-up: show one of every chunk for a frame so nothing compiles or uploads mid-fight */
export function warmDebris(at) { for (const pc of ALL) { _m.compose(at, _q.identity(), _s.setScalar(0.02)); pc.im.setMatrixAt(0, _m); pc.im.count = 1; pc.im.visible = true; pc.im.instanceMatrix.needsUpdate = true } }
export const debrisCount = () => C.length;
