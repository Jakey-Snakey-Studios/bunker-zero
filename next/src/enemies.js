// The machine army: drone flocks, gunships, dropships that land troopers, and walkers that wade out of the surf.
import { THREE, S, ROLL, cam, EYE, rnd, clamp, damp, shake, hitStop, every, MAN, LITE } from './core.js';
import { GL, groundY, SHORE, cliffTop, DECK, RUNOVER } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FX, explosion, sparks, flash, bigBlast, flak, later, gunfire } from './fx.js';
import { buildRig, stepWalker as stepMech } from './walker.js';
import { snd3 } from './audio.js';
import { register, burst, rubbleBurst } from './debris.js';
import { STAGE, DRY, UFO, ICE, CITY, GRAVE, NIGHT } from './stage.js';
import { Z, dig, stepZombie, killZombie, meltZombie } from './grave.js';
const NEW = ICE || CITY; /* these armies' models face +Z and carry their own lights */
import { DOMES, burnDome, resetDomes, stepDomes } from './arctic.js';
import { heavy, molten } from './fx.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const E = { list: [], bolts: [], proto: {}, stats: { spawn: {}, kill: {} }, fireOK: true };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _v = V3(), _w = V3();

// kind table: hp, score, hit spheres in metres (local, +Z = nose / facing)
/* 0.4.0: spheres are built at load from each model's own shape (autoSpheres); weak = bonus spots (1.6x damage). ring = lock-on ring size in metres */
export const KIND = {
  drone: { hp: 2, score: 100, size: 0.6, ring: 2.8, spheres: [[0, 0, 0, 2.8]] },
  gunship: { hp: 44, score: 800, size: 1.7, ring: 5.5, weak: [[0, 1.6, -8.5, 2.8]] },
  dropship: { hp: 48, score: 600, size: 1.8, ring: 6.5, weak: [[0, 1.4, -10, 3.4], [0, 0.6, 9.5, 3]] },
  raider: { hp: 5, score: 150, size: 0.75, ring: 1.4, weak: [[0, 4.25, 0.2, 0.65]] },
  striker: { hp: 27, score: 500, size: 1.6, ring: 2.9, weak: [[0, 7.6, 0.5, 1.2]] },
};
/* spheres over the model's surface: one per occupied grid cell, in root's local space, a touch generous for a light gun */
export function autoSpheres(root, n = 9, grow = 1.12) {
  root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert(), box = new THREE.Box3(), pts = [], m = new THREE.Matrix4(), t = [V3(), V3(), V3()];
  root.traverse(o => { if (!o.isMesh || !o.visible) return; m.multiplyMatrices(inv, o.matrixWorld); const P = o.geometry.attributes.position, I = o.geometry.index, c = I ? I.count : P.count;
    for (let i = 0; i < c; i += 3) { for (let k = 0; k < 3; k++) { t[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m); pts.push(t[k].clone()) } pts.push(t[0].clone().add(t[1]).add(t[2]).divideScalar(3)) } });
  for (const q of pts) box.expandByPoint(q); const sz = box.getSize(V3()), cell = Math.max(sz.x, sz.y, sz.z) / n, M = new Map();
  for (const q of pts) { const k = Math.floor((q.x - box.min.x) / cell) + ',' + Math.floor((q.y - box.min.y) / cell) + ',' + Math.floor((q.z - box.min.z) / cell); let c = M.get(k); if (!c) M.set(k, c = { b: new THREE.Box3(), q: [] }); c.b.expandByPoint(q); c.q.push(q) }
  const out = []; for (const c of M.values()) { const ctr = c.b.getCenter(V3()); let r = 0; for (const q of c.q) r = Math.max(r, q.distanceTo(ctr)); r = Math.min(r, cell * 0.72) * grow; if (r > cell * 0.12) out.push([ctr.x, ctr.y, ctr.z, r]) }
  return out;
}

// ---------- models ----------
function fitLen(scene, len, axis = 'z') {
  const b = new THREE.Box3().setFromObject(scene), sz = b.getSize(V3()), c = b.getCenter(V3()); const s = len / sz[axis];
  scene.scale.setScalar(s); scene.position.set(-c.x * s, -c.y * s, -c.z * s); return s;
}
function prep(o, red = 0) {
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; m.frustumCulled = true;
    const mat = m.material; if (mat) { mat.envMapIntensity = 0.8; if (red) { mat.color = new THREE.Color(0.32, 0.31, 0.33).multiply(mat.color || new THREE.Color(1, 1, 1)); mat.metalness = Math.max(mat.metalness ?? 0, 0.55); mat.roughness = Math.min(mat.roughness ?? 1, 0.55) } } } });
}
/* ---------- the UFO army (0.5.0): saucers, and greys that use their recorded walk, shoot and fall clips ---------- */
const GREY = { scene: null, clips: {} };
function buildGrey(G = GREY) {
  const o = SkeletonUtils.clone(G.scene), rig = new THREE.Group(); rig.add(o); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false } });
  const mix = new THREE.AnimationMixer(o), act = {}; for (const k in G.clips) act[k] = mix.clipAction(G.clips[k]); act.fall.setLoop(THREE.LoopOnce); act.fall.clampWhenFinished = true; act.idle.play(); mix.update(Math.random() * 2);
  return { rig, skin: true, mix, act, pace: G.pace, cur: 'idle', kick: 0, sh: 0 };
}
function pose(W, k, ts = 1, f = 0.18) { const a = W.act[k]; a.timeScale = ts; if (W.cur === k) return; a.reset().play(); a.timeScale = ts; a.crossFadeFrom(W.act[W.cur], f, false); W.cur = k }
function stepWalker(W, dt, o, twist) {
  if (W.tank) return;
  if (!W.skin) return stepMech(W, dt, o, twist); W.kick = Math.max(0, W.kick - dt * 0.5); W.sh = W.kick > 0.01 ? 0.45 : Math.max(0, W.sh - dt);
  if (o.airborne) pose(W, 'run', 0.7); else if (W.sh > 0) pose(W, 'shoot', 0.35); else if (o.speed) pose(W, 'walk', clamp(Math.abs(o.speed) / (1.3 * o.scale), 0.6, 1.7)); else pose(W, 'idle'); W.mix.update(dt);
}
/* freeze a skinned model in its idle pose as a plain mesh: used for hit areas and wreckage */
function bake(scene) {
  const g = new THREE.Group(); scene.updateMatrixWorld(true); scene.traverse(o => { if (!o.isSkinnedMesh) return; const n = o.geometry.attributes.position.count, p = new Float32Array(n * 3), v = V3(), uv = o.geometry.attributes.uv, u = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); p.set([v.x, v.y, v.z], i * 3); u.set([uv.getX(i), uv.getY(i)], i * 2) }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(p, 3)); b.setAttribute('uv', new THREE.BufferAttribute(u, 2)); b.setIndex(Array.from(o.geometry.index.array)); b.computeVertexNormals(); g.add(new THREE.Mesh(b, o.material)) }); return g;
}
/* running lights round a saucer's rim, chasing */
export function rim(frame, r, y, n, s, col, t) { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + t * 0.9, k = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 7 - i * 6.2832 * 2 / n), 2); _w.set(Math.cos(a) * r, y, Math.sin(a) * r).applyMatrix4(frame); FX.glow.add({ x: _w.x, y: _w.y, z: _w.z, life: 0.02, s0: s * k, s1: s * k, c: col, a0: 1, a1: 1 }) } }
const GRN = [0.2, 1, 0.35];
async function loadUfo() {
  const L = f => GL.loadAsync('assets/models/' + f + '.glb'), [sc, ra, ca, gr, cw] = await Promise.all(['ufo_scout', 'ufo_raider', 'ufo_carrier', 'grey', 'cow'].map(L)), wrap = o => { const g = new THREE.Group(); g.add(o); return g };
  const dr = sc.scene, gs = ra.scene, ds = ca.scene; fitLen(dr, 5.6, 'x'); fitLen(gs, 19, 'x'); fitLen(ds, 31, 'x'); for (const o of [dr, gs, ds]) prep(o); for (const o of [gs, ds]) o.traverse(m => { if (m.isMesh) { m.material.envMapIntensity = 1.6; m.material.metalness = Math.max(0.75, m.material.metalness); m.material.roughness = Math.min(0.38, m.material.roughness) } });
  dr.traverse(m => { if (m.isMesh) { m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(0.05, 1.5, 0.12); m.material.envMapIntensity = 1.3 } });
  E.proto.drone = dr; dr.updateMatrixWorld(true); E.droneIM = []; dr.traverse(o => { if (!o.isMesh) return; const g = deq(o.geometry); g.applyMatrix4(o.matrixWorld); const im = new THREE.InstancedMesh(g, o.material, 96); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im); E.droneIM.push(im) });
  const gw = wrap(gs), dw = wrap(ds); E.proto.gunship = gs; E.proto.dropship = dw;
  GREY.scene = gr.scene; const C = n => gr.animations.find(a => a.name === n); GREY.clips = { idle: C('Idle'), walk: C('Walk'), run: C('Run'), shoot: C('Walk Forward While Shooting'), fall: C('Shot and Fall Backward') }; for (const k in GREY.clips) { const c = GREY.clips[k]; c.tracks = c.tracks.filter(t => !/Hips\.position$/.test(t.name) || k === 'fall') }
  gr.scene.traverse(m => { if (m.isMesh) { m.material.envMapIntensity = 1.1; m.material.roughness = Math.min(0.55, m.material.roughness) } }); const bk = bake(gr.scene), WK = { raider: 2.45, striker: 5.6 }; E.greyBake = bk;
  KIND.drone.spheres = [[0, 0, 0, 3.1]]; KIND.gunship.spheres = autoSpheres(gw, 10); KIND.dropship.spheres = autoSpheres(dw, 10); KIND.gunship.weak = [[0, -1.6, 0, 3.4]]; KIND.dropship.weak = [[0, -1.8, 0, 5]]; KIND.gunship.ring = 6.5;
  for (const k of ['raider', 'striker']) { KIND[k].spheres = autoSpheres(bk, 9, 1.25).map(q => q.map(v => v * WK[k])); KIND[k].weak = [[0, 1.82, 0.05, 0.27].map(v => v * WK[k])] }
  for (const k in KIND) if (KIND[k].spheres.length) KIND[k].bound = Math.max(...KIND[k].spheres.concat(KIND[k].weak || []).map(q => Math.hypot(q[0], q[1], q[2]) + q[3]));
  register('drone', wrap(dr), 6, 8); register('gunship', gw, 40, 3); register('dropship', dw, 48, 3); register('raider', bk, 9, 6); register('striker', bk, 14, 3); await loadScrap();
  E.glowMat = new THREE.SpriteMaterial({ map: FX.glow.mesh.material.uniforms.map.value, color: 0x40ff60, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  /* the herd: carriers come for the cows once their troops are down */
  const cow = cw.scene; fitLen(cow, 5.6, 'z'); prep(cow); cow.traverse(m => { if (m.isMesh) m.material.metalness = 0 }); const h = new THREE.Box3().setFromObject(cow); cow.position.y -= h.min.y; const cg = wrap(cow);
  E.cows = [[-30, -36], [-9, -43], [13, -37], [34, -44], [2, -56], [-44, -52]].map(([x, z], i) => { const o = cg.clone(true); o.rotation.y = i * 2.3; S.add(o); return { o, x, z, y: groundY(x, z), st: 'graze', t: i, vy: 0 } }); resetCows();
}
export function resetCows() { if (DOMES.length) return resetDomes(); for (const c of E.cows || []) { c.st = 'graze'; c.by = null; c.o.visible = true; c.o.scale.setScalar(1); c.o.position.set(c.x, c.y, c.z); c.o.rotation.x = c.o.rotation.z = 0 } }
export const cowsLeft = () => (E.cows || []).filter(c => c.st !== 'gone').length;
function stepCows(dt) {
  for (const c of E.cows) { c.t += dt; if (c.st === 'gone') continue;
    if (c.st === 'up') { const s = c.by; if (!s || !s.alive || s.dying || s.gone) { c.st = 'fall'; c.vy = 0; c.by = null; CB.onCow && CB.onCow(c, true); continue }
      const top = s.pos.y - 3, k = Math.min(1, (c.o.position.y - c.y) / Math.max(1, top - c.y)); c.o.position.x = damp(c.o.position.x, s.pos.x, 3, dt); c.o.position.z = damp(c.o.position.z, s.pos.z, 3, dt); c.o.position.y += dt * 5.2; c.o.rotation.y += dt * 2.4; c.o.rotation.z = Math.sin(c.t * 3) * 0.4; c.o.scale.setScalar(1 - 0.5 * Math.max(0, k - 0.7) / 0.3);
      if (c.o.position.y >= top) { c.st = 'gone'; c.o.visible = false; s.state = 'out'; s.outDir = Math.sign(s.pos.x || 1); CB.onCow && CB.onCow(c, false) } }
    else if (c.st === 'fall') { c.vy -= 24 * dt; c.o.position.y += c.vy * dt; if (c.o.position.y <= c.y) { c.o.position.y = c.y; c.x = c.o.position.x; c.z = c.o.position.z; c.st = 'graze'; c.o.rotation.z = 0; c.o.scale.setScalar(1); shake(0.06); for (let i = 0; i < 5; i++) FX.puff.add({ x: c.x + rnd(-2, 2), y: c.y + 0.4, z: c.z + rnd(-1, 1), vx: rnd(-3, 3), vy: rnd(1, 3), vz: rnd(-3, 3), life: 1, s0: 1, s1: 4, c: STAGE.wet, a0: 0.6, a1: 0, drag: 2 }) } }
    else { c.o.rotation.z = Math.sin(c.t * 0.9) * 0.015; c.o.rotation.y += Math.sin(c.t * 0.21) * dt * 0.12 } }
}
/* ---------- the city's army: the studio's Hornet as foot soldiers, Anvil as the giant, tanks, stealth gunships ---------- */
const BOT = {}; let heavyN = 0;
async function loadCityArmy() {
  const L = f => GL.loadAsync('assets/models/city_' + f + '.glb'), [dr0, gs0, ds0, tr, gi, tk0] = await Promise.all(['drone', 'gunship', 'dropship', 'trooper', 'giant', 'tank'].map(L)), wrap = (o, r = 0) => { const a = new THREE.Group(), g = new THREE.Group(); a.add(o); a.rotation.y = r; g.add(a); return g }; E.cows = DOMES;
  const dr = wrap(dr0.scene, Math.PI / 2), gs = gs0.scene, ds = ds0.scene, tk = wrap(tk0.scene, -Math.PI / 2); fitLen(dr0.scene, 6.2, 'x'); fitLen(gs, 19); fitLen(ds, 31); fitLen(tk0.scene, 15.5, 'x'); for (const o of [dr, gs, ds, tk]) prep(o);
  dr.traverse(m => { if (m.isMesh) { m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(0.5, 0.4, 0.34); m.material.envMapIntensity = 1.5 } });
  for (const o of [gs, ds]) o.traverse(m => { if (m.isMesh) { m.material.envMapIntensity = 1.8; m.material.roughness = Math.min(0.42, m.material.roughness); m.material.color.multiplyScalar(1.5) } });
  { const b = new THREE.Box3().setFromObject(tk); tk.children[0].position.y -= b.min.y; tk.traverse(m => { if (m.isMesh) { m.material.envMapIntensity = 1.2; m.material.color.setRGB(0.62, 0.58, 0.56) } }) }
  E.proto.drone = dr; dr.updateMatrixWorld(true); E.droneIM = []; dr.traverse(o => { if (!o.isMesh) return; const g = deq(o.geometry); g.applyMatrix4(o.matrixWorld); const im = new THREE.InstancedMesh(g, o.material, 96); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im); E.droneIM.push(im) });
  const gw = wrap(gs), dw = wrap(ds), WK = { raider: 2.5, striker: 5.8 }; E.proto.gunship = gw; E.proto.dropship = dw; E.proto.tank = tk; E.tankLen = 15.5;
  for (const [k, g] of [['raider', tr], ['striker', gi]]) { const C = n => g.animations.find(a => a.name === n), c = { idle: C('Idle'), walk: C('Walk'), run: C('Run'), shoot: C('Walk Forward While Shooting'), fall: C('Shot and Fall Backward') }; for (const q in c) c[q].tracks = c[q].tracks.filter(t => !/Hips\.position$/.test(t.name)); BOT[k] = { scene: g.scene, clips: c };
    /* dark machines at night: their painted eyes and marks glow, and the wet metal picks up the fires */
    g.scene.traverse(m => { if (m.isMesh) { const q = m.material; q.envMapIntensity = 1.7; q.color.setScalar(1.5); q.emissiveMap = q.map; q.emissive = new THREE.Color(1, 0.8, 0.7).multiplyScalar(k === 'raider' ? 0.5 : 0.28); if (k === 'raider') q.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  { float rd = smoothstep(.12, .5, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.6); totalEmissiveRadiance += vec3(2.6, .1, .05) * rd; }') } } });
    const bk = bake(g.scene); BOT[k].bake = bk; KIND[k].spheres = autoSpheres(bk, 9, 1.25).map(q => q.map(v => v * WK[k])); KIND[k].weak = [[0, k === 'raider' ? 1.74 : 1.7, 0.06, k === 'raider' ? 0.2 : 0.17].map(v => v * WK[k])] }
  KIND.drone.spheres = [[0, 0, 0, 3.1]]; KIND.gunship.spheres = autoSpheres(gw, 11); KIND.dropship.spheres = autoSpheres(dw, 11); KIND.gunship.weak = [[0, 0.4, 2.5, 2.6]]; KIND.dropship.weak = [[0, 1, 9, 3.2]]; KIND.gunship.ring = 6;
  for (const k in KIND) if (KIND[k].spheres.length) KIND[k].bound = Math.max(...KIND[k].spheres.concat(KIND[k].weak || []).map(q => Math.hypot(q[0], q[1], q[2]) + q[3]));
  const ts = autoSpheres(tk, 11, 1.15); E.tankK = Object.assign({}, KIND.striker, { spheres: ts, weak: [[0, 4.4, -1.5, 1.9]], ring: 3.6 }); E.tankK.bound = Math.max(...ts.map(q => Math.hypot(q[0], q[1], q[2]) + q[3]));
  register('drone', wrap(dr), 6, 8); register('gunship', gw, 24, 3); register('dropship', dw, 30, 3); register('raider', BOT.raider.bake, 9, 6); register('striker', BOT.striker.bake, 12, 3); register('tank', tk, 14, 3); await loadScrap();
  E.glowMat = new THREE.SpriteMaterial({ map: FX.glow.mesh.material.uniforms.map.value, color: 0xff5a2a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}
/* the dead: townspeople made from Microsoft Rocketbox people for Hollis Street (0.20.0; three Meshy bodies before that), on the greys' own system. They only ever need one shell, so a flak burst clears a pack.
   The last name in each list is also the giant stone thrower. Moves: assets/models/dead/dead.bin, written by tools/dead_clips.mjs */
const DEAD = []; let SPID = null, SPIDK = null, BIGK = null;
const FOLK = LITE ? ['lo_chef', 'lo_local', 'lo_builder'] : ['guard', 'chef', 'local', 'nurse', 'builder', 'trucker', 'medic', 'fireman'];
export const deadBodies = () => FOLK.map((_, i) => ({ body: i }));
const BIG = 6.3, SPAN = 8.5; /* how tall the stone thrower is, times a person; how wide a spider stands, in metres */
/* one body's moves out of the pack. pace: how far a second of the clip carries a life-size body, so feet can match the ground */
function deadClips(H, A, key) {
  const R = H.rigs[key], nb = R.bones.length, c = {}, pace = {};
  for (const [name, C] of Object.entries(R.clips)) {
    const t = Float32Array.from({ length: C.n }, (_, i) => i / H.fps), T = [new THREE.VectorKeyframeTrack(R.bones[0] + '.position', t, Float32Array.from({ length: C.n * 3 }, (_, i) => A[C.off + i] / 32767 * C.pk))];
    for (let j = 0; j < nb; j++) { const v = new Float32Array(C.n * 4); for (let i = 0; i < C.n; i++) for (let q = 0; q < 4; q++) v[i * 4 + q] = A[C.off + C.n * 3 + (i * nb + j) * 4 + q] / 32767; T.push(new THREE.QuaternionKeyframeTrack(R.bones[j] + '.quaternion', t, v)) }
    c[name] = new THREE.AnimationClip(name, (C.n - 1) / H.fps, T); pace[name] = C.trav / c[name].duration }
  return { clips: c, pace };
}
/* the body as it really stands in a move, for the hit areas: running and clawing, not arms out in its rest pose */
function posed(D, name, at) { const o = SkeletonUtils.clone(D.scene), m = new THREE.AnimationMixer(o); m.clipAction(D.clips[name]).play(); m.update(D.clips[name].duration * at); o.updateMatrixWorld(true); const g = bake(o); let h = null; o.traverse(b => { if (!h && b.isBone && /Head$/.test(b.name)) h = b.getWorldPosition(V3()) }); g.userData.head = h; return g }
function deadShape(list, k, cells, grow, r) {
  const g = new THREE.Group(), head = V3(); let n = 0; for (const D of list) for (const [c, at] of [['run', 0.2], ['run', 0.7], ['shoot', 0.45]]) { const b = posed(D, c, at); head.add(b.userData.head); n++; if (D === list[0]) g.add(b) } head.divideScalar(n);
  return { spheres: autoSpheres(g, cells, grow).map(q => q.map(v => v * k)), weak: [[0, head.y + 0.08, head.z + 0.03, r].map(v => v * k)] };
}
/* 0.20.0 fresh out of the ground: patches of grave soil, thickest at the feet, over clothes gone dull. Placed by where each point sits on the standing body (aP, metres), so it runs across the seams between head, body and hat */
function soil(root) {
  root.updateMatrixWorld(true); const v = V3(); root.traverse(o => { if (!o.isSkinnedMesh) return; const n = o.geometry.attributes.position.count, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); p.set([v.x, v.y, v.z], i * 3) } o.geometry.setAttribute('aP', new THREE.BufferAttribute(p, 3));
    const m = o.material, edge = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { edge(sh, r); sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 aP; varying vec3 vP;\nvoid main() {\n  vP = aP;');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vP;
float sh3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(sh3(i), sh3(i + vec3(1, 0, 0)), f.x), mix(sh3(i + vec3(0, 1, 0)), sh3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(sh3(i + vec3(0, 0, 1)), sh3(i + vec3(1, 0, 1)), f.x), mix(sh3(i + vec3(0, 1, 1)), sh3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {`).replace('#include <map_fragment>', `#include <map_fragment>
  { vec3 q = vP + 7.; float a = sn(q * 5.5), b = sn(q * 26.), low = 1. - smoothstep(.1, 1.3, vP.y), face = smoothstep(1.42, 1.52, vP.y), d = smoothstep(.44, .74, a * .68 + b * .32 + low * .24 - face * .1) * (.8 - .3 * face);
    diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .8) * .84; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.052, .038, .026) * (.6 + .9 * b), d); }`) };
    m.customProgramCacheKey = () => 'deadsoil' });
}
async function loadDead() {
  const [bin, ...gs] = await Promise.all([new THREE.FileLoader(MAN).setResponseType('arraybuffer').loadAsync('assets/models/dead/dead.bin'), ...FOLK.map(f => GL.loadAsync('assets/models/dead/' + f + '.glb'))]);
  const n = new DataView(bin).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, n))), A = new Int16Array(bin, 4 + n);
  gs.forEach((g, i) => { g.scene.traverse(m => { if (m.isMesh) { const q = m.material; q.envMapIntensity = 0.45; q.metalness = 0; q.metalnessMap = null; q.roughnessMap = null; q.roughness = 0.82; moonEdge(q) } }); soil(g.scene); DEAD.push({ scene: g.scene, ...deadClips(H, A, FOLK[i].replace('lo_', '')) }) });
  KIND.raider = Object.assign({}, KIND.raider, { hp: 3, score: 60 }, deadShape(DEAD, 2.6, 8, 1.35, 0.27));
  BIGK = Object.assign({}, KIND.raider, { hp: 34, score: 700, size: 1.5, ring: 3.2 }, deadShape(DEAD.slice(-1), BIG, 8, 1.3, 0.3));
  { /* the wolf spider, sized by its leg span */ const g = await GL.loadAsync('assets/models/grave_spider.glb'), C = n => g.animations.find(a => a.name === n); /* its clips hold it flat against a wall: lay it on the ground, head to the tank, and measure it in its running pose */ g.scene.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))).premultiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI)); { const mx = new THREE.AnimationMixer(g.scene); mx.clipAction(C('Spider running')).play(); mx.update(0.1); g.scene.updateMatrixWorld(true) } const b0 = new THREE.Box3().setFromObject(bake(g.scene)), q = b0.getSize(V3()); g.scene.scale.multiplyScalar(1 / Math.max(q.x, q.z)); g.scene.position.y -= b0.min.y / Math.max(q.x, q.z);
    SPID = { scene: g.scene, clips: { idle: C('Spider walking'), walk: C('Spider walking fast'), run: C('Spider running'), shoot: C('Spider walking backword'), fall: C('Spider running').clone() } }; g.scene.traverse(m => { if (m.isMesh) { m.material.envMapIntensity = 0.4; m.material.metalness = 0; m.material.color.multiplyScalar(0.6); moonEdge(m.material) } });
    const wrap = new THREE.Group(); wrap.add(g.scene); SPIDK = Object.assign({}, KIND.raider, { hp: 3, score: 90, spheres: autoSpheres(bake(wrap), 7, 1.3).map(q => q.map(v => v * SPAN)), weak: [] }); wrap.remove(g.scene) }
  for (const k of [BIGK, SPIDK]) k.bound = Math.max(...k.spheres.concat(k.weak).map(q => Math.hypot(q[0], q[1], q[2]) + q[3])) * 1.1; /* they are not in KIND, so the loop that sets this for the rest never sees them: without it only their feet can be hit */
  Object.assign(Z, { call: t => CB.onCall(t), pose, damage, list: () => E.list, hit: (n, p) => E.fireOK && E.beamHit(n, p), tear: (e, dt) => CB.onTear && CB.onTear(e, dt), inView });
}
/* moonlight from behind catches their edges, so a dark body reads against a dark hill */
function moonEdge(m) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += vec3(.13, .17, .22) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * (.35 + .65 * clamp(normal.y + .35, 0., 1.));\n#include <opaque_fragment>') }; m.customProgramCacheKey = () => 'dead' }
export async function loadEnemies() {
  if (UFO) return loadUfo(); if (CITY) return loadCityArmy();
  const L = f => GL.loadAsync('assets/models/' + f + '.glb').then(g => g.scene);
  E.cows = DOMES;
  let [dr, gs, ds, rd, st] = await Promise.all((ICE ? ['arc_drone', 'arc_gunship', 'arc_dropship', 'elite', 'warlord'] : ['drone', 'gunship', 'dropship', 'raider', 'striker']).map(L));
  // drone: strip the stray light nodes, dark gunmetal with its lens kept
  dr.traverse(o => { if (o.isLight) o.visible = false }); if (ICE) { dr.rotation.y = -Math.PI / 2; const g = new THREE.Group(); g.add(dr); dr = g; fitLen(dr, 5.6); prep(dr) } else { fitLen(dr, 4.4, 'x'); prep(dr, 1); /* 0.14.0: near black, so they stand out against the sunset */ dr.traverse(o => { if (o.isMesh && o.material.color) { o.material.color.multiplyScalar(0.38); o.material.envMapIntensity = 0.35 } }) }
  // red machine eye on each drone
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2a3a, toneMapped: false })); eye.position.set(0, 0, 1.9); if (!ICE) dr.add(eye); /* the Arctic drone has its own lens; its glow is drawn in drawDrones */
  E.proto.drone = dr;
  /* 0.2.0 speed: the whole drone flock draws as one instanced batch per material (was 32 meshes per drone) */
  dr.updateMatrixWorld(true); const byMat = new Map();
  dr.traverse(o => { if (!o.isMesh || !o.visible) return; const g = deq(o.geometry); g.applyMatrix4(o.matrixWorld); const k = o.material; if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(g) });
  E.droneIM = [];
  for (const [mat, list] of byMat) { const im = new THREE.InstancedMesh(mergeGeometries(list), mat, 96); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im); E.droneIM.push(im) }
  fitLen(gs, ICE ? 17.5 : 22); prep(gs, ICE ? 0 : 1); E.proto.gunship = gs;
  const dsg = new THREE.Group(); fitLen(ds, 27); if (!ICE) ds.rotation.y = Math.PI; dsg.add(ds); prep(dsg, ICE ? 0 : 1); E.proto.dropship = dsg;
  E.proto.raider = rd; E.proto.striker = st; if (GRAVE) await loadDead();
  /* hit areas and wreckage, both cut from the real models. Walkers are in model units and scale with the machine */
  const wrap = o => { const g = new THREE.Group(); g.add(o); return g }, gw = wrap(gs), WK = { raider: 2.45, striker: 5.2 };
  KIND.gunship.spheres = autoSpheres(gw, 11); KIND.dropship.spheres = autoSpheres(dsg, 11);
  for (const [k, o] of GRAVE ? [['striker', st]] : [['raider', rd], ['striker', st]]) { KIND[k].spheres = autoSpheres(o, 9, 1.18).map(q => q.map(v => v * WK[k])); KIND[k].weak = KIND[k].weak.map(q => q.map(v => v * (k === 'raider' ? 1 : 5.2 / 4.4))) }
  for (const k in KIND) KIND[k].bound = Math.max(...KIND[k].spheres.concat(KIND[k].weak || []).map(q => Math.hypot(q[0], q[1], q[2]) + q[3]));
  register('drone', wrap(dr), 6, 8); register('gunship', gw, 12, 3); register('dropship', dsg, 14, 3); if (!GRAVE) register('raider', rd, 9, 6); register('striker', st, 12, 3);
  await loadScrap(); /* the smaller plates of the same hull double as loose scrap */
  // engine glows for the fliers (red: the machine army's colour)
  E.glowMat = new THREE.SpriteMaterial({ map: FX.glow.mesh.material.uniforms.map.value, color: 0xff3a2a, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
}
/* loose scrap comes from the mega ship cannon: barrels, brackets and housings, not bare skin */
async function loadScrap() { const g = new THREE.Group(); g.add((await GL.loadAsync('assets/models/cannon.glb')).scene); register('scrap', g, 34, 26) }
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
    for (const im of E.droneIM) im.setMatrixAt(n, _m4); n++;
    if (!e.dying) { _w.set(0, UFO ? -0.9 : 0, UFO ? 0 : NEW ? 2.4 : -1.6).applyMatrix4(_m4); const s = UFO ? 4.2 : NEW ? 2.6 : 2; FX.glow.add({ x: _w.x, y: _w.y, z: _w.z, life: 0.02, s0: s, s1: s, c: STAGE.glow, a0: 0.8, a1: 0.8 }) }
    if (n >= 96) break }
  for (const im of E.droneIM) { im.count = n; im.instanceMatrix.needsUpdate = true }
}
function glowAt(parent, x, y, z, s) { const g = new THREE.Sprite(E.glowMat); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g); return g }

// ---------- spawning ----------
export function spawn(kind, o = {}) {
  const k = KIND[kind], e = { kind, k, hp: k.hp * (o.hpK || 1), hpMax: k.hp * (o.hpK || 1), alive: true, dying: false, t: 0, cd: rnd(0.8, 2.5), pos: V3(), vel: V3(), spin: V3(), obj: new THREE.Group(), flash: 0 };
  if (kind === 'drone') { e.inner = new THREE.Group(); e.obj.add(e.inner) }
  else if (kind === 'gunship' || kind === 'dropship') {
    const m = E.proto[kind].clone(true); e.inner = new THREE.Group(); e.inner.add(m); e.obj.add(e.inner);
    if (UFO) { /* rims are lit every frame in stepEnemies */ } else if (NEW) { if (kind === 'gunship') { const z = CITY ? -5.4 : -7.6; glowAt(e.inner, 1.6, 0.4, z, 3.4); glowAt(e.inner, -1.6, 0.4, z, 3.4) } } else if (kind === 'gunship') { glowAt(e.inner, 0, 1.8, -10.6, 5); glowAt(e.inner, 3.2, 2.2, -1, 3); glowAt(e.inner, -3.2, 2.2, -1, 3) }
    if (kind === 'dropship' && NEW) { glowAt(e.inner, 2, 0.6, -12, 5); glowAt(e.inner, -2, 0.6, -12, 5) } else if (kind === 'dropship') { glowAt(e.inner, 4.4, 1.6, -11, 4.5); glowAt(e.inner, -4.4, 1.6, -11, 4.5) }
  } else if (CITY && kind === 'striker' && (heavyN++ & 1) === 0) { /* every other heavy is a tank */
    e.tank = true; e.k = E.tankK; e.W = { tank: true, kick: 0 }; e.scale = 2.3; e.inner = new THREE.Group(); e.inner.add(E.proto.tank.clone(true)); e.obj.add(e.inner);
  } else {
    const W = GRAVE && kind === 'raider' ? buildGrey(o.spider ? SPID : o.big ? DEAD[DEAD.length - 1] : DEAD[o.body ?? (Math.random() * DEAD.length) | 0]) : CITY ? buildGrey(BOT[kind]) : UFO ? buildGrey() : buildRig(E.proto[kind]); const s = kind === 'raider' ? (GRAVE ? o.spider ? SPAN * rnd(0.85, 1.1) : o.big ? BIG : rnd(2.45, 2.85) : CITY ? 2.5 : 2.45) : CITY ? 5.8 : UFO ? 5.6 : 5.2; W.rig.scale.setScalar(s); e.W = W; e.scale = s; e.obj.add(W.rig);
    W.rig.traverse(m => { if (m.isMesh) { m.castShadow = true; if (m.material && !CITY && !GRAVE) m.material.envMapIntensity = 0.8 } });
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
    const x = o.x ?? rnd(-60, 60); e.pos.set(x + rnd(-90, 90), rnd(14, 22), -rnd(380, 460)); e.drop = V3(clamp(x, -40, 40), 0, rnd(-32, -25)); if (UFO) { const c = E.cows.filter(q => q.st === 'graze' && !E.list.some(w => w.cow === q && !w.dying)); if (c.length) { e.cow = c[(Math.random() * c.length) | 0]; e.drop.set(e.cow.o.position.x, 0, e.cow.o.position.z) } else e.drop.z = rnd(-44, -34) } e.cargo = o.cargo ?? 3; e.state = 'in'; e.dropT = 0;
  } else if (kind === 'raider') {
    e.pos.set(o.x ?? rnd(-50, 50), 0, o.z ?? -40); e.sp = rnd(3.2, 4.4); e.state = 'walk'; e.stopZ = rnd(-23, -18); e.drop = o.drop ? 1 : 0; if (o.drop) { e.pos.y = o.y; e.vy = 0 } if (GRAVE) { if (o.spider || o.big) { e.k = o.big ? BIGK : SPIDK; e.hp = e.hpMax = e.k.hp; e.spider = !!o.spider; e.big = !!o.big } dig(e, !o.far); if (o.snuff) { e.snuff = o.snuff; e.lane = e.pos.x > o.snuff.x ? 1 : -1 } if (o.wait) { e.wait = o.wait; e.lamp = o.lamp } }
  } else if (kind === 'striker') {
    e.pos.set(o.x ?? rnd(-28, 28), -9, o.z ?? (SHORE - rnd(4, 10))); e.sp = 3.4; /* 0.2.0: surfaces in the shallows and reaches its stop in ~15 s */ e.state = 'rise'; e.stopZ = rnd(-25, -21); if (UFO) { e.pos.set(o.x ?? rnd(-28, 28), 60, rnd(-66, -56)); e.state = 'beam' }
    if (CITY) { if (e.tank) { const s = o.x ?? rnd(-9, 9); e.pos.set(s, 0, -205); e.sp = 13; e.state = 'walk'; e.stopZ = rnd(-46, -38) } else { e.pos.set(o.x ?? rnd(-26, 26), 150, rnd(-62, -50)); e.vy = -20; e.state = 'meteor' } }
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
/* a wild shot from a ship's small turret: it flies at a place, not at the tank, and end() says what it does there */
export function stray(from, to, dmg, sp, end) { E.bolts.push({ p: from.clone(), to, dir: to.clone().sub(from).normalize(), left: from.distanceTo(to), sp, dmg, delay: 0, big: false, lite: true, end }) }
export const tankSpot = () => bunkerSpot();
export function fire(e, from, dmg, sp = 95, n = 1) {
  if (UFO) dmg *= 1.35; /* saucers wind up in view more, so they get shot more: each hit counts for more */
  for (let i = 0; i < n; i++) {
    const to = bunkerSpot(), d = to.clone().sub(from); const len = d.length(); d.normalize();
    // a little spread; some shots fall short or go over (shown as misses)
    const miss = Math.random() < 0.4; if (miss) to.add(V3(rnd(-6, 6), rnd(-4, 6), rnd(-2, 2)));
    E.bolts.push({ p: from.clone(), to, dir: to.clone().sub(from).normalize(), left: from.distanceTo(to), sp: sp * rnd(0.92, 1.08), dmg: miss ? 0 : dmg, delay: i * 0.11, big: dmg >= 4 });
  }
  flash(from.x, from.y, from.z, 3, 0.1, UFO ? 0xff30b0 : 0xff3030, 18);
}

/* 0.3.0 pacing (studio light-gun rules): an enemy only attacks after it has been on screen for its grace time,
   and only a few may wind up at once (attack tokens, E.cap). A wind-up shows a closing lock-on ring (drawn in main.js)
   and a blinking red eye, then the shot. */
const GRACE = { drone: 3, gunship: 3.5, raider: 2.5, striker: 4 }, WIND = { drone: 0.9, gunship: 1.3, raider: 0.9, striker: 1.6 };
E.cap = 2; E.capG = 2; E.winding = 0; E.windG = 0; const GROUND = { raider: 1, striker: 1 }; E.shieldUp = true; E.shieldR = 7;
const _sp = V3();
function onScreen(p) { const v = _sp.copy(p).project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 }
function eyeOf(e) {
  if (e.tank) return _w.set(0, 3.3, 7.4).applyMatrix4(e.obj.matrixWorld);
  if (e.kind === 'drone') return _w.set(0, 0, NEW ? 2.4 : -1.6).applyMatrix4(e.obj.matrixWorld);
  if (e.kind === 'gunship') return _w.set(0, UFO ? -2.6 : NEW ? -0.4 : 1.6, UFO ? 4 : NEW ? 7 : -10.4).applyMatrix4(e.obj.matrixWorld);
  return e.obj.localToWorld(_w.set(0, e.kind === 'raider' ? 4.3 : 7.6 * e.scale / 4.4, 0.4));
}
function attack(e, dt, inRange, shoot) {
  /* judged at chest height: up close the feet are below the view, and testing them left troopers standing there without firing */
  if (e.state === 'ledge' || onScreen(GROUND[e.kind] ? _w.copy(e.pos).setY(e.pos.y + (e.kind === 'raider' ? 3.2 : 6)) : e.pos)) e.vis = (e.vis || 0) + dt;
  if (e.wind > 0) {
    e.wind -= dt; const h = eyeOf(e), on = (e.wind * 10 | 0) % 2 === 0, s = e.kind === 'striker' ? 3.4 : e.kind === 'gunship' ? 5 : 2.2;
    if (on) FX.glow.add({ x: h.x, y: h.y, z: h.z, life: 0.03, s0: s, s1: s, c: STAGE.bolt, a0: 1, a1: 1 }); if (e.W && e.W.skin) e.W.sh = 0.3;
    if (e.wind <= 0) { e.wind = 0; if (E.fireOK) shoot() }
    return;
  }
  e.cd -= dt;
  if (e.cd <= 0 && inRange && E.fireOK && !E.hold && (e.vis || 0) >= (e.state === 'ledge' ? 0.8 : GRACE[e.kind])) {
    /* fliers and ground machines have their own budgets (drones used to take every slot, so the mechs up close never fired); a trooper on the ledge never waits */
    const g = GROUND[e.kind]; if (e.state === 'ledge' || (g ? E.windG < E.capG : E.winding < E.cap)) { e.wind = e.windMax = WIND[e.kind]; if (g) E.windG++; else E.winding++ } }
}

// ---------- per-frame ----------
const CB = { hitBoss: () => false, dieBoss: () => { }, onBunkerHit: () => { }, onKill: () => { }, onCall: () => { } };
/* how close something on the ground may come at this x and still be on screen when you look straight ahead */
const inView = x => -Math.max(20, Math.abs(x) * 1.05);
export function setCallbacks(c) { Object.assign(CB, c) }
/* the ground slides under everything that stands on it. Troopers caught under the tracks are flattened; a heavy is shoved along by the bow */
ROLL.hooks.push((dz, jump) => {
  for (const c of E.cows || []) if (c.y !== undefined && c.o && c.vy !== undefined) { c.z += dz; if (c.st !== 'up') c.o.position.z += dz }
  for (const e of E.list) { if (e.kind === 'dropship' && !e.deck && e.state !== 'out') e.drop.z = Math.min(e.drop.z + dz, inView(Math.abs(e.drop.x) + 5) - 4); if (!GROUND[e.kind] || e.state === 'ledge' || e.state === 'hop') continue; if (jump) { e.gone = true; continue }
    e.pos.z += dz; if (e.W && e.W.legs) for (const s of ['L', 'R']) { const L = e.W.legs[s]; if (L.plant) L.plant.z += dz; if (L.from) L.from.z += dz; if (L.to) L.to.z += dz }
    if (e.dying || !e.alive) continue; /* beside the track they fall back and keep pace: nothing may slide out of view and shoot from there */ if (!e.drop && Math.abs(e.pos.x) >= RUNOVER.w) e.pos.z = Math.min(e.pos.z, inView(e.pos.x));
    if (e.pos.z < -19) continue; if (e.pos.z > 14) { e.gone = true; continue }
    if (e.kind === 'raider') { if (Math.abs(e.pos.x) < RUNOVER.w && ROLL.v > 0.5) { damage(e, 999, 'crush'); RUNOVER.hit(e.pos.x, e.pos.z, false) } } else if (Math.abs(e.pos.x) < RUNOVER.w + 3) e.pos.z = Math.min(e.pos.z, -19); } });
export function stepEnemies(dt, t) {
  E.winding = E.windG = 0; for (const e of E.list) { if (e.wind > 0 && (!e.alive || e.dying || e.state === 'pass')) e.wind = 0; if (e.wind > 0) { if (GROUND[e.kind]) E.windG++; else E.winding++ } }
  for (const e of E.list) { e.t += dt; if (e.dying) stepDying(e, dt); else if (e.alive) STEP[e.kind](e, dt, t); e.obj.position.copy(e.pos); if (e.sinkY) e.obj.position.y -= e.sinkY;
    if (e.jolt > 0) { const j = e.jolt * e.jolt * (e.kind === 'striker' ? 0.5 : e.kind === 'drone' ? 0.6 : 0.3); e.obj.position.x += rnd(-j, j); e.obj.position.y += rnd(-j, j) * 0.5; e.obj.position.z -= j; e.jolt = Math.max(0, e.jolt - dt * 7) }
    wounds(e, dt) }
  stepHot(dt); if (E.droneIM) drawDrones(); if (DOMES.length) stepDomes(dt, CB.onCow);
  if (UFO) { for (const e of E.list) if (!e.dying && (e.kind === 'gunship' || e.kind === 'dropship')) { e.obj.updateMatrixWorld(); const g = e.kind === 'gunship'; rim(e.inner.matrixWorld, g ? 9 : 15, g ? -0.2 : -2.6, g ? 12 : 18, g ? 2.3 : 2.9, g ? [1, 0.25, 0.8] : GRN, e.t) } if (E.cows) stepCows(dt) }
  for (let i = E.list.length - 1; i >= 0; i--) { const e = E.list[i]; if (e.gone) { if (e.obj.parent) S.remove(e.obj); freeBones(e); E.list.splice(i, 1) } }
  // enemy bolts: red streaks, fast, toward the slit
  for (let i = E.bolts.length - 1; i >= 0; i--) {
    const b = E.bolts[i]; if (b.delay > 0) { b.delay -= dt; continue }
    const step = b.sp * dt; b.p.addScaledVector(b.dir, step); b.left -= step;
    if (E.shieldUp && b.dmg > 0 && Math.hypot(b.p.x, b.p.y - EYE, b.p.z) < E.shieldR) b.left = 0;
    const tail = b.p.clone().addScaledVector(b.dir, -(b.big ? 9 : 6));
    const wk = clamp(b.p.distanceTo(_w.set(0, EYE, 0)) / 45, 0.1, 1);
    FX.ebolts.add({ A: [tail.x, tail.y, tail.z], B: [b.p.x, b.p.y, b.p.z], life: 0.03, w: (b.big ? 1.1 : 0.7) * wk * (UFO ? 1.35 : 1), c: STAGE.bolt });
    FX.lines.add({ A: [tail.x, tail.y, tail.z], B: [b.p.x, b.p.y, b.p.z], life: 0.03, w: (b.big ? 0.4 : 0.25) * wk, c: STAGE.boltHot });
    const near = Math.min(1, b.p.length() / 30); FX.glow.add({ x: b.p.x, y: b.p.y, z: b.p.z, life: 0.03, s0: (b.big ? 3.4 : 2.4) * (0.3 + 0.7 * near), s1: 1.2 * near + 0.3, c: STAGE.bolt, a0: 1, a1: 0 });
    if (b.left <= 0) {
      E.bolts.splice(i, 1);
      if (b.end) b.end(b.p);
      if (b.dmg > 0) CB.onBunkerHit(b.dmg, b.p, b.lite);
      for (let s = 0; s < 6; s++) { const a = rnd(0, 6.28); FX.lines.add({ p: [b.p.x, b.p.y, b.p.z], v: [Math.cos(a) * rnd(2, 6), rnd(1, 5), Math.sin(a) * rnd(2, 6) - 2], len: 0.12, grav: 18, life: rnd(0.2, 0.4), w: 0.035, c: [1, 0.55, 0.3] }) }
      FX.glow.add({ x: b.p.x, y: b.p.y, z: b.p.z, life: 0.1, s0: 0.9, s1: 1.6, c: [1, 0.3, 0.2], a0: 0.8, a1: 0 });
      FX.puff.add({ x: b.p.x, y: b.p.y, z: b.p.z - 0.6, vx: rnd(-1, 1), vy: rnd(0.5, 1.5), vz: rnd(-1.5, -0.5), life: 0.6, s0: 0.3, s1: 1.1, c: [0.32, 0.3, 0.3], a0: 0.4, a1: 0, drag: 2 });
    }
  }
}

export const STEP = {
  drone(e, dt) {
    const toG = _v.copy(e.goal).sub(e.pos), d = toG.length();
    if (e.state === 'in') {
      toG.normalize(); e.wv += dt * 1.7;
      const side = _w.set(-toG.z, 0, toG.x).normalize().multiplyScalar(Math.sin(e.wv) * e.wA);
      const want = toG.multiplyScalar(e.sp).add(side); want.y += Math.cos(e.wv * 1.3) * 3;
      e.vel.x = damp(e.vel.x, want.x, 2.2, dt); e.vel.y = damp(e.vel.y, want.y, 2.2, dt); e.vel.z = damp(e.vel.z, want.z, 2.2, dt);
      if (!e.dive && d < 6) { e.state = 'hover'; e.hoverT = rnd(6, 9) }
      if (e.dive) { const k = clamp(1 - d / 45, 0, 1); FX.glow.add({ x: e.pos.x, y: e.pos.y, z: e.pos.z + 2, life: 0.02, s0: 5 + 6 * k, s1: 5 + 6 * k, c: STAGE.ship, a0: 0.4 + 0.5 * k, a1: 0.4 + 0.5 * k }) }
      if (e.dive && (d < 3.5 || e.pos.z > -11)) { explosion(e.pos.x, e.pos.y, e.pos.z - 3, 0.45, { debris: false }); CB.onBunkerHit(11, e.pos.clone()); e.state = 'pass'; e.vel.y += 9; snd3('plasmaby', e.pos.x, e.pos.y, e.pos.z, { vol: 0.6, rate: rnd(0.9, 1.1), ref: 30 }) }
    } else if (e.state === 'hover') {
      /* weave around the station in front of the bunker: big enough to shoot, time to kill before it attacks */
      e.wv += dt * 1.3; e.hoverT -= dt;
      const hx = e.goal.x + Math.sin(e.wv) * e.wA, hy = e.goal.y + Math.cos(e.wv * 1.6) * 2.5, hz = e.goal.z + Math.sin(e.wv * 0.7) * 3;
      e.vel.x = damp(e.vel.x, (hx - e.pos.x) * 2, 3, dt); e.vel.y = damp(e.vel.y, (hy - e.pos.y) * 2, 3, dt); e.vel.z = damp(e.vel.z, (hz - e.pos.z) * 2, 3, dt);
      attack(e, dt, true, () => { e.cd = rnd(2.4, 3.6); fire(e, e.pos.clone(), 4, 110); snd3('droidgun', e.pos.x, e.pos.y, e.pos.z, { vol: 0.4, rate: rnd(1.1, 1.3), ref: 60 }) });
      /* 0.15.1: one diver at a time, straight at you. It rams the tank unless you shoot it down */ if (e.hoverT <= 0 && !(e.wind > 0)) { if (E.list.some(q => q.dive && q.alive && !q.dying && q.state === 'in')) e.hoverT = rnd(1, 2.5); else { e.dive = true; e.state = 'in'; e.goal = V3(rnd(-5, 5), EYE + rnd(-1, 1.5), -9); e.sp = 30; e.wA = 3; snd3('dronewhine', e.pos.x, e.pos.y, e.pos.z, { vol: 0.55, rate: rnd(0.9, 1.15), ref: 40 }) } }
    } else if (e.state === 'pass') { e.vel.z += 18 * dt; e.vel.y += 10 * dt; if (e.pos.z > 40 || e.pos.y > EYE + 80) e.gone = true }
    e.pos.addScaledVector(e.vel, dt);
    if (NEW && e.state === 'hover') { e.obj.lookAt(_w.set(0, EYE, 0)); e.inner.rotation.z = Math.sin(e.wv) * 0.25; return } /* its big lens stays on you */
    if (UFO) { e.obj.rotation.set(clamp(e.vel.z * 0.016, -0.5, 0.5) + 0.12, 0, clamp(-e.vel.x * 0.02, -0.6, 0.6)); e.inner.rotation.y = e.t * 3; return }
    e.obj.lookAt(_w.copy(e.pos).add(e.vel)); e.inner.rotation.z = Math.sin(e.wv) * 0.5;
  },
  gunship(e, dt, t) {
    const st = e.station, hov = _v.set(st.x + Math.sin(e.t * 0.35 + e.drift) * 16, st.y + Math.sin(e.t * 0.8) * 2.5, st.z + Math.cos(e.t * 0.27) * 6);
    const arrive = e.state === 'in' ? 1 : 0; const want = hov.sub(e.pos); const dl = want.length();
    if (e.state === 'in' && dl < 30) { e.state = 'hold'; CB.onCall('Gunship Inbound') }
    want.multiplyScalar(arrive ? Math.min(1, 55 / Math.max(dl, 1)) * 1.0 : 1.2);
    e.vel.x = damp(e.vel.x, want.x, 1.4, dt); e.vel.y = damp(e.vel.y, want.y, 1.4, dt); e.vel.z = damp(e.vel.z, want.z, 1.4, dt);
    e.pos.addScaledVector(e.vel, dt);
    e.obj.lookAt(_w.set(0, UFO ? e.pos.y - 5 : EYE, 0)); e.inner.rotation.z = clamp(-e.vel.x * 0.025, -0.4, 0.4) + (UFO ? Math.sin(e.t * 2.1) * 0.07 : 0); e.inner.rotation.x = clamp(e.vel.z * 0.012, -0.25, 0.25);
    if (e.state === 'hold') attack(e, dt, true, () => { e.cd = rnd(3, 4); const m = _w.set(0, UFO ? -2.4 : 0, UFO ? 4 : 9).applyMatrix4(e.obj.matrixWorld); fire(e, m.clone(), 5, 120, 4); snd3('droidgun', e.pos.x, e.pos.y, e.pos.z, { vol: 0.7, rate: 0.75, ref: 120 }) });
  },
  dropship(e, dt) {
    if (UFO && (e.state === 'land' || e.state === 'steal')) { const g = Math.max(0, groundY(e.pos.x, e.pos.z)); heavy({ A: V3(e.pos.x, e.pos.y - 2, e.pos.z), B: V3(e.pos.x, g, e.pos.z), w0: 2.6, w1: 8, col: [0.12, 1, 0.3], k: 0.42 + 0.06 * Math.sin(e.t * 20), s: 0.5 }); FX.glow.add({ x: e.pos.x, y: g + 0.6, z: e.pos.z, life: 0.02, s0: 13, s1: 13, c: GRN, a0: 0.35, a1: 0.35 }) }
    if (DOMES.length && e.state === 'steal') { /* the lander climbs to a radar dome and burns it with a cutting beam: about 7 s to shoot it down */
      const d = e.cow; if (!d || d.st !== 'up') { e.state = 'out'; e.outDir = Math.sign(e.pos.x || 1) } else { _v.set(d.x * 0.72, d.hover || d.top + 9, d.z + (NEW ? d.hz : -d.hz)).sub(e.pos); const l = _v.length(); _v.multiplyScalar(Math.min(1.1, 30 / Math.max(l, 1)));
        e.vel.x = damp(e.vel.x, _v.x, 1.8, dt); e.vel.y = damp(e.vel.y, _v.y, 1.8, dt); e.vel.z = damp(e.vel.z, _v.z, 1.8, dt); e.pos.addScaledVector(e.vel, dt); e.obj.lookAt(_w.set(d.x, e.pos.y - 4, d.z)); e.inner.rotation.z = clamp(-e.vel.x * 0.01, -0.35, 0.35);
        if (l < 9 && E.fireOK && burnDome(d, e.pos.clone().add(V3(0, -2, NEW ? -5 : 5)), dt, e.t)) { CB.onCow && CB.onCow(d, false); e.state = 'out'; e.outDir = Math.sign(e.pos.x || 1) } return } }
    if (e.state === 'steal') { e.vel.multiplyScalar(Math.exp(-3 * dt)); if (!e.cow || e.cow.st !== 'up') { e.state = 'out'; e.outDir = Math.sign(e.pos.x || 1) } }
    else if (e.state === 'in' || e.state === 'land') {
      const tgt = _v.set(e.drop.x, e.deck ? EYE + (UFO ? 13 : 8) : groundY(e.drop.x, e.drop.z) + (UFO ? 19 : 9), e.drop.z), to = tgt.sub(e.pos), d = to.length();
      const sp = Math.min(58, d * 0.7 + 3); to.normalize().multiplyScalar(sp);
      e.vel.x = damp(e.vel.x, to.x, 1.5, dt); e.vel.y = damp(e.vel.y, to.y, 1.5, dt); e.vel.z = damp(e.vel.z, to.z, 1.5, dt);
      if (d < 3 && e.state === 'in') { e.state = 'land'; snd3('thrust', e.pos.x, e.pos.y, e.pos.z, { vol: 0.8, ref: 80 }) }
      if (e.state === 'land') { e.dropT += dt; if (e.dropT > 0.55 && e.cargo > 0) { e.dropT = 0; e.cargo--; const r = spawn('raider', { x: e.pos.x + rnd(-4, 4), z: e.pos.z + rnd(-3, 4), drop: 1, y: e.pos.y - 3 }); if (e.deck) { board(r, (e.cargo & 1 ? -1 : 1)) } else
        FX.puff.add({ x: r.pos.x, y: groundY(r.pos.x, r.pos.z) + 0.6, z: r.pos.z, vx: 0, vy: 1, vz: 0, life: 1.3, s0: 3, s1: 9, c: STAGE.dust || [0.62, 0.56, 0.5], a0: 0.6, a1: 0, drag: 2 }) }
        if (e.cargo <= 0 && e.dropT > 0.9) { if (e.deck) e.cow = null; else if (DOMES.length) { const f = DOMES.filter(d => d.st === 'graze'); e.cow = DOMES.some(d => d.st === 'up') ? null : f[(Math.random() * f.length) | 0] } if (e.cow && e.cow.st === 'graze') { e.state = 'steal'; e.cow.st = 'up'; e.cow.by = e; CB.onCall(STAGE.side.up); snd3('bcharge', e.pos.x, e.pos.y, e.pos.z, { vol: 0.5, rate: 1.5, ref: 80 }) } else { e.state = 'out'; e.outDir = Math.sign(e.pos.x || 1) } } }
    } else { e.vel.x = damp(e.vel.x, e.outDir * 50, 0.6, dt); e.vel.y = damp(e.vel.y, 14, 0.8, dt); e.vel.z = damp(e.vel.z, -30, 0.5, dt); if (Math.abs(e.pos.x) > 520 || e.pos.z < -700) e.gone = true }
    e.pos.addScaledVector(e.vel, dt);
    if (UFO) { e.obj.rotation.set(clamp(e.vel.z * 0.01, -0.3, 0.3), 0, clamp(-e.vel.x * 0.012, -0.4, 0.4)); return }
    const look = e.state === 'land' ? _w.set(e.pos.x * 0.6, e.pos.y, 0) : _w.copy(e.pos).add(_v.set(e.vel.x, 0, e.vel.z)); e.obj.lookAt(look);
    e.inner.rotation.z = clamp(-e.vel.x * 0.01, -0.35, 0.35);
    // rotor wash on the sand
    if (e.state === 'land' && every(0.5)) { const a = rnd(0, 6.28); FX.puff.add({ x: e.pos.x + Math.cos(a) * 6, y: groundY(e.pos.x, e.pos.z) + 0.5, z: e.pos.z + Math.sin(a) * 6, vx: Math.cos(a) * 9, vy: 0.6, vz: Math.sin(a) * 9, life: 1.1, s0: 2, s1: 6, c: STAGE.dust || [0.64, 0.57, 0.5], a0: 0.4, a1: 0, drag: 1.6 }) }
  },
  raider(e, dt) { if (GRAVE) return stepZombie(e, dt);
    /* 0.2.0: some troopers boost up the cliff and stand right in front of the slit (the close-up moment) */
    if (e.state === 'hop') { e.hopT += dt / 0.95; const k = Math.min(1, e.hopT);
      e.pos.lerpVectors(e.from, e.ledge, k); e.pos.y += Math.sin(k * Math.PI) * 9;
      FX.fire.add({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vx: rnd(-1, 1), vy: -rnd(4, 8), vz: rnd(-1, 1), life: 0.25, s0: 1.2, s1: 0.4, c: [0.6, 0.85, 1], a0: 1, a1: 0 });
      e.obj.lookAt(_w.set(0, e.pos.y, 10)); stepWalker(e.W, dt, { speed: 0, scale: e.scale, stepLen: 2.1, airborne: true }, 0);
      if (k >= 1) { e.state = 'ledge'; e.cd = rnd(0.9, 1.4); shake(0.06); snd3('trooperland', e.pos.x, e.pos.y, e.pos.z, { vol: 0.8, ref: 20 }); FX.puff.add({ x: e.pos.x, y: e.pos.y + 0.3, z: e.pos.z, vx: 0, vy: 1, vz: 0, life: 1, s0: 2, s1: 5, c: STAGE.dust || [0.7, 0.62, 0.55], a0: 0.5, a1: 0, drag: 2 }) }
      return }
    if (e.state === 'ledge') {
      /* 0.4.0: sidesteps along the ledge between shots, plants its feet to aim, then fires a three-round burst */
      e.sideT = (e.sideT ?? 0.8) - dt; if (e.sideT <= 0 && !(e.wind > 0)) { e.sideT = rnd(1.4, 2.6); const sd = Math.sign(e.pos.x) || 1, nx = sd * clamp(Math.abs(e.pos.x) + rnd(-3, 3), 4.1, 7.3), ny = cliffTop(nx); if (ny !== null && isFinite(ny)) { e.tx = nx; e.ty = ny } }
      let sp = 0; if (e.tx !== undefined && !(e.wind > 0)) { const dx = e.tx - e.pos.x; if (Math.abs(dx) > 0.15) { sp = 4.2; e.pos.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt); e.pos.y = damp(e.pos.y, e.ty, 5, dt) } }
      e.ledge.y = e.pos.y; const ly = e.pos.y; e.obj.lookAt(_w.set(0, ly, 2)); stepWalker(e.W, dt, { speed: sp ? 0.45 : 0, scale: e.scale, stepLen: 2.1, gy: () => ly }, sp ? 0 : Math.sin(e.t * 1.7) * 0.12);
      attack(e, dt, true, () => { e.cd = rnd(1.1, 1.9); salvo(e, 3, 3, 85) }); e.onT = (e.onT || 0) + dt; if (e.onT > 4.5) CB.onTear && CB.onTear(e, dt); return }
    if (e.state === 'walk' && !e.drop && e.pos.z >= Math.min(e.stopZ, inView(e.pos.x)) - 0.1 && !e.hopChecked) { e.hopChecked = true;
      if (E.list.filter(o => o.state === 'ledge' || o.state === 'hop').length < (E.list.some(o => o.kind === 'boss') ? 1 : 2) && Math.random() < 0.4 && board(e, e.pos.x > 0 ? 1 : -1)) return }
    walk(e, dt, 3, 2.1, 0.35) },
  striker(e, dt) {
    if (e.state === 'beam') { const g = groundY(e.pos.x, e.pos.z); e.pos.y = Math.max(g, e.pos.y - 15 * dt); heavy({ A: V3(e.pos.x, 230, e.pos.z - 40), B: V3(e.pos.x, g, e.pos.z), w0: 9, w1: 7, col: [0.12, 1, 0.3], k: 0.5, s: 0.7 }); FX.glow.add({ x: e.pos.x, y: g + 1, z: e.pos.z, life: 0.02, s0: 22, s1: 22, c: GRN, a0: 0.5, a1: 0.5 });
      stepWalker(e.W, dt, { speed: 0, scale: e.scale }, 0); e.obj.lookAt(_w.set(e.pos.x, e.pos.y, 10)); if (e.pos.y <= g + 0.05) { e.state = 'walk'; shake(0.35); snd3('strikeslam', e.pos.x, e.pos.y, e.pos.z, { vol: 0.8, rate: 0.8, ref: 80 }); CB.onCall('Walker Ashore') } return }
    if (e.state === 'meteor') { /* dropped from orbit: a burning fall down the avenue, then a landing that breaks the road */
      const g = groundY(e.pos.x, e.pos.z), p = e.pos; e.vy = Math.max(-78, e.vy - 60 * dt); p.y += e.vy * dt; for (let i = 0; i < 2; i++) if (every(0.9)) FX.fire.add({ x: p.x + rnd(-2, 2), y: p.y + rnd(0, 6), z: p.z + rnd(-2, 2), vx: rnd(-2, 2), vy: rnd(10, 22), vz: rnd(-2, 2), life: rnd(0.4, 0.8), s0: 6, s1: 2, c: [1, 0.5, 0.18], a0: 0.9, a1: 0 }); FX.glow.add({ x: p.x, y: p.y, z: p.z + 2, life: 0.02, s0: 24, s1: 24, c: [1, 0.45, 0.14], a0: 0.7, a1: 0.7 });
      stepWalker(e.W, dt, { speed: 0, scale: e.scale, airborne: true }, 0); e.obj.lookAt(_w.set(p.x, p.y, 10)); if (p.y <= g) { p.y = g; e.state = 'walk'; e.landT = 0.9; shake(0.4); explosion(p.x, g + 0.6, p.z, 1.9, { debris: false }); FX.scorch.add(p.x, p.z, 10); iceBurst(p.x, p.z, 16); snd3('strikeslam', p.x, p.y, p.z, { vol: 0.9, rate: 0.8, ref: 80 }); CB.onCall('Walker Ashore'); CB.onLand && CB.onLand(e) } return }
    if (e.landT > 0) { e.landT -= dt; stepWalker(e.W, dt, { speed: 0, scale: e.scale }, 0); return }
    if (e.tank && e.pos.z < e.stopZ && every(0.35)) FX.puff.add({ x: e.pos.x + rnd(-3, 3), y: e.pos.y + 0.4, z: e.pos.z - 7, vx: rnd(-2, 2), vy: rnd(0.6, 2), vz: -4, life: 1.2, s0: 1.6, s1: 5, c: STAGE.wet, a0: 0.35, a1: 0, drag: 1.4 });
    if (ICE && e.state === 'rise' && !e.broke) { e.broke = 1; const x = e.pos.x, z = e.pos.z; shake(0.3); explosion(x, 0.5, z, 1.6, { debris: false }); FX.scorch.add(x, z, 9); iceBurst(x, z, 16) }
    if (e.state === 'rise') { e.pos.z += e.sp * dt; e.pos.y = Math.min(groundY(e.pos.x, e.pos.z), e.pos.y + 3.2 * dt);
      if (every(0.6)) FX.puff.add({ x: e.pos.x + rnd(-3, 3), y: 0.3, z: e.pos.z + rnd(-3, 3), vx: rnd(-2, 2), vy: rnd(1, 3), vz: rnd(-2, 2), life: 1.4, s0: 2, s1: 6, c: [0.85, 0.9, 0.95], a0: 0.45, a1: 0, drag: 1.5 });
      if (e.pos.y >= groundY(e.pos.x, e.pos.z) - 0.05) { e.state = 'walk'; CB.onCall('Walker Ashore') }
      stepWalker(e.W, dt, { speed: e.sp, scale: e.scale, stepLen: 4.2, gy: (x, z) => Math.max(groundY(x, z), e.pos.y - 0.2) }, 0); e.obj.lookAt(_w.set(e.pos.x, e.pos.y, 10)); return }
    walk(e, dt, 5, 4.2, 0.6);
  },
};
/* jet up onto the bow deck, clear of the main guns */
export function board(e, side) { if (DECK.busy) return false; const x = side * rnd(4.2, 7), y = cliffTop(x); if (y === null) return false; e.drop = 0; /* a sidestep picked on the ground has no deck height: kept, it made the trooper invisible and unkillable */ e.tx = e.ty = undefined; e.sideT = 0.8; e.state = 'hop'; e.hopT = 0; e.hopChecked = true; e.from = e.pos.clone(); e.ledge = V3(x, y, -12.4); snd3('whoosh', x, y, -11, { vol: 0.6, rate: 0.8 }); return true }
/* a burst from the arm guns: muzzle flash, torso recoil and a shot each time */
function salvo(e, n, dmg, sp) {
  for (let i = 0; i < n; i++) later(i * 0.13, () => { if (!e.alive || e.dying) return; const m = e.obj.localToWorld(V3(i & 1 ? -0.9 : 0.9, e.kind === 'raider' ? 3.2 : 6.4 * e.scale / 4.4, 1.5)); fire(e, m, dmg, sp, 1); e.W.kick = Math.min(0.14, (e.W.kick || 0) + 0.07);
    FX.flashS.add({ x: m.x, y: m.y, z: m.z, life: 0.07, s0: 1.4, s1: 2.2, c: [1, 0.4, 0.25], a0: 1, a1: 0 }); snd3('droidgun', m.x, m.y, m.z, { vol: 0.55, rate: rnd(0.95, 1.1), ref: 30 }) });
}
function walk(e, dt, dmg, stepLen, kick) {
  if (e.drop) { e.vy = UFO ? -11 : e.vy - 30 * dt; e.pos.y += e.vy * dt; const g = groundY(e.pos.x, e.pos.z); if (e.pos.y <= g) { e.pos.y = g; e.drop = 0; shake(0.03); snd3('trooperland', e.pos.x, e.pos.y, e.pos.z, { vol: 0.5, rate: rnd(0.9, 1.1), ref: 40 }) } e.obj.lookAt(_w.set(e.pos.x, e.pos.y, 10)); return }
  /* nobody gets to stand under the bow, out of sight and out of reach: the tracks have them */ if (e.kind === 'raider' && (e.pos.z > -17.5 && Math.abs(e.pos.x) < RUNOVER.w || e.pos.z > -12 && Math.abs(e.pos.x) < RUNOVER.w + 5)) { damage(e, 999, 'crush'); RUNOVER.hit(e.pos.x, e.pos.z, false); return }
  if (Math.abs(e.pos.x) >= RUNOVER.w) e.stopZ = Math.min(e.stopZ, inView(e.pos.x)); const moving = e.pos.z < e.stopZ; if (moving) e.pos.z += e.sp * dt;
  if (e.tank && moving) e.sp = damp(e.sp, clamp((e.stopZ - e.pos.z) * 0.6, 2, 13), 2, dt);
  if (moving && e.kind === 'striker' && !e.tank) { e.stepT = (e.stepT || 0) - dt; if (e.stepT <= 0) { e.stepT = stepLen / e.sp; snd3('walkerstep', e.pos.x, e.pos.y, e.pos.z, { vol: 0.7, rate: rnd(0.9, 1.05), ref: 60 }); shake(0.015) } }
  /* at their firing line they keep moving: sidestep between shots, never a statue */
  /* and never past the edge of the screen: anyone out there walks back in before firing */
  const cap = Math.max(RUNOVER.w + 2, -e.pos.z / 1.1), out = Math.abs(e.pos.x) > cap + 0.5; if (out && !e.tank) { e.wind = 0; e.tx = Math.sign(e.pos.x) * (cap - 3); e.sideT = 1.5 }
  let side = 0; if (!moving && !e.tank && !e.drop && !(e.wind > 0)) { e.sideT = (e.sideT ?? 0.5) - dt; if (e.sideT <= 0) { e.sideT = rnd(1.6, 3.4); e.tx = clamp(e.pos.x + rnd(-8, 8), -cap, cap) } if (e.tx !== undefined && Math.abs(e.tx - e.pos.x) > 0.2) { side = e.sp * (out ? 1.5 : 0.8); e.pos.x += Math.sign(e.tx - e.pos.x) * side * dt } }
  e.pos.y = groundY(e.pos.x, e.pos.z);
  e.obj.lookAt(_w.set(e.pos.x * 0.85, e.pos.y, 10)); if (e.tank) { e.W.kick = Math.max(0, e.W.kick - dt * 0.35); e.inner.position.z = -e.W.kick * 9; e.inner.rotation.x = -e.W.kick * 0.5 + (moving ? Math.sin(e.t * 9) * 0.006 : 0) }
  stepWalker(e.W, dt, { speed: moving ? e.sp : side ? 0.45 : 0, scale: e.scale, stepLen, gy: groundY }, 0);
  attack(e, dt, e.pos.z > -70 && !out, () => { if (e.kind === 'raider') { e.cd = rnd(2.0, 3.2); salvo(e, 2, dmg, 85) } else if (e.tank) { e.cd = rnd(3.4, 4.8); const m = e.obj.localToWorld(V3(0, 3.3, 9.4)); fire(e, m, 9, 190, 1); e.W.kick = 0.14; FX.flashS.add({ x: m.x, y: m.y, z: m.z, life: 0.1, s0: 4, s1: 7, c: [1, 0.6, 0.3], a0: 1, a1: 0 }); gunfire(m.x, m.y, m.z, 4); for (let i = 0; i < 5; i++) FX.puff.add({ x: m.x, y: m.y, z: m.z, vx: rnd(-6, 6), vy: rnd(0, 2), vz: rnd(3, 10), life: 1.1, s0: 1.4, s1: 5, c: STAGE.dust, a0: 0.55, a1: 0, drag: 2.4 }); snd3('blast3', m.x, m.y, m.z, { vol: 1, rate: 0.6, ref: 60 }) } else { e.cd = rnd(3.4, 4.8); salvo(e, 3, dmg, 100) } });
}

// ---------- damage and death ----------
const _io = V3(), _id = V3(), _im = new THREE.Matrix4();
function rayS(o, d, s) { const x = o.x - s[0], y = o.y - s[1], z = o.z - s[2], b = x * d.x + y * d.y + z * d.z, c = x * x + y * y + z * z - s[3] * s[3], q = b * b - c; if (q < 0) return -1; const r = Math.sqrt(q), t = -b - r; return t > 0 ? t : -b + r }
export function hitTest(o, d, maxT = 4000, all = false) {
  const hits = [];
  for (const e of E.list) { if (!e.alive || e.dying) continue; const k = e.k;
    if (rayS(o, d, [e.pos.x, e.pos.y, e.pos.z, k.bound || 3]) < 0) continue;
    const fr = e.kind === 'gunship' || e.kind === 'dropship' || e.kind === 'boss' ? e.inner : e.obj; e.obj.updateMatrixWorld(); _im.copy(fr.matrixWorld).invert(); _io.copy(o).applyMatrix4(_im); _id.copy(d).transformDirection(_im);
    let t = 1e9, weak = false, gun = null;
    for (const s of k.spheres) { const q = rayS(_io, _id, s); if (q > 0 && q < t) t = q }
    if (k.weak) for (const s of k.weak) { const q = rayS(_io, _id, s); if (q > 0) { weak = true; if (q < t) t = q } }
    /* a boss gun under the crosshair always takes the hit, even with hull just in front of it. 0.22.0: and a giant's part that is attacking takes it through anything of its own body, over a wider mark:
       a swinging hand passes behind its own arm, and the arm ate more than half the shells meant to stop it */
    if (e.guns) { let hot = false; for (const g of e.guns) { if (g.dead || !g.open) continue; const act = e.giant && g.st !== 'idle', q = rayS(_io, _id, act ? [g.s[0], g.s[1], g.s[2], g.s[3] * 1.8] : g.s); if (q > 0 && (act ? !hot || q < t : !hot && q < t + 14)) { hot ||= act; gun = g; weak = true; t = Math.min(t, q) } } }
    if (t < maxT) hits.push({ e, t, weak, gun }) }
  hits.sort((a, b) => a.t - b.t);
  return all ? hits : hits[0] || null;
}
/* 0.4.0 impacts instead of a white flash: each hit leaves a glowing, smoking burn that rides on the machine and cools */
E.hot = [];
export function wound(e, p) {
  if (e.kind === 'drone' || GRAVE && e.kind === 'raider') return; const f = e.kind === 'raider' || e.kind === 'striker' ? e.obj : e.inner; if (E.hot.length > 46) E.hot.shift(); E.hot.push({ e, f, l: f.worldToLocal(p.clone()), t: 0, life: rnd(1.3, 2.2) });
}
function wounds(e, dt) {
  const k = e.hp / e.hpMax; if (e.dying || e.kind === 'drone' || k > 0.6 || GRAVE && e.kind === 'raider') return;
  /* damage shows: smoke past half, fire near the end */
  const r = e.kind === 'raider' ? 0.5 : e.kind === 'boss' ? 5 : 1.5, h = e.kind === 'raider' ? 2.8 : e.kind === 'striker' ? 6 : 1;
  if (Math.random() < dt * 14) FX.smoke.add({ x: e.pos.x + rnd(-r, r), y: e.pos.y + h, z: e.pos.z + rnd(-r, r), vx: rnd(-1, 1), vy: 2.5, vz: 0, life: rnd(1.2, 2), s0: r * 0.9, s1: r * 3, c: NIGHT ? [1.6, 0.95, 0.85] : [4.4, 2.3, 1.7], a0: 0.45, a1: 0, drag: 0.8 });
  if (k < 0.35 && Math.random() < dt * 22) FX.fire.add({ x: e.pos.x + rnd(-r, r), y: e.pos.y + h, z: e.pos.z + rnd(-r, r), vx: 0, vy: 2, vz: 0, life: 0.4, s0: r * 1.1, s1: r * 0.4, c: [1, 0.55, 0.22], a0: 0.9, a1: 0 });
}
function stepHot(dt) {
  for (let i = E.hot.length - 1; i >= 0; i--) { const h = E.hot[i]; h.t += dt; if (h.t > h.life || h.e.gone || (h.e.dying && h.e.kind !== 'boss')) { E.hot[i] = E.hot[E.hot.length - 1]; E.hot.pop(); continue }
    const k = 1 - h.t / h.life, w = _w.copy(h.l).applyMatrix4(h.f.matrixWorld), s = h.e.kind === 'raider' ? 0.55 : h.e.kind === 'boss' ? 2.6 : 1;
    FX.glow.add({ x: w.x, y: w.y, z: w.z, life: 0.02, s0: s * (0.7 + k), s1: s * (0.7 + k), c: [1, 0.22 + 0.4 * k, 0.05 + 0.15 * k], a0: k * 0.95, a1: k * 0.95 });
    if (Math.random() < dt * 5) FX.puff.add({ x: w.x, y: w.y, z: w.z, vx: 0, vy: 1.6, vz: 0, life: 0.8, s0: s * 0.6, s1: s * 2, c: [0.3, 0.27, 0.26], a0: 0.4 * k, a1: 0, drag: 1 }) }
}
export function damage(e, n, src, gun) {
  if (!e.alive || e.dying) return false; if (e.kind === 'boss') return CB.hitBoss(e, n, src, gun); e.hp -= n; e.jolt = Math.min(1, (e.jolt || 0) + 0.6);
  if (e.hp <= 0) { kill(e, src); return true } return false;
}
export function kill(e, src) {
  e.dying = true; e.dieT = 0; const k = e.k, p = e.pos; E.stats.kill[e.kind] = (E.stats.kill[e.kind] || 0) + 1;
  CB.onKill(e, src); if (e.kind === 'boss') return;
  if (e.kind === 'drone') { explosion(p.x, p.y, p.z, 0.85, { debris: false }); e.obj.updateMatrixWorld();
    /* most drones come apart in the air; the rest spin down burning */
    if (Math.random() < 0.6) { burst('drone', e.inner.matrixWorld, { vel: e.vel, speed: 11, up: 5, life: 3, fire: 0.6 }); e.gone = true }
    else { e.spin.set(rnd(-6, 6), rnd(-6, 6), rnd(-8, 8)); e.vel.multiplyScalar(0.5); e.vel.y = rnd(2, 6) } }
  else if (e.kind === 'raider' && GRAVE) return killZombie(e, src);
  else if (e.kind === 'raider' && UFO && src !== 'special' && src !== 'chain') { /* a grey drops where it stands and burns away in green light */ e.W.act.fall.timeScale = 1.5; pose(e.W, 'fall', 1.6, 0.06); explosion(p.x, p.y + 3, p.z, 0.45, { debris: false, loud: false }) }
  else if (e.kind === 'raider') { explosion(p.x, p.y + 2.5, p.z, 1.0, { debris: false }); e.gone = true; wreck(e, 'raider', { speed: 10, up: 7, life: 4 }) }
  else if (e.kind === 'rocket') { explosion(p.x, p.y, p.z, 1.1, { debris: false }); e.gone = true }
  else if (e.kind === 'striker') { bigBlast(p.x, p.y + 5, p.z, 1.3); e.dieN = 3 }
  else { bigBlast(p.x, p.y, p.z, 1.4); e.dieN = 3; e.spin.set(rnd(-0.6, 0.6), rnd(-1.4, 1.4), rnd(-1.2, 1.2)) }
  if (e.kind === 'dropship' && e.cargo > 0) e.cargoDead = true;
  // chain reaction: the blast hurts machines nearby
  blastRadius(p, k.size * 9, 6 * k.size, e);
}
/* a walker's chunks are cut in model units, so they carry the machine's scale */
function wreck(e, kind, o) { if (e.tank) { e.obj.updateMatrixWorld(true); burst('tank', e.inner.matrixWorld, o); return } e.obj.updateMatrixWorld(true); burst(kind, e.scale ? e.obj.matrixWorld.clone().scale(_v.setScalar(e.scale)) : e.inner.matrixWorld, o) }
/* slabs of frozen crust thrown up where a mech breaks through */
function iceBurst(x, z, n) { rubbleBurst(x, 0.8, z, n) }
function chunksAt(x, y, z, n, s) {
  const dark = new THREE.Color(0.1, 0.1, 0.11), hot = new THREE.Color(0.9, 0.12, 0.1);
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), sp = rnd(5, 13); FX.chunks.add({ x, y, z, vx: Math.cos(a) * sp, vy: rnd(5, 14), vz: Math.sin(a) * sp, s: [rnd(0.3, 0.8) * s, rnd(0.3, 0.6) * s, rnd(0.3, 0.9) * s], col: i % 3 ? dark : hot, life: rnd(3, 5) }) }
}
export function blastRadius(p, r, dmg, skip) {
  for (const o of E.list) { if (o === skip || !o.alive || o.dying || o.kind === 'boss') continue; const d = o.pos.distanceTo(p); if (d < r) { o.chain = true; damage(o, dmg * (1 - d / r * 0.6), 'chain') } }
}
function stepDying(e, dt) {
  if (e.kind === 'boss') { CB.dieBoss(e, dt); return } if (e.gone) return;
  e.dieT += dt; const p = e.pos; if (GRAVE && e.kind === 'raider') return meltZombie(e, dt);
  if (e.kind === 'raider') { e.W.mix.update(dt); if (e.dieT > 0.7) { if (every(1)) FX.glow.add({ x: p.x + rnd(-1.5, 1.5), y: p.y + rnd(0.3, 1.8), z: p.z + rnd(-1.5, 1.5), life: 0.3, s0: 2.6, s1: 0.4, c: GRN, a0: 0.8, a1: 0 }); e.obj.position.y = p.y; e.inner.scale.setScalar(e.scale * Math.max(0.02, 1 - Math.max(0, e.dieT - 1.05) / 0.35)) } if (e.dieT > 1.4) e.gone = true; return }
  if (e.kind === 'drone') {
    e.vel.y -= 26 * dt; p.addScaledVector(e.vel, dt); e.obj.rotation.x += e.spin.x * dt; e.obj.rotation.y += e.spin.y * dt; e.obj.rotation.z += e.spin.z * dt;
    if (every(0.7)) FX.smoke.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 1, vz: 0, life: 1.4, s0: 0.8, s1: 3, c: NIGHT ? [1.6, 0.95, 0.85] : [5.0, 2.3, 1.6], a0: 0.55, a1: 0, drag: 1 });
    if (every(1)) FX.fire.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, life: 0.18, s0: 1.4, s1: 0.6, c: [1, 0.6, 0.3], a0: 1, a1: 0 });
    if (Math.hypot(p.x, p.y - 15, p.z) < 24) { explosion(p.x, p.y, p.z, 0.7, { debris: false }); burst('drone', e.inner.matrixWorld, { vel: _v.set(e.vel.x, 2, -10), speed: 10, up: 5, life: 2.5 }); e.gone = true; return }
    const g = Math.max(0, groundY(p.x, p.z)); if (p.y <= g + 0.5) { burst('drone', e.inner.matrixWorld, { speed: 8, up: 6, life: 2.5 }); landing(p, 0.5); e.gone = true }
  } else if (e.kind === 'striker') {
    // staggered secondary blasts, then the walker drops
    if (e.dieN > 0 && e.dieT > 0.25 * (4 - e.dieN)) { e.dieN--; explosion(p.x + rnd(-2, 2), p.y + rnd(2, 7), p.z + rnd(-2, 2), 0.9, { debris: false }); chunksAt(p.x, p.y + 5, p.z, 5, 1.2) }
    if (e.tank) { e.inner.rotation.z = Math.sin(e.dieT * 30) * 0.02; if (every(0.8)) FX.fire.add({ x: p.x + rnd(-2, 2), y: p.y + 3.5, z: p.z + rnd(-3, 3), vx: 0, vy: 7, vz: 0, life: 0.5, s0: 4, s1: 1.5, c: [1, 0.5, 0.2], a0: 1, a1: 0 }) }
    else { e.inner.rotation.x = (UFO || CITY ? -1 : 1) * Math.min(1.45, e.dieT * e.dieT * 1.2); e.pos.y -= dt * 0.8 }
    if (e.dieT > 1.0) { bigBlast(p.x, p.y + 3, p.z + 2, 1.8); e.obj.updateMatrixWorld(true); wreck(e, 'striker', { speed: 13, up: 9, life: 6 }); shake(0.5); e.gone = true }
  } else {
    // fliers: secondary blasts, a smoke trail, a spin, then the crash
    if (e.dieN > 0 && e.dieT > 0.3 * (4 - e.dieN)) { e.dieN--; const o = e.obj.localToWorld(_w.set(rnd(-4, 4), rnd(0, 2), rnd(-8, 8))); explosion(o.x, o.y, o.z, 0.8, { debris: false }) }
    e.vel.y -= 14 * dt; e.vel.multiplyScalar(Math.exp(-0.4 * dt)); p.addScaledVector(e.vel, dt);
    e.inner.rotation.x += e.spin.x * dt; e.inner.rotation.y += e.spin.y * dt; e.inner.rotation.z += e.spin.z * dt;
    if (every(1)) FX.smoke.add({ x: p.x + rnd(-2, 2), y: p.y + 1, z: p.z + rnd(-2, 2), vx: rnd(-1, 1), vy: 2, vz: rnd(-1, 1), life: rnd(2.5, 4), s0: 3, s1: 9, c: NIGHT ? [1.6, 0.95, 0.85] : [4.6, 2.0, 1.4], a0: 0.6, a1: 0, drag: 0.6, vr: rnd(-0.3, 0.3) });
    if (every(1)) FX.fire.add({ x: p.x + rnd(-2, 2), y: p.y + 1, z: p.z + rnd(-2, 2), vx: rnd(-2, 2), vy: rnd(1, 3), vz: rnd(-2, 2), life: 0.35, s0: 3, s1: 4.5, c: [1, 0.55, 0.25], a0: 1, a1: 0, drag: 2 });
    /* a wreck coming at the tank breaks up in the air, well before it could pass through the seat */
    { const d = Math.hypot(p.x, p.y - 15, p.z), big = e.kind === 'dropship' ? 78 : 66; if (d < big && e.dieT > 0.12 || p.z > -34) { bigBlast(p.x, p.y, p.z, 1.5); shake(0.3); e.obj.updateMatrixWorld(true); burst(e.kind, e.inner.matrixWorld, { vel: _v.set(e.vel.x * 0.4 + Math.sign(p.x || 1) * 5, 3, -14), speed: 20, up: 8, life: 4 }); chunksAt(p.x, p.y, p.z, 8, 1); if (e.cargoDead) chunksAt(p.x, p.y - 2, p.z, 8, 1); e.gone = true; return } }
    const g = Math.max(0, groundY(p.x, p.z)); if (p.y <= g + 3) { burst(e.kind, e.inner.matrixWorld, { vel: _v.set(e.vel.x * 0.5, 4, e.vel.z * 0.5), speed: 17, up: 12, life: 6 }); landing(p, e.kind === 'gunship' ? 2.1 : 2.3); blastRadius(p, 22, 20, e); if (e.cargoDead) chunksAt(p.x, g + 2, p.z, 10, 1); e.gone = true }
  }
}
// a crash: on the sand a fireball and scorch; on the sea a tall white water column too
function landing(p, size) {
  const g = groundY(p.x, p.z), sea = !DRY && g < 0.2;
  if (size > 1.5) { bigBlast(p.x, Math.max(g, 0) + 0.5, p.z, size); shake(0.55) } else explosion(p.x, Math.max(g, 0) + 0.5, p.z, size);
  if (sea) for (let i = 0; i < 10 * size; i++) { const a = rnd(0, 6.28), u = rnd(0, 1);
    FX.puff.add({ x: p.x + Math.cos(a) * u * 2 * size, y: 0.5, z: p.z + Math.sin(a) * u * 2 * size, vx: Math.cos(a) * 3 * u, vy: rnd(10, 22) * Math.sqrt(size), vz: Math.sin(a) * 3 * u, life: rnd(1.4, 2.4), s0: 1.5 * size, s1: 5 * size, c: [0.92, 0.95, 1], a0: 0.75, a1: 0, drag: 1.4, grav: 14 }) }
}
/* every cloned body owns a bone picture on the card: hand it back with the body (it is made again if anything still draws it) */
function freeBones(e) { e.obj.traverse(m => { if (m.isSkinnedMesh) m.skeleton.dispose() }) }
export function clearEnemies() { for (const e of E.list) { S.remove(e.obj); freeBones(e) } E.list.length = 0; E.bolts.length = 0; E.hot.length = 0 }
