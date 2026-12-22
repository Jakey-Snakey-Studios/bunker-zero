// The machine army: drone flocks, gunships, dropships that land troopers, and walkers that wade out of the surf.
import { THREE, S, cam, EYE, rnd, clamp, damp, shake, hitStop } from './core.js';
import { GL, groundY, SHORE, cliffTop } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FX, explosion, sparks, flash, bigBlast, flak } from './fx.js';
import { buildRig, stepWalker } from './walker.js';
import { snd3 } from './audio.js';

export const E = { list: [], bolts: [], proto: {}, stats: { spawn: {}, kill: {} }, fireOK: true };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _v = V3(), _w = V3();

// kind table: hp, score, hit spheres in metres (local, +Z = nose / facing)
export const KIND = {
  drone: { hp: 2, score: 100, size: 0.6, spheres: [[0, 0, 0, 2.8]] },
  gunship: { hp: 50, score: 800, size: 1.7, spheres: [[0, 1.2, 1, 5.5], [0, 1.6, 8, 3.6], [0, 1.6, -8.5, 2.8, 1]] },
  dropship: { hp: 75, score: 600, size: 1.8, spheres: [[0, 0.5, 0, 6.5], [0, 0.6, 9.5, 4], [0, 1.4, -10, 3.4, 1]] },
  raider: { hp: 5, score: 150, size: 0.75, spheres: [[0, 3.1, 0, 1.4], [0, 1.8, 0, 1.1], [0, 4.25, 0.2, 0.65, 1]] },
  striker: { hp: 40, score: 500, size: 1.6, spheres: [[0, 5.6, 0, 2.7], [0, 3.6, 0, 2.2], [0, 7.6, 0.5, 1.1, 1]] },
};

// ---------- models ----------
function fitLen(scene, len, axis = 'z') {
  const b = new THREE.Box3().setFromObject(scene), sz = b.getSize(V3()), c = b.getCenter(V3()); const s = len / sz[axis];
  scene.scale.setScalar(s); scene.position.set(-c.x * s, -c.y * s, -c.z * s); return s;
}
function prep(o, red = 0) {
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = true;
    const mat = m.material; if (mat) { mat.envMapIntensity = 0.8; if (red) { mat.color = new THREE.Color(0.32, 0.31, 0.33).multiply(mat.color || new THREE.Color(1, 1, 1)); mat.metalness = Math.max(mat.metalness ?? 0, 0.55); mat.roughness = Math.min(mat.roughness ?? 1, 0.55) } } } });
}
export async function loadEnemies() {
  const L = f => GL.loadAsync('assets/models/' + f + '.glb').then(g => g.scene);
  const [dr, gs, ds, rd, st] = await Promise.all(['drone', 'gunship', 'dropship', 'raider', 'striker'].map(L));
  // drone: strip the stray light nodes, dark gunmetal with its lens kept
  dr.traverse(o => { if (o.isLight) o.visible = false }); fitLen(dr, 4.4, 'x'); prep(dr, 1);
  // red machine eye on each drone
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2a3a, toneMapped: false })); eye.position.set(0, 0, 1.9); dr.add(eye);
  E.proto.drone = dr;
  /* 0.2.0 speed: the whole drone flock draws as one instanced batch per material (was 32 meshes per drone) */
  dr.updateMatrixWorld(true); const byMat = new Map();
  dr.traverse(o => { if (!o.isMesh || !o.visible) return; const g = deq(o.geometry); g.applyMatrix4(o.matrixWorld); const k = o.material; if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(g) });
  E.droneIM = [];
  for (const [mat, list] of byMat) { const im = new THREE.InstancedMesh(mergeGeometries(list), mat, 96); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 96; i++) im.setColorAt(i, WHITE); S.add(im); E.droneIM.push(im) }
  fitLen(gs, 22); prep(gs, 1); E.proto.gunship = gs;
  const dsg = new THREE.Group(); fitLen(ds, 27); ds.rotation.y = Math.PI; dsg.add(ds); prep(dsg, 1); E.proto.dropship = dsg;
  E.proto.raider = rd; E.proto.striker = st;
  // engine glows for the fliers (red: the machine army's colour)
  E.glowMat = new THREE.SpriteMaterial({ map: FX.glow.mesh.material.uniforms.map.value, color: 0xff3a2a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}
/* plain float position/normal/uv copy (meshopt files store quantized attributes) so parts can be baked and merged */
function deq(src) {
  const g = new THREE.BufferGeometry(), n = src.attributes.position.count;
  const cp = (name, k) => { const a = src.attributes[name], f = new Float32Array(n * k); if (a) for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) f[i * k + c] = a.getComponent(i, c); return new THREE.BufferAttribute(f, k) };
  g.setAttribute('position', cp('position', 3)); g.setAttribute('normal', cp('normal', 3)); g.setAttribute('uv', cp('uv', 2));
  if (src.index) g.setIndex(Array.from(src.index.array)); if (!src.attributes.normal) g.computeVertexNormals(); return g;
}
const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(), _m4 = new THREE.Matrix4();
function drawDrones() {
  _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm); let n = 0;
  for (const e of E.list) { if (e.kind !== 'drone' || e.gone) continue;
    _sph.center.copy(e.pos); _sph.radius = 3.2; if (!_fr.intersectsSphere(_sph)) continue;
    e.obj.position.copy(e.pos); e.obj.updateMatrix(); e.inner.updateMatrix(); _m4.multiplyMatrices(e.obj.matrix, e.inner.matrix);
    _c.setScalar(1 + (e.flash || 0) * 5); for (const im of E.droneIM) { im.setMatrixAt(n, _m4); im.setColorAt(n, _c) } n++;
    if (!e.dying) { _w.set(0, 0, -1.6).applyMatrix4(_m4); FX.glow.add({ x: _w.x, y: _w.y, z: _w.z, life: 0.02, s0: 2, s1: 2, c: [1, 0.25, 0.15], a0: 0.8, a1: 0.8 }) }
    if (n >= 96) break }
  for (const im of E.droneIM) { im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true }
}
function glowAt(parent, x, y, z, s) { const g = new THREE.Sprite(E.glowMat); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g); return g }

const WHITE = new THREE.Color(1, 1, 1), _c = new THREE.Color();
/* 0.3.0 hit flash (studio light-gun standard): each machine gets its own copy of its materials with a flash uniform added
   after lighting; all copies share one shader program (same cache key), so nothing recompiles mid-fight */
function flashMats(root) {
  const mats = [], seen = new Map();
  root.traverse(m => { if (!m.isMesh || !m.material) return; const arr = Array.isArray(m.material);
    const conv = x => { if (seen.has(x)) return seen.get(x); const c = x.clone(); const u = { value: 0 }; c.userData.fl = u;
      c.onBeforeCompile = sh => { sh.uniforms.uFlash = u; sh.fragmentShader = 'uniform float uFlash;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n\tgl_FragColor.rgb += vec3(uFlash);') };
      c.customProgramCacheKey = () => 'bzflash'; seen.set(x, c); mats.push(u); return c };
    m.material = arr ? m.material.map(conv) : conv(m.material) });
  return mats;
}

// ---------- spawning ----------
export function spawn(kind, o = {}) {
  const k = KIND[kind], e = { kind, k, hp: k.hp * (o.hpK || 1), hpMax: k.hp * (o.hpK || 1), alive: true, dying: false, t: 0, cd: rnd(0.8, 2.5), pos: V3(), vel: V3(), spin: V3(), obj: new THREE.Group(), flash: 0 };
  if (kind === 'drone') { e.inner = new THREE.Group(); e.obj.add(e.inner) }
  else if (kind === 'gunship' || kind === 'dropship') {
    const m = E.proto[kind].clone(true); e.fl = flashMats(m); e.inner = new THREE.Group(); e.inner.add(m); e.obj.add(e.inner);
    if (kind === 'gunship') { glowAt(e.inner, 0, 1.8, -10.6, 5); glowAt(e.inner, 3.2, 2.2, -1, 3); glowAt(e.inner, -3.2, 2.2, -1, 3) }
    if (kind === 'dropship') { glowAt(e.inner, 4.4, 1.6, -11, 4.5); glowAt(e.inner, -4.4, 1.6, -11, 4.5) }
  } else {
    const W = buildRig(E.proto[kind]); const s = kind === 'raider' ? 2.45 : 5.2; W.rig.scale.setScalar(s); e.W = W; e.scale = s; e.obj.add(W.rig);
    W.rig.traverse(m => { if (m.isMesh) { m.castShadow = true; if (m.material) m.material.envMapIntensity = 0.8 } });
    e.fl = flashMats(W.rig);
    e.inner = W.rig;
  }
  if (kind !== 'drone') S.add(e.obj); E.list.push(e); E.stats.spawn[kind] = (E.stats.spawn[kind] || 0) + 1;
  if (kind === 'drone') {
    const a = o.ang ?? rnd(-1.1, 1.1), d = o.dist ?? rnd(100, 125);
    e.pos.set(Math.sin(a) * d + (o.dx || 0), EYE + rnd(14, 40), -Math.cos(a) * d + (o.dz || 0));
    e.goal = V3(clamp(e.pos.x * 0.35, -32, 32) + rnd(-8, 8), EYE + rnd(3, 16), -rnd(28, 55)); /* 0.3.0: they take up a hover station in front, then dive the slit */ e.sp = rnd(20, 26); e.wv = rnd(0, 6.28); e.wA = rnd(4, 10); e.state = 'in';
  } else if (kind === 'gunship') {
    const side = Math.random() < 0.5 ? -1 : 1; e.pos.set(side * rnd(160, 300), EYE + rnd(30, 60), -rnd(380, 460));
    e.station = V3(rnd(-40, 40), EYE + rnd(4, 13), -rnd(45, 70)); e.state = 'in'; e.drift = rnd(0, 6.28); e.burst = 0;
    e.loop = null;
  } else if (kind === 'dropship') {
    const x = o.x ?? rnd(-60, 60); e.pos.set(x + rnd(-90, 90), rnd(14, 22), -rnd(380, 460)); e.drop = V3(clamp(x, -40, 40), 0, rnd(-32, -25)); e.cargo = o.cargo ?? 3; e.state = 'in'; e.dropT = 0;
  } else if (kind === 'raider') {
    e.pos.set(o.x ?? rnd(-50, 50), 0, o.z ?? -40); e.sp = rnd(3.2, 4.4); e.state = 'walk'; e.stopZ = rnd(-23, -18); e.drop = o.drop ? 1 : 0; if (o.drop) { e.pos.y = o.y; e.vy = 0 }
  } else if (kind === 'striker') {
    e.pos.set(o.x ?? rnd(-28, 28), -9, o.z ?? (SHORE - rnd(4, 10))); e.sp = 3.4; /* 0.2.0: surfaces in the shallows and reaches its stop in ~15 s */ e.state = 'rise'; e.stopZ = rnd(-25, -21);
  }
  e.obj.position.copy(e.pos); return e;
}

// ---------- the bunker's hit points (where enemy bolts land) ----------
function bunkerSpot() {
  const r = Math.random();
  if (r < 0.45) return V3(rnd(-8, 8), EYE - 1.85, -4.7);
  if (r < 0.75) return V3(rnd(-8, 8), EYE + 1.45, -3.85);
  return V3(rnd(-3, 3), EYE + rnd(-1.2, 0.8), -1.5); // through the slit
}
function fire(e, from, dmg, sp = 95, n = 1) {
  for (let i = 0; i < n; i++) {
    const to = bunkerSpot(), d = to.clone().sub(from); const len = d.length(); d.normalize();
    // a little spread; some shots fall short or go over (shown as misses)
    const miss = Math.random() < 0.4; if (miss) to.add(V3(rnd(-6, 6), rnd(-4, 6), rnd(-2, 2)));
    E.bolts.push({ p: from.clone(), to, dir: to.clone().sub(from).normalize(), left: from.distanceTo(to), sp: sp * rnd(0.92, 1.08), dmg: miss ? 0 : dmg, delay: i * 0.11, big: dmg >= 4 });
  }
  flash(from.x, from.y, from.z, 3, 0.1, 0xff3030, 18);
}

/* 0.3.0 pacing (studio light-gun rules): an enemy only attacks after it has been on screen for its grace time,
   and only a few may wind up at once (attack tokens, E.cap). A wind-up shows a closing lock-on ring (drawn in main.js)
   and a blinking red eye, then the shot. */
const GRACE = { drone: 3, gunship: 3.5, raider: 3, striker: 4 }, WIND = { drone: 0.9, gunship: 1.3, raider: 1.0, striker: 1.4 };
E.cap = 2; E.winding = 0; E.shieldUp = true; E.shieldR = 7;
const _sp = V3();
function onScreen(p) { const v = _sp.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 }
function eyeOf(e) {
  if (e.kind === 'drone') return _w.set(0, 0, -1.6).applyMatrix4(e.obj.matrixWorld);
  if (e.kind === 'gunship') return _w.set(0, 1.6, -10.4).applyMatrix4(e.obj.matrixWorld);
  return e.obj.localToWorld(_w.set(0, e.kind === 'raider' ? 4.3 : 7.6 * e.scale / 4.4, 0.4));
}
function attack(e, dt, inRange, shoot) {
  if (onScreen(e.pos)) e.vis = (e.vis || 0) + dt;
  if (e.wind > 0) {
    e.wind -= dt; const h = eyeOf(e), on = (e.wind * 10 | 0) % 2 === 0, s = e.kind === 'striker' ? 3.4 : e.kind === 'gunship' ? 5 : 2.2;
    if (on) FX.glow.add({ x: h.x, y: h.y, z: h.z, life: 0.03, s0: s, s1: s, c: [1, 0.12, 0.08], a0: 1, a1: 1 });
    if (e.wind <= 0) { e.wind = 0; if (E.fireOK) shoot() }
    return;
  }
  e.cd -= dt;
  if (e.cd <= 0 && inRange && E.fireOK && (e.vis || 0) >= GRACE[e.kind] && E.winding < E.cap) { e.wind = e.windMax = WIND[e.kind]; E.winding++ }
}

// ---------- per-frame ----------
const CB = { onBunkerHit: () => { }, onKill: () => { }, onCall: () => { } };
export function setCallbacks(c) { Object.assign(CB, c) }
export function stepEnemies(dt, t) {
  E.winding = 0; for (const e of E.list) { if (e.wind > 0 && (!e.alive || e.dying || e.state === 'pass')) e.wind = 0; if (e.wind > 0) E.winding++ }
  for (const e of E.list) { e.t += dt; if (e.dying) stepDying(e, dt); else if (e.alive) STEP[e.kind](e, dt, t); e.obj.position.copy(e.pos);
    if (e.jolt > 0) { const j = e.jolt * e.jolt * (e.kind === 'striker' ? 0.5 : e.kind === 'drone' ? 0.6 : 0.3); e.obj.position.x += rnd(-j, j); e.obj.position.y += rnd(-j, j) * 0.5; e.obj.position.z -= j; e.jolt = Math.max(0, e.jolt - dt * 7) }
    if (e.fl && e.flashV !== e.flash) { e.flashV = e.flash; for (const u of e.fl) u.value = e.flash * (e.kind === 'raider' ? 0.45 : 0.22) /* 0.3.3: big machines take many hits a second; 1.6 kept them a solid white blob */ }
    if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 9) }
  if (E.droneIM) drawDrones();
  for (let i = E.list.length - 1; i >= 0; i--) { const e = E.list[i]; if (e.gone) { S.remove(e.obj); E.list.splice(i, 1) } }
  // enemy bolts: red streaks, fast, toward the slit
  for (let i = E.bolts.length - 1; i >= 0; i--) {
    const b = E.bolts[i]; if (b.delay > 0) { b.delay -= dt; continue }
    const step = b.sp * dt; b.p.addScaledVector(b.dir, step); b.left -= step;
    if (E.shieldUp && b.dmg > 0 && Math.hypot(b.p.x, b.p.y - EYE, b.p.z) < E.shieldR) b.left = 0;
    const tail = b.p.clone().addScaledVector(b.dir, -(b.big ? 9 : 6));
    const wk = clamp(b.p.distanceTo(_w.set(0, EYE, 0)) / 45, 0.1, 1);
    FX.ebolts.add({ A: [tail.x, tail.y, tail.z], B: [b.p.x, b.p.y, b.p.z], life: 0.03, w: (b.big ? 1.1 : 0.7) * wk, c: [1, 0.08, 0.06] });
    FX.lines.add({ A: [tail.x, tail.y, tail.z], B: [b.p.x, b.p.y, b.p.z], life: 0.03, w: (b.big ? 0.4 : 0.25) * wk, c: [1, 0.55, 0.45] });
    const near = Math.min(1, b.p.length() / 30); FX.glow.add({ x: b.p.x, y: b.p.y, z: b.p.z, life: 0.03, s0: (b.big ? 3.4 : 2.4) * (0.3 + 0.7 * near), s1: 1.2 * near + 0.3, c: [1, 0.15, 0.1], a0: 1, a1: 0 });
    if (b.left <= 0) {
      E.bolts.splice(i, 1);
      if (b.dmg > 0) CB.onBunkerHit(b.dmg, b.p);
      for (let s = 0; s < 6; s++) { const a = rnd(0, 6.28); FX.lines.add({ p: [b.p.x, b.p.y, b.p.z], v: [Math.cos(a) * rnd(2, 6), rnd(1, 5), Math.sin(a) * rnd(2, 6) - 2], len: 0.12, grav: 18, life: rnd(0.2, 0.4), w: 0.035, c: [1, 0.55, 0.3] }) }
      FX.glow.add({ x: b.p.x, y: b.p.y, z: b.p.z, life: 0.1, s0: 0.9, s1: 1.6, c: [1, 0.3, 0.2], a0: 0.8, a1: 0 });
      FX.puff.add({ x: b.p.x, y: b.p.y, z: b.p.z - 0.6, vx: rnd(-1, 1), vy: rnd(0.5, 1.5), vz: rnd(-1.5, -0.5), life: 0.6, s0: 0.3, s1: 1.1, c: [0.32, 0.3, 0.3], a0: 0.4, a1: 0, drag: 2 });
    }
  }
}

const STEP = {
  drone(e, dt) {
    const toG = _v.copy(e.goal).sub(e.pos), d = toG.length();
    if (e.state === 'in') {
      toG.normalize(); e.wv += dt * 1.7;
      const side = _w.set(-toG.z, 0, toG.x).normalize().multiplyScalar(Math.sin(e.wv) * e.wA);
      const want = toG.multiplyScalar(e.sp).add(side); want.y += Math.cos(e.wv * 1.3) * 3;
      e.vel.x = damp(e.vel.x, want.x, 2.2, dt); e.vel.y = damp(e.vel.y, want.y, 2.2, dt); e.vel.z = damp(e.vel.z, want.z, 2.2, dt);
      if (!e.dive && d < 6) { e.state = 'hover'; e.hoverT = rnd(6, 9) }
      if (e.dive && (d < 3.5 || e.pos.z > -8)) { e.state = 'pass'; e.vel.y += 9; snd3('plasmaby', e.pos.x, e.pos.y, e.pos.z, { vol: 0.6, rate: rnd(0.9, 1.1), ref: 30 }) }
    } else if (e.state === 'hover') {
      /* weave around the station in front of the bunker: big enough to shoot, time to kill before it attacks */
      e.wv += dt * 1.3; e.hoverT -= dt;
      const hx = e.goal.x + Math.sin(e.wv) * e.wA, hy = e.goal.y + Math.cos(e.wv * 1.6) * 2.5, hz = e.goal.z + Math.sin(e.wv * 0.7) * 3;
      e.vel.x = damp(e.vel.x, (hx - e.pos.x) * 2, 3, dt); e.vel.y = damp(e.vel.y, (hy - e.pos.y) * 2, 3, dt); e.vel.z = damp(e.vel.z, (hz - e.pos.z) * 2, 3, dt);
      attack(e, dt, true, () => { e.cd = rnd(2.4, 3.6); fire(e, e.pos.clone(), 4, 110); snd3('droidgun', e.pos.x, e.pos.y, e.pos.z, { vol: 0.4, rate: rnd(1.1, 1.3), ref: 60 }) });
      if (e.hoverT <= 0 && !(e.wind > 0)) { e.dive = true; e.state = 'in'; e.goal = V3(rnd(-10, 10), EYE + rnd(1, 5), -10); e.sp = 34; snd3('dronewhine', e.pos.x, e.pos.y, e.pos.z, { vol: 0.55, rate: rnd(0.9, 1.15), ref: 40 }) }
    } else if (e.state === 'pass') { e.vel.z += 18 * dt; e.vel.y += 10 * dt; if (e.pos.z > 40 || e.pos.y > EYE + 80) e.gone = true }
    e.pos.addScaledVector(e.vel, dt);
    e.obj.lookAt(_w.copy(e.pos).add(e.vel)); e.inner.rotation.z = Math.sin(e.wv) * 0.5;
  },
  gunship(e, dt, t) {
    const st = e.station, hov = _v.set(st.x + Math.sin(e.t * 0.35 + e.drift) * 16, st.y + Math.sin(e.t * 0.8) * 2.5, st.z + Math.cos(e.t * 0.27) * 6);
    const arrive = e.state === 'in' ? 1 : 0; const want = hov.sub(e.pos); const dl = want.length();
    if (e.state === 'in' && dl < 30) { e.state = 'hold'; CB.onCall('Gunship Inbound') }
    want.multiplyScalar(arrive ? Math.min(1, 55 / Math.max(dl, 1)) * 1.0 : 1.2);
    e.vel.x = damp(e.vel.x, want.x, 1.4, dt); e.vel.y = damp(e.vel.y, want.y, 1.4, dt); e.vel.z = damp(e.vel.z, want.z, 1.4, dt);
    e.pos.addScaledVector(e.vel, dt);
    e.obj.lookAt(_w.set(0, EYE, 0)); e.inner.rotation.z = clamp(-e.vel.x * 0.025, -0.4, 0.4); e.inner.rotation.x = clamp(e.vel.z * 0.012, -0.25, 0.25);
    if (e.state === 'hold') attack(e, dt, true, () => { e.cd = rnd(3, 4); const m = _w.set(0, 0, 9).applyMatrix4(e.obj.matrixWorld); fire(e, m.clone(), 5, 120, 4); snd3('droidgun', e.pos.x, e.pos.y, e.pos.z, { vol: 0.7, rate: 0.75, ref: 120 }) });
  },
  dropship(e, dt) {
    if (e.state === 'in' || e.state === 'land') {
      const tgt = _v.set(e.drop.x, groundY(e.drop.x, e.drop.z) + 9, e.drop.z), to = tgt.sub(e.pos), d = to.length();
      const sp = Math.min(58, d * 0.7 + 3); to.normalize().multiplyScalar(sp);
      e.vel.x = damp(e.vel.x, to.x, 1.5, dt); e.vel.y = damp(e.vel.y, to.y, 1.5, dt); e.vel.z = damp(e.vel.z, to.z, 1.5, dt);
      if (d < 3 && e.state === 'in') { e.state = 'land'; snd3('thrust', e.pos.x, e.pos.y, e.pos.z, { vol: 0.8, ref: 80 }) }
      if (e.state === 'land') { e.dropT += dt; if (e.dropT > 0.55 && e.cargo > 0) { e.dropT = 0; e.cargo--; const r = spawn('raider', { x: e.pos.x + rnd(-4, 4), z: e.pos.z + rnd(-3, 4), drop: 1, y: e.pos.y - 3 });
        FX.puff.add({ x: r.pos.x, y: groundY(r.pos.x, r.pos.z) + 0.6, z: r.pos.z, vx: 0, vy: 1, vz: 0, life: 1.3, s0: 3, s1: 9, c: [0.62, 0.56, 0.5], a0: 0.6, a1: 0, drag: 2 }) }
        if (e.cargo <= 0 && e.dropT > 0.9) { e.state = 'out'; e.outDir = Math.sign(e.pos.x || 1) } }
    } else { e.vel.x = damp(e.vel.x, e.outDir * 50, 0.6, dt); e.vel.y = damp(e.vel.y, 14, 0.8, dt); e.vel.z = damp(e.vel.z, -30, 0.5, dt); if (Math.abs(e.pos.x) > 520 || e.pos.z < -700) e.gone = true }
    e.pos.addScaledVector(e.vel, dt);
    const look = e.state === 'land' ? _w.set(e.pos.x * 0.6, e.pos.y, 0) : _w.copy(e.pos).add(_v.set(e.vel.x, 0, e.vel.z)); e.obj.lookAt(look);
    e.inner.rotation.z = clamp(-e.vel.x * 0.01, -0.35, 0.35);
    // rotor wash on the sand
    if (e.state === 'land' && Math.random() < 0.5) { const a = rnd(0, 6.28); FX.puff.add({ x: e.pos.x + Math.cos(a) * 6, y: groundY(e.pos.x, e.pos.z) + 0.5, z: e.pos.z + Math.sin(a) * 6, vx: Math.cos(a) * 9, vy: 0.6, vz: Math.sin(a) * 9, life: 1.1, s0: 2, s1: 6, c: [0.64, 0.57, 0.5], a0: 0.4, a1: 0, drag: 1.6 }) }
  },
  raider(e, dt) {
    /* 0.2.0: some troopers boost up the cliff and stand right in front of the slit (the close-up moment) */
    if (e.state === 'hop') { e.hopT += dt / 0.95; const k = Math.min(1, e.hopT);
      e.pos.lerpVectors(e.from, e.ledge, k); e.pos.y += Math.sin(k * Math.PI) * 9;
      FX.fire.add({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vx: rnd(-1, 1), vy: -rnd(4, 8), vz: rnd(-1, 1), life: 0.25, s0: 1.2, s1: 0.4, c: [0.6, 0.85, 1], a0: 1, a1: 0 });
      e.obj.lookAt(_w.set(0, e.pos.y, 10)); stepWalker(e.W, dt, { speed: 0, scale: e.scale, stepLen: 2.1, airborne: true }, 0);
      if (k >= 1) { e.state = 'ledge'; e.cd = rnd(0.9, 1.4); shake(0.06); snd3('trooperland', e.pos.x, e.pos.y, e.pos.z, { vol: 0.8, ref: 20 }); FX.puff.add({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vx: 0, vy: 1, vz: 0, life: 1, s0: 2, s1: 5, c: [0.7, 0.62, 0.55], a0: 0.5, a1: 0, drag: 2 }) }
      return }
    if (e.state === 'ledge') { const ly = e.ledge.y; e.obj.lookAt(_w.set(0, ly, 2)); stepWalker(e.W, dt, { speed: 0, scale: e.scale, stepLen: 2.1, gy: () => ly }, 0); attack(e, dt, true, () => { e.cd = rnd(1.6, 2.4); const m = e.obj.localToWorld(_w.set(0.9, 3.4, 1.4)); fire(e, m.clone(), 9, 70, 1); snd3('droidgun', m.x, m.y, m.z, { vol: 0.6, ref: 30 }) }); return }
    if (e.state === 'walk' && !e.drop && e.pos.z >= e.stopZ - 0.1 && !e.hopChecked) { e.hopChecked = true;
      if (E.list.filter(o => o.state === 'ledge' || o.state === 'hop').length < 2 && Math.random() < 0.4) { const x = clamp(e.pos.x * 0.15 + rnd(-4, 4), -6, 6), z = rnd(-9.5, -8.5), y = cliffTop(x, z);
        if (y !== null) { e.state = 'hop'; e.hopT = 0; e.from = e.pos.clone(); e.ledge = V3(x, y, z); snd3('whoosh', x, y, z, { vol: 0.6, rate: 0.8 }); return } } }
    walk(e, dt, 5, 2.1, 0.35) },
  striker(e, dt) {
    if (e.state === 'rise') { e.pos.z += e.sp * dt; e.pos.y = Math.min(groundY(e.pos.x, e.pos.z), e.pos.y + 3.2 * dt);
      if (Math.random() < 0.6) FX.puff.add({ x: e.pos.x + rnd(-3, 3), y: 0.3, z: e.pos.z + rnd(-3, 3), vx: rnd(-2, 2), vy: rnd(1, 3), vz: rnd(-2, 2), life: 1.4, s0: 2, s1: 6, c: [0.85, 0.9, 0.95], a0: 0.45, a1: 0, drag: 1.5 });
      if (e.pos.y >= groundY(e.pos.x, e.pos.z) - 0.05) { e.state = 'walk'; CB.onCall('Walker Ashore') }
      stepWalker(e.W, dt, { speed: e.sp, scale: e.scale, stepLen: 4.2, gy: (x, z) => Math.max(groundY(x, z), e.pos.y - 0.2) }, 0); e.obj.lookAt(_w.set(e.pos.x, e.pos.y, 10)); return }
    walk(e, dt, 8, 4.2, 0.6);
  },
};
function walk(e, dt, dmg, stepLen, kick) {
  if (e.drop) { e.vy -= 30 * dt; e.pos.y += e.vy * dt; const g = groundY(e.pos.x, e.pos.z); if (e.pos.y <= g) { e.pos.y = g; e.drop = 0; shake(0.03); snd3('trooperland', e.pos.x, e.pos.y, e.pos.z, { vol: 0.5, rate: rnd(0.9, 1.1), ref: 40 }) } e.obj.lookAt(_w.set(e.pos.x, e.pos.y, 10)); return }
  const moving = e.pos.z < e.stopZ; if (moving) e.pos.z += e.sp * dt;
  if (moving && e.kind === 'striker') { e.stepT = (e.stepT || 0) - dt; if (e.stepT <= 0) { e.stepT = stepLen / e.sp; snd3('walkerstep', e.pos.x, e.pos.y, e.pos.z, { vol: 0.7, rate: rnd(0.9, 1.05), ref: 60 }); shake(0.015) } }
  e.pos.y = groundY(e.pos.x, e.pos.z);
  e.obj.lookAt(_w.set(e.pos.x * 0.85, e.pos.y, 10));
  stepWalker(e.W, dt, { speed: moving ? e.sp : 0, scale: e.scale, stepLen, gy: groundY }, 0);
  attack(e, dt, e.pos.z > -70, () => { e.cd = rnd(2.2, 3.4); const m = e.obj.localToWorld(_w.set(0.9, e.kind === 'raider' ? 3.4 : 6.4 * e.scale / 4.4, 1.4)); fire(e, m.clone(), dmg, e.kind === 'raider' ? 85 : 100, e.kind === 'striker' ? 3 : 1); e.W.kick = (e.W.kick || 0) + kick * 0.1;
    snd3('droidgun', m.x, m.y, m.z, { vol: e.kind === 'striker' ? 0.7 : 0.4, rate: e.kind === 'striker' ? 0.7 : 1, ref: 60 }) });
}

// ---------- damage and death ----------
export function hitTest(o, d, maxT = 4000, all = false) {
  const hits = [];
  for (const e of E.list) { if (!e.alive || e.dying) continue;
    e.obj.updateMatrixWorld();
    for (const s of e.k.spheres) {
      const c = _v.set(s[0], s[1], s[2]); if (e.kind === 'raider' || e.kind === 'striker') c.multiplyScalar(e.scale / (e.kind === 'raider' ? 2.45 : 4.4)); e.obj.localToWorld(c);
      const oc = _w.copy(o).sub(c), b = oc.dot(d), cc = oc.lengthSq() - s[3] * s[3], disc = b * b - cc; if (disc < 0) continue;
      let t = -b - Math.sqrt(disc); if (t < 0) t = -b + Math.sqrt(disc); if (t < 0 || t > maxT) continue;
      hits.push({ e, t, weak: !!s[4] });
    } }
  hits.sort((a, b) => a.t - b.t);
  if (all) { const seen = new Set(); return hits.filter(h => seen.has(h.e) ? false : (seen.add(h.e), true)) }
  return hits[0] || null;
}
export function damage(e, n, src) {
  if (!e.alive || e.dying) return false; e.hp -= n; e.flash = 1; e.jolt = Math.min(1, (e.jolt || 0) + 0.6);
  if (e.hp <= 0) { kill(e, src); return true } return false;
}
function kill(e, src) {
  e.dying = true; e.dieT = 0; const k = e.k, p = e.pos; E.stats.kill[e.kind] = (E.stats.kill[e.kind] || 0) + 1;
  CB.onKill(e, src);
  if (e.kind === 'drone') { explosion(p.x, p.y, p.z, 0.85, { debris: false }); flak(p.x, p.y, p.z, 1.6); e.spin.set(rnd(-6, 6), rnd(-6, 6), rnd(-8, 8)); e.vel.multiplyScalar(0.5); e.vel.y = rnd(2, 6) }
  else if (e.kind === 'raider') { explosion(p.x, p.y + 2.5, p.z, 1.1); e.gone = true; chunksAt(p.x, p.y + 2.5, p.z, 6, 0.7); }
  else if (e.kind === 'striker') { bigBlast(p.x, p.y + 5, p.z, 1.6); e.dieN = 3 }
  else { bigBlast(p.x, p.y, p.z, 1.4); e.dieN = 3; e.spin.set(rnd(-0.6, 0.6), rnd(-1.4, 1.4), rnd(-1.2, 1.2)) }
  if (e.kind === 'dropship' && e.cargo > 0) e.cargoDead = true;
  // chain reaction: the blast hurts machines nearby
  blastRadius(p, k.size * 9, 6 * k.size, e);
}
function chunksAt(x, y, z, n, s) {
  const dark = new THREE.Color(0.1, 0.1, 0.11), hot = new THREE.Color(0.9, 0.12, 0.1);
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(5, 13); FX.chunks.add({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(5, 14), vz: Math.sin(a) * sp, s: [rnd(0.3, 0.8) * s, rnd(0.3, 0.6) * s, rnd(0.3, 0.9) * s], col: i % 3 ? dark : hot, life: rnd(3, 5) }) }
}
export function blastRadius(p, r, dmg, skip) {
  for (const o of E.list) { if (o === skip || !o.alive || o.dying) continue; const d = o.pos.distanceTo(p); if (d < r) { o.chain = true; damage(o, dmg * (1 - d / r * 0.6), 'chain') } }
}
function stepDying(e, dt) {
  e.dieT += dt; const p = e.pos;
  if (e.kind === 'drone') {
    e.vel.y -= 26 * dt; p.addScaledVector(e.vel, dt); e.obj.rotation.x += e.spin.x * dt; e.obj.rotation.y += e.spin.y * dt; e.obj.rotation.z += e.spin.z * dt;
    if (Math.random() < 0.7) FX.smoke.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 1, vz: 0, life: 1.4, s0: 0.8, s1: 3, c: [5.0, 2.3, 1.6], a0: 0.55, a1: 0, drag: 1 });
    FX.fire.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, life: 0.18, s0: 1.4, s1: 0.6, c: [1, 0.6, 0.3], a0: 1, a1: 0 });
    const g = Math.max(0, groundY(p.x, p.z)); if (p.y <= g + 0.5) { landing(p, 0.5); e.gone = true }
  } else if (e.kind === 'striker') {
    // staggered secondary blasts, then the walker drops
    if (e.dieN > 0 && e.dieT > 0.25 * (4 - e.dieN)) { e.dieN--; explosion(p.x + rnd(-2, 2), p.y + rnd(2, 7), p.z + rnd(-2, 2), 0.9, { debris: false }); chunksAt(p.x, p.y + 5, p.z, 5, 1.2) }
    e.inner.rotation.x = Math.min(1.45, e.dieT * e.dieT * 1.2); e.pos.y -= dt * 0.8;
    if (e.dieT > 1.4) { bigBlast(p.x, p.y + 1, p.z + 4, 1.8); shake(0.5); e.gone = true }
  } else {
    // fliers: secondary blasts, a smoke trail, a spin, then the crash
    if (e.dieN > 0 && e.dieT > 0.3 * (4 - e.dieN)) { e.dieN--; const o = e.obj.localToWorld(_w.set(rnd(-4, 4), rnd(0, 2), rnd(-8, 8))); explosion(o.x, o.y, o.z, 0.8, { debris: false }) }
    e.vel.y -= 14 * dt; e.vel.multiplyScalar(Math.exp(-0.4 * dt)); p.addScaledVector(e.vel, dt);
    e.inner.rotation.x += e.spin.x * dt; e.inner.rotation.y += e.spin.y * dt; e.inner.rotation.z += e.spin.z * dt;
    FX.smoke.add({ x: p.x + rnd(-2, 2), y: p.y + 1, z: p.z + rnd(-2, 2), vx: rnd(-1, 1), vy: 2, vz: rnd(-1, 1), life: rnd(2.5, 4), s0: 3, s1: 9, c: [4.6, 2.0, 1.4], a0: 0.6, a1: 0, drag: 0.6, vr: rnd(-0.3, 0.3) });
    FX.fire.add({ x: p.x + rnd(-2, 2), y: p.y + 1, z: p.z + rnd(-2, 2), vx: rnd(-2, 2), vy: rnd(1, 3), vz: rnd(-2, 2), life: 0.35, s0: 3, s1: 4.5, c: [1, 0.55, 0.25], a0: 1, a1: 0, drag: 2 });
    const g = Math.max(0, groundY(p.x, p.z)); if (p.y <= g + 2) { landing(p, e.kind === 'gunship' ? 2.1 : 2.3); blastRadius(p, 22, 20, e); if (e.cargoDead) chunksAt(p.x, g + 2, p.z, 10, 1); e.gone = true }
  }
}
// a crash: on the sand a fireball and scorch; on the sea a tall white water column too
function landing(p, size) {
  const g = groundY(p.x, p.z), sea = g < 0.2;
  if (size > 1.5) { bigBlast(p.x, Math.max(g, 0) + 0.5, p.z, size); shake(0.55) } else explosion(p.x, Math.max(g, 0) + 0.5, p.z, size);
  if (sea) for (let i = 0; i < 10 * size; i++) { const a = rnd(0, 6.28), u = rnd(0, 1);
    FX.puff.add({ x: p.x + Math.cos(a) * u * 2 * size, y: 0.5, z: p.z + Math.sin(a) * u * 2 * size, vx: Math.cos(a) * 3 * u, vy: rnd(10, 22) * Math.sqrt(size), vz: Math.sin(a) * 3 * u, life: rnd(1.4, 2.4), s0: 1.5 * size, s1: 5 * size, c: [0.92, 0.95, 1], a0: 0.75, a1: 0, drag: 1.4, grav: 14 }) }
}
export function clearEnemies() { for (const e of E.list) S.remove(e.obj); E.list.length = 0; E.bolts.length = 0 }
