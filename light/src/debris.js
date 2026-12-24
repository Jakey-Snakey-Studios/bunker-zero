// Wreckage cut from the machines' own models: at load every machine is split into chunks (its real plates, with its real
// textures, scorched). A kill throws those chunks from where they sat on the body, burning, and they bounce, splash and sink.
import { THREE, S, ROLL, rnd, LITE, every } from './core.js';
import { FX, explosion } from './fx.js';
import { groundY } from './world.js';
import { DRY, ICE, STAGE } from './stage.js';

export const cutMs = { ms: 0 };
const KINDS = {}, ALL = [], C = [];
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Vector3(), _dq = new THREE.Quaternion(), HID = new THREE.Vector3(0, 0, 0);
export const CHAR = new Map();
function charred(mat) {
  let m = CHAR.get(mat); if (m) return m;
  m = new THREE.MeshStandardMaterial({ map: mat.map || null, normalMap: mat.normalMap || null, color: (mat.color ? mat.color.clone() : new THREE.Color(1, 1, 1)).multiplyScalar(0.5), roughness: 0.72, metalness: 0.45, envMapIntensity: 0.7, side: THREE.DoubleSide });
  /* burnt: soot in patches, bare scraped metal and a little rust, worked out from the plate itself so plain hulls get detail too */
  m.onBeforeCompile = sh => { sh.vertexShader = 'varying vec3 vCh;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  { float sc = length(modelMatrix[0].xyz);\n#ifdef USE_INSTANCING\n sc *= length(instanceMatrix[0].xyz);\n#endif\n vCh = position * sc; }');
    sh.fragmentShader = 'varying vec3 vCh; float c1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } float cn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(c1(i), c1(i+vec3(1,0,0)), f.x), mix(c1(i+vec3(0,1,0)), c1(i+vec3(1,1,0)), f.x), f.y), mix(mix(c1(i+vec3(0,0,1)), c1(i+vec3(1,0,1)), f.x), mix(c1(i+vec3(0,1,1)), c1(i+vec3(1,1,1)), f.x), f.y), f.z); }\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  { float a = cn(vCh * .9 + 3.) * .6 + cn(vCh * 2.7) * .4, b = cn(vCh * 7.) * .6 + cn(vCh * 17.) * .4, soot = smoothstep(.3, .62, a + (b - .5) * .35); vec3 base = min(diffuseColor.rgb, vec3(.13)) * mix(.65, 1.2, b); base = mix(base, vec3(.16, .075, .035), smoothstep(.55, .75, cn(vCh * 1.6 + 9.)) * .55); diffuseColor.rgb = mix(base, vec3(.018, .016, .016) + base * .1, soot); }').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float h = cn(vCh * 3.1) * .1 + cn(vCh * 9.) * .035; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(dt) * normal - gr * 1.6); }') }; m.customProgramCacheKey = () => 'char';
  CHAR.set(mat, m); return m;
}
/* a plate cut from a hull is a single skin: from the side it was a bare polygon. Give it a back face and torn walls, so it has real thickness */
function thicken(t, h) {
  const n = t.p.length / 3; if (n > 40000) return; const P = t.p, N = t.n, U = t.u, key = i => Math.round(P[i * 3] * 500) + ',' + Math.round(P[i * 3 + 1] * 500) + ',' + Math.round(P[i * 3 + 2] * 500), sm = new Map(), ed = new Map(), K = []; let vol = 0;
  for (let i = 0; i < n; i++) { const k = K[i] = key(i); let a = sm.get(k); if (!a) sm.set(k, a = [0, 0, 0]); for (let c = 0; c < 3; c++) a[c] += N[i * 3 + c] }
  for (const [k, a] of sm) { const l = Math.hypot(...a) || 1; let j = 0; for (let i = 0; i < k.length; i++) j = (j * 31 + k.charCodeAt(i)) | 0; const w = h * (0.6 + 0.8 * ((j >>> 0) % 97) / 97), o = a.map(v => -v / l * w); o.push(a[0] / l, a[1] / l, a[2] / l); sm.set(k, o) }
  /* round the crumples off, or every dent shows as a flat facet */
  for (let i = 0; i < n; i++) { const a = sm.get(K[i]); if (a[3] * N[i * 3] + a[4] * N[i * 3 + 1] + a[5] * N[i * 3 + 2] > 0.3) for (let c = 0; c < 3; c++) N[i * 3 + c] = a[3 + c] }
  for (let i = 0; i < n; i += 3) for (let e = 0; e < 3; e++) { const a = i + e, b = i + (e + 1) % 3, k = K[a] < K[b] ? K[a] + '|' + K[b] : K[b] + '|' + K[a]; ed.set(k, ed.has(k) ? null : [a, b]) }
  const at = (i, back) => { const o = back ? sm.get(K[i]) : [0, 0, 0]; return [P[i * 3] + o[0], P[i * 3 + 1] + o[1], P[i * 3 + 2] + o[2]] }, put = (p, m, i) => { P.push(...p); N.push(...m); U.push(U[i * 2], U[i * 2 + 1]) };
  for (let i = 0; i < n; i += 3) for (const j of [i, i + 2, i + 1]) put(at(j, 1), [-N[j * 3], -N[j * 3 + 1], -N[j * 3 + 2]], j);
  for (const v of ed.values()) { if (!v) continue; const [a, b] = v, q = [at(a), at(b), at(b, 1), at(a, 1)], x = [0, 1, 2].map(c => q[1][c] - q[0][c]), y = [0, 1, 2].map(c => q[3][c] - q[0][c]), m = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...m) || 1, w = m.map(c => -c / l); for (const [k, i] of [[0, a], [2, b], [1, b], [0, a], [3, a], [2, b]]) put(q[k], w, i) }
}
/* real stone for ice, broken road and concrete: the scanned rock, tinted for the stage and turned every way */
export function registerRock(src, col) {
  src.updateMatrixWorld(true); const out = []; src.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone(), P = g.attributes.position, F = new Float32Array(P.count * 3), v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); F.set([v.x, v.y, v.z], i * 3) } g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.computeVertexNormals(); g.computeBoundingSphere(); const c = g.boundingSphere.center.clone(); g.translate(-c.x, -c.y, -c.z);
    const m = o.material.clone(); m.color = new THREE.Color(...col); m.envMapIntensity = 0.6; m.metalness = 0; const im = new THREE.InstancedMesh(g, m, 60); im.count = 0; im.visible = false; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im); const pc = { im, c: new THREE.Vector3(), r: g.boundingSphere.radius, cap: 60, n: 0, live: 0 }; ALL.push(pc); out.push(pc) }); KINDS.rock = out;
}
/* one loose boulder of the same scanned stone, size metres across. Drawn the same way as the pieces, so the card has nothing new to prepare in mid-fight */
export function rockMesh(i, size) { const ps = KINDS.rock, g = new THREE.Group(); if (!ps) return g; const pc = ps[i % ps.length], m = new THREE.InstancedMesh(pc.im.geometry, pc.im.material, 1); m.setMatrixAt(0, new THREE.Matrix4().makeScale(size / 2 / pc.r, size / 2 / pc.r, size / 2 / pc.r)); m.frustumCulled = false; g.add(m); return g }
export function rubbleBurst(x, y, z, n, { r0 = 3, sp = [4, 14], up = [9, 22], size = [0.5, 1.6], life = [4, 6] } = {}) {
  const ps = KINDS.rock; if (!ps) return; for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), s = rnd(...sp), pc = ps[(Math.random() * ps.length) | 0], k = size[0] + (size[1] - size[0]) * Math.random() ** 2; add(pc, { p: new THREE.Vector3(x + Math.cos(a) * r0, y, z + Math.sin(a) * r0), q: new THREE.Quaternion().random(), k: k / pc.r, v: new THREE.Vector3(Math.cos(a) * s, rnd(...up), Math.sin(a) * s), rate: rnd(2, 8), life: rnd(...life), fire: 0 }) }
}
/* corners shared by neighbouring triangles are stored once: a fraction of the memory */
function weld(t) {
  const n = t.p.length / 3, A = new Float32Array(n * 8), ix = new Uint32Array(n), at = new Map(), q = [0, 0, 0, 0, 0, 0, 0, 0]; let c = 0;
  for (let i = 0; i < n; i++) { q[0] = t.p[i * 3]; q[1] = t.p[i * 3 + 1]; q[2] = t.p[i * 3 + 2]; q[3] = t.n[i * 3]; q[4] = t.n[i * 3 + 1]; q[5] = t.n[i * 3 + 2]; q[6] = t.u[i * 2]; q[7] = t.u[i * 2 + 1]; let h = 7; for (let k = 0; k < 8; k++) h = Math.imul(h ^ Math.round(q[k] * (k < 3 ? 800 : k < 6 ? 12 : 1500)), 16777619) ^ (h >>> 13);
    const j = at.get(h); let same = j !== undefined; if (same) for (let k = 0; k < 8; k++) if (Math.abs(A[j * 8 + k] - q[k]) > (k < 3 ? 0.003 : k < 6 ? 0.12 : 0.002)) { same = false; break } if (same) { ix[i] = j; continue } A.set(q, c * 8); at.set(h, c); ix[i] = c++ }
  const P = new Float32Array(c * 3), N = new Int8Array(c * 4), U = new Float32Array(c * 2); for (let i = 0; i < c; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = A[i * 8 + k]; N[i * 4 + k] = Math.round(A[i * 8 + 3 + k] * 127) } U[i * 2] = A[i * 8 + 6]; U[i * 2 + 1] = A[i * 8 + 7] }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(c < 65536 ? new Uint16Array(ix) : ix, 1)); return g;
}
/* split a model into about n chunks by a grid over its box; keep the biggest. root's own local space is the chunk space. */
export function register(kind, root, n, cap, { scrap = false } = {}) {
  const T0 = performance.now(); root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), box = new THREE.Box3(), tris = new Map(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], nm = new THREE.Matrix3(), mw = new THREE.Matrix4(), src = [];
  root.traverse(o => { if (!o.isMesh || !o.visible || o.material.isMeshBasicMaterial) return; mw.multiplyMatrices(inv, o.matrixWorld); const g = o.geometry; g.computeBoundingBox(); box.union(g.boundingBox.clone().applyMatrix4(mw)); src.push([o, mw.clone()]) });
  const sz = box.getSize(new THREE.Vector3()), cell = Math.cbrt(sz.x * sz.y * sz.z / n) * 1.15, nx = Math.max(1, Math.round(sz.x / cell)), ny = Math.max(1, Math.round(sz.y / cell)), nz = Math.max(1, Math.round(sz.z / cell));
  for (const [o, mm] of src) { const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, cnt = I ? I.count : P.count, mat = Array.isArray(o.material) ? o.material[0] : o.material; nm.getNormalMatrix(mm); const nn = new THREE.Vector3();
    /* smooth hulls are made of a few huge triangles, which broke into bare polygons. Split every triangle down to a size, dent it, then cut */
    const dent = q => { const u = 5.1 / cell, w = Math.sin(q[0] * u + q[2] * u * 0.7) * Math.cos(q[1] * u * 1.3 + 1.7) + 0.6 * Math.sin(q[2] * u * 2.1 + q[1] * u * 1.7) + 0.45 * Math.sin(q[0] * u * 3.7 + q[1] * u * 2.9) * Math.sin(q[2] * u * 4.3 + 0.8), f = cell * 0.085 * w; return [q[0] + q[3] * f, q[1] + q[4] * f, q[2] + q[5] * f] }, mid = (a, b) => a.map((v, k) => (v + b[k]) / 2), LIM = (cell * (LITE ? 0.34 : 0.16)) ** 2;
    const cut = (A, B, D, dep) => { const l = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, e = [l(A, B), l(B, D), l(D, A)], m = Math.max(...e); if (dep < 9 && m > LIM) { if (m === e[0]) { const M = mid(A, B); cut(A, M, D, dep + 1); cut(M, B, D, dep + 1) } else if (m === e[1]) { const M = mid(B, D); cut(A, B, M, dep + 1); cut(A, M, D, dep + 1) } else { const M = mid(D, A); cut(A, B, M, dep + 1); cut(M, B, D, dep + 1) } return }
      _c.set((A[0] + B[0] + D[0]) / 3, (A[1] + B[1] + D[1]) / 3, (A[2] + B[2] + D[2]) / 3); const w0 = Math.sin(_c.x * 9 / cell + _c.z * 5 / cell) * 0.16 + Math.sin(_c.y * 17 / cell + _c.x * 13 / cell) * 0.09 + Math.sin(_c.x * 31 / cell + _c.y * 23 / cell + _c.z * 27 / cell) * 0.05, f = (a, lo, s, k) => Math.max(0, Math.min(k - 1, Math.floor(((a - lo) / s + w0 / k) * k)));
      const key = f(_c.x, box.min.x, sz.x || 1, nx) + ',' + f(_c.y, box.min.y, sz.y || 1, ny) + ',' + f(_c.z, box.min.z, sz.z || 1, nz) + ',' + mat.uuid; let t = tris.get(key); if (!t) tris.set(key, t = { mat, p: [], n: [], u: [] });
      const q = [dent(A), dent(B), dent(D)], x = [0, 1, 2].map(k => q[1][k] - q[0][k]), y = [0, 1, 2].map(k => q[2][k] - q[0][k]), g = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], gl = Math.hypot(...g) || 1, sg = g[0] * A[3] + g[1] * A[4] + g[2] * A[5] < 0 ? -1 : 1;
      [A, B, D].forEach((P, k) => { t.p.push(...q[k]); const n0 = [0, 1, 2].map(c => P[3 + c] * 0.25 + sg * g[c] / gl * 0.75), nl = Math.hypot(...n0) || 1; t.n.push(n0[0] / nl, n0[1] / nl, n0[2] / nl); t.u.push(P[6], P[7]) }) };
    for (let i = 0; i < cnt; i += 3) { const V = [0, 1, 2].map(k => { const j = I ? I.getX(i + k) : i + k; v[k].fromBufferAttribute(P, j).applyMatrix4(mm); if (N) nn.fromBufferAttribute(N, j).applyMatrix3(nm).normalize(); else nn.set(0, 1, 0); return [v[k].x, v[k].y, v[k].z, nn.x, nn.y, nn.z, U ? U.getX(j) : 0, U ? U.getY(j) : 0] }); cut(V[0], V[1], V[2], 0) } }
  /* never keep a scrap of only a few triangles: enlarged, it reads as a bare polygon */
  let all = [...tris.values()].sort((a, b) => b.p.length - a.p.length); const good = all.filter(t => t.p.length >= 9 * 14); if (good.length >= Math.min(6, n * 0.4)) all = good; const list = all.slice(0, n); for (const t of list) thicken(t, cell * 0.035);
  KINDS[kind] = list.map(t => { const g = weld(t);
    g.computeBoundingSphere(); const ctr = g.boundingSphere.center.clone(), r = g.boundingSphere.radius; g.translate(-ctr.x, -ctr.y, -ctr.z);
    const im = new THREE.InstancedMesh(g, charred(t.mat), cap); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im);
    const pc = { im, c: ctr, r, cap, n: 0, live: 0, scrap }; ALL.push(pc); return pc }); cutMs.ms += performance.now() - T0;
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
ROLL.hooks.push((dz, jump) => { if (jump) clearDebris(); else for (const c of C) c.p.z += dz });
export function stepDebris(dt) {
  for (const pc of ALL) pc.n = 0;
  for (let i = C.length - 1; i >= 0; i--) { const c = C[i], pc = c.pc, r = pc.r * c.k; c.t += dt;
    /* slabs of a fallen ship settle into the ground once the tank moves off: seen up close they are bare polygons */
    if (r > 3 && ROLL.v > 0.5 && c.t < c.life) { c.rest = true; c.fire = 0; c.t = c.life; FX.smoke.add({ x: c.p.x, y: Math.max(1, c.p.y), z: c.p.z + r * 0.5, vx: rnd(-2, 2), vy: rnd(2, 5), vz: 2, life: 2.2, s0: r, s1: r * 2.6, c: STAGE.dust || [0.7, 0.62, 0.55], a0: 0.5, a1: 0, drag: 1 }) }
    /* and no big piece gets close enough to fill the screen: it bursts into small ones */
    if (r > 1.5 && !c.rest && Math.hypot(c.p.x, c.p.y - 15, c.p.z) < 24 + r) { explosion(c.p.x, c.p.y, c.p.z, 0.6, { debris: false, loud: false }); for (let k = 0; k < 4; k++) FX.chunks.add({ x: c.p.x, y: c.p.y, z: c.p.z, vx: c.v.x + rnd(-8, 8), vy: rnd(2, 9), vz: -rnd(4, 14), s: [rnd(0.5, 1), rnd(0.3, 0.6), rnd(0.5, 1)], life: 2.5 }); C[i] = C[C.length - 1]; C.pop(); pc.live--; continue }
    if (c.t > c.life + 1.2 || c.p.y < -r - 3) { C[i] = C[C.length - 1]; C.pop(); pc.live--; continue }
    const g = groundY(c.p.x, c.p.z), sea = !DRY && g < -0.1, floor = g + r * 0.3;
    if (!c.rest) {
      c.v.y -= (c.wet ? 3 : 20) * dt; if (c.wet) c.v.multiplyScalar(Math.exp(-2.5 * dt)); c.p.addScaledVector(c.v, dt); _dq.setFromAxisAngle(c.w, c.rate * (c.wet ? 0.2 : 1) * dt); c.q.premultiply(_dq);
      /* wreckage bounces off the turret, never through the eye */
      if (c.p.z > -9 - r && c.v.z > 0 && Math.abs(c.p.x) < 16 && c.p.y > 9) c.v.z *= -0.3;
      if (sea) { if (!c.wet && c.p.y < 0) { c.wet = true; c.fire = 0; splash(c.p.x, c.p.z, Math.min(4, r)) } }
      else if (c.p.y < floor && c.p.z < -12) { c.p.y = floor; const hit = Math.abs(c.v.y); c.v.y *= -0.28; c.v.x *= 0.6; c.v.z *= 0.6; c.rate *= 0.5; if (hit > 5 && r > 0.4) FX.puff.add({ x: c.p.x, y: g + 0.3, z: c.p.z, vx: rnd(-1, 1), vy: rnd(0.5, 1.5), vz: rnd(-1, 1), life: 0.9, s0: r, s1: r * 3, c: STAGE.dust || [0.66, 0.58, 0.5], a0: 0.5, a1: 0, drag: 2 }); if (hit < 1.6) c.rest = true }
    } else if (c.t > c.life) c.p.y -= (r * 1.2 + (r > 3 ? Math.max(0, c.p.y) + r * 0.5 : 0)) * dt;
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
