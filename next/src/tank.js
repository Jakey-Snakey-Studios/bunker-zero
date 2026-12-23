// The giant tank you ride: a rolling fortress several storeys tall. You sit on its turret. The hull never moves (the world rolls past it),
// but everything on it does: twin main guns that telescope out and recoil, missile racks that tip up, turrets that rise out of the deck.
import { THREE, S, ROLL, EYE, rnd, clamp, damp, shake, every, LITE, tex } from './core.js';
import { GL, W, DECK, groundY, RUNOVER } from './world.js';
import { FX, explosion, impact, flash, heavy, muzzle, bigBlast } from './fx.js';
import { E, damage, blastRadius } from './enemies.js';
import { UXO } from './set.js';
import { splash } from './debris.js';
import { snd, snd3, loop } from './audio.js';
import { clone as skinClone } from 'three/addons/utils/SkeletonUtils.js';
import { UFO, ICE, CITY, DRY, NIGHT, STAGE } from './stage.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), _a = V3(), _b = V3(), _c = V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = V3(1, 1, 1), DN = V3(0, -1, 0);
export const TANK = { root: new THREE.Group(), up: { guns: 0, racks: 0 }, hurt: 0 }, UP = TANK.up;
const DEP = { las: { k: 0, w: 0, r: 3.2 }, rail: { k: 0, w: 0, r: 3.2 }, mort: { k: 0, w: 0, r: 3 }, pod: { k: 0, w: 0, r: 2.4 }, main: { k: 0, w: 0, r: 1.7 } };
const hold = {}; /* a weapon stays up until this many seconds have passed */
export function deploy(n, t = 1) { if (DEP[n].w === 0 && DEP[n].k < 0.1) { snd('hatch', { vol: 0.5, rate: rnd(0.95, 1.1) }); snd('servo', { vol: 0.35 }) } DEP[n].w = 1; hold[n] = Math.max(hold[n] || 0, t) }
export function stow() { for (const n in DEP) { DEP[n].w = DEP[n].k = 0; hold[n] = 0 } }
const ease = k => k * k * (3 - 2 * k);

/* painted steel seen from a few metres: grain, scuffs and rust streaks laid over the model's own pictures, and a wash of the stage's weather */
function armour(m) {
  const g = tex('assets/tex/rust_c.webp'), n = m.onBeforeCompile; m.envMapIntensity = NIGHT ? 0.9 : 0.7; m.color.setRGB(...(ICE ? [0.72, 0.78, 0.88] : UFO ? [0.92, 0.8, 0.68] : CITY ? [0.72, 0.74, 0.78] : [0.86, 0.8, 0.74]));
  m.onBeforeCompile = sh => { sh.uniforms.uG = { value: g }; sh.vertexShader = 'varying vec3 vTp, vTn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTp = (modelMatrix * vec4(position, 1.)).xyz; vTn = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = 'varying vec3 vTp, vTn; uniform sampler2D uG; float gTr;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 w = pow(abs(vTn), vec3(4.)); w /= w.x + w.y + w.z; float a = dot(texture2D(uG, vTp.zy * .21).rgb * w.x + texture2D(uG, vTp.xz * .21).rgb * w.y + texture2D(uG, vTp.xy * .21).rgb * w.z, vec3(.4)), b = dot(texture2D(uG, vTp.zy * vec2(.9, .24) + .3).rgb * w.x + texture2D(uG, vTp.xz * .83).rgb * w.y + texture2D(uG, vTp.xy * vec2(.9, .24)).rgb * w.z, vec3(.4));
    float l = clamp(.55 + a * 1.5 + (b - .22) * 1.3, .4, 1.4); diffuseColor.rgb *= l; gTr = smoothstep(.3, .46, b);${ICE ? ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .7, .82), smoothstep(.72, .95, vTn.y) * smoothstep(.12, .3, a) * .7);' : ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(' + (UFO ? '.34,.2,.14' : CITY ? '.1,.1,.1' : '.3,.22,.15') + '), (1. - smoothstep(2., 8., vTp.y)) * .55);'} }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * mix(.85, 1.25, gTr)' + (CITY ? ' - .12 * smoothstep(.6, 1., vTn.y)' : '') + ', .2, 1.);') }; m.customProgramCacheKey = () => 'armour';
}
const PART = {};
export async function buildTank() {
  const L = async f => (await GL.loadAsync('assets/models/' + f + '.glb')).scene, [src, gun, rail] = await Promise.all(['crawler', 'cannon', 'railgun'].map(L)), R = TANK.root; S.add(R);
  const seen = new Set(), prep = o => o.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (!seen.has(m.material)) { seen.add(m.material); if (o === src) armour(m.material); else { m.material.envMapIntensity = 0.8; m.material.color.multiplyScalar(0.85) } } }); prep(src); prep(gun); prep(rail); src.updateMatrixWorld(true);
  const get = n => { const o = src.getObjectByName(n); o.removeFromParent(); return o }, hull = get('hull'), dome = get('dome'); R.add(hull, dome); PART.hull = hull;
  /* the two main guns share a cradle; stowed they are drawn in to a little over half their length */
  { const b = get('barrel'), cradle = new THREE.Group(); cradle.position.set(0, 12.45, -4.6); R.add(cradle); PART.main = cradle; PART.tubes = [-1, 1].map(s => { const g = new THREE.Group(), m = s < 0 ? b : b.clone(); g.position.x = s * 2.15; m.position.set(0, 0, -11.66); g.add(m); cradle.add(g); return { g, kick: 0 } }) }
  PART.pods = [['podL', -1], ['podR', 1]].map(([n, s]) => { const p = get(n), g = new THREE.Group(); g.position.set(s * 10.42, 11.2, 1.5); p.position.set(0, 0.2, -1.3); g.add(p); R.add(g); /* extra racks, folded away until a supply drop adds them */ const x = p.clone(); x.scale.multiplyScalar(0.92); x.position.y += 3.3; x.visible = false; g.add(x); return { g, s, x, kick: 0 } });
  /* deck height across the bow, measured once */
  R.updateMatrixWorld(true); const rc = new THREE.Raycaster(), yAt = (x, z) => { rc.set(_a.set(x, 40, z), DN); const h = rc.intersectObject(hull, true)[0]; return h ? h.point.y : null }, row = []; for (let i = -10; i <= 10; i++) row.push(yAt(i, -12.4)); DECK.y = x => { const f = clamp(x + 10, 0, 19.999), i = Math.floor(f), a = row[i], b = row[i + 1]; return a === null || b === null ? null : a + (b - a) * (f - i) };
  /* twin lasers and side railguns, down in their wells on the bow corners */
  const gb = new THREE.Box3().setFromObject(gun), base = gun.getObjectByName('Object_5'); if (base) base.visible = false; const gs = 13 / (gb.max.z - gb.min.z);
  PART.rail = [-1, 1].map(s => { const g = new THREE.Group(), m = gun.clone(true); m.scale.setScalar(gs); g.add(m); g.userData = { y0: (yAt(s * 8.6, -14.4) ?? 7.5) - 0.7, h: 6.5 }; g.position.set(s * 8.6, 0, -14.4); R.add(g); return { g, m, s, head: m.getObjectByName('Head'), kick: 0 } });
  PART.las = [-1, 1].map(s => { const g = new THREE.Group(), m = skinClone(rail); m.scale.setScalar(0.27); m.rotation.y = Math.PI; g.add(m); g.userData = { y0: (yAt(s * 9.4, -15.6) ?? 7.5) - 0.1, h: 5 }; g.position.set(s * 9.4, 0, -15.6); R.add(g); return { g, m, s, el: 0, yaw: 0, pit: 0, uvn: m.getObjectByName('UVN_1'), cd: rnd(0.3, 1), tgt: null } }); for (const l of PART.las) if (l.uvn) l.q0 = l.uvn.quaternion.clone();
  /* the gravity mortar: a short fat tube cut from the same gun */
  { const g = new THREE.Group(), t = PART.tubes[0].g.children[0].clone(); t.scale.multiply(_a.set(1.5, 1.5, 0.3)); t.position.set(0, 0, -3.2); const tilt = new THREE.Group(); tilt.add(t); g.add(tilt); g.userData = { y0: (yAt(5.6, -13.2) ?? 8) + 0.4, h: 5.5 }; g.position.set(5.6, 0, -13.2); R.add(g); PART.mort = { g, tilt, kick: 0 } }
  R.updateMatrixWorld(true); stepTank(0);
}
/* ---------- where each weapon's shots leave from ---------- */
const railM = V3(2.07, -51, 5.2);
export const muzRail = (i, o = V3()) => o.copy(railM).applyMatrix4(PART.rail[i].head.matrixWorld);
export const muzMain = (i, o = V3()) => PART.tubes[i].g.localToWorld(o.set(0, 0, -23.6));
export const muzMort = (o = V3()) => PART.mort.tilt.localToWorld(o.set(0, 0, -7));
export const muzLas = (i, o = V3()) => LTIP.bone ? PART.las[i].m.getObjectByName(LTIP.bone).localToWorld(o.copy(LTIP.at)) : PART.las[i].g.localToWorld(o.set(0, 1.2, -4));
const LTIP = { bone: null, at: V3() }; export function setLaserTip(name, at) { LTIP.bone = name; LTIP.at.copy(at) }
export function aimLas(i, yaw, el) { const l = PART.las[i]; l.yaw = yaw; l.pit = el }
export function aimRail(i, p) { const r = PART.rail[i]; _a.copy(p).sub(r.g.position); r.yaw = Math.atan2(-_a.x, -_a.z); r.pit = Math.atan2(_a.y - 3, Math.hypot(_a.x, _a.z)) }
export function kickRail(i) { PART.rail[i].kick = 1; TANK.jolt = Math.max(TANK.jolt || 0, 0.6) }
export function kickMort() { PART.mort.kick = 1; TANK.jolt = 0.7 }
export function aimMain(p) { TANK.mainAt = p }
let engine = null;
export function stepTank(dt, T) {
  for (const n in DEP) { const d = DEP[n]; if (hold[n] > 0) { hold[n] -= dt; if (hold[n] <= 0) d.w = 0 } const want = n === 'las' && UP.guns ? 1 : d.w; d.k = clamp(d.k + Math.sign(want - d.k) * Math.min(Math.abs(want - d.k), dt * d.r), 0, 1) }
  const jolt = TANK.jolt = Math.max(0, (TANK.jolt || 0) - dt * 2.2), t = TANK.t = (TANK.t || 0) + dt, roll = clamp(Math.abs(ROLL.v) / 12, 0, 1);
  TANK.root.rotation.set(jolt * jolt * 0.02 + Math.sin(t * 7.3) * 0.0011 * roll, 0, ROLL.tilt * 0.35 + Math.sin(t * 5.1) * 0.0014 * roll); TANK.root.position.z = jolt * jolt * 0.9;
  { const k = ease(DEP.main.k), at = TANK.mainAt; let yaw = clamp(T ? T.yaw * 0.35 : 0, -0.2, 0.2), pit = -0.105; if (at && k > 0.05) { _a.copy(at).sub(PART.main.position); yaw = Math.atan2(-_a.x, -_a.z); pit = Math.atan2(_a.y, Math.hypot(_a.x, _a.z)) } PART.main.rotation.set(damp(PART.main.rotation.x, pit, 5, dt), damp(PART.main.rotation.y, yaw, 5, dt), 0, 'YXZ'); for (const b of PART.tubes) { b.kick = damp(b.kick, 0, 3.4, dt); b.g.position.z = b.kick * 4.6; b.g.scale.z = 0.56 + 0.44 * k } }
  { const k = ease(DEP.pod.k); for (const p of PART.pods) { p.kick = damp(p.kick, 0, 9, dt); p.g.rotation.x = k * 0.62; CINE.on ? p.g.position.set(p.s * (10.42 + k * 0.8), 11.2 + k * 1.7, 1.5 - k * 3 + p.kick * 0.35) : /* from the seat they slide up into view */ p.g.position.set(p.s * (10.42 - k * 1.7), 11.2 + k * 1.2, 1.5 - k * 9.5 + p.kick * 0.35); p.x.visible = UP.racks > 0 } }
  const lift = (g, k) => { g.position.y = g.userData.y0 - g.userData.h * (1 - ease(k)); g.visible = k > 0.01 };
  for (const r of PART.rail) { lift(r.g, DEP.rail.k); r.kick = damp(r.kick, 0, 6, dt); const y = r.yaw ?? 0; r.g.rotation.y = damp(r.g.rotation.y, y, 12, dt); r.g.position.z = -14.4 + r.kick * 1.4; if (r.head) r.head.rotation.x = damp(r.head.rotation.x, clamp(-(r.pit ?? 0.1), -0.7, 0.6), 12, dt) }
  { const m = PART.mort; lift(m.g, DEP.mort.k); m.kick = damp(m.kick, 0, 5, dt); m.tilt.rotation.x = 0.95 * ease(DEP.mort.k); m.tilt.position.z = m.kick * 1.2 }
  for (const l of PART.las) { lift(l.g, DEP.las.k); l.g.rotation.y = damp(l.g.rotation.y, l.yaw, 16, dt); if (l.uvn) l.uvn.quaternion.copy(l.q0).multiply(_q.setFromAxisAngle(_a.set(1, 0, 0), -l.pit)) }
  if (UP.guns && DEP.las.k > 0.95 && !(hold.las > 0)) sideGuns(dt);
  /* dirt and spray off the tracks, running lights, and the engine */
  if (roll > 0.05) { for (const s of [-1, 1]) if (every(0.5 * roll)) { const x = s * rnd(11, 14), wet = groundY(x, -20) < -0.1; if (wet && every(0.5)) splash(x, rnd(-24, -20), rnd(1.5, 3)); else FX.puff.add({ x, y: 1.2 + Math.max(0, groundY(x, -20)), z: rnd(-23, -16), vx: s * rnd(2, 7), vy: rnd(1, 4) * roll, vz: rnd(-3, 1), life: rnd(1, 1.8), s0: 2, s1: rnd(5, 9), c: wet || CITY ? [0.62, 0.64, 0.68] : STAGE.dust || [0.66, 0.56, 0.46], a0: 0.4 * roll, a1: 0, drag: 1.2 }) } }
  if (NIGHT) for (const s of [-1, 1]) { const y = 7.4, z = -20.4; FX.glow.add({ x: s * 9.2, y, z, life: 0.02, s0: 2.6, s1: 2.6, c: [1, 0.86, 0.62], a0: 0.8, a1: 0.8 }); if (t % 1.6 < 0.2) FX.glow.add({ x: s * 13.4, y: 8.6, z: -19, life: 0.02, s0: 0.7, s1: 0.7, c: [1, 0.12, 0.08], a0: 0.9, a1: 0.9 }) }
  /* battle damage on the deck */
  if (TANK.hurt > 0.35) { const h = TANK.hurt; for (const [x, z, a] of [[-6.8, -13, 0.35], [7.4, -12.2, 0.55], [-9.6, -9, 0.75]]) if (h > a) { const y = (DECK.y(x) ?? 8) + 0.3; if (every(0.12 + h * 0.2)) FX.smoke.add({ x, y, z, vx: rnd(-0.5, 0.5), vy: 3.4, vz: 1.5 + ROLL.v * 0.6, life: 1.8, s0: 0.7, s1: 3, c: NIGHT ? [0.9, 0.7, 0.66] : [2.4, 1.5, 1.2], a0: 0.4, a1: 0, drag: 0.5, tank: 1 }); if (h > a + 0.12 && every(0.4)) FX.fire.add({ x: x + rnd(-0.6, 0.6), y, z, vx: 0, vy: 3, vz: ROLL.v * 0.3, life: 0.4, s0: 1.7, s1: 0.5, c: [1, 0.55, 0.22], a0: 0.9, a1: 0, tank: 1 }) } }
  if (engine) { engine.set((TANK.quiet ? 0 : 0.1) + 0.34 * roll, 0.25); engine.rate && engine.rate(0.8 + 0.42 * roll) }
}
export function startEngine() { if (!engine) engine = loop('tankloop', 0) }
export const engineMute = v => { TANK.quiet = v };

/* ---------- the side guns a supply drop adds: they pick their own targets and soften them up ---------- */
function sideGuns(dt) {
  PART.las.forEach((l, i) => { l.cd -= dt; if (!l.tgt || !l.tgt.alive || l.tgt.dying || l.tgt.gone || l.tgt.state === 'pass') { l.tgt = null; let bd = 130; for (const e of E.list) { if (!e.alive || e.dying || e.state === 'pass' || e.kind === 'boss' || e.pos.z > -24 || e.pos.x * l.s < -12 || PART.las.some(q => q !== l && q.tgt === e)) continue; const d = e.pos.distanceTo(l.g.position); if (d < bd) { bd = d; l.tgt = e } } } if (!l.tgt) { l.yaw = damp(l.yaw, -l.s * 0.2, 2, dt); l.pit = damp(l.pit, 0.1, 2, dt); return }
    _a.copy(l.tgt.pos); _a.y += l.tgt.kind === 'raider' ? 3 : l.tgt.kind === 'striker' ? 6 : 0; _a.sub(l.g.position); const yaw = Math.atan2(-_a.x, -_a.z); l.yaw = damp(l.yaw, yaw, 9, dt); l.pit = damp(l.pit, Math.atan2(_a.y - 1, Math.hypot(_a.x, _a.z)), 9, dt);
    if (l.cd <= 0 && Math.abs(yaw - l.yaw) < 0.09 && E.fireOK) { l.cd = 0.42 / UP.guns; const m = muzLas(i), t = _b.copy(l.g.position).add(_a).clone(); heavy({ A: m, B: t, w0: 0.16, w1: 0.6, col: [0.15, 0.85, 1], life: 0.09 }); FX.glow.add({ x: m.x, y: m.y, z: m.z, life: 0.08, s0: 2.4, s1: 1, c: [0.4, 0.95, 1], a0: 0.9, a1: 0, tank: 1 }); impact(t.x, t.y, t.z, 0.5); snd3('blast2', m.x, m.y, m.z, { vol: 0.12, rate: 1.5 }); damage(l.tgt, 1.1, 'ally') } });
}

/* ---------- missiles: one model, one draw, up to 72 in the air. They climb out of the racks, tip over and come down on their marks ---------- */
const MS = { im: [], base: [], list: [], cap: LITE ? 40 : 72 };
export function initMissiles() {
  const src = UXO.src; src.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(src), k = 3.4 / (box.max.y - box.min.y), c = box.getCenter(V3());
  src.traverse(o => { if (!o.isMesh) return; const m = o.material.clone(); m.emissiveIntensity = 0.5; const im = new THREE.InstancedMesh(o.geometry, m, MS.cap); im.count = 0; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); S.add(im); MS.im.push(im); MS.base.push(new THREE.Matrix4().makeScale(k * 0.75, k, k * 0.75).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).multiply(o.matrixWorld)) });
}
export const missilesUp = () => MS.list.length;
/* o: e (a machine to follow) or to (a point), n (which tube), delay, dmg, big (full blast) */
export function missile(o) { if (MS.list.length >= MS.cap) return; MS.list.push(Object.assign({ t: -(o.delay || 0), dur: rnd(1.35, 1.75), side: o.n & 1, out: false, sw: rnd(-9, 9) }, o)) }
export function clearMissiles() { MS.list.length = 0; for (const im of MS.im) im.count = 0 }
const PT = [[-0.55, 0.55], [0.55, 0.55], [-0.55, -0.45], [0.55, -0.45]];
/* missiles already flying pick new prey: two in three, the rest keep to the ground */
export function retarget(list) { if (list.length) MS.list.forEach((m, i) => { if (i % 3 && m.t < m.dur * 0.7) { m.e = list[i % list.length]; m.spot = null; m.gun = null; m.to = m.to ? m.to.clone() : null } }) }
export function stepMissiles(dt) {
  let n = 0; for (let i = MS.list.length - 1; i >= 0; i--) { const m = MS.list[i]; m.t += dt; if (m.t < 0) continue;
    if (!m.out) { m.out = true; const p = PART.pods[m.side], q = PT[(m.n >> 1) % 4]; m.A = p.g.localToWorld(V3(q[0], q[1] + (UP.racks && m.n % 3 === 0 ? 3.3 : 0), -8.4)); p.kick = 1; const d = V3(0, Math.sin(0.62), -Math.cos(0.62)); m.B = m.A.clone().addScaledVector(d, 26); m.B.x += p.s * rnd(2, 12); m.B.y += rnd(4, 14);
      snd('mlaunch', { vol: 0.34, rate: rnd(0.9, 1.2), pan: p.s * 0.6 }); FX.flashS.add({ x: m.A.x, y: m.A.y, z: m.A.z, life: 0.1, s0: 3, s1: 5, c: [1, 0.75, 0.4], a0: 1, a1: 0 }); for (let k = 0; k < 2; k++) FX.puff.add({ x: m.A.x, y: m.A.y, z: m.A.z + 1, vx: p.s * rnd(1, 5), vy: rnd(0, 3), vz: rnd(4, 13), life: rnd(0.8, 1.4), s0: 1.6, s1: rnd(5, 8), c: [0.8, 0.76, 0.74], a0: 0.5, a1: 0, drag: 1.8, tank: 1 }); shake(0.035) }
    if (m.e && m.e.alive && !m.e.dying) { m.to = m.to || V3(); if (m.spot) m.spot(m.to); else m.to.copy(m.e.pos); if (m.e.kind === 'raider') m.to.y += 2.5; else if (m.e.kind === 'striker') m.to.y += 6 } else if (!m.to) m.to = V3(rnd(-40, 40), 2, rnd(-70, -40));
    const u = Math.min(1, m.t / m.dur), k = u * u * 0.45 + u * 0.55, C = _c.set(m.to.x * 0.8 + m.sw, Math.max(m.to.y + 30, 40), m.to.z * 0.82), f = 1 - k, P = (a, b, c, d) => a * f * f * f + 3 * b * f * f * k + 3 * c * f * k * k + d * k * k * k, D = (a, b, c, d) => (b - a) * f * f + 2 * (c - b) * f * k + (d - c) * k * k;
    _a.set(P(m.A.x, m.B.x, C.x, m.to.x), P(m.A.y, m.B.y, C.y, m.to.y), P(m.A.z, m.B.z, C.z, m.to.z)); _b.set(D(m.A.x, m.B.x, C.x, m.to.x), D(m.A.y, m.B.y, C.y, m.to.y), D(m.A.z, m.B.z, C.z, m.to.z)).normalize();
    if (u >= 1) { MS.list[i] = MS.list[MS.list.length - 1]; MS.list.pop(); const p = m.to; if (m.big) { explosion(p.x, p.y, p.z, rnd(1.4, 2), { debris: true, loud: Math.random() < 0.6 }); shake(0.09) } else { impact(p.x, p.y, p.z, 2.2); snd3('boomclose' + (1 + (Math.random() * 3 | 0)), p.x, p.y, p.z, { vol: 0.3, rate: rnd(0.95, 1.2), ref: 60 }); shake(0.03) } if (p.y < 6) { if (groundY(p.x, p.z) < -0.1) splash(p.x, p.z, 3); else FX.scorch.add(p.x, p.z, rnd(5, 8)) } if (m.e && m.e.kind === 'boss' && m.e.alive && !m.e.dying) damage(m.e, m.dmg, 'special', m.gun && !m.gun.dead ? m.gun : undefined); blastRadius(p, m.r || 13, m.dmg); m.hit && m.hit(p); continue }
    _q.setFromUnitVectors(DN, _b); _m.compose(_a, _q, _s); if (n < MS.cap) { MS.im.forEach((im, j) => im.setMatrixAt(n, new THREE.Matrix4().multiplyMatrices(_m, MS.base[j]))); n++ }
    const tx = _a.x - _b.x * 2, ty = _a.y - _b.y * 2, tz = _a.z - _b.z * 2; FX.glow.add({ x: tx, y: ty, z: tz, life: 0.02, s0: 3, s1: 3, c: [1, 0.62, 0.25], a0: 0.95, a1: 0.95 }); m.tr = (m.tr || 0) - dt; if (m.tr <= 0) { m.tr = 0.055; if (m.L) FX.beams.add({ A: m.L, B: [tx, ty, tz], life: 0.34, w: 0.5, c: [1, 0.55, 0.22], a: 0.55 }); m.L = [tx, ty, tz]; if (Math.random() < (MS.list.length > 24 ? 0.35 : 0.8)) FX.smoke.add({ x: tx, y: ty, z: tz, vx: rnd(-0.6, 0.6), vy: 0.8, vz: 0, life: rnd(0.8, 1.3), s0: 0.9, s1: 3.6, c: NIGHT ? [1.6, 1.4, 1.35] : [4.4, 3.8, 3.5], a0: 0.32, a1: 0, drag: 0.6 }) } }
  for (const im of MS.im) { im.count = n; im.instanceMatrix.needsUpdate = true }
}

/* ---------- camera shots: a second or two outside the tank, then a hard cut back to the crosshair ---------- */
export const CINE = { on: false, t: 0, dur: 0, shot: null, end: null };
export function cine(dur, shot, end) { CINE.on = true; CINE.t = 0; CINE.dur = dur; CINE.shot = shot; CINE.end = end; document.documentElement.classList.add('cine') }
export function stopCine(run = true) { if (!CINE.on) return; CINE.on = false; document.documentElement.classList.remove('cine'); const f = CINE.end; CINE.end = null; if (run && f) f() }
export function stepCine(rdt) { if (!CINE.on) return; CINE.t += rdt; if (CINE.t >= CINE.dur) stopCine() }
/* writes the shot into the camera for this one picture; the caller puts the play camera back */
const _look = new THREE.Matrix4(), _pq = new THREE.Quaternion();
export function applyCine(cam) { const u = Math.min(1, CINE.t / CINE.dur), [p, l, fov] = CINE.shot(ease(u), u); cam.parent.updateWorldMatrix(true, false); cam.parent.getWorldQuaternion(_pq); _look.lookAt(p, l, V3(0, 1, 0)); cam.quaternion.setFromRotationMatrix(_look).premultiply(_pq.invert()); cam.position.copy(cam.parent.worldToLocal(p.clone())); if (fov) { cam.fov = fov; cam.updateProjectionMatrix() } cam.updateMatrixWorld(true); W.sky.rotation.y = CINE.shot === SHOTS.racks ? Math.PI : 0; /* the sky is only half a dome: turn it to face the lens */ }
export const SHOTS = {
  /* over the bow looking back along the hull as both racks empty past the lens */
  racks: k => [V3(17 - 9 * k, 22 - 3.5 * k, -27 + 5 * k), V3(-1 + k, 12.5 + 3 * k, 6), 52],
  /* along the barrels from breech to muzzle */
  guns: k => [V3(-6.5 - 1.5 * k, 20 - 3.2 * k, 4 - 26 * k) /* over the top of the missile racks: the upgraded ones stand taller */, V3(0.5, 13.6 + 2 * k, -14 - 20 * k), 48],
};
export function fireMain(i, target) {
  const m = muzMain(i), t = PART.tubes[i]; t.kick = 1; TANK.jolt = 1; heavy({ A: m, B: target.clone(), w0: 3, w1: 13, col: [0.25, 0.8, 1], life: 0.65, s: 2 }); heavy({ A: m, B: target.clone(), w0: 1.4, w1: 6, col: [1, 0.9, 0.7], life: 0.4, s: 2 });
  muzzle(m.x, m.y, m.z, [0.6, 0.9, 1], 2.4); flash(m.x, m.y, m.z, 9, 0.5, 0xbfe8ff, 70); snd('howitzer', { vol: 1, rate: i ? 0.94 : 1 }); snd('mega', { vol: 0.7, rate: 0.7 }); shake(0.8);
  for (let k = 0; k < (LITE ? 12 : 22); k++) { const a = rnd(0, 6.28), v = rnd(12, 34); FX.puff.add({ x: m.x, y: m.y, z: m.z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vz: -rnd(4, 26), life: rnd(1, 2), s0: 3, s1: rnd(8, 15), c: [0.78, 0.75, 0.74], a0: 0.55, a1: 0, drag: 2.6 }) }
  for (const s of [-1, 1]) for (let k = 0; k < 8; k++) FX.puff.add({ x: s * rnd(12, 16), y: 1.5 + Math.max(0, groundY(0, -14)), z: rnd(-24, 10), vx: s * rnd(8, 22), vy: rnd(1, 5), vz: rnd(-4, 4), life: rnd(1.2, 2.2), s0: 3, s1: rnd(9, 15), c: STAGE.dust || [0.66, 0.56, 0.46], a0: 0.5, a1: 0, drag: 1.6 });
}
